import { lastChange } from '@/lib/changes';
import { ok, requireUser, route } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const GET = route(async () => { await requireUser(); return ok({ mark: await lastChange() }); });
