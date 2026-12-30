import { requireUser, route } from '@/lib/http';
import { photo } from '@/lib/files';
import { pictureOf } from '@/lib/pictures';

/** Only for people who work at Horizon. */
export const GET = route<{ id: string }>(async (_req, { id }) => {
  await requireUser();
  const name = await pictureOf(Number(id)), file = name && await photo(name).catch(() => null);
  if (!file) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(file.data), { headers: { 'Content-Type': file.type, 'Cache-Control': 'private, max-age=86400' } });
});
