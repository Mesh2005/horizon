// The legal checks on a land. Office staff record them, and the public page shows them.
export type CheckState = 'done' | 'open';
export interface PublicCheck { title: string; text: string; state: CheckState }

export const LEGAL_CHECKS = [
  { key: 'owner', title: 'Deed and owner', done: 'The seller is the owner named on the deed' },
  { key: 'history', title: 'Title history', done: 'Land registry records for the last 30 years' },
  { key: 'survey', title: 'Survey plan', done: 'The size and boundaries match the plan' },
  { key: 'claims', title: 'Loans and court cases', done: 'Nothing registered against the land' },
  { key: 'access', title: 'Road access', done: 'The right to use the road is in writing' },
  { key: 'limits', title: 'Street line and building limits', done: 'Certificate received from the local council' },
] as const;

/** Reads what is stored, e.g. {"owner":"done","survey":"open"}. Anything unknown is left out. */
export function readChecks(v: unknown): Record<string, CheckState> {
  let o: unknown = v;
  if (typeof v === 'string') { try { o = JSON.parse(v); } catch { return {}; } }
  if (!o || typeof o !== 'object') return {};
  const out: Record<string, CheckState> = {};
  for (const { key } of LEGAL_CHECKS) { const s = (o as Record<string, unknown>)[key]; if (s === 'done' || s === 'open') out[key] = s; }
  return out;
}

/** Always in the same order, so an unchanged list is never seen as a change. */
export const storeChecks = (v: unknown): string | null => { const c = readChecks(v); return Object.keys(c).length ? JSON.stringify(c) : null; };

export const checksInWords = (v: unknown) => {
  const c = readChecks(v);
  return LEGAL_CHECKS.filter((x) => c[x.key]).map((x) => `${x.title} ${c[x.key] === 'done' ? 'checked' : 'in progress'}`).join(', ') || 'none';
};

/** For buyers. Empty until at least one check is finished, so the page never promises work that has not been done. */
export function publicChecks(v: unknown): PublicCheck[] {
  const c = readChecks(v);
  if (!Object.values(c).includes('done')) return [];
  return LEGAL_CHECKS.filter((x) => c[x.key]).map((x) => ({ title: x.title, state: c[x.key], text: c[x.key] === 'done' ? x.done : 'We are still checking this' }));
}
