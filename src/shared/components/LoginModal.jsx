import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEye, faEyeSlash, faRightToBracket, faXmark } from '@fortawesome/free-solid-svg-icons';
import { labelClass, subClass } from '@/shared/components/ui';
import { iniciarSesion } from '@/shared/lib/auth';

const INPUT =
  'min-h-11 w-full rounded-lg border border-gray-300 dark:border-slate-700 bg-gray-200 dark:bg-slate-950 px-3 py-1.5 text-[15px] font-medium text-gray-900 dark:text-white';

/**
 * Login del MES como modal centrado sobre toda la app.
 * Se cierra con la X, con Escape o tocando el fondo. Al ingresar se queda en la vista actual.
 */
export default function LoginModal({ abierto, onCerrar }) {
  return createPortal(
    <AnimatePresence>{abierto && <Contenido onCerrar={onCerrar} />}</AnimatePresence>,
    document.body,
  );
}

// El formulario se monta al abrir: así cada vez arranca vacío
function Contenido({ onCerrar }) {
  const tituloId = useId();
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [verClave, setVerClave] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Escape cierra el modal
  useEffect(() => {
    const esc = (e) => {
      if (e.key === 'Escape') onCerrar();
    };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onCerrar]);

  const entrar = async (e) => {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await iniciarSesion(usuario, clave);
      onCerrar();
      // Se queda en la vista actual: los permisos se aplican solos (useSesion es reactivo)
    } catch (err) {
      // Texto de "error" de la API tal cual (clave incorrecta, bloqueo de 5 minutos, etc.)
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    // Fondo oscuro y desenfocado (igual que los modales de SweetAlert); tocarlo cierra
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <motion.form
        onSubmit={entrar}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className="relative flex w-full max-w-sm flex-col gap-4 rounded-[14px] bg-white px-5 py-6 text-gray-900 shadow-2xl dark:bg-slate-900 dark:text-white sm:px-6"
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      >
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar"
          title="Cerrar"
          className="absolute right-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-xl text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3 pr-8">
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-violet-600 text-white">
            <FontAwesomeIcon icon={faRightToBracket} className="text-xl" aria-hidden="true" />
          </span>
          <div className="flex flex-col">
            <h2 id={tituloId} className="m-0 text-xl font-extrabold">
              Acceso MES
            </h2>
            <span className={subClass}>Ingresá tu usuario y contraseña</span>
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Usuario</span>
          <input
            type="text"
            autoComplete="username"
            required
            autoFocus
            className={INPUT}
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className={labelClass}>Contraseña</span>
          <span className="relative">
            <input
              type={verClave ? 'text' : 'password'}
              autoComplete="current-password"
              required
              className={`${INPUT} pr-11`}
              value={clave}
              onChange={(e) => setClave(e.target.value)}
            />
            {/* Ojo: muestra u oculta la contraseña */}
            <button
              type="button"
              onClick={() => setVerClave((v) => !v)}
              aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              aria-pressed={verClave}
              title={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-gray-600 transition-colors hover:bg-gray-300 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <FontAwesomeIcon icon={verClave ? faEyeSlash : faEye} aria-hidden="true" />
            </button>
          </span>
        </label>

        {error && (
          <p role="alert" className="m-0 text-sm font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={enviando}
          // Mismo degradé que el botón "Aprobación calidad" del navbar (verde teal-600 → violeta violet-600)
          className="min-h-11 cursor-pointer rounded-lg border-0 bg-gradient-to-r from-teal-600 to-violet-600 px-[26px] py-1.5 text-[15px] font-bold text-white shadow-sm transition-colors hover:from-teal-700 hover:to-violet-700 disabled:cursor-wait disabled:opacity-60"
        >
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </button>
      </motion.form>
    </motion.div>
  );
}
