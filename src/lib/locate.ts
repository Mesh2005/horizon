import 'server-only';
// Finds where a land is from the Google Maps link staff pasted, so it can be shown as a pin.
import { all, one, run } from './db';
import { readLatLng } from './maps-link';

const isGoogle = (u: URL) => u.protocol === 'https:' && /^(maps\.app\.goo\.gl|goo\.gl|([a-z0-9-]+\.)*google\.(com|lk))$/.test(u.hostname);

/** Follows a short link step by step, and only ever to Google. Throws when there is no connection. */
export async function fromLink(link: string): Promise<ReturnType<typeof readLatLng>> {
  let url = link;
  for (let hop = 0; hop < 5; hop++) {
    const at = readLatLng(url);
    if (at) return at;
    let u: URL;
    try { u = new URL(url); } catch { return null; }
    if (u.protocol === 'http:') u.protocol = 'https:';
    if (!isGoogle(u)) return null;
    const ask = () => fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(6000) });
    const res = await ask().catch(ask); // the first connection to Google sometimes fails
    await res.body?.cancel();
    if (res.status >= 500 || res.status === 429) throw new Error('Google Maps is busy');
    const next = res.headers.get('location');
    if (!next) return null; // Google's page itself is no help: for a place it does not know it shows the middle of town
    url = new URL(next, u).href;
  }
  return null;
}

/** Reads the new link of one land. A spot found in it replaces the old pin, also one placed by hand; a link without a spot leaves that pin alone. */
export async function locateLand(id: number): Promise<void> {
  const r = await one<{ maps_link: string | null }>('SELECT maps_link FROM lands WHERE id = ?', id);
  if (!r?.maps_link) return;
  try {
    const at = await fromLink(r.maps_link);
    // The link may have been changed while we were reading it
    if (at) await run("UPDATE lands SET lat = ?, lng = ?, pin_from = 'link' WHERE id = ? AND maps_link = ?", at.lat, at.lng, id, r.maps_link);
    else await run("UPDATE lands SET pin_from = 'none' WHERE id = ? AND maps_link = ? AND pin_from IS NULL", id, r.maps_link);
  } catch { /* no connection: the dashboard tries again */ }
}

/** Reads every link that has no pin yet. Google is asked only once for a link; one marked 'none' is only looked at here. */
export async function locatePending(): Promise<number> {
  const rows = await all<{ id: number; maps_link: string; pin_from: string | null }>(
    "SELECT id, maps_link, pin_from FROM lands WHERE maps_link IS NOT NULL AND lat IS NULL AND (pin_from IS NULL OR pin_from = 'none') ORDER BY pin_from IS NOT NULL, id DESC LIMIT 25");
  const found = await Promise.all(rows.map(async (r) => {
    try {
      const at = r.pin_from ? readLatLng(r.maps_link) : await fromLink(r.maps_link);
      if (!at && r.pin_from) return 0;
      await run("UPDATE lands SET lat = ?, lng = ?, pin_from = ? WHERE id = ? AND maps_link = ? AND (pin_from IS NULL OR pin_from = 'none')", at?.lat ?? null, at?.lng ?? null, at ? 'link' : 'none', r.id, r.maps_link);
      return at ? 1 : 0;
    } catch { return 0; }
  }));
  return found.reduce((a: number, b) => a + b, 0);
}
