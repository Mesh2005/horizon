import { one } from '@/lib/db';
import { startSession, verifyPassword } from '@/lib/auth';
import { body, clientIp, fail, isSecure, ok, rateLimiter, route } from '@/lib/http';
import { clean } from '@/lib/util';
import type { Role } from '@/lib/types';

const limit = rateLimiter(10, 15 * 60 * 1000);

export const POST = route(async (req) => {
  const b = await body(req);
  const username = clean(b.username, 40) || '';
  if (!limit(clientIp(req) + '|' + username.toLowerCase())) return fail('Too many attempts. Wait 15 minutes and try again.', 429);
  const u = await one<{ id: number; name: string; username: string; role: Role; active: number; password_hash: string }>(
    'SELECT * FROM users WHERE lower(username) = lower(?)', username);
  if (!u || !verifyPassword(String(b.password || ''), u.password_hash)) return fail('Wrong username or password.', 401);
  if (!u.active) return fail('This account is turned off. Ask your admin.', 403);
  await startSession(u.id, isSecure(req));
  return ok({ ok: true, user: { id: u.id, name: u.name, username: u.username, role: u.role } });
});
