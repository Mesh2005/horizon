import { one, run, tx } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { day } from '@/lib/office';
import { addMonths, parseLKR, parseNum } from '@/lib/util';

/** Adds payments to a sale: `count` equal monthly ones for `total`. One payment is a plan with count 1. */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const u = await requireUser(...OFFICE), b = await body(req);
  const d = await one<{ id: number; land_id: number }>('SELECT id, land_id FROM deals WHERE id = ?', Number(id));
  if (!d) return fail('Sale not found.', 404);
  const total = parseLKR(b.total), count = parseNum(b.count) ?? 1, first = day(b.first_date);
  if (!total) return fail('Enter the amount to pay.');
  if (!first) return fail('Choose the first payment date.');
  if (!Number.isInteger(count) || count < 1 || count > 120) return fail('Choose 1 to 120 payments.');
  const each = Math.floor(total / count);
  if (!each) return fail('The amount is too small for that many payments.');
  // The last payment takes what is left over from rounding
  await tx(async () => { for (let i = 0; i < count; i++) await run('INSERT INTO installments (deal_id, due_date, amount) VALUES (?, ?, ?)', d.id, addMonths(first, i), i === count - 1 ? total - each * (count - 1) : each); });
  await logActivity(u.id, d.land_id, 'Added payment plan', `${count} payment${count === 1 ? '' : 's'}`);
  return ok({ ok: true });
});
