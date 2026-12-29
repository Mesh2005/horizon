import { one, run } from '@/lib/db';
import { forgetLogins, hashPassword } from '@/lib/auth';
import { body, fail, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { clean } from '@/lib/util';
import { ROLES, savingRole } from '@/lib/roles';
import type { Role } from '@/lib/types';

export const PUT = route<{ id: string }>(async (req, { id }) => {
  const me = await requireUser('admin');
  const u = await one<{ id: number; name: string; role: Role; phone: string | null; active: number; is_super: number }>('SELECT * FROM users WHERE id = ?', Number(id));
  if (!u) return fail('User not found.', 404);
  const b = await body(req);
  // Otherwise an ordinary admin could set the super admin's password and log in as that person
  if (!me.super && (u.is_super || b.role === 'super')) return fail('Only a super admin can change a super admin.', 403);
  const sup = b.role === 'super' || (!ROLES.includes(b.role as Role) && !!u.is_super);
  const role: Role = sup ? 'admin' : ROLES.includes(b.role as Role) ? (b.role as Role) : u.role;
  if (!me.super && role !== u.role) return fail('Only the super admin can change roles.', 403);
  const active = 'active' in b ? (b.active ? 1 : 0) : u.active;
  if (u.id === me.id && (role !== 'admin' || !active || me.super !== sup)) return fail('You cannot remove your own admin access.');
  if (u.role === 'admin' && (role !== 'admin' || !active)) {
    const admins = (await one<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1"))!.n;
    if (admins <= 1) return fail('There must be at least one active admin.');
  }
  const pw = b.password ? String(b.password) : '';
  if (pw && pw.length < 8) return fail('Password must be at least 8 characters.');
  await savingRole(role, () => run('UPDATE users SET name = ?, role = ?, phone = ?, active = ?, is_super = ? WHERE id = ?',
    clean(b.name, 80) || u.name, role, 'phone' in b ? clean(b.phone, 40) : u.phone, active, sup ? 1 : 0, u.id));
  if (pw) { await run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(pw), u.id); await run('DELETE FROM sessions WHERE user_id = ?', u.id); }
  if (!active) await run('DELETE FROM sessions WHERE user_id = ?', u.id);
  forgetLogins();
  await logActivity(me.id, null, 'Updated team member', u.name);
  return ok({ ok: true });
});
