// Shows a change to a land on every screen at once, before the server has confirmed it.
import { amend, peek, warm } from '@/lib/client/api';
import type { LandDetail, LandRow } from '@/lib/types';

export const landFromList = (id: number) => peek<LandRow[]>('/api/lands')?.find((l) => l.id === id);
export function changeLand(id: number, change: Partial<LandRow>) {
  amend<LandRow[]>('/api/lands', (rows) => rows.map((l) => (l.id === id ? { ...l, ...change } : l)));
  amend<LandDetail>(`/api/lands/${id}`, (l) => ({ ...l, ...change }));
}
export const changePhotos = (id: number, fn: (p: LandDetail['photos']) => LandDetail['photos']) => amend<LandDetail>(`/api/lands/${id}`, (l) => ({ ...l, photos: fn(l.photos) }));
export const removeLand = (id: number) => amend<LandRow[]>('/api/lands', (rows) => rows.filter((l) => l.id !== id));
/** Called when the mouse or finger reaches a land, so its page is ready when it opens. */
export const warmLand = (id: number) => warm(`/api/lands/${id}`, `/api/lands/${id}/buyers`);
