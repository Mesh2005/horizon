import { all, one } from '@/lib/db';
import { fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { matchLand } from '@/lib/matching';
import type { Buyer, Land } from '@/lib/types';

// Buyers whose needs fit this land (shown on the land page).
export const GET = route<{ id: string }>(async (_req, { id }) => {
  await requireUser(...OFFICE);
  const l = await one<Land>('SELECT * FROM lands WHERE id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  const out = (await all<Buyer>("SELECT * FROM buyers WHERE status = 'Active' ORDER BY id"))
    .map((b) => { const m = matchLand(b, l); return m && m.pct >= 40 ? { ...m, buyer: b } : null; })
    .filter((x) => x !== null).sort((a, b) => b.pct - a.pct).slice(0, 20);
  return ok(out);
});
