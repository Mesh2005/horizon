import { all, one } from '@/lib/db';
import { body, fail, ok, requireUser, route } from '@/lib/http';
import { codeTaken, insertLand, LIST_SQL, logActivity, sanitizeLand, withCheck } from '@/lib/lands';
import { hideOwner } from '@/lib/owner';
import { locateLand } from '@/lib/locate';
import { findMatches } from '@/lib/alerts';
import type { LandRow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  const u = await requireUser();
  return ok((await all<Omit<LandRow, 'price_check'>>(LIST_SQL + ' ORDER BY l.id DESC')).map((l) => withCheck(hideOwner(u, l))));
});

export const POST = route(async (req) => {
  const u = await requireUser();
  const data = sanitizeLand(await body(req));
  if (u.role === 'field') { delete data.is_public; delete data.public_title; delete data.public_description; delete data.legal_checks; data.status = 'New lead'; }
  if (!data.negotiable) delete data.negotiable; // "no" is what a new land starts with
  if (!data.owner_phone && !data.owner_name && !data.location && !data.town) return fail('Enter at least the owner phone, name, or the location.');
  if (await codeTaken(data.land_code)) return fail(`Land ID ${data.land_code} is already used.`);
  const id = await insertLand(data, u.id);
  const code = (await one<{ land_code: string }>('SELECT land_code FROM lands WHERE id = ?', id))!.land_code;
  await logActivity(u.id, id, 'Added land', code);
  await Promise.all([data.maps_link ? locateLand(id) : null, findMatches({ land: id })]);
  return ok({ ok: true, id, land_code: code });
});
