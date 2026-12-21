// Pure helpers (safe to use on the server and in the browser).

export const CLOSED_STATUSES = ['Sold', 'Dropped'];

export function clean(v: unknown, max = 300): string | null {
  if (v === undefined || v === null) return null;
  const s = String(v).replace(/\u0000/g, '').trim();
  return s ? s.slice(0, max) : null;
}

export function parseNum(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const m = String(v).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

/** Turns "2.5million", "4.76 Mn", "500,000", "100000/80000", "45 lakhs" into a whole LKR number. */
export function parseLKR(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : null;
  let s = String(v).toLowerCase().replace(/lkr|rs\.?|\/=|,/g, '').trim();
  s = s.split('/')[0].trim();
  if (!s || s === '.') return null;
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(million|mil|mn|m|lakhs?|lacs?|lks?|k)?\b/);
  if (!m) return null;
  let n = parseFloat(m[1]);
  const u = m[2] || '';
  if (u.startsWith('m')) n *= 1e6;
  else if (u.startsWith('la') || u.startsWith('lk')) n *= 1e5;
  else if (u === 'k') n *= 1e3;
  return Math.round(n);
}

export function safeUrl(v: unknown): string | null {
  const s = clean(v, 1000);
  return s && /^https?:\/\//i.test(s) ? s : null;
}

export function splitList(v: string | null | undefined): string[] {
  if (!v) return [];
  return String(v).split(',').map((x) => x.trim()).filter(Boolean);
}

export function totalPerches(perches: number | null | undefined, acres: number | null | undefined): number | null {
  if (perches == null && acres == null) return null;
  return Math.round(((perches || 0) + (acres || 0) * 160) * 100) / 100;
}

/** Same rule as the sheet's grey "Price check" column: flag when size × price disagrees with total by more than 1%. */
export function priceCheck(l: { total_price: number | null; price_per_perch: number | null; price_per_acre: number | null; total_perches: number | null }): 'OK' | 'Check price' | null {
  if (!l.total_price) return null;
  let expected: number | null = null;
  if (l.price_per_perch && l.total_perches) expected = l.price_per_perch * l.total_perches;
  else if (l.price_per_acre && l.total_perches) expected = l.price_per_acre * (l.total_perches / 160);
  if (expected == null) return null;
  return Math.abs(expected - l.total_price) / l.total_price > 0.01 ? 'Check price' : 'OK';
}

export function today(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export const titleCase = (s: string | null | undefined) => String(s ?? '').replace(/\b\w/g, (c) => c.toUpperCase());

// ---------- Display formatting ----------
export function money(n: number | null | undefined, short = true): string {
  if (n == null) return '—';
  if (short && n >= 1e6) return `Rs. ${+(n / 1e6).toFixed(2)} Mn`;
  return 'Rs. ' + Number(n).toLocaleString('en-LK');
}

export function publicMoney(n: number | null | undefined): string {
  if (n == null) return 'Price on request';
  if (n >= 1e6) return `Rs. ${+(n / 1e6).toFixed(2)} Mn`;
  if (n >= 1e5) return `Rs. ${+(n / 1e5).toFixed(1)} Lakh`;
  return 'Rs. ' + n.toLocaleString('en-LK');
}

export function sizeLabel(p: number | null | undefined, long = false): string {
  if (p == null) return long ? '' : '—';
  if (long) return p >= 160 ? `${+(p / 160).toFixed(2)} acres` : `${+p} perches`;
  return p >= 160 ? `${+(p / 160).toFixed(2)} ac (${+p} P)` : `${+p} P`;
}

export function fmtDate(d: string | null | undefined): string {
  if (!d) return '—';
  const dt = new Date(d.length === 10 ? d + 'T00:00:00' : d.replace(' ', 'T') + 'Z');
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function ago(d: string | null | undefined): string {
  if (!d) return '';
  const t = new Date(d.length > 10 ? d.replace(' ', 'T') + 'Z' : d + 'T00:00:00').getTime();
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  if (s < 86400 * 30) return Math.floor(s / 86400) + ' d ago';
  return fmtDate(d);
}

export const statusClass = (s: string | null | undefined) => 'st-' + String(s || '').toLowerCase().replace(/\s+/g, '-');
export const phones = (p: string | null | undefined) => (p ? String(p).split(/[/,]/).map((x) => x.trim()).filter(Boolean) : []);
