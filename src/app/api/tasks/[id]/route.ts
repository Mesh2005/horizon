import { one, run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { day, known, note, time } from '@/lib/office';
import { logActivity } from '@/lib/lands';
import { todayLK } from '@/lib/util';

type P = { id: string };
type Row = { id: number; type: string; due_date: string; due_time: string | null; note: string | null; user_id: number | null; land_id: number | null; buyer_id: number | null; inquiry_id: number | null; done_at: string | null };
const find = (id: string) => one<Row>('SELECT * FROM tasks WHERE id = ?', Number(id));

export const PATCH = route<P>(async (req, { id }) => {
  const u = await requireUser(...OFFICE), t = await find(id), b = await body(req);
  if (!t) return fail('This reminder was removed.', 404);
  if (b.done) {
    if (t.done_at) return ok({ ok: true });
    if (b.next_date && !day(b.next_date)) return fail('Choose a valid next date.');
    // The day it was really done counts, for the calendar and the monthly numbers
    await run("UPDATE tasks SET done_at = datetime('now'), done_by = ?, result = ?, due_date = ? WHERE id = ?", u.id, note(b.result), todayLK(), t.id);
    if (t.type === 'visit' && t.land_id) { // it also belongs in the list of site visits
      await run('INSERT INTO visits (land_id, user_id, visit_date, notes) VALUES (?, ?, ?, ?)', t.land_id, t.user_id ?? u.id, todayLK(), note(b.result));
      await logActivity(u.id, t.land_id, 'Site visit', note(b.result)?.slice(0, 200) ?? '');
    }
    if (day(b.next_date)) await run('INSERT INTO tasks (type, due_date, note, user_id, land_id, buyer_id, inquiry_id, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', t.type, day(b.next_date), note(b.result) ?? t.note, t.user_id, t.land_id, t.buyer_id, t.inquiry_id, u.id);
    return ok({ ok: true });
  }
  const user = 'user_id' in b ? await known('users', b.user_id) : t.user_id;
  if (user === undefined) return fail('That person no longer exists.');
  if ('due_date' in b && !day(b.due_date)) return fail('Choose a date.');
  await run('UPDATE tasks SET due_date = ?, due_time = ?, note = ?, user_id = ? WHERE id = ?', day(b.due_date) ?? t.due_date, 'due_time' in b ? time(b.due_time) : t.due_time, 'note' in b ? note(b.note) : t.note, user, t.id);
  return ok({ ok: true });
});

export const DELETE = route<P>(async (_req, { id }) => {
  await requireUser(...OFFICE);
  await run('DELETE FROM tasks WHERE id = ? AND done_at IS NULL', Number(id));
  return ok({ ok: true });
});
