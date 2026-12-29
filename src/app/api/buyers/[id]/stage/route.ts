import { one, run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { statusOf } from '@/lib/buyers';
import { logActivity } from '@/lib/lands';
import { findMatches } from '@/lib/alerts';
import { STAGES } from '@/lib/util';

export const PUT = route<{ id: string }>(async (req, { id }) => {
  const u = await requireUser(...OFFICE), stage = String((await body(req)).stage);
  if (!STAGES.includes(stage)) return fail('Unknown stage.');
  const b = await one<{ id: number; name: string }>('SELECT id, name FROM buyers WHERE id = ?', Number(id));
  if (!b) return fail('Buyer not found.', 404);
  await run("UPDATE buyers SET stage = ?, status = ?, updated_at = datetime('now') WHERE id = ?", stage, statusOf(stage), b.id);
  await Promise.all([logActivity(u.id, null, 'Updated buyer', `${b.name}: ${stage}`), findMatches({ buyer: b.id })]);
  return ok({ ok: true });
});
