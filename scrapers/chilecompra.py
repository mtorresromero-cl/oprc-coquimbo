"""Compras públicas de los organismos del Estado con sede en la Región de
Coquimbo, vía los datos abiertos de ChileCompra (Mercado Público).

Fuente: archivos mensuales de órdenes de compra (OC) que publica ChileCompra
en `https://transparenciachc.blob.core.windows.net/oc-da/AAAA-M.zip`, sin
ticket ni registro. Cada zip trae un CSV nacional (~600 MB descomprimido, una
fila por ítem de cada OC, latin1, separador `;`). Se filtra por
`RegionUnidadCompra` = Coquimbo y se compacta a una fila por OC.

Por qué los archivos mensuales y no la API con ticket: la API entrega el
detalle de a una OC por consulta (tope de 10.000 consultas diarias) y la
región emite ~6.000 OC al mes; los archivos traen todo en una sola descarga.

Caché: `data/raw/chilecompra/oc-AAAA-MM.csv.gz` (una fila por OC, ~300 KB por
mes) se versiona en el repo, así cada corrida solo baja lo que falta más los
últimos `MESES_REFRESCO` meses, que ChileCompra sigue corrigiendo (estados,
recepciones). El 2026-12-17 el archivo de 2025-12 tenía fecha de modificación
de ese mismo día.

Exclusiones: OC canceladas o eliminadas, y las que ChileCompra marca como
erróneas en `hist_OC_erroneas.csv` (montos mal digitados).

Publicidad: líneas con código ONU de la familia 8210 (avisos en prensa,
radio, TV, internet, vía pública, agencias) más líneas con otros códigos cuya
especificación menciona publicidad, frases radiales, spots, insertos o
avisos en medios. Las imprentas (8212) quedan fuera aunque digan
"publicitaria": son folletos y pendones, no pauta en medios.

Cruce con InfoProbidad: se leen las fichas completas de las declaraciones ya
recolectadas por infoprobidad.py (solo las que declaran sociedades) y se
buscan los RUT de esas sociedades entre los proveedores. Solo coincidencias
exactas por RUT de sociedades declaradas: ni empleadores ni coincidencias
por nombre, que exigen verificación manual antes de publicarse.
"""

from __future__ import annotations

import html
import io
import json
import re
import tempfile
import time
import zipfile
from datetime import date, datetime
from pathlib import Path

import pandas as pd
from base import BaseScraper

ROOT = Path(__file__).resolve().parent.parent
PROCESSED_DIR = ROOT / "data" / "processed"
CACHE_DIR = ROOT / "data" / "raw" / "chilecompra"

URL_MES = "https://transparenciachc.blob.core.windows.net/oc-da/{anno}-{mes}.zip"
URL_ERRONEAS = "https://transparenciachc.blob.core.windows.net/oc-da/hist_OC_erroneas.csv"

DESDE = (2023, 1)
MESES_REFRESCO = 2

# Código de organismo en Mercado Público → id de comuna del catálogo OPRC
# (fuente: Instituciones_compradoras.csv de ChileCompra, 2026-12-17).
MUNICIPIOS = {
    "87976": "la-serena",
    "87901": "coquimbo",
    "119639": "andacollo",
    "116410": "la-higuera",
    "118075": "paihuano",
    "115303": "vicuna",
    "99860": "ovalle",
    "115297": "combarbala",
    "112924": "monte-patria",
    "117588": "punitaqui",
    "114075": "rio-hurtado",
    "115164": "illapel",
    "84473": "canela",
    "116401": "los-vilos",
    "116295": "salamanca",
}
GORE = "6940"

COLUMNAS = [
    "Codigo",
    "Link",
    "Nombre",
    "ProcedenciaOC",
    "EsTratoDirecto",
    "EsCompraAgil",
    "CodigoAbreviadoTipoOC",
    "Estado",
    "FechaEnvio",
    "MontoTotalOC",
    "TipoMonedaOC",
    "MontoTotalOC_PesosChilenos",
    "TotalNetoOC",
    "CodigoOrganismoPublico",
    "OrganismoPublico",
    "sector",
    "RegionUnidadCompra",
    "RutSucursal",
    "NombreProveedor",
    "ComunaProveedor",
    "RegionProveedor",
    "codigoProductoONU",
    "NombreroductoGenerico",
    "RubroN1",
    "EspecificacionComprador",
    "totalLineaNeto",
]

RE_PUBLICIDAD = re.compile(
    r"PUBLICIDAD|PUBLICITARI|FRASES? RADIAL"
    r"|\bSPOTS? (RADIAL|PUBLICITARIO|TELEVISIVO|AUDIOVISUAL|EN RADIO|EN TELEVISI)"
    r"|\bINSERTOS? (PUBLICITARIO|EN (DIARIO|PRENSA|REVISTA|PERI[OÓ]DICO))"
    r"|AVISOS? (EN |DE )?(RADIO|RADIAL|PRENSA|DIARIO|PERI[OÓ]DICO|MEDIOS|TELEVISI)"
    r"|DIFUSI[OÓ]N (RADIAL|EN RADIO|EN MEDIOS|EN PRENSA|EN REDES|PUBLICITARIA)"
    r"|PAUTA (PUBLICITARIA|DE MEDIOS|EN MEDIOS)"
)
# merchandising e impresos: no son avisos en medios aunque digan "publicitario"
# merchandising y señalética: no son avisos aunque vengan con código 8210
# (casos reales: llaveros, toldos y abanicos con logo como "Folletos y servicios
# de publicidad"; señaléticas viales y turísticas como "Letreros publicitarios")
RE_NO_PUBLICIDAD = re.compile(
    r"REGALO|MERCHANDISING|PROMOCIONAL|ART[IÍ]CULOS PUBLICITARIOS|PEND[OÓ]N|LIENZO|GORRO"
    r"|POLERA|JOCKEY|LLAVERO|BOLSA|TAZ[AÓ]N|L[AÁ]PIZ|LAPICES|CHAPITA|TOLDO|ABANICO|IM[AÁ]N"
    r"|SE[ÑN]AL[EÉ]TICA|SE[ÑN]ALIZACI|TR[AÁ]NSITO|\bVIAL\b|NOMENCLATURA|BRAILLE|PLACAS?\b"
    r"|TUR[IÍ]STIC|LETREROS? DE OBRA|IDENTIFICACI[OÓ]N Y GU[IÍ]A"
)
# imprenta: fuera solo en la vía por texto; un folleto con código 8210 sí cuenta
RE_IMPRESOS = re.compile(r"IMPRESI[OÓ]N|IMPRES[OA]S?\b")


# --------------------------------------------------------------------------
# Funciones puras (testeadas en tests/test_chilecompra.py)
# --------------------------------------------------------------------------


def a_numero(serie: pd.Series) -> pd.Series:
    """Convierte montos con coma o punto decimal ('1,95e+08', '12399999,92')."""
    return pd.to_numeric(serie.astype(str).str.replace(",", ".", regex=False), errors="coerce")


def es_publicidad(onu: str, texto: str) -> bool:
    """True si una línea de OC corresponde a publicidad en medios."""
    onu = onu if isinstance(onu, str) else ""
    texto = texto if isinstance(texto, str) else ""
    t = texto.upper()
    if RE_NO_PUBLICIDAD.search(t):
        return False
    if onu.startswith("8210"):
        return True
    # por texto solo en códigos de servicios (segmentos 80–86): en bienes las
    # palabras clave dan falsos positivos ("inserto acetabular", recolección
    # de residuos "insertos en la licitación"); las imprentas (8212) se
    # excluyen aunque digan "publicitaria"
    if onu.startswith("8212") or not (
        onu[:2] in {"80", "81", "82", "83", "84", "85", "86"} or onu == ""
    ):
        return False
    return bool(RE_PUBLICIDAD.search(t)) and not RE_IMPRESOS.search(t)


def modalidad(procedencia: str, tipo: str, es_td: str, es_ca: str) -> str:
    """Modalidad de compra simplificada a partir de los campos de la OC."""
    p = procedencia.lower() if isinstance(procedencia, str) else ""
    if tipo == "AG" or es_ca == "Si":
        return "compra_agil"
    if tipo == "CM" or "convenio marco" in p:
        return "convenio_marco"
    if "licitación" in p and "proveniente" in p:
        return "licitacion"
    if es_td == "Si" or tipo == "TD":
        return "trato_directo"
    return "otra"


def compactar(items: pd.DataFrame) -> pd.DataFrame:
    """De filas por ítem (CSV de ChileCompra) a una fila por OC."""
    items = items[~items["Estado"].str.contains("Cancel|Elimin", case=False, na=False)].copy()
    if items.empty:
        return pd.DataFrame()
    items["linea"] = a_numero(items["totalLineaNeto"]).fillna(0)
    # solo lo que escribió el comprador: el nombre genérico del producto
    # ("Regalos publicitarios", "Impresión publicitaria") daría falsos positivos
    texto = items["EspecificacionComprador"].fillna("")
    items["pub"] = [
        es_publicidad(o, t) for o, t in zip(items["codigoProductoONU"].fillna(""), texto)
    ]
    # rubro principal = el de la línea de mayor monto
    rubro = (
        items.sort_values("linea", ascending=False)
        .drop_duplicates("Codigo")
        .set_index("Codigo")["RubroN1"]
    )
    lineas = items.groupby("Codigo")["linea"].sum()
    pub = items[items["pub"]].groupby("Codigo")["linea"].sum()

    oc = items.drop_duplicates("Codigo").set_index("Codigo")
    neto = a_numero(oc["TotalNetoOC"])
    total = a_numero(oc["MontoTotalOC"])
    total_clp = a_numero(oc["MontoTotalOC_PesosChilenos"])
    fx = (total_clp / total).where((oc["TipoMonedaOC"] != "CLP") & (total > 0), 1.0)
    neto_clp = (neto * fx).round()
    # publicidad en CLP: misma proporción de las líneas sobre el neto de la OC
    prop_pub = (pub.reindex(oc.index).fillna(0) / lineas.reindex(oc.index)).fillna(0).clip(0, 1)

    salida = pd.DataFrame(
        {
            "codigo": oc.index,
            "fecha": oc["FechaEnvio"].str[:10].values,
            "org_cod": oc["CodigoOrganismoPublico"].values,
            "org": oc["OrganismoPublico"].str.strip().values,
            "sector": oc["sector"].values,
            "modalidad": [
                modalidad(p, t, d, c)
                for p, t, d, c in zip(
                    oc["ProcedenciaOC"],
                    oc["CodigoAbreviadoTipoOC"],
                    oc["EsTratoDirecto"],
                    oc["EsCompraAgil"],
                )
            ],
            "causal": oc["ProcedenciaOC"].values,
            "neto": neto_clp.values,
            "pub": (neto_clp * prop_pub).round().values,
            # con impuestos (IVA u otros) = lo que efectivamente se paga; si
            # falta el total, se usa el neto
            "bruto": total_clp.fillna(neto_clp).round().values,
            "pub_bruto": (total_clp.fillna(neto_clp) * prop_pub).round().values,
            "prov_rut": oc["RutSucursal"].str.upper().str.replace(".", "", regex=False).values,
            "prov": oc["NombreProveedor"].str.strip().values,
            "prov_comuna": oc["ComunaProveedor"].values,
            "prov_region": oc["RegionProveedor"].values,
            "rubro": rubro.reindex(oc.index).values,
            "nombre": oc["Nombre"].fillna("").str.slice(0, 140).values,
            "link": oc["Link"].values,
        }
    )
    return salida[salida["neto"].notna()]


def hhi(montos: pd.Series) -> int:
    """Índice Herfindahl-Hirschman (0–10.000) de una serie de montos por proveedor."""
    s = montos[montos > 0]
    if s.sum() <= 0:
        return 0
    return int(round(((s / s.sum()) ** 2).sum() * 10000))


# --------------------------------------------------------------------------
# Scraper
# --------------------------------------------------------------------------


class ChileCompraScraper(BaseScraper):
    nombre = "chilecompra"
    frecuencia = "semanal"

    def __init__(self, *args, sin_descarga: bool = False, **kwargs):
        super().__init__(*args, **kwargs)
        # reprocesa solo la caché versionada (ojo: la clasificación de
        # publicidad se calcula al compactar, así que un cambio en
        # es_publicidad() exige volver a bajar los meses)
        self.sin_descarga = sin_descarga

    def meses(self) -> list[tuple[int, int]]:
        hoy = date.today()
        a, m = DESDE
        salida = []
        while (a, m) < (hoy.year, hoy.month):  # solo meses cerrados
            salida.append((a, m))
            a, m = (a + 1, 1) if m == 12 else (a, m + 1)
        return salida

    def _cache(self, anno: int, mes: int) -> Path:
        return CACHE_DIR / f"oc-{anno}-{mes:02d}.csv.gz"

    def _bajar_mes(self, anno: int, mes: int) -> pd.DataFrame | None:
        url = URL_MES.format(anno=anno, mes=mes)
        with tempfile.TemporaryDirectory() as tmp:
            destino = Path(tmp) / "mes.zip"
            with self.client.stream("GET", url, timeout=600) as r:
                if r.status_code == 404:
                    return None
                r.raise_for_status()
                with open(destino, "wb") as f:
                    for bloque in r.iter_bytes(1 << 20):
                        f.write(bloque)
            with zipfile.ZipFile(destino) as z:
                nombre = next(n for n in z.namelist() if n.lower().endswith(".csv"))
                partes = []
                with z.open(nombre) as fh:
                    lector = pd.read_csv(
                        io.TextIOWrapper(fh, encoding="latin1"),
                        sep=";",
                        dtype=str,
                        usecols=lambda c: c in COLUMNAS,
                        on_bad_lines="skip",
                        chunksize=200_000,
                    )
                    for ch in lector:
                        partes.append(
                            ch[ch["RegionUnidadCompra"].str.contains("Coquimbo", na=False)]
                        )
        return compactar(pd.concat(partes, ignore_index=True))

    def recolectar(self) -> pd.DataFrame:
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        meses = self.meses()
        refrescar = set(meses[-MESES_REFRESCO:])
        for anno, mes in [] if self.sin_descarga else meses:
            archivo = self._cache(anno, mes)
            if archivo.exists() and (anno, mes) not in refrescar:
                continue
            try:
                oc = self._bajar_mes(anno, mes)
            except Exception as e:  # un mes caído no debe tumbar los demás
                print(f"  {anno}-{mes:02d}: error {e}")
                self.stats["errores"] += 1
                continue
            if oc is None:
                print(f"  {anno}-{mes:02d}: aún no publicado")
                continue
            nuevo = not archivo.exists()
            oc.to_csv(archivo, index=False, compression="gzip")
            self.stats["nuevos" if nuevo else "actualizados"] += 1
            print(f"  {anno}-{mes:02d}: {len(oc)} OC")
            time.sleep(1)

        try:
            r = self.client.get(URL_ERRONEAS, timeout=60)
            r.raise_for_status()
            erroneas = set(
                pd.read_csv(io.StringIO(r.content.decode("latin1")), sep=";", dtype=str)["numoc"]
            )
        except Exception as e:
            print(f"  sin listado de OC erróneas: {e}")
            erroneas = set()

        archivos = sorted(CACHE_DIR.glob("oc-*.csv.gz"))
        df = pd.concat(
            [pd.read_csv(a, dtype={"org_cod": str, "prov_rut": str}) for a in archivos],
            ignore_index=True,
        )
        df = df[~df["codigo"].isin(erroneas)].drop_duplicates("codigo", keep="last")
        print(
            f"  {len(df)} OC en {len(archivos)} meses "
            f"({len(erroneas)} erróneas en el listado oficial)"
        )
        return df

    def procesar(self, df: pd.DataFrame) -> dict:
        df = df.copy()
        df["fecha"] = pd.to_datetime(df["fecha"], errors="coerce")
        df = df[df["fecha"].notna()]
        df["anno"] = df["fecha"].dt.year
        df["mes"] = df["fecha"].dt.strftime("%Y-%m")
        df["comuna_id"] = df["org_cod"].map(MUNICIPIOS)
        df["es_muni"] = df["comuna_id"].notna()
        df["prov_local"] = df["prov_region"].fillna("").str.contains("Coquimbo")
        mods = ["licitacion", "trato_directo", "compra_agil", "convenio_marco", "otra"]
        annos = sorted(df["anno"].unique().tolist())
        ultimo_mes = df["mes"].max()
        # años completos para indicadores estacionales (% de diciembre)
        annos_completos = [a for a in annos if (df["anno"] == a).any() and f"{a}-12" <= ultimo_mes]

        organismos = []
        top_prov_org = {}
        rubros_org = {}
        for cod, g in df.groupby("org_cod"):
            por_prov = g.groupby("prov_rut")["neto"].sum().sort_values(ascending=False)
            total = float(g["neto"].sum())
            gc = g[g["anno"].isin(annos_completos)]
            org = {
                "cod": cod,
                "nombre": g["org"].iloc[-1],
                "sector": g["sector"].iloc[-1],
                "comuna_id": MUNICIPIOS.get(cod),
                "es_gore": cod == GORE,
                "oc": int(len(g)),
                "total": round(total),
                "por_anno": {
                    str(a): round(float(g.loc[g["anno"] == a, "neto"].sum())) for a in annos
                },
                "modalidades": {
                    m: round(float(g.loc[g["modalidad"] == m, "neto"].sum())) for m in mods
                },
                "oc_modalidad": {m: int((g["modalidad"] == m).sum()) for m in mods},
                "proveedores": int(g["prov_rut"].nunique()),
                "hhi": hhi(por_prov),
                "pct_top1": round(100 * float(por_prov.iloc[0]) / total, 1) if total > 0 else 0,
                "pct_local": round(100 * float(g.loc[g["prov_local"], "neto"].sum()) / total, 1)
                if total > 0
                else 0,
                "pct_diciembre": (
                    round(
                        100
                        * float(gc.loc[gc["fecha"].dt.month == 12, "neto"].sum())
                        / float(gc["neto"].sum()),
                        1,
                    )
                    if len(gc) and gc["neto"].sum() > 0
                    else None
                ),
                "publicidad": round(float(g["pub"].sum())),
                "publicidad_por_anno": {
                    str(a): round(float(g.loc[g["anno"] == a, "pub"].sum())) for a in annos
                },
            }
            organismos.append(org)
            nombres = g.drop_duplicates("prov_rut", keep="last").set_index("prov_rut")["prov"]
            top_prov_org[cod] = [
                {
                    "rut": rut,
                    "nombre": nombres.get(rut),
                    "monto": round(float(m)),
                    "oc": int((g["prov_rut"] == rut).sum()),
                    "pct": round(100 * float(m) / total, 1) if total else 0,
                }
                for rut, m in por_prov.head(10).items()
            ]
            rubros_org[cod] = [
                {"rubro": r, "monto": round(float(m))}
                for r, m in g.groupby("rubro")["neto"]
                .sum()
                .sort_values(ascending=False)
                .head(8)
                .items()
            ]
        organismos.sort(key=lambda o: -o["total"])

        mensual = []
        for mes, g in df.groupby("mes"):
            mu = g[g["es_muni"]]
            mensual.append(
                {
                    "mes": mes,
                    "total": round(float(g["neto"].sum())),
                    "municipal": round(float(mu["neto"].sum())),
                    "publicidad": round(float(g["pub"].sum())),
                    "publicidad_municipal": round(float(mu["pub"].sum())),
                    "trato_directo": round(
                        float(g.loc[g["modalidad"] == "trato_directo", "neto"].sum())
                    ),
                    "oc": int(len(g)),
                }
            )
        mensual_muni = {
            cid: [
                {
                    "mes": mes,
                    "total": round(float(s["neto"].sum())),
                    "publicidad": round(float(s["pub"].sum())),
                }
                for mes, s in g.groupby("mes")
            ]
            for cid, g in df[df["es_muni"]].groupby("comuna_id")
        }

        def proveedores(
            sub: pd.DataFrame, n: int, campo: str = "neto", n_compradores: int | None = 3
        ) -> list[dict]:
            sub = sub[sub[campo] > 0]
            agg = (
                sub.groupby("prov_rut")
                .agg(
                    monto=(campo, "sum"),
                    oc=("codigo", "size"),
                    organismos=("org_cod", "nunique"),
                    nombre=("prov", "last"),
                    comuna=("prov_comuna", "last"),
                    region=("prov_region", "last"),
                )
                .sort_values("monto", ascending=False)
                .head(n)
            )
            salida = []
            for rut, r in agg.iterrows():
                compradores = (
                    sub[sub["prov_rut"] == rut]
                    .groupby("org")[campo]
                    .sum()
                    .sort_values(ascending=False)
                )
                if n_compradores:
                    compradores = compradores.head(n_compradores)
                salida.append(
                    {
                        "rut": rut,
                        "nombre": r["nombre"],
                        "comuna": r["comuna"],
                        "region": r["region"],
                        "monto": round(float(r["monto"])),
                        "oc": int(r["oc"]),
                        "organismos": int(r["organismos"]),
                        "compradores": [
                            {"org": o, "monto": round(float(m))} for o, m in compradores.items()
                        ],
                    }
                )
            return salida

        td = df[df["modalidad"] == "trato_directo"]
        causales = (
            td.groupby("causal")["neto"]
            .agg(["sum", "size"])
            .sort_values("sum", ascending=False)
            .reset_index()
        )

        def lista_oc(sub: pd.DataFrame, n: int, campo: str = "neto") -> list[dict]:
            return [
                {
                    "codigo": r.codigo,
                    "fecha": r.fecha.strftime("%Y-%m-%d"),
                    "org": r.org,
                    "comuna_id": r.comuna_id if isinstance(r.comuna_id, str) else None,
                    "prov": r.prov,
                    "prov_rut": r.prov_rut,
                    "monto": round(float(getattr(r, campo))),
                    "causal": r.causal,
                    "nombre": r.nombre,
                    "link": r.link,
                }
                for r in sub.sort_values(campo, ascending=False).head(n).itertuples()
            ]

        pub = df[df["pub"] > 0]
        rubros_region = df.groupby("rubro")["neto"].sum().sort_values(ascending=False).head(12)

        def mensual_de(sub: pd.DataFrame) -> list[dict]:
            salida = []
            for mes, g in sub.groupby("mes"):
                mu = g[g["es_muni"]]
                salida.append(
                    {
                        "mes": mes,
                        "total": round(float(g["neto"].sum())),
                        "municipal": round(float(mu["neto"].sum())),
                        "publicidad": round(float(g["pub"].sum())),
                        "publicidad_municipal": round(float(mu["pub"].sum())),
                        "trato_directo": round(
                            float(g.loc[g["modalidad"] == "trato_directo", "neto"].sum())
                        ),
                        "oc": int(len(g)),
                    }
                )
            return salida

        def periodo(sub: pd.DataFrame, completos: list[int]) -> dict:
            """Bloque compacto con todo lo que muestra /compras-publicas/ para un
            período (un año o el total). `completos`: años con diciembre cerrado,
            para el % comprometido en diciembre."""
            total_p = float(sub["neto"].sum())
            orgs = []
            for cod, g in sub.groupby("org_cod"):
                t = float(g["neto"].sum())
                pp = g.groupby("prov_rut")["neto"].sum()
                gc = g[g["anno"].isin(completos)]
                orgs.append(
                    {
                        "cod": cod,
                        "nombre": g["org"].iloc[-1],
                        "sector": g["sector"].iloc[-1],
                        "comuna_id": MUNICIPIOS.get(cod),
                        "es_gore": cod == GORE,
                        "oc": int(len(g)),
                        "total": round(t),
                        "modalidades": {
                            m: round(float(g.loc[g["modalidad"] == m, "neto"].sum())) for m in mods
                        },
                        "proveedores": int(g["prov_rut"].nunique()),
                        "pct_top1": round(100 * float(pp.max()) / t, 1) if t > 0 else 0,
                        "pct_local": round(100 * float(g.loc[g["prov_local"], "neto"].sum()) / t, 1)
                        if t > 0
                        else 0,
                        "pct_diciembre": round(
                            100
                            * float(gc.loc[gc["fecha"].dt.month == 12, "neto"].sum())
                            / float(gc["neto"].sum()),
                            1,
                        )
                        if len(gc) and gc["neto"].sum() > 0
                        else None,
                        "publicidad": round(float(g["pub"].sum())),
                    }
                )
            orgs.sort(key=lambda o: -o["total"])
            td_p = sub[sub["modalidad"] == "trato_directo"]
            caus = (
                td_p.groupby("causal")["neto"]
                .agg(["sum", "size"])
                .sort_values("sum", ascending=False)
            )
            pub_p = sub[sub["pub"] > 0]
            rub = sub.groupby("rubro")["neto"].sum().sort_values(ascending=False).head(12)
            return {
                "meta": {
                    "desde": sub["mes"].min(),
                    "hasta": sub["mes"].max(),
                    "oc": int(len(sub)),
                    "organismos": int(sub["org_cod"].nunique()),
                    "proveedores": int(sub["prov_rut"].nunique()),
                    "total": round(total_p),
                    "municipal": round(float(sub.loc[sub["es_muni"], "neto"].sum())),
                    "publicidad": round(float(sub["pub"].sum())),
                    "pct_local": round(
                        100 * float(sub.loc[sub["prov_local"], "neto"].sum()) / total_p, 1
                    )
                    if total_p
                    else 0,
                    "modalidades": {
                        m: round(float(sub.loc[sub["modalidad"] == m, "neto"].sum())) for m in mods
                    },
                },
                "organismos": orgs,
                "mensual": mensual_de(sub),
                "causales_trato_directo": [
                    {"causal": c, "monto": round(float(r["sum"])), "oc": int(r["size"])}
                    for c, r in caus.head(9).iterrows()
                ],
                "tratos_directos_municipales": lista_oc(td_p[td_p["es_muni"]], 10),
                "top_proveedores_municipales": proveedores(sub[sub["es_muni"]], 20),
                "rubros_region": [{"rubro": r, "monto": round(float(m))} for r, m in rub.items()],
                "publicidad_proveedores": proveedores(pub_p, 15, "pub", n_compradores=None),
            }

        periodos = {"todo": periodo(df, annos_completos)}
        for a in annos:
            periodos[str(a)] = periodo(df[df["anno"] == a], [a] if a in annos_completos else [])
        if "bruto" in df:
            dfi = df.assign(
                neto=df["bruto"].fillna(df["neto"]), pub=df["pub_bruto"].fillna(df["pub"])
            )
            periodos_iva = {"todo": periodo(dfi, annos_completos)}
            for a in annos:
                periodos_iva[str(a)] = periodo(
                    dfi[dfi["anno"] == a], [a] if a in annos_completos else []
                )
        else:
            periodos_iva = periodos

        return {
            "periodos": periodos,
            "periodos_iva": periodos_iva,
            "meta": {
                "generado": datetime.now().isoformat(timespec="seconds"),
                "desde": df["mes"].min(),
                "hasta": ultimo_mes,
                "annos": [str(a) for a in annos],
                "annos_completos": [str(a) for a in annos_completos],
                "oc": int(len(df)),
                "organismos": int(df["org_cod"].nunique()),
                "proveedores": int(df["prov_rut"].nunique()),
                "total": round(float(df["neto"].sum())),
                "municipal": round(float(df.loc[df["es_muni"], "neto"].sum())),
                "publicidad": round(float(df["pub"].sum())),
                "pct_local": round(
                    100 * float(df.loc[df["prov_local"], "neto"].sum()) / float(df["neto"].sum()), 1
                ),
                "modalidades": {
                    m: round(float(df.loc[df["modalidad"] == m, "neto"].sum())) for m in mods
                },
                "fuente": "https://datos-abiertos.chilecompra.cl/descargas/ordenes-y-licitaciones",
            },
            "organismos": organismos,
            "mensual": mensual,
            "mensual_municipal": mensual_muni,
            "top_proveedores": proveedores(df, 40),
            "top_proveedores_municipales": proveedores(df[df["es_muni"]], 40),
            "top_proveedores_organismo": top_prov_org,
            "rubros_organismo": rubros_org,
            "rubros_region": [
                {"rubro": r, "monto": round(float(m))} for r, m in rubros_region.items()
            ],
            "tratos_directos": lista_oc(td, 40),
            "tratos_directos_municipales": lista_oc(td[td["es_muni"]], 40),
            "tratos_directos_organismo": {cod: lista_oc(g, 5) for cod, g in td.groupby("org_cod")},
            "causales_trato_directo": [
                {"causal": r["causal"], "monto": round(float(r["sum"])), "oc": int(r["size"])}
                for _, r in causales.head(15).iterrows()
            ],
            "publicidad": {
                "proveedores": proveedores(pub, 40, "pub", n_compradores=None),
                "oc_mayores": lista_oc(pub, 30, "pub"),
            },
            "probidad": self._cruce_probidad(df),
            "_resumen_bd": [
                (o["cod"], a, o["nombre"], o["por_anno"][a], o["publicidad_por_anno"][a])
                for o in organismos
                for a in o["por_anno"]
            ],
        }

    # ------------------------------------------------------------------
    def _cruce_probidad(self, df: pd.DataFrame) -> list[dict]:
        """RUT de sociedades declaradas en InfoProbidad que aparecen como proveedores."""
        archivo = PROCESSED_DIR / "declaracion-patrimonio.json"
        if not archivo.exists():
            return []
        declaraciones = [
            d
            for d in json.loads(archivo.read_text(encoding="utf-8"))
            if d.get("sociedades_n", 0) > 0
        ]
        sociedades = []
        for d in declaraciones:
            try:
                r = self.client.get(d["fuente_url"], timeout=60)
                r.raise_for_status()
            except Exception as e:
                print(f"  InfoProbidad {d['fuente_url']}: {e}")
                continue
            sociedades += [
                {
                    **s,
                    "autoridad_id": d["autoridad_id"],
                    "fuente_url": d["fuente_url"],
                    "fecha_declaracion": d["fecha_declaracion"],
                }
                for s in extraer_sociedades(r.text)
            ]
            time.sleep(1)
        coincidencias = []
        vistos = set()
        for s in sociedades:
            clave = (s["autoridad_id"], s["rut"])
            if clave in vistos:
                continue
            vistos.add(clave)
            sub = df[df["prov_rut"] == s["rut"]]
            if sub.empty:
                continue
            coincidencias.append(
                {
                    **s,
                    "monto": round(float(sub["neto"].sum())),
                    "oc": int(len(sub)),
                    "compradores": [
                        {"org": o, "monto": round(float(m)), "oc": int(n)}
                        for o, (m, n) in sub.groupby("org")["neto"].agg(["sum", "size"]).iterrows()
                    ],
                    "modalidades": sub["modalidad"].value_counts().to_dict(),
                    "desde": sub["fecha"].min().strftime("%Y-%m-%d"),
                    "hasta": sub["fecha"].max().strftime("%Y-%m-%d"),
                    # detalle por orden: el sitio lo compara con el inicio del
                    # período de la autoridad (una venta anterior al cargo no
                    # tiene el mismo peso que una durante el ejercicio)
                    "ordenes": [
                        {
                            "codigo": r.codigo,
                            "fecha": r.fecha.strftime("%Y-%m-%d"),
                            "org": r.org,
                            "org_cod": r.org_cod,
                            "monto": round(float(r.neto)),
                            "modalidad": r.modalidad,
                            "link": r.link,
                        }
                        for r in sub.sort_values("fecha").itertuples()
                    ],
                }
            )
        print(
            f"  InfoProbidad: {len(sociedades)} sociedades con RUT, "
            f"{len(coincidencias)} proveedoras"
        )
        return coincidencias

    def guardar(self, datos: dict) -> None:
        self.db.execute(
            """CREATE TABLE IF NOT EXISTS compras_organismo_anno (
                org_cod TEXT, anno INTEGER, organismo TEXT, monto_neto INTEGER,
                publicidad INTEGER, actualizado_en TEXT, PRIMARY KEY (org_cod, anno))"""
        )
        ahora = datetime.now().isoformat()
        self.db.executemany(
            """INSERT INTO compras_organismo_anno VALUES (?, ?, ?, ?, ?, ?)
               ON CONFLICT(org_cod, anno) DO UPDATE SET organismo = excluded.organismo,
               monto_neto = excluded.monto_neto, publicidad = excluded.publicidad,
               actualizado_en = excluded.actualizado_en""",
            [(c, int(a), n, m, p, ahora) for c, a, n, m, p in datos.pop("_resumen_bd")],
        )
        self.db.commit()
        self._datos = datos

    def exportar_json(self) -> None:
        PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
        # allow_nan=False: un NaN de pandas (sector o comuna vacíos) rompe
        # el import de JSON en Astro; sin_nan() los pasa a null
        (PROCESSED_DIR / "compras-publicas.json").write_text(
            json.dumps(
                sin_nan(self._datos), ensure_ascii=False, separators=(",", ":"), allow_nan=False
            ),
            encoding="utf-8",
        )
        print(f"Exportado compras-publicas.json ({len(self._datos['organismos'])} organismos)")


def sin_nan(valor):
    """Reemplaza NaN (float) por None en estructuras anidadas."""
    if isinstance(valor, float) and valor != valor:
        return None
    if isinstance(valor, dict):
        return {k: sin_nan(v) for k, v in valor.items()}
    if isinstance(valor, list | tuple):
        return [sin_nan(v) for v in valor]
    return valor


def extraer_sociedades(pagina: str) -> list[dict]:
    """Sociedades (razón social, RUT, %, controlador) de una ficha completa de InfoProbidad."""
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", pagina, flags=re.S)
    t = html.unescape(re.sub(r"<[^>]+>", "|", t))
    t = re.sub(r"\s*\|[\s|]*", " | ", t)
    i = t.find("Declaración completa de")
    t = t[i:] if i >= 0 else t
    ini = t.find("Comunidades, sociedades, empresas | Título")
    if ini < 0:
        return []
    fin = t.find("Comunidades, sociedades, empresas en el extranjero", ini)
    seccion = t[ini : fin if fin > 0 else None]
    salida = []
    for m in re.finditer(
        r"Nombre o Razón Social \| ([^|]*?) \| (?:R\.U\.T\.|RUT) \| ([\d\.kK]+-[\dkK])"
        r"((?:(?!Nombre o Razón Social).){0,600})",
        seccion,
    ):
        pct = re.search(r"Porcentaje \| ([\d,\.]+)", m.group(3))
        ctrl = re.search(r"Controlador \| (\w+)", m.group(3))
        salida.append(
            {
                "razon_social": m.group(1).strip(),
                "rut": m.group(2).upper().replace(".", ""),
                "porcentaje": pct.group(1) if pct else None,
                "controlador": (ctrl.group(1).lower() == "true") if ctrl else None,
            }
        )
    return salida


if __name__ == "__main__":
    import sys

    ChileCompraScraper(sin_descarga="--sin-descarga" in sys.argv).ejecutar()
