import { all } from '@/lib/db';
import { ok, requireUser, route } from '@/lib/http';
import type { VisitFeedRow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async (req) => {
  const u = await requireUser();
  const mine = u.role === 'field' || new URL(req.url).searchParams.get('mine') === '1';
  const rows = all<Omit<VisitFeedRow, 'photos'>>(`SELECT v.*, u.name AS user_name, l.land_code, l.town, l.location, l.road_facing,
      (SELECT COUNT(*) FROM photos p WHERE p.visit_id = v.id AND p.kind = 'property') AS photo_count,
      (SELECT COUNT(*) FROM photos p WHERE p.visit_id = v.id AND p.kind = 'deed') AS deed_count
    FROM visits v JOIN lands l ON l.id = v.land_id LEFT JOIN users u ON u.id = v.user_id
    ${mine ? 'WHERE v.user_id = ?' : ''} ORDER BY v.visit_date DESC, v.id DESC LIMIT 300`, ...(mine ? [u.id] : []));
  return ok(rows.map((v) => ({ ...v, photos: all<{ id: number; kind: string }>('SELECT id, kind FROM photos WHERE visit_id = ? ORDER BY id LIMIT 8', v.id) })));
});
