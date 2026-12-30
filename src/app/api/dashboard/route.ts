import { all, one } from '@/lib/db';
import { OFFICE, ok, requireUser, route } from '@/lib/http';
import { addDays, todayLK } from '@/lib/util';
import type { Dashboard } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  await requireUser(...OFFICE);
  const week = addDays(todayLK(), -6); // today and the six days before it, in Sri Lanka
  const [byStatus, byRoad, totals, perDay, recent, visits] = await Promise.all([
    all('SELECT status, COUNT(*) AS n FROM lands GROUP BY status ORDER BY status'),
    all("SELECT COALESCE(road_facing, 'Not set') AS road, COUNT(*) AS n FROM lands GROUP BY road ORDER BY n DESC, road"),
    one(`SELECT COUNT(*) AS lands,
        COALESCE(SUM(CASE WHEN date_added >= ? THEN 1 ELSE 0 END), 0) AS week,
        COALESCE(SUM(CASE WHEN is_public = 1 AND status NOT IN ('Sold','Dropped') THEN 1 ELSE 0 END), 0) AS published,
        (SELECT COUNT(*) FROM inquiries WHERE status = 'New') AS new_inquiries,
        (SELECT COUNT(*) FROM buyers WHERE status = 'Active') AS buyers,
        (SELECT COUNT(*) FROM visits WHERE visit_date >= ?) AS visits_week,
        COALESCE(SUM(CASE WHEN status NOT IN ('Sold','Dropped') THEN total_price END), 0) AS pipeline_value
      FROM lands`, week, week),
    all("SELECT date_added AS d, COUNT(*) AS n FROM lands WHERE date_added >= ? GROUP BY date_added ORDER BY date_added", addDays(todayLK(), -29)),
    all('SELECT id, land_code, town, location, road_facing, status, total_price, total_perches, date_added FROM lands ORDER BY id DESC LIMIT 6'),
    all(`SELECT v.id, v.visit_date, v.notes, u.name AS user_name, l.id AS land_id, l.land_code, l.town
      FROM visits v JOIN lands l ON l.id = v.land_id LEFT JOIN users u ON u.id = v.user_id ORDER BY v.id DESC LIMIT 6`),
  ]);
  const data = { byStatus, byRoad, totals: totals!, perDay, recent, visits } as Dashboard;
  return ok(data);
});
