import { useCallback, useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faRotateLeft, faUserGear, faUserMinus, faUserPlus, faUsers } from '@fortawesome/free-solid-svg-icons';
import DataTable from '@/shared/components/DataTable';
import { Card } from '@/shared/components/base';
import { BOTON } from '@/shared/components/clases';
import { Chip, labelClass, subClass } from '@/shared/components/ui';
import Tooltip from '@/shared/components/Tooltip';
import { ROLES, useSesion } from '@/shared/lib/auth';
import { toast } from '@/shared/lib/alertas';
import NuevoUsuarioModal from '../components/NuevoUsuarioModal';
import { bajaUsuario, cambiarRolUsuario, getUsuarios, reactivarUsuario } from '../lib/usuarios';
import { confirmarBajaUsuario, confirmarReactivarUsuario, elegirRolUsuario } from '../lib/alertasUsuarios';

// Botones de la columna Acciones (mismo formato que "Dar de baja", cada uno con su color)
const BOTON_ACCION =
  'inline-flex min-h-9 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-current px-3 text-[14px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40';
const COLOR_ROL = 'bg-violet-500/10 text-violet-700 hover:bg-violet-500/20 dark:bg-violet-400/10 dark:text-violet-300 dark:hover:bg-violet-400/20';
const COLOR_REACTIVAR = 'bg-teal-500/10 text-teal-700 hover:bg-teal-500/20 dark:bg-teal-400/10 dark:text-teal-300 dark:hover:bg-teal-400/20';
const COLOR_BAJA = 'bg-red-500/10 text-red-700 hover:bg-red-500/20 dark:bg-red-400/10 dark:text-red-300 dark:hover:bg-red-400/20';

// Color del chip de cada rol (los perfiles de planta, en gris)
const CHIP_ROL = { superadmin: 'curso', admin: 'calidad', calidad: 'ok' };

// 'AAAA-MM-DD HH:MM:SS' -> 'DD/MM/AAAA HH:MM'
const fecha = (ts) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/.exec(ts || '');
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}` : '—';
};

/**
 * Administración de usuarios (solo superadministrador; la ruta la protege RequierePermiso):
 * tabla con todos los usuarios, alta con el modal "Nuevo usuario", baja lógica (el usuario queda
 * inactivo, no se borra), reactivación de los dados de baja y cambio de rol.
 */
export default function Usuarios() {
  const { usuario: yo } = useSesion();

  const [filas, setFilas] = useState([]);
  const [aviso, setAviso] = useState({ texto: '', error: false });
  const [cargando, setCargando] = useState(true);
  const [nuevoAbierto, setNuevoAbierto] = useState(false);
  const cerrarNuevo = useCallback(() => setNuevoAbierto(false), []);

  // "Cargando…" arranca en true; al recargar (después de un alta o una baja) lo pone recargar()
  const cargar = useCallback(() => {
    return getUsuarios()
      .then((lista) => {
        // Activos primero; dentro de cada grupo, por usuario
        lista.sort((a, b) => Number(b.activo) - Number(a.activo) || String(a.usuario).localeCompare(String(b.usuario), 'es'));
        setFilas(lista);
        setAviso({ texto: lista.length ? '' : 'Todavía no hay usuarios cargados.', error: false });
      })
      .catch((e) => {
        setFilas([]);
        setAviso({ texto: 'No se pudo cargar la lista de usuarios (' + e.message + ').', error: true });
      })
      .finally(() => setCargando(false));
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const recargar = useCallback(() => {
    setCargando(true);
    cargar();
  }, [cargar]);

  const darDeBaja = async (u) => {
    if (!(await confirmarBajaUsuario(u))) return;
    try {
      await bajaUsuario(u.usuario);
      toast(`Diste de baja a ${u.usuario}`, 'neutro');
      recargar();
    } catch (e) {
      toast(e.message, 'rechazado');
    }
  };

  const reactivar = async (u) => {
    if (!(await confirmarReactivarUsuario(u))) return;
    try {
      await reactivarUsuario(u.usuario);
      toast(`Reactivaste a ${u.usuario}`, 'aprobado');
      recargar();
    } catch (e) {
      toast(e.message, 'rechazado');
    }
  };

  const cambiarRol = async (u) => {
    const nuevo = await elegirRolUsuario(u);
    if (!nuevo) return;
    try {
      await cambiarRolUsuario(u.usuario, nuevo);
      toast(`${u.usuario} ahora es ${ROLES[nuevo] || nuevo}`, 'aprobado');
      recargar();
    } catch (e) {
      toast(e.message, 'rechazado');
    }
  };

  const activos = filas.filter((u) => u.activo).length;

  const columnas = [
    { id: 'usuario', titulo: 'Usuario', valor: (u) => u.usuario, clase: 'font-bold' },
    { id: 'nombre', titulo: 'Nombre', valor: (u) => u.nombre || '', celda: (u) => u.nombre || '—' },
    {
      id: 'rol',
      titulo: 'Rol',
      valor: (u) => ROLES[u.rol] || u.rol,
      celda: (u) => <Chip tipo={CHIP_ROL[u.rol] || 'neutro'}>{ROLES[u.rol] || u.rol}</Chip>,
    },
    {
      id: 'estado',
      titulo: 'Estado',
      valor: (u) => (u.activo ? 'Activo' : 'De baja'),
      celda: (u) => <Chip tipo={u.activo ? 'ok' : 'neutro'} mayus>{u.activo ? 'Activo' : 'De baja'}</Chip>,
    },
    {
      id: 'alta',
      titulo: 'Alta',
      valor: (u) => u.creado_en || '',
      celda: (u) => fecha(u.creado_en),
      texto: (u) => fecha(u.creado_en),
      clase: 'whitespace-nowrap tabular-nums',
    },
    {
      id: 'acceso',
      titulo: 'Último acceso',
      valor: (u) => u.ultimo_acceso || '',
      celda: (u) => fecha(u.ultimo_acceso),
      texto: (u) => fecha(u.ultimo_acceso),
      clase: 'whitespace-nowrap tabular-nums',
    },
    {
      id: 'acciones',
      titulo: 'Acciones',
      oculto: true,
      alinear: 'right',
      // Activo: "Cambiar rol" y "Dar de baja" (deshabilitados para uno mismo). De baja: "Reactivar".
      celda: (u) => {
        const esYo = u.usuario === yo;
        if (!u.activo) {
          return (
            <Tooltip className="contents" texto={`Reactivar a ${u.usuario}`}>
              <button
                type="button"
                onClick={() => reactivar(u)}
                aria-label={`Reactivar a ${u.usuario}`}
                className={`${BOTON_ACCION} ${COLOR_REACTIVAR}`}
              >
                <FontAwesomeIcon icon={faRotateLeft} aria-hidden="true" />
                Reactivar
              </button>
            </Tooltip>
          );
        }
        return (
          <span className="inline-flex flex-wrap justify-end gap-2">
            <Tooltip className="contents" texto={esYo ? 'No podés cambiar tu propio rol' : `Cambiar el rol de ${u.usuario}`}>
              <button
                type="button"
                onClick={() => cambiarRol(u)}
                disabled={esYo}
                aria-label={`Cambiar el rol de ${u.usuario}`}
                className={`${BOTON_ACCION} ${COLOR_ROL}`}
              >
                <FontAwesomeIcon icon={faUserGear} aria-hidden="true" />
                Cambiar rol
              </button>
            </Tooltip>
            <Tooltip className="contents" texto={esYo ? 'No podés darte de baja a vos mismo' : `Dar de baja a ${u.usuario}`}>
              <button
                type="button"
                onClick={() => darDeBaja(u)}
                disabled={esYo}
                aria-label={`Dar de baja a ${u.usuario}`}
                className={`${BOTON_ACCION} ${COLOR_BAJA}`}
              >
                <FontAwesomeIcon icon={faUserMinus} aria-hidden="true" />
                Dar de baja
              </button>
            </Tooltip>
          </span>
        );
      },
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card aria-label="Usuarios" className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className={`${labelClass} flex items-center gap-2`}>
            <FontAwesomeIcon icon={faUsers} aria-hidden="true" />
            Usuarios
            {cargando && <span className={`${subClass} normal-case tracking-normal`}>Cargando…</span>}
          </span>
          <button type="button" onClick={() => setNuevoAbierto(true)} className={BOTON.marca}>
            <FontAwesomeIcon icon={faUserPlus} aria-hidden="true" />
            Nuevo usuario
          </button>
        </div>

        <DataTable
          titulo="Usuarios"
          filas={filas}
          clave={(u) => u.usuario}
          columnas={columnas}
          minWidth={1000}
          exportar="usuarios.xlsx"
          claseFila={(u) => (u.activo ? '' : 'opacity-60')}
        />

        {aviso.texto && (
          <span
            className={`text-sm font-medium ${
              aviso.error ? 'text-red-600 dark:text-red-400' : 'text-gray-600 dark:text-slate-300'
            }`}
          >
            {aviso.texto}
          </span>
        )}

        {filas.length > 0 && (
          <footer className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-gray-200 pt-3 text-[14px] font-medium text-gray-600 dark:border-slate-800 dark:text-slate-300">
            <span>
              <span className="font-bold tabular-nums text-gray-900 dark:text-white">{activos}</span>{' '}
              {activos === 1 ? 'activo' : 'activos'}
            </span>
            <span>
              <span className="font-bold tabular-nums text-gray-900 dark:text-white">{filas.length - activos}</span> de baja
            </span>
          </footer>
        )}
      </Card>

      <NuevoUsuarioModal abierto={nuevoAbierto} onCerrar={cerrarNuevo} onCreado={recargar} />
    </div>
  );
}
