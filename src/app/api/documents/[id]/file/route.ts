import { one } from '@/lib/db';
import { photo } from '@/lib/files';
import { fail, OFFICE, requireUser, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

/** Opens a private paper. It is never kept in the browser, so it is gone after logging out. */
export const GET = route<{ id: string }>(async (_req, { id }) => {
  const u = await requireUser(...OFFICE);
  const d = await one<{ kind: string; filename: string }>('SELECT kind, filename FROM documents WHERE id = ?', Number(id));
  if (!d) return fail('Document not found.', 404);
  if (d.kind === 'owner_id' && !u.super) return fail("Only the super admin can open the owner's ID.", 403);
  const file = await photo(d.filename);
  if (!file) return fail('The file is missing.', 404);
  return new Response(new Uint8Array(file.data), { headers: { 'Content-Type': file.type, 'Cache-Control': 'private, no-store', 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff' } });
});
