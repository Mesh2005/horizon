import { run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';

const STATUSES = ['New', 'Contacted', 'Converted', 'Closed'];

export const PATCH = route<{ id: string }>(async (req, { id }) => {
  await requireUser(...OFFICE);
  const st = String((await body(req)).status);
  if (!STATUSES.includes(st)) return fail('Unknown status.');
  await run('UPDATE inquiries SET status = ? WHERE id = ?', st, Number(id));
  return ok({ ok: true });
});
