import { one, run } from '@/lib/db';
import { body, fail, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { clean, parseNum, todayLK } from '@/lib/util';

export const POST = route<{ id: string }>(async (req, { id }) => {
  const u = await requireUser();
  const l = await one<{ id: number }>('SELECT id FROM lands WHERE id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  const b = await body(req);
  const said = clean(b.visit_date, 10), date = said && /^\d{4}-\d{2}-\d{2}$/.test(said) ? said : todayLK();
  const r = await run('INSERT INTO visits (land_id, user_id, visit_date, notes, lat, lng) VALUES (?, ?, ?, ?, ?, ?)',
    l.id, u.id, date, clean(b.notes, 5000), parseNum(b.lat), parseNum(b.lng));
  // The visit this person had planned here is done now
  await run("UPDATE tasks SET done_at = datetime('now'), done_by = ? WHERE land_id = ? AND type = 'visit' AND done_at IS NULL AND user_id = ? AND due_date <= ?", u.id, l.id, u.id, date);
  await logActivity(u.id, l.id, 'Site visit', clean(b.notes, 200) || '');
  return ok({ ok: true, id: r.id });
});
