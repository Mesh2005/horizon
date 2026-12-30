import { parseLKR } from './util';
import type { Activity, PriceStep } from './types';

/** Reads the price changes of a land out of its history: "Total price: 9000000 → 8500000". */
export function priceSteps(l: { created_at: string; created_by_name?: string | null; total_price: number | null }, log: Pick<Activity, 'details' | 'created_at' | 'user_name'>[]): PriceStep[] {
  const out: PriceStep[] = [];
  for (const a of log) {
    const m = a.details?.match(/(?:^|; )Total price: (\S+) → ([^;\s]+)/); if (!m) continue;
    const [from, to] = [m[1], m[2]].map((x) => (x === '—' ? null : parseLKR(x)));
    if (!out.length && from != null) out.push({ at: l.created_at, by: l.created_by_name ?? null, price: from });
    out.push({ at: a.created_at, by: a.user_name ?? null, price: to });
  }
  if (!out.length && l.total_price != null) out.push({ at: l.created_at, by: l.created_by_name ?? null, price: l.total_price });
  return out;
}
