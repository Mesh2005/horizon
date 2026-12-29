// Copies everything from data/horizon.db and data/uploads to your Supabase project, checks every row and photo,
// and only then switches the system over. The files on this computer are never changed or deleted.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import postgres from 'postgres';

const ENV = '.env', DATA = process.env.DATA_DIR || 'data', BUCKET = 'horizon-photos';
const stop = (m) => { console.error('\nStopped: ' + m + '\nNothing was switched. The system still uses the files on this computer.'); process.exit(1); };
if (!fs.existsSync(ENV)) stop('there is no .env file yet. Copy .env.example to .env and fill in the three values.');
process.loadEnvFile(ENV);
const { DATABASE_URL: url, SUPABASE_URL, SUPABASE_SECRET_KEY: key } = process.env;
if (process.env.DATABASE === 'supabase') { console.log('The system already uses Supabase. Nothing to do.'); process.exit(0); };
for (const [k, v] of Object.entries({ DATABASE_URL: url, SUPABASE_URL, SUPABASE_SECRET_KEY: key })) if (!v) stop(`${k} is empty in .env.`);
if (/\[YOUR-PASSWORD\]/i.test(url)) stop('DATABASE_URL still says [YOUR-PASSWORD]. Put your database password there.');
if (/^(sb_publishable_)/.test(key)) stop('SUPABASE_SECRET_KEY holds the public key. Use the secret key (sb_secret_...).');

const base = SUPABASE_URL.replace(/\/+$/, ''), auth = { apikey: key, Authorization: `Bearer ${key}` };
const storage = (p, init = {}) => fetch(`${base}/storage/v1/${p}`, { ...init, headers: { ...auth, ...init.headers }, signal: AbortSignal.timeout(90_000) });
const TABLES = ['users', 'lands', 'visits', 'photos', 'buyers', 'inquiries', 'lists', 'settings', 'activity', 'tasks', 'offers', 'deals', 'installments', 'documents', 'targets', 'land_views']; // logins are not copied: everyone logs in again
const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.heic': 'image/heic', '.heif': 'image/heif', '.pdf': 'application/pdf' };
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const sql = postgres(url, { max: 1, ssl: local ? false : 'require', prepare: false, connect_timeout: 20, onnotice: () => {},
  types: { number: { to: 20, from: [20, 1700], serialize: String, parse: Number } } });

try {
  const lite = new DatabaseSync(path.join(DATA, 'horizon.db'), { readOnly: true });
  console.log('1/4 Connecting and creating the tables...');
  await sql.unsafe(fs.readFileSync(new URL('../db/supabase.sql', import.meta.url), 'utf8')).simple();
  for (const t of TABLES) if ((await sql.unsafe(`SELECT COUNT(*) AS n FROM public.${t}`))[0].n > 0) throw new Error(`the table "${t}" in Supabase already has data. Use an empty project, so nothing is overwritten.`);

  console.log('2/4 Copying the photos...');
  const made = await storage('bucket', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }) });
  if (!made.ok && !/exist/i.test(await made.text())) throw new Error(`Supabase refused the photo folder (${made.status}). Check SUPABASE_URL and SUPABASE_SECRET_KEY.`);
  const info = await storage(`bucket/${BUCKET}`).then((r) => r.json());
  if (info.public !== false) throw new Error('the photo folder in Supabase is public. Deeds would be visible to everyone. Make it private first.');
  const files = lite.prepare('SELECT filename FROM photos UNION ALL SELECT filename FROM documents').all().map((r) => path.basename(r.filename)), sum = (b) => crypto.createHash('sha256').update(b).digest('hex');
  let done = 0;
  for (let i = 0; i < files.length; i += 3) await Promise.all(files.slice(i, i + 3).map(async (f) => {
    const data = fs.readFileSync(path.join(DATA, 'uploads', f));
    const up = await storage(`object/${BUCKET}/${f}`, { method: 'POST', body: data, headers: { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'x-upsert': 'true' } });
    if (!up.ok) throw new Error(`photo ${f} could not be saved (${up.status}).`);
    const back = Buffer.from(await (await storage(`object/${BUCKET}/${f}`)).arrayBuffer());
    if (sum(back) !== sum(data)) throw new Error(`photo ${f} came back different.`);
    if (++done % 25 === 0) console.log(`    ${done} of ${files.length}`);
  }));

  console.log('3/4 Copying and checking the data...');
  await sql.begin(async (tx) => {
    await tx.unsafe('SET LOCAL extra_float_digits = 1'); // Supabase rounds long numbers when showing them; compare the exact ones
    for (const t of TABLES) {
      const rows = lite.prepare(`SELECT * FROM ${t} ORDER BY 1`).all().map((r) => ({ ...r }));
      for (const r of rows) {
        const cols = Object.keys(r);
        await tx.unsafe(`INSERT INTO public.${t} (${cols.join(',')}) VALUES (${cols.map((_, i) => '$' + (i + 1)).join(',')})`, Object.values(r));
      }
      if (t !== 'settings') await tx.unsafe(`SELECT setval(pg_get_serial_sequence('public.${t}', 'id'), COALESCE((SELECT MAX(id) FROM public.${t}), 0) + 1, false)`);
      const back = await tx.unsafe(`SELECT * FROM public.${t}`), id = t === 'settings' ? 'key' : 'id', by = new Map(back.map((r) => [r[id], r]));
      const same = back.length === rows.length && rows.every((r) => Object.entries(r).every(([k, v]) => (by.get(r[id])?.[k] ?? null) === v));
      if (!same) throw new Error(`"${t}" came back different from the original.`);
      console.log(`    ${t}: ${rows.length} checked`);
    }
  });
  lite.close();

  console.log('4/4 Switching the system to Supabase...');
  const env = fs.readFileSync(ENV, 'utf8').replace(/^DATABASE=.*\r?\n?/gm, '').replace(/\s*$/, '\n');
  fs.writeFileSync(ENV, env + '\n# Added after everything was copied and checked. Remove this line to go back to the files on this computer.\nDATABASE=supabase\n');
  console.log(`\nDone. ${files.length} photos and all data are in Supabase. Restart the system to start using it.`);
  await sql.end();
} catch (e) { await sql.end({ timeout: 2 }).catch(() => {}); stop(e.message || String(e.code || e)); }
