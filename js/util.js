// Utilitaires : dates (toujours en AAAA-MM-JJ, calculs en UTC pour éviter les
// pièges des changements d'heure), formatage français, helpers numériques.

const DAY_MS = 86400000;

export function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISO(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(iso, n) {
  return toISO(new Date(parseISO(iso).getTime() + n * DAY_MS));
}

export function diffDays(a, b) {
  return Math.round((parseISO(b) - parseISO(a)) / DAY_MS);
}

export function weekday(iso) {
  return parseISO(iso).getUTCDay(); // 0 = dimanche
}

export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isISODate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(parseISO(s)) === s;
}

export function range(a, b) {
  const out = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}

export function datesBetween(a, b) {
  const out = [];
  const n = diffDays(a, b);
  for (let i = 0; i <= n; i++) out.push(addDays(a, i));
  return out;
}

const fmtCache = {};
function fmt(opts) {
  const k = JSON.stringify(opts);
  if (!fmtCache[k]) fmtCache[k] = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...opts });
  return fmtCache[k];
}

export const fmtDate = {
  long: (iso) => cap(fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(parseISO(iso))),
  longY: (iso) => cap(fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(parseISO(iso))),
  medium: (iso) => fmt({ day: 'numeric', month: 'long' }).format(parseISO(iso)),
  short: (iso) => fmt({ day: 'numeric', month: 'short' }).format(parseISO(iso)).replace('.', ''),
  shortW: (iso) => cap(fmt({ weekday: 'short', day: 'numeric', month: 'short' }).format(parseISO(iso)).replace(/\./g, '')),
  dayNum: (iso) => String(parseISO(iso).getUTCDate()),
  weekdayLong: (iso) => cap(fmt({ weekday: 'long' }).format(parseISO(iso))),
  weekdayShort: (iso) => cap(fmt({ weekday: 'short' }).format(parseISO(iso)).replace('.', '')),
  month: (iso) => cap(fmt({ month: 'long', year: 'numeric' }).format(parseISO(iso))),
  numeric: (iso) => fmt({ day: '2-digit', month: '2-digit', year: 'numeric' }).format(parseISO(iso)),
};

export function cap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

// ---- nombres -----------------------------------------------------------
export function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(n) ? n : null;
}

export function round(v, d = 0) {
  if (v === null || v === undefined || !Number.isFinite(v)) return null;
  const p = 10 ** d;
  return Math.round(v * p) / p;
}

export function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}

export function sum(arr) {
  return arr.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
}

export function mean(arr) {
  const v = arr.filter((x) => Number.isFinite(x));
  return v.length ? sum(v) / v.length : null;
}

const nfCache = {};
export function fmtNum(v, d = 0, opts = {}) {
  if (v === null || v === undefined || !Number.isFinite(v)) return '–';
  const k = d + JSON.stringify(opts);
  if (!nfCache[k]) nfCache[k] = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: opts.fixed ? d : 0, maximumFractionDigits: d });
  return nfCache[k].format(v);
}

export function fmtSigned(v, d = 1, unit = '') {
  if (v === null || v === undefined || !Number.isFinite(v)) return '–';
  const s = v > 0 ? '+' : v < 0 ? '−' : '±';
  return `${s}${fmtNum(Math.abs(v), d)}${unit ? ' ' + unit : ''}`;
}

// durée en secondes -> "1:05:30" ou "45:10"
export function fmtDuration(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '–';
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

// "45", "45:30", "1:02:03", "45min" -> secondes
export function parseDuration(str) {
  if (str === null || str === undefined) return null;
  const s = String(str).trim().replace(/\s/g, '').replace(/min$/i, '');
  if (!s) return null;
  if (/^\d+([.,]\d+)?$/.test(s)) return Math.round(parseFloat(s.replace(',', '.')) * 60); // minutes
  const parts = s.split(/[:h']/).filter((x) => x !== '');
  if (parts.some((p) => !/^\d+$/.test(p))) return null;
  const n = parts.map(Number);
  if (n.length === 2) return n[0] * 60 + n[1];
  if (n.length === 3) return n[0] * 3600 + n[1] * 60 + n[2];
  return null;
}

// allure en s/km -> "5:32 /km"
export function fmtPace(secPerKm, unit = true) {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return '–';
  let m = Math.floor(secPerKm / 60);
  let s = Math.round(secPerKm % 60);
  if (s === 60) { m += 1; s = 0; }
  return `${m}:${String(s).padStart(2, '0')}${unit ? ' /km' : ''}`;
}

export function uid(prefix = '') {
  const r = (crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(2)) : [Math.random() * 2 ** 32, Math.random() * 2 ** 32]);
  return prefix + Date.now().toString(36) + Array.from(r, (x) => Math.floor(x).toString(36)).join('').slice(0, 8);
}

export function debounce(fn, ms = 300) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export function plural(n, one, many) {
  return `${fmtNum(n)} ${Math.abs(n) >= 2 ? many : one}`;
}
