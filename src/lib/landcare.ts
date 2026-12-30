// What a land still needs, how long nobody worked on it, and a first text for the website.
import { CLOSED_STATUSES, sizeLabel, splitList, titleCase } from './util';
import type { Land, LandRow } from './types';

export const SLOW_DAYS = 30;
export type Need = 'town' | 'road_facing' | 'size' | 'price' | 'property_type' | 'deed_type' | 'photos' | 'public_description';
export const NEED_NAMES: Record<Need, string> = { town: 'Town', road_facing: 'Road', size: 'Size', price: 'Price', property_type: 'Property type', deed_type: 'Deed type', photos: 'Photos', public_description: 'Website description' };

type Facts = Pick<LandRow, 'town' | 'road_facing' | 'total_perches' | 'total_price' | 'property_type' | 'deed_type' | 'photo_count' | 'public_description'>;
export const needsOf = (l: Facts): Need[] => ([
  ['town', l.town], ['road_facing', l.road_facing], ['size', l.total_perches], ['price', l.total_price],
  ['property_type', l.property_type], ['deed_type', l.deed_type], ['photos', l.photo_count], ['public_description', l.public_description],
] as [Need, unknown][]).filter(([, has]) => !has).map(([k]) => k);

const dayOf = (t: string) => Date.parse(t.length > 10 ? t.replace(' ', 'T') + 'Z' : t + 'T00:00:00Z');
/** Full days since somebody last did something for this land. */
export const quietDays = (l: { last_action?: string | null; created_at: string }) => Math.max(0, Math.floor((Date.now() - dayOf(l.last_action || l.created_at)) / 86400_000));
export const isSlow = (l: { status: string; last_action?: string | null; created_at: string }) => !CLOSED_STATUSES.includes(l.status) && quietDays(l) >= SLOW_DAYS;

const PLAIN: Record<string, string> = { 'Near school': 'close to a school', 'Main road frontage': 'main road frontage', 'Tar road access': 'tar road access', Electricity: 'electricity', Water: 'water', 'Flat land': 'flat land', 'Corner plot': 'a corner plot', 'Near hospital': 'close to a hospital', 'Near town': 'close to town', 'Near bus route': 'close to a bus route', 'Clear deed': 'a clear deed', Fenced: 'a fence' };
const list = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]}`);

/** Made only from saved facts that visitors may see: never the owner, the exact place, the notes, or a price that can change later. */
export function describeLand(l: Pick<Land, 'land_code' | 'total_perches' | 'property_type' | 'town' | 'city' | 'road_facing' | 'distance_km' | 'selling_points' | 'deed_type'>): string {
  const size = l.total_perches ? sizeLabel(l.total_perches) : '', kind = l.property_type === 'With house' ? 'House' : l.property_type === 'With building' ? 'Building' : '';
  const town = titleCase(l.town).trim(), city = titleCase(l.city).trim();
  const place = town ? ` in ${town}${city && city.toLowerCase() !== town.toLowerCase() ? `, ${city}` : ''}` : city ? ` in ${city}` : '';
  const road = l.road_facing && !['Other', 'Out of Kurunegala'].includes(l.road_facing) ? l.road_facing : '', far = l.distance_km ? `${l.distance_km} km from Kurunegala` : '';
  const points = splitList(l.selling_points).map((p) => PLAIN[p] ?? p.toLowerCase());
  return [
    `${kind ? `${kind} for sale${place}${size ? `, on ${size} of land` : ''}` : `${size ? `${size} of land` : 'Land'} for sale${place}`}.`,
    road && far ? `It faces ${road} and is ${far}.` : road ? `It faces ${road}.` : far ? `It is ${far}.` : '',
    points.length ? `This property has ${list(points)}.` : '',
    l.deed_type && l.deed_type !== 'Other / not sure' ? `Deed type: ${l.deed_type}.` : '',
    `Call us to arrange a visit and mention ${l.land_code}.`,
  ].filter(Boolean).join(' ');
}
