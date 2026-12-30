import { all, one } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { addShare, allShares } from '@/lib/shares';
import { CLOSED_STATUSES } from '@/lib/util';

export const dynamic = 'force-dynamic';
export const GET = route(async () => { await requireUser(...OFFICE); return ok(await allShares()); });

/** Makes a private page with a few lands for one buyer. */
export const POST = route(async (req) => {
  const u = await requireUser(...OFFICE), b = await body(req);
  const ids = Array.isArray(b.lands) ? [...new Set(b.lands.map(Number))].filter(Number.isInteger).slice(0, 30) : [];
  const buyer = await one<{ id: number; name: string }>('SELECT id, name FROM buyers WHERE id = ?', Number(b.buyer_id));
  if (!buyer) return fail('Choose the buyer.');
  if (!ids.length) return fail('Choose at least one land.');
  const open = await all<{ id: number }>(`SELECT id FROM lands WHERE id IN (${ids.map(() => '?').join(',')}) AND status NOT IN (${CLOSED_STATUSES.map(() => '?').join(',')})`, ...ids, ...CLOSED_STATUSES);
  if (open.length !== ids.length) return fail('A sold or dropped land cannot be sent. Take it off the list.');
  return ok({ token: await addShare({ buyer_id: buyer.id, buyer: buyer.name, lands: ids, by: u.name }) });
});
