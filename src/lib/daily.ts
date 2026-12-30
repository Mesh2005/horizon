import 'server-only';
// What has to happen once a day: the backup, the message about late payments, and tidying up. Vercel starts it in the morning
// (vercel.json). If that did not happen, the first person who has the office open after nine does.
import { emptyOld } from './bin';
import { dailyBackup } from './backup';
import { forgetOldLogins } from './auth';
import { one, run } from './db';
import { allKept, drop } from './keep';
import { forgetOldTries } from './lock';
import { alertLate } from './push';
import { addDays, todayLK } from './util';

const KEY = 'daily';
/** The value is the day it last ran, with "#time" behind it when something failed. */
async function claim(today: string): Promise<string | null> {
  await run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING', KEY, '');
  const was = (await one<{ value: string }>('SELECT value FROM settings WHERE key = ?', KEY))?.value ?? '', [day, failed] = was.split('#');
  if (day === today && !(failed && Date.now() - Number(failed) > 3600_000)) return null;
  // Two servers may ask at the same moment: only the one that changes the row goes on
  return (await run('UPDATE settings SET value = ? WHERE key = ? AND value = ?', today, KEY, was)).changes ? was : null;
}

export async function runDaily(): Promise<boolean> {
  const today = todayLK(), was = await claim(today);
  if (was === null) return false;
  let failed = false;
  const step = async (name: string, fn: () => Promise<unknown>) => { try { await fn(); } catch (e) { failed = true; console.error(`Daily ${name}:`, e); } };
  await step('backup', () => dailyBackup(today));
  // Each late payment is told once: those since the last run, and never again when a failed run is repeated
  const [day] = was.split('#');
  if (day !== today) await step('late payments', () => alertLate(day || addDays(today, -1), today));
  await step('recycle bin', emptyOld);
  await step('logins', async () => { await forgetOldLogins(); await forgetOldTries(); });
  await step('sent marks', async () => { for (const [k, v] of await allKept<{ at: number }>('sent:')) if (Date.now() - v.at > 60 * 86400_000) await drop(`sent:${k}`); });
  if (failed) await run('UPDATE settings SET value = ? WHERE key = ?', `${today}#${Date.now()}`, KEY);
  return true;
}

let looked = 0;
/** Cheap enough to call often: it looks at most every ten minutes, and only after nine in the morning. */
export async function dailyIfMissed() {
  if (Date.now() - looked < 600_000 || new Date(Date.now() + 5.5 * 3600_000).getUTCHours() < 9) return;
  looked = Date.now();
  await runDaily().catch((e) => console.error('Daily:', e));
}
