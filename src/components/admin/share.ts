// The text about a land that staff send to a buyer. Never the owner, the exact place or the notes.
import { CLOSED_STATUSES, money, sizeLabel, titleCase } from '@/lib/util';
import type { Land } from '@/lib/types';

type L = Pick<Land, 'land_code' | 'total_perches' | 'property_type' | 'town' | 'road_facing' | 'total_price' | 'negotiable' | 'price_per_perch' | 'deed_type' | 'is_public' | 'status' | 'selling_points'>;
export function landTitle(l: L) {
  const kind = l.property_type === 'With house' ? 'House and land' : l.property_type === 'With building' ? 'Building and land' : 'Land';
  return `${kind} for sale${l.town ? ` in ${titleCase(l.town)}` : ''}`;
}
export function landText(l: L, name?: string) {
  const road = l.road_facing && !['Other', 'Out of Kurunegala'].includes(l.road_facing) ? l.road_facing : null;
  return [`Hello${name ? ' ' + name.split(' ')[0] : ''}, this may suit you:`, '', `*${landTitle(l)}*`,
    l.total_perches ? `Size: ${sizeLabel(l.total_perches, true)}` : '', l.total_price ? `Price: ${money(l.total_price)}${l.negotiable ? ' (negotiable)' : ''}` : '', l.price_per_perch ? `Per perch: ${money(l.price_per_perch)}` : '',
    road ? `Road: ${road}` : '', l.deed_type && l.deed_type !== 'Other / not sure' ? `Deed: ${l.deed_type}` : '', l.selling_points ? `Good to know: ${l.selling_points}` : '', `Ref: ${l.land_code}`,
    l.is_public && !CLOSED_STATUSES.includes(l.status) ? `\n${location.origin}/land/${encodeURIComponent(l.land_code)}` : '', '\nWould you like to visit it?'].filter((x, i) => x || i === 1).join('\n');
}
