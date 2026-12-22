import { one, run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { inSriLanka } from '@/lib/maps-link';

/** Saves the exact spot that staff clicked on the map. */
export const PUT = route<{ id: string }>(async (req, { id }) => {
  const u = await requireUser(...OFFICE);
  const l = await one<{ id: number }>('SELECT id FROM lands WHERE id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  const b = await body(req);
  const lat = Number(b.lat), lng = Number(b.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inSriLanka(lat, lng)) return fail('Choose a spot in Sri Lanka.');
  await run("UPDATE lands SET lat = ?, lng = ?, pin_from = 'map', updated_by = ?, updated_at = datetime('now') WHERE id = ?", lat, lng, u.id, l.id);
  await logActivity(u.id, l.id, 'Set map location', `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
  return ok({ ok: true });
});
