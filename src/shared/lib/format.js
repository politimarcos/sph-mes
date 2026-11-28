// Utilidades de formato compartidas por las vistas del monitor.

export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export const fmt = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '—');

export const signo = (n, d = 1) => (n > 0 ? '+' : '') + fmt(n, d);

export const num = (v) =>
  v === null || v === undefined || v === '' ? null : Number(v);

// segundos -> mm:ss (menos de 1 hora) o "12 h 36 min" (1 hora o más, en lugar de "756:48")
export const mmss = (s) => {
  if (s === null || s === undefined || !Number.isFinite(Number(s))) return '—';
  const t = Math.round(Number(s));
  if (t >= 3600) {
    const h = Math.floor(t / 3600);
    const min = Math.floor((t % 3600) / 60);
    return `${h} h ${String(min).padStart(2, '0')} min`;
  }
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
};

// '2026-11-06 14:02:11' -> '06/11 14:02'
export const fechaCorta = (ts) => {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})/.exec(ts || '');
  return m ? m[3] + '/' + m[2] + ' ' + m[4] : '—';
};

// '2026-11-25 10:32:00' (formato de la API, hora local de la planta) o ISO -> Date.
// El espacio se cambia por "T" porque no todos los navegadores leen el formato de la base.
export const aFecha = (ts) => (ts ? new Date(String(ts).replace(' ', 'T')) : null);

export const hoyISO =(offsetDias = 0) =>
  new Date(Date.now() + offsetDias * 864e5).toLocaleDateString('sv-SE');

// Código de materia prima con un solo prefijo "MP": 'MP-101', 'MP 101' o '101' -> 'MP 101'
export const codigoMP = (c) => {
  const limpio = String(c ?? '').trim().replace(/^(MP[\s-]*)+/i, '');
  return 'MP ' + (limpio || '-');
};
