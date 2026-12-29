import { one, run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { day } from '@/lib/office';
import { money, todayLK } from '@/lib/util';

type P = { id: string };
const find = (id: string) => one<{ id: number; amount: number; land_id: number }>('SELECT i.id, i.amount, d.land_id FROM installments i JOIN deals d ON d.id = i.deal_id WHERE i.id = ?', Number(id));

export const PATCH = route<P>(async (req, { id }) => {
  const u = await requireUser(...OFFICE), p = await find(id), b = await body(req);
  if (!p) return fail('Payment not found.', 404);
  await run('UPDATE installments SET paid_date = ? WHERE id = ?', b.paid ? day(b.paid_date) ?? todayLK() : null, p.id);
  await logActivity(u.id, p.land_id, b.paid ? 'Payment received' : 'Payment marked unpaid', money(p.amount, false));
  return ok({ ok: true });
});

export const DELETE = route<P>(async (_req, { id }) => {
  const u = await requireUser(...OFFICE), p = await find(id);
  if (!p) return fail('Payment not found.', 404);
  await run('DELETE FROM installments WHERE id = ?', p.id);
  await logActivity(u.id, p.land_id, 'Deleted payment', money(p.amount, false));
  return ok({ ok: true });
});
