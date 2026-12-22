import { body, fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { fromLink } from '@/lib/locate';
import { mapsLink } from '@/lib/maps-link';

/** Tells the land form where a pasted Google Maps link points to. Nothing is saved. */
export const POST = route(async (req) => {
  await requireUser(...OFFICE);
  const link = mapsLink((await body(req)).link);
  if (!link) return ok({ link: null, at: null });
  try { return ok({ link, at: await fromLink(link) }); } catch { return fail('Google Maps did not answer.', 502); }
});
