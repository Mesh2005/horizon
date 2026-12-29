import { all } from '@/lib/db';
import { ok, requireUser, route } from '@/lib/http';
import { addDays, addMonths, CLOSED_STATUSES, sourceKey, sourceName, todayLK } from '@/lib/util';
import type { Report } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  await requireUser('admin');
  const today = todayLK();
  const [lands, buyers, deals, top] = await Promise.all([
    all<{ source: string | null; status: string; is_public: number }>('SELECT lead_source AS source, status, is_public FROM lands'),
    all<{ source: string | null; status: string }>('SELECT source, status FROM buyers'),
    all<{ sale_date: string; final_price: number; commission: number | null }>('SELECT sale_date, final_price, commission FROM deals'),
    all<Report['lands'][number]>(`SELECT l.id, l.land_code, l.town,
        (SELECT COALESCE(SUM(v.n), 0) FROM land_views v WHERE v.land_id = l.id) AS views,
        (SELECT COALESCE(SUM(v.n), 0) FROM land_views v WHERE v.land_id = l.id AND v.day >= ?) AS month,
        (SELECT COUNT(*) FROM inquiries i WHERE i.land_code = l.land_code) AS inquiries
      FROM lands l WHERE l.is_public = 1 OR EXISTS (SELECT 1 FROM land_views v WHERE v.land_id = l.id) OR EXISTS (SELECT 1 FROM inquiries i WHERE i.land_code = l.land_code)`, addDays(today, -29)),
  ]);
  const by = new Map<string, Report['sources'][number]>();
  const row = (s: string | null) => { const key = sourceKey(s), name = key ? sourceName(s) : 'Not written down'; if (!by.has(key)) by.set(key, { source: name, lands: 0, listed: 0, sold: 0, buyers: 0, bought: 0 }); return by.get(key)!; };
  for (const l of lands) { const r = row(l.source); r.lands++; if (l.is_public && !CLOSED_STATUSES.includes(l.status)) r.listed++; if (l.status === 'Sold') r.sold++; }
  for (const b of buyers) { const r = row(b.source); r.buyers++; if (b.status === 'Bought') r.bought++; }
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = addMonths(today.slice(0, 7) + '-01', i - 11).slice(0, 7), mine = deals.filter((d) => d.sale_date.startsWith(month));
    return { month, sales: mine.length, value: mine.reduce((s, d) => s + d.final_price, 0), commission: mine.reduce((s, d) => s + (d.commission || 0), 0) };
  });
  const out: Report = { sources: [...by.values()].sort((a, b) => b.lands + b.buyers - a.lands - a.buyers), months, lands: top.sort((a, b) => b.month - a.month || b.views - a.views || b.inquiries - a.inquiries).slice(0, 30) };
  return ok(out);
});
