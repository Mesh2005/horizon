import 'server-only';
// Phone alerts. A phone or computer that turned them on has an address at Google, Apple, Mozilla or Microsoft, and Horizon sends
// a short coded message there. It arrives while Horizon is closed.
import crypto from 'node:crypto';
import { generateVAPIDKeys, sendNotification, type PushSubscription } from 'web-push';
import { all, one, run } from './db';
import { allKept, drop, keep, kept } from './keep';

interface Sub { user: number; dev: string; device: string; at: number; sub: PushSubscription }
export interface Message { title: string; body: string; url: string; tag: string }
/** Only these run push services. Anything else could make this server call an address that somebody made up. */
const SERVICES = /^https:\/\/(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)\//;
export const goodAddress = (url: unknown): url is string => typeof url === 'string' && url.length < 1000 && SERVICES.test(url);
const keyOf = (endpoint: string) => `push:${crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 32)}`;

/** Made once, on first use. The private half never leaves the server. */
async function keys(): Promise<{ publicKey: string; privateKey: string }> {
  const have = await kept<{ publicKey: string; privateKey: string }>('push_keys');
  if (have) return have;
  await run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING', 'push_keys', JSON.stringify(generateVAPIDKeys()));
  return (await kept<{ publicKey: string; privateKey: string }>('push_keys'))!;
}
export const publicKey = async () => (await keys()).publicKey;

export const saveSub = (s: Sub) => keep(keyOf(s.sub.endpoint), s);
export const removeSub = async (user: number, endpoint: string) => { if ((await kept<Sub>(keyOf(endpoint)))?.user === user) await drop(keyOf(endpoint)); };
export const hasSub = async (user: number, endpoint: string) => (await kept<Sub>(keyOf(endpoint)))?.user === user;

type Who = { office?: boolean; supers?: boolean; user?: number };
/** Sends to every device of these people. `forOthers` replaces the message for people who are not super admin. It never throws. */
export async function alertPeople(who: Who, msg: Message, forOthers?: Message): Promise<number> {
  try {
    const subs = await allKept<Sub>('push:');
    if (!subs.length) return 0;
    const people = new Map((await all<{ id: number; role: string; is_super: number }>("SELECT id, role, is_super FROM users WHERE active = 1 AND role IN ('admin', 'office')")).map((u) => [u.id, u]));
    const { publicKey: pub, privateKey } = await keys(), site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    let sent = 0;
    await Promise.all(subs.map(async ([id, s]) => {
      const u = people.get(s.user), sup = !!u && u.role === 'admin' && u.is_super === 1;
      if (!u || !(who.user ? who.user === s.user : who.supers ? sup : who.office)) return;
      try {
        await sendNotification(s.sub, JSON.stringify(sup || !forOthers ? msg : forOthers), { TTL: 24 * 3600, urgency: 'high', timeout: 10_000, vapidDetails: { subject: site ? `https://${site}` : 'https://localhost', publicKey: pub, privateKey } });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await drop(`push:${id}`); // turned off on that device
        else console.error('Phone alert not sent:', code ?? (e as Error).message);
      }
    }));
    return sent;
  } catch (e) { console.error('Phone alerts:', e); return 0; }
}

const WANTS = { sell: 'wants to sell land', buy: 'is looking for land', listing: 'asked about', contact: 'sent a question' };
/** A new inquiry from the website. Who wants to sell is only for the super admin. */
export function alertInquiry(i: { kind: string; name: string; land_code: string | null; area: string | null }) {
  const kind = (i.kind in WANTS ? i.kind : 'contact') as keyof typeof WANTS;
  const say = (name: string) => `${name} ${WANTS[kind]}${kind === 'listing' ? ` ${i.land_code || 'a land'}` : ''}${i.area ? ` (${i.area})` : ''}`;
  const msg = (name: string): Message => ({ title: 'New inquiry', body: say(name), url: '/admin/inquiries', tag: 'horizon-inquiry' });
  return alertPeople({ office: true }, msg(i.name), kind === 'sell' ? msg('A land owner') : undefined);
}
/** Payments that became late between two days. */
export async function alertLate(from: string, today: string) {
  const r = await one<{ n: number; sum: number | null }>('SELECT COUNT(*) AS n, SUM(amount) AS sum FROM installments WHERE paid_date IS NULL AND due_date >= ? AND due_date < ?', from, today);
  if (r?.n) await alertPeople({ office: true }, { title: 'A payment is late', body: r.n === 1 ? `Rs. ${Number(r.sum).toLocaleString('en-US')} was due and is not marked as paid.` : `${r.n} payments, Rs. ${Number(r.sum).toLocaleString('en-US')} together, were due and are not marked as paid.`, url: '/admin/sales', tag: 'horizon-late' });
}
