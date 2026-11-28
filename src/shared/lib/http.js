// Cliente HTTP común para todas las APIs del MES.
// Centraliza base URL, JSON y errores; los api.js de cada módulo lo usan.
//
// Todas las rutas van bajo /api, en el mismo sitio que la web: la cookie de sesión
// (SPHSESION, HttpOnly) viaja sola. Las respuestas son JSON; en los errores la API manda
// { ok: false, error: "mensaje para mostrar" } y ese texto es el que se muestra.

import { CONFIG_APP } from '@/app/config';

export class ErrorHttp extends Error {
  constructor(status, mensaje) {
    super(mensaje || 'HTTP ' + status);
    this.status = status;
  }
}

/**
 * Lo que todavía no tiene endpoint en la API. Con datos reales NO se inventa nada ni se
 * guarda en el navegador: las pantallas lo muestran como "sin datos", sin cartel de aviso
 * (ver EstadoConsulta). Si sale en un toast (al guardar), el texto es neutro.
 * que: qué falta (solo para depurar, en `falta`), ej. 'órdenes de producción (ordenes_produccion.php)'.
 */
export class ErrorSinApi extends Error {
  constructor(que) {
    super('Esta acción no está disponible.');
    this.sinApi = true;
    this.falta = que;
  }
}

export const sinApi = (que) => Promise.reject(new ErrorSinApi(que));

// Si cualquier llamada devuelve 401 la sesión venció: auth.js se registra acá
let alNoAutorizado = null;
export const avisarNoAutorizado = (fn) => {
  alNoAutorizado = fn;
};

async function pedir(metodo, path, cuerpo) {
  const r = await fetch(CONFIG_APP.API_BASE + path, {
    method: metodo,
    cache: 'no-store',
    // Sin Content-Type: application/json la API responde 415 (protección contra pedidos de otros sitios)
    headers: cuerpo !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
  });
  if (r.status === 204) return null;
  let data = null;
  try {
    data = await r.json();
  } catch {
    /* respuesta sin JSON (ej.: 404 de Apache) */
  }
  if (!r.ok) {
    if (r.status === 401 && alNoAutorizado) alNoAutorizado();
    throw new ErrorHttp(r.status, data?.error);
  }
  return data;
}

export const http = {
  get: (path) => pedir('GET', path),
  post: (path, cuerpo) => pedir('POST', path, cuerpo),
  put: (path, cuerpo) => pedir('PUT', path, cuerpo),
  del: (path) => pedir('DELETE', path),
};
