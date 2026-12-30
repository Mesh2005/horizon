// Lands list filters (saved in the browser so they survive a reload).
import type { LandRow } from '@/lib/types';
import { isSlow, needsOf } from '@/lib/landcare';
import { sourceKey } from '@/lib/util';

export interface LandFilters {
  q?: string; quick?: string; status?: string; road?: string; type?: string; deed?: string; town?: string; source?: string;
  pmin?: string; pmax?: string; smin?: string; smax?: string; ppmax?: string; dist?: string; from?: string; to?: string; sp?: string[];
}
export interface SortState { key: string; dir: 1 | -1 }

export const QUICK: [string, string][] = [
  ['', 'All lands'], ['open', 'For sale'], ['missing', 'Details missing'], ['nophotos', 'No photos'], ['novisit', 'Not visited yet'],
  ['slow', 'Nothing done for 30 days'], ['price', 'Price to check'], ['public', 'On website'], ['private', 'Not on website'],
];

export const FILTER_LABELS: Record<string, string> = {
  status: 'Status', road: 'Road', type: 'Type', deed: 'Deed', town: 'Area', source: 'Source', pmin: 'From Rs. million', pmax: 'Up to Rs. million',
  smin: 'From perches', smax: 'Up to perches', ppmax: 'Max per perch', dist: 'Max km', from: 'From', to: 'To',
};

const KEY_F = 'hz.filters', KEY_S = 'hz.sort';
export const loadFilters = (): LandFilters => { try { return JSON.parse(localStorage.getItem(KEY_F) || '{}'); } catch { return {}; } };
export const loadSort = (): SortState => { try { return JSON.parse(localStorage.getItem(KEY_S) || '') || { key: 'id', dir: -1 }; } catch { return { key: 'id', dir: -1 }; } };
export const saveFilters = (f: LandFilters, s?: SortState) => { localStorage.setItem(KEY_F, JSON.stringify(f)); if (s) localStorage.setItem(KEY_S, JSON.stringify(s)); };

export function filterLands(lands: LandRow[], f: LandFilters): LandRow[] {
  const words = (f.q || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  const lo = (x: unknown) => String(x ?? '').toLowerCase();
  const sp = f.sp || [];
  return lands.filter((l) => {
    if (words.length) {
      const hay = lo([l.land_code, l.owner_name, l.owner_phone, l.town, l.city, l.location, l.road_facing, l.notes, l.lead_source, l.selling_points, l.property_type, l.deed_type].join(' '));
      if (!words.every((w) => hay.includes(w))) return false;
    }
    const q = f.quick;
    if (q) {
      if (q.startsWith('status:') && l.status !== q.slice(7)) return false;
      if (q === 'open' && ['Sold', 'Dropped'].includes(l.status)) return false;
      if (q === 'missing' && (['Sold', 'Dropped'].includes(l.status) || !needsOf(l).length)) return false;
      if (q === 'slow' && !isSlow(l)) return false;
      if (q === 'price' && l.price_check !== 'Check price') return false;
      if (q === 'novisit' && l.visit_count) return false;
      if (q === 'nophotos' && l.photo_count) return false;
      if (q === 'public' && !l.is_public) return false;
      if (q === 'private' && l.is_public) return false;
    }
    if (f.status && l.status !== f.status) return false;
    if (f.road && l.road_facing !== f.road) return false;
    if (f.type && l.property_type !== f.type) return false;
    if (f.deed && l.deed_type !== f.deed) return false;
    if (f.town && !lo(`${l.town} ${l.city} ${l.location}`).includes(lo(f.town))) return false;
    if (f.source && !sourceKey(l.lead_source).includes(sourceKey(f.source))) return false;
    const p = l.total_price, tp = l.total_perches;
    if (f.pmin && (p == null || p < +f.pmin * 1e6)) return false;
    if (f.pmax && (p == null || p > +f.pmax * 1e6)) return false;
    if (f.smin && (tp == null || tp < +f.smin)) return false;
    if (f.smax && (tp == null || tp > +f.smax)) return false;
    if (f.ppmax && (l.price_per_perch == null || l.price_per_perch > +f.ppmax)) return false;
    if (f.dist && (l.distance_km == null || l.distance_km > +f.dist)) return false;
    if (f.from && (!l.date_added || l.date_added < f.from)) return false;
    if (f.to && (!l.date_added || l.date_added > f.to)) return false;
    if (sp.length) { const have = lo(l.selling_points); if (!sp.every((s) => have.includes(lo(s)))) return false; }
    return true;
  });
}

export function sortLands(list: LandRow[], s: SortState, statuses: string[]): LandRow[] {
  const keys: Record<string, (l: LandRow) => number | string> = {
    id: (l) => l.id, town: (l) => (l.town || '').toLowerCase(), road_facing: (l) => l.road_facing || '', total_perches: (l) => l.total_perches ?? -1,
    total_price: (l) => l.total_price ?? -1, price_per_perch: (l) => l.price_per_perch ?? -1, status: (l) => statuses.indexOf(l.status),
    owner: (l) => (l.owner_name || '').toLowerCase(), visits: (l) => l.visit_count + l.photo_count / 1000,
  };
  const fn = keys[s.key] || keys.id;
  return [...list].sort((a, b) => { const x = fn(a), y = fn(b); return (x > y ? 1 : x < y ? -1 : 0) * s.dir; });
}

export function exportCSV(list: LandRow[], day: string, owners: boolean) {
  const cols = ([['Land ID', 'land_code'], ['Road facing', 'road_facing'], ['Perches', 'perches'], ['Acres', 'acres'], ['Total perches', 'total_perches'],
    ['Per perch price (LKR)', 'price_per_perch'], ['Per Acres Price (LKR)', 'price_per_acre'], ['Total price (LKR)', 'total_price'], ['Negotiable', 'negotiable'], ['Property type', 'property_type'],
    ['Deed type', 'deed_type'], ['Km from Kurunegala', 'distance_km'], ['Town / area', 'town'], ['City', 'city'], ['Owner name', 'owner_name'], ['Owner phone', 'owner_phone'],
    ['Exact location / area', 'location'], ['Google Maps link', 'maps_link'], ['Selling points', 'selling_points'], ['Status', 'status'], ['Date added', 'date_added'],
    ['Lead source', 'lead_source'], ['Price check', 'price_check'], ['Notes', 'notes'], ['Visits', 'visit_count'], ['Photos', 'photo_count'], ['On website', 'is_public']] as [string, keyof LandRow][]).filter(([, k]) => owners || !k.startsWith('owner_'));
  const q = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  // Zero-width space keeps Excel from turning phone numbers into numbers.
  const csv = [cols.map((c) => c[0]).join(','), ...list.map((l) => cols.map(([, k]) => q(k === 'owner_phone' && l[k] ? '\u200B' + l[k] : l[k])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv' }));
  a.download = `horizon-lands-${day}.csv`; a.click();
}
