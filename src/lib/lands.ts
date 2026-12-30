import 'server-only';
import { all, one, run } from './db';
import { clean, parseLKR, parseNum, priceCheck, today, totalPerches, sourceName } from './util';
import { storeChecks } from './legal';
import { mapsLink } from './maps-link';
import type { LandRow } from './types';

type FieldType = 'code' | 'text' | 'num' | 'lkr' | 'url' | 'list' | 'date' | 'long' | 'bool' | 'checks';

export const LAND_FIELDS: Record<string, FieldType> = {
  land_code: 'code', road_facing: 'text', perches: 'num', acres: 'num',
  price_per_perch: 'lkr', price_per_acre: 'lkr', total_price: 'lkr', negotiable: 'bool',
  property_type: 'text', deed_type: 'text', distance_km: 'num', town: 'text', city: 'text',
  owner_name: 'text', owner_phone: 'text', location: 'text', maps_link: 'url', selling_points: 'list',
  status: 'text', date_added: 'date', lead_source: 'text', notes: 'long',
  is_public: 'bool', public_title: 'text', public_description: 'long', legal_checks: 'checks',
};

export const LAND_LABELS: Record<string, string> = {
  land_code: 'Land ID', road_facing: 'Road', perches: 'Perches', acres: 'Acres', price_per_perch: 'Per perch price',
  price_per_acre: 'Per acre price', total_price: 'Total price', negotiable: 'Negotiable', property_type: 'Property type', deed_type: 'Deed type',
  distance_km: 'Distance', town: 'Town', city: 'City', owner_name: 'Owner name', owner_phone: 'Owner phone',
  location: 'Location', maps_link: 'Maps link', selling_points: 'Selling points', status: 'Status', date_added: 'Date added',
  lead_source: 'Lead source', notes: 'Notes', is_public: 'Show on website', public_title: 'Website title',
  public_description: 'Website description', legal_checks: 'Legal checks',
};

export type LandInput = Record<string, string | number | null>;

/** Keeps only known land fields and converts each to the right type. */
export function sanitizeLand(b: Record<string, unknown>): LandInput {
  const out: LandInput = {};
  for (const [k, t] of Object.entries(LAND_FIELDS)) {
    if (!(k in b)) continue;
    const v = b[k];
    switch (t) {
      case 'num': out[k] = parseNum(v); break;
      case 'lkr': out[k] = parseLKR(v); break;
      case 'bool': out[k] = v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0; break;
      case 'url': out[k] = mapsLink(v); break;
      case 'checks': out[k] = storeChecks(v); break;
      case 'long': out[k] = clean(v, 5000); break;
      case 'list': out[k] = Array.isArray(v) ? clean(v.map((x) => String(x).trim()).filter(Boolean).join(', '), 1000) : clean(v, 1000); break;
      case 'date': { const s = clean(v, 10); out[k] = s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null; break; }
      case 'code': { const s = clean(v, 30); out[k] = s ? s.toUpperCase() : null; break; }
      default: out[k] = k === 'lead_source' ? sourceName(clean(v)) || null : clean(v);
    }
  }
  return out;
}

export async function nextLandCode(): Promise<string> {
  let max = 0;
  for (const r of await all<{ land_code: string }>("SELECT land_code FROM lands WHERE land_code LIKE 'L%'")) {
    const n = parseInt(r.land_code.slice(1), 10); if (n > max) max = n;
  }
  return 'L' + String(max + 1).padStart(3, '0');
}

export async function logActivity(userId: number | null | undefined, landId: number | null | undefined, action: string, details?: string | null) {
  await run('INSERT INTO activity (user_id, land_id, action, details) VALUES (?, ?, ?, ?)',
    userId ?? null, landId ?? null, action, details ? String(details).slice(0, 2000) : null);
}

export async function insertLand(data: LandInput, userId: number | null | undefined): Promise<number> {
  const d: LandInput = { ...data };
  const auto = !d.land_code;
  if (auto) d.land_code = await nextLandCode();
  if (!d.status) d.status = 'New lead';
  if (!d.date_added) d.date_added = today();
  d.total_perches = totalPerches(d.perches as number | null, d.acres as number | null);
  d.created_by = userId ?? null;
  d.updated_by = userId ?? null;
  const keys = Object.keys(d);
  const save = async () => (await run(`INSERT INTO lands (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`, ...keys.map((k) => d[k] ?? null))).id;
  for (let left = 4; ; left--) {
    try { return await save(); } catch (e) {
      // Someone else took this Land ID a moment ago: use the next one
      if (!auto || !left || !/unique/i.test((e as Error).message)) throw e;
      d.land_code = await nextLandCode();
    }
  }
}

export const codeTaken = async (code: string | number | null | undefined, exceptId = 0) =>
  Boolean(code && await one('SELECT id FROM lands WHERE land_code = ? AND id != ?', String(code), exceptId));

export const LIST_SQL = `SELECT l.*,
  (SELECT COUNT(*) FROM photos p WHERE p.land_id = l.id AND p.kind = 'property') AS photo_count,
  (SELECT COUNT(*) FROM photos p WHERE p.land_id = l.id AND p.kind = 'deed') AS deed_count,
  (SELECT COUNT(*) FROM visits v WHERE v.land_id = l.id) AS visit_count,
  (SELECT MAX(visit_date) FROM visits v WHERE v.land_id = l.id) AS last_visit,
  (SELECT id FROM photos p WHERE p.land_id = l.id AND p.kind = 'property' ORDER BY is_cover DESC, sort, id LIMIT 1) AS cover_id,
  (SELECT MAX(t) FROM (SELECT MAX(a.created_at) AS t FROM activity a WHERE a.land_id = l.id UNION ALL SELECT MAX(v.created_at) FROM visits v WHERE v.land_id = l.id
    UNION ALL SELECT MAX(COALESCE(k.done_at, k.created_at)) FROM tasks k WHERE k.land_id = l.id) last) AS last_action,
  cu.name AS created_by_name, uu.name AS updated_by_name
  FROM lands l LEFT JOIN users cu ON cu.id = l.created_by LEFT JOIN users uu ON uu.id = l.updated_by`;

export const withCheck = <T extends Omit<LandRow, 'price_check'>>(l: T): T & Pick<LandRow, 'price_check'> => ({ ...l, price_check: priceCheck(l) });
