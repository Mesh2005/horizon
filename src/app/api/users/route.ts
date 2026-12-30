import { all, one, run } from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { body, fail, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { clean } from '@/lib/util';
import { allPictures, pictureUrl } from '@/lib/pictures';
import { ROLES, savingRole } from '@/lib/roles';
import type { Role, TeamMember } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  await requireUser('admin');
  const pics = await allPictures();
  return ok((await all<TeamMember & { password_hash?: string }>(`SELECT u.*,
    (SELECT COUNT(*) FROM visits v WHERE v.user_id = u.id) AS visits,
    (SELECT COUNT(*) FROM lands l WHERE l.created_by = u.id) AS lands_added
    FROM users u ORDER BY u.active DESC, u.name`)).map(({ password_hash: _, ...u }) => ({ ...u, picture: pictureUrl(u.id, pics.get(u.id)) })));
});

export const POST = route(async (req) => {
  const me = await requireUser('admin');
  if (!me.super) return fail('Only the super admin can add team members.', 403);
  const b = await body(req);
  const name = clean(b.name, 80), username = clean(b.username, 40);
  const sup = b.role === 'super';
  const role: Role | null = sup ? 'admin' : ROLES.includes(b.role as Role) ? (b.role as Role) : null;
  const pw = String(b.password || '');
  if (!name || !username || !role) return fail('Enter name, username and role.');
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) return fail('Username: 3+ letters or numbers, no spaces.');
  if (pw.length < 8) return fail('Password must be at least 8 characters.');
  if (await one('SELECT id FROM users WHERE lower(username) = lower(?)', username)) return fail('That username is taken.');
  await savingRole(role, () => run('INSERT INTO users (name, username, password_hash, role, phone, is_super) VALUES (?, ?, ?, ?, ?, ?)', name, username, hashPassword(pw), role, clean(b.phone, 40), sup ? 1 : 0));
  await logActivity(me.id, null, 'Added team member', `${name} (${sup ? 'super admin' : role})`);
  return ok({ ok: true });
});
