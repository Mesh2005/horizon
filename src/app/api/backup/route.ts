import { dayBackups, makeBackup } from '@/lib/backup';
import { fail, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { todayLK } from '@/lib/util';

export const dynamic = 'force-dynamic';

/** The automatic backups that are kept. */
export const GET = route(async () => {
  if (!(await requireUser('admin')).super) return fail('Only the super admin can see the backups.', 403);
  return ok(await dayBackups());
});

/** Everything in the system in one Excel file, as it is now. */
export const POST = route(async () => {
  const u = await requireUser('admin');
  if (!u.super) return fail('Only the super admin can download the full backup.', 403);
  const file = await makeBackup();
  await logActivity(u.id, null, 'Downloaded a full backup');
  return excel(file, todayLK());
});

const excel = (file: Buffer, day: string) => new Response(new Uint8Array(file), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="horizon-backup-${day}.xlsx"`, 'Cache-Control': 'no-store' } });
