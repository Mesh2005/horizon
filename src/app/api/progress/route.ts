import { OFFICE, ok, requireUser, route } from '@/lib/http';
import { progress } from '@/lib/office';
import { todayLK } from '@/lib/util';

export const dynamic = 'force-dynamic';

/** An admin sees everyone, other staff only themselves. */
export const GET = route(async (req) => {
  const u = await requireUser(...OFFICE), m = new URL(req.url).searchParams.get('month') || '';
  return ok(await progress(/^\d{4}-\d{2}$/.test(m) ? m : todayLK().slice(0, 7), u.role === 'admin' ? undefined : u.id));
});
