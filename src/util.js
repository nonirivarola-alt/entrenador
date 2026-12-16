// Utilidades puras (sin DOM salvo esc/html). Usadas por motores y UI.

export const DAY_MS = 86400000;

export function uid(prefix = '') {
  const r = (crypto?.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2)));
  return prefix + r.replace(/-/g, '').slice(0, 16);
}

/** Fecha local YYYY-MM-DD */
export function ymd(d = new Date()) {
  const x = d instanceof Date ? d : new Date(d);
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const dd = String(x.getDate()).padStart(2, '0');
  return `${x.getFullYear()}-${m}-${dd}`;
}

/** Parsea YYYY-MM-DD como fecha local a las 00:00 */
export function parseYmd(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(dateStr, n) {
  const d = parseYmd(dateStr);
  d.setDate(d.getDate() + n);
  return ymd(d);
}

export function diffDays(a, b) {
  return Math.round((parseYmd(b) - parseYmd(a)) / DAY_MS);
}

/** Lunes de la semana de la fecha */
export function weekStart(dateStr) {
  const d = parseYmd(dateStr);
  const wd = (d.getDay() + 6) % 7; // 0 = lunes
  d.setDate(d.getDate() - wd);
  return ymd(d);
}

export const DOW = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const DOW_SHORT = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
export function dowIndex(dateStr) { return (parseYmd(dateStr).getDay() + 6) % 7; }

export function fmtDate(dateStr, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return parseYmd(dateStr).toLocaleDateString('es-AR', opts);
}

export function hoursBetween(isoA, isoB) {
  return (new Date(isoB) - new Date(isoA)) / 3600000;
}

export function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
export function round(x, d = 0) { const p = 10 ** d; return Math.round(x * p) / p; }
export function sum(arr, f = (x) => x) { return arr.reduce((a, x) => a + (f(x) || 0), 0); }
export function mean(arr) { return arr.length ? sum(arr) / arr.length : null; }
export function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
export function groupBy(arr, f) {
  const o = {};
  for (const x of arr) { const k = f(x); (o[k] ||= []).push(x); }
  return o;
}
export function deepClone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }

/** Redondea una carga al incremento disponible */
export function roundLoad(kg, step = 2.5) {
  if (!kg || kg <= 0) return 0;
  return Math.max(step, Math.round(kg / step) * step);
}

export function fmtMin(min) {
  if (min == null) return '—';
  min = Math.round(min);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function fmtSec(s) {
  s = Math.max(0, Math.round(s));
  const m = Math.floor(s / 60), r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

// ---------- HTML seguro ----------
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);
/** Template tag: escapa interpolaciones salvo raw() y arrays (que se unen). */
export function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => {
    out += s;
    if (i < vals.length) out += render(vals[i]);
  });
  return raw(out);
}
function render(v) {
  if (v == null || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(render).join('');
  return esc(v);
}
