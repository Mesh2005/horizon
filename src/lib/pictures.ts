import 'server-only';
// The profile picture of each person. The file name is kept in the settings table, so the users table did not have to change.
import crypto from 'node:crypto';
import { all, one, run } from './db';
import { removePhoto, savePhoto } from './files';

const KEY = 'picture:';
export const pictureOf = async (userId: number) => (await one<{ value: string }>('SELECT value FROM settings WHERE key = ?', KEY + userId))?.value || null;
export async function allPictures(): Promise<Map<number, string>> {
  return new Map((await all<{ key: string; value: string }>('SELECT key, value FROM settings WHERE key LIKE ?', KEY + '%')).map((r) => [Number(r.key.slice(KEY.length)), r.value]));
}
/** A small square. Null when the file is not a picture that can be read. */
export async function setPicture(userId: number, file: Buffer): Promise<string | null> {
  const sharp = (await import('sharp')).default;
  const data = await sharp(file).rotate().resize(320, 320, { fit: 'cover' }).webp({ quality: 82 }).toBuffer().catch(() => null);
  if (!data) return null;
  const old = await pictureOf(userId), name = `${crypto.randomBytes(16).toString('hex')}.webp`;
  await savePhoto(name, data);
  await run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', KEY + userId, name);
  if (old) await removePhoto(old);
  return name;
}
export async function dropPicture(userId: number) {
  const old = await pictureOf(userId);
  if (!old) return;
  await run('DELETE FROM settings WHERE key = ?', KEY + userId);
  await removePhoto(old);
}
/** Changes with every new picture, so browsers never show an old one. */
export const pictureUrl = (userId: number, name: string | null | undefined) => (name ? `/api/pictures/${userId}?v=${name.slice(0, 8)}` : null);
