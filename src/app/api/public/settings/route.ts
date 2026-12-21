import { getSettings } from '@/lib/db';
import { ok, route } from '@/lib/http';
import { publicStats } from '@/lib/publicLand';

export const dynamic = 'force-dynamic';
export const GET = route(async () => ok({ ...(await getSettings()), stats: await publicStats() }));
