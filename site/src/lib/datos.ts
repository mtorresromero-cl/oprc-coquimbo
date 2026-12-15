import fs from 'node:fs';
import path from 'node:path';
import { SEXO_AUTORIDAD } from './sexo-autoridades';

export interface Autoridad {
	id: string;
	nombre: string;
	apellido: string;
	nombre_completo: string;
	cargo: string;
	partido: string | null;
	pacto: string | null;
	comuna: string | null;
	distrito: string | null;
	circunscripcion: string | null;
	periodo_inicio: string | null;
	periodo_fin: string | null;
	foto_url: string | null;
	email: string | null;
	activo: number;
	fuente: string | null;
	actualizado_en: string | null;
}

export interface Comuna {
	id: string;
	nombre: string;
	provincia: string;
	poblacion: number | null;
	superficie_km2: number | null;
	geojson: string | null;
	actualizado_en: string | null;
}

export interface Voto {
	autoridad_id: string;
	voto: string;
}

export interface VotacionSesion {
	id: string;
	camara: string;
	fecha: string;
	numero_sesion: string | null;
	descripcion: string | null;
	resultado: string | null;
	votos_favor: number | null;
	votos_contra: number | null;
	abstenciones: number | null;
	fuente_url: string | null;
	votos: Voto[];
}

export interface Mocion {
	autoridad_id: string;
	fecha: string;
	rol: string;
	boletin: string;
	titulo: string;
	estado?: string;
	url_bcn: string;
}

export interface PresupuestoItem {
	comuna_id: string;
	anno: number;
	tipo: string;
	categoria: string;
	subcategoria: string;
	monto: number;
	fuente_url: string;
}

export interface DelincuenciaItem {
	comuna_id: string;
	anno: number;
	mes: number;
	delito: string;
	cantidad: number;
}

export interface PersonalItem {
	comuna_id: string;
	anno: number;
	mes: number;
	area: string;
	tipo_contrato: string;
	dotacion: number;
	remuneracion_total: number;
	fuente_url: string;
}

export interface RemuneracionAutoridad {
	comuna_id: string;
	anno: number;
	mes: number;
	cargo: string;
	remuneracion_bruta: number;
	fuente_url: string;
}

export interface DeclaracionPatrimonio {
	autoridad_id: string;
	fecha_declaracion: string;
	tipo_declaracion: string | null;
	cargo_declarado: string | null;
	organismo: string | null;
	bienes_inmuebles_n: number;
	vehiculos_n: number;
	sociedades_n: number;
	valores_monto: number;
	pasivos_tiene: number;
	pasivos_monto: number;
	fuente_url: string;
}

export interface AsistenciaResumen {
	autoridad_id: string;
	camara: 'camara' | 'senado';
	// año calendario para diputados (camara.cl); número de legislatura para
	// senadores (senado.cl no reporta por año calendario) — no comparar
	// directamente entre cámaras, usar etiquetaPeriodoAsistencia().
	anno: number;
	total_sesiones: number;
	sesiones_computables: number;
	asistencias: number;
	ausencias_justificadas: number;
	ausencias_sin_justificar: number;
	fuente_url: string;
}

export function etiquetaPeriodoAsistencia(r: AsistenciaResumen): string {
	return r.camara === 'senado' ? `Legislatura ${r.anno}` : String(r.anno);
}

export interface ParticipacionElectoral {
	jornada: string;
	anno: number;
	etiqueta: string;
	tipos_relacionados: string;
	comuna_id: string;
	inscritos: number;
	votantes: number;
	participacion_pct: number;
}

export interface PadronDemografico {
	jornada: string;
	anno: number;
	comuna_id: string;
	sexo: string;
	rango_etario: string;
	extranjero: number;
	votantes: number;
}

export interface ResultadoElectoral {
	eleccion_tipo: string;
	anno: number;
	comuna_id: string | null;
	candidato: string;
	partido: string | null;
	pacto: string | null;
	votos: number;
	porcentaje: number | null;
	electo: number;
	cargo: string | null;
	fuente_url: string | null;
}

export interface AsistenciaSesionDiputado {
	autoridad_id: string;
	fecha: string;
	numero_sesion: string;
	presente: number;
	justificacion: string | null;
	fuente_url: string;
}

import autoridadesRaw from '../../../data/processed/autoridades.json';
import comunasRaw from '../../../data/processed/comunas.json';
import votacionesRaw from '../../../data/processed/votaciones.json';
import votacionesCoreRaw from '../../../data/processed/votaciones-core.json';
import votacionesCamaraRaw from '../../../data/processed/votaciones-camara.json';
import mocionesRaw from '../../../data/processed/mociones.json';
import mocionesSenadoresRaw from '../../../data/processed/mociones-senadores.json';
import presupuestoRaw from '../../../data/processed/presupuesto-municipal.json';
import delincuenciaRaw from '../../../data/processed/delincuencia.json';
import personalRaw from '../../../data/processed/personal-municipal.json';
import remuneracionAutoridadRaw from '../../../data/processed/remuneracion-autoridad.json';
import declaracionesPatrimonioRaw from '../../../data/processed/declaracion-patrimonio.json';
import asistenciaResumenDiputadosRaw from '../../../data/processed/asistencia-resumen-diputados.json';
import asistenciaResumenSenadoresRaw from '../../../data/processed/asistencia-resumen-senadores.json';
import asistenciaDiputadosRaw from '../../../data/processed/asistencia-diputados.json';
import participacionRaw from '../../../data/processed/participacion-electoral.json';
import resultadosHistoricosRaw from '../../../data/processed/resultados-electorales-historicos.json';
import resultadosRecientesRaw from '../../../data/processed/resultados-electorales-recientes.json';
import padronDemograficoRaw from '../../../data/processed/padron-demografico.json';
import gastoParlamentarioRaw from '../../../data/processed/gasto-parlamentario.json';
import analisisIntervencionesRaw from '../../../data/processed/analisis-intervenciones.json';
import analisisIntervencionesSenadoRaw from '../../../data/processed/analisis-intervenciones-senado.json';
import analisisPrensaRaw from '../../../data/processed/analisis-prensa.json';

export const autoridades: Autoridad[] = autoridadesRaw as Autoridad[];
export const comunas: Comuna[] = comunasRaw as Comuna[];
export const votaciones: VotacionSesion[] = votacionesRaw as VotacionSesion[];
export const votacionesCore: VotacionSesion[] = votacionesCoreRaw as VotacionSesion[];
export const votacionesCamara: VotacionSesion[] = votacionesCamaraRaw as VotacionSesion[];
export const mociones: Mocion[] = [
	...(mocionesRaw as Mocion[]),
	...(mocionesSenadoresRaw as Mocion[]),
];
export const presupuesto: PresupuestoItem[] = presupuestoRaw as PresupuestoItem[];
export const delincuencia: DelincuenciaItem[] = delincuenciaRaw as DelincuenciaItem[];
export const personal: PersonalItem[] = personalRaw as PersonalItem[];
export const remuneracionAutoridad: RemuneracionAutoridad[] = remuneracionAutoridadRaw as RemuneracionAutoridad[];
export const declaracionesPatrimonio: DeclaracionPatrimonio[] =
	declaracionesPatrimonioRaw as DeclaracionPatrimonio[];
export const asistenciaResumen: AsistenciaResumen[] = [
	...(asistenciaResumenDiputadosRaw as AsistenciaResumen[]),
	...(asistenciaResumenSenadoresRaw as AsistenciaResumen[]),
];
export const asistenciaDiputados: AsistenciaSesionDiputado[] =
	asistenciaDiputadosRaw as AsistenciaSesionDiputado[];
export const participacionElectoral: ParticipacionElectoral[] =
	participacionRaw as ParticipacionElectoral[];
export const resultadosElectorales: ResultadoElectoral[] = [
	...(resultadosHistoricosRaw as ResultadoElectoral[]),
	...(resultadosRecientesRaw as ResultadoElectoral[]),
];
export const padronDemografico: PadronDemografico[] = padronDemograficoRaw as PadronDemografico[];

export interface GastoParlamentario {
	autoridad_id: string;
	anno: number;
	mes: number;
	categoria: string;
	publicado: number;
	monto: number | null;
	cantidad: number | null;
	detalle: string | null;
	fuente_url: string | null;
}
export const gastoParlamentario: GastoParlamentario[] = gastoParlamentarioRaw as GastoParlamentario[];

export interface PalabraFrecuencia {
	palabra: string;
	n: number;
}
export interface AnalisisIntervenciones {
	top_palabras_por_autoridad: Record<string, PalabraFrecuencia[]>;
	top_palabras_total: PalabraFrecuencia[];
	tendencia: { meses: string[]; palabras: string[]; serie: Record<string, number[]> };
	coocurrencia: {
		nodos: PalabraFrecuencia[];
		enlaces: { a: string; b: string; peso: number }[];
	};
	participacion: Record<string, { intervenciones: number; segundos: number; con_texto: number }>;
	segundos_estimados: boolean;
	tasa_palabras_por_segundo_calibracion: number | null;
	ultima_fecha_registrada: string | null;
	total_intervenciones: number;
	total_con_texto: number;
	total_palabras_corpus: number;
}
export const analisisIntervenciones: AnalisisIntervenciones =
	analisisIntervencionesRaw as AnalisisIntervenciones;
export const analisisIntervencionesSenado: AnalisisIntervenciones =
	analisisIntervencionesSenadoRaw as AnalisisIntervenciones;

export interface AnalisisPrensa {
	top_palabras_por_medio: Record<string, PalabraFrecuencia[]>;
	top_palabras_total: PalabraFrecuencia[];
	top_palabras_por_semana: Record<string, PalabraFrecuencia[]>;
	tendencia: { semanas: string[]; palabras: string[]; serie: Record<string, number[]> };
	tendencia_por_medio: Record<string, { medios: string[]; serie: Record<string, number[]> }>;
	coocurrencia: {
		nodos: PalabraFrecuencia[];
		enlaces: { a: string; b: string; peso: number }[];
	};
	menciones_por_comuna: { comuna_id: string; n: number }[];
	total_articulos: number;
	total_palabras_corpus: number;
}
export const analisisPrensa: AnalisisPrensa = analisisPrensaRaw as AnalisisPrensa;

export function presupuestoDeComuna(comunaId: string) {
	return presupuesto.filter((p) => p.comuna_id === comunaId);
}

const MESES_URL = [
	'enero',
	'febrero',
	'marzo',
	'abril',
	'mayo',
	'junio',
	'julio',
	'agosto',
	'septiembre',
	'octubre',
	'noviembre',
	'diciembre',
];
const TRIMESTRE_NUMERO: Record<string, string> = { i: 'I', ii: 'II', iii: 'III', iv: 'IV' };

/**
 * El mes/trimestre exacto de un balance de presupuesto no se guarda como
 * campo aparte (solo el año) — el nombre del archivo casi siempre lo trae
 * igual (ej. "...JULIO+2026...", "...II-TRIM-2026..."), así que se
 * extrae de ahí para mostrarlo como nota. Si el nombre no lo especifica
 * (ej. La Serena, con un ID de documento genérico), devuelve null.
 */
export function periodoDesdeFuenteUrl(
	url: string | null | undefined,
	annoFallback?: number | null
): string | null {
	if (!url) return null;
	const texto = decodeURIComponent(url).toLowerCase();

	const trim = texto.match(/\b(i{1,3}|iv)[\s-]+trim(?:estre)?[\s-]*(\d{4})?/);
	if (trim) {
		const numero = TRIMESTRE_NUMERO[trim[1]] ?? trim[1].toUpperCase();
		const anno = trim[2] ?? annoFallback;
		return `${numero} trimestre${anno ? ' ' + anno : ''}`;
	}

	for (const mes of MESES_URL) {
		// el año no siempre queda pegado al mes en el nombre del archivo
		// (ej. Paihuano: "...MES+JULIO-+INGRESOS.pdf", sin año) — si no
		// aparece ahí, se usa el año de la fila (siempre disponible).
		const regex = new RegExp(`${mes}[\\s+_-]*(?:de[\\s+_-]*)?(\\d{4})?`);
		const m = texto.match(regex);
		if (m) {
			const anno = m[1] ?? annoFallback;
			return `${mes.charAt(0).toUpperCase()}${mes.slice(1)}${anno ? ' ' + anno : ''}`;
		}
	}
	return null;
}

export function personalDeComuna(comunaId: string) {
	// personal acumula histórico (varias corridas pueden dejar más de un
	// mes por comuna) — se muestra el mes más reciente de CADA categoría
	// (área × tipo de contrato) por separado, no un único mes global para
	// toda la comuna: filtrar por un solo período descartaba categorías
	// reales que simplemente se actualizaron en una corrida distinta (ej.
	// Paihuano: salud/honorarios quedó en junio mientras el resto ya
	// estaba en julio) en vez de ser filas duplicadas a limpiar.
	const masReciente = new Map<string, (typeof personal)[number]>();
	for (const p of personal) {
		if (p.comuna_id !== comunaId) continue;
		const clave = `${p.area}|${p.tipo_contrato}`;
		const actual = masReciente.get(clave);
		if (!actual || p.anno * 100 + p.mes > actual.anno * 100 + actual.mes) {
			masReciente.set(clave, p);
		}
	}
	return [...masReciente.values()];
}

export function remuneracionAutoridadDeComuna(comunaId: string) {
	// el histórico no se pisa: si el mismo cargo aparece en más de un mes
	// (ej. una corrida vieja que quedó con enero, más la corrida nueva con
	// julio), se muestra solo el mes más reciente de cada cargo.
	const masReciente = new Map<string, (typeof remuneracionAutoridad)[number]>();
	for (const r of remuneracionAutoridad) {
		if (r.comuna_id !== comunaId) continue;
		const actual = masReciente.get(r.cargo);
		if (!actual || r.anno * 100 + r.mes > actual.anno * 100 + actual.mes) {
			masReciente.set(r.cargo, r);
		}
	}
	return [...masReciente.values()];
}

export interface ComparativaMunicipal {
	comuna_id: string;
	nombre: string;
	periodoPersonal: string | null;
	dotacionTotal: number;
	remuneracionTotal: number;
	dotacionPlanta: number;
	dotacionContrata: number;
	dotacionHonorarios: number;
	tienePresupuesto: boolean;
	annoPresupuesto: number | null;
	tieneIngresos: boolean;
	tieneGastos: boolean;
	ingresosTotal: number;
	gastosTotal: number;
}

/**
 * Comparativa entre comunas con los totales que ya tenemos. Son montos
 * absolutos, no per cápita: no tenemos población real todavía (el campo
 * existe en el catálogo pero nunca se completó), así que una comuna
 * grande va a aparecer arriba en dotación/gasto simplemente por tener más
 * habitantes, no porque gaste "peor" que una chica.
 */
export function comparativaMunicipal(): ComparativaMunicipal[] {
	return comunas.map((c) => {
		const suPersonal = personalDeComuna(c.id);
		const suPresupuesto = presupuestoDeComuna(c.id);
		const annoPresupuesto = suPresupuesto.length
			? Math.max(...suPresupuesto.map((p) => p.anno))
			: null;
		const delAnno = suPresupuesto.filter((p) => p.anno === annoPresupuesto);
		// solo se muestran ingresos/gastos verificados a mano contra el BEP
		// oficial: la extracción automática del PDF (usada para Coquimbo y
		// La Serena) puede confundir el monto del mes con el acumulado del
		// año según cómo esté armado el documento de cada comuna, y ya dio
		// una cifra incorrecta para Coquimbo.
		const verificado = (p: PresupuestoItem) => p.categoria.toLowerCase().includes('verificado');
		const ingresosDelAnno = delAnno.filter((p) => p.tipo === 'ingreso' && verificado(p));
		const gastosDelAnno = delAnno.filter((p) => p.tipo === 'gasto' && verificado(p));

		const porTipo = (tipo: string) =>
			suPersonal.filter((p) => p.tipo_contrato === tipo).reduce((s, p) => s + p.dotacion, 0);

		return {
			comuna_id: c.id,
			nombre: c.nombre,
			periodoPersonal: suPersonal[0] ? `${suPersonal[0].mes}/${suPersonal[0].anno}` : null,
			dotacionTotal: suPersonal.reduce((s, p) => s + p.dotacion, 0),
			remuneracionTotal: suPersonal.reduce((s, p) => s + p.remuneracion_total, 0),
			dotacionPlanta: porTipo('planta'),
			dotacionContrata: porTipo('contrata'),
			dotacionHonorarios: porTipo('honorarios'),
			tienePresupuesto: suPresupuesto.length > 0,
			annoPresupuesto,
			// ingreso y gasto se registran como filas separadas del mismo tipo de
			// dato: algunas comunas solo tienen uno de los dos capturado para su
			// año más reciente. 0 filas de un tipo no significa monto real 0.
			tieneIngresos: ingresosDelAnno.length > 0,
			tieneGastos: gastosDelAnno.length > 0,
			ingresosTotal: ingresosDelAnno.reduce((s, p) => s + p.monto, 0),
			gastosTotal: gastosDelAnno.reduce((s, p) => s + p.monto, 0),
		};
	});
}

export const AREA_LABEL: Record<string, string> = {
	municipal: 'Municipal',
	salud: 'Salud',
	educacion: 'Educación',
};

export const TIPO_CONTRATO_LABEL: Record<string, string> = {
	planta: 'Planta',
	contrata: 'Contrata',
	honorarios: 'Honorarios',
};

export function mocionesDeAutoridad(autoridadId: string) {
	return mociones.filter((m) => m.autoridad_id === autoridadId);
}

export function declaracionPatrimonioDeAutoridad(autoridadId: string) {
	return declaracionesPatrimonio.find((d) => d.autoridad_id === autoridadId) ?? null;
}

export function asistenciaResumenDeAutoridad(autoridadId: string) {
	// puede haber más de un período acumulado con el tiempo; se muestra el
	// más reciente, igual que con personalDeComuna.
	const delAutoridad = asistenciaResumen
		.filter((a) => a.autoridad_id === autoridadId)
		.sort((a, b) => b.anno - a.anno);
	return delAutoridad[0] ?? null;
}

export function asistenciaSesionesDeAutoridad(autoridadId: string) {
	return asistenciaDiputados.filter((a) => a.autoridad_id === autoridadId);
}

export const VOTO_LABEL: Record<string, string> = {
	favor: 'A favor',
	contra: 'En contra',
	abstencion: 'Abstención',
	pareo: 'Pareo',
	ausente: 'Ausente',
	inhabilitado: 'Se inhabilita',
	dispensado: 'Dispensado/a de votar',
};

export function votacionesDeAutoridad(autoridadId: string) {
	return [...votaciones, ...votacionesCore, ...votacionesCamara]
		.map((v) => ({ sesion: v, voto: v.votos.find((x) => x.autoridad_id === autoridadId) }))
		.filter((x) => x.voto);
}

export const CARGOS = ['senador', 'diputado', 'gobernador', 'core', 'alcalde', 'concejal'] as const;

// forma "/" — se usa para categorías (filtros, encabezados de columna,
// tipos de elección) que no representan a una sola persona con un sexo
// conocido, sino a un cargo en general
export const CARGO_LABEL: Record<string, string> = {
	alcalde: 'Alcalde/sa',
	concejal: 'Concejal/a',
	core: 'Consejero/a Regional',
	diputado: 'Diputado/a',
	senador: 'Senador/a',
	gobernador: 'Gobernador/a Regional',
};

const CARGO_LABEL_M: Record<string, string> = {
	alcalde: 'Alcalde',
	concejal: 'Concejal',
	core: 'Consejero Regional',
	diputado: 'Diputado',
	senador: 'Senador',
	gobernador: 'Gobernador Regional',
};

const CARGO_LABEL_F: Record<string, string> = {
	alcalde: 'Alcaldesa',
	concejal: 'Concejala',
	core: 'Consejera Regional',
	diputado: 'Diputada',
	senador: 'Senadora',
	gobernador: 'Gobernadora Regional',
};

/**
 * Forma con género — se usa cuando el cargo etiqueta a una persona en
 * particular (una tarjeta, un encabezado de perfil, un ítem seleccionado
 * en el comparador). Si no hay sexo estimado para esa autoridad, cae de
 * vuelta a la forma "/" en vez de adivinar.
 */
export function cargoDeAutoridad(a: { id: string; cargo: string }): string {
	const sexo = sexoAutoridad(a.id);
	if (sexo === 'M') return CARGO_LABEL_M[a.cargo] ?? CARGO_LABEL[a.cargo] ?? a.cargo;
	if (sexo === 'F') return CARGO_LABEL_F[a.cargo] ?? CARGO_LABEL[a.cargo] ?? a.cargo;
	return CARGO_LABEL[a.cargo] ?? a.cargo;
}

export const GRUPO_LABEL: Record<string, string> = {
	senador: 'Senadores',
	diputado: 'Diputados',
	gobernador: 'Gobernador Regional',
	core: 'Consejo Regional',
	alcalde: 'Alcaldes',
	concejal: 'Concejales',
};

// Fotos de autoridades: se suben manualmente a site/public/autoridades/,
// nombradas exactamente como el id de la autoridad (el mismo slug que usa
// su URL /autoridades/{id}/), en jpg/jpeg/png/webp. Si no existe el
// archivo, se usa el fallback de iniciales en el template.
const FOTOS_DIR = path.join(process.cwd(), 'public', 'autoridades');
const EXTENSIONES_FOTO = ['jpg', 'jpeg', 'png', 'webp'];

export function fotoAutoridad(id: string): string | null {
	for (const ext of EXTENSIONES_FOTO) {
		if (fs.existsSync(path.join(FOTOS_DIR, `${id}.${ext}`))) {
			return `/autoridades/${id}.${ext}`;
		}
	}
	return null;
}

export function nombreComuna(comunaId: string | null): string | null {
	if (!comunaId) return null;
	return comunas.find((c) => c.id === comunaId)?.nombre ?? comunaId;
}

const MES_LABEL = [
	'',
	'enero',
	'febrero',
	'marzo',
	'abril',
	'mayo',
	'junio',
	'julio',
	'agosto',
	'septiembre',
	'octubre',
	'noviembre',
	'diciembre',
];

export function nombreMes(mes: number): string {
	return MES_LABEL[mes] ?? String(mes);
}

// 'YYYY-MM-DD' -> '21 de septiembre de 2026'. Parseo manual (no Date()) para
// no depender de timezone: un ISO sin hora se interpreta en UTC, y con
// América/Santiago (UTC-3/-4) el `new Date('2026-09-21').getDate()` local
// puede devolver el día anterior.
export function formatoFechaLarga(iso: string): string {
	const [anno, mes, dia] = iso.split('-').map(Number);
	return `${dia} de ${nombreMes(mes)} de ${anno}`;
}

// El campo partido viene de distintas fuentes (SERVEL, BCN, sitios
// institucionales) sin normalizar: el mismo partido aparece con su nombre
// completo, con sigla entre paréntesis, o solo la sigla. Estas son las
// variantes reales observadas en los datos de diputados/senadores/core/
// gobernador (2026-08-25) — no es una función genérica porque prefiere
// listar explícitamente lo que se está uniendo, en vez de adivinar con un
// regex que podría fusionar partidos distintos por error.
const PARTIDO_ALIAS: Record<string, string> = {
	'Partido Comunista de Chile': 'Partido Comunista',
	'Partido Comunista (PC)': 'Partido Comunista',
	'Partido Socialista de Chile': 'Partido Socialista',
	'Partido Socialista (PS)': 'Partido Socialista',
	'Partido Socialista de Chile (PS)': 'Partido Socialista',
	PS: 'Partido Socialista',
	'Unión Demócrata Independiente (UDI)': 'Unión Demócrata Independiente',
	'Frente Amplio (FA)': 'Frente Amplio',
	'Partido de la Gente (PDG)': 'Partido de la Gente',
	'Partido Nacional Libertario (PNL)': 'Partido Nacional Libertario',
	'Independiente (cupo PC, lista Unidad por Chile)': 'Independiente',
	'Renovación Nacional (RN)': 'Renovación Nacional',
	RN: 'Renovación Nacional',
	'Partido Republicano de Chile': 'Partido Republicano',
	'Partido Demócrata Cristiano (PDC)': 'Partido Demócrata Cristiano',
	DC: 'Partido Demócrata Cristiano',
	'Partido Por la Democracia (PPD)': 'Partido Por la Democracia',
	'Partido Demócratas Chile': 'Partido Demócratas',
	Demócratas: 'Partido Demócratas',
};

/**
 * Nombre normalizado de un partido (autoridades.partido) — mismas
 * variantes reales observadas en los datos (siglas, "de Chile", etc.)
 * unificadas vía PARTIDO_ALIAS de forma explícita, en vez de un regex que
 * podría fusionar partidos distintos por error. Usar en cualquier lugar
 * que muestre o agrupe por partido — si no, dos autoridades del mismo
 * partido con la sigla escrita distinto aparecen como partidos separados
 * (pasaba en el filtro de /autoridades/, que no usaba esto).
 */
export function nombrePartido(partido: string): string {
	return PARTIDO_ALIAS[partido] ?? partido;
}

export interface ComposicionPartido {
	partido: string;
	total: number;
}

/**
 * Composición por partido de las 142 autoridades (alcaldes, concejales,
 * consejeros regionales, gobernador, diputados y senadores).
 */
export function composicionPartidoTodos(): ComposicionPartido[] {
	const conteo = new Map<string, number>();
	for (const a of autoridades) {
		if (!a.partido) continue;
		const partido = nombrePartido(a.partido);
		conteo.set(partido, (conteo.get(partido) ?? 0) + 1);
	}
	return [...conteo.entries()]
		.map(([partido, total]) => ({ partido, total }))
		.sort((a, b) => b.total - a.total);
}

/** Sexo de una autoridad ('M'/'F') — ver sexo-autoridades.ts para la fuente y el método. */
export function sexoAutoridad(id: string): 'M' | 'F' | null {
	return SEXO_AUTORIDAD[id] ?? null;
}

export interface ComposicionGenero {
	sexo: 'M' | 'F';
	label: string;
	total: number;
}

/**
 * Composición por género de las 142 autoridades. A diferencia del resto de
 * los datos del sitio, esto NO viene de ninguna fuente oficial (SERVEL, BCN
 * y el Portal de Transparencia no publican el sexo de cada persona) — se
 * infirió del nombre de pila de cada una, a mano, y los ~4 nombres
 * genuinamente ambiguos se verificaron directamente en vez de adivinar.
 * Ver sexo-autoridades.ts.
 */
export function composicionPorGenero(): ComposicionGenero[] {
	let hombres = 0;
	let mujeres = 0;
	for (const a of autoridades) {
		const s = sexoAutoridad(a.id);
		if (s === 'M') hombres++;
		else if (s === 'F') mujeres++;
	}
	return [
		{ sexo: 'M', label: 'Hombres', total: hombres },
		{ sexo: 'F', label: 'Mujeres', total: mujeres },
	];
}

export interface ComposicionGeneroCargo {
	cargo: string;
	label: string;
	hombres: number;
	mujeres: number;
	total: number;
	hombresPct: number;
	mujeresPct: number;
}

/**
 * Lo mismo que composicionPorGenero() pero desglosado por cargo, para el
 * gráfico de pirámide de la portada. Mismo origen y misma salvedad: no es
 * un dato de ninguna fuente oficial, se infirió del nombre de pila.
 */
export function composicionPorGeneroYCargo(): ComposicionGeneroCargo[] {
	return CARGOS.map((cargo) => {
		let hombres = 0;
		let mujeres = 0;
		for (const a of autoridades) {
			if (a.cargo !== cargo) continue;
			const s = sexoAutoridad(a.id);
			if (s === 'M') hombres++;
			else if (s === 'F') mujeres++;
		}
		const total = hombres + mujeres;
		return {
			cargo,
			label: GRUPO_LABEL[cargo] ?? cargo,
			hombres,
			mujeres,
			total,
			hombresPct: total ? (hombres / total) * 100 : 0,
			mujeresPct: total ? (mujeres / total) * 100 : 0,
		};
	}).filter((c) => c.total > 0);
}

export interface IndiceVotacion {
	autoridad_id: string;
	nombre: string;
	cargo: string;
	favor: number;
	contra: number;
	abstencion: number;
	pareo: number;
	ausente: number;
	inhabilitado: number;
	dispensado: number;
	participacionPct: number;
	alineamientoPct: number | null;
}

function nombreYCargo(autoridadId: string): { nombre: string; cargo: string } {
	const a = autoridades.find((x) => x.id === autoridadId);
	return { nombre: a?.nombre_completo ?? autoridadId, cargo: a?.cargo ?? '' };
}

/**
 * Métricas de votación por autoridad: participación (% de sesiones donde
 * emitió un voto real, contando como ausente tanto los "ausente"
 * explícitos como el simple no-aparecer en la sesión — el Senado no
 * registra ausencias, solo omite a quien no votó) y alineamiento (%, de
 * los votos favor/contra, que coincidieron con el resultado final de la
 * sesión). No se calcula un puntaje único ponderado a propósito: mezclar
 * participación y alineamiento en un solo número requeriría una
 * ponderación arbitraria: se muestran ambas métricas por separado.
 */
export function indiceVotaciones(sesiones: VotacionSesion[], autoridadIds: string[]): IndiceVotacion[] {
	const totalSesiones = sesiones.length;
	return autoridadIds.map((autoridad_id) => {
		const conteo: Record<string, number> = {};
		let alineados = 0;
		let comparables = 0;

		for (const sesion of sesiones) {
			const voto = sesion.votos.find((v) => v.autoridad_id === autoridad_id);
			if (!voto) continue;
			conteo[voto.voto] = (conteo[voto.voto] ?? 0) + 1;

			const esFavorOContra = voto.voto === 'favor' || voto.voto === 'contra';
			if (esFavorOContra && (sesion.resultado === 'aprobado' || sesion.resultado === 'rechazado')) {
				comparables++;
				const alineado =
					(sesion.resultado === 'aprobado' && voto.voto === 'favor') ||
					(sesion.resultado === 'rechazado' && voto.voto === 'contra');
				if (alineado) alineados++;
			}
		}

		const votosReales = (conteo.favor ?? 0) + (conteo.contra ?? 0) + (conteo.abstencion ?? 0) + (conteo.pareo ?? 0);

		return {
			autoridad_id,
			...nombreYCargo(autoridad_id),
			favor: conteo.favor ?? 0,
			contra: conteo.contra ?? 0,
			abstencion: conteo.abstencion ?? 0,
			pareo: conteo.pareo ?? 0,
			ausente: conteo.ausente ?? 0,
			inhabilitado: conteo.inhabilitado ?? 0,
			dispensado: conteo.dispensado ?? 0,
			participacionPct: totalSesiones > 0 ? Math.round((votosReales / totalSesiones) * 1000) / 10 : 0,
			alineamientoPct: comparables > 0 ? Math.round((alineados / comparables) * 1000) / 10 : null,
		};
	});
}

export interface IndiceMociones {
	autoridad_id: string;
	nombre: string;
	cargo: string;
	total: number;
}

export function indiceMociones(autoridadIds: string[]): IndiceMociones[] {
	return autoridadIds.map((autoridad_id) => ({
		autoridad_id,
		...nombreYCargo(autoridad_id),
		total: mociones.filter((m) => m.autoridad_id === autoridad_id).length,
	}));
}

export interface IndiceAsistencia {
	autoridad_id: string;
	nombre: string;
	cargo: string;
	asistenciaPct: number | null;
	asistencias: number;
	sesionesComputables: number;
	ausenciasJustificadas: number;
	ausenciasSinJustificar: number;
}

/**
 * % de asistencia tal como lo calculan las fuentes oficiales (camara.cl
 * para diputados, senado.cl para senadores) — no lo recalculamos
 * nosotros. A diferencia del índice de votaciones, este dato viene ya
 * agregado de la fuente, no lo derivamos de sesiones individuales.
 */
export function indiceAsistencia(autoridadIds: string[]): IndiceAsistencia[] {
	return autoridadIds.map((autoridad_id) => {
		const resumen = asistenciaResumenDeAutoridad(autoridad_id);
		return {
			autoridad_id,
			...nombreYCargo(autoridad_id),
			// camara.cl a veces publica más asistencias que "sesiones
			// computables" (ej. Carolina Tello: 62/61) — no lo corregimos
			// nosotros porque no sabemos la causa real, pero un % sobre 100
			// no es válido por definición, así que se topa en 100.
			asistenciaPct:
				resumen && resumen.sesiones_computables > 0
					? Math.min(100, Math.round((resumen.asistencias / resumen.sesiones_computables) * 1000) / 10)
					: null,
			asistencias: resumen?.asistencias ?? 0,
			sesionesComputables: resumen?.sesiones_computables ?? 0,
			ausenciasJustificadas:
				(resumen?.ausencias_justif_no_afecta ?? 0) + (resumen?.ausencias_justif_si_afecta ?? 0),
			ausenciasSinJustificar: resumen?.ausencias_sin_justificar ?? 0,
		};
	});
}

export interface DotacionTipoContrato {
	tipoContrato: string;
	dotacion: number;
}

/** Dotación municipal total de la región, sumada por tipo de contrato. */
export function dotacionPorTipoContrato(): DotacionTipoContrato[] {
	const conteo = new Map<string, number>();
	for (const p of personal) {
		conteo.set(p.tipo_contrato, (conteo.get(p.tipo_contrato) ?? 0) + p.dotacion);
	}
	return [...conteo.entries()]
		.map(([tipoContrato, dotacion]) => ({ tipoContrato, dotacion }))
		.sort((a, b) => b.dotacion - a.dotacion);
}

export interface RemuneracionAlcalde {
	comunaId: string;
	nombreComuna: string;
	remuneracionBruta: number;
	anno: number;
	mes: number;
}

// "SECRETARIA ALCALDE" es un cargo administrativo distinto (no es el
// alcalde/sa electo), se excluye. "ALCALDE ALCALDIA" y "ALCALDE DE
// COQUIMBO" son variantes reales observadas en el Portal de Transparencia
// para comunas específicas.
const CARGOS_ALCALDE_VALIDOS = new Set([
	'ALCALDE',
	'ALCALDESA',
	'ALCALDE ALCALDIA',
	'ALCALDE / ALCALDIA',
	'ALCALDE DE COQUIMBO',
]);

/**
 * Remuneración bruta de alcaldes/alcaldesas por comuna, mes más reciente
 * disponible (Portal de Transparencia). No incluye concejales: esa
 * remuneración no está publicada en la fuente que usamos.
 *
 * Ojo: es una cifra puntual de un mes, no un sueldo base. Se armó a mano
 * una matriz enero-julio/2026 para las 15 comunas (verificada en vivo
 * contra la fuente, con sesiones nuevas) y el patrón es consistente: en
 * mayo y julio la mayoría de las comunas muestra un salto de 30-70%
 * sobre su línea base de enero/marzo/abril/junio (ej. Vicuña pasa de
 * ~$7,5M a $11,2M en julio), compatible con algún bono o asignación
 * variable que no se paga todos los meses. No es parejo entre comunas:
 * Paihuano, Salamanca, Combarbalá, Canela y La Higuera se mantienen
 * planas todo el semestre, sin ese salto — así que el componente
 * variable depende de algo propio de cada municipio, no es regional
 * parejo. Por esto no debe leerse como sueldo fijo comparable 1 a 1
 * entre comunas.
 */
export function remuneracionAlcaldesPorComuna(): RemuneracionAlcalde[] {
	// el histórico no se pisa (cada corrida agrega el período nuevo sin
	// borrar meses anteriores), así que puede haber varias filas por
	// comuna — se queda solo con el mes más reciente de cada una.
	const masReciente = new Map<string, RemuneracionAlcalde>();
	for (const r of remuneracionAutoridad) {
		if (!CARGOS_ALCALDE_VALIDOS.has(r.cargo)) continue;
		const actual = masReciente.get(r.comuna_id);
		if (!actual || r.anno * 100 + r.mes > actual.anno * 100 + actual.mes) {
			masReciente.set(r.comuna_id, {
				comunaId: r.comuna_id,
				nombreComuna: nombreComuna(r.comuna_id) ?? r.comuna_id,
				remuneracionBruta: r.remuneracion_bruta,
				anno: r.anno,
				mes: r.mes,
			});
		}
	}
	return [...masReciente.values()].sort((a, b) => b.remuneracionBruta - a.remuneracionBruta);
}

export interface CargoPorProvincia {
	provincia: string;
	alcalde: number;
	concejal: number;
	core: number;
}

/**
 * Cruza cargo × provincia (Elqui, Limarí, Choapa). Alcaldes/concejales se
 * ubican por la provincia de su comuna; los consejeros regionales, por su
 * circunscripción provincial (así se eligen realmente). Senadores,
 * diputados y el gobernador no se incluyen: representan a toda la región,
 * no a una provincia en particular.
 */
interface CategoriaGastoConfig {
	label: string;
	campo: 'monto' | 'cantidad';
	unidad: string;
	nota: string;
}

export const CATEGORIA_GASTO: Record<string, CategoriaGastoConfig> = {
	gastos_operacionales: {
		label: 'Gastos operacionales',
		campo: 'monto',
		unidad: '$',
		nota: 'Incluye arriendo de oficina, teléfono, traslación, difusión y otros ítems operacionales, sumados por camara.cl. El mes más reciente puede aparecer en 0 para los 7 diputados si la Cámara todavía no lo ha publicado — no es necesariamente un gasto real de cero.',
	},
	asesorias_externas: {
		label: 'Asesorías externas',
		campo: 'monto',
		unidad: '$',
		nota: 'La página de asesorías externas de camara.cl no muestra tabla ni el mensaje habitual de "no publicado" para ningún diputado de la región: queda en blanco. Los 0 de esta tabla significan que no se pudo confirmar el dato, no que se haya verificado un gasto de cero.',
	},
	pasajes_aereos: {
		label: 'Pasajes aéreos nacionales',
		campo: 'cantidad',
		unidad: 'vuelos',
		nota: 'camara.cl publica el registro de cada vuelo (fecha, pasajero, tramo, aerolínea) pero no su costo — por eso esta tabla muestra la cantidad de vuelos del mes, no un monto en pesos.',
	},
	personal_apoyo: {
		label: 'Personal de apoyo',
		campo: 'monto',
		unidad: '$',
		nota: 'Gasto mensual total en sueldos del personal de apoyo contratado por cada diputado/a, publicado y verificado en camara.cl.',
	},
};

export interface CeldaGasto {
	mes: number;
	publicado: boolean;
	valor: number | null;
	fuenteUrl: string | null;
}

export interface FilaGastoParlamentario {
	id: string;
	nombre: string;
	foto: string | null;
	celdas: CeldaGasto[];
}

export interface MatrizGasto {
	categoria: string;
	label: string;
	unidad: string;
	nota: string;
	meses: number[];
	filas: FilaGastoParlamentario[];
}

// Calculado desde los propios datos, no fijo a mano: quedó hardcodeado en
// [3,4,5,6,7] mucho después de que el scraper (gasto_parlamentario.py) ya
// traía meses más nuevos (mes dinámico, ver ese scraper) — la página
// seguía mostrando "hasta julio" con datos de octubre ya en la base. Cada
// categoría/diputado igual puede no tener el mes más nuevo publicado
// todavía; eso ya lo maneja el `publicado` de cada celda (ver más abajo).
const MESES_GASTO_PARLAMENTARIO = [...new Set(gastoParlamentario.map((g) => g.mes))].sort(
	(a, b) => a - b
);

export function matricesGastoParlamentario(): MatrizGasto[] {
	const diputados = autoridades
		.filter((a) => a.cargo === 'diputado')
		.sort((a, b) => a.apellido.localeCompare(b.apellido));

	return Object.entries(CATEGORIA_GASTO).map(([categoria, config]) => ({
		categoria,
		label: config.label,
		unidad: config.unidad,
		nota: config.nota,
		meses: MESES_GASTO_PARLAMENTARIO,
		filas: diputados.map((d) => ({
			id: d.id,
			nombre: d.nombre_completo,
			foto: fotoAutoridad(d.id),
			celdas: MESES_GASTO_PARLAMENTARIO.map((mes) => {
				const r = gastoParlamentario.find(
					(g) => g.autoridad_id === d.id && g.categoria === categoria && g.mes === mes
				);
				return {
					mes,
					publicado: !!r?.publicado,
					valor: r ? (r[config.campo] ?? null) : null,
					fuenteUrl: r?.fuente_url ?? null,
				};
			}),
		})),
	}));
}

export interface ItemGastoOperacional {
	concepto: string;
	monto: number;
}

export interface DetalleGastoOperacionalMes {
	mes: number;
	items: ItemGastoOperacional[];
}

export interface DetalleGastoOperacionalDiputado {
	id: string;
	nombre: string;
	meses: DetalleGastoOperacionalMes[];
}

/**
 * Desglose completo (todos los ítems, no solo el total) de gastos
 * operacionales de cada diputado/a, mes a mes — mismo insumo que la sección
 * de gasto en el perfil de autoridad, pero para los 7 a la vez.
 */
export function detalleGastosOperacionales(): DetalleGastoOperacionalDiputado[] {
	const diputados = autoridades
		.filter((a) => a.cargo === 'diputado')
		.sort((a, b) => a.apellido.localeCompare(b.apellido));

	return diputados.map((d) => ({
		id: d.id,
		nombre: d.nombre_completo,
		meses: MESES_GASTO_PARLAMENTARIO.map((mes) => {
			const registro = gastoParlamentario.find(
				(g) => g.autoridad_id === d.id && g.categoria === 'gastos_operacionales' && g.mes === mes
			);
			const items: ItemGastoOperacional[] = registro?.detalle
				? (JSON.parse(registro.detalle) as ItemGastoOperacional[])
						.filter((i) => (i.monto ?? 0) > 0)
						.sort((a, b) => b.monto - a.monto)
				: [];
			return { mes, items };
		}),
	}));
}

export interface Asesor {
	nombre: string;
	cargo: string;
	renta: number | null;
}

export interface EquipoDiputado {
	id: string;
	nombre: string;
	asesores: Asesor[];
}

const CARGOS_ASESOR_CONOCIDOS = new Set(['Profesional', 'Administrativo', 'Asesor']);

/** Normaliza cargos largos/únicos (ej. descripciones de asesorías puntuales) a "Otro". */
function normalizaCargoAsesor(cargo: string): string {
	return CARGOS_ASESOR_CONOCIDOS.has(cargo) ? cargo : 'Otro';
}

const DIPUTADOS_COQUIMBO_N = autoridades.filter((a) => a.cargo === 'diputado').length;

/**
 * Último mes de personal_apoyo publicado para LOS 7 diputados a la vez (no
 * el último mes con datos de gasto en general — camara.cl suele publicar
 * personal_apoyo con más rezago que el resto de las categorías, ver
 * equiposDiputados() más abajo). Si ningún mes está completo para los 7,
 * cae al mes más reciente de la lista igual (mejor mostrar algo con huecos
 * que nada).
 */
function ultimoMesPersonalCompleto(): number {
	const completos = MESES_GASTO_PARLAMENTARIO.filter(
		(mes) =>
			gastoParlamentario.filter(
				(g) => g.categoria === 'personal_apoyo' && g.mes === mes && g.publicado
			).length === DIPUTADOS_COQUIMBO_N
	);
	return completos.at(-1) ?? MESES_GASTO_PARLAMENTARIO.at(-1) ?? 0;
}

/**
 * Personal de apoyo de cada diputado/a de la región, mes más reciente con
 * datos completos para los 7 (ver ultimoMesPersonalCompleto — quedó
 * hardcodeado en julio/mes 7 mucho después de que agosto ya estaba
 * completo, mismo bug que MESES_GASTO_PARLAMENTARIO más arriba). Insumo
 * real para la red de asesores — no hay ningún asesor que aparezca bajo
 * más de un diputado/a (se revisó cruzando los 7 equipos), así que la red
 * son 7 equipos independientes, no un entramado.
 */
export function equiposDiputados(): EquipoDiputado[] {
	const mes = ultimoMesPersonalCompleto();
	const diputados = autoridades.filter((a) => a.cargo === 'diputado');
	return diputados.map((d) => {
		const registro = gastoParlamentario.find(
			(g) => g.autoridad_id === d.id && g.categoria === 'personal_apoyo' && g.mes === mes
		);
		const detalle: Asesor[] = registro?.detalle ? JSON.parse(registro.detalle) : [];
		return {
			id: d.id,
			nombre: d.nombre_completo,
			asesores: detalle.map((a) => ({ ...a, cargo: normalizaCargoAsesor(a.cargo) })),
		};
	});
}

export function mesEquiposDiputados(): number {
	return ultimoMesPersonalCompleto();
}

export function autoridadesPorCargoProvincia(): CargoPorProvincia[] {
	const provincias = ['Elqui', 'Limarí', 'Choapa'];
	const resultado: CargoPorProvincia[] = provincias.map((provincia) => ({ provincia, alcalde: 0, concejal: 0, core: 0 }));
	const idx = Object.fromEntries(provincias.map((p, i) => [p, i]));

	for (const a of autoridades) {
		if (a.cargo === 'alcalde' || a.cargo === 'concejal') {
			const c = comunas.find((c) => c.id === a.comuna);
			if (c && idx[c.provincia] !== undefined) {
				resultado[idx[c.provincia]][a.cargo]++;
			}
		} else if (a.cargo === 'core' && a.circunscripcion && idx[a.circunscripcion] !== undefined) {
			resultado[idx[a.circunscripcion]].core++;
		}
	}
	return resultado;
}

