import { endLogin } from '@/lib/auth';
import { fail, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';

export const DELETE = route<{ id: string }>(async (_req, { id }) => {
  const u = await requireUser('admin');
  if (!u.super) return fail('Only the super admin can log out a device.', 403);
  const name = await endLogin(id);
  if (!name) return fail('This device is already logged out.', 404);
  await logActivity(u.id, null, 'Logged out a device', name);
  return ok({ ok: true });
});
