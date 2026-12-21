// Puts the three Supabase values from .env into your Vercel project and rebuilds the live site.
// The values go straight from the file to Vercel. They are never shown, copied or written anywhere else.
import { spawnSync } from 'node:child_process';

const SITE = 'horizon-alpha-eight.vercel.app', NAMES = ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_SECRET_KEY'];
const stop = (m) => { console.log(`\nStopped: ${m}`); process.exit(1); };
process.loadEnvFile('.env');
for (const n of NAMES) if (!process.env[n]) stop(`${n} is empty in .env.`);
if (!/^postgresql:\/\/postgres\.[a-z0-9]+:.+@.+\.pooler\.supabase\.com:\d+\/postgres$/.test(process.env.DATABASE_URL)) stop('DATABASE_URL in .env does not look right.');

// Every word of these commands is fixed text; the values themselves only go in through "input"
const values = Object.fromEntries(NAMES.map((n) => [n, process.env[n]]));
const env = { ...process.env }; for (const n of NAMES) delete env[n];
const vercel = (args, opts = {}) => spawnSync(`vercel ${args}`, { shell: true, encoding: 'utf8', env, ...opts });

console.log('\n1/4 Checking your Vercel login...');
if (vercel('whoami').status !== 0) {
  console.log('    A browser page will open. Log in with the account that owns the Horizon project.\n');
  if (vercel('login', { stdio: 'inherit' }).status !== 0) stop('the Vercel login was not finished.');
}

console.log('2/4 Finding the project of the live site...');
const about = vercel(`inspect ${SITE}`), name = `${about.stdout}\n${about.stderr}`.match(/^\s*name\s+([a-z0-9._-]+)\s*$/im)?.[1];
if (about.status !== 0 || !name) stop(`this Vercel account cannot open ${SITE}. Is it the right account?`);
if (vercel(`link --yes --project ${name}`).status !== 0) stop(`could not connect to the project "${name}".`);
console.log(`    Found "${name}".`);

console.log('3/4 Saving the values...');
for (const n of NAMES) {
  const r = vercel(`env add ${n} production --force --sensitive`, { input: values[n] });
  if (r.status !== 0) stop(`${n} was not saved. ${`${r.stderr}`.split('\n').find((l) => /error/i.test(l)) || ''}`.replaceAll(values[n], '***'));
  console.log(`    ${n} saved`);
}

console.log('4/4 Rebuilding the live site (about a minute)...');
if (vercel(`redeploy ${SITE} --target production`).status !== 0) stop('the values are saved, but the rebuild did not start. In Vercel, open Deployments and choose Redeploy.');
for (let i = 0; i < 12; i++) {
  const r = await fetch(`https://${SITE}/api/public/settings`, { signal: AbortSignal.timeout(20_000) }).then(async (x) => ({ ok: x.ok, data: await x.json() })).catch(() => null);
  if (r?.ok) { console.log('\nDone. The live site is connected to Supabase.'); process.exit(0); }
  if (i === 11) stop(`the values are saved, but the live site says: ${r?.data?.error || 'no answer'}`);
  await new Promise((d) => setTimeout(d, 5000));
}
