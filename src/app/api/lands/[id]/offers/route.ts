import { all, one, run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { day, known, note, syncReserved } from '@/lib/office';
import { clean, money, parseLKR, todayLK } from '@/lib/util';
import type { Offer } from '@/lib/types';

type P = { id: string };
export const dynamic = 'force-dynamic';

export const GET = route<P>(async (_req, { id }) => {
  await requireUser(...OFFICE);
  return ok(await all<Offer>('SELECT o.*, u.name AS created_by_name FROM offers o LEFT JOIN users u ON u.id = o.created_by WHERE o.land_id = ? ORDER BY o.id DESC', Number(id)));
});

export const POST = route<P>(async (req, { id }) => {
  const u = await requireUser(...OFFICE), b = await body(req);
  const l = await one<{ id: number }>('SELECT id FROM lands WHERE id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  const amount = parseLKR(b.amount), advance = parseLKR(b.advance), name = clean(b.buyer_name, 100), buyer = await known('buyers', b.buyer_id);
  if (!name) return fail('Enter who made the offer.');
  if (!amount) return fail('Enter the offered price.');
  if (advance && advance > amount) return fail('The advance is higher than the offer.');
  const r = await run('INSERT INTO offers (land_id, buyer_id, buyer_name, amount, advance, advance_date, note, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    l.id, buyer ?? null, name, amount, advance || null, advance ? day(b.advance_date) ?? todayLK() : null, note(b.note), u.id);
  await logActivity(u.id, l.id, 'Added offer', `${name}: ${money(amount, false)}${advance ? `, advance ${money(advance, false)}` : ''}`);
  await syncReserved(u, l.id);
  return ok({ ok: true, id: r.id });
});
