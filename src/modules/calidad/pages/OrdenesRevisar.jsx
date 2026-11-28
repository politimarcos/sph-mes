import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowsRotate,
  faBarcode,
  faClipboardList,
  faFlask,
  faMagnifyingGlass,
  faStamp,
} from '@fortawesome/free-solid-svg-icons';
import { Card, CardTitulo, Encabezado, EstadoConsulta, Nota } from '@/shared/components/base';
import DataTable from '@/shared/components/DataTable';
import { BOTON, INPUT } from '@/shared/components/clases';
import { Chip } from '@/shared/components/ui';
import { useConsulta } from '@/shared/hooks/useConsulta';
import { CLASES, alerta, esc } from '@/shared/lib/alertas';
import { useSesion } from '@/shared/lib/auth';
import { num } from '@/shared/lib/format';
import { getOrdenesProduccion, porLinea } from '@/modules/programacion/lib/api';
import { cantidad, fecha } from '@/modules/programacion/lib/formato';
import { ESTADOS_REVISION, estadoRevision, quitarRevision, registrarRevision } from '@/modules/programacion/lib/revision';
import ChipRevision from '@/modules/programacion/components/ChipRevision';
import { BASE_KG, INSUMOS, aPantalla, escalar, getRecetas, totalKg } from '@/modules/administracion/lib/api';
import { confirmarQuitarAprobacion, preguntarDecision, toastCalidad } from '../lib/alertasCalidad';

const FILTROS = [
  { key: 'pendiente', label: 'Pendientes' },
  { key: 'aprobado', label: 'Aprobadas' },
  { key: 'rechazado', label: 'Rechazadas' },
  { key: 'todas', label: 'Todas' },
];

// Receta del maestro de tolvas para el código de la orden, escalada a su tolva (en un modal)
function verReceta(orden, receta) {
  const kg = orden.tolva_kg || BASE_KG;
  const insumos = escalar(receta, kg);
  const filas = INSUMOS.map((i) => {
    const ins = insumos.find((x) => x.etapa === i.etapa);
    const valor = aPantalla(ins?.sp, i.unidad);
    return `<tr class="border-t border-gray-200 dark:border-slate-800">
      <th class="py-2 pr-3 text-left text-[14px] font-bold uppercase tracking-[0.6px] text-gray-600 dark:text-slate-300">${esc(i.nombre)}</th>
      <td class="codigo py-2 pr-3 text-left text-gray-600 dark:text-slate-300">${esc(ins?.codigo_mp || '')}</td>
      <td class="py-2 text-right font-bold tabular-nums text-gray-900 dark:text-white">${esc(cantidad(valor))} ${esc(i.unidad)}</td>
    </tr>`;
  }).join('');
  return alerta.fire({
    title: `Receta ${esc(receta.codigo_barra)}`,
    html: `<p class="m-0 mb-2">${esc(receta.producto?.nombre)} · orden ${esc(orden.numero)}</p>
      <p class="m-0 mb-2 font-bold">Por tolva de ${kg} kg${
        orden.tolva_kg ? '' : ' (la orden todavía no tiene tamaño de tolva: se muestra la receta base)'
      }</p>
      <table class="w-full text-[16px]"><tbody>${filas}
        <tr class="border-t-2 border-gray-300 dark:border-slate-700">
          <th colspan="2" class="py-2 text-left font-bold">Total</th>
          <td class="py-2 text-right font-bold tabular-nums">${esc(cantidad(totalKg(insumos)))} kg</td>
        </tr>
      </tbody></table>`,
    confirmButtonText: 'Cerrar',
    customClass: { ...CLASES, confirmButton: CLASES.cancelButton },
    width: 520,
  });
}

/**
 * Primera revisión de Calidad: controla las cantidades de cada orden programada antes de que
 * salga a Elaboración. (La segunda revisión, sobre lo elaborado, es "Lotes a liberar".)
 */
export default function OrdenesRevisar() {
  const { usuario, puede } = useSesion();
  const puedeAprobar = Boolean(usuario) && puede('calidad.aprobar');

  const { datos, cargando, error, recargar } = useConsulta(
    async () => {
      // Primero las órdenes (sin ellas no hay nada que revisar). Si falta el listado del
      // maestro de tolvas en la API, las órdenes se muestran igual, sin receta.
      const ordenes = await getOrdenesProduccion();
      const recetas = await getRecetas().catch((e) => (e.sinApi ? [] : Promise.reject(e)));
      return { ordenes, recetas };
    },
    [],
    { inicial: { ordenes: [], recetas: [] } },
  );

  // Las decisiones se guardan aparte: "rev" vuelve a leerlas
  const [rev, setRev] = useState(0);
  const ordenes = useMemo(
    () => porLinea(datos.ordenes).flatMap((g) => g.ordenes),
    [datos.ordenes, rev], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const receta = useMemo(
    () => Object.fromEntries(datos.recetas.map((r) => [r.codigo_barra, r])),
    [datos.recetas],
  );

  // Filtro de estado en la URL (?estado=aprobado); por defecto, las pendientes
  const [params, setParams] = useSearchParams();
  const estado = params.get('estado') || 'pendiente';
  const [texto, setTexto] = useState('');

  const filas = useMemo(() => {
    const t = texto.trim().toLowerCase();
    return ordenes.filter(
      (o) =>
        (estado === 'todas' || estadoRevision(o) === estado) &&
        (!t || [o.numero, o.producto, o.codigo_barras, o.lote].some((v) => String(v ?? '').toLowerCase().includes(t))),
    );
  }, [ordenes, estado, texto]);

  const cuenta = (e) => (e === 'todas' ? ordenes.length : ordenes.filter((o) => estadoRevision(o) === e).length);

  const revisar = async (o) => {
    // Misma ventana que los lotes: Aprobar / Rechazar (con motivo) / Quitar rechazo
    const fila = {
      ref: `orden ${o.numero}`,
      femenino: true,
      nombre_producto: `${o.producto || ''} · cantidad ${cantidad(o.cantidad)}`,
      estado: estadoRevision(o),
      calidad: o.revision,
    };
    const nombre = `orden ${o.numero}`;

    if (fila.estado === 'aprobado') {
      if (!(await confirmarQuitarAprobacion(fila))) return;
      quitarRevision(o.numero);
      setRev((r) => r + 1);
      toastCalidad(`Quitaste la aprobación de la ${nombre}`, 'neutro');
      return;
    }

    const r = await preguntarDecision(fila);
    if (!r) return;
    if (r.decision === 'quitar') {
      quitarRevision(o.numero);
      toastCalidad(`Quitaste el rechazo de la ${nombre}`, 'neutro');
    } else {
      registrarRevision(o.numero, r, usuario);
      if (r.decision === 'aprobado') toastCalidad(`Aprobaste las cantidades de la ${nombre}`, 'aprobado');
      else toastCalidad(`Rechazaste la ${nombre}`, 'rechazado');
    }
    setRev((x) => x + 1);
  };

  const filtro = ({ key, label }) => (
    <button
      key={key}
      type="button"
      aria-pressed={estado === key}
      onClick={() => setParams(key === 'pendiente' ? {} : { estado: key })}
      className={`min-h-9 cursor-pointer rounded-lg px-3 text-sm font-bold transition-colors ${
        estado === key
          ? 'bg-slate-900 text-white dark:bg-teal-600'
          : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
      }`}
    >
      {label} <span className="tabular-nums opacity-70">{cuenta(key)}</span>
    </button>
  );

  const recetaDe = (o) => receta[String(o.codigo_barras ?? '').trim()];

  const columnas = [
    { id: 'numero', titulo: 'N° producción', valor: (o) => o.numero, clase: 'codigo font-bold tabular-nums' },
    { id: 'producto', titulo: 'Producto', valor: (o) => o.producto },
    {
      id: 'codigo',
      titulo: 'Código de barras',
      valor: (o) => o.codigo_barras,
      celda: (o) => (
        <>
          <FontAwesomeIcon icon={faBarcode} className="mr-2 text-gray-400" aria-hidden="true" />
          {o.codigo_barras || '—'}
        </>
      ),
      clase: 'codigo whitespace-nowrap tabular-nums',
    },
    { id: 'cantidad', titulo: 'Cantidad', alinear: 'right', valor: (o) => num(o.cantidad), celda: (o) => cantidad(o.cantidad), clase: 'font-bold tabular-nums' },
    {
      id: 'tolva',
      titulo: 'Tolva',
      valor: (o) => o.tolva_kg,
      celda: (o) => (o.tolva_kg ? `${o.tolva_kg} kg` : <Chip tipo="inc">Sin definir</Chip>),
      clase: 'whitespace-nowrap tabular-nums',
    },
    { id: 'linea', titulo: 'Línea', valor: (o) => o.linea, clase: 'tabular-nums' },
    { id: 'lote', titulo: 'Lote', valor: (o) => o.lote, clase: 'codigo tabular-nums' },
    {
      id: 'receta',
      titulo: 'Receta',
      valor: (o) => (recetaDe(o) ? 'Con receta' : 'Sin receta en el maestro'),
      celda: (o) => {
        const r = recetaDe(o);
        return r ? (
          <button
            type="button"
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 font-bold text-teal-600 underline dark:text-teal-400"
            onClick={() => verReceta(o, r)}
          >
            <FontAwesomeIcon icon={faFlask} aria-hidden="true" />
            Ver receta
          </button>
        ) : (
          <Chip tipo="neutro">Sin receta en el maestro</Chip>
        );
      },
      clase: 'whitespace-nowrap',
    },
    {
      id: 'estado',
      titulo: 'Estado',
      valor: (o) => ESTADOS_REVISION[estadoRevision(o)]?.texto,
      celda: (o) => (
        <>
          <ChipRevision orden={o} />
          {o.revision && (
            <span className="mt-1 block text-[14px] text-gray-600 dark:text-slate-300">
              {o.revision.usuario} · {fecha(o.revision.fecha)}
            </span>
          )}
        </>
      ),
      clase: 'whitespace-nowrap',
    },
    ...(puedeAprobar
      ? [
          {
            id: 'accion',
            titulo: 'Acción',
            oculto: true,
            alinear: 'right',
            celda: (o) => {
              const aprobada = estadoRevision(o) === 'aprobado';
              return (
                <button type="button" className={aprobada ? BOTON.secundario : BOTON.exito} onClick={() => revisar(o)}>
                  <FontAwesomeIcon icon={faStamp} aria-hidden="true" />
                  {aprobada ? 'Quitar aprobación' : 'Revisar'}
                </button>
              );
            },
            clase: 'whitespace-nowrap',
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo="Órdenes a revisar"
        descripcion="Calidad controla las cantidades antes de que la orden salga a Elaboración."
        icono={faClipboardList}
        acciones={
          <button type="button" className={BOTON.secundario} onClick={recargar} disabled={cargando}>
            <FontAwesomeIcon icon={faArrowsRotate} aria-hidden="true" />
            Actualizar
          </button>
        }
      />

      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {FILTROS.map(filtro)}
          <label className="relative ml-auto w-full sm:w-72">
            <span className="sr-only">Buscar</span>
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="N° de producción, producto, CB o lote…"
              className={`${INPUT} pl-9`}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
          </label>
        </div>

        <CardTitulo icono={faMagnifyingGlass} extra={cargando ? 'Buscando…' : `${filas.length} órdenes`}>
          {FILTROS.find((f) => f.key === estado)?.label || 'Órdenes'}
        </CardTitulo>
        <EstadoConsulta
          cargando={cargando && !ordenes.length}
          error={error}
          vacio={!filas.length}
          textoVacio={ordenes.length ? 'Ninguna orden cumple con el filtro.' : 'No hay órdenes de producción.'}
        />

        {filas.length > 0 && (
          <DataTable
            titulo="Órdenes de producción a revisar"
            columnas={columnas}
            filas={filas}
            clave={(o) => o.numero}
            minWidth={1100}
            buscador={false}
            exportar="ordenes-a-revisar.xlsx"
          />
        )}
        {!puedeAprobar && <Nota>Solo Calidad o el administrador pueden aprobar.</Nota>}
        <Nota>
          {ESTADOS_REVISION.rechazado.texto}: la orden vuelve a Programación para corregirla. Las
          cantidades de la receta son las del maestro de tolvas.
        </Nota>
      </Card>
    </div>
  );
}
