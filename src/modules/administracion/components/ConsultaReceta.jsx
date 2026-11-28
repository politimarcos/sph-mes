import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBarcode, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { Card, CardTitulo, Nota } from '@/shared/components/base';
import DataTable from '@/shared/components/DataTable';
import { BOTON, INPUT } from '@/shared/components/clases';
import { codigoMP } from '@/shared/lib/format';
import { DEMO } from '@/modules/monitoreo/lib/demo';
import { INSUMOS, TAMANOS_TOLVA, aPantalla, escalar, getRecetaPorCodigo, totalKg } from '../lib/api';

const cant = (v) =>
  v === '' || v === null || v === undefined ? '—' : Number(v).toLocaleString('es-AR', { maximumFractionDigits: 3 });

const COLUMNAS_LIQUIDOS = [
  { id: 'insumo', titulo: 'Insumo', valor: (i) => i.nombre, clase: 'font-bold' },
  {
    id: 'mp',
    titulo: 'Materia prima',
    valor: (i) => i.codigo_mp || '',
    celda: (i) =>
      i.codigo_mp ? (
        <>
          <span className="codigo block">{codigoMP(i.codigo_mp)}</span>
          {i.descripcion && <span className="block text-[14px] text-gray-600 dark:text-slate-300">{i.descripcion}</span>}
        </>
      ) : (
        <span className="text-gray-500 dark:text-slate-400">—</span>
      ),
  },
  {
    id: 'cantidad',
    titulo: 'Cantidad',
    alinear: 'right',
    valor: (i) => i.sp,
    celda: (i) => (i.sp === null ? '—' : `${cant(aPantalla(i.sp, i.unidad))} ${i.unidad}`),
    clase: 'whitespace-nowrap font-bold tabular-nums',
  },
];

const COLUMNAS_MATERIALES = [
  { id: 'paso', titulo: 'Paso', alinear: 'center', valor: (m) => m.paso, clase: 'tabular-nums' },
  { id: 'mp', titulo: 'Código', valor: (m) => m.codigo_mp, celda: (m) => <span className="codigo">{codigoMP(m.codigo_mp)}</span> },
  { id: 'descripcion', titulo: 'Descripción', valor: (m) => m.descripcion },
  { id: 'cantidad', titulo: 'Cantidad', alinear: 'right', valor: (m) => m.cantidad, celda: (m) => cant(m.cantidad), clase: 'tabular-nums font-bold' },
];

/**
 * Consulta de la receta real de un producto por su código de barras (api.php, la misma
 * consulta que usa el PLC). Solo lectura.
 */
export default function ConsultaReceta() {
  const [codigo, setCodigo] = useState('');
  const [kg, setKg] = useState(TAMANOS_TOLVA[0]);
  const [estado, setEstado] = useState({ cargando: false, error: '', receta: undefined, buscado: '' });

  const buscar = async (e, tolva = kg) => {
    e?.preventDefault();
    const c = codigo.trim();
    if (!c) return;
    setEstado({ cargando: true, error: '', receta: undefined, buscado: c });
    try {
      const receta = await getRecetaPorCodigo(c, tolva);
      setEstado({ cargando: false, error: '', receta, buscado: c });
    } catch (err) {
      setEstado({ cargando: false, error: err.message, receta: undefined, buscado: c });
    }
  };

  const cambiarTolva = (t) => {
    setKg(t);
    if (estado.receta) buscar(null, t);
  };

  const r = estado.receta;
  // Real: ya viene para la tolva elegida (escalar no cambia nada). Demo: receta base de 1000 kg escalada
  const liquidos = r ? escalar(r, kg).map((i) => ({ ...i, unidad: INSUMOS[i.etapa]?.unidad || 'kg' })) : [];

  return (
    <Card className="flex flex-col gap-3">
      <CardTitulo icono={faBarcode}>Consultar receta por código</CardTitulo>
      <form onSubmit={buscar} className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1.5">
          <span className="sr-only">Código de barras</span>
          <input
            type="search"
            inputMode="numeric"
            placeholder="Código de barras del producto (ej.: 7798444550986)"
            className={INPUT}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
          />
        </label>
        <div className="flex items-center gap-1" role="group" aria-label="Tamaño de tolva">
          {TAMANOS_TOLVA.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={kg === t}
              onClick={() => cambiarTolva(t)}
              className={`min-h-11 cursor-pointer rounded-lg px-3 text-sm font-bold tabular-nums transition-colors ${
                kg === t
                  ? 'bg-slate-900 text-white dark:bg-teal-600'
                  : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Tolva {t} kg
            </button>
          ))}
        </div>
        <button type="submit" className={BOTON.marca} disabled={estado.cargando || !codigo.trim()}>
          <FontAwesomeIcon icon={faMagnifyingGlass} aria-hidden="true" />
          {estado.cargando ? 'Consultando…' : 'Consultar'}
        </button>
      </form>

      {estado.error && (
        <p role="alert" className="m-0 text-sm font-medium text-red-600 dark:text-red-400">
          No se pudo consultar ({estado.error}).
        </p>
      )}
      {r === null && (
        <p className="m-0 text-[15px] font-medium text-gray-600 dark:text-slate-300">
          No hay fórmula cargada para el código {estado.buscado}.
        </p>
      )}

      {r && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-[15px]">
            <span className="font-extrabold">{r.producto.nombre}</span>
            {r.producto.sku && <span>SKU {r.producto.sku}</span>}
            {r.subfamilia && <span>{r.subfamilia}</span>}
            <span className="codigo">{r.codigo_barra}</span>
            {r.lote_minimo !== null && <span>Lote mínimo {cant(r.lote_minimo)}</span>}
          </div>
          <DataTable
            titulo={`Líquidos para tolva de ${kg} kg`}
            columnas={COLUMNAS_LIQUIDOS}
            filas={liquidos}
            clave={(i) => i.etapa}
            buscador={false}
            minWidth={560}
          />
          <p className="m-0 text-right text-[15px] font-bold tabular-nums">Total líquidos: {cant(totalKg(liquidos))} kg</p>
          {r.materiales?.length > 0 && (
            <DataTable
              titulo="Fórmula completa (como la devuelve la API)"
              columnas={COLUMNAS_MATERIALES}
              filas={r.materiales}
              clave={(m) => `${m.paso}-${m.codigo_mp}`}
              buscador={false}
              minWidth={560}
              exportar={`formula-${r.codigo_barra}-${kg}kg.xlsx`}
            />
          )}
        </div>
      )}
      <Nota>
        {DEMO
          ? 'Modo demo: se consultan las recetas de ejemplo del maestro (base 1000 kg, escaladas a la tolva elegida).'
          : 'La misma consulta que usa el PLC. Las cantidades vienen calculadas para la tolva elegida.'}
      </Nota>
    </Card>
  );
}
