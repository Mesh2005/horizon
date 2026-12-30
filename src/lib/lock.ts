import 'server-only';
// Five wrong passwords lock a username for 15 minutes. Every try is written down before the password is checked, so many tries
// at the same moment cannot slip through. A device where this person logged in before has tries of its own: a stranger who
// types wrong passwords on purpose cannot lock the real person out there.
import crypto from 'node:crypto';
import { all, one, run } from './db';

const MAX = 5, MINUTES = 15;
const base = (username: string) => `try:${crypto.createHash('sha256').update(username.toLowerCase()).digest('hex').slice(0, 24)}:`;
const since = () => String(Date.now() - MINUTES * 60_000);

/** Null when locked. Otherwise the try, which can say whether it locked the account. */
export async function startTry(username: string, device: string | null) {
  const group = `${base(username)}${device ? device.slice(0, 16) : 'any'}:`, key = group + crypto.randomBytes(8).toString('hex');
  await run('INSERT INTO settings (key, value) VALUES (?, ?)', key, String(Date.now()));
  const count = async () => (await one<{ n: number }>('SELECT COUNT(*) AS n FROM settings WHERE key LIKE ? AND value > ?', group + '%', since()))!.n;
  if (await count() > MAX) { await run('DELETE FROM settings WHERE key = ?', key); return null; }
  return { /** Call after a wrong password. */ locksNow: async () => await count() >= MAX, good: () => run('DELETE FROM settings WHERE key LIKE ?', group + '%') };
}
export const unlock = (username: string) => run('DELETE FROM settings WHERE key LIKE ?', base(username) + '%');
/** Which of these usernames are locked now. */
export async function lockedNames(usernames: string[]): Promise<string[]> {
  const count = new Map<string, number>();
  for (const r of await all<{ key: string }>("SELECT key FROM settings WHERE key LIKE 'try:%' AND value > ?", since())) { const g = r.key.slice(0, r.key.lastIndexOf(':')); count.set(g, (count.get(g) ?? 0) + 1); }
  return usernames.filter((u) => [...count].some(([g, n]) => n >= MAX && g.startsWith(base(u))));
}
export const forgetOldTries = () => run("DELETE FROM settings WHERE key LIKE 'try:%' AND value <= ?", since());
