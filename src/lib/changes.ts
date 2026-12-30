import 'server-only';
// One small mark in the database that is new after every saved change. Open screens ask for it every few seconds
// and load their data again only when it is different, so everybody works with the same numbers.
import { one, run } from './db';

const KEY = 'last_change';
/** These save nothing that another screen shows. */
const QUIET = ['/api/login', '/api/logout', '/api/alerts', '/api/me/password', '/api/lands/duplicate', '/api/lands/locate', '/api/lands/locate/check', '/api/public/views', '/api/backup', '/api/push', '/api/cron/daily'];
export const isQuiet = (path: string) => QUIET.includes(path);

/** Never stops the saving that called it. */
export const markChange = () => run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', KEY, crypto.randomUUID())
  .catch((e) => { console.error('Could not mark a change:', e); });
export const lastChange = async () => (await one<{ value: string }>('SELECT value FROM settings WHERE key = ?', KEY))?.value ?? '';
