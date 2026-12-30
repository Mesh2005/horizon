import { all } from '@/lib/db';
import { fail, requireUser, route } from '@/lib/http';
import { logActivity } from '@/lib/lands';
import { todayLK } from '@/lib/util';
import { xlsx, type Sheet } from '@/lib/xlsx';

export const dynamic = 'force-dynamic';

type Row = Record<string, string | number | null>;
const LAND = '(SELECT land_code FROM lands l WHERE l.id = x.land_id) AS land_code';
const USER = (c: string, as: string) => `(SELECT name FROM users u WHERE u.id = x.${c}) AS ${as}`;
/** Sheet name, what is read, and columns that mean nothing outside the system. */
const PARTS: [string, string, string[]?][] = [
  ['Lands', `SELECT x.*, ${USER('created_by', 'added_by')}, ${USER('updated_by', 'changed_by')} FROM lands x ORDER BY x.id`, ['created_by', 'updated_by', 'pin_from']],
  ['Buyers', `SELECT x.*, ${USER('created_by', 'added_by')} FROM buyers x ORDER BY x.id`, ['created_by']],
  ['Inquiries', 'SELECT x.* FROM inquiries x ORDER BY x.id'],
  ['Offers', `SELECT ${LAND}, x.*, ${USER('created_by', 'added_by')} FROM offers x ORDER BY x.id`, ['created_by']],
  ['Sales', `SELECT ${LAND}, x.*, ${USER('sold_by', 'sold_by_name')} FROM deals x ORDER BY x.id`, ['created_by', 'sold_by']],
  ['Payments', 'SELECT (SELECT l.land_code FROM deals d JOIN lands l ON l.id = d.land_id WHERE d.id = x.deal_id) AS land_code, (SELECT d.buyer_name FROM deals d WHERE d.id = x.deal_id) AS buyer_name, x.* FROM installments x ORDER BY x.id'],
  ['Site visits', `SELECT ${LAND}, x.*, ${USER('user_id', 'visited_by')} FROM visits x ORDER BY x.id`, ['user_id']],
  ['Follow-ups', `SELECT ${LAND}, (SELECT b.name FROM buyers b WHERE b.id = x.buyer_id) AS buyer_name, x.*, ${USER('user_id', 'person')} FROM tasks x ORDER BY x.id`, ['user_id', 'done_by', 'created_by']],
  ['Photos', `SELECT ${LAND}, x.* FROM photos x ORDER BY x.id`, ['uploaded_by']],
  ['Documents', `SELECT ${LAND}, x.* FROM documents x ORDER BY x.id`, ['uploaded_by']],
  ['Team', 'SELECT id, name, username, role, is_super, phone, active, created_at FROM users ORDER BY id'],
  ['Lists', 'SELECT list_name, value, sort FROM lists ORDER BY list_name, sort, id'],
  ['Website details', "SELECT key, value FROM settings WHERE key IN ('company_name','tagline','phone','whatsapp','email','address','facebook') ORDER BY key"],
  ['History', `SELECT ${LAND}, ${USER('user_id', 'person')}, x.* FROM activity x ORDER BY x.id`, ['user_id']],
];
const title = (k: string) => (k === 'id' ? 'No.' : k[0].toUpperCase() + k.slice(1).replace(/_/g, ' '));

/** Everything in the system in one Excel file. Owners are in it, so it is only for the super admin. Passwords never are. */
export const POST = route(async () => {
  const u = await requireUser('admin');
  if (!u.super) return fail('Only the super admin can download the full backup.', 403);
  const sheets: Sheet[] = [];
  for (const [name, sql, hide = []] of PARTS) {
    const rows = await all<Row>(sql), keys = Object.keys(rows[0] ?? {}).filter((k) => !hide.includes(k));
    sheets.push({ name, head: keys.length ? keys.map(title) : ['Nothing saved yet'], rows: rows.map((r) => keys.map((k) => r[k])) });
  }
  await logActivity(u.id, null, 'Downloaded a full backup');
  return new Response(new Uint8Array(xlsx(sheets)), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="horizon-backup-${todayLK()}.xlsx"`, 'Cache-Control': 'no-store' } });
});
