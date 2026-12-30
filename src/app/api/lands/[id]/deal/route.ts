import { one, run, tx } from '@/lib/db';
import { toBin } from '@/lib/bin';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { day, getDeals, known, note, setLandStatus } from '@/lib/office';
import { findMatches } from '@/lib/alerts';
import { clean, money, parseLKR } from '@/lib/util';

type P = { id: string };
export const dynamic = 'force-dynamic';

export const GET = route<P>(async (_req, { id }) => { await requireUser(...OFFICE); return ok({ deal: (await getDeals(Number(id)))[0] ?? null }); });

/** Saves the sale of a land. The land becomes Sold, and the buyer has bought. */
export const PUT = route<P>(async (req, { id }) => {
  const u = await requireUser(...OFFICE), b = await body(req);
  const l = await one<{ id: number }>('SELECT id FROM lands WHERE id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  const name = clean(b.buyer_name, 100), price = parseLKR(b.final_price), date = day(b.sale_date), advance = parseLKR(b.advance) || null;
  if (!name) return fail('Enter the buyer.');
  if (!price) return fail('Enter the final price.');
  if (!date) return fail('Choose the sale date.');
  if (advance && advance > price) return fail('The advance is higher than the final price.');
  const buyer = (await known('buyers', b.buyer_id)) ?? null, seller = (await known('users', b.sold_by)) ?? null;
  await tx(async () => {
    await run(`INSERT INTO deals (land_id, buyer_id, buyer_name, sale_date, final_price, commission, advance, notes, sold_by, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (land_id) DO UPDATE SET buyer_id = excluded.buyer_id, buyer_name = excluded.buyer_name, sale_date = excluded.sale_date, final_price = excluded.final_price,
        commission = excluded.commission, advance = excluded.advance, notes = excluded.notes, sold_by = excluded.sold_by`,
      l.id, buyer, name, date, price, parseLKR(b.commission), advance, note(b.notes), seller, u.id);
    if (buyer) await run("UPDATE buyers SET stage = 'Bought', status = 'Bought', updated_at = datetime('now') WHERE id = ?", buyer);
  });
  await logActivity(u.id, l.id, 'Saved sale', `${name}: ${money(price, false)}`);
  await setLandStatus(u, l.id, 'Sold', 'sale saved');
  if (buyer) await findMatches({ buyer });
  return ok({ ok: true });
});

export const DELETE = route<P>(async (_req, { id }) => {
  const u = await requireUser('admin');
  const d = await one<{ id: number; land_id: number; buyer_name: string }>('SELECT id, land_id, buyer_name FROM deals WHERE land_id = ?', Number(id));
  if (!d) return fail('This sale was already removed.', 404);
  await toBin(u, 'sale', d.id);
  await logActivity(u.id, d.land_id, 'Deleted sale', d.buyer_name);
  await setLandStatus(u, d.land_id, 'Negotiating', 'sale deleted');
  return ok({ ok: true });
});
