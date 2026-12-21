'use client';
import { compressImage, upload } from '@/lib/client/api';

/** Shrinks and uploads photos for a land. Deeds keep more detail so the text stays readable. */
export async function uploadPhotos(landId: number, kind: 'property' | 'deed', files: File[], onProgress?: (f: number) => void, visitId?: number) {
  const imgs = files.filter((f) => f.type.startsWith('image/'));
  if (!imgs.length) throw new Error('Choose image files (JPG, PNG, WEBP)');
  const form = new FormData();
  form.append('kind', kind);
  if (visitId) form.append('visit_id', String(visitId));
  for (const f of imgs) form.append('files', await compressImage(f, kind === 'deed' ? 2600 : 1800, kind === 'deed' ? 0.88 : 0.82));
  await upload(`/api/lands/${landId}/photos`, form, onProgress);
  return imgs.length;
}
