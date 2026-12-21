import { getMapKey, run, getSettings } from '@/lib/db';
import { body, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { clean } from '@/lib/util';

const KEYS = ['company_name', 'tagline', 'phone', 'whatsapp', 'email', 'address', 'facebook', 'google_maps_key'];
export const dynamic = 'force-dynamic';

export const GET = route(async () => { await requireUser('admin'); const [s, key] = await Promise.all([getSettings(), getMapKey()]); return ok({ ...s, google_maps_key: key }); });

export const PUT = route(async (req) => {
  const u = await requireUser('admin');
  const b = await body(req);
  const keys = KEYS.filter((k) => k in b);
  if (!keys.length) return ok({ ok: true });
  await run(`INSERT INTO settings (key, value) VALUES ${keys.map(() => '(?, ?)').join(', ')} ON CONFLICT(key) DO UPDATE SET value = excluded.value`, ...keys.flatMap((k) => [k, clean(b[k], 300) || '']));
  await logActivity(u.id, null, 'google_maps_key' in b ? 'Updated map settings' : 'Updated website settings');
  return ok({ ok: true });
});
