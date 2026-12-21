import { one, run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { sanitizeBuyer } from '@/lib/buyers';
import { logActivity } from '@/lib/lands';
import { findMatches } from '@/lib/alerts';

type P = { id: string };

export const PUT = route<P>(async (req, { id }) => {
  const u = await requireUser(...OFFICE);
  if (!await one('SELECT id FROM buyers WHERE id = ?', Number(id))) return fail('Buyer not found.', 404);
  const d = sanitizeBuyer(await body(req));
  if (!d.name) return fail('Enter the buyer name.');
  const keys = Object.keys(d) as (keyof typeof d)[];
  await run(`UPDATE buyers SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`, ...keys.map((k) => d[k]), Number(id));
  await Promise.all([logActivity(u.id, null, 'Updated buyer', d.name), findMatches({ buyer: Number(id) })]);
  return ok({ ok: true });
});

export const DELETE = route<P>(async (_req, { id }) => {
  const u = await requireUser('admin');
  const b = await one<{ name: string }>('SELECT name FROM buyers WHERE id = ?', Number(id));
  if (!b) return fail('Buyer not found.', 404);
  await run('DELETE FROM buyers WHERE id = ?', Number(id));
  await logActivity(u.id, null, 'Deleted buyer', b.name);
  return ok({ ok: true });
});
