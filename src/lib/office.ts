import 'server-only';
// Follow-ups, offers, sales and staff progress: the queries that more than one address needs.
import { all, one, RESERVED, run } from './db';
import { logActivity } from './lands';
import { findMatches } from './alerts';
import { clean, isDay, parseNum, todayLK } from './util';
import type { Deal, Installment, SessionUser, StaffProgress, Task } from './types';

const TASK_SQL = `SELECT t.*, u.name AS user_name, l.land_code, l.town, l.location, l.owner_phone, b.name AS buyer_name, b.phone AS buyer_phone,
    i.name AS inquiry_name, i.kind AS inquiry_kind, i.phone AS inquiry_phone
  FROM tasks t LEFT JOIN users u ON u.id = t.user_id LEFT JOIN lands l ON l.id = t.land_id LEFT JOIN buyers b ON b.id = t.buyer_id LEFT JOIN inquiries i ON i.id = t.inquiry_id`;
type TaskRow = Task & { owner_phone: string | null; buyer_phone: string | null; inquiry_phone: string | null };

/** The phone of an owner, and the name and phone of a seller, are only for the super admin. The field team gets no phone numbers. */
function forStaff(me: SessionUser, { owner_phone, buyer_phone, inquiry_phone, ...t }: TaskRow): Task {
  const seller = t.inquiry_kind === 'sell' && !me.super;
  const phone = t.buyer_id ? buyer_phone : t.inquiry_id ? (seller ? null : inquiry_phone) : me.super ? owner_phone : null;
  return { ...t, inquiry_name: seller ? null : t.inquiry_name, phone: me.role === 'field' ? null : phone };
}

/** Everything still to do, and what was done since `from`. */
export async function getTasks(me: SessionUser, from: string): Promise<Task[]> {
  const field = me.role === 'field';
  const rows = await all<TaskRow>(`${TASK_SQL} WHERE (t.done_at IS NULL OR t.due_date >= ?)${field ? " AND t.user_id = ? AND t.type = 'visit'" : ''} ORDER BY t.due_date, COALESCE(t.due_time, '99'), t.id LIMIT 1500`, ...(field ? [from, me.id] : [from]));
  return rows.map((t) => forStaff(me, t));
}

export const time = (v: unknown) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? String(v) : null);
/** The id when that row exists, null when nothing was chosen, and undefined when it is gone. */
export async function known(table: 'lands' | 'buyers' | 'inquiries' | 'users', v: unknown): Promise<number | null | undefined> {
  const id = parseNum(v);
  return id ? (await one<{ id: number }>(`SELECT id FROM ${table} WHERE id = ?`, id))?.id : null;
}

export async function setLandStatus(me: SessionUser, landId: number, status: string, why: string) {
  const l = await one<{ status: string }>('SELECT status FROM lands WHERE id = ?', landId);
  if (!l || l.status === status) return;
  await run("UPDATE lands SET status = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?", status, me.id, landId);
  await logActivity(me.id, landId, 'Updated land', `Status: ${l.status} → ${status} (${why})`);
  await findMatches({ land: landId });
}

/** An advance on an open or accepted offer keeps the land for that buyer. Without one, it is open again. */
export async function syncReserved(me: SessionUser, landId: number) {
  const l = await one<{ status: string }>('SELECT status FROM lands WHERE id = ?', landId);
  if (!l || ['Sold', 'Dropped'].includes(l.status)) return;
  const held = await one("SELECT 1 AS x FROM offers WHERE land_id = ? AND advance > 0 AND status IN ('Open', 'Accepted')", landId);
  if (held) await setLandStatus(me, landId, RESERVED, 'advance paid');
  else if (l.status === RESERVED) await setLandStatus(me, landId, 'Negotiating', 'no advance left');
}

export async function getDeals(landId?: number): Promise<Deal[]> {
  const where = landId ? 'WHERE d.land_id = ?' : '', p = landId ? [landId] : [];
  const [deals, parts] = await Promise.all([
    all<Omit<Deal, 'installments'>>(`SELECT d.*, l.land_code, l.town, u.name AS sold_by_name FROM deals d JOIN lands l ON l.id = d.land_id LEFT JOIN users u ON u.id = d.sold_by ${where} ORDER BY d.sale_date DESC, d.id DESC`, ...p),
    all<Installment>(`SELECT i.* FROM installments i JOIN deals d ON d.id = i.deal_id ${where} ORDER BY i.due_date, i.id`, ...p),
  ]);
  return deals.map((d) => ({ ...d, installments: parts.filter((x) => x.deal_id === d.id) }));
}

/** Calls, visits and sales of each person in one month ("2026-12"), next to their targets. */
export async function progress(month: string, only?: number): Promise<StaffProgress[]> {
  const like = month + '%', who = only ? 'AND u.id = ?' : '';
  return all<StaffProgress>(`SELECT u.id AS user_id, u.name,
      (SELECT COUNT(*) FROM tasks t WHERE t.type = 'call' AND t.done_by = u.id AND t.due_date LIKE ?) AS calls,
      (SELECT COUNT(*) FROM visits v WHERE v.user_id = u.id AND v.visit_date LIKE ?) AS visits,
      (SELECT COUNT(*) FROM deals d WHERE d.sold_by = u.id AND d.sale_date LIKE ?) AS sales,
      COALESCE(g.calls, 0) AS target_calls, COALESCE(g.visits, 0) AS target_visits, COALESCE(g.sales, 0) AS target_sales
    FROM users u LEFT JOIN targets g ON g.user_id = u.id WHERE u.active = 1 AND u.role != 'partner' ${who} ORDER BY u.name`, like, like, like, ...(only ? [only] : []));
}

export const day = (v: unknown) => (isDay(v) ? v : null);
export const note = (v: unknown) => clean(v, 2000);
