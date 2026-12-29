import 'server-only';
import { all } from './db';
import { CLOSED_STATUSES, splitList, titleCase } from './util';
import type { Land, PublicLand } from './types';

function autoTitle(l: Land): string {
  const size = l.total_perches ? (l.total_perches >= 160 ? `${+(l.total_perches / 160).toFixed(2)} Acre` : `${+l.total_perches} Perch`) : '';
  const kind = l.property_type === 'With house' ? 'House & Land' : l.property_type === 'With building' ? 'Building & Land' : 'Land';
  const road = l.road_facing && l.road_facing !== 'Other' && l.road_facing !== 'Out of Kurunegala' ? l.road_facing : null;
  const place = [l.town, road].filter(Boolean).map(titleCase).join(', ');
  return `${size} ${kind}${place ? ' — ' + place : ''}`.trim();
}

/** The only shape the public ever sees: no owner, phone, exact location, notes or deed photos. */
export function toPublic(l: Land, photoIds: number[]): PublicLand {
  return {
    code: l.land_code,
    title: l.public_title || autoTitle(l),
    description: l.public_description || '',
    road: l.road_facing,
    town: l.town ? titleCase(l.town) : null,
    city: l.city ? titleCase(l.city) : null,
    perches: l.total_perches,
    price_per_perch: l.price_per_perch,
    total_price: l.total_price,
    property_type: l.property_type,
    deed_type: l.deed_type,
    distance_km: l.distance_km,
    selling_points: splitList(l.selling_points),
    status: ['Negotiating', 'Reserved'].includes(l.status) ? 'Under offer' : 'Available',
    photos: photoIds.map((id) => `/media/${id}`),
  };
}

const WHERE = `is_public = 1 AND status NOT IN (${CLOSED_STATUSES.map(() => '?').join(',')})`;
async function withPhotos(lands: Land[]): Promise<PublicLand[]> {
  if (!lands.length) return [];
  const ids = new Map<number, number[]>(lands.map((l) => [l.id, []]));
  for (const p of await all<{ id: number; land_id: number }>(`SELECT id, land_id FROM photos WHERE kind = 'property' AND show_public = 1
    AND land_id IN (${lands.map(() => '?').join(',')}) ORDER BY is_cover DESC, sort, id`, ...lands.map((l) => l.id))) ids.get(p.land_id)!.push(p.id);
  return lands.map((l) => toPublic(l, ids.get(l.id)!));
}

export const publicLands = async () => withPhotos(await all<Land>(`SELECT * FROM lands WHERE ${WHERE} ORDER BY updated_at DESC`, ...CLOSED_STATUSES));

export async function publicLand(code: string): Promise<PublicLand | null> {
  return (await withPhotos(await all<Land>(`SELECT * FROM lands WHERE land_code = ? AND ${WHERE}`, code.toUpperCase(), ...CLOSED_STATUSES)))[0] ?? null;
}

export async function publicStats() {
  return (await all<{ listed: number; inventory: number; sold: number }>(`SELECT
    (SELECT COUNT(*) FROM lands WHERE is_public = 1 AND status NOT IN ('Sold','Dropped')) AS listed,
    (SELECT COUNT(*) FROM lands) AS inventory,
    (SELECT COUNT(*) FROM lands WHERE status = 'Sold') AS sold`))[0];
}
