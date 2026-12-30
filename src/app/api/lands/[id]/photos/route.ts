import crypto from 'node:crypto';
import { one, run, tx } from '@/lib/db';
import { removePhoto, savePhoto } from '@/lib/files';
import { fail, ok, requireUser, route } from '@/lib/http';
import { rememberSent, sentBefore } from '@/lib/keep';
import { logActivity } from '@/lib/lands';
import { clean, parseNum } from '@/lib/util';

const MIME_EXT: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/heic': '.heic', 'image/heif': '.heif' };
const MAX = 15 * 1024 * 1024;

export const POST = route<{ id: string }>(async (req, { id }) => {
  const u = await requireUser();
  const l = await one<{ id: number }>('SELECT id FROM lands WHERE id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  let form: FormData;
  try { form = await req.formData(); } catch { return fail('Upload failed. Please try again.'); }
  const sent = await sentBefore(form.get('key')); // the phone lost the answer and sends the same photo again
  if (sent.id) return ok({ ok: true, ids: [sent.id] });
  const files = form.getAll('files').filter((f): f is File => f instanceof File && Boolean(MIME_EXT[f.type]));
  if (!files.length) return fail('No photos received. Use JPG, PNG or WEBP images.');
  if (files.length > 40) return fail('Up to 40 photos at a time.');
  if (files.some((f) => f.size > MAX)) return fail('A photo is too large (max 15 MB).');
  const kind = form.get('kind') === 'deed' ? 'deed' : 'property';
  let visitId = parseNum(form.get('visit_id'));
  if (visitId && !await one('SELECT id FROM visits WHERE id = ? AND land_id = ?', visitId, l.id)) visitId = null;

  const named = files.map((f) => ({ f, name: crypto.randomBytes(16).toString('hex') + MIME_EXT[f.type], original: clean(f.name, 200) }));
  let ids: number[];
  try {
    // Three at a time: quick, without filling the memory
    for (let i = 0; i < named.length; i += 3) await Promise.all(named.slice(i, i + 3).map(async (s) => savePhoto(s.name, Buffer.from(await s.f.arrayBuffer()))));
    ids = await tx(async () => {
      const hasCover = await one("SELECT 1 FROM photos WHERE land_id = ? AND kind = 'property' AND is_cover = 1", l.id);
      const last = (await one<{ m: number }>('SELECT COALESCE(MAX(sort), 0) AS m FROM photos WHERE land_id = ?', l.id))!.m; // once arranged, new photos go to the end
      const out: number[] = [];
      for (const [i, s] of named.entries()) out.push((await run(`INSERT INTO photos (land_id, visit_id, kind, filename, original_name, show_public, is_cover, uploaded_by, sort)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, l.id, visitId, kind, s.name, s.original, kind === 'property' ? 1 : 0, kind === 'property' && !hasCover && i === 0 ? 1 : 0, u.id, last ? last + 1 + i : 0)).id);
      return out;
    });
  } catch (e) { await Promise.all(named.map((s) => removePhoto(s.name))); throw e; }
  await rememberSent(sent.key, ids[0]);
  await logActivity(u.id, l.id, kind === 'deed' ? 'Added deed photos' : 'Added photos', `${files.length} photo(s)`);
  return ok({ ok: true, ids });
});
