import { all } from '@/lib/db';
import { ok, requireUser, route } from '@/lib/http';
import { hideInLog } from '@/lib/owner';
import type { Activity } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  const u = await requireUser('admin');
  return ok(hideInLog(u, await all<Activity>(`SELECT a.*, u.name AS user_name, l.land_code FROM activity a
    LEFT JOIN users u ON u.id = a.user_id LEFT JOIN lands l ON l.id = a.land_id ORDER BY a.id DESC LIMIT 400`)));
});
