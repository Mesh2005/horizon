import { all } from '@/lib/db';
import { body, ok, requireUser, route } from '@/lib/http';
import { phoneKey, phones } from '@/lib/util';

/** Is there already a land with this owner phone? Only the super admin is told which, because owners are private. */
export const POST = route(async (req) => {
  const u = await requireUser(), b = await body(req);
  const want = phones(String(b.phone ?? '').slice(0, 200)).map(phoneKey).filter((x) => x.length === 9);
  if (!want.length) return ok({ found: 0, lands: [] });
  const rows = (await all<{ id: number; land_code: string; town: string | null; owner_phone: string }>('SELECT id, land_code, town, owner_phone FROM lands WHERE owner_phone IS NOT NULL ORDER BY id'))
    .filter((l) => l.id !== Number(b.except) && phones(l.owner_phone).some((p) => want.includes(phoneKey(p))));
  return ok({ found: rows.length, lands: u.super ? rows.slice(0, 5).map(({ id, land_code, town }) => ({ id, land_code, town })) : [] });
});
