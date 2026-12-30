import 'server-only';
// Small things that need no table of their own live in the settings table under a name with a prefix, such as "bin:…".
import { all, one, run } from './db';

export const keep = (key: string, value: unknown) => run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, JSON.stringify(value));
export const drop = (key: string) => run('DELETE FROM settings WHERE key = ?', key);
const read = <T>(v: string | null | undefined): T | null => { try { return v ? (JSON.parse(v) as T) : null; } catch { return null; } };
export const kept = async <T>(key: string) => read<T>((await one<{ value: string }>('SELECT value FROM settings WHERE key = ?', key))?.value);
export async function allKept<T>(prefix: string): Promise<[string, T][]> {
  const rows = await all<{ key: string; value: string }>('SELECT key, value FROM settings WHERE key LIKE ? ORDER BY key', prefix + '%');
  return rows.map((r) => [r.key.slice(prefix.length), read<T>(r.value)] as [string, T | null]).filter((r): r is [string, T] => r[1] !== null);
}
/** Saves something once: a phone that lost its answer may ask again, and then gets the number of what it already saved. */
export async function sentBefore(key: unknown): Promise<{ key: string | null; id: number | null }> {
  const k = typeof key === 'string' && /^[\w-]{16,60}$/.test(key) ? `sent:${key}` : null;
  return { key: k, id: k ? (await kept<{ id: number }>(k))?.id ?? null : null };
}
export const rememberSent = (key: string | null, id: number) => (key ? keep(key, { id, at: Date.now() }) : null);
