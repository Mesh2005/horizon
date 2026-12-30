import 'server-only';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { all, one, run } from './db';
import { deviceName } from './device';
import { allKept, drop, keep, kept } from './keep';
import type { LoginRow, Role, SessionUser } from './types';

export const COOKIE = 'hz_sid';
/** A login ends after 12 hours at the latest. The browser drops the cookie when it is closed. */
const SESSION_MS = 12 * 3600_000;

export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(String(pw), salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export function verifyPassword(pw: string, stored: string): boolean {
  try {
    const [alg, s, h] = String(stored).split('$');
    if (alg !== 'scrypt') return false;
    const key = crypto.scryptSync(String(pw), Buffer.from(s, 'hex'), 64);
    const hb = Buffer.from(h, 'hex');
    return hb.length === key.length && crypto.timingSafeEqual(hb, key);
  } catch { return false; }
}

const sha = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

function cookieOpts(secure: boolean, maxAge?: number) {
  return { httpOnly: true, sameSite: 'lax' as const, path: '/', secure, maxAge };
}

/** A long random mark on a device where someone logged in before. It opens nothing by itself. */
const DEVICE = 'hz_dev';
const loginKey = (hash: string) => `login:${hash.slice(0, 32)}`;
interface Login { device: string; at: number; seen: number; dev: string }
const deviceMark = async () => { const v = (await cookies()).get(DEVICE)?.value; return v && /^[0-9a-f]{32}$/.test(v) ? sha(v).slice(0, 32) : null; };
/** This device, when this person logged in on it before. */
export async function knownDevice(userId: number): Promise<string | null> {
  const mark = await deviceMark();
  return mark && (await kept<string[]>(`known:${userId}`))?.includes(mark) ? mark : null;
}

export async function startSession(userId: number, secure: boolean, req: Request) {
  const jar = await cookies(), before = jar.get(COOKIE)?.value;
  if (before) { await run('DELETE FROM sessions WHERE token_hash = ?', sha(before)); await drop(loginKey(sha(before))); }
  const token = crypto.randomBytes(32).toString('hex'), hash = sha(token);
  let mark = await deviceMark();
  if (!mark) { const v = crypto.randomBytes(16).toString('hex'); jar.set(DEVICE, v, cookieOpts(secure, 400 * 86400)); mark = sha(v).slice(0, 32); }
  await run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', hash, userId, Date.now() + SESSION_MS);
  await keep(loginKey(hash), { device: deviceName(req.headers.get('user-agent')), at: Date.now(), seen: Date.now(), dev: mark } satisfies Login);
  const known = (await kept<string[]>(`known:${userId}`)) ?? [];
  if (known[0] !== mark) await keep(`known:${userId}`, [mark, ...known.filter((k) => k !== mark)].slice(0, 12));
  jar.set(COOKIE, token, cookieOpts(secure));
}

/** Everyone who is logged in now, the last used first. */
export async function logins(): Promise<LoginRow[]> {
  const token = (await cookies()).get(COOKIE)?.value, mine = token ? sha(token).slice(0, 32) : '';
  const [rows, info] = await Promise.all([all<{ token_hash: string; user_id: number; name: string }>('SELECT s.token_hash, s.user_id, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE u.active = 1 AND s.expires_at > ?', Date.now()), allKept<Login>('login:')]);
  const by = new Map(info);
  return rows.map((r) => { const id = r.token_hash.slice(0, 32), l = by.get(id); return { id, user_id: r.user_id, name: r.name, device: l?.device ?? 'Unknown device', at: l?.at ?? null, seen: l?.seen ?? null, here: id === mine }; })
    .sort((a, b) => (b.seen ?? 0) - (a.seen ?? 0));
}
/** Logs a device out. Its phone alerts stop too, and it is a stranger again. */
export async function endLogin(id: string): Promise<string | null> {
  if (!/^[0-9a-f]{32}$/.test(id)) return null;
  const s = await one<{ token_hash: string; user_id: number; name: string }>('SELECT s.token_hash, s.user_id, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash LIKE ?', id + '%');
  if (!s) return null;
  const l = await kept<Login>(loginKey(s.token_hash));
  await run('DELETE FROM sessions WHERE token_hash = ?', s.token_hash);
  await drop(loginKey(s.token_hash));
  if (l) {
    const known = (await kept<string[]>(`known:${s.user_id}`)) ?? [];
    await keep(`known:${s.user_id}`, known.filter((k) => k !== l.dev));
    for (const [k, p] of await allKept<{ user: number; dev: string }>('push:')) if (p.user === s.user_id && p.dev === l.dev) await drop(`push:${k}`);
  }
  forgetLogins();
  return s.name;
}
/** Removes what is left of logins that ended. */
export async function forgetOldLogins() {
  await run('DELETE FROM sessions WHERE expires_at <= ?', Date.now());
  const open = new Set((await all<{ token_hash: string }>('SELECT token_hash FROM sessions')).map((r) => r.token_hash.slice(0, 32)));
  for (const [id] of await allKept<Login>('login:')) if (!open.has(id)) await drop(`login:${id}`);
}
/** The mark of this device, for its phone alerts. */
export const thisDevice = deviceMark;

export async function endSession(secure: boolean) {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) { await run('DELETE FROM sessions WHERE token_hash = ?', sha(token)); await drop(loginKey(sha(token))); }
  forgetLogins();
  jar.set(COOKIE, '', cookieOpts(secure, 0));
}

// Kept on globalThis so every part of the server shares the same list
const shared = globalThis as unknown as { __horizonLogins?: Map<string, { user: SessionUser; until: number }> };
const known = (shared.__horizonLogins ??= new Map());
/** Call after changing, blocking or logging out an account. */
export const forgetLogins = () => known.clear();

/** The logged-in staff member, or null. Works in route handlers and server components. */
export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const hash = sha(token), hit = known.get(hash);
  if (hit && hit.until > Date.now()) return hit.user;
  const row = await one<Omit<SessionUser, 'super'> & { active: number; is_super?: number; expires_at: number }>(
    `SELECT u.*, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`, hash);
  if (!row || !row.active || row.expires_at <= Date.now()) return null;
  const user: SessionUser = { id: row.id, name: row.name, username: row.username, role: row.role as Role, super: row.role === 'admin' && row.is_super === 1 };
  const l = await kept<Login>(loginKey(hash));
  if (l && Date.now() - l.seen > 5 * 60_000) await keep(loginKey(hash), { ...l, seen: Date.now() });
  if (known.size > 500) known.clear();
  known.set(hash, { user, until: Math.min(Date.now() + 20_000, row.expires_at) });
  return user;
}
