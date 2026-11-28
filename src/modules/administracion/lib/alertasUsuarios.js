// Ventanas de SweetAlert2 de la administración de usuarios (superadministrador).
import { ROLES } from '@/shared/lib/auth';
import { CLASES, alerta, esc } from '@/shared/lib/alertas';
import { OPCIONES_ROL } from './usuarios';

// Antes de dar de baja un usuario: no se borra, queda inactivo y ya no puede ingresar
export async function confirmarBajaUsuario(u) {
  const r = await alerta.fire({
    icon: 'warning',
    title: `¿Dar de baja a ${esc(u.usuario)}?`,
    html: `${u.nombre ? `${esc(u.nombre)}<br>` : ''}No va a poder ingresar más. Sus aprobaciones y rechazos quedan en el historial.`,
    showCancelButton: true,
    confirmButtonText: 'Dar de baja',
    cancelButtonText: 'Cancelar',
    focusCancel: true,
    customClass: { ...CLASES, confirmButton: CLASES.denyButton },
  });
  return r.isConfirmed;
}

// Antes de reactivar un usuario dado de baja: vuelve a ingresar con su clave y su rol de antes
export async function confirmarReactivarUsuario(u) {
  const r = await alerta.fire({
    icon: 'question',
    title: `¿Reactivar a ${esc(u.usuario)}?`,
    html: `${u.nombre ? `${esc(u.nombre)}<br>` : ''}Va a poder ingresar de nuevo con su contraseña de antes y el rol <b>${esc(ROLES[u.rol] || u.rol)}</b>.`,
    showCancelButton: true,
    confirmButtonText: 'Reactivar',
    cancelButtonText: 'Cancelar',
    focusCancel: true,
  });
  return r.isConfirmed;
}

/**
 * Elegir el rol nuevo de un usuario. Devuelve el rol elegido o null si canceló.
 * No deja confirmar el mismo rol que ya tiene.
 */
export async function elegirRolUsuario(u) {
  const r = await alerta.fire({
    title: `Cambiar el rol de ${esc(u.usuario)}`,
    html: u.nombre ? esc(u.nombre) : undefined,
    input: 'select',
    inputLabel: 'Rol',
    inputOptions: Object.fromEntries(OPCIONES_ROL.map((o) => [o.valor, o.texto])),
    inputValue: u.rol,
    inputValidator: (v) => (v === u.rol ? 'Elegí un rol distinto al actual' : undefined),
    showCancelButton: true,
    confirmButtonText: 'Cambiar rol',
    cancelButtonText: 'Cancelar',
  });
  return r.isConfirmed ? r.value : null;
}
