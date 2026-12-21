import { ok, requireUser, route } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const GET = route(async () => ok(await requireUser()));
