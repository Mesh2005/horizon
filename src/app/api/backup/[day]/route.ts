import { openBackup } from '@/lib/backup';
import { fail, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';

export const dynamic = 'force-dynamic';
export const GET = route<{ day: string }>(async (_req, { day }) => {
  const u = await requireUser('admin');
  if (!u.super) return fail('Only the super admin can download a backup.', 403);
  const file = await openBackup(day);
  if (!file) return fail('This backup is not there any more.', 404);
  await logActivity(u.id, null, 'Downloaded a backup', day);
  return new Response(new Uint8Array(file), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="horizon-backup-${day}.xlsx"`, 'Cache-Control': 'no-store' } });
});
