import 'server-only';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { one, run } from './db';
import type { Role, SessionUser } from './types';

export const COOKIE = 'hz_sid';
const SESSION_DAYS = 30;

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

function cookieOpts(secure: boolean, maxAge: number) {
  return { httpOnly: true, sameSite: 'lax' as const, path: '/', secure, maxAge };
}

export async function startSession(userId: number, secure: boolean) {
  const token = crypto.randomBytes(32).toString('hex');
  run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', sha(token), userId, Date.now() + SESSION_DAYS * 86400000);
  (await cookies()).set(COOKIE, token, cookieOpts(secure, SESSION_DAYS * 86400));
}

export async function endSession(secure: boolean) {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) run('DELETE FROM sessions WHERE token_hash = ?', sha(token));
  jar.set(COOKIE, '', cookieOpts(secure, 0));
}

/** The logged-in staff member, or null. Works in route handlers and server components. */
export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = one<SessionUser & { active: number; expires_at: number }>(
    `SELECT u.id, u.name, u.username, u.role, u.active, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`, sha(token));
  if (!row || !row.active || row.expires_at <= Date.now()) return null;
  return { id: row.id, name: row.name, username: row.username, role: row.role as Role };
}
