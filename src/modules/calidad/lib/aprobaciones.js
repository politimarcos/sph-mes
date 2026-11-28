// Decisión de Calidad sobre cada lote: aprobado o rechazado (con comentario).
//
// Datos reales: se guardan en la base por la API. El servidor pone usuario y fecha desde la
// sesión y controla qué cambios de estado se permiten (409 si no). lotes.php ya devuelve
// estado, estado_original y calidad: no hay nada que aplicar en el navegador.
//   POST   /api/calidad.php  { id, decision: 'aprobado'|'rechazado', comentario? } -> { ok, calidad }
//   DELETE /api/calidad.php?id=N -> { ok }
//   Errores: 400 datos inválidos · 401 sin sesión · 403 rol sin permiso · 404 lote inexistente
//            409 cambio no permitido · 415 falta Content-Type
//
// Modo demo (?demo): los lotes son simulados y las decisiones se guardan en este navegador
// (localStorage, clave propia sembrada con decisiones de ejemplo). Nunca toca la API.

import { DEMO } from '@/modules/monitoreo/lib/demo';
import { http } from '@/shared/lib/http';
import { usuarioActual } from '@/shared/lib/auth';
import { decisionesLotesDemo } from './demo';

// ---------- Demo (localStorage) ----------
const CLAVE_DEMO = 'sph-aprobaciones-demo';

const leerDemo = () => {
  try {
    const guardado = localStorage.getItem(CLAVE_DEMO);
    // La primera vez se siembran las decisiones de ejemplo
    if (guardado === null) {
      const semilla = decisionesLotesDemo();
      localStorage.setItem(CLAVE_DEMO, JSON.stringify(semilla));
      return semilla;
    }
    return JSON.parse(guardado || '{}');
  } catch {
    return decisionesLotesDemo();
  }
};

const guardarDemo = (datos) => {
  try {
    localStorage.setItem(CLAVE_DEMO, JSON.stringify(datos));
  } catch {
    /* sin storage */
  }
};

// ---------- API ----------

/**
 * Aprueba o rechaza. decision: 'aprobado' | 'rechazado'.
 * El comentario solo se guarda en el rechazo (vacío = sin comentario). No se manda usuario
 * ni fecha: los pone el servidor. Devuelve { decision, comentario, usuario, fecha }.
 */
export async function registrarDecision(id, { decision, comentario = '' }) {
  const texto = decision === 'rechazado' ? (comentario || '').trim() : '';
  if (DEMO) {
    const datos = leerDemo();
    datos[id] = { decision, comentario: texto, usuario: usuarioActual(), fecha: new Date().toISOString() };
    guardarDemo(datos);
    return datos[id];
  }
  const cuerpo = { id: Number(id), decision };
  if (decision === 'rechazado') cuerpo.comentario = texto;
  const data = await http.post('/calidad.php', cuerpo);
  return data?.calidad || null;
}

/** Quita la aprobación o el rechazo: el lote vuelve a sin revisar. */
export async function quitarDecision(id) {
  if (DEMO) {
    const datos = leerDemo();
    delete datos[id];
    guardarDemo(datos);
    return;
  }
  await http.del('/calidad.php?id=' + encodeURIComponent(id));
}

/** Fila con la decisión aplicada (calidad = respuesta de la API, o null al quitarla). */
export function conDecision(lote, calidad) {
  const original = lote.estado_original ?? lote.estado;
  return calidad
    ? { ...lote, estado: calidad.decision, estado_original: original, calidad }
    : { ...lote, estado: original, estado_original: original, calidad: null };
}

/**
 * Solo demo: pone en el lote simulado la decisión guardada en el navegador.
 * Con datos reales el lote ya viene así de lotes.php y se devuelve sin tocar.
 */
export function aplicarAprobacion(lote) {
  if (!DEMO || !lote) return lote;
  return conDecision(lote, leerDemo()[lote.id] || null);
}

export const aplicarAprobaciones = (filas) =>
  Array.isArray(filas) ? filas.map(aplicarAprobacion) : filas;
