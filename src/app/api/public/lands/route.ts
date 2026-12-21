import { ok, route } from '@/lib/http';
import { publicLands } from '@/lib/publicLand';

export const dynamic = 'force-dynamic';
export const GET = route(async () => ok(await publicLands()));
