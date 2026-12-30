import 'server-only';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { one, run } from './db';
import type { Role, SessionUser } from './types';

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

export async function startSession(userId: number, secure: boolean) {
  const token = crypto.randomBytes(32).toString('hex');
  await run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', sha(token), userId, Date.now() + SESSION_MS);
  (await cookies()).set(COOKIE, token, cookieOpts(secure));
}

export async function endSession(secure: boolean) {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await run('DELETE FROM sessions WHERE token_hash = ?', sha(token));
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
  if (known.size > 500) known.clear();
  known.set(hash, { user, until: Math.min(Date.now() + 20_000, row.expires_at) });
  return user;
}
