import { emptyOne, restore } from '@/lib/bin';
import { setLandStatus } from '@/lib/office';
import { fail, ok, requireUser, route } from '@/lib/http';

type P = { id: string };
/** Puts it back. */
export const POST = route<P>(async (_req, { id }) => {
  const u = await requireUser('admin'), r = await restore(u, id);
  if (r instanceof Response) return r;
  if (r.kind === 'sale') await setLandStatus(u, r.id, 'Sold', 'sale restored');
  return ok(r);
});
/** Deletes it for good, before its 30 days are over. */
export const DELETE = route<P>(async (_req, { id }) => {
  const u = await requireUser('admin');
  if (!u.super) return fail('Only the super admin can delete something for good.', 403);
  return await emptyOne(u, id) ? ok({ ok: true }) : fail('This is no longer in the recycle bin.', 404);
});
