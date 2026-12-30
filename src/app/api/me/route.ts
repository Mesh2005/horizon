import { one, run } from '@/lib/db';
import { forgetLogins } from '@/lib/auth';
import { body, fail, OFFICE, ok, requireUser, route, STAFF } from '@/lib/http';
import { keep, kept } from '@/lib/keep';
import { logActivity } from '@/lib/lands';
import { pictureOf, pictureUrl } from '@/lib/pictures';
import { clean } from '@/lib/util';

export const dynamic = 'force-dynamic';
export const GET = route(async () => { const u = await requireUser(...STAFF, 'partner'); const [pic, theme] = await Promise.all([pictureOf(u.id), kept<string>(`theme:${u.id}`)]); return ok({ ...u, picture: pictureUrl(u.id, pic), theme }); });

/** People change their own username and look here, and nothing else. Name, role and password belong to the super admin. */
export const PUT = route(async (req) => {
  const b = await body(req);
  if ('theme' in b) {
    const u = await requireUser();
    if (!['light', 'dark', 'auto'].includes(String(b.theme))) return fail('Choose light or dark.');
    await keep(`theme:${u.id}`, b.theme);
    return ok({ ok: true });
  }
  const me = await requireUser(...OFFICE), username = clean(b.username, 40);
  if (!username || !/^[a-zA-Z0-9._-]{3,40}$/.test(username)) return fail('Username: 3 or more letters or numbers, no spaces.');
  if (username === me.username) return ok({ ok: true });
  if (await one('SELECT id FROM users WHERE lower(username) = lower(?) AND id != ?', username, me.id)) return fail('That username is taken.');
  try { await run('UPDATE users SET username = ? WHERE id = ?', username, me.id); }
  catch (e) { if (/unique/i.test((e as Error).message)) return fail('That username is taken.'); throw e; }
  forgetLogins();
  await logActivity(me.id, null, 'Changed own username', `${me.username} → ${username}`);
  return ok({ ok: true });
});
