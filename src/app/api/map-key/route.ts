import { getMapKey } from '@/lib/db';
import { OFFICE, ok, requireUser, route } from '@/lib/http';

export const dynamic = 'force-dynamic';
/** The Google Maps key, for office staff only. The public website never receives it. */
export const GET = route(async () => { await requireUser(...OFFICE); return ok({ key: await getMapKey() }); });
