import { one, run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { day, syncReserved } from '@/lib/office';
import { money, parseLKR, todayLK } from '@/lib/util';
import type { Offer } from '@/lib/types';

const STATUSES = ['Open', 'Accepted', 'Rejected', 'Withdrawn'];

export const PATCH = route<{ id: string }>(async (req, { id }) => {
  const u = await requireUser(...OFFICE), b = await body(req);
  const o = await one<Offer>('SELECT * FROM offers WHERE id = ?', Number(id));
  if (!o) return fail('Offer not found.', 404);
  const status = 'status' in b ? String(b.status) : o.status, advance = 'advance' in b ? parseLKR(b.advance) || null : o.advance;
  if (!STATUSES.includes(status)) return fail('Unknown status.');
  if (advance && advance > o.amount) return fail('The advance is higher than the offer.');
  await run('UPDATE offers SET status = ?, advance = ?, advance_date = ? WHERE id = ?', status, advance, advance ? day(b.advance_date) ?? o.advance_date ?? todayLK() : null, o.id);
  await logActivity(u.id, o.land_id, 'Updated offer', `${o.buyer_name}: ${status}${advance !== o.advance ? `, advance ${advance ? money(advance, false) : 'removed'}` : ''}`);
  await syncReserved(u, o.land_id);
  return ok({ ok: true });
});
