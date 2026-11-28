// Ventanas de SweetAlert2 para la aprobación de lotes por Calidad.
// Estilos y toast compartidos en shared/lib/alertas.js.
import { areaDe } from '@/modules/monitoreo/config';
import { icon } from '@fortawesome/fontawesome-svg-core';
import { faClock } from '@fortawesome/free-solid-svg-icons';
import { CHIP_BASE, CHIP_ESTADO, CHIP_VARIANTS, estadoChip } from '@/shared/lib/estados';
import { fechaCorta, mmss } from '@/shared/lib/format';
import { CLASES, alerta, esc, toast } from '@/shared/lib/alertas';
import { NIVELES, duracion, esperaSeg, estaRevisado, nivel } from './semaforo';

export const toastCalidad = toast;

// Segunda línea de las ventanas: solo el producto (el número de lote va en el título)
const nombreLote = (f) => esc(f.nombre_producto);

// Cómo se nombra el registro en los títulos ("lote #1052"); otros módulos pasan fila.ref (ej.: "ingreso REC-0003")
const ref = (f) => f.ref || `lote #${f.id}`;
// Artículo según el género del registro (fila.femenino: "la orden 1052")
const el = (f) => (f.femenino ? 'la' : 'el');
const del = (f) => (f.femenino ? 'de la' : 'del');

/**
 * Pregunta qué hacer con el lote: Aprobar / Rechazar / Cancelar.
 * Si rechaza, pide un comentario opcional.
 * Devuelve { decision: 'aprobado' } | { decision: 'rechazado', comentario }
 * | { decision: 'quitar' } (lote ya rechazado: quitar el rechazo) | null (canceló).
 */
export async function preguntarDecision(fila) {
  // Un lote ya rechazado no se puede volver a rechazar: solo Aprobar o Cancelar,
  // y se muestra el motivo del rechazo anterior
  const yaRechazado = fila.estado === 'rechazado';
  const motivo = fila.calidad?.comentario;
  const avisoRechazo = yaRechazado
    ? `<div class="mt-3 rounded-md border border-current bg-red-500/15 px-3 py-2 text-left text-red-700 dark:bg-red-400/15 dark:text-red-300">
        <div class="text-[14px] font-bold uppercase tracking-[0.6px]">Rechazado por calidad</div>
        ${motivo ? `<div class="whitespace-pre-wrap">${esc(motivo)}</div>` : ''}
      </div>`
    : '';

  const r = await alerta.fire({
    icon: 'question',
    title: `¿Desea aprobar ${el(fila)} ${ref(fila)}?`,
    html: nombreLote(fila) + avisoRechazo,
    showDenyButton: true,
    showCancelButton: true,
    confirmButtonText: 'Aprobar',
    // Ya rechazado: en lugar de "Rechazar" ofrece "Quitar rechazo" (vuelve a quedar sin revisar)
    denyButtonText: yaRechazado ? 'Quitar rechazo' : 'Rechazar',
    cancelButtonText: 'Cancelar',
    focusCancel: true,
    customClass: yaRechazado ? { ...CLASES, denyButton: CLASES.quitarButton } : CLASES,
  });

  if (r.isConfirmed) return { decision: 'aprobado' };
  if (!r.isDenied) return null;
  if (yaRechazado) return { decision: 'quitar' };

  const c = await alerta.fire({
    icon: 'warning',
    title: `Rechazar ${ref(fila)}`,
    html: nombreLote(fila),
    input: 'textarea',
    inputLabel: 'Comentario (opcional)',
    inputPlaceholder: 'Motivo del rechazo…',
    showCancelButton: true,
    confirmButtonText: 'Rechazar',
    cancelButtonText: 'Cancelar',
    customClass: { ...CLASES, confirmButton: CLASES.denyButton },
  });

  return c.isConfirmed ? { decision: 'rechazado', comentario: c.value || '' } : null;
}

// Al apagar el switch de un lote aprobado
export async function confirmarQuitarAprobacion(fila) {
  const r = await alerta.fire({
    icon: 'warning',
    title: `¿Quitar la aprobación ${del(fila)} ${ref(fila)}?`,
    html: nombreLote(fila),
    showCancelButton: true,
    confirmButtonText: 'Quitar aprobación',
    cancelButtonText: 'Cancelar',
    focusCancel: true,
  });
  return r.isConfirmed;
}

// La API manda la fecha de revisión en hora de Argentina, igual que inicio/fin ('2026-11-28 07:15:49').
// (Antes la base la guardaba en UTC; ya se corrigió en el servidor, así que no se convierte.)
// Sin zona: se toma tal cual como hora de Argentina. Si algún día viene con zona ('Z' o '-03:00'), se respeta.
function fechaRevision(fecha) {
  if (!fecha) return '—';
  const iso = String(fecha).trim().replace(' ', 'T');
  const d = new Date(/(Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : iso + '-03:00');
  if (Number.isNaN(d.getTime())) return String(fecha);
  // Formato 24 h (20:05, 00:00): sin hourCycle, es-AR puede dar 12 h sin a. m./p. m. ("08:05" a la noche)
  return d.toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hourCycle: 'h23' });
}

// Fecha en negrita y hora en peso normal, para diferenciarlas ('06/11 14:02' o '28/11/2026, 07:15:49').
// Si el texto no tiene fecha y hora (ej.: '—'), queda tal cual.
function fechaHoraHtml(texto) {
  const m = /^(\S+?),?\s+(\d{1,2}:\d{2}(?::\d{2})?)$/.exec(String(texto));
  if (!m) return texto;
  return {
    html: `<span class="tabular-nums"><span class="font-bold">${esc(m[1])}</span> <span class="font-normal">${esc(m[2])} hs.</span></span>`,
  };
}

// Tiempo en cuarentena con el color del semáforo
function cuarentenaHtml(lote) {
  const seg = esperaSeg(lote);
  const n = nivel(seg);
  if (!n) return estaRevisado(lote) || lote.fin ? '—' : 'Sin terminar';
  const { chip, punto, texto } = NIVELES[n];
  return `<span class="${CHIP_BASE} border-current font-bold tabular-nums ${chip}" title="${esc(texto)}"><span class="mr-2 inline-block h-2.5 w-2.5 rounded-full ${punto}" aria-hidden="true"></span>${esc(duracion(seg))}</span>`;
}

// Modal con los datos del lote y la decisión de Calidad
export function mostrarInfoLote(fila) {
  const area = areaDe(fila.area);
  const cal = fila.calidad;
  // Estado como chip, con los mismos colores que en la tabla. En este modal, estado y tiempo total van en tamaño normal (más grandes que en la tabla)
  const { tipo, texto, icono } = estadoChip(fila.estado);
  const iconoSvg = icon(icono, { classes: ['mr-1.5'] }).html.join('');
  const estadoHtml = `<span class="${CHIP_BASE} ${CHIP_VARIANTS[tipo]} ${CHIP_ESTADO}">${iconoSvg}${esc(texto)}</span>`;

  const filas = [
    ['Producto', fila.nombre_producto],
    ['Lote', `#${fila.id}`],
    // Mismo estilo que en las tablas: tipografía de códigos (cero con barra), negrita y violeta
    [
      'Código de barras',
      fila.codigo_barra
        ? {
            html: `<span class="codigo font-bold tabular-nums text-violet-700 dark:text-violet-300">${esc(fila.codigo_barra)}</span>`,
          }
        : '—',
    ],
    ['Sector / PLC', `${area ? area.label : fila.area} ${fila.sala}`],
    ['Inicio', fila.inicio ? fechaHoraHtml(fechaCorta(fila.inicio)) : '—'],
    ['Fin', fila.fin ? fechaHoraHtml(fechaCorta(fila.fin)) : '—'],
    // Tiempo total en un badge (gris neutro, con el reloj como en la tabla); sin dato, el guion
    [
      'Tiempo total',
      mmss(fila.tiempo_total_s) === '—'
        ? '—'
        : {
            html: `<span class="${CHIP_BASE} ${CHIP_VARIANTS.neutro} tabular-nums">${icon(faClock, { classes: ['mr-1.5'] }).html.join('')}${esc(mmss(fila.tiempo_total_s))}</span>`,
          },
    ],
    ['En cuarentena', { html: `<span data-cuarentena>${cuarentenaHtml(fila)}</span>` }],
    ['Estado', { html: estadoHtml }],
  ];
  if (cal) {
    filas.push(['Revisó', cal.usuario || '—']);
    filas.push(['Fecha de revisión', fechaHoraHtml(fechaRevision(cal.fecha))]);
  }

  const tabla = filas
    .map(
      ([k, v]) =>
        `<tr class="border-t border-gray-200 dark:border-slate-800">
          <th class="py-2 pr-3 text-left align-top text-[14px] font-bold uppercase tracking-[0.6px] text-gray-600 dark:text-slate-300">${esc(k)}</th>
          <td class="py-2 text-left font-semibold text-gray-900 dark:text-white">${v && v.html ? v.html : esc(v)}</td>
        </tr>`,
    )
    .join('');

  const comentario = cal?.comentario
    ? `<div class="mt-3 rounded-md border border-current bg-red-500/15 px-3 py-2 text-left text-[16px] text-red-700 dark:bg-red-400/15 dark:text-red-300">
        <div class="text-[14px] font-bold uppercase tracking-[0.6px]">Comentario</div>
        <div class="whitespace-pre-wrap">${esc(cal.comentario)}</div>
      </div>`
    : '';

  // Mientras el lote siga pendiente, el temporizador avanza con la ventana abierta
  let reloj;
  return alerta.fire({
    didOpen: (ventana) => {
      if (estaRevisado(fila)) return;
      const celda = ventana.querySelector('[data-cuarentena]');
      reloj = setInterval(() => {
        celda.innerHTML = cuarentenaHtml(fila);
      }, 1000);
    },
    willClose: () => clearInterval(reloj),
    title: 'Información del lote',
    html: `<table class="w-full text-[16px]"><tbody>${tabla}</tbody></table>${comentario}`,
    confirmButtonText: 'Cerrar',
    customClass: {
      ...CLASES,
      confirmButton: CLASES.cancelButton,
      // X para cerrar arriba a la derecha
      closeButton:
        '!text-4xl !text-gray-600 hover:!text-gray-900 focus:!shadow-none dark:!text-slate-400 dark:hover:!text-white',
    },
    width: 520,
    showCloseButton: true,
    closeButtonHtml: '&times;',
  });
}
