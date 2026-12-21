// Creates the super admin, or gives an existing super admin a new password. You type the password here; it is never shown or stored as text.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const username = (process.argv[2] || 'sadmin').trim(), online = process.env.DATABASE === 'supabase';
const stop = (m) => { console.error('Stopped, nothing was changed: ' + m); process.exit(1); };
if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) stop('the username needs 3+ letters or numbers and no spaces.');
if (!process.stdin.isTTY && !process.env.HZ_TEST_INPUT) stop('run this in a terminal, so you can type the password.');

const ask = (q) => new Promise((done) => {
  const i = process.stdin; let text = '';
  process.stdout.write(q); i.setRawMode(true); i.resume(); i.setEncoding('utf8');
  const on = (s) => { for (const c of s) {
    if (c === '\u0003') { console.log(); process.exit(1); }
    if (c === '\r' || c === '\n') { i.setRawMode(false); i.pause(); i.off('data', on); console.log(); return done(text); }
    if (c === '\b' || c === '\u007f') { if (text) { text = text.slice(0, -1); process.stdout.write('\b \b'); } } else if (c >= ' ') { text += c; process.stdout.write('*'); }
  } };
  i.on('data', on);
});
let pw = process.env.HZ_TEST_INPUT;
if (!pw) { pw = await ask(`New password for ${username}: `); if (pw.length >= 8 && await ask('Type it again: ') !== pw) stop('the two passwords are different.'); }
if (pw.length < 8) stop('the password needs at least 8 characters.');
const salt = crypto.randomBytes(16), hash = `scrypt$${salt.toString('hex')}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`;

let all, run, close = async () => {};
try {
  if (online) {
    const { default: postgres } = await import('postgres'), url = process.env.DATABASE_URL || '';
    const sql = postgres(url, { max: 1, ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(url) ? false : 'require', prepare: false, connect_timeout: 20, onnotice: () => {} });
    const q = (s, p) => { let n = 0; return sql.unsafe(s.replace(/\?/g, () => '$' + ++n), p); };
    all = q; run = q; close = () => sql.end({ timeout: 3 });
  } else {
    const { DatabaseSync } = await import('node:sqlite'), d = new DatabaseSync(path.join(process.env.DATA_DIR || 'data', 'horizon.db'));
    all = async (s, p) => d.prepare(s).all(...p); run = async (s, p) => d.prepare(s).run(...p); close = async () => d.close();
  }
  const [u] = await all('SELECT id, is_super FROM users WHERE lower(username) = lower(?)', [username]);
  if (u && !u.is_super) throw new Error(`"${username}" is already an ordinary account. Choose another username.`);
  if (u) {
    await run('UPDATE users SET password_hash = ?, active = 1 WHERE id = ?', [hash, u.id]);
    await run('DELETE FROM sessions WHERE user_id = ?', [u.id]);
  } else await run("INSERT INTO users (name, username, password_hash, role, is_super) VALUES ('Super admin', ?, ?, 'admin', 1)", [username, hash]);
  console.log(`Done. ${u ? 'The password is changed' : 'The super admin is ready'}. Log in as "${username}" in the ${online ? 'live system (Supabase)' : 'system on this computer'}.`);
  await close();
} catch (e) { await close().catch(() => {}); stop(/is_super/.test(e.message) ? `the database is older than this version. ${online ? 'Run "npm run update-database" first.' : 'Start the system and open it once, then try again.'}` : e.message || e.code); }
