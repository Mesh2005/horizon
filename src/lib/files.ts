import 'server-only';
// Uploaded photos: a private Supabase Storage bucket, or the data/uploads folder while the system runs locally.
import path from 'node:path';
import fs from 'node:fs/promises';
import { withLogo } from './watermark';
import { DATA_DIR, setting, UPLOAD_DIR, usesSupabase } from './db';

export const BUCKET = 'horizon-photos';
export const TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.heic': 'image/heic', '.heif': 'image/heif', '.pdf': 'application/pdf' };
const CACHE = path.join(DATA_DIR, 'cache');
const safe = (name: string) => path.basename(name);

async function storage(name: string, init: RequestInit = {}, bucket = BUCKET) {
  const key = setting('SUPABASE_SECRET_KEY'), base = setting('SUPABASE_URL').replace(/\/+$/, '');
  return fetch(`${base}/storage/v1/object/${bucket}/${safe(name)}`, { ...init, cache: 'no-store', signal: AbortSignal.timeout(60_000), headers: { ...init.headers, apikey: key, Authorization: `Bearer ${key}` } });
}

export async function savePhoto(name: string, data: Buffer) {
  if (!usesSupabase) return fs.writeFile(path.join(UPLOAD_DIR, safe(name)), data);
  const res = await storage(name, { method: 'POST', body: new Uint8Array(data), headers: { 'Content-Type': TYPES[path.extname(name).toLowerCase()] || 'application/octet-stream' } });
  if (!res.ok) throw new Error(`Photo storage answered ${res.status}`);
}

/** The original photo, or null when it does not exist. */
async function readPhoto(name: string): Promise<Buffer | null> {
  if (!usesSupabase) return fs.readFile(path.join(UPLOAD_DIR, safe(name))).catch(() => null);
  const res = await storage(name);
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

const SIZES = [160, 480, 1000], FULL = 2000;
/** A photo no wider than `width`. Small copies are made once and kept, so lists never load full-size photos. `mark` puts the small logo on it. */
export async function photo(name: string, width?: number, mark = false): Promise<{ data: Buffer; type: string } | null> {
  const ext = path.extname(name).toLowerCase(), w = (width ? SIZES.find((s) => s >= width) : undefined) ?? (mark ? FULL : undefined);
  const type = TYPES[ext] || 'application/octet-stream';
  if (!w) { const data = await readPhoto(name); return data && { data, type }; }
  const file = path.join(CACHE, `${safe(name)}.${w}${mark ? '.logo' : ''}.webp`);
  const kept = await fs.readFile(file).catch(() => null);
  if (kept) return { data: kept, type: 'image/webp' };
  const full = await readPhoto(name);
  if (!full) return null;
  try {
    const sharp = (await import('sharp')).default;
    const small = sharp(full).rotate().resize({ width: w, withoutEnlargement: true });
    const data = await (mark ? await withLogo(sharp, await small.png({ compressionLevel: 1 }).toBuffer()) : small).webp({ quality: mark && w === FULL ? 84 : 76 }).toBuffer();
    await fs.mkdir(CACHE, { recursive: true }).then(() => fs.writeFile(file, data)).catch(() => {}); // keeping a copy is only a speed-up
    return { data, type: 'image/webp' };
  } catch { return { data: full, type }; } // a format that cannot be made smaller here is sent as it is
}

/** Removes a photo and its small copies. The database row is already gone, so a failure only leaves an unused file. */
export async function removePhoto(name: string) {
  await Promise.all([...SIZES, FULL].flatMap((w) => ['', '.logo'].map((m) => fs.rm(path.join(CACHE, `${safe(name)}.${w}${m}.webp`), { force: true }))));
  try {
    if (!usesSupabase) await fs.rm(path.join(UPLOAD_DIR, safe(name)), { force: true });
    else { const res = await storage(name, { method: 'DELETE' }); if (!res.ok && res.status !== 404) throw new Error(`Photo storage answered ${res.status}`); }
  } catch (e) { console.error('Photo file not removed:', (e as Error).message); }
}

// The daily backups have a private place of their own: data/backups here, or a second private bucket that is made on first use.
const BACKUPS = 'horizon-backups', BACKUP_DIR = path.join(DATA_DIR, 'backups'), XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export async function saveBackup(name: string, data: Buffer) {
  if (!usesSupabase) { await fs.mkdir(BACKUP_DIR, { recursive: true }); return fs.writeFile(path.join(BACKUP_DIR, safe(name)), data); }
  const send = () => storage(name, { method: 'POST', body: new Uint8Array(data), headers: { 'Content-Type': XLSX, 'x-upsert': 'true' } }, BACKUPS);
  let res = await send();
  if (!res.ok) {
    const key = setting('SUPABASE_SECRET_KEY'), made = await fetch(`${setting('SUPABASE_URL').replace(/\/+$/, '')}/storage/v1/bucket`, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(20_000),
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: BACKUPS, name: BACKUPS, public: false }) });
    if (made.ok) res = await send();
  }
  if (!res.ok) throw new Error(`Backup storage answered ${res.status}`);
}
export async function readBackup(name: string): Promise<Buffer | null> {
  if (!usesSupabase) return fs.readFile(path.join(BACKUP_DIR, safe(name))).catch(() => null);
  const res = await storage(name, {}, BACKUPS);
  return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
}
export async function dropBackup(name: string) {
  if (!usesSupabase) return fs.rm(path.join(BACKUP_DIR, safe(name)), { force: true });
  const res = await storage(name, { method: 'DELETE' }, BACKUPS);
  if (!res.ok && res.status !== 404 && res.status !== 400) throw new Error(`Backup storage answered ${res.status}`);
}
