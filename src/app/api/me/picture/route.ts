import { fail, OFFICE, ok, requireUser, route } from '@/lib/http';
import { dropPicture, setPicture } from '@/lib/pictures';

/** Everyone changes only their own picture. */
export const POST = route(async (req) => {
  const me = await requireUser(...OFFICE);
  let file: FormDataEntryValue | null;
  try { file = (await req.formData()).get('file'); } catch { return fail('Upload failed. Please try again.'); }
  if (!(file instanceof File) || !file.size) return fail('Choose a picture.');
  if (file.size > 10 * 1024 * 1024) return fail('This picture is too large.');
  return (await setPicture(me.id, Buffer.from(await file.arrayBuffer()))) ? ok({ ok: true }) : fail('This file is not a picture that can be used. Try a JPG or PNG.');
});
export const DELETE = route(async () => { await dropPicture((await requireUser(...OFFICE)).id); return ok({ ok: true }); });
