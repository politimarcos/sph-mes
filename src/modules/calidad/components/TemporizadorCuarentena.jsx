import { EN_TABLA } from '@/shared/components/ui';
import { NIVELES, duracion, estaRevisado, nivel } from '../lib/semaforo';

// Tiempo en cuarentena con el color del semáforo
export default function TemporizadorCuarentena({ lote, seg }) {
  const n = nivel(seg);
  if (!n) {
    return <span className="text-gray-600 dark:text-slate-300">{estaRevisado(lote) || lote.fin ? '—' : 'Sin terminar'}</span>;
  }
  const { chip, punto, texto } = NIVELES[n];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-md border border-current px-2.5 py-[3px] text-[15px] font-bold tabular-nums ${EN_TABLA} [td_&]:gap-1.5 ${chip}`}
      title={texto}
    >
      <span className={`h-2.5 w-2.5 flex-none rounded-full ${punto}`} aria-hidden="true" />
      {duracion(seg)}
      <span className="sr-only">({texto})</span>
    </span>
  );
}
