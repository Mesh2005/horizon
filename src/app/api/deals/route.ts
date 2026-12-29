import { OFFICE, ok, requireUser, route } from '@/lib/http';
import { getDeals } from '@/lib/office';

export const dynamic = 'force-dynamic';
export const GET = route(async () => { await requireUser(...OFFICE); return ok(await getDeals()); });
