import { RouterProvider } from 'react-router-dom';
import ActualizacionPWA from '@/shared/components/ActualizacionPWA';
import { router } from './router';

export default function App() {
  return (
    <>
      {/* Web app: service worker y aviso "Hay una versión nueva" */}
      <ActualizacionPWA />
      <RouterProvider router={router} />
    </>
  );
}
