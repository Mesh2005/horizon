import { db, getMapKey, getSettings } from '@/lib/db';
import { body, ok, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { clean } from '@/lib/util';

const KEYS = ['company_name', 'tagline', 'phone', 'whatsapp', 'email', 'address', 'facebook', 'google_maps_key'];
export const dynamic = 'force-dynamic';

export const GET = route(async () => { await requireUser('admin'); return ok({ ...getSettings(), google_maps_key: getMapKey() }); });

export const PUT = route(async (req) => {
  const u = await requireUser('admin');
  const b = await body(req);
  const up = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const k of KEYS) if (k in b) up.run(k, clean(b[k], 300) || '');
  logActivity(u.id, null, 'google_maps_key' in b ? 'Updated map settings' : 'Updated website settings');
  return ok({ ok: true });
});
