'use client';
// Visits that are not at the office yet. They are kept in the phone's own database, so they survive a closed app, an empty
// battery and a logout, and they are sent when there is signal and the person who made them is logged in.
import { api, ApiError, upload } from './api';

export interface Waiting {
  key: string; user: number; land_id: number; land_code: string; place: string; visit_date: string; notes: string;
  lat?: number; lng?: number; accuracy?: number; at: number; shots: { key: string; kind: 'property' | 'deed'; file: File; done?: boolean }[];
  /** The number the office gave it, once the visit itself has arrived. */
  visit?: number; /** Why the office refused it. It is not tried again by itself then. */ problem?: string;
}

let open: Promise<IDBDatabase> | null = null;
const db = () => (open ??= new Promise<IDBDatabase>((done, no) => {
  const r = indexedDB.open('horizon-field', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('visits', { keyPath: 'key' });
  r.onsuccess = () => { r.result.onclose = () => { open = null; }; done(r.result); };
  r.onerror = () => { open = null; no(r.error); };
}));
async function store<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await db()).transaction('visits', mode), r = fn(t.objectStore('visits'));
  return new Promise<T>((done, no) => { t.oncomplete = () => done(r.result); t.onerror = t.onabort = () => no(t.error ?? r.error); });
}

let list: Waiting[] = [];
const watchers = new Set<() => void>();
export const watchWaiting = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; };
export const waiting = () => list;
/** Reads the list again after every change, for all screens that show it. */
export async function look() { try { list = (await store<Waiting[]>('readonly', (s) => s.getAll())).sort((a, b) => a.at - b.at); } catch { list = []; } watchers.forEach((w) => w()); }

export async function putAside(v: Waiting) { await store('readwrite', (s) => s.put(v)); navigator.storage?.persist?.().catch(() => {}); await look(); }
export async function throwAway(key: string) { await store('readwrite', (s) => s.delete(key)); await look(); }
const note = (v: Waiting) => store('readwrite', (s) => s.put(v)).catch(() => {});

const busy = new Set<string>();
/** True when everything arrived, false when it still waits. `tell` gets the photo that is on its way (-1 = the visit itself). */
export async function sendOne(v: Waiting, tell?: (photo: number, part: number) => void): Promise<boolean> {
  if (busy.has(v.key)) return false;
  busy.add(v.key);
  try {
    tell?.(-1, 0);
    if (!v.visit) {
      v.visit = (await api<{ id: number }>(`/api/lands/${v.land_id}/visits`, { method: 'POST', body: { key: v.key, visit_date: v.visit_date, notes: v.notes, lat: v.lat, lng: v.lng, accuracy: v.accuracy } })).id;
      await note(v);
    }
    for (const [i, s] of v.shots.entries()) {
      if (s.done) continue;
      const form = new FormData();
      form.append('kind', s.kind); form.append('visit_id', String(v.visit)); form.append('key', s.key); form.append('files', s.file, s.file.name || 'photo.jpg');
      await upload(`/api/lands/${v.land_id}/photos`, form, (p) => tell?.(i, Math.min(p, 0.99)));
      s.done = true; tell?.(i, 1);
      await note(v);
    }
    await throwAway(v.key).catch(() => {});
    return true;
  } catch (e) {
    // The office said no, for example because the land was deleted. Trying again cannot help, so the person decides.
    if (e instanceof ApiError && [400, 403, 404, 413].includes(e.status)) { v.problem = e.message; await note(v); }
    await look();
    throw e;
  } finally { busy.delete(v.key); }
}

let running = false;
/** Sends everything of this person that waits, the oldest first. Returns how many arrived. */
export async function sendAll(user: number, again = false): Promise<number> {
  if (running) return 0;
  running = true;
  let n = 0;
  const work = async () => {
    await look();
    for (const v of list.filter((x) => x.user === user && (again || !x.problem))) {
      delete v.problem;
      try { if (await sendOne(v)) n++; } catch (e) { if (!(e instanceof ApiError) || e.status === 0 || e.status === 401 || e.status >= 500) break; }
    }
  };
  try {
    // Two open tabs must not send the same visit together
    if (navigator.locks) await navigator.locks.request('hz-outbox', { ifAvailable: true }, async (lock) => { if (lock) await work(); });
    else await work();
  } finally { running = false; }
  return n;
}
