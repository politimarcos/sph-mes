// Revisión de cantidades de las órdenes de producción por Calidad.
//
// Flujo (según el dueño): Programación programa la orden → Calidad revisa que las cantidades
// estén bien y da el OK → recién ahí la orden sale a Elaboración.
//
// SUPUESTOS (a confirmar):
//   - Calidad aprueba o rechaza la orden completa (con comentario si rechaza).
//   - Una orden rechazada vuelve a Programación para corregirla; Calidad puede
//     quitar el rechazo para volver a revisarla.
//
// PENDIENTE: no hay endpoint. Con datos reales no se guarda nada (las órdenes tampoco llegan).
// Modo demo (?demo): se guardan en este navegador (localStorage), por número de producción.
import { faCircleCheck, faCircleXmark, faHourglassHalf } from '@fortawesome/free-solid-svg-icons';
import { revisionesOrdenesDemo } from '@/modules/calidad/lib/demo';
import { DEMO } from '@/modules/monitoreo/lib/demo';
import { ErrorSinApi } from '@/shared/lib/http';

// Solo demo: clave sembrada con revisiones de ejemplo
const CLAVE = 'sph-revision-ordenes-demo';

const leer = () => {
  if (!DEMO) return {};
  try {
    const guardado = localStorage.getItem(CLAVE);
    // En demo, la primera vez se siembran las decisiones de ejemplo
    if (guardado === null && DEMO) {
      const semilla = revisionesOrdenesDemo();
      localStorage.setItem(CLAVE, JSON.stringify(semilla));
      return semilla;
    }
    return JSON.parse(guardado || '{}');
  } catch {
    return DEMO ? revisionesOrdenesDemo() : {};
  }
};

const guardar = (datos) => {
  if (!DEMO) throw new ErrorSinApi('dónde guardar la revisión de cantidades de las órdenes');
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch {
    /* sin storage */
  }
};

// decision: 'aprobado' | 'rechazado'
export function registrarRevision(numero, { decision, comentario = '' }, usuario) {
  const datos = leer();
  datos[String(numero)] = { decision, comentario: comentario.trim(), usuario, fecha: new Date().toISOString() };
  guardar(datos);
}

export function quitarRevision(numero) {
  const datos = leer();
  delete datos[String(numero)];
  guardar(datos);
}

/** Agrega a cada orden su revisión: null (pendiente) o { decision, comentario, usuario, fecha }. */
export function aplicarRevisiones(ordenes) {
  const datos = leer();
  return ordenes.map((o) => ({ ...o, revision: datos[String(o.numero)] || null }));
}

export const estadoRevision = (o) => o.revision?.decision || 'pendiente';

// Estado -> chip
export const ESTADOS_REVISION = {
  pendiente: { tipo: 'inc', texto: 'Pend. calidad', icono: faHourglassHalf },
  aprobado: { tipo: 'calidad', texto: 'Cantidades OK', icono: faCircleCheck },
  rechazado: { tipo: 'mal', texto: 'Rechazada', icono: faCircleXmark },
};
