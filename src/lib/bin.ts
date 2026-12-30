import 'server-only';
// The recycle bin. Something that is deleted leaves its tables, and everything that belonged to it is kept here for 30 days.
// Files of photos and documents stay where they are until then, so a restored land has its photos again.
import crypto from 'node:crypto';
import { all, one, run, tx } from './db';
import { findMatches } from './alerts';
import { removePhoto } from './files';
import { fail, HttpError } from './http';
import { allKept, drop, keep, kept } from './keep';
import { codeTaken, logActivity } from './lands';
import type { BinItem, SessionUser } from './types';

export const BIN_DAYS = 30;
type Row = Record<string, string | number | null>;
type Kind = BinItem['kind'];
interface Kept { kind: Kind; label: string; note: string; by: string; at: number; until: number; rows: Record<string, Row[]>; links: Record<string, number[]> }
/** In the order they have to come back: a payment needs its sale, and a photo its visit. */
const TABLES = ['lands', 'buyers', 'visits', 'photos', 'documents', 'offers', 'deals', 'installments', 'tasks', 'land_views'];
/** The columns that point to another row, and where. */
const POINTS: Record<string, string> = { land_id: 'lands', buyer_id: 'buyers', visit_id: 'visits', deal_id: 'deals', inquiry_id: 'inquiries', user_id: 'users', created_by: 'users', updated_by: 'users', uploaded_by: 'users', done_by: 'users', sold_by: 'users' };
const ids = async (sql: string, id: number) => (await all<{ id: number }>(sql, id)).map((r) => r.id);

async function collect(kind: Kind, id: number): Promise<Pick<Kept, 'label' | 'note' | 'rows' | 'links'> | null> {
  if (kind === 'land') {
    const l = (await all<Row>('SELECT * FROM lands WHERE id = ?', id))[0];
    if (!l) return null;
    const rows: Kept['rows'] = { lands: [l] };
    for (const t of ['visits', 'photos', 'documents', 'offers', 'deals', 'tasks', 'land_views']) rows[t] = await all<Row>(`SELECT * FROM ${t} WHERE land_id = ?`, id);
    rows.installments = await all<Row>('SELECT * FROM installments WHERE deal_id IN (SELECT id FROM deals WHERE land_id = ?)', id);
    return { label: [l.land_code, l.town || l.location].filter(Boolean).join(', '), note: [`${rows.visits.length} visits`, `${rows.photos.length} photos`, rows.deals.length ? 'the sale' : ''].filter(Boolean).join(', '), rows,
      links: { 'activity.land_id': await ids('SELECT id FROM activity WHERE land_id = ?', id), 'inquiries.converted_land_id': await ids('SELECT id FROM inquiries WHERE converted_land_id = ?', id) } };
  }
  if (kind === 'buyer') {
    const b = (await all<Row>('SELECT * FROM buyers WHERE id = ?', id))[0];
    if (!b) return null;
    return { label: String(b.name), note: String(b.phone || ''), rows: { buyers: [b], tasks: await all<Row>('SELECT * FROM tasks WHERE buyer_id = ?', id) },
      links: { 'offers.buyer_id': await ids('SELECT id FROM offers WHERE buyer_id = ?', id), 'deals.buyer_id': await ids('SELECT id FROM deals WHERE buyer_id = ?', id), 'inquiries.converted_buyer_id': await ids('SELECT id FROM inquiries WHERE converted_buyer_id = ?', id) } };
  }
  const d = (await all<Row>('SELECT * FROM deals WHERE id = ?', id))[0];
  if (!d) return null;
  const code = (await one<{ land_code: string }>('SELECT land_code FROM lands WHERE id = ?', d.land_id))?.land_code, parts = await all<Row>('SELECT * FROM installments WHERE deal_id = ?', id);
  return { label: `Sale of ${code}`, note: `${d.buyer_name}, ${parts.length} payments`, rows: { deals: [d], installments: parts }, links: {} };
}

/** Takes a land, buyer or sale out of the system and keeps it in the bin. False when it was already gone. */
export async function toBin(me: SessionUser, kind: Kind, id: number): Promise<string | false> {
  return tx(async () => {
    const what = await collect(kind, id);
    if (!what) return false;
    const at = Date.now();
    await keep(`bin:${crypto.randomBytes(12).toString('hex')}`, { kind, by: me.name, at, until: at + BIN_DAYS * 86400_000, ...what } satisfies Kept);
    await run(`DELETE FROM ${kind === 'land' ? 'lands' : kind === 'buyer' ? 'buyers' : 'deals'} WHERE id = ?`, id);
    return what.label;
  });
}

export async function binItems(): Promise<BinItem[]> {
  return (await allKept<Kept>('bin:')).filter(([, k]) => k.until > Date.now()).map(([id, { kind, label, note, by, at, until }]) => ({ id, kind, label, note, by, at, until })).sort((a, b) => b.at - a.at);
}
const find = async (id: string) => (/^[0-9a-f]{24}$/.test(id) ? kept<Kept>(`bin:${id}`) : null);

export async function restore(me: SessionUser, id: string): Promise<Response | { kind: Kind; id: number }> {
  const k = await find(id);
  if (!k) return fail('This is no longer in the recycle bin.', 404);
  if (k.kind === 'land' && await codeTaken(k.rows.lands[0].land_code)) return fail(`Another land uses the ID ${k.rows.lands[0].land_code} now. Give that land a different ID first, then restore this one.`);
  if (k.kind === 'sale') {
    const land = k.rows.deals[0].land_id;
    if (!await one('SELECT id FROM lands WHERE id = ?', land)) return fail('The land of this sale is deleted. Restore the land first.');
    if (await one('SELECT id FROM deals WHERE land_id = ?', land)) return fail('This land has a newer sale. Delete that one first.');
  }
  const top = await tx(async () => {
    // Taking it out of the bin first: if two people press Restore together, only one of them gets it
    if (!(await drop(`bin:${id}`)).changes) throw new HttpError(404, 'This is no longer in the recycle bin.');
    const moved: Record<string, Map<number, number>> = {}; // when a number was given to something new in the meantime
    let first = 0;
    for (const t of TABLES) for (const row of k.rows[t] ?? []) {
      const r: Row = { ...row };
      for (const [col, to] of Object.entries(POINTS)) {
        if (!(col in r) || r[col] == null) continue;
        const now = moved[to]?.get(Number(r[col])) ?? Number(r[col]);
        r[col] = await one(`SELECT id FROM ${to} WHERE id = ?`, now) ? now : null;
      }
      const old = Number(r.id);
      if (await one(`SELECT id FROM ${t} WHERE id = ?`, old)) delete r.id;
      const cols = Object.keys(r), made = await run(`INSERT INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, ...cols.map((c) => r[c]));
      (moved[t] ??= new Map()).set(old, made.id);
      first ||= made.id;
    }
    for (const [where, list] of Object.entries(k.links)) {
      const [t, col] = where.split('.');
      for (let i = 0; i < list.length; i += 500) { const part = list.slice(i, i + 500); await run(`UPDATE ${t} SET ${col} = ? WHERE ${col} IS NULL AND id IN (${part.map(() => '?').join(',')})`, first, ...part); }
    }
    return first;
  });
  const land = k.kind === 'land' ? top : k.kind === 'sale' ? Number(k.rows.deals[0].land_id) : null;
  await logActivity(me.id, land, k.kind === 'land' ? 'Restored land' : k.kind === 'buyer' ? 'Restored buyer' : 'Restored sale', k.label);
  if (k.kind === 'land') await findMatches({ land: top });
  if (k.kind === 'buyer') await findMatches({ buyer: top });
  return { kind: k.kind, id: k.kind === 'sale' ? land! : top };
}

/** Really deletes, with the files. */
async function destroy(id: string, k: Kept) {
  if (!(await drop(`bin:${id}`)).changes) return;
  await Promise.all([...(k.rows.photos ?? []), ...(k.rows.documents ?? [])].map((f) => removePhoto(String(f.filename))));
}
export async function emptyOne(me: SessionUser, id: string): Promise<boolean> {
  const k = await find(id);
  if (!k) return false;
  await destroy(id, k);
  await logActivity(me.id, null, 'Deleted for good', k.label);
  return true;
}
export async function emptyOld() { for (const [id, k] of await allKept<Kept>('bin:')) if (k.until <= Date.now()) await destroy(id, k); }
