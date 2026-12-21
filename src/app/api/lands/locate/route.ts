import { OFFICE, ok, requireUser, route } from '@/lib/http';
import { locatePending } from '@/lib/locate';

/** Reads Google Maps links that came in without a position (for example from a sheet import). */
export const POST = route(async () => { await requireUser(...OFFICE); return ok({ found: await locatePending() }); });
