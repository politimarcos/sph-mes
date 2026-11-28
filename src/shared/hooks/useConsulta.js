import { useCallback, useEffect, useState } from 'react';

/**
 * Carga asíncrona con estado de carga, error y recarga.
 *
 *   const { datos, cargando, error, recargar, setDatos } = useConsulta(() => getOrdenes(f), [f]);
 *
 * - Ignora respuestas viejas si las dependencias cambian antes de que termine.
 * - intervaloMs (opcional): vuelve a consultar cada tanto (ej.: 10000) mientras la pestaña está
 *   visible, y también al volver a la pestaña o a la ventana. Así un cambio hecho en otra PC
 *   (Calidad aprobando un lote) aparece sin F5. Ese refresco es silencioso: no pone "cargando"
 *   y, si falla, los datos quedan como estaban.
 */
export function useConsulta(fn, deps = [], { inicial = null, intervaloMs } = {}) {
  const [estado, setEstado] = useState({ datos: inicial, cargando: true, error: null });
  const [version, setVersion] = useState(0);
  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let cancelado = false;
    const correr = () => {
      setEstado((e) => ({ ...e, cargando: true }));
      Promise.resolve()
        .then(fn)
        .then((datos) => !cancelado && setEstado({ datos, cargando: false, error: null }))
        .catch((error) => !cancelado && setEstado((e) => ({ ...e, cargando: false, error })));
    };
    // Refresco en segundo plano (no con la pestaña oculta)
    const refrescar = () => {
      if (document.visibilityState === 'hidden') return;
      Promise.resolve()
        .then(fn)
        .then((datos) => !cancelado && setEstado({ datos, cargando: false, error: null }))
        .catch(() => {
          /* queda como estaba */
        });
    };
    correr();
    if (!intervaloMs) return () => {
      cancelado = true;
    };
    const id = setInterval(refrescar, intervaloMs);
    document.addEventListener('visibilitychange', refrescar);
    window.addEventListener('focus', refrescar);
    return () => {
      cancelado = true;
      clearInterval(id);
      document.removeEventListener('visibilitychange', refrescar);
      window.removeEventListener('focus', refrescar);
    };
    // fn cambia en cada render: las dependencias las define quien llama
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version, intervaloMs]);

  const setDatos = useCallback(
    (fnOValor) =>
      setEstado((e) => ({
        ...e,
        datos: typeof fnOValor === 'function' ? fnOValor(e.datos) : fnOValor,
      })),
    [],
  );

  return { ...estado, recargar, setDatos };
}
