import { one, onVercel, run } from '@/lib/db';
import { hashPassword, startSession } from '@/lib/auth';
import { body, fail, isSecure, ok, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { clean } from '@/lib/util';

// First run only: create the first admin account.
export const POST = route(async (req) => {
  if (onVercel) return fail('Accounts are created on the office computer first.', 403);
  if ((await one<{ n: number }>('SELECT COUNT(*) AS n FROM users'))!.n > 0) return fail('Setup is already done. Please log in.');
  const b = await body(req);
  const name = clean(b.name, 80), username = clean(b.username, 40), password = String(b.password || '');
  if (!name || !username) return fail('Enter your name and a username.');
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) return fail('Username: 3+ letters or numbers, no spaces.');
  if (password.length < 8) return fail('Password must be at least 8 characters.');
  const { id } = await run("INSERT INTO users (name, username, password_hash, role, is_super) VALUES (?, ?, ?, 'admin', 1)", name, username, hashPassword(password));
  await logActivity(id, null, 'Created first admin account');
  await startSession(id, isSecure(req), req);
  return ok({ ok: true });
});
