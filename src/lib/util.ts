// Pure helpers (safe to use on the server and in the browser).

export const CLOSED_STATUSES = ['Sold', 'Dropped'];
/** Leads that nobody at Horizon has verified yet. */
export const UNCHECKED_STATUSES = ['New lead', 'Called'];
/** Partner firms see a land that is still available once it is verified, or when it is on the website, where everyone sees it. */
export const partnerSees = (l: { status: string; is_public: number }) => !CLOSED_STATUSES.includes(l.status) && (!!l.is_public || !UNCHECKED_STATUSES.includes(l.status));

/** How far a buyer is on the way to buying. Buyers from before this list only have a status. */
export const STAGES = ['New', 'Contacted', 'Visited', 'Negotiating', 'Bought', 'Lost'];
export const stageOf = (b: { stage?: string | null; status: string }) => b.stage || ({ Bought: 'Bought', Closed: 'Lost', Matched: 'Negotiating' } as Record<string, string>)[b.status] || 'New';

/** The day in Sri Lanka, also on a server that runs on another clock. */
export const todayLK = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
export const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
export const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 86400_000).toISOString().slice(0, 10);
/** The same day some months later, or the last day of a shorter month. */
export function addMonths(day: string, n: number) {
  const [y, m, d] = day.split('-').map(Number), last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
/** The same for "Face book", "facebook" and "Face book.": capitals, spaces and signs do not count. */
export const sourceKey = (s: string | null | undefined) => { const k = (s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, ''); return k === 'fb' ? 'facebook' : k; };
/** One spelling for the source that nearly everyone types differently. Any other text stays as it was typed. */
export const sourceName = (s: string | null | undefined) => (sourceKey(s) === 'facebook' ? 'Facebook' : s?.trim() || '');
/** The last nine digits, so 077…, +94 77… and 94 77… count as the same phone. */
export const phoneKey = (p: string) => p.replace(/\D/g, '').slice(-9);
/** Opens WhatsApp with a message ready to send. Null without a usable number. */
export function waLink(phone: string | null | undefined, text = ''): string | null {
  const n = (phones(phone)[0] || '').replace(/\D/g, '').replace(/^00/, '').replace(/^0/, '94');
  const full = n.length === 9 ? '94' + n : n;
  return full.length >= 10 ? `https://wa.me/${full}${text ? '?text=' + encodeURIComponent(text) : ''}` : null;
}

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
  if (short && n >= 1e9) return `Rs. ${+(n / 1e9).toFixed(2)} Bn`;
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
  if (p == null) return long ? '' : 'No size';
  const acres = +(p / 160).toFixed(2), size = p >= 160 ? `${acres} ${acres === 1 ? 'acre' : 'acres'}` : `${+p} ${p === 1 ? 'perch' : 'perches'}`;
  return size;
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
