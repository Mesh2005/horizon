import { fail, ok, route } from '@/lib/http';
import { publicLand } from '@/lib/publicLand';

export const GET = route<{ code: string }>(async (_req, { code }) => {
  const l = await publicLand(code);
  return l ? ok(l) : fail('This property is no longer available.', 404);
});
