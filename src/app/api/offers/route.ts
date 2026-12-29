import { all } from '@/lib/db';
import { OFFICE, ok, requireUser, route } from '@/lib/http';
import type { Offer } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  await requireUser(...OFFICE);
  return ok(await all<Offer>("SELECT o.*, l.land_code, l.town FROM offers o JOIN lands l ON l.id = o.land_id WHERE o.status IN ('Open', 'Accepted') AND l.status NOT IN ('Sold', 'Dropped') ORDER BY o.id DESC"));
});
