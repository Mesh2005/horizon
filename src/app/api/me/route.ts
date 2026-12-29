import { ok, requireUser, route, STAFF } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const GET = route(async () => ok(await requireUser(...STAFF, 'partner')));
