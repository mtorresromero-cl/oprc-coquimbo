// Compras públicas de los organismos con sede en la Región de Coquimbo,
// desde los datos abiertos de ChileCompra (Mercado Público). El JSON lo
// genera scrapers/chilecompra.py; acá solo hay tipos y ayudas de formato.
import comprasRaw from '../../../data/processed/compras-publicas.json';
import { comunas } from './datos';

export type Modalidad = 'licitacion' | 'trato_directo' | 'compra_agil' | 'convenio_marco' | 'otra';

export interface OrganismoCompras {
	cod: string;
	nombre: string;
	sector: string;
	comuna_id: string | null;
	es_gore: boolean;
	oc: number;
	total: number;
	por_anno: Record<string, number>;
	modalidades: Record<Modalidad, number>;
	oc_modalidad: Record<Modalidad, number>;
	proveedores: number;
	hhi: number;
	pct_top1: number;
	pct_local: number;
	pct_diciembre: number | null;
	publicidad: number;
	publicidad_por_anno: Record<string, number>;
}

export interface ProveedorCompras {
	rut: string;
	nombre: string;
	comuna: string | null;
	region: string | null;
	monto: number;
	oc: number;
	organismos: number;
	compradores: { org: string; monto: number }[];
}

export interface OrdenCompra {
	codigo: string;
	fecha: string;
	org: string;
	comuna_id: string | null;
	prov: string;
	prov_rut: string;
	monto: number;
	causal: string;
	nombre: string;
	link: string;
}

export interface CoincidenciaProbidad {
	razon_social: string;
	rut: string;
	porcentaje: string | null;
	controlador: boolean | null;
	autoridad_id: string;
	fuente_url: string;
	fecha_declaracion: string;
	monto: number;
	oc: number;
	compradores: { org: string; monto: number; oc: number }[];
	modalidades: Record<string, number>;
	desde: string;
	hasta: string;
	ordenes: { codigo: string; fecha: string; org: string; org_cod: string; monto: number; modalidad: Modalidad; link: string }[];
}

export interface OrganismoPeriodo {
	cod: string;
	nombre: string;
	sector: string | null;
	comuna_id: string | null;
	es_gore: boolean;
	oc: number;
	total: number;
	modalidades: Record<Modalidad, number>;
	proveedores: number;
	pct_top1: number;
	pct_local: number;
	pct_diciembre: number | null;
	publicidad: number;
}

export interface Periodo {
	meta: {
		desde: string;
		hasta: string;
		oc: number;
		organismos: number;
		proveedores: number;
		total: number;
		municipal: number;
		publicidad: number;
		pct_local: number;
		modalidades: Record<Modalidad, number>;
	};
	organismos: OrganismoPeriodo[];
	mensual: ComprasPublicas['mensual'];
	causales_trato_directo: { causal: string; monto: number; oc: number }[];
	tratos_directos_municipales: OrdenCompra[];
	top_proveedores_municipales: ProveedorCompras[];
	rubros_region: { rubro: string; monto: number }[];
	publicidad_proveedores: ProveedorCompras[];
}

export interface ComprasPublicas {
	periodos: Record<string, Periodo>;
	// mismos bloques con el total de cada orden con impuestos (IVA)
	periodos_iva: Record<string, Periodo>;
	meta: {
		generado: string;
		desde: string;
		hasta: string;
		annos: string[];
		annos_completos: string[];
		oc: number;
		organismos: number;
		proveedores: number;
		total: number;
		municipal: number;
		publicidad: number;
		pct_local: number;
		modalidades: Record<Modalidad, number>;
		fuente: string;
	};
	organismos: OrganismoCompras[];
	mensual: {
		mes: string;
		total: number;
		municipal: number;
		publicidad: number;
		publicidad_municipal: number;
		trato_directo: number;
		oc: number;
	}[];
	mensual_municipal: Record<string, { mes: string; total: number; publicidad: number }[]>;
	top_proveedores: ProveedorCompras[];
	top_proveedores_municipales: ProveedorCompras[];
	top_proveedores_organismo: Record<string, { rut: string; nombre: string; monto: number; oc: number; pct: number }[]>;
	rubros_organismo: Record<string, { rubro: string; monto: number }[]>;
	rubros_region: { rubro: string; monto: number }[];
	tratos_directos: OrdenCompra[];
	tratos_directos_municipales: OrdenCompra[];
	tratos_directos_organismo: Record<string, OrdenCompra[]>;
	causales_trato_directo: { causal: string; monto: number; oc: number }[];
	publicidad: { proveedores: ProveedorCompras[]; oc_mayores: OrdenCompra[] };
	probidad: CoincidenciaProbidad[];
}

export const compras = comprasRaw as unknown as ComprasPublicas;

export const MODALIDADES: Modalidad[] = ['licitacion', 'convenio_marco', 'compra_agil', 'trato_directo', 'otra'];

export const MODALIDAD_LABEL: Record<Modalidad, string> = {
	licitacion: 'Licitación',
	convenio_marco: 'Convenio marco',
	compra_agil: 'Compra Ágil',
	trato_directo: 'Trato directo',
	// "Orden de Compra para informar": contratos acordados fuera de la
	// plataforma que se registran después; en los archivos por organismo de
	// ChileCompra varios aparecen como trato directo (ej. La Serena,
	// 4295-5-SE25, disposición final de residuos, $6.923 MM)
	otra: 'Informada después',
};

export const MODALIDAD_DESCRIPCION: Record<Modalidad, string> = {
	licitacion: 'Licitación pública o privada',
	convenio_marco: 'Compra por catálogo (ChileCompra Express)',
	compra_agil: 'Compras pequeñas cotizadas en la plataforma',
	trato_directo: 'Contratación directa con causal declarada',
	otra: 'Contrato acordado fuera de la plataforma y registrado después',
};

/** Porcentaje con coma decimal: 37.9 → "37,9%". */
export function fp(n: number | null | undefined): string {
	if (n === null || n === undefined) return '—';
	return `${n.toLocaleString('es-CL', { maximumFractionDigits: 1 })}%`;
}

// trato directo en el color de marca: es la modalidad que la página pone
// bajo la lupa; el resto en grises/azules para que no compitan con ella
export const MODALIDAD_COLOR: Record<Modalidad, string> = {
	licitacion: '#475569',
	convenio_marco: '#94a3b8',
	compra_agil: '#2a78d6',
	trato_directo: '#aa0000',
	otra: '#e0a33a',
};

// Elecciones dentro del período, para marcar en los gráficos mensuales.
export const ELECCIONES = [
	{ mes: '2023-05', etiqueta: 'Consejo Constitucional' },
	{ mes: '2023-12', etiqueta: 'Plebiscito' },
	{ mes: '2024-10', etiqueta: 'Municipales y regionales' },
	{ mes: '2025-11', etiqueta: 'Parlamentarias y presidencial' },
];

export function municipios(): (OrganismoCompras & { comuna_id: string; nombreComuna: string; porHabitante: number | null })[] {
	return compras.organismos
		.filter((o): o is OrganismoCompras & { comuna_id: string } => !!o.comuna_id)
		.map((o) => {
			const c = comunas.find((x) => x.id === o.comuna_id);
			return {
				...o,
				nombreComuna: c?.nombre ?? o.nombre,
				porHabitante: c?.poblacion ? o.total / c.poblacion : null,
			};
		});
}

export function comprasDeComuna(comunaId: string) {
	const org = compras.organismos.find((o) => o.comuna_id === comunaId);
	if (!org) return null;
	return {
		org,
		proveedores: compras.top_proveedores_organismo[org.cod] ?? [],
		rubros: compras.rubros_organismo[org.cod] ?? [],
		mensual: compras.mensual_municipal[comunaId] ?? [],
		tratosDirectos: compras.tratos_directos_organismo[org.cod] ?? [],
	};
}

export function pct(parte: number, total: number, decimales = 0): number {
	if (!total) return 0;
	const f = 10 ** decimales;
	return Math.round((100 * parte * f) / total) / f;
}

/** Montos grandes en millones o miles de millones, como se leen en prensa. */
export function formatoMonto(monto: number): string {
	const abs = Math.abs(monto);
	// billón chileno = un millón de millones
	if (abs >= 1e12) return `$${(monto / 1e12).toLocaleString('es-CL', { maximumFractionDigits: 1 })} billones`;
	if (abs >= 1e9) return `$${(monto / 1e9).toLocaleString('es-CL', { maximumFractionDigits: 1 })} mil millones`;
	if (abs >= 1e6) return `$${(monto / 1e6).toLocaleString('es-CL', { maximumFractionDigits: abs >= 1e8 ? 0 : 1 })} millones`;
	return `$${Math.round(monto).toLocaleString('es-CL')}`;
}

/** Versión corta para tablas: en millones de pesos. */
export function formatoMM(monto: number): string {
	return (monto / 1e6).toLocaleString('es-CL', { maximumFractionDigits: monto >= 1e8 ? 0 : 1 });
}

export function etiquetaMes(mes: string): string {
	const [a, m] = mes.split('-');
	const nombres = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
	return `${nombres[Number(m) - 1]} ${a}`;
}

/** Nombre de organismo en mayúsculas de Mercado Público a forma legible. */
export function nombreOrganismo(nombre: string): string {
	const minus = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'en', 'el']);
	const siglas = new Set(['IV', 'SERVIU', 'SEREMI', 'GORE', 'INDAP', 'SAG', 'CONAF', 'JUNAEB', 'JUNJI', 'INJUV', 'SENAME', 'SENCE', 'FOSIS', 'MOP', 'ULS', 'CFT']);
	return nombre
		// la fuente escribe "ILUSTRE MINICIPALIDAD DE COMBARBALA"
		.replace(/^(I(LUSTRE)?\.? ?)?M[UI]NI?CIPALIDAD( DE)?/i, 'Municipalidad de')
		.split(/\s+/)
		.map((p, i) => {
			if (siglas.has(p.toUpperCase())) return p.toUpperCase();
			const l = p.toLowerCase();
			if (i > 0 && minus.has(l)) return l;
			return l.charAt(0).toUpperCase() + l.slice(1);
		})
		.join(' ')
		.replace(/Municipalidad de (la|los|las) /, (_, a: string) => `Municipalidad de ${a[0].toUpperCase()}${a.slice(1)} `)
		.replace(/Universidad de la Serena/, 'Universidad de La Serena')
		.replace(/Hospital la Serena/, 'Hospital La Serena')
		.replace('Municipalidad de Vicuna', 'Municipalidad de Vicuña')
		.replace('Municipalidad Paihuano', 'Municipalidad de Paihuano')
		.replace('Municipalidad de Montepatria', 'Municipalidad de Monte Patria')
		.replace('Municipalidad de Rio Hurtado', 'Municipalidad de Río Hurtado')
		.replace('Municipalidad de Combarbala', 'Municipalidad de Combarbalá')
		.replace(/Hospital de O$/, 'Hospital de Ovalle')
		.replace(/Hospital Comb$/, 'Hospital de Combarbalá');
}

export function nombreProveedor(nombre: string): string {
	// algunos proveedores se registran en minúsculas o todo en mayúsculas
	if (nombre === nombre.toUpperCase() || nombre === nombre.toLowerCase()) {
		return nombre
			.toLowerCase()
			.replace(/(^|\s|\()(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
			.replace(/\b(Spa|Ltda|Eirl|S A|Sa|Cia)\b\.?/gi, (m) => m.toUpperCase());
	}
	return nombre;
}
