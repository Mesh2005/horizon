'use client';
import { compressImage, UPLOAD_LIMIT, upload } from '@/lib/client/api';

/** Shrinks and uploads photos for a land. Deeds keep more detail so the text stays readable. */
export async function uploadPhotos(landId: number, kind: 'property' | 'deed', files: File[], onProgress?: (f: number) => void, visitId?: number) {
  const imgs = files.filter((f) => f.type.startsWith('image/'));
  if (!imgs.length) throw new Error('Choose image files (JPG, PNG, WEBP)');
  const groups: File[][] = []; let size = Infinity;
  for (const f of imgs) {
    const small = await compressImage(f, kind === 'deed' ? 2600 : 1800, kind === 'deed' ? 0.88 : 0.82);
    if (size + small.size > UPLOAD_LIMIT) { groups.push([]); size = 0; }
    groups.at(-1)!.push(small); size += small.size;
  }
  for (const [i, group] of groups.entries()) {
    const form = new FormData();
    form.append('kind', kind);
    if (visitId) form.append('visit_id', String(visitId));
    for (const f of group) form.append('files', f);
    await upload(`/api/lands/${landId}/photos`, form, (p) => onProgress?.((i + p) / groups.length));
  }
  return imgs.length;
}
