import { route } from '@/lib/http';
import { siteVersion } from '@/lib/publicLand';

export const dynamic = 'force-dynamic';
/** Open pages ask this every few seconds. All visitors share one answer for 2 seconds, so many visitors do not mean many database reads. */
export const GET = route(async () => Response.json({ version: await siteVersion() }, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=2' } }));
