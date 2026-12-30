import { runDaily } from '@/lib/daily';
import { fail, ok, route } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
/** Started by Vercel every morning. It works once a day and tells nothing, so it does no harm when a stranger opens it. With CRON_SECRET set, only Vercel can. */
export const GET = route(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) return fail('Not allowed.', 401);
  await runDaily();
  return ok({ ok: true });
});
