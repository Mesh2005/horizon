import { one, run } from '@/lib/db';
import { fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { insertLand, logActivity } from '@/lib/lands';
import { findMatches } from '@/lib/alerts';
import type { Inquiry } from '@/lib/types';

// "Sell my land" → a land lead; "find me land" / listing question → a buyer.
export const POST = route<{ id: string }>(async (_req, { id }) => {
  const u = await requireUser(...OFFICE);
  const i = await one<Inquiry>('SELECT * FROM inquiries WHERE id = ?', Number(id));
  if (!i) return fail('Inquiry not found.', 404);
  if (i.converted_land_id || i.converted_buyer_id) return fail('Already converted.');
  if (i.kind === 'sell') {
    const landId = await insertLand({
      owner_name: i.name, owner_phone: i.phone, location: i.area, perches: i.perches, total_price: i.price,
      property_type: i.property_type, lead_source: 'Website form', notes: i.message, status: 'New lead',
    }, u.id);
    await run("UPDATE inquiries SET status = 'Converted', converted_land_id = ? WHERE id = ?", landId, i.id);
    await Promise.all([logActivity(u.id, landId, 'Added land', 'From website inquiry #' + i.id), findMatches({ land: landId })]);
    return ok({ ok: true, land_id: landId });
  }
  const notes = [i.land_code ? 'Asked about ' + i.land_code : null, i.message].filter(Boolean).join('\n') || null;
  const r = await run(`INSERT INTO buyers (name, phone, email, budget_max, perches_min, property_types, areas, source, notes, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Website form', ?, ?)`, i.name, i.phone, i.email, i.budget_max, i.perches, i.property_type, i.area, notes, u.id);
  await run("UPDATE inquiries SET status = 'Converted', converted_buyer_id = ? WHERE id = ?", r.id, i.id);
  await Promise.all([logActivity(u.id, null, 'Added buyer', i.name + ' (from website inquiry)'), findMatches({ buyer: r.id })]);
  return ok({ ok: true, buyer_id: r.id });
});
