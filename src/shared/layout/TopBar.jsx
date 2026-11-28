import { Link } from 'react-router-dom';
import { useTituloVista } from '@/shared/hooks/useTituloVista';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBars, faXmark } from '@fortawesome/free-solid-svg-icons';
import Reloj from '@/shared/components/Reloj';
import SaphirusLogo from '@/shared/components/SaphirusLogo';
import SesionMenu from '@/shared/components/SesionMenu';
import ThemeToggle from '@/shared/components/ThemeToggle';
import InstalarApp from '@/shared/components/InstalarApp';
import Tooltip from '@/shared/components/Tooltip';

export default function TopBar({ menuOpen, onToggleMenu }) {
  const { titulo, sub } = useTituloVista();

  return (
    <header className="textura-fondo flex h-[72px] flex-none items-center gap-2.5 relative z-40 border-b border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 sm:gap-4 sm:px-6">
      {/* Mobile: hamburguesa que abre/cierra el menú (en escritorio se maneja desde el propio menú) */}
      <button
        type="button"
        onClick={onToggleMenu}
        aria-controls="menu-lateral"
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
        className="flex h-10 w-10 flex-none cursor-pointer items-center justify-center rounded-[10px] text-gray-900 transition-colors hover:bg-gray-100 dark:text-white dark:hover:bg-slate-800 lg:hidden"
      >
        <FontAwesomeIcon icon={menuOpen ? faXmark : faBars} className="text-xl" aria-hidden="true" />
      </button>

      {/* Logo Saphirus: en mobile centrado en la barra, desde sm vuelve a su lugar */}
      <Tooltip
        texto="Ir al inicio"
        posicion="abajo"
        className="absolute left-1/2 flex flex-none -translate-x-1/2 items-center sm:static sm:translate-x-0"
      >
        <Link to="/" aria-label="Saphirus · Ir al inicio" className="flex items-center rounded-md focus-visible:outline-offset-4">
          <SaphirusLogo className="h-10 w-auto max-w-[170px] object-contain sm:max-w-none" />
        </Link>
      </Tooltip>

      <span className="hidden h-7 w-px flex-none bg-gray-300 dark:bg-slate-700 sm:block" aria-hidden="true" />

      {/* Título de la vista dentro de un badge (oculto en mobile para dejar el logo centrado) */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="hidden min-w-0 items-center rounded-lg sm:inline-flex border border-gray-300 bg-white text-gray-900 shadow-md dark:border-white dark:shadow-none px-3 py-1.5 sm:px-4">
          <span className="truncate text-[14px] font-extrabold leading-tight sm:text-[15px]">
            {titulo}
          </span>
        </span>
        <span className="hidden truncate text-[13px] font-medium text-gray-600 dark:text-slate-300 2xl:inline">
          {sub}
        </span>
      </div>

      {/* Oculto en mobile: la barra ya va justa con el logo centrado */}
      <Reloj className="hidden sm:flex" />

      <SesionMenu />

      {/* Solo aparece si la app se puede instalar (y todavía no está instalada) */}
      <InstalarApp />

      <ThemeToggle />
    </header>
  );
}
