import { useCallback, useEffect, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useNavigate } from 'react-router-dom';
import LoginModal from '@/shared/components/LoginModal';
import {
  faRightToBracket,
  faEllipsisVertical,
  faRightFromBracket,
  faUser,
  faUserGear,
  faUserShield,
  faUsers,
} from '@fortawesome/free-solid-svg-icons';
import { ROLES, cerrarSesion, esSuperadmin, useSesion } from '@/shared/lib/auth';

// Botón de los 3 puntos: solo ícono, sin fondo ni borde (fondo suave al pasar el mouse o con el menú abierto)
const BOTON =
  'flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white';
const ITEM =
  'flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-gray-100 dark:hover:bg-slate-700';

// Navbar: "Iniciar sesión" sin sesión (abre el login en un modal); con sesión, el usuario
// y un menú (3 puntos) con "Ingresar con otras credenciales" (abre el modal) y "Cerrar sesión".
export default function SesionMenu() {
  const [abierto, setAbierto] = useState(false);
  // Modal de login ("Aprobación calidad" / "Ingresar con otras credenciales")
  const [loginAbierto, setLoginAbierto] = useState(false);
  const cerrarLogin = useCallback(() => setLoginAbierto(false), []);
  const ref = useRef(null);
  const navigate = useNavigate();

  // Reactivo: se actualiza solo al iniciar o cerrar sesión
  const { usuario, nombre, rol } = useSesion();

  // Cierra el menú al hacer clic afuera o con Escape
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setAbierto(false);
    };
    const esc = (e) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', esc);
    };
  }, [abierto]);

  const modal = <LoginModal abierto={loginAbierto} onCerrar={cerrarLogin} />;

  if (!usuario) {
    return (
      <>
        <button
          type="button"
          onClick={() => setLoginAbierto(true)}
          aria-haspopup="dialog"
          aria-label="Iniciar sesión"
          title="Iniciar sesión"
          // Degradé del verde (teal-600, Historial / borde del lote) al violeta (violet-600, fechas de fin)
          className="ml-auto flex h-10 flex-none cursor-pointer items-center gap-2 rounded-[10px] bg-gradient-to-r from-teal-600 to-violet-600 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:from-teal-700 hover:to-violet-700"
        >
          <FontAwesomeIcon icon={faRightToBracket} aria-hidden="true" />
          <span className="hidden sm:inline">Iniciar sesión</span>
        </button>
        {modal}
      </>
    );
  }

  // Espera el logout antes de abrir el login, así no cierra la sesión nueva
  const otrasCredenciales = async () => {
    setAbierto(false);
    await cerrarSesion();
    setLoginAbierto(true);
  };

  const irAUsuarios = () => {
    setAbierto(false);
    navigate('/administracion/usuarios');
  };

  const salir = () => {
    setAbierto(false);
    cerrarSesion();
  };

  return (
    <div ref={ref} className="relative ml-auto flex flex-none items-center gap-1.5">
      {/* Solo indicador de la sesión (no es un botón) */}
      <span
        title={`Sesión iniciada como ${usuario}${nombre ? ` · ${nombre}` : ''} (${ROLES[rol] || rol})`}
        className="flex h-10 flex-none select-none items-center gap-2 rounded-[10px] border border-transparent px-2 text-sm font-semibold text-gray-900 dark:text-white"
      >
        <FontAwesomeIcon
          icon={rol === 'admin' || esSuperadmin(rol) ? faUserShield : faUser}
          className="text-sky-600 dark:text-sky-400"
          aria-hidden="true"
        />
        <span className="sr-only">Sesión iniciada como </span>
        <span className="hidden max-w-[140px] truncate sm:inline">{usuario}</span>
      </span>

      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label="Opciones de sesión"
        title="Opciones de sesión"
        className={`${BOTON} ${abierto ? 'bg-gray-100 text-gray-900 dark:bg-slate-800 dark:text-white' : ''}`}
      >
        <FontAwesomeIcon icon={faEllipsisVertical} aria-hidden="true" />
      </button>

      {abierto && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-max min-w-[16rem] overflow-hidden whitespace-nowrap rounded-[10px] border border-gray-300 bg-white text-gray-900 shadow-lg dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          {/* Solo el superadministrador: administración de usuarios */}
          {esSuperadmin(rol) && (
            <button type="button" role="menuitem" onClick={irAUsuarios} className={`${ITEM} border-b border-gray-200 dark:border-slate-700`}>
              <FontAwesomeIcon icon={faUserGear} className="w-4 text-gray-600 dark:text-slate-300" aria-hidden="true" />
              Usuarios
            </button>
          )}
          <button type="button" role="menuitem" onClick={otrasCredenciales} className={ITEM}>
            <FontAwesomeIcon icon={faUsers} className="w-4 text-gray-600 dark:text-slate-300" aria-hidden="true" />
            Ingresar con otras credenciales
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={salir}
            className={`${ITEM} border-t border-gray-200 text-red-700 dark:border-slate-700 dark:text-red-300`}
          >
            <FontAwesomeIcon icon={faRightFromBracket} className="w-4" aria-hidden="true" />
            Cerrar sesión
          </button>
        </div>
      )}
      {modal}
    </div>
  );
}
