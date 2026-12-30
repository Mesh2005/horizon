import 'server-only';
// A private list of lands for one buyer. It is kept in the settings table under a long random address that cannot be guessed,
// and stops working after 30 days or when staff remove it.
import crypto from 'node:crypto';
import { all, one, run } from './db';
import { safeForOutside } from './publicLand';
import { CLOSED_STATUSES } from './util';
import type { Land, PublicLand, Share } from './types';

const KEY = 'share:', DAYS = 30;
type Kept = Omit<Share, 'token'>;
const read = (v: string | null | undefined): Kept | null => { try { const s = JSON.parse(v || '') as Kept; return Array.isArray(s.lands) && s.until > Date.now() ? s : null; } catch { return null; } };
const isToken = (t: string) => /^[\w-]{22}$/.test(t);

export async function getShare(token: string): Promise<Kept | null> {
  return isToken(token) ? read((await one<{ value: string }>('SELECT value FROM settings WHERE key = ?', KEY + token))?.value) : null;
}
/** The newest first. Lists that ended are removed on the way. */
export async function allShares(): Promise<Share[]> {
  const out: Share[] = [];
  for (const r of await all<{ key: string; value: string }>('SELECT key, value FROM settings WHERE key LIKE ?', KEY + '%')) {
    const s = read(r.value);
    if (s) out.push({ token: r.key.slice(KEY.length), ...s }); else await run('DELETE FROM settings WHERE key = ?', r.key);
  }
  return out.sort((a, b) => b.at - a.at);
}
export async function addShare(s: Omit<Kept, 'at' | 'until'>): Promise<string> {
  const token = crypto.randomBytes(16).toString('base64url'), at = Date.now();
  await run('INSERT INTO settings (key, value) VALUES (?, ?)', KEY + token, JSON.stringify({ ...s, at, until: at + DAYS * 86400_000 }));
  return token;
}
export const removeShare = async (token: string) => { if (isToken(token)) await run('DELETE FROM settings WHERE key = ?', KEY + token); };

/** What the buyer sees: the safe public shape, in the order staff chose, without lands that were sold in the meantime. */
export async function sharedLands(ids: number[], token: string): Promise<PublicLand[]> {
  if (!ids.length) return [];
  const rows = await all<Land>(`SELECT * FROM lands WHERE id IN (${ids.map(() => '?').join(',')}) AND status NOT IN (${CLOSED_STATUSES.map(() => '?').join(',')})`, ...ids, ...CLOSED_STATUSES);
  const safe = await safeForOutside(ids.map((id) => rows.find((l) => l.id === id)).filter((l): l is Land => !!l));
  return safe.map((l) => ({ ...l, photos: l.photos.map((p) => `${p}?list=${token}`) }));
}
