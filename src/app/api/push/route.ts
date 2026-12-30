import { thisDevice } from '@/lib/auth';
import { deviceName } from '@/lib/device';
import { body, fail, OFFICE, ok, rateLimiter, requireUser, route } from '@/lib/http';
import { alertPeople, goodAddress, hasSub, publicKey, removeSub, saveSub } from '@/lib/push';

export const dynamic = 'force-dynamic';
const limit = rateLimiter(6, 60_000);
const text = (v: unknown) => (typeof v === 'string' && /^[\w-]{10,200}={0,2}$/.test(v) ? v : null);

/** The key a browser needs to turn alerts on, and whether this device has them. */
export const GET = route(async (req) => { const u = await requireUser(...OFFICE), at = new URL(req.url).searchParams.get('at'); return ok({ key: await publicKey(), on: at ? await hasSub(u.id, at) : false }); });

export const POST = route(async (req) => {
  const u = await requireUser(...OFFICE), b = await body<{ sub?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; test?: boolean }>(req);
  if (b.test) {
    if (!limit(String(u.id))) return fail('Wait a minute before the next test.', 429);
    return await alertPeople({ user: u.id }, { title: 'Horizon', body: 'Phone alerts work on this device.', url: '/admin', tag: 'test' }) ? ok({ ok: true }) : fail('The test could not be sent. Turn the alerts off and on again.');
  }
  const p256dh = text(b.sub?.keys?.p256dh), auth = text(b.sub?.keys?.auth), endpoint = b.sub?.endpoint;
  if (!goodAddress(endpoint) || !p256dh || !auth) return fail('This browser cannot receive alerts.');
  await saveSub({ user: u.id, dev: (await thisDevice()) || '', device: deviceName(req.headers.get('user-agent')), at: Date.now(), sub: { endpoint, keys: { p256dh, auth } } });
  return ok({ ok: true });
});
export const DELETE = route(async (req) => { const u = await requireUser(...OFFICE); await removeSub(u.id, String((await body(req)).endpoint || '')); return ok({ ok: true }); });
