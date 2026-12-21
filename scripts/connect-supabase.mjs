// Asks for the two private Supabase values, checks both, saves them in .env and then starts the move.
// What is typed is never shown on the screen or sent anywhere except to Supabase.
import fs from 'node:fs';
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';
import postgres from 'postgres';

const env = fs.readFileSync('.env', 'utf8');
const get = (k) => env.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1].trim() || '';
if (/^DATABASE=supabase/m.test(env)) { console.log('Horizon already uses Supabase. Nothing to do.'); process.exit(0); }
const url = get('DATABASE_URL'), api = get('SUPABASE_URL').replace(/\/+$/, '');
const at = url.match(/^postgres(?:ql)?:\/\/([^:]+):.*@([^@]+)$/);
if (!at || !api) { console.log('The project address is missing in .env.'); process.exit(1); }

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
let hide = false;
const write = rl._writeToOutput?.bind(rl);
if (write) rl._writeToOutput = (s) => { if (!hide) write(s); };
const lines = rl[Symbol.asyncIterator]();
const ask = async (q) => { process.stdout.write(q); hide = true; const { value, done } = await lines.next(); hide = false; process.stdout.write('\n'); if (done) process.exit(1); return value.trim(); };

console.log('\nConnecting Horizon to Supabase. What you type or paste stays hidden. Press Enter after each one.\n');

let good = '';
for (let i = 0; i < 3 && !good; i++) {
  const pw = await ask('1. Database password: ');
  if (!pw) { console.log('   Nothing was typed.'); continue; }
  const full = `postgresql://${at[1]}:${encodeURIComponent(pw)}@${at[2]}`; // special characters are made safe here
  const sql = postgres(full, { max: 1, ssl: 'require', prepare: false, connect_timeout: 20, onnotice: () => {} });
  try { await sql`SELECT 1`; good = full; console.log('   Password is correct.'); } catch (e) {
    console.log(/password|authentication/i.test(e.message) ? '   Wrong password. You can reset it in Supabase: Database > Settings.' : `   Could not connect: ${e.message}`);
  }
  await sql.end({ timeout: 2 }).catch(() => {});
}
if (!good) { console.log('\nStopped. Nothing was changed.'); process.exit(1); }

let key = '';
for (let i = 0; i < 3 && !key; i++) {
  const k = await ask('2. Secret key (Project Settings > API Keys, starts with sb_secret_): ');
  if (k.startsWith('sb_publishable_')) { console.log('   That is the public key. Copy the one under "Secret keys".'); continue; }
  if (!/^(sb_secret_|eyJ)[\w.-]+$/.test(k)) { console.log('   That does not look like a secret key.'); continue; }
  const r = await fetch(`${api}/storage/v1/bucket`, { headers: { apikey: k, Authorization: `Bearer ${k}` }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (r?.ok) { key = k; console.log('   Key is correct.'); } else console.log(`   Supabase did not accept this key${r ? ` (${r.status})` : ''}. Is it from the same project?`);
}
rl.close();
if (!key) { console.log('\nStopped. Nothing was changed.'); process.exit(1); }

fs.writeFileSync('.env', env.replace(/^DATABASE_URL=.*$/m, () => `DATABASE_URL=${good}`).replace(/^SUPABASE_SECRET_KEY=.*$/m, () => `SUPABASE_SECRET_KEY=${key}`));
console.log('\nSaved. Moving your data now...\n');
process.exit(spawnSync(process.execPath, ['--no-warnings', 'scripts/move-to-supabase.mjs'], { stdio: 'inherit' }).status ?? 1);
