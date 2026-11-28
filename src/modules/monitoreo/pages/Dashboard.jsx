import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBarcode,
  faChartLine,
  faClock,
  faFlask,
  faListOl,
  faTriangleExclamation,
  faWeightScale,
} from '@fortawesome/free-solid-svg-icons';
import AnimatedCounter from '@/shared/components/AnimatedCounter';
import PesoChart from '@/modules/monitoreo/components/PesoChart';
import { ChipEtapa, ProgressPill, labelClass, subClass } from '@/shared/components/ui';
import { CONFIG } from '@/modules/monitoreo/config';
import { useMonitor } from '@/modules/monitoreo/context/MonitorContext';
import { clamp, codigoMP, fmt, mmss, num } from '@/shared/lib/format';
import { enEspera, enLinea, nombreEtapa, unidadEtapa } from '@/modules/monitoreo/lib/rooms';

const CARD = 'rounded-md bg-white dark:bg-slate-900/60 shadow-md dark:shadow-none px-4 py-[18px] sm:px-[22px]';
// Rótulo de las barras de válvula y peso cargado
const ROTULO_BARRA = 'whitespace-nowrap text-[11px] font-light uppercase tracking-[0.6px] text-gray-600 dark:text-slate-300';
// Tabla de la receta. En notebook (lg a 2xl) letra y celdas más chicas para que entre sin scroll;
// en celular, tablet y monitor grande (2xl) quedan como antes.
const TH_RECETA =
  'px-1.5 py-2 text-[13px] font-bold uppercase tracking-[0.8px] text-gray-600 dark:text-slate-300 lg:px-1 lg:text-[11px] lg:tracking-[0.6px] 2xl:px-1.5 2xl:text-[13px] 2xl:tracking-[0.8px]';
const TD_RECETA = 'px-1.5 py-2 lg:px-1 lg:py-1.5 2xl:px-1.5 2xl:py-2';
const LETRA_RECETA = 'text-[15px] lg:text-[13px] 2xl:text-[15px]';

export default function Dashboard() {
  const { selectedRoom: s, now } = useMonitor();

  if (!s) {
    return <p className="text-gray-600 dark:text-slate-300">Cargando salas…</p>;
  }

  const r = s.receta;
  const on = enLinea(s, now);
  const espera = enEspera(s);
  const activo = on && !espera;

  let etapaTxt = 'Sin datos';
  let estadoTxt = 'Sin conexión con el PLC';
  if (on) {
    if (espera) {
      etapaTxt = 'En espera';
      estadoTxt = 'En espera';
    } else if (s.etapa >= 6) {
      etapaTxt = 'Finalizado';
      estadoTxt = 'Finalizado';
    } else {
      etapaTxt = nombreEtapa(s, s.etapa);
      estadoTxt =
        s.etapa === 5 ? 'Etiqueta y agitado' : s.sp > 0 ? 'Dosificando' : 'Preparando';
    }
  }

  const unidad = activo && s.etapa <= 5 ? unidadEtapa(s, s.etapa) : 'kg';

  const segs = Array.from({ length: 6 }, (_, i) => {
    if (s.terminado) return 100;
    if (activo && i < s.etapa) return 100;
    if (activo && i === s.etapa) {
      return s.etapa === 5 ? 100 : s.sp > 0 ? clamp((s.peso / s.sp) * 100, 0, 100) : 0;
    }
    return 0;
  });

  const valv =
    activo && CONFIG.VALVULA_COMO_PORCENTAJE ? clamp(s.estado, 0, 100) : 0;
  const carg =
    activo && s.sp > 0
      ? clamp((s.peso / s.sp) * 100, 0, 100)
      : s.terminado
        ? 100
        : 0;

  const cur = activo ? s.etapa : -1;
  const trabajando = activo && s.etapa < 6; // preparando, dosificando o etiqueta y agitado
  const enEtapa = activo && s.etapa <= 5; // hay una etapa corriendo: se muestra su número y su tiempo

  return (
    <div className="flex flex-col gap-6">
      {/* Encabezado del producto */}
      {/* Small y medium (< lg): producto arriba, línea divisoria y código de barras debajo. Desktop (lg): lado a lado */}
      <section className={`${CARD} relative flex flex-col gap-3 overflow-hidden lg:flex-row lg:items-center lg:justify-between lg:gap-x-6`}>
        {/* Borde izquierdo con el degradé de marca */}
        <span className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-teal-600 to-violet-600" aria-hidden="true" />
        <div className="flex min-w-0 flex-col gap-1.5 lg:flex-1">
          <h1 className="m-0 sm:text-4xl font-extrabold leading-[1.15] [overflow-wrap:anywhere] text-xl">
            {r ? String(r.producto?.nombre || '').toUpperCase() : 'SIN LOTE'}
          </h1>
          <span className={subClass}>
            {r
              ? `SKU ${r.producto?.sku || '-'}  ·  Tolva ${r.tolva ?? '-'}`
              : 'SKU -  ·  Tolva -'}
          </span>
        </div>
        <div className="flex flex-col items-start gap-1.5 border-t border-gray-200 pt-3 dark:border-slate-800 lg:flex-none lg:items-end lg:border-0 lg:pt-0">
          <span className={`${labelClass} flex items-center gap-2`}>
            <FontAwesomeIcon icon={faBarcode} aria-hidden="true" />
            Código de barras
          </span>
          <span className="codigo text-2xl font-bold tabular-nums text-violet-700 dark:text-violet-300 sm:text-[28px]">
            {r ? r.codigo_barra : '-'}
          </span>
        </div>
      </section>

      {/* En notebook (lg a 2xl): dos columnas fijas, etapa angosta (40 %) y receta ancha (60 %),
          para que la receta quede al lado y entera. En monitor grande (2xl) vuelve al reparto flexible. */}
      <div className="flex flex-wrap items-stretch gap-6 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] 2xl:flex">
        {/* Etapa y peso */}
        <section
          aria-label="Etapa y peso"
          className={`${CARD} flex min-w-0 flex-1 basis-[520px] flex-wrap gap-x-6 gap-y-4 lg:gap-x-4 2xl:gap-x-6`}
        >
          <div className="flex min-w-0 flex-1 basis-[280px] flex-col gap-2 lg:basis-[160px] 2xl:basis-[280px]">
            <span className={`${labelClass} flex items-center gap-2`}>
              <FontAwesomeIcon icon={faListOl} aria-hidden="true" />
              {enEtapa ? `Etapa ${s.etapa + 1} de ${s.area.etapas.length}` : 'Etapa'}
            </span>
            <span
              className={`text-lg font-bold leading-[1.1] sm:text-[40px] lg:text-[32px] 2xl:text-[40px] ${
                on ? '' : 'text-slate-400 dark:text-slate-600' // "Sin datos" (PLC sin conexión)
              }`}
            >
              {etapaTxt}
            </span>
            <span className={`${labelClass} mt-1.5 flex items-center gap-2`}>
              <FontAwesomeIcon icon={faWeightScale} aria-hidden="true" />
              Peso de la balanza
            </span>
            <span className="text-5xl font-bold leading-[1.05] tabular-nums sm:text-[76px] lg:text-[54px] 2xl:text-[76px]">
              <AnimatedCounter value={on ? s.peso : 0} /> {unidad}
            </span>
            <span className="text-[22px] font-medium text-gray-600 dark:text-slate-300 lg:text-[17px] 2xl:text-[22px]">
              {on && s.sp > 0 ? (
                <>
                  SP <AnimatedCounter value={s.sp} /> {unidad}
                </>
              ) : (
                'SP -'
              )}
            </span>
            {/* Estado: trabajando = punto violeta + texto (claro: oscuro, oscuro: blanco) con pulse sutil;
                desconectado = punto rojo con pulse; en espera/finalizado = punto gris quieto */}
            <span
              className={`mt-auto flex items-center gap-2 pt-2.5 text-sm font-bold text-gray-900 dark:text-white ${
                trabajando ? 'animate-pulse motion-reduce:animate-none' : ''
              }`}
            >
              <span
                className={`h-2.5 w-2.5 flex-none rounded-full ${
                  !on
                    ? 'animate-pulse bg-red-500 motion-reduce:animate-none'
                    : trabajando
                      ? 'bg-violet-600 dark:bg-violet-400'
                      : 'bg-gray-400 dark:bg-slate-500'
                }`}
                aria-hidden="true"
              />
              {estadoTxt}
            </span>

            <div className="mt-0.5 flex gap-1" aria-hidden="true">
              {segs.map((p, i) => (
                <span
                  key={i}
                  className="h-[5px] flex-1 overflow-hidden rounded-[3px] bg-gray-200 dark:bg-slate-800"
                >
                  <span
                    className={`block h-full rounded-[3px] ${
                      p >= 100 ? 'bg-teal-600 dark:bg-teal-400' : 'bg-violet-600 dark:bg-violet-500'
                    }`}
                    style={{ width: `${p}%` }}
                  />
                </span>
              ))}
            </div>
          </div>

          {/* En celular el panel de etapa sube al principio de la card; desde tablet va arriba de las barras */}
          <div className="contents sm:flex sm:flex-none sm:flex-col sm:gap-4">
            <div className="order-first flex basis-full flex-col items-center gap-2 sm:order-none sm:basis-auto">
              {/* Desde tablet, el tiempo queda a la altura del nombre de la etapa:
                  rótulo invisible igual al de la izquierda y fila del mismo alto que el nombre (40 px × 1,1) */}
              <span className={`${labelClass} hidden sm:invisible sm:block`} aria-hidden="true">Etapa</span>
              {/* Notebook: alto del nombre de etapa a 32 px (32 × 1,1 ≈ 35 px) */}
              <div className="flex items-center sm:h-[44px] lg:h-[35px] 2xl:h-[44px]">
              {/* Mismo ancho que las dos barras: de su borde izquierdo al derecho (notebook: barras más chicas) */}
              <div className="flex w-[168px] lg:w-[124px] 2xl:w-[168px] items-center justify-center rounded-lg border border-violet-500 bg-violet-100 px-2 py-1 shadow-sm backdrop-blur-md dark:border-white dark:bg-white/20 dark:shadow-none">
                <span
                  className={`flex items-center gap-1.5 whitespace-nowrap text-[15px] font-bold leading-tight tabular-nums ${
                    enEtapa ? 'text-violet-800 dark:text-white' : 'text-gray-700 dark:text-slate-200'
                  }`}
                >
                  <FontAwesomeIcon icon={faClock} className="text-[12px]" aria-hidden="true" />
                  <span className="sr-only">Tiempo de la etapa: </span>
                  {enEtapa ? mmss((now - s.etapaIni) / 1000) : '--:--'}
                </span>
              </div>
              </div>
            </div>

            {/* Barras de válvula y peso cargado: desde tablet crecen y sus porcentajes quedan a la altura
                del estado ("Dosificando"). Los 15 px de abajo son los que ocupa la barra de progreso. */}
            <div className="flex basis-full justify-center sm:flex-1 sm:basis-auto sm:pb-[15px]">
            <div className="grid w-[216px] flex-none grid-cols-2 gap-2 lg:w-[152px] 2xl:w-[216px]">
            <div className="flex flex-col items-center gap-2">
              <span className={ROTULO_BARRA}>Válvula</span>
              <div className="relative h-32 w-14 overflow-hidden rounded-lg bg-gray-200 dark:bg-slate-800 sm:h-auto sm:min-h-[168px] sm:flex-1 lg:w-11 lg:min-h-[120px] 2xl:w-14 2xl:min-h-[168px]">
                <div
                  className="absolute inset-x-0 bottom-0 rounded-md bg-violet-600 dark:bg-violet-500"
                  style={{ height: `${valv}%` }}
                />
              </div>
              <span className="text-base font-bold sm:text-xl sm:leading-5 lg:text-base 2xl:text-xl"><AnimatedCounter value={valv} decimals={0} /> %</span>
            </div>

            <div className="flex flex-col items-center gap-2">
              <span className={ROTULO_BARRA}>Peso cargado</span>
              <div className="relative h-32 w-14 overflow-hidden rounded-lg bg-gray-200 dark:bg-slate-800 sm:h-auto sm:min-h-[168px] sm:flex-1 lg:w-11 lg:min-h-[120px] 2xl:w-14 2xl:min-h-[168px]">
                <div
                  className="absolute inset-x-0 bottom-0 rounded-md bg-teal-600 dark:bg-teal-400"
                  style={{ height: `${carg}%` }}
                />
              </div>
              <span className="text-base font-bold sm:text-xl sm:leading-5 lg:text-base 2xl:text-xl"><AnimatedCounter value={carg} decimals={0} /> %</span>
            </div>
            </div>
            </div>
          </div>
        </section>

        {/* Receta */}
        <section
          aria-label="Receta"
          className={`${CARD} flex min-w-0 flex-[1.15] basis-[560px] flex-col gap-2.5`}
        >
          <span className={`${labelClass} flex items-center gap-2`}>
            <FontAwesomeIcon icon={faFlask} aria-hidden="true" />
            Receta
          </span>

          {/* La tabla solo se muestra cuando hay receta */}
          {r && (
            <div className="overflow-x-auto">
              {/* Mínimo 560 px (con scroll) en celular y tablet; en notebook se ajusta al ancho de la card */}
              <table className="w-full min-w-[560px] lg:min-w-0 2xl:min-w-[560px]">
                <caption className="sr-only">Receta de la elaboración en curso</caption>
                <thead>
                  <tr>
                    <th scope="col" className={TH_RECETA}>Estado</th>
                    <th scope="col" className={`${TH_RECETA} text-left`}>Insumo</th>
                    <th scope="col" className={TH_RECETA}>SP</th>
                    <th scope="col" className={TH_RECETA}>Cargado</th>
                    <th scope="col" className={TH_RECETA}>Falta</th>
                    <th scope="col" className={TH_RECETA}>Avance</th>
                  </tr>
                </thead>
                <tbody>
                  {r
                    ? r.insumos.map((ins) => {
                        const u = unidadEtapa(s, ins.etapa);
                        const spRaw = num(ins.sp);
                        const sp =
                          spRaw === null ? null : u === 'ml' ? spRaw * 1000 : spRaw;
                        const listo = s.terminado || (cur >= 0 && ins.etapa < cur);
                        const curso = !s.terminado && cur >= 0 && ins.etapa === cur;
                        const cargado = listo
                          ? s.maxEtapa[ins.etapa] === undefined
                            ? null
                            : s.maxEtapa[ins.etapa]
                          : curso
                            ? s.peso
                            : 0;
                        const falta =
                          cargado === null || sp === null ? null : Math.max(0, sp - cargado);
                        const avance =
                          cargado === null
                            ? listo
                              ? 100
                              : 0
                            : sp > 0
                              ? clamp((cargado / sp) * 100, 0, 100)
                              : 0;

                        return (
                          <tr key={ins.etapa}>
                            {/* Pendiente: warning · Listo (finalizado): verde · En curso: índigo con borde */}
                            <td className={`whitespace-nowrap ${TD_RECETA}`}>
                              <ChipEtapa listo={listo} curso={curso} />
                            </td>
                            <td className={`${TD_RECETA} ${LETRA_RECETA} font-medium`}>
                              {String(ins.nombre || '').toUpperCase()}
                              <br />
                              <span className="codigo text-[14px] text-gray-600 dark:text-slate-300 lg:text-[12px] 2xl:text-[14px]">
                                {codigoMP(ins.codigo_mp)}
                              </span>
                            </td>
                            <td className={`whitespace-nowrap text-right font-medium tabular-nums ${TD_RECETA} ${LETRA_RECETA}`}>
                              {sp === null ? '—' : `${fmt(sp)} ${u}`}
                            </td>
                            <td className={`whitespace-nowrap text-right font-bold tabular-nums ${TD_RECETA} ${LETRA_RECETA}`}>
                              {cargado === null ? (
                                '—'
                              ) : (
                                <>
                                  <AnimatedCounter value={cargado} /> {u}
                                </>
                              )}
                            </td>
                            <td className={`whitespace-nowrap text-right font-medium tabular-nums ${TD_RECETA} ${LETRA_RECETA}`}>
                              {falta === null ? (
                                '—'
                              ) : (
                                <>
                                  <AnimatedCounter value={falta} /> {u}
                                </>
                              )}
                            </td>
                            <td className={TD_RECETA}>
                              <ProgressPill valor={avance} listo={listo} />
                            </td>
                          </tr>
                        );
                      })
                    : null}
                </tbody>
              </table>
            </div>
          )}

          {/* Sin receta: aviso con ícono, centrado en alto y ancho de la card */}
          {!r && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-8 text-center text-[15px] font-medium text-gray-600 dark:text-slate-300">
              <FontAwesomeIcon icon={faTriangleExclamation} className="text-3xl" aria-hidden="true" />
              <span>Sin receta: todavía no se consultó ningún código de barras.</span>
            </div>
          )}
        </section>
      </div>

      {/* Gráfico */}
      <section
        aria-label="Peso en el tiempo"
        className={`${CARD} flex flex-col gap-2`}
      >
        <span className={`${labelClass} flex items-center gap-2`}>
          <FontAwesomeIcon icon={faChartLine} aria-hidden="true" />
          Peso en el tiempo
        </span>
        <PesoChart room={s} now={now} />
      </section>
    </div>
  );
}
