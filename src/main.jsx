import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Inter incluida en el proyecto (funciona sin internet y trae las variantes de .codigo)
import 'inter-ui/inter-variable-latin.css';
import './index.css';
import { cargarEntorno } from '@/shared/lib/entorno';
import { ThemeProvider } from '@/shared/context/ThemeContext';
// Web app instalable: escucha desde el arranque el aviso del navegador de que se puede instalar
import '@/shared/lib/instalarPWA';

// Primero config.env (broker, API) y recién después la app,
// porque la configuración (modules/monitoreo/config.js, app/config.js) lee esos valores al importarse.
cargarEntorno()
  .then(() => import('@/app/App'))
  .then(({ default: App }) => {
    createRoot(document.getElementById('root')).render(
      <StrictMode>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </StrictMode>,
    );
  });
