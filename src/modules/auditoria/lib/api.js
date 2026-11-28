// Controles de Auditoría sobre cada tolva (cada ciclo de uso de una tolva).
//
// Según el dueño: luego de aprobada por Calidad, la tolva sale a Producción y Auditoría
// controla cada tolva revisando papeles (no mide líquidos). No bloquea el uso (confirmado).
//
// SUPUESTO: el resultado del control es "controlada", con observaciones opcionales.
//
// PENDIENTE: no hay endpoint. Con datos reales la pantalla muestra "pendiente".
// Modo demo (?demo): se guarda en este navegador (localStorage), por id de ciclo (código@asignación).
import { DEMO } from '@/modules/monitoreo/lib/demo';
import { sinApi } from '@/shared/lib/http';

const CLAVE = 'sph-auditorias-demo';
const SIN_API = 'los controles de Auditoría sobre las tolvas';

const leer = () => {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) || '{}');
  } catch {
    return {};
  }
};

const guardar = (datos) => {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch {
    /* sin storage */
  }
};

export const getAuditorias = async () => (DEMO ? leer() : sinApi(SIN_API));

export async function registrarControl(idCiclo, observaciones, usuario) {
  if (!DEMO) return sinApi(SIN_API);
  const datos = leer();
  datos[idCiclo] = { observaciones: String(observaciones || '').trim(), usuario, fecha: new Date().toISOString() };
  guardar(datos);
}

export async function quitarControl(idCiclo) {
  if (!DEMO) return sinApi(SIN_API);
  const datos = leer();
  delete datos[idCiclo];
  guardar(datos);
}
