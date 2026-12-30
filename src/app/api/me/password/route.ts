import { one, run } from '@/lib/db';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { body, fail, ok, requireUser, route } from '@/lib/http';

export const POST = route(async (req) => {
  const me = await requireUser('admin');
  if (!me.super) return fail('Only the super admin can change passwords.', 403);
  const b = await body(req);
  const u = (await one<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', me.id))!;
  if (!verifyPassword(String(b.current || ''), u.password_hash)) return fail('Current password is wrong.');
  const pw = String(b.password || '');
  if (pw.length < 8) return fail('New password must be at least 8 characters.');
  await run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(pw), me.id);
  return ok({ ok: true });
});
