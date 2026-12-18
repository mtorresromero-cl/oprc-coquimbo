import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from chilecompra import a_numero, es_publicidad, extraer_sociedades, hhi, modalidad  # noqa: E402


def test_publicidad_por_codigo_onu():
    assert es_publicidad("82101601", "")
    assert es_publicidad("82101905", "cualquier cosa")


def test_imprenta_no_es_publicidad():
    assert not es_publicidad("82121505", "IMPRESIÓN PUBLICITARIA DE FOLLETOS")


def test_publicidad_por_texto_en_servicios():
    assert es_publicidad("80141600", "Frases radiales para campaña de vacunación")
    assert es_publicidad("", "Servicio de difusión radial de actividades")


def test_palabras_clave_no_aplican_a_bienes():
    # casos reales que daban falso positivo
    assert not es_publicidad("42294209", "INSERTO ACETABULAR CRCO G7 DOBLE MOVILIDAD")
    assert not es_publicidad(
        "76121501", "REGULARIZA OC POR LOS SERVICIOS INSERTOS EN LA LICITACIÓN"
    )
    assert not es_publicidad("39111500", "FOCO SPOT LED 7W")


def test_publicidad_tolera_nan():
    assert not es_publicidad(float("nan"), float("nan"))


def test_modalidad():
    assert modalidad("Adquisición igual o inferior a 30 UTM", "AG", "Si", "Si") == "compra_agil"
    assert modalidad("Proveniente de convenio marco", "CM", "No", "No") == "convenio_marco"
    assert modalidad("Proveniente de licitación pública", "SE", "No", "No") == "licitacion"
    assert modalidad("Emergencia, urgencia o imprevisto", "TD", "Si", "No") == "trato_directo"
    assert modalidad("Orden de Compra para informar", "SE", "No", "No") == "otra"
    assert modalidad(float("nan"), "SE", "No", "No") == "otra"


def test_a_numero_coma_y_notacion_cientifica():
    s = a_numero(pd.Series(["1,95e+08", "12399999,92", "27700000"]))
    assert list(s) == [195000000.0, 12399999.92, 27700000.0]


def test_hhi():
    assert hhi(pd.Series([100.0])) == 10000
    assert hhi(pd.Series([50.0, 50.0])) == 5000
    assert hhi(pd.Series([0.0])) == 0


def test_extraer_sociedades():
    pagina = (
        "<div>Declaración completa de JUAN PÉREZ</div>"
        "<td>Comunidades, sociedades, empresas</td><td>Título (derecho o acción)</td>"
        "<td>ACCION</td>"
        "<td>Nombre o Razón Social</td><td>FEEL BOX SPA</td><td>R.U.T.</td><td>76.808.381-9</td>"
        "<td>Cantidad / Porcentaje</td><td>50</td>"
        "<td>Tiene Calidad de Controlador</td><td>false</td>"
        "<td>Comunidades, sociedades, empresas en el extranjero</td>"
    )
    assert extraer_sociedades(pagina) == [
        {
            "razon_social": "FEEL BOX SPA",
            "rut": "76808381-9",
            "porcentaje": "50",
            "controlador": False,
        }
    ]


def test_merchandising_no_es_publicidad():
    assert not es_publicidad("60121000", "Artículos publicitarios: gorros y llaveros")
    assert not es_publicidad("", "Regalos publicitarios para cuenta pública")
    assert not es_publicidad("80141600", "Impresión de pendones publicitarios")
    # en código 8210 manda el código, aunque el texto hable de impresos
    assert es_publicidad("82101507", "Folletos impresos y distribución")


def test_senaletica_y_merch_con_codigo_8210_no_es_publicidad():
    assert not es_publicidad("82101501", "ADQUISICION DE SEÑALETICAS DE EQUIPAMIENTO VIAL")
    assert not es_publicidad("82101501", "Diseñar e instalar soportes de información turística")
    assert not es_publicidad("82101507", "Llaveros impresiones 3D nfc con logo")
    assert es_publicidad("82101501", "Arriendo letrero publicitario en Ruta 5 Norte")
