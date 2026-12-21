import 'server-only';
// Finds where a land is from the Google Maps link staff pasted, so it can be shown as a pin.
import { all, run } from './db';

export interface LatLng { lat: number; lng: number }

/** Sri Lanka only: anything else is a wrong link or swapped numbers. */
export const inSriLanka = (lat: number, lng: number) => lat > 5.7 && lat < 10 && lng > 79.3 && lng < 82.1;

const NUM = '(-?\\d{1,3}\\.\\d+)';
// Most exact first: the marked place, then a searched point, then the middle of the map view.
const PATTERNS = [`!3d${NUM}!4d${NUM}`, `[?&](?:q|query|ll|destination|center)=(?:loc:)?${NUM},[\\s+]*${NUM}`, `/(?:search|place|dir)/${NUM},[\\s+]*${NUM}`, `@${NUM},${NUM}`].map((p) => new RegExp(p));

export function readLatLng(link: string): LatLng | null {
  let s = link;
  try { s = decodeURIComponent(link); } catch { /* keep as it is */ }
  for (const p of PATTERNS) {
    const m = s.match(p);
    if (m && inSriLanka(+m[1], +m[2])) return { lat: +m[1], lng: +m[2] };
  }
  return null;
}

const isGoogle = (u: URL) => u.protocol === 'https:' && /^(maps\.app\.goo\.gl|goo\.gl|([a-z0-9-]+\.)*google\.(com|lk))$/.test(u.hostname);

/** Follows a short link step by step, and only ever to Google. Throws when there is no connection. */
async function fromLink(link: string): Promise<LatLng | null> {
  let url = link;
  for (let hop = 0; hop < 5; hop++) {
    const at = readLatLng(url);
    if (at) return at;
    let u: URL;
    try { u = new URL(url); } catch { return null; }
    if (u.protocol === 'http:') u.protocol = 'https:';
    if (!isGoogle(u)) return null;
    const res = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(6000) });
    await res.body?.cancel();
    if (res.status >= 500 || res.status === 429) throw new Error('Google Maps is busy');
    const next = res.headers.get('location');
    if (!next) return null;
    url = new URL(next, u).href;
  }
  return null;
}

/** Reads every link that has not been read yet. A link that holds no position is marked, so it is tried only once. */
export async function locatePending(landId?: number): Promise<number> {
  const rows = await all<{ id: number; maps_link: string }>(
    `SELECT id, maps_link FROM lands WHERE maps_link IS NOT NULL AND pin_from IS NULL ${landId ? 'AND id = ?' : ''} LIMIT 25`, ...(landId ? [landId] : []));
  const found = await Promise.all(rows.map(async (r) => {
    try {
      const at = await fromLink(r.maps_link);
      // The link may have been changed while we were reading it
      await run('UPDATE lands SET lat = ?, lng = ?, pin_from = ? WHERE id = ? AND maps_link = ? AND pin_from IS NULL', at?.lat ?? null, at?.lng ?? null, at ? 'link' : 'none', r.id, r.maps_link);
      return at ? 1 : 0;
    } catch { return 0; }
  }));
  return found.reduce((a: number, b) => a + b, 0);
}
