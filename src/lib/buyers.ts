import 'server-only';
import { all } from './db';
import { matchLand } from './matching';
import { clean, parseLKR, parseNum, priceCheck, sourceName, STAGES } from './util';
import type { Buyer, Land, LandRow, MatchResult } from './types';

/** The status decides about matching: only an active buyer is matched. It follows the stage. */
export const statusOf = (stage: string) => (stage === 'Bought' ? 'Bought' : stage === 'Lost' ? 'Closed' : 'Active');

export function sanitizeBuyer(b: Record<string, unknown>) {
  const stage = STAGES.includes(String(b.stage)) ? String(b.stage) : 'New';
  const list = (v: unknown) => (Array.isArray(v) ? v.join(', ') : v);
  return {
    name: clean(b.name, 100), phone: clean(b.phone, 40), email: clean(b.email, 120),
    budget_min: parseLKR(b.budget_min), budget_max: parseLKR(b.budget_max),
    perches_min: parseNum(b.perches_min), perches_max: parseNum(b.perches_max),
    property_types: clean(list(b.property_types), 200), areas: clean(b.areas, 300),
    max_distance_km: parseNum(b.max_distance_km), must_have: clean(list(b.must_have), 500),
    stage, status: statusOf(stage), source: sourceName(clean(b.source, 100)) || null, notes: clean(b.notes, 5000),
  };
}

export type BuyerMatch = MatchResult & { land: Land & { cover_id: number | null; price_check: LandRow['price_check'] } };

type MatchLand = Land & { cover_id: number | null };
export const landsToMatch = () => all<MatchLand>(`SELECT l.*, (SELECT id FROM photos p WHERE p.land_id = l.id AND p.kind = 'property'
  ORDER BY is_cover DESC, sort, id LIMIT 1) AS cover_id FROM lands l ORDER BY l.id`);

export function matchesFor(buyer: Buyer, lands: MatchLand[], limit = 30): BuyerMatch[] {
  const out: BuyerMatch[] = [];
  for (const l of lands) {
    const m = matchLand(buyer, l);
    if (m && m.pct >= 40) out.push({ ...m, land: { ...l, price_check: priceCheck(l) } });
  }
  return out.sort((a, b) => b.pct - a.pct).slice(0, limit);
}
