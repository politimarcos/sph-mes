// Configuración general del MES (la de las salas/PLC está en modules/monitoreo/config.js).
// Los valores se toman de config.env (servidor) o de .env.local (ver shared/lib/entorno.js).

import { env } from '@/shared/lib/entorno';

export const CONFIG_APP = {
  NOMBRE: 'MES · SPH',
  // API PHP. Ruta que redirige el servidor web (Nginx) o, en desarrollo, el proxy de Vite.
  API_BASE: env('API_BASE', '/api'),
};
