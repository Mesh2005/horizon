import { one, run } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { body, clientIp, ok, rateLimiter, route } from '@/lib/http';
import { clean, CLOSED_STATUSES, todayLK } from '@/lib/util';

const limit = rateLimiter(60, 60 * 60 * 1000);

/** Counts one look at a property page. Only a number for each day is kept, nothing about the visitor. Staff are not counted. */
export const POST = route(async (req) => {
  const code = clean((await body(req)).code, 30);
  if (!code || !limit(clientIp(req)) || (await currentUser())) return ok({ ok: true });
  const l = await one<{ id: number; status: string }>('SELECT id, status FROM lands WHERE land_code = ? AND is_public = 1', code.toUpperCase());
  if (l && !CLOSED_STATUSES.includes(l.status)) await run('INSERT INTO land_views (land_id, day, n) VALUES (?, ?, 1) ON CONFLICT (land_id, day) DO UPDATE SET n = land_views.n + 1', l.id, todayLK());
  return ok({ ok: true });
});
