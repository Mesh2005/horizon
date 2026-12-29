import { all } from '@/lib/db';
import { OFFICE, ok, requireUser, route } from '@/lib/http';

export const dynamic = 'force-dynamic';

/** The people a call or visit can be given to. */
export const GET = route(async () => {
  await requireUser(...OFFICE);
  return ok(await all("SELECT id, name, role FROM users WHERE active = 1 AND role != 'partner' ORDER BY name"));
});
