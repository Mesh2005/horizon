import { all } from '@/lib/db';
import { ok, requireUser, route } from '@/lib/http';
import type { VisitFeedRow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async (req) => {
  const u = await requireUser();
  const mine = u.role === 'field' || new URL(req.url).searchParams.get('mine') === '1';
  const rows = await all<Omit<VisitFeedRow, 'photos'>>(`SELECT v.*, u.name AS user_name, l.land_code, l.town, l.location, l.road_facing,
      (SELECT COUNT(*) FROM photos p WHERE p.visit_id = v.id AND p.kind = 'property') AS photo_count,
      (SELECT COUNT(*) FROM photos p WHERE p.visit_id = v.id AND p.kind = 'deed') AS deed_count
    FROM visits v JOIN lands l ON l.id = v.land_id LEFT JOIN users u ON u.id = v.user_id
    ${mine ? 'WHERE v.user_id = ?' : ''} ORDER BY v.visit_date DESC, v.id DESC LIMIT 300`, ...(mine ? [u.id] : []));
  const photos = new Map<number, { id: number; kind: string }[]>();
  if (rows.length) for (const p of await all<{ id: number; kind: string; visit_id: number }>(`SELECT id, kind, visit_id FROM photos WHERE visit_id IN (${rows.map(() => '?').join(',')}) ORDER BY id`, ...rows.map((v) => v.id))) {
    const list = photos.get(p.visit_id) ?? []; if (list.length < 8) list.push({ id: p.id, kind: p.kind }); photos.set(p.visit_id, list);
  }
  return ok(rows.map((v) => ({ ...v, photos: photos.get(v.id) ?? [] })));
});
