import { run } from '@/lib/db';
import { body, fail, ok, requireUser, route } from '@/lib/http';
import { known } from '@/lib/office';
import { parseNum } from '@/lib/util';

export const PUT = route(async (req) => {
  await requireUser('admin');
  const b = await body(req), user = await known('users', b.user_id), n = (v: unknown) => Math.min(9999, Math.max(0, Math.round(parseNum(v) ?? 0)));
  if (!user) return fail('Person not found.', 404);
  await run('INSERT INTO targets (user_id, calls, visits, sales) VALUES (?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET calls = excluded.calls, visits = excluded.visits, sales = excluded.sales', user, n(b.calls), n(b.visits), n(b.sales));
  return ok({ ok: true });
});
