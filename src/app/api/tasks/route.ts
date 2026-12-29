import { run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { day, getTasks, known, note, time } from '@/lib/office';
import { addDays, todayLK } from '@/lib/util';

export const dynamic = 'force-dynamic';

export const GET = route(async () => ok(await getTasks(await requireUser(), addDays(todayLK(), -100))));

/** A reminder for later, or with `done` a call that was just made. */
export const POST = route(async (req) => {
  const u = await requireUser(...OFFICE), b = await body(req);
  const type = b.type === 'visit' ? 'visit' : 'call', done = type === 'call' && !!b.done, due = done ? todayLK() : day(b.due_date);
  if (!due) return fail('Choose a date.');
  const [user, land, buyer, inquiry] = await Promise.all([known('users', b.user_id), known('lands', b.land_id), known('buyers', b.buyer_id), known('inquiries', b.inquiry_id)]);
  if ([user, land, buyer, inquiry].includes(undefined)) return fail('That person or land no longer exists. Reload the page.');
  if (type === 'visit' && !land) return fail('Choose the land to visit.');
  if (!land && !buyer && !inquiry && !note(b.note)) return fail('Write what this reminder is about.');
  const r = await run(`INSERT INTO tasks (type, due_date, due_time, note, user_id, land_id, buyer_id, inquiry_id, created_by${done ? ', done_at, done_by, result' : ''})
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?${done ? ", datetime('now'), ?, ?" : ''})`, type, due, time(b.due_time), done ? null : note(b.note), user ?? u.id, land ?? null, buyer ?? null, inquiry ?? null, u.id, ...(done ? [u.id, note(b.note)] : []));
  return ok({ ok: true, id: r.id });
});
