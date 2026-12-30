import { after } from 'next/server';
import { one } from '@/lib/db';
import { knownDevice, startSession, verifyPassword } from '@/lib/auth';
import { body, clientIp, fail, isSecure, ok, rateLimiter, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { startTry } from '@/lib/lock';
import { alertPeople } from '@/lib/push';
import { clean } from '@/lib/util';
import type { Role } from '@/lib/types';

const limit = rateLimiter(40, 15 * 60 * 1000);

export const POST = route(async (req) => {
  const b = await body(req);
  const username = clean(b.username, 40) || '';
  if (!limit(clientIp(req) + '|' + username.toLowerCase())) return fail('Too many attempts. Wait 15 minutes and try again.', 429);
  const u = await one<{ id: number; name: string; username: string; role: Role; active: number; password_hash: string }>(
    'SELECT * FROM users WHERE lower(username) = lower(?)', username);
  const attempt = await startTry(username, u ? await knownDevice(u.id) : null);
  if (!attempt) return fail('Too many wrong passwords. This username is locked for 15 minutes. The super admin can unlock it on the Team page.', 429);
  if (!u || !verifyPassword(String(b.password || ''), u.password_hash)) {
    const locks = await attempt.locksNow();
    if (locks && u) {
      await logActivity(null, null, 'Locked a login', `${u.name}: 5 wrong passwords`);
      after(() => alertPeople({ supers: true }, { title: 'Horizon: a login is locked', body: `5 wrong passwords for ${u.name}. It opens again in 15 minutes.`, url: '/admin/team', tag: 'lock' }));
    }
    return fail(locks ? 'Wrong username or password. This username is now locked for 15 minutes.' : 'Wrong username or password.', locks ? 429 : 401);
  }
  await attempt.good();
  if (!u.active) return fail('This account is turned off. Ask your admin.', 403);
  await startSession(u.id, isSecure(req), req);
  return ok({ ok: true, user: { id: u.id, name: u.name, username: u.username, role: u.role } });
});
