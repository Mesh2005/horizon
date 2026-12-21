import { all, run } from '@/lib/db';
import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { landsToMatch, matchesFor, sanitizeBuyer } from '@/lib/buyers';
import { logActivity } from '@/lib/lands';
import { findMatches } from '@/lib/alerts';
import type { Buyer } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  await requireUser(...OFFICE);
  const [lands, buyers] = await Promise.all([landsToMatch(), all<Buyer>(`SELECT b.*, u.name AS created_by_name FROM buyers b LEFT JOIN users u ON u.id = b.created_by
    ORDER BY CASE b.status WHEN 'Active' THEN 0 ELSE 1 END, b.id DESC`)]);
  return ok(buyers.map((b) => ({ ...b, match_count: b.status === 'Active' ? matchesFor(b, lands, 500).filter((m) => m.pct >= 70).length : null })));
});

export const POST = route(async (req) => {
  const u = await requireUser(...OFFICE);
  const d = sanitizeBuyer(await body(req));
  if (!d.name) return fail('Enter the buyer name.');
  const keys = Object.keys(d) as (keyof typeof d)[];
  const r = await run(`INSERT INTO buyers (${keys.join(',')}, created_by) VALUES (${keys.map(() => '?').join(',')}, ?)`, ...keys.map((k) => d[k]), u.id);
  await Promise.all([logActivity(u.id, null, 'Added buyer', d.name), findMatches({ buyer: r.id })]);
  return ok({ ok: true, id: r.id });
});
