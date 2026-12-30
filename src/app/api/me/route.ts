import { one, run } from '@/lib/db';
import { forgetLogins } from '@/lib/auth';
import { body, fail, OFFICE, ok, requireUser, route, STAFF } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { pictureOf, pictureUrl } from '@/lib/pictures';
import { clean } from '@/lib/util';

export const dynamic = 'force-dynamic';
export const GET = route(async () => { const u = await requireUser(...STAFF, 'partner'); return ok({ ...u, picture: pictureUrl(u.id, await pictureOf(u.id)) }); });

/** People change their own username here, and nothing else. Name, role and password belong to the super admin. */
export const PUT = route(async (req) => {
  const me = await requireUser(...OFFICE), username = clean((await body(req)).username, 40);
  if (!username || !/^[a-zA-Z0-9._-]{3,40}$/.test(username)) return fail('Username: 3 or more letters or numbers, no spaces.');
  if (username === me.username) return ok({ ok: true });
  if (await one('SELECT id FROM users WHERE lower(username) = lower(?) AND id != ?', username, me.id)) return fail('That username is taken.');
  try { await run('UPDATE users SET username = ? WHERE id = ?', username, me.id); }
  catch (e) { if (/unique/i.test((e as Error).message)) return fail('That username is taken.'); throw e; }
  forgetLogins();
  await logActivity(me.id, null, 'Changed own username', `${me.username} → ${username}`);
  return ok({ ok: true });
});
