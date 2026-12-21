import { one } from '@/lib/db';
import { fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { landsToMatch, matchesFor } from '@/lib/buyers';
import { hideOwner } from '@/lib/owner';
import type { Buyer } from '@/lib/types';

export const GET = route<{ id: string }>(async (_req, { id }) => {
  const u = await requireUser(...OFFICE);
  const [b, lands] = await Promise.all([one<Buyer>('SELECT * FROM buyers WHERE id = ?', Number(id)), landsToMatch()]);
  if (!b) return fail('Buyer not found.', 404);
  return ok({ buyer: b, matches: matchesFor(b, lands.map((l) => hideOwner(u, l))) });
});
