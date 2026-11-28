// Administración de usuarios (solo superadministrador), contra /api/usuarios.php.
// El servidor controla todo: que la sesión sea superadmin (403 si no), que el usuario no exista (409),
// que no se dé de baja a sí mismo ni al último superadmin, y guarda la clave con password_hash().
// La baja es lógica (activo = 0): el usuario no se borra, así el historial de Calidad conserva quién decidió.
//
//   GET    /api/usuarios.php                         -> [{ usuario, nombre, rol, activo, creado, creado_por, ultimo_acceso }]
//   POST   /api/usuarios.php  { usuario, nombre, rol, clave }   crear (409 si ya existe)
//   DELETE /api/usuarios.php?usuario=X                baja lógica
//   PUT    /api/usuarios.php?usuario=X  { activo: 1 } reactivar (409 si ya está activo)
//   PUT    /api/usuarios.php?usuario=X  { rol }       cambiar el rol (409 si es uno mismo, si está de baja
//                                                    o si es el último superadmin)
//
// Modo demo (?demo): NO se usa la API. Lista de ejemplo en esta pestaña (sessionStorage), con las
// mismas reglas y los mismos mensajes que el servidor.

import { DEMO } from '@/modules/monitoreo/lib/demo';
import { ROLES, usuarioActual } from '@/shared/lib/auth';
import { ErrorHttp, http } from '@/shared/lib/http';

// Qué puede hacer cada perfil (para elegir el rol al crear o cambiar un usuario)
const DETALLE_ROL = {
  superadmin: 'todo, y además administra usuarios',
  admin: 'todo el MES',
  produccion: 'prioridad de las órdenes y cambio de línea',
  elaborador: 'cola de elaboración y asignación de tolvas',
  linea: 'tolvas de su línea',
  auditoria: 'control documental de tolvas',
  calidad: 'aprueba y rechaza lotes e ingresos de MP',
  compras: 'proveedores, materias primas y órdenes de compra',
  usuario: 'solo consulta',
};

/** Opciones de rol, de menos a más permisos: [{ valor, texto }] ("Consulta · solo consulta"). */
export const OPCIONES_ROL = [
  'usuario',
  'produccion',
  'elaborador',
  'linea',
  'auditoria',
  'calidad',
  'compras',
  'admin',
  'superadmin',
].map((r) => ({ valor: r, texto: `${ROLES[r]} · ${DETALLE_ROL[r]}` }));

export const ROLES_VALIDOS = OPCIONES_ROL.map((o) => o.valor);

// Mínimo de la contraseña (el servidor también lo controla)
export const MIN_CLAVE = 8;

const normalizar = (lista) =>
  (Array.isArray(lista) ? lista : lista?.usuarios || []).map((u) => ({
    ...u,
    activo: u.activo === undefined ? true : Boolean(Number(u.activo)),
    // "creado" es la columna de la tabla usuarios; también se acepta "creado_en"
    creado_en: u.creado_en ?? u.creado ?? null,
  }));

const conUsuario = (usuario) => '/usuarios.php?usuario=' + encodeURIComponent(usuario);

/** Lista de usuarios (sin la clave). */
export async function getUsuarios() {
  return normalizar(DEMO ? await demo('GET') : await http.get('/usuarios.php'));
}

/** Crea el usuario. */
export async function crearUsuario({ usuario, nombre, rol, clave }) {
  const cuerpo = { usuario: usuario.trim(), nombre: (nombre || '').trim(), rol, clave };
  return DEMO ? demo('POST', null, cuerpo) : http.post('/usuarios.php', cuerpo);
}

/** Baja lógica (queda inactivo, no puede ingresar). */
export async function bajaUsuario(usuario) {
  return DEMO ? demo('DELETE', usuario) : http.del(conUsuario(usuario));
}

const modificarUsuario = (usuario, cambios) =>
  DEMO ? demo('PUT', usuario, cambios) : http.put(conUsuario(usuario), cambios);

/** Vuelve a habilitar un usuario dado de baja (puede ingresar de nuevo, con su clave y su rol de antes). */
export const reactivarUsuario = (usuario) => modificarUsuario(usuario, { activo: 1 });

/** Cambia el rol. */
export const cambiarRolUsuario = (usuario, rol) => modificarUsuario(usuario, { rol });

// ---------- Modo demo ----------

const K_DEMO = 'sph-mes-usuarios-demo';
const creado = '2026-10-01 09:00:00';
// Un usuario por perfil: en demo se entra con usuario = contraseña = perfil (ver auth.js)
const INICIALES = () => [
  ...ROLES_VALIDOS.map((rol) => ({
    usuario: rol,
    nombre: `${ROLES[rol]} (demo)`,
    rol,
    activo: true,
    creado_en: creado,
    creado_por: rol === 'superadmin' ? null : 'superadmin',
    ultimo_acceso: null,
  })),
  {
    usuario: 'calidad_ant',
    nombre: 'Ex supervisor de Calidad',
    rol: 'calidad',
    activo: false,
    creado_en: '2026-09-01 10:00:00',
    creado_por: 'superadmin',
    ultimo_acceso: '2026-09-30 16:00:00',
  },
];

const leerDemo = () => {
  try {
    return JSON.parse(sessionStorage.getItem(K_DEMO) || 'null') || INICIALES();
  } catch {
    return INICIALES();
  }
};
let demoUsuarios = null;
const guardarDemo = () => {
  try {
    sessionStorage.setItem(K_DEMO, JSON.stringify(demoUsuarios));
  } catch {
    /* sin storage: dura lo que la página */
  }
};

const falla = (status, error) => {
  throw new ErrorHttp(status, error);
};
const ahora = () => new Date().toLocaleString('sv-SE').slice(0, 19);

async function demo(method, usuario, cuerpo) {
  await new Promise((r) => setTimeout(r, 250)); // demora de red
  if (!demoUsuarios) demoUsuarios = leerDemo();
  const yo = usuarioActual();
  if (!yo) falla(401, 'Sin sesión');
  // En demo el perfil es el nombre de usuario (superadmin/superadmin)
  const miRol = demoUsuarios.find((u) => u.usuario === yo)?.rol ?? yo;
  if (miRol !== 'superadmin') falla(403, 'No tenés permiso para administrar usuarios');

  if (method === 'GET') return demoUsuarios.map((u) => ({ ...u }));

  if (method === 'POST') {
    const nuevo = String(cuerpo?.usuario || '').trim();
    if (!/^[A-Za-z0-9._-]{3,50}$/.test(nuevo)) falla(400, 'Usuario inválido');
    if (!ROLES_VALIDOS.includes(cuerpo?.rol)) falla(400, 'Rol inválido');
    if (String(cuerpo?.clave || '').length < MIN_CLAVE) falla(400, `La contraseña debe tener al menos ${MIN_CLAVE} caracteres`);
    if (demoUsuarios.some((u) => u.usuario.toLowerCase() === nuevo.toLowerCase())) falla(409, 'El usuario ya existe');
    demoUsuarios = [
      ...demoUsuarios,
      { usuario: nuevo, nombre: cuerpo.nombre || '', rol: cuerpo.rol, activo: true, creado_en: ahora(), creado_por: yo, ultimo_acceso: null },
    ];
    guardarDemo();
    return { ok: true };
  }

  const objetivo = demoUsuarios.find((u) => u.usuario === usuario);
  if (!objetivo) falla(404, 'El usuario no existe');
  const superActivos = demoUsuarios.filter((u) => u.rol === 'superadmin' && u.activo).length;

  if (method === 'DELETE') {
    if (objetivo.usuario === yo) falla(409, 'No podés darte de baja a vos mismo');
    if (objetivo.rol === 'superadmin' && objetivo.activo && superActivos <= 1) {
      falla(409, 'No se puede dar de baja al último superadministrador');
    }
    demoUsuarios = demoUsuarios.map((u) => (u === objetivo ? { ...u, activo: false } : u));
    guardarDemo();
    return { ok: true };
  }

  // PUT { activo: 1 } -> reactivar · { rol } -> cambiar el rol
  const cambios = {};
  if (cuerpo?.activo !== undefined) {
    if (Number(cuerpo.activo) !== 1) falla(400, 'Para dar de baja usá la opción "Dar de baja"');
    if (objetivo.activo) falla(409, 'El usuario ya está activo');
    cambios.activo = true;
  }
  if (cuerpo?.rol !== undefined) {
    if (!ROLES_VALIDOS.includes(cuerpo.rol)) falla(400, 'Rol inválido');
    if (objetivo.usuario === yo) falla(409, 'No podés cambiar tu propio rol');
    if (!objetivo.activo && !cambios.activo) falla(409, 'El usuario está dado de baja: reactivalo primero');
    if (objetivo.rol === 'superadmin' && cuerpo.rol !== 'superadmin' && objetivo.activo && superActivos <= 1) {
      falla(409, 'No se puede quitar el rol al último superadministrador');
    }
    cambios.rol = cuerpo.rol;
  }
  if (!Object.keys(cambios).length) falla(400, 'No hay cambios para guardar');
  demoUsuarios = demoUsuarios.map((u) => (u === objetivo ? { ...u, ...cambios } : u));
  guardarDemo();
  return { ok: true };
}
