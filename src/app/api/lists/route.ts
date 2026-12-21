import { getLists, LIST_NAMES, one, run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { clean } from '@/lib/util';
import type { ListName } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async () => { await requireUser(); return ok(await getLists()); });

export const POST = route(async (req) => {
  await requireUser(...OFFICE);
  const b = await body(req);
  const name = LIST_NAMES.includes(b.list_name as ListName) ? String(b.list_name) : null;
  const value = clean(b.value, 60);
  if (!name || !value) return fail('Enter a value.');
  const max = (await one<{ m: number }>('SELECT COALESCE(MAX(sort), 0) AS m FROM lists WHERE list_name = ?', name))!.m;
  await run('INSERT INTO lists (list_name, value, sort) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', name, value, max + 1);
  return ok({ ok: true, lists: await getLists() });
});
