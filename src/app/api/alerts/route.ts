import { after } from 'next/server';
import { dailyIfMissed } from '@/lib/daily';
import { getAlerts, markSeen } from '@/lib/alerts';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = route(async () => { const u = await requireUser(...OFFICE); after(dailyIfMissed); return ok(await getAlerts(u)); });

/** Remembers the newest notification this person has read. */
export const PUT = route(async (req) => {
  const u = await requireUser(...OFFICE), id = Number((await body(req)).seen);
  if (!Number.isInteger(id) || id < 1 || id > 2_000_000_000) return fail('Unknown notification.');
  await markSeen(u.id, id);
  return ok({ ok: true });
});
