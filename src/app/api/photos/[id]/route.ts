import path from 'node:path';
import fs from 'node:fs';
import { one, run, tx, UPLOAD_DIR } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import type { Photo } from '@/lib/types';

type P = { id: string };

export const PATCH = route<P>(async (req, { id }) => {
  await requireUser(...OFFICE);
  const p = one<Photo>('SELECT * FROM photos WHERE id = ?', Number(id));
  if (!p) return fail('Photo not found.', 404);
  const b = await body(req);
  if ('show_public' in b && p.kind === 'property') run('UPDATE photos SET show_public = ? WHERE id = ?', b.show_public ? 1 : 0, p.id);
  if (b.is_cover && p.kind === 'property') {
    tx(() => {
      run('UPDATE photos SET is_cover = 0 WHERE land_id = ?', p.land_id);
      run('UPDATE photos SET is_cover = 1, show_public = 1 WHERE id = ?', p.id);
    });
  }
  return ok({ ok: true });
});

export const DELETE = route<P>(async (_req, { id }) => {
  const u = await requireUser();
  const p = one<Photo>('SELECT * FROM photos WHERE id = ?', Number(id));
  if (!p) return fail('Photo not found.', 404);
  const ownRecent = p.uploaded_by === u.id && Date.now() - Date.parse(p.created_at.replace(' ', 'T') + 'Z') < 86400000;
  if (!OFFICE.includes(u.role) && !ownRecent) return fail('Only the office can delete this photo.', 403);
  run('DELETE FROM photos WHERE id = ?', p.id);
  fs.rm(path.join(UPLOAD_DIR, path.basename(p.filename)), { force: true }, () => {});
  logActivity(u.id, p.land_id, 'Deleted photo', p.kind);
  return ok({ ok: true });
});
