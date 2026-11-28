// Sesión y permisos del MES, contra la API (usuarios en la base MariaDB).
//
// La sesión viaja en una cookie HttpOnly (SPHSESION) que pone el servidor: el JS no la ve.
// Acá solo se guarda en memoria lo que devuelve la API para dibujar la pantalla; la fuente
// es /api/sesion.php (se consulta al abrir o recargar la página). Vence a las 8 h sin uso y
// al cerrar el navegador: si cualquier llamada devuelve 401 la pantalla vuelve a "sin sesión".
//
//   POST /api/login.php   { usuario, clave } -> { ok, usuario, nombre, rol }  (401 / 429 con "error")
//   GET  /api/sesion.php  -> { usuario, nombre, rol }  (401 = sin sesión)
//   POST /api/logout.php  -> { ok: true }
//
// Perfiles (el rol lo define la base). Hoy la base tiene "superadmin", "admin" y "usuario"; el resto
// queda listo para cuando se creen esos usuarios:
//   superadmin -> todo lo del admin y además administra usuarios (Administración → Usuarios)
//   admin      -> todo
//   produccion -> prioridad de las órdenes de producción y cambio de línea
//   elaborador -> ve la cola de órdenes a elaborar con su receta y les asigna tolvas
//   linea      -> tolvas de su línea: cambio de tolva (con lectura del código) y tolva vacía
//   auditoria  -> control documental de cada tolva en Producción (no bloquea el uso)
//   calidad    -> aprueba/rechaza lotes de producción e ingresos de materia prima
//   compras    -> gestiona proveedores, materias primas y órdenes de compra
//   usuario    -> solo consulta
//
// Modo demo (?demo): NO se usa la API. Se entra con usuario = contraseña = nombre del perfil
// (admin/admin, calidad/calidad, ...) y todo lo que se hace queda en datos simulados.

import { useSyncExternalStore } from 'react';
import { DEMO } from '@/modules/monitoreo/lib/demo';
import { avisarNoAutorizado, http } from './http';

export const ROLES = {
  superadmin: 'Superadministrador',
  admin: 'Administrador',
  produccion: 'Producción (programación)',
  elaborador: 'Elaborador',
  linea: 'Línea',
  auditoria: 'Auditoría',
  calidad: 'Calidad',
  compras: 'Compras',
  usuario: 'Consulta',
};

// Permiso -> perfiles que lo tienen. Los módulos y las acciones preguntan por permiso, nunca por rol.
// OJO: es una protección de interfaz; la API valida por su cuenta (calidad.php hoy solo acepta "admin").
export const PERMISOS = {
  'programacion.ver': ['admin', 'produccion', 'usuario'],
  'programacion.priorizar': ['admin', 'produccion'],
  'elaboracion.ver': ['admin', 'produccion', 'elaborador', 'usuario'],
  'elaboracion.operar': ['admin', 'elaborador'],
  'produccion.ver': ['admin', 'produccion', 'linea', 'usuario'],
  'produccion.operar': ['admin', 'linea'],
  'auditoria.ver': ['admin', 'auditoria', 'usuario'],
  'auditoria.registrar': ['admin', 'auditoria'],
  'calidad.ver': ['admin', 'calidad', 'usuario'],
  'calidad.aprobar': ['admin', 'calidad'],
  'compras.ver': ['admin', 'compras', 'usuario'],
  'compras.editar': ['admin', 'compras'],
  'compras.aprobar': ['admin'],
  'admin.ver': ['admin'],
  'admin.editar': ['admin'],
  // Crear, ver, dar de baja, reactivar y cambiar el rol de usuarios (usuarios.php responde 403 a los demás)
  'usuarios.admin': ['superadmin'],
};

// Ver (permisos *.ver) es público: cualquiera, aun sin iniciar sesión, puede entrar y mirar todos
// los módulos. Toda acción (aprobar, priorizar, registrar, editar...) sigue pidiendo su permiso.
// Las listas de *.ver de PERMISOS quedan como referencia de qué perfil usa cada módulo.
const esVer = (permiso) => /\.ver$/.test(permiso);

// El superadministrador tiene, además, todos los permisos del administrador
export const puede = (rol, permiso) => {
  if (esVer(permiso)) return true;
  if (!rol) return false;
  const perfiles = PERMISOS[permiso] || [];
  return perfiles.includes(rol) || (rol === 'superadmin' && perfiles.includes('admin'));
};

/** Solo el superadministrador administra usuarios. */
export const esSuperadmin = (rol) => rol === 'superadmin';

// ---- Sesión en memoria + aviso de cambios, para que la pantalla se actualice sin refrescar ----
const SIN_SESION = { usuario: null, nombre: null, rol: null, verificando: false };
// Hasta que responde sesion.php no se sabe si hay sesión: las rutas protegidas esperan
let actual = { ...SIN_SESION, verificando: true };
const oyentes = new Set();
const suscribir = (cb) => {
  oyentes.add(cb);
  return () => oyentes.delete(cb);
};

// En demo la sesión se recuerda en la pestaña (sessionStorage) para sobrevivir a F5
const CLAVE_DEMO = 'sph-mes-sesion-demo';

function fijar(datos) {
  actual = datos?.usuario
    ? { usuario: datos.usuario, nombre: datos.nombre || null, rol: datos.rol || null, verificando: false }
    : SIN_SESION;
  if (DEMO) {
    try {
      if (actual.usuario) sessionStorage.setItem(CLAVE_DEMO, JSON.stringify(actual));
      else sessionStorage.removeItem(CLAVE_DEMO);
    } catch {
      /* sin storage: dura lo que la página */
    }
  }
  oyentes.forEach((cb) => cb());
}

/** Vuelve a "sin sesión" (por ejemplo, cuando una llamada devuelve 401). */
export const sinSesion = () => fijar(null);
avisarNoAutorizado(sinSesion);

/**
 * Inicia sesión. Si no entra, lanza un Error con el texto para mostrar tal cual
 * ("Usuario o contraseña incorrectos", "Demasiados intentos fallidos...").
 */
export async function iniciarSesion(usuario, clave) {
  const u = usuario.trim();
  if (DEMO) {
    if (!ROLES[u] || clave !== u) throw new Error('Usuario o contraseña incorrectos (demo: usuario = contraseña = perfil).');
    fijar({ usuario: u, nombre: `${ROLES[u]} (demo)`, rol: u });
    return true;
  }
  fijar(await http.post('/login.php', { usuario: u, clave }));
  return true;
}

/** ¿Sigue logueado y con qué rol? (GET /api/sesion.php; 401 = sin sesión) */
export async function verificarSesion() {
  if (DEMO) {
    try {
      fijar(JSON.parse(sessionStorage.getItem(CLAVE_DEMO) || 'null'));
    } catch {
      fijar(null);
    }
    return;
  }
  try {
    fijar(await http.get('/sesion.php'));
  } catch {
    fijar(null);
  }
}

/** Cierra la sesión. La pantalla pasa a "sin sesión" en el momento. */
export async function cerrarSesion() {
  fijar(null);
  if (DEMO) return;
  try {
    await http.post('/logout.php', {});
  } catch {
    /* igual queda sin sesión en esta pantalla */
  }
}

export const usuarioActual = () => actual.usuario;
export const rolActual = () => actual.rol;

/**
 * Sesión actual reactiva: el componente se vuelve a dibujar al iniciar o cerrar sesión.
 * Devuelve { usuario, nombre, rol, verificando, puede(permiso) }.
 */
export function useSesion() {
  const s = useSyncExternalStore(suscribir, () => actual);
  return { ...s, puede: (permiso) => puede(s.rol, permiso) };
}

// Al cargar la app se consulta la sesión
verificarSesion();
