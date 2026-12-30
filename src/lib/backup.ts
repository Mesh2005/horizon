import 'server-only';
// The whole system in one Excel file, on request and by itself every day. Owners are in it, so only the super admin can open one.
// Passwords and phone alert addresses are never in it.
import { all } from './db';
import { dropBackup, readBackup, saveBackup } from './files';
import { allKept, drop, keep, kept } from './keep';
import { xlsx, type Sheet } from './xlsx';
import type { DayBackup } from './types';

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

export async function makeBackup(): Promise<Buffer> {
  const sheets: Sheet[] = [];
  for (const [name, sql, hide = []] of PARTS) {
    const rows = await all<Row>(sql), keys = Object.keys(rows[0] ?? {}).filter((k) => !hide.includes(k));
    sheets.push({ name, head: keys.length ? keys.map(title) : ['Nothing saved yet'], rows: rows.map((r) => keys.map((k) => r[k])) });
  }
  return Buffer.from(xlsx(sheets));
}

const KEEP = 30, fileOf = (day: string) => `backup-${day}.xlsx`;
export const isBackupDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
/** Saves today's file, and removes those after the newest 30. */
export async function dailyBackup(day: string) {
  const file = await makeBackup();
  await saveBackup(fileOf(day), file);
  await keep(`backup:${day}`, { size: file.length, at: Date.now() });
  for (const { day: old } of (await dayBackups()).slice(KEEP)) { await dropBackup(fileOf(old)); await drop(`backup:${old}`); }
}
export const dayBackups = async (): Promise<DayBackup[]> => (await allKept<Omit<DayBackup, 'day'>>('backup:')).map(([day, b]) => ({ day, ...b })).sort((a, b) => b.day.localeCompare(a.day));
export const openBackup = async (day: string) => (isBackupDay(day) && await kept(`backup:${day}`) ? readBackup(fileOf(day)) : null);
