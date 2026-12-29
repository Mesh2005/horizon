import { all, getLists, run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { findMatches } from '@/lib/alerts';

/** Changes the status of several lands, or puts them on or off the website, in one step. */
export const POST = route(async (req) => {
  const u = await requireUser(...OFFICE), b = await body(req);
  const ids = Array.isArray(b.ids) ? [...new Set(b.ids.map(Number))].filter(Number.isInteger).slice(0, 500) : [];
  if (!ids.length) return fail('Select some lands first.');
  const status = 'status' in b ? String(b.status) : null, pub = 'is_public' in b ? (b.is_public ? 1 : 0) : null;
  if (status === null && pub === null) return fail('Nothing to change.');
  if (status !== null && !(await getLists()).status.some((x) => x.value === status)) return fail('Unknown status.');
  const field = status !== null ? 'status' : 'is_public', value = status ?? pub!;
  const lands = (await all<{ id: number; status: string; is_public: number }>(`SELECT id, status, is_public FROM lands WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids)).filter((l) => l[field] !== value);
  if (lands.length) {
    await run(`UPDATE lands SET ${field} = ?, updated_by = ?, updated_at = datetime('now') WHERE id IN (${lands.map(() => '?').join(',')})`, value, u.id, ...lands.map((l) => l.id));
    for (const l of lands) await logActivity(u.id, l.id, 'Updated land', field === 'status' ? `Status: ${l.status} → ${status}` : `Show on website: ${pub ? 'No → Yes' : 'Yes → No'}`);
    if (field === 'status') await findMatches();
  }
  return ok({ ok: true, changed: lands.length });
});
