import { useEffect, useState } from 'react';

/** Reloj que avanza cada segundo, para el temporizador de cuarentena. */
export function useAhora(ms = 1000) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return ahora;
}
