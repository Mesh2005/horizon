import { getLists, run } from '@/lib/db';
import { ok, requireUser, route } from '@/lib/http';

export const DELETE = route<{ id: string }>(async (_req, { id }) => {
  await requireUser('admin');
  await run('DELETE FROM lists WHERE id = ?', Number(id));
  return ok({ ok: true, lists: await getLists() });
});
