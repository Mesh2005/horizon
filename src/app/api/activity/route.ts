import { all } from '@/lib/db';
import { ok, requireUser, route } from '@/lib/http';
import { hideInLog } from '@/lib/owner';
import type { Activity } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async (req) => {
  const u = await requireUser('admin');
  const who = new URL(req.url).searchParams.get('who'), id = Number(who); // a person's number, or 'system' for what nobody did by hand
  const where = who === 'system' ? 'WHERE a.user_id IS NULL' : id > 0 ? 'WHERE a.user_id = ?' : '';
  return ok(hideInLog(u, await all<Activity>(`SELECT a.*, u.name AS user_name, l.land_code FROM activity a
    LEFT JOIN users u ON u.id = a.user_id LEFT JOIN lands l ON l.id = a.land_id ${where} ORDER BY a.id DESC LIMIT 400`, ...(id > 0 ? [id] : []))));
});
