import { ok, requireUser, route, STAFF } from '@/lib/http';
import { partnerLands } from '@/lib/publicLand';

export const dynamic = 'force-dynamic';

/** The only data a partner can load. There is nothing here to add, change or delete. Staff can open it to see what partners see. */
export const GET = route(async () => { await requireUser(...STAFF, 'partner'); return ok(await partnerLands()); });
