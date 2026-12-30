import { after } from 'next/server';
import { run } from '@/lib/db';
import { body, clientIp, fail, ok, rateLimiter, route } from '@/lib/http';
import { alertInquiry } from '@/lib/push';
import { clean, parseLKR, parseNum } from '@/lib/util';

const limit = rateLimiter(6, 10 * 60 * 1000);
const KINDS = ['sell', 'buy', 'contact', 'listing'];

export const POST = route(async (req) => {
  const b = await body(req);
  if (b.website) return ok({ ok: true }); // honeypot: bots fill the hidden field
  if (!limit(clientIp(req))) return fail('Too many messages. Please call us instead, or try again in a few minutes.', 429);
  const kind = KINDS.includes(String(b.kind)) ? String(b.kind) : 'contact';
  const name = clean(b.name, 100), phone = clean(b.phone, 40);
  if (!name || !phone) return fail('Please enter your name and phone number.');
  if (!/^[+\d][\d\s-]{6,}$/.test(phone)) return fail('Please enter a valid phone number.');
  await run(`INSERT INTO inquiries (kind, name, phone, email, area, perches, price, property_type, budget_max, land_code, message)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    kind, name, phone, clean(b.email, 120), clean(b.area, 200), parseNum(b.perches), parseLKR(b.price),
    clean(b.property_type, 50), parseLKR(b.budget_max), clean(b.land_code, 30), clean(b.message, 2000));
  after(() => alertInquiry({ kind, name, land_code: clean(b.land_code, 30), area: clean(b.area, 60) })); // the visitor does not wait for it
  return ok({ ok: true });
});
