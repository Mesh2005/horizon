import 'server-only';
// Finds buyers and lands that fit each other and remembers every new pair, so the office gets a notification.
import { all, one, run } from './db';
import { matchLand } from './matching';
import { todayLK } from './util';
import type { Alerts, Buyer, InquiryAlert, Land, MatchAlert, SessionUser } from './types';

/** From this score a match is worth a notification. The buyers list counts "strong matches" from the same score. */
const GOOD = 70;
/** Only a change to one of these can make a land fit other buyers. */
export const MATCH_FIELDS = ['status', 'total_price', 'perches', 'acres', 'property_type', 'road_facing', 'town', 'city', 'location', 'distance_km', 'selling_points'];

const noTable = (e: unknown) => (e as { code?: string } | null)?.code === '42P01';

/**
 * Checks one land against all active buyers, one buyer against all lands, or everything (after an import).
 * Pairs that no longer fit are removed. It never stops the saving that called it.
 */
export async function findMatches(only: { land?: number; buyer?: number } = {}): Promise<void> {
  try {
    const where = only.land ? 'WHERE land_id = ?' : only.buyer ? 'WHERE buyer_id = ?' : '', id = only.land ?? only.buyer;
    const [lands, buyers, known] = await Promise.all([
      only.land ? all<Land>('SELECT * FROM lands WHERE id = ?', only.land) : all<Land>('SELECT * FROM lands'),
      only.buyer ? all<Buyer>("SELECT * FROM buyers WHERE status = 'Active' AND id = ?", only.buyer) : all<Buyer>("SELECT * FROM buyers WHERE status = 'Active'"),
      all<{ id: number; land_id: number; buyer_id: number; pct: number }>(`SELECT id, land_id, buyer_id, pct FROM match_alerts ${where}`, ...(id ? [id] : [])),
    ]);
    const fits = new Map<string, [number, number, number]>();
    for (const b of buyers) for (const l of lands) { const m = matchLand(b, l); if (m && m.pct >= GOOD) fits.set(`${l.id}:${b.id}`, [l.id, b.id, m.pct]); }
    const gone: number[] = [];
    for (const k of known) {
      const key = `${k.land_id}:${k.buyer_id}`, now = fits.get(key);
      if (!now) gone.push(k.id); else if (now[2] === k.pct) fits.delete(key); // a changed score is saved again below
    }
    for (let i = 0; i < gone.length; i += 500) { const part = gone.slice(i, i + 500); await run(`DELETE FROM match_alerts WHERE id IN (${part.map(() => '?').join(',')})`, ...part); }
    const save = [...fits.values()].sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1]); // the best one last, so it is on top of the list
    for (let i = 0; i < save.length; i += 300) {
      const part = save.slice(i, i + 300);
      await run(`INSERT INTO match_alerts (land_id, buyer_id, pct) VALUES ${part.map(() => '(?, ?, ?)').join(', ')} ON CONFLICT (land_id, buyer_id) DO UPDATE SET pct = excluded.pct`, ...part.flat());
    }
  } catch (e) { console.error('Match alerts:', noTable(e) ? 'the table is missing. Run "npm run update-database".' : e); }
}

const seenKey = (userId: number) => `alerts_seen:${userId}`;
const lastSeen = async (userId: number) => Number((await one<{ value: string }>('SELECT value FROM settings WHERE key = ?', seenKey(userId)))?.value) || 0;

/** The newest matches and how many are new for this person, together with the number of new website inquiries. */
export async function getAlerts(me: SessionUser): Promise<Alerts> {
  const userId = me.id;
  const [inq, seen, items, news, due] = await Promise.all([
    one<{ n: number }>("SELECT COUNT(*) AS n FROM inquiries WHERE status = 'New'"),
    lastSeen(userId),
    all<MatchAlert>(`SELECT m.id, m.pct, m.created_at, b.id AS buyer_id, b.name AS buyer_name, b.phone AS buyer_phone,
        l.id AS land_id, l.land_code, l.town, l.location, l.total_price, l.total_perches
      FROM match_alerts m JOIN buyers b ON b.id = m.buyer_id JOIN lands l ON l.id = m.land_id
      WHERE b.status = 'Active' AND l.status NOT IN ('Sold','Dropped') ORDER BY m.id DESC LIMIT 60`).catch((e) => { if (noTable(e)) return []; throw e; }),
    all<InquiryAlert>("SELECT id, kind, name, area, land_code, created_at FROM inquiries WHERE status = 'New' ORDER BY id DESC LIMIT 20"),
    one<{ n: number }>('SELECT COUNT(*) AS n FROM tasks WHERE done_at IS NULL AND due_date <= ? AND (user_id = ? OR user_id IS NULL)', todayLK(), userId).catch((e) => { if (noTable(e)) return { n: 0 }; throw e; }),
  ]);
  // Who wants to sell is only for the super admin
  return { inquiries: inq?.n ?? 0, seen, items, news: news.map((i) => (i.kind === 'sell' && !me.super ? { ...i, name: '' } : i)), due: due?.n ?? 0 };
}

export async function markSeen(userId: number, id: number) {
  if (id > await lastSeen(userId)) await run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', seenKey(userId), String(id));
}
