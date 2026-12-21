import { all, one } from '@/lib/db';
import { OFFICE, ok, requireUser, route } from '@/lib/http';
import { hideSeller } from '@/lib/owner';
import type { Inquiry } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async (req) => {
  const u = await requireUser(...OFFICE);
  if (new URL(req.url).searchParams.get('count')) return ok(await one("SELECT COUNT(*) AS n FROM inquiries WHERE status = 'New'"));
  return ok((await all<Inquiry>(`SELECT i.*, l.land_code AS converted_land_code FROM inquiries i
    LEFT JOIN lands l ON l.id = i.converted_land_id ORDER BY CASE i.status WHEN 'New' THEN 0 ELSE 1 END, i.id DESC LIMIT 500`)).map((i) => hideSeller(u, i)));
});
