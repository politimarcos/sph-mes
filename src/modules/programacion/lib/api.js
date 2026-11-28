// API del módulo Programación (órdenes de producción).
//
// Cada orden trae cantidad de producto, línea de
// elaboración y lote (vencimiento, si está). El código de barras es el del producto.
// La prioridad está dada por la numeración en cada línea; Producción o el administrador
// pueden modificarla o reasignar la orden a otra línea.
// Tamaño de tolva (250 o 1000 kg): lo define Programación en la orden. Si la orden lo trae
// (tamano_tolva), se usa ese; si no, se asigna en el MES.
//
// PENDIENTE: el endpoint de órdenes de producción. Se espera que devuelva un array:
//   [{ numero, producto, codigo_barras, cantidad, linea, lote, vencimiento, tamano_tolva? }]
// numero = número de producción (es el que después se usa para matchear con el PLC).
//
// Datos reales: si el endpoint todavía no existe (404) la pantalla muestra "pendiente";
// no hay órdenes de ejemplo. Los cambios de prioridad, de línea y de tamaño de tolva tampoco
// tienen endpoint: con datos reales no se guardan en ningún lado (PENDIENTE).
// Modo demo (?demo): órdenes simuladas y cambios guardados en este navegador (localStorage).
import { DEMO } from '@/modules/monitoreo/lib/demo';
import { ErrorSinApi, http } from '@/shared/lib/http';
import { ordenesDemo } from './demo';
import { aplicarRevisiones } from './revision';

const CLAVE = 'sph-programacion-demo';
const SIN_AJUSTES = 'dónde guardar la prioridad, el cambio de línea ni el tamaño de tolva de las órdenes';

const leer = () => {
  if (!DEMO) return { lineas: {}, orden: {}, tolvas: {} };
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    return { lineas: d?.lineas || {}, orden: d?.orden || {}, tolvas: d?.tolvas || {} };
  } catch {
    return { lineas: {}, orden: {}, tolvas: {} };
  }
};

const guardar = (datos) => {
  if (!DEMO) throw new ErrorSinApi(SIN_AJUSTES);
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch {
    /* sin storage: los cambios duran lo que la página */
  }
};

const texto = (v) => (v === null || v === undefined ? '' : String(v));

// Orden natural: '2' < '10', 'Línea 2' < 'Línea 10'
export const comparar = (a, b) => texto(a).localeCompare(texto(b), 'es', { numeric: true });

/** Órdenes de producción tal como vienen de la API. En modo demo (?demo) usa órdenes simuladas. */
export const getOrdenesProduccion = () =>
  DEMO
    ? Promise.resolve(ordenesDemo())
    : http.get('/ordenes_produccion.php').catch((e) => {
        if (e.status === 404) throw new ErrorSinApi('las órdenes de producción (ordenes_produccion.php)');
        throw e;
      });

/**
 * Agrupa las órdenes por línea (aplicando las reasignaciones) y las ordena por prioridad:
 * primero el orden que fijó Producción y, para el resto, la numeración.
 * Devuelve [{ linea, ordenes: [{ ...orden, prioridad, linea_original, reasignacion, revision, tolva_kg }] }].
 * tolva_kg: tamaño de tolva asignado (número) o null si todavía no se definió.
 */
export function porLinea(ordenes) {
  const aj = leer();
  const filas = aplicarRevisiones(Array.isArray(ordenes) ? ordenes : []).map((o) => {
    const numero = texto(o.numero);
    const r = aj.lineas[numero] || null;
    const tolva = aj.tolvas[numero] ?? o.tamano_tolva;
    return {
      ...o,
      numero,
      linea_original: texto(o.linea),
      linea: r ? r.linea : texto(o.linea),
      reasignacion: r,
      tolva_kg: tolva === null || tolva === undefined || tolva === '' ? null : Number(tolva),
    };
  });

  const lineas = [...new Set(filas.map((o) => o.linea))].sort(comparar);
  return lineas.map((linea) => {
    const fijado = aj.orden[linea] || [];
    const pos = (n) => {
      const i = fijado.indexOf(n);
      return i === -1 ? Infinity : i;
    };
    const ordenadas = filas
      .filter((o) => o.linea === linea)
      .sort((a, b) => {
        const pa = pos(a.numero);
        const pb = pos(b.numero);
        return pa === pb ? comparar(a.numero, b.numero) : pa - pb;
      });
    return { linea, ordenes: ordenadas.map((o, i) => ({ ...o, prioridad: i + 1 })) };
  });
}

/**
 * Mueve una orden dentro de su línea.
 * numeros: números de la línea en el orden actual. desde/hacia: posiciones (0 = primera).
 */
export async function moverOrden(linea, numeros, desde, hacia) {
  if (hacia < 0 || hacia >= numeros.length) return;
  const lista = [...numeros];
  const [n] = lista.splice(desde, 1);
  lista.splice(hacia, 0, n);
  const aj = leer();
  aj.orden[linea] = lista;
  guardar(aj);
}

/**
 * Reasigna una orden a otra línea; queda última en la cola de la línea destino.
 * numerosDestino: números de la línea destino en el orden actual.
 */
export async function reasignarLinea(orden, nueva, numerosDestino, usuario) {
  const aj = leer();
  for (const l of Object.keys(aj.orden)) aj.orden[l] = aj.orden[l].filter((n) => n !== orden.numero);
  if (nueva === orden.linea_original) delete aj.lineas[orden.numero];
  else aj.lineas[orden.numero] = { linea: nueva, usuario, fecha: new Date().toISOString() };
  aj.orden[nueva] = [...numerosDestino.filter((n) => n !== orden.numero), orden.numero];
  guardar(aj);
}

/** Asigna el tamaño de tolva (kg) de una orden. */
export async function asignarTolva(numero, kg) {
  const aj = leer();
  aj.tolvas[numero] = Number(kg);
  guardar(aj);
}
