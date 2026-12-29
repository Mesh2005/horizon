import { one, run } from '@/lib/db';
import { removePhoto } from '@/lib/files';
import { fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';

export const DELETE = route<{ id: string }>(async (_req, { id }) => {
  const u = await requireUser(...OFFICE);
  const d = await one<{ id: number; land_id: number; kind: string; filename: string }>('SELECT * FROM documents WHERE id = ?', Number(id));
  if (!d) return fail('This document was already removed.', 404);
  if (d.kind === 'owner_id' && !u.super) return fail("Only the super admin can remove the owner's ID.", 403);
  await run('DELETE FROM documents WHERE id = ?', d.id);
  await removePhoto(d.filename);
  await logActivity(u.id, d.land_id, 'Deleted document', d.kind === 'owner_id' ? "owner's ID" : d.kind);
  return ok({ ok: true });
});
