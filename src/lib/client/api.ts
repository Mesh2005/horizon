'use client';
// Browser-side fetch helper: JSON in/out, the anti-CSRF header, friendly errors.

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// The last answer for each address. A screen shows it at once and then brings itself up to date.
const answers = new Map<string, unknown>();
const checked = new Map<string, { at: number; round: number }>();
const running = new Map<string, { round: number; p: Promise<unknown> }>();
const saving = new Map<string, Promise<unknown>>();
const watchers = new Set<() => void>();
let round = 0; // goes up with every change, so an answer from before a change is never taken as the newest
const tell = () => watchers.forEach((w) => w());

export const watch = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; };
export const peek = <T>(url: string) => answers.get(url) as T | undefined;
export const isSaving = () => saving.size > 0;
/** Changes a remembered answer, to show what staff just did before the server has confirmed it. */
export function amend<T>(url: string, change: (old: T) => T) { const old = peek<T>(url); if (old !== undefined) { answers.set(url, change(old)); tell(); } }
/** Somebody else changed something: every remembered answer has to be asked for again. */
export const outOfDate = () => { round++; };
/** Forgets everything, for example after logging out. */
export function forget() { round++; answers.clear(); checked.clear(); tell(); }

/** Loads an address into the store. Screens that ask at the same moment share one request. */
export function load<T>(url: string): Promise<T> {
  const c = checked.get(url), r = running.get(url);
  if (c && c.round === round && Date.now() - c.at < 4000 && answers.has(url)) return Promise.resolve(answers.get(url) as T);
  if (r && r.round === round) return r.p as Promise<T>;
  const mine = round;
  const p = api<T>(url).then((data) => {
    if (mine !== round) return load<T>(url); // something was changed while this was on its way
    const old = answers.get(url), same = old !== undefined && JSON.stringify(old) === JSON.stringify(data);
    checked.set(url, { at: Date.now(), round });
    if (!same) { answers.set(url, data); tell(); }
    return same ? (old as T) : data;
  }).finally(() => { if (running.get(url)?.p === p) running.delete(url); });
  running.set(url, { round, p });
  return p;
}
/** Loads addresses ahead of time, so the screen that needs them opens at once. */
export const warm = (...urls: string[]) => { for (const u of urls) load(u).catch(() => {}); };

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => { onUnauthorized = fn; };

type Opts = { method?: string; body?: unknown; signal?: AbortSignal };

/** A change that is already on its way is not sent twice, so a double click never saves something two times. */
export function api<T = unknown>(url: string, opts: Opts = {}): Promise<T> {
  if (!opts.method || opts.method === 'GET') return send<T>(url, opts);
  const key = `${opts.method} ${url} ${JSON.stringify(opts.body)}`, same = saving.get(key);
  if (same) return same as Promise<T>;
  round++;
  const p = send<T>(url, opts).finally(() => { round++; saving.delete(key); tell(); });
  saving.set(key, p); tell();
  return p;
}

/** Sends without marking anything as changed: for a question that needs a POST. */
export async function send<T>(url: string, opts: Opts): Promise<T> {
  const res = await fetch(url, {
    method: opts.method || 'GET',
    signal: opts.signal,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'horizon' },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    cache: 'no-store',
  }).catch((e) => { throw (e as Error).name === 'AbortError' ? e : new ApiError(0, 'No connection. Check your internet and try again.'); });
  // A broken or cancelled answer must never pass as an empty one
  const data = await res.json().catch((e) => { if (res.ok) throw e; return {}; });
  if (res.status === 401 && onUnauthorized) onUnauthorized();
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error || 'Something went wrong. Please try again.');
  return data as T;
}

/** Multipart upload with progress (fetch cannot report upload progress yet). */
export function upload<T = unknown>(url: string, form: FormData, onProgress?: (fraction: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.setRequestHeader('X-Requested-With', 'horizon');
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      round++;
      let data: { error?: string } = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status === 401 && onUnauthorized) onUnauthorized();
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as T);
      else reject(new ApiError(xhr.status, data.error || (xhr.status === 413 ? 'This photo is too large. Save it as JPG and try again.' : 'Upload failed. Please try again.')));
    };
    xhr.onerror = () => reject(new ApiError(0, 'No connection. Check your internet and try again.'));
    xhr.send(form);
  });
}

/** Vercel accepts at most 4.5 MB in one request. */
export const UPLOAD_LIMIT = 4_000_000;

/** Some phones give a photo no type, then its name has to tell. */
export const isPhoto = (f: File) => f.type.startsWith('image/') || (!f.type && /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));

/** Shrinks a phone photo (often 5–10 MB) to ~1–2 MB before upload. Falls back to the original. */
export async function compressImage(file: File, maxSide = 2000, quality = 0.82): Promise<File> {
  if (!isPhoto(file) || (file.size < 900_000 && /^image\/(jpeg|png|webp)$/.test(file.type))) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; // works on older iPhones too
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const jpeg = (q: number) => new Promise<Blob>((done, no) => canvas.toBlob((b) => (b ? done(b) : no(new Error('no picture'))), 'image/jpeg', q));
    let blob = await jpeg(quality);
    for (let q = quality - 0.12; blob.size > UPLOAD_LIMIT && q > 0.4; q -= 0.12) blob = await jpeg(q);
    if (blob.size >= file.size && /^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch { return file; }
}

/** Runs a DOM update inside a View Transition when the browser supports it. */
export function withTransition(update: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && document.documentElement.dataset.motion !== 'reduced') doc.startViewTransition(update);
  else update();
}
