import { all, one, run } from '@/lib/db';
import { removePhoto } from '@/lib/files';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { codeTaken, LAND_LABELS, LIST_SQL, logActivity, sanitizeLand, withCheck } from '@/lib/lands';
import { locatePending } from '@/lib/locate';
import { totalPerches } from '@/lib/util';
import type { Activity, Land, LandRow, Photo, Visit } from '@/lib/types';

type P = { id: string };
export const dynamic = 'force-dynamic';

export const GET = route<P>(async (_req, { id }) => {
  const u = await requireUser();
  const l = await one<Omit<LandRow, 'price_check'>>(LIST_SQL + ' WHERE l.id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  const [photos, visits, activity] = await Promise.all([all<Photo>(`SELECT p.*, u.name AS uploaded_by_name FROM photos p LEFT JOIN users u ON u.id = p.uploaded_by
    WHERE p.land_id = ? ORDER BY p.is_cover DESC, p.id DESC`, l.id),
    all<Visit>(`SELECT v.*, u.name AS user_name FROM visits v LEFT JOIN users u ON u.id = v.user_id
    WHERE v.land_id = ? ORDER BY v.visit_date DESC, v.id DESC`, l.id),
    u.role === 'field' ? [] : all<Activity>(`SELECT a.*, u.name AS user_name FROM activity a
    LEFT JOIN users u ON u.id = a.user_id WHERE a.land_id = ? ORDER BY a.id DESC LIMIT 50`, l.id)]);
  return ok({ ...withCheck(l), photos, visits, activity });
});

export const PUT = route<P>(async (req, { id }) => {
  const u = await requireUser(...OFFICE);
  const old = await one<Land>('SELECT * FROM lands WHERE id = ?', Number(id));
  if (!old) return fail('Land not found.', 404);
  const data = sanitizeLand(await body(req));
  if ('land_code' in data && !data.land_code) delete data.land_code;
  if (await codeTaken(data.land_code, old.id)) return fail(`Land ID ${data.land_code} is already used.`);
  if ('status' in data && !data.status) delete data.status;
  const prev = old as unknown as Record<string, unknown>;
  const changed = Object.keys(data).filter((k) => (data[k] ?? null) !== (prev[k] ?? null));
  if (!changed.length) return ok({ ok: true, changed: [] });
  const merged = { ...prev, ...data } as Record<string, number | null>;
  data.total_perches = totalPerches(merged.perches, merged.acres);
  data.updated_by = u.id;
  const keys = Object.keys(data);
  await run(`UPDATE lands SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`, ...keys.map((k) => data[k] ?? null), old.id);
  const details = changed.map((k) => {
    if (k === 'notes' || k === 'public_description') return `${LAND_LABELS[k]} edited`;
    const fmt = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : k === 'is_public' ? (v ? 'Yes' : 'No') : String(v));
    return `${LAND_LABELS[k] || k}: ${fmt(prev[k])} → ${fmt(data[k])}`;
  }).join('; ');
  await logActivity(u.id, old.id, 'Updated land', details);
  if (changed.includes('maps_link')) await locatePending(old.id);
  return ok({ ok: true, changed });
});

export const DELETE = route<P>(async (_req, { id }) => {
  const u = await requireUser('admin');
  const l = await one<{ id: number; land_code: string }>('SELECT id, land_code FROM lands WHERE id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  const files = await all<{ filename: string }>('SELECT filename FROM photos WHERE land_id = ?', l.id);
  await run('DELETE FROM lands WHERE id = ?', l.id);
  await Promise.all(files.map((f) => removePhoto(f.filename)));
  await logActivity(u.id, null, 'Deleted land', l.land_code);
  return ok({ ok: true });
});
