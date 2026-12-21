import { one, run } from '@/lib/db';
import { body, fail, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { clean, parseNum, today } from '@/lib/util';

export const POST = route<{ id: string }>(async (req, { id }) => {
  const u = await requireUser();
  const l = await one<{ id: number }>('SELECT id FROM lands WHERE id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  const b = await body(req);
  const date = clean(b.visit_date, 10);
  const r = await run('INSERT INTO visits (land_id, user_id, visit_date, notes, lat, lng) VALUES (?, ?, ?, ?, ?, ?)',
    l.id, u.id, date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today(), clean(b.notes, 5000), parseNum(b.lat), parseNum(b.lng));
  await logActivity(u.id, l.id, 'Site visit', clean(b.notes, 200) || '');
  return ok({ ok: true, id: r.id });
});
