import crypto from 'node:crypto';
import { all, one, run } from '@/lib/db';
import { removePhoto, savePhoto } from '@/lib/files';
import { fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { clean } from '@/lib/util';
import type { LandDocument } from '@/lib/types';

type P = { id: string };
const EXT: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'application/pdf': '.pdf' };
const KINDS: Record<string, string> = { deed: 'deed', plan: 'survey plan', owner_id: "owner's ID", other: 'other paper' };
export const dynamic = 'force-dynamic';

/** Everyone in the office sees that the owner's ID is there. Only the super admin can open it. */
export const GET = route<P>(async (_req, { id }) => {
  const u = await requireUser(...OFFICE);
  const rows = await all<Omit<LandDocument, 'locked'>>('SELECT d.*, u.name AS uploaded_by_name FROM documents d LEFT JOIN users u ON u.id = d.uploaded_by WHERE d.land_id = ? ORDER BY d.id', Number(id));
  return ok(rows.map(({ filename, ...d }) => { const locked = d.kind === 'owner_id' && !u.super; return { ...d, locked, filename: filename.endsWith('.pdf') ? 'pdf' : 'image', original_name: locked ? null : d.original_name }; }));
});

export const POST = route<P>(async (req, { id }) => {
  const u = await requireUser(...OFFICE);
  const l = await one<{ id: number }>('SELECT id FROM lands WHERE id = ?', Number(id));
  if (!l) return fail('Land not found.', 404);
  let form: FormData;
  try { form = await req.formData(); } catch { return fail('Upload failed. Please try again.'); }
  const f = form.get('file'), kind = String(form.get('kind'));
  if (!(kind in KINDS)) return fail('Choose what kind of paper this is.');
  if (!(f instanceof File) || !EXT[f.type]) return fail('Use a PDF, JPG, PNG or WEBP file.');
  if (f.size > 15 * 1024 * 1024) return fail('This file is too large.');
  const data = Buffer.from(await f.arrayBuffer());
  if (f.type === 'application/pdf' && !data.subarray(0, 1024).includes('%PDF-')) return fail('This is not a real PDF file.');
  const name = crypto.randomBytes(16).toString('hex') + EXT[f.type];
  await savePhoto(name, data);
  try { await run('INSERT INTO documents (land_id, kind, filename, original_name, uploaded_by) VALUES (?, ?, ?, ?, ?)', l.id, kind, name, clean(f.name, 200), u.id); }
  catch (e) { await removePhoto(name); throw e; }
  await logActivity(u.id, l.id, 'Added document', KINDS[kind]);
  return ok({ ok: true });
});
