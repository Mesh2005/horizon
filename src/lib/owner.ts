import 'server-only';
// Only the super admin may see who owns a land. Everything is removed here, on the server, so it never reaches other people's screens.
import { LAND_LABELS } from './lands';
import type { Activity, Inquiry, SessionUser } from './types';

export const OWNER_FIELDS = ['owner_name', 'owner_phone'] as const;

export const hideOwner = <T extends { owner_name: string | null; owner_phone: string | null }>(me: SessionUser, l: T): T =>
  (me.super ? l : { ...l, owner_name: null, owner_phone: null });

const next = Object.values(LAND_LABELS).join('|');
const CHANGE = new RegExp(`(Owner (?:name|phone)): .*?(?=; (?:${next})(?:: | edited)|$)`, 'gs');
/** "Owner phone: 077… → 071…" becomes "Owner phone changed". */
export const hideInLog = (me: SessionUser, rows: Activity[]): Activity[] =>
  (me.super ? rows : rows.map((a) => (a.details ? { ...a, details: a.details.replace(CHANGE, '$1 changed') } : a)));

const PHONE = /(?:\+?94|0)[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{4}(?!\d)/g;
/** People who want to sell write their phone number in the message too. */
export const takePhones = (text: string | null) => ({ text: text ? text.replace(PHONE, '[phone hidden]') : text, phones: text?.match(PHONE) ?? [] });

/** A person who offers land on the website is its owner. */
export const hideSeller = (me: SessionUser, i: Inquiry): Inquiry =>
  (me.super || i.kind !== 'sell' ? i : { ...i, name: '', phone: '', email: null, message: takePhones(i.message).text });
