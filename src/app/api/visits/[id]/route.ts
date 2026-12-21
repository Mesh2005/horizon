import { one, run } from '@/lib/db';
import { fail, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';

export const DELETE = route<{ id: string }>(async (_req, { id }) => {
  const u = await requireUser('admin');
  const v = await one<{ id: number; land_id: number; visit_date: string }>('SELECT * FROM visits WHERE id = ?', Number(id));
  if (!v) return fail('Visit not found.', 404);
  await run('DELETE FROM visits WHERE id = ?', v.id);
  await logActivity(u.id, v.land_id, 'Deleted visit', `Visit on ${v.visit_date} (photos kept on the land)`);
  return ok({ ok: true });
});
