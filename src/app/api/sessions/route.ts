import { all } from '@/lib/db';
import { logins } from '@/lib/auth';
import { fail, ok, requireUser, route } from '@/lib/http';
import { lockedNames, unlock } from '@/lib/lock';
import { logActivity } from '@/lib/lands';
import { body } from '@/lib/http';
import { clean } from '@/lib/util';

export const dynamic = 'force-dynamic';

/** Who is logged in, and whose login is locked. */
export const GET = route(async () => {
  const u = await requireUser('admin');
  if (!u.super) return fail('Only the super admin can see who is logged in.', 403);
  const team = await all<{ name: string; username: string }>('SELECT name, username FROM users'), locked = new Set(await lockedNames(team.map((t) => t.username)));
  return ok({ logins: await logins(), locked: team.filter((t) => locked.has(t.username)) });
});
/** Opens a locked username before its 15 minutes are over. */
export const POST = route(async (req) => {
  const u = await requireUser('admin');
  if (!u.super) return fail('Only the super admin can unlock a login.', 403);
  const username = clean((await body(req)).username, 40);
  if (!username) return fail('Choose a username.');
  await unlock(username);
  await logActivity(u.id, null, 'Unlocked a login', username);
  return ok({ ok: true });
});
