import { OFFICE, ok, requireUser, route } from '@/lib/http';
import { markChange } from '@/lib/changes';
import { locatePending } from '@/lib/locate';

/** Reads Google Maps links that came in without a position (for example from a sheet import). */
export const POST = route(async () => { await requireUser(...OFFICE); const found = await locatePending(); if (found) await markChange(); return ok({ found }); });
