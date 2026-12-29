import { all, run, tx } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';

/** Saves the order of the property photos. The first one is the main photo. */
export const PUT = route<{ id: string }>(async (req, { id }) => {
  await requireUser(...OFFICE);
  const ids = (await body(req)).ids, land = Number(id);
  const have = (await all<{ id: number }>("SELECT id FROM photos WHERE land_id = ? AND kind = 'property'", land)).map((p) => p.id);
  if (!Array.isArray(ids) || ids.length !== have.length || new Set(ids).size !== ids.length || !ids.every((x) => have.includes(x))) return fail('The photos were changed by someone else. Try again.', 409);
  await tx(async () => { for (const [i, p] of ids.entries()) await run('UPDATE photos SET sort = ?, is_cover = ? WHERE id = ?', i + 1, i ? 0 : 1, p); });
  return ok({ ok: true });
});
