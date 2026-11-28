// Cliente de lotes.php (API PHP). lotes.php es público (con o sin sesión) y ya trae
// estado (decisión de Calidad, o completa/incompleta), estado_original y calidad.
// En modo demo (?demo) usa lotes simulados con las decisiones guardadas en el navegador.
import { http } from '@/shared/lib/http';
import { aplicarAprobacion, aplicarAprobaciones } from '@/modules/calidad/lib/aprobaciones';
import { DEMO, historialDemo, loteDemo } from './demo';

const ESTADOS_CALIDAD = ['aprobado', 'rechazado'];

// En demo se imita el filtro &estado= de la API (aprobado | rechazado | sin_revisar)
const filtrarEstadoDemo = (filas, estado) =>
  !estado
    ? filas
    : filas.filter((l) =>
        estado === 'sin_revisar' ? !ESTADOS_CALIDAD.includes(l.estado) : l.estado === estado,
      );

const lotes = (params) =>
  DEMO
    ? Promise.resolve(historialDemo(Object.fromEntries(params)))
        .then(aplicarAprobaciones)
        .then((f) => filtrarEstadoDemo(f, params.get('estado')))
    : http.get('/lotes.php?' + params);

export function getUltimas({ area, sala, limit = 4 }) {
  const params = new URLSearchParams({ area, sala, limit: String(limit) });
  return lotes(params);
}

/**
 * filtro: { sector, plc, desde, hasta, horaD, horaH, estado, limit }
 * estado (opcional): 'aprobado' | 'rechazado' | 'sin_revisar'
 */
export function getHistorial(filtro) {
  const p = new URLSearchParams();
  if (filtro.sector && filtro.sector !== 'todos') p.set('area', filtro.sector);
  if (filtro.plc && filtro.plc !== 'todos') p.set('sala', filtro.plc);
  if (filtro.desde) p.set('desde', filtro.desde);
  if (filtro.hasta) p.set('hasta', filtro.hasta);
  if (filtro.horaD && filtro.horaH && !(filtro.horaD === '00:00' && filtro.horaH === '23:59')) {
    p.set('horaD', filtro.horaD);
    p.set('horaH', filtro.horaH);
  }
  if (filtro.estado && filtro.estado !== 'todos') p.set('estado', filtro.estado);
  p.set('limit', String(filtro.limit || 500));
  return lotes(p);
}

export function getLote(id) {
  if (!DEMO) return http.get('/lotes.php?id=' + encodeURIComponent(id));
  return Promise.resolve()
    .then(() => loteDemo(id))
    .then((d) => (d && d.lote ? { ...d, lote: aplicarAprobacion(d.lote) } : d));
}
