import { one, run } from '@/lib/db';
import { forgetLogins, hashPassword } from '@/lib/auth';
import { body, fail, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { clean } from '@/lib/util';
import type { Role } from '@/lib/types';

const ROLES: Role[] = ['admin', 'office', 'field'];

export const PUT = route<{ id: string }>(async (req, { id }) => {
  const me = await requireUser('admin');
  const u = await one<{ id: number; name: string; role: Role; phone: string | null; active: number }>('SELECT * FROM users WHERE id = ?', Number(id));
  if (!u) return fail('User not found.', 404);
  const b = await body(req);
  const role = ROLES.includes(b.role as Role) ? (b.role as Role) : u.role;
  const active = 'active' in b ? (b.active ? 1 : 0) : u.active;
  if (u.id === me.id && (role !== 'admin' || !active)) return fail('You cannot remove your own admin access.');
  if (u.role === 'admin' && (role !== 'admin' || !active)) {
    const admins = (await one<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1"))!.n;
    if (admins <= 1) return fail('There must be at least one active admin.');
  }
  const pw = b.password ? String(b.password) : '';
  if (pw && pw.length < 8) return fail('Password must be at least 8 characters.');
  await run('UPDATE users SET name = ?, role = ?, phone = ?, active = ? WHERE id = ?',
    clean(b.name, 80) || u.name, role, 'phone' in b ? clean(b.phone, 40) : u.phone, active, u.id);
  if (pw) { await run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(pw), u.id); await run('DELETE FROM sessions WHERE user_id = ?', u.id); }
  if (!active) await run('DELETE FROM sessions WHERE user_id = ?', u.id);
  forgetLogins();
  await logActivity(me.id, null, 'Updated team member', u.name);
  return ok({ ok: true });
});
