import { duracion, esperaSeg } from '../lib/semaforo';
import TemporizadorCuarentena from './TemporizadorCuarentena';

/**
 * Columna "En cuarentena" para las tablas de Calidad: en los lotes pendientes corre hasta
 * `ahora`; en los revisados muestra cuánto tardó la decisión.
 */
export const columnaCuarentena = (ahora) => ({
  id: 'espera',
  titulo: 'En cuarentena',
  valor: (l) => esperaSeg(l, ahora),
  texto: (l) => duracion(esperaSeg(l, ahora)),
  celda: (l) => <TemporizadorCuarentena lote={l} seg={esperaSeg(l, ahora)} />,
  clase: 'whitespace-nowrap',
});
