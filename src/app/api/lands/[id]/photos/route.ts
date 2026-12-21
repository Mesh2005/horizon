import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { db, one, tx, UPLOAD_DIR } from '@/lib/db';
import { fail, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { clean, parseNum } from '@/lib/util';

const MIME_EXT: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/heic': '.heic', 'image/heif': '.heif' };
const MAX = 15 * 1024 * 1024;

export const POST = route<{ id: string }>(async (req, { id }) => {
  const u = await requireUser();
  const l = one<{ id: number }>('SELECT id FROM lands WHERE id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  let form: FormData;
  try { form = await req.formData(); } catch { return fail('Upload failed. Please try again.'); }
  const files = form.getAll('files').filter((f): f is File => f instanceof File && Boolean(MIME_EXT[f.type]));
  if (!files.length) return fail('No photos received. Use JPG, PNG or WEBP images.');
  if (files.length > 40) return fail('Up to 40 photos at a time.');
  if (files.some((f) => f.size > MAX)) return fail('A photo is too large (max 15 MB).');
  const kind = form.get('kind') === 'deed' ? 'deed' : 'property';
  let visitId = parseNum(form.get('visit_id'));
  if (visitId && !one('SELECT id FROM visits WHERE id = ? AND land_id = ?', visitId, l.id)) visitId = null;

  const saved: { name: string; original: string | null }[] = [];
  for (const f of files) {
    const name = crypto.randomBytes(16).toString('hex') + MIME_EXT[f.type];
    await fs.writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await f.arrayBuffer()));
    saved.push({ name, original: clean(f.name, 200) });
  }
  const ids = tx(() => {
    const hasCover = one("SELECT 1 FROM photos WHERE land_id = ? AND kind = 'property' AND is_cover = 1", l.id);
    const ins = db.prepare(`INSERT INTO photos (land_id, visit_id, kind, filename, original_name, show_public, is_cover, uploaded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    return saved.map((s, i) => Number(ins.run(l.id, visitId, kind, s.name, s.original,
      kind === 'property' ? 1 : 0, kind === 'property' && !hasCover && i === 0 ? 1 : 0, u.id).lastInsertRowid));
  });
  logActivity(u.id, l.id, kind === 'deed' ? 'Added deed photos' : 'Added photos', `${files.length} photo(s)`);
  return ok({ ok: true, ids });
});
