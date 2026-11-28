// API del maestro de tolvas (dato maestro / receta).
//
// Según el relevamiento: es una base que, a partir de un código, devuelve la receta
// (cantidades de alcohol, agua, glicerina, colorante, esencia). Hoy está en Excel y la idea
// es pasarlo a base de datos, administrado desde el perfil admin. Son las recetas de las
// tolvas de acero inoxidable que se usan en Fabricación.
//
// La receta tiene la misma forma que la que ya recibe el monitor por MQTT (AREA/SALA/receta):
//   { codigo_barra, producto: { nombre, sku }, insumos: [{ etapa, nombre, codigo_mp, sp }] }
// sp en kg (el colorante se carga y se muestra en ml, como en el monitor).
//
// Tolvas de 250 o 1000 kg: se carga UNA receta por producto, para 1000 kg (BASE_KG), y la
// de 250 kg se calcula proporcionalmente. El tamaño de tolva lo define Programación en la orden.
//
// Datos reales: hoy la API solo permite CONSULTAR la receta de un código, con la misma
// consulta que usa el PLC:
//   POST /api/api.php  { Codigo_Barra, Tolva: 250|1000 }
//     -> { success, producto: { sku, descripcion, codigo_barra, descripcion_subfamilia, lote_minimo, tolva, factor },
//          insumos: [{ paso, codigo_insumo, descripcion_insumo, cantidad_final }],
//          liquidos: { alcohol_kg, glicerina_kg, agua_kg, colorante_kg }, esencia: { codigo_mp, descripcion, cantidad_kg },
//          colorante: { codigo_mp, descripcion, cantidad_kg } }
//     404 { error } si no hay fórmula · 400 { error } si la tolva no es 250 ni 1000
// Las cantidades ya vienen calculadas para la tolva pedida.
// PENDIENTE (sin endpoint): listado del maestro, alta, edición y baja de recetas.
//
// Modo demo (?demo): colección en este navegador sembrada con recetas de ejemplo.
import { recetasDemo } from '@/modules/calidad/lib/demo';
import { areaDe } from '@/modules/monitoreo/config';
import { DEMO } from '@/modules/monitoreo/lib/demo';
import { crearColeccion } from '@/shared/lib/almacen';
import { http, sinApi } from '@/shared/lib/http';

// Insumos de la receta = etapas de dosificación de Elaboración (0 a 4; la 5 es etiqueta y agitado)
const ELABORACION = areaDe('elaboracion');
export const INSUMOS = ELABORACION.etapas.slice(0, 5).map((nombre, etapa) => ({
  etapa,
  nombre,
  unidad: ELABORACION.unidades[etapa] || 'kg',
}));

// Solo en modo demo (?demo): colección sembrada con recetas de ejemplo para los productos de las órdenes demo
const recetas = DEMO ? crearColeccion('admin.recetas.demo', () => recetasDemo(INSUMOS)) : null;

// Qué no tiene endpoint todavía (lo muestra la pantalla en lugar de datos inventados)
export const MAESTRO_EDITABLE = DEMO;
const SIN_MAESTRO = 'el listado, alta, edición ni baja del maestro de tolvas (solo se puede consultar la receta de un código)';

// Cantidad en la unidad de pantalla <-> kg (sp)
const FACTOR = { ml: 1000, kg: 1 };
export const aPantalla = (sp, unidad) =>
  sp === null || sp === undefined || sp === '' ? '' : Number(sp) * (FACTOR[unidad] || 1);
export const aKg = (v, unidad) => Number(v) / (FACTOR[unidad] || 1);

// Tamaños de tolva (kg) y tamaño para el que se carga la receta
export const TAMANOS_TOLVA = [250, 1000];
export const BASE_KG = 1000;

/** Insumos de la receta escalados a una tolva de `kg` (sp en kg). */
export const escalar = (receta, kg = BASE_KG) => {
  const f = Number(kg) / Number(receta?.base_kg || BASE_KG);
  return (receta?.insumos || []).map((i) => ({ ...i, sp: Number(i.sp || 0) * f }));
};

/** Suma de los insumos en kg. */
export const totalKg = (insumos) => (insumos || []).reduce((t, i) => t + Number(i.sp || 0), 0);

const normalizar = (c) => String(c ?? '').trim();

export const getRecetas = () =>
  DEMO
    ? recetas.listar().then((l) => l.sort((a, b) => a.codigo_barra.localeCompare(b.codigo_barra, 'es', { numeric: true })))
    : sinApi(SIN_MAESTRO);

export const getReceta = (id) => (DEMO ? recetas.obtener(id) : sinApi(SIN_MAESTRO));

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

/**
 * Respuesta de api.php -> forma de receta del MES ({ codigo_barra, base_kg, producto, insumos }).
 * Solo se completa lo que la API informa: alcohol, glicerina y agua llegan sin código MP
 * (en `liquidos`), así que su codigo_mp queda vacío. `materiales` es la fórmula completa tal
 * cual la devuelve la API (incluye envase, gatillo, etiqueta, caja).
 */
function recetaDeApi(d, kg) {
  const liq = d.liquidos || {};
  const cantidades = [liq.alcohol_kg, d.colorante?.cantidad_kg ?? liq.colorante_kg, liq.glicerina_kg, liq.agua_kg, d.esencia?.cantidad_kg];
  const codigos = [null, d.colorante?.codigo_mp || null, null, null, d.esencia?.codigo_mp || null];
  const descripciones = [null, d.colorante?.descripcion || null, null, null, d.esencia?.descripcion || null];
  return {
    id: d.producto?.codigo_barra,
    codigo_barra: d.producto?.codigo_barra,
    base_kg: num(d.producto?.tolva) ?? kg,
    producto: { nombre: d.producto?.descripcion || '', sku: d.producto?.sku || '' },
    subfamilia: d.producto?.descripcion_subfamilia || null,
    lote_minimo: num(d.producto?.lote_minimo),
    factor: num(d.producto?.factor),
    insumos: INSUMOS.map((i) => ({
      etapa: i.etapa,
      nombre: i.nombre,
      unidad: i.unidad,
      codigo_mp: codigos[i.etapa],
      descripcion: descripciones[i.etapa],
      sp: num(cantidades[i.etapa]),
    })),
    materiales: (d.insumos || []).map((m) => ({
      paso: m.paso,
      codigo_mp: m.codigo_insumo,
      descripcion: m.descripcion_insumo,
      cantidad: num(m.cantidad_final),
    })),
    fuente: 'api',
  };
}

/**
 * Receta correspondiente a un código (lo que consulta Fabricación), o null si no existe.
 * kg: tamaño de tolva (250 o 1000). Con datos reales la receta ya viene calculada para ese tamaño.
 */
export async function getRecetaPorCodigo(codigo, kg = BASE_KG) {
  const c = normalizar(codigo);
  if (DEMO) return recetas.listar((r) => r.codigo_barra === c).then((l) => l[0] || null);
  try {
    const d = await http.post('/api.php', { Codigo_Barra: c, Tolva: Number(kg) });
    return d?.producto ? recetaDeApi(d, Number(kg)) : null;
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

/** Alta o modificación. El código no se puede repetir. */
export async function guardarReceta(receta, usuario) {
  if (!DEMO) return sinApi(SIN_MAESTRO);
  const codigo = normalizar(receta.codigo_barra);
  if (!codigo) throw new Error('Falta el código.');
  if (!normalizar(receta.producto?.nombre)) throw new Error('Falta el nombre del producto.');
  const repetida = await getRecetaPorCodigo(codigo);
  if (repetida && String(repetida.id) !== String(receta.id)) {
    throw new Error(`Ya existe una receta con el código ${codigo}.`);
  }
  return recetas.guardar({
    ...receta,
    codigo_barra: codigo,
    base_kg: BASE_KG,
    producto: { nombre: normalizar(receta.producto.nombre), sku: normalizar(receta.producto.sku) },
    modificado: { usuario, fecha: new Date().toISOString() },
  });
}

export const eliminarReceta = (id) => (DEMO ? recetas.eliminar(id) : sinApi(SIN_MAESTRO));
