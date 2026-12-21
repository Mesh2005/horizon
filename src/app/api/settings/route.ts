import { getMapKey, run, getSettings } from '@/lib/db';
import { body, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { clean } from '@/lib/util';

const KEYS = ['company_name', 'tagline', 'phone', 'whatsapp', 'email', 'address', 'facebook', 'google_maps_key'];
export const dynamic = 'force-dynamic';

export const GET = route(async () => { await requireUser('admin'); return ok({ ...(await getSettings()), google_maps_key: await getMapKey() }); });

export const PUT = route(async (req) => {
  const u = await requireUser('admin');
  const b = await body(req);
  for (const k of KEYS) if (k in b) await run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', k, clean(b[k], 300) || '');
  await logActivity(u.id, null, 'google_maps_key' in b ? 'Updated map settings' : 'Updated website settings');
  return ok({ ok: true });
});
