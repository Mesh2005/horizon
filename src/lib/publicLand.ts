import 'server-only';
import crypto from 'node:crypto';
import { cache } from 'react';
import { all, getSettings } from './db';
import { CLOSED_STATUSES, partnerSees, sizeLabel, splitList, titleCase } from './util';
import { publicChecks } from './legal';
import { takePhones } from './owner';
import type { Land, PublicLand } from './types';

function autoTitle(l: Land): string {
  const size = sizeLabel(l.total_perches, true).replace(/^1 (acre|perche)s$/, (_, w) => (w === 'acre' ? '1 acre' : '1 perch'));
  const road = l.road_facing && l.road_facing !== 'Other' && l.road_facing !== 'Out of Kurunegala' ? l.road_facing : null;
  const place = l.town ? ` in ${titleCase(l.town)}` : road ? ` on ${road}` : '';
  const kind = l.property_type === 'With house' ? 'House' : l.property_type === 'With building' ? 'Building' : null;
  return kind ? `${kind}${size && ` on ${size}`}${place}` : `${size ? `${size} of land` : 'Land'}${place}`;
}

/** Two decimals is a square of about 1.1 km, so the public map cannot give away the exact place. */
const areaOf = (l: Land) => (l.lat != null && l.lng != null ? { lat: +l.lat.toFixed(2), lng: +l.lng.toFixed(2) } : null);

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
    negotiable: !!l.negotiable,
    property_type: l.property_type,
    deed_type: l.deed_type,
    distance_km: l.distance_km,
    selling_points: splitList(l.selling_points),
    status: ['Negotiating', 'Reserved'].includes(l.status) ? 'Under offer' : 'Available',
    photos: photoIds.map((id) => `/media/${id}`),
    checks: publicChecks(l.legal_checks),
    area: areaOf(l),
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

/** cache(): the home page and its layout both need the lands, and read them once per visit. */
export const publicLands = cache(async () => withPhotos(await all<Land>(`SELECT * FROM lands WHERE ${WHERE} ORDER BY updated_at DESC`, ...CLOSED_STATUSES)));

export async function publicLand(code: string): Promise<PublicLand | null> {
  return (await withPhotos(await all<Land>(`SELECT * FROM lands WHERE land_code = ? AND ${WHERE}`, code.toUpperCase(), ...CLOSED_STATUSES)))[0] ?? null;
}

/** For partner firms: the verified lands that are still available (see partnerSees), also the ones that are not on the website. The same safe shape, without the area on the map. */
export async function partnerLands(): Promise<PublicLand[]> {
  return safeForOutside((await all<Land>('SELECT * FROM lands ORDER BY id DESC')).filter(partnerSees));
}
/** For lands that are not on the website: no area on the map, and no phone numbers that slipped into a text. */
export async function safeForOutside(lands: Land[]): Promise<PublicLand[]> {
  return (await withPhotos(lands)).map((l) => ({ ...l, title: takePhones(l.title).text!, description: takePhones(l.description).text!, area: null }));
}

export async function publicStats() {
  return (await all<{ listed: number; inventory: number; sold: number }>(`SELECT
    (SELECT COUNT(*) FROM lands WHERE is_public = 1 AND status NOT IN ('Sold','Dropped')) AS listed,
    (SELECT COUNT(*) FROM lands) AS inventory,
    (SELECT COUNT(*) FROM lands WHERE status = 'Sold') AS sold`))[0];
}

/** Changes whenever anything the public website shows changes: a land, a photo or the contact details. It is made only from what visitors can already see. */
export async function siteVersion(): Promise<string> {
  const shown = await Promise.all([publicLands(), getSettings()]);
  return crypto.createHash('sha256').update(JSON.stringify(shown)).digest('base64url').slice(0, 16);
}
