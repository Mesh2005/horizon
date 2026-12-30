// Scores how well a land fits a buyer's needs. Pure logic, no database.
import { CLOSED_STATUSES, splitList } from './util';
import type { Buyer, Land, MatchResult } from './types';

type B = Pick<Buyer, 'budget_min' | 'budget_max' | 'perches_min' | 'perches_max' | 'property_types' | 'areas' | 'max_distance_km' | 'must_have'>;
type L = Pick<Land, 'status' | 'total_price' | 'total_perches' | 'property_type' | 'road_facing' | 'town' | 'city' | 'location' | 'distance_km' | 'selling_points'>;

/** Returns null when the land clearly does not fit (closed, too expensive, wrong type). */
export function matchLand(b: B, l: L): MatchResult | null {
  if (CLOSED_STATUSES.includes(l.status)) return null;
  let score = 0, max = 0;
  const reasons: string[] = [], misses: string[] = [];

  const price = l.total_price;
  if (b.budget_max) {
    max += 30;
    if (price == null) misses.push('Price not known');
    else if (price <= b.budget_max && (!b.budget_min || price >= b.budget_min * 0.7)) { score += 30; reasons.push('Within budget'); }
    else if (price <= b.budget_max) { score += 20; reasons.push('Well under budget'); }
    else if (price <= b.budget_max * 1.1) { score += 12; reasons.push('Up to 10% over budget'); }
    else return null;
  }

  const tp = l.total_perches;
  if (b.perches_min || b.perches_max) {
    max += 20;
    const lo = b.perches_min || 0, hi = b.perches_max || Infinity;
    if (tp == null) misses.push('Size not known');
    else if (tp >= lo && tp <= hi) { score += 20; reasons.push('Size fits'); }
    else if (tp >= lo * 0.85 && tp <= hi * 1.15) { score += 8; reasons.push('Size close'); }
    else misses.push('Size outside range');
  }

  const types = splitList(b.property_types);
  if (types.length) {
    max += 15;
    if (l.property_type && types.includes(l.property_type)) { score += 15; reasons.push(l.property_type); }
    else if (l.property_type) return null;
    else misses.push('Property type not known');
  }

  const areas = splitList(b.areas).map((a) => a.toLowerCase());
  if (areas.length) {
    max += 20;
    const hay = [l.road_facing, l.town, l.city, l.location].filter(Boolean).join(' ').toLowerCase();
    const hit = areas.find((a) => hay.includes(a));
    if (hit) { score += 20; reasons.push('Preferred area: ' + hit.replace(/\b[a-z]/g, (c) => c.toUpperCase())); } else misses.push('Not in preferred areas');
  }

  if (b.max_distance_km) {
    max += 10;
    if (l.distance_km != null && l.distance_km <= b.max_distance_km) { score += 10; reasons.push(`${l.distance_km} km from Kurunegala`); }
    else misses.push(l.distance_km == null ? 'Distance not known' : 'Too far');
  }

  const want = splitList(b.must_have).map((x) => x.toLowerCase());
  if (want.length) {
    max += 15;
    const have = splitList(l.selling_points).map((x) => x.toLowerCase());
    const hit = want.filter((w) => have.includes(w));
    score += Math.round((15 * hit.length) / want.length);
    if (hit.length) reasons.push('Has ' + hit.join(', '));
    const miss = want.filter((w) => !have.includes(w));
    if (miss.length) misses.push('Missing ' + miss.join(', '));
  }

  return { pct: max ? Math.round((score / max) * 100) : 50, reasons, misses };
}
