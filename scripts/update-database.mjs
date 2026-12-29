// Adds tables and columns that a newer version of Horizon needs to your Supabase project. It only adds: no row is changed or removed.
import fs from 'node:fs';
import postgres from 'postgres';

process.loadEnvFile('.env');
const url = process.env.DATABASE_URL || '';
if (process.env.DATABASE !== 'supabase') { console.log('This system uses the file on this computer, which updates itself. Nothing to do.'); process.exit(0); }
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const sql = postgres(url, { max: 1, ssl: local ? false : 'require', prepare: false, connect_timeout: 20, onnotice: () => {} });
const TABLES = ['users', 'lands', 'visits', 'photos', 'buyers', 'inquiries', 'lists', 'settings', 'activity'];
const count = async (db) => { const out = {}; for (const t of TABLES) out[t] = Number((await db.unsafe(`SELECT COUNT(*) AS n FROM public.${t}`))[0].n); return JSON.stringify(out); };
try {
  await sql.begin(async (tx) => { // all or nothing
    await tx.unsafe("SET LOCAL lock_timeout = '10s'");
    const before = await count(tx);
    await tx.unsafe(fs.readFileSync(new URL('../db/supabase.sql', import.meta.url), 'utf8')).simple();
    if (await count(tx) !== before) throw new Error('the number of rows changed, so everything was undone.');
    const NEW = ['match_alerts', 'tasks', 'offers', 'deals', 'installments', 'documents', 'targets', 'land_views'];
    const locked = await tx`SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relrowsecurity AND c.relname = ANY(${NEW})`;
    if (locked.length !== NEW.length) throw new Error('a new table is not locked for outsiders, so everything was undone.');
    if (!(await tx`SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'is_super'`).length) throw new Error('the super admin column is missing, so everything was undone.');
    if (!(await tx`SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'lands' AND column_name = 'legal_checks'`).length) throw new Error('the legal checks column is missing, so everything was undone.');
    if (!(await tx`SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'lands' AND column_name = 'negotiable'`).length) throw new Error('the negotiable column is missing, so everything was undone.');
    if (!(await tx`SELECT 1 FROM pg_constraint WHERE conrelid = 'public.users'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%partner%'`).length) throw new Error('the partner role is not allowed yet, so everything was undone.');
    console.log('Your data is unchanged: ' + before);
  });
  console.log('Done. The database is ready for the new version.');
} catch (e) { console.error('Stopped, nothing was changed: ' + (e.message || e.code)); process.exitCode = 1; }
await sql.end({ timeout: 3 }).catch(() => {});
