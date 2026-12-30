import { one, run } from '@/lib/db';
import { body, fail, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { rememberSent, sentBefore } from '@/lib/keep';
import { inSriLanka } from '@/lib/maps-link';
import { clean, parseNum, todayLK } from '@/lib/util';

export const POST = route<{ id: string }>(async (req, { id }) => {
  const u = await requireUser();
  const l = await one<{ id: number; lat: number | null }>('SELECT id, lat FROM lands WHERE id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  const b = await body(req);
  // A phone that lost the answer sends the same visit again
  const sent = await sentBefore(b.key);
  if (sent.id) return ok({ ok: true, id: sent.id });
  const said = clean(b.visit_date, 10), date = said && /^\d{4}-\d{2}-\d{2}$/.test(said) ? said : todayLK();
  const lat = parseNum(b.lat), lng = parseNum(b.lng), here = lat != null && lng != null && inSriLanka(lat, lng);
  const r = await run('INSERT INTO visits (land_id, user_id, visit_date, notes, lat, lng) VALUES (?, ?, ?, ?, ?, ?)',
    l.id, u.id, date, clean(b.notes, 5000), here ? lat : null, here ? lng : null);
  await rememberSent(sent.key, r.id);
  // A land that is not on the map yet gets the place where the person stands, when the phone is sure enough. Office staff can move the pin.
  if (here && l.lat == null && (parseNum(b.accuracy) ?? 9999) <= 100) {
    await run("UPDATE lands SET lat = ?, lng = ?, pin_from = 'map', updated_by = ?, updated_at = datetime('now') WHERE id = ? AND lat IS NULL", lat, lng, u.id, l.id);
    await logActivity(u.id, l.id, 'Set map location', 'From the phone, during a visit');
  }
  // The visit this person had planned here is done now
  await run("UPDATE tasks SET done_at = datetime('now'), done_by = ? WHERE land_id = ? AND type = 'visit' AND done_at IS NULL AND user_id = ? AND due_date <= ?", u.id, l.id, u.id, date);
  await logActivity(u.id, l.id, 'Site visit', clean(b.notes, 200) || '');
  return ok({ ok: true, id: r.id });
});
