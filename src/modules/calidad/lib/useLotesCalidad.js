import { useState } from 'react';
import { getHistorial } from '@/modules/monitoreo/lib/api';
import { useConsulta } from '@/shared/hooks/useConsulta';
import { hoyISO } from '@/shared/lib/format';

export const SIN_REVISAR = ['completa', 'incompleta'];
export const REVISADOS = ['aprobado', 'rechazado'];

/**
 * Lotes de producción de un período, con la decisión de Calidad (la trae lotes.php).
 * Devuelve también el período (editable) y setFilas para useAprobacionCalidad.
 * soloRevisados: pide a la API solo aprobados y rechazados (filtro &estado=).
 */
export function useLotesCalidad(diasAtras = 6, { soloRevisados = false } = {}) {
  const [periodo, setPeriodo] = useState(() => ({ desde: hoyISO(-diasAtras), hasta: hoyISO(0), sector: 'todos' }));
  const consulta = useConsulta(
    async () => {
      const filtro = { sector: periodo.sector, desde: periodo.desde, hasta: periodo.hasta };
      if (!soloRevisados) return getHistorial(filtro);
      const partes = await Promise.all(REVISADOS.map((estado) => getHistorial({ ...filtro, estado })));
      return partes.flat();
    },
    [periodo.desde, periodo.hasta, periodo.sector, soloRevisados],
    { inicial: [], intervaloMs: 10000 },
  );
  return { ...consulta, filas: consulta.datos || [], setFilas: consulta.setDatos, periodo, setPeriodo };
}
