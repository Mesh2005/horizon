import 'server-only';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { AsyncLocalStorage } from 'node:async_hooks';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import postgres from 'postgres';
import type { ListName, Lists, Settings } from './types';

/** On Vercel there is no lasting disk: only a temporary folder, and never a database file. */
export const onVercel = Boolean(process.env.VERCEL);
export const DATA_DIR = process.env.DATA_DIR || (onVercel ? path.join(os.tmpdir(), 'horizon') : path.join(process.cwd(), 'data'));
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
/** Set in .env by "npm run move-to-supabase" once everything has been copied and checked. */
export const usesSupabase = process.env.DATABASE === 'supabase' || onVercel;

export class NotConnected extends Error {}

/** A server setting without what often slips in when pasting: spaces, quotes, or the name itself. */
export const setting = (name: string) => (process.env[name] || '').trim().replace(new RegExp(`^${name}\\s*=\\s*`), '').replace(/^(["'])(.*)\1$/, '$2').trim();

/** Says in plain words why the database cannot be opened, never showing an address or password. Null for any other error. */
export function connectionProblem(e: unknown): string | null {
  const x = e as { code?: string; message?: string } | null, code = x?.code || '', text = x?.message || '';
  if (e instanceof NotConnected) return text;
  if (code === '28P01' || /password authentication|SASL/i.test(text)) return 'The database password in DATABASE_URL is wrong.';
  if (/tenant|user not found/i.test(text)) return 'DATABASE_URL points to a project or region that does not exist.';
  if (code === 'ERR_INVALID_URL' || /invalid url|URI malformed/i.test(text)) return 'DATABASE_URL is not a complete address.';
  if (['ENOTFOUND', 'ENETUNREACH', 'EHOSTUNREACH', 'EAI_AGAIN', 'EADDRNOTAVAIL', 'ECONNREFUSED', 'CONNECT_TIMEOUT', 'ETIMEDOUT'].includes(code)) return `The address in DATABASE_URL cannot be reached (${code}).`;
  if (code === '42P01') return 'The database is empty. Is DATABASE_URL from the right project?';
  if (code === '3D000') return 'DATABASE_URL names a database that does not exist.';
  return null;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('admin','office','field','partner')),
  phone TEXT, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  is_super INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS lands (
  id INTEGER PRIMARY KEY, land_code TEXT UNIQUE, road_facing TEXT, perches REAL, acres REAL, total_perches REAL,
  price_per_perch INTEGER, price_per_acre INTEGER, total_price INTEGER, property_type TEXT, deed_type TEXT,
  distance_km REAL, town TEXT, city TEXT, owner_name TEXT, owner_phone TEXT, location TEXT, maps_link TEXT,
  selling_points TEXT, status TEXT NOT NULL DEFAULT 'New lead', date_added TEXT, lead_source TEXT, notes TEXT,
  is_public INTEGER NOT NULL DEFAULT 0, public_title TEXT, public_description TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL, updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY, land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, visit_date TEXT NOT NULL, notes TEXT, lat REAL, lng REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY, land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE CASCADE,
  visit_id INTEGER REFERENCES visits(id) ON DELETE SET NULL, kind TEXT NOT NULL CHECK (kind IN ('property','deed')),
  filename TEXT NOT NULL, original_name TEXT, show_public INTEGER NOT NULL DEFAULT 0, is_cover INTEGER NOT NULL DEFAULT 0,
  uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS buyers (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT, email TEXT, budget_min INTEGER, budget_max INTEGER,
  perches_min REAL, perches_max REAL, property_types TEXT, areas TEXT, max_distance_km REAL, must_have TEXT,
  status TEXT NOT NULL DEFAULT 'Active', source TEXT, notes TEXT, created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS inquiries (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('sell','buy','contact','listing')), name TEXT NOT NULL,
  phone TEXT NOT NULL, email TEXT, area TEXT, perches REAL, price INTEGER, property_type TEXT, budget_max INTEGER,
  land_code TEXT, message TEXT, status TEXT NOT NULL DEFAULT 'New',
  converted_land_id INTEGER REFERENCES lands(id) ON DELETE SET NULL, converted_buyer_id INTEGER REFERENCES buyers(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS lists (
  id INTEGER PRIMARY KEY, list_name TEXT NOT NULL, value TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0, UNIQUE (list_name, value)
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  land_id INTEGER REFERENCES lands(id) ON DELETE SET NULL, action TEXT NOT NULL, details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS match_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE CASCADE,
  buyer_id INTEGER NOT NULL REFERENCES buyers(id) ON DELETE CASCADE, pct INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (land_id, buyer_id)
);
CREATE INDEX IF NOT EXISTS idx_photos_land ON photos(land_id);
CREATE INDEX IF NOT EXISTS idx_visits_land ON visits(land_id);
CREATE INDEX IF NOT EXISTS idx_activity_land ON activity(land_id);
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY, type TEXT NOT NULL CHECK (type IN ('call','visit')), due_date TEXT NOT NULL, due_time TEXT, note TEXT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, land_id INTEGER REFERENCES lands(id) ON DELETE CASCADE,
  buyer_id INTEGER REFERENCES buyers(id) ON DELETE CASCADE, inquiry_id INTEGER REFERENCES inquiries(id) ON DELETE CASCADE,
  done_at TEXT, done_by INTEGER REFERENCES users(id) ON DELETE SET NULL, result TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY, land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE CASCADE,
  buyer_id INTEGER REFERENCES buyers(id) ON DELETE SET NULL, buyer_name TEXT NOT NULL, amount INTEGER NOT NULL,
  advance INTEGER, advance_date TEXT, status TEXT NOT NULL DEFAULT 'Open', note TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS deals (
  id INTEGER PRIMARY KEY, land_id INTEGER NOT NULL UNIQUE REFERENCES lands(id) ON DELETE CASCADE,
  buyer_id INTEGER REFERENCES buyers(id) ON DELETE SET NULL, buyer_name TEXT NOT NULL, sale_date TEXT NOT NULL,
  final_price INTEGER NOT NULL, commission INTEGER, advance INTEGER, notes TEXT,
  sold_by INTEGER REFERENCES users(id) ON DELETE SET NULL, created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS installments (
  id INTEGER PRIMARY KEY, deal_id INTEGER NOT NULL REFERENCES deals(id) ON DELETE CASCADE, due_date TEXT NOT NULL,
  amount INTEGER NOT NULL, paid_date TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY, land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('deed','plan','owner_id','other')), filename TEXT NOT NULL, original_name TEXT,
  uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS targets (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  calls INTEGER NOT NULL DEFAULT 0, visits INTEGER NOT NULL DEFAULT 0, sales INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS land_views (
  id INTEGER PRIMARY KEY, land_id INTEGER NOT NULL REFERENCES lands(id) ON DELETE CASCADE, day TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0, UNIQUE (land_id, day)
);
CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_offers_land ON offers(land_id);
CREATE INDEX IF NOT EXISTS idx_installments_deal ON installments(deal_id);
CREATE INDEX IF NOT EXISTS idx_documents_land ON documents(land_id);
`;

/** A land gets this status when a buyer pays an advance. */
export const RESERVED = 'Reserved';

// Dropdown lists, taken from the "Lists" tab of the Horizon Land Inventory sheet.
export const DEFAULT_LISTS: Record<ListName, string[]> = {
  road: ['Puttalam Road', 'Negombo Road', 'Colombo Road', 'Dambulla Road', 'Kandy Road', 'Out of Kurunegala', 'Other'],
  property_type: ['Land only', 'With house', 'With building'],
  deed_type: ['Sinnakkara', 'Bim Saviya', 'Swarnabhoomi', 'Jayabhoomi', 'Grant', 'Permit', 'Prescriptive title', 'Other / not sure'],
  status: ['New lead', 'Called', 'Verified', 'Listed', 'Negotiating', RESERVED, 'Sold', 'Dropped'],
  selling_point: ['Near school', 'Main road frontage', 'Tar road access', 'Electricity', 'Water', 'Flat land', 'Corner plot',
    'Near hospital', 'Near town', 'Near bus route', 'Clear deed', 'Fenced'],
};
export const LIST_NAMES = Object.keys(DEFAULT_LISTS) as ListName[];

export const DEFAULT_SETTINGS: Settings = {
  company_name: 'Horizon', tagline: 'Find the land that fits — faster.', phone: '', whatsapp: '', email: '',
  address: 'Kurunegala, Sri Lanka', facebook: '',
};

/** Adds columns that older databases do not have yet. */
function upgrade(d: DatabaseSync) {
  const have = new Set((d.prepare('PRAGMA table_info(lands)').all() as { name: string }[]).map((c) => c.name));
  // Map position. pin_from: 'map' = clicked by staff, 'link' = read from the Google link, 'none' = the link holds no position.
  for (const [name, type] of [['lat', 'REAL'], ['lng', 'REAL'], ['pin_from', 'TEXT'], ['legal_checks', 'TEXT'], ['negotiable', 'INTEGER NOT NULL DEFAULT 0']]) if (!have.has(name)) d.exec(`ALTER TABLE lands ADD COLUMN ${name} ${type}`);
  if (!(d.prepare('PRAGMA table_info(users)').all() as { name: string }[]).some((c) => c.name === 'is_super')) d.exec('ALTER TABLE users ADD COLUMN is_super INTEGER NOT NULL DEFAULT 0');
  // The list of allowed roles is part of the table, and SQLite can only change that by making the table again
  const users = (d.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get() as { sql: string }).sql;
  if (!users.includes("'partner'")) {
    d.exec('PRAGMA foreign_keys = OFF; BEGIN');
    try {
      d.exec(users.replace(/^CREATE TABLE "?users"?/, 'CREATE TABLE users_new').replace("'field')", "'field','partner')"));
      d.exec('INSERT INTO users_new SELECT * FROM users; DROP TABLE users; ALTER TABLE users_new RENAME TO users; COMMIT');
    } catch (e) { d.exec('ROLLBACK'); throw e; } finally { d.exec('PRAGMA foreign_keys = ON'); }
  }
  const add = (table: string, name: string, type: string) => { if (!(d.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === name)) d.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`); };
  add('photos', 'sort', 'INTEGER NOT NULL DEFAULT 0');
  add('buyers', 'stage', 'TEXT');
  // A changed link is read again, unless staff already placed the pin by hand.
  d.exec(`CREATE TRIGGER IF NOT EXISTS lands_link_changed AFTER UPDATE OF maps_link ON lands
    WHEN OLD.maps_link IS NOT NEW.maps_link AND NEW.pin_from IS NOT 'map'
    BEGIN UPDATE lands SET lat = NULL, lng = NULL, pin_from = NULL WHERE id = NEW.id; END`);
}

function open(): DatabaseSync {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const d = new DatabaseSync(path.join(DATA_DIR, 'horizon.db'));
  d.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  d.exec(SCHEMA);
  upgrade(d);
  if ((d.prepare('SELECT COUNT(*) AS n FROM lists').get() as { n: number }).n === 0) {
    const ins = d.prepare('INSERT INTO lists (list_name, value, sort) VALUES (?, ?, ?)');
    for (const [name, values] of Object.entries(DEFAULT_LISTS)) values.forEach((v, i) => ins.run(name, v, i));
  }
  const insSetting = d.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) insSetting.run(k, v);
  d.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  return d;
}

type P = SQLInputValue;
interface Engine { query: (sql: string, params: P[]) => Promise<Record<string, unknown>[]>; write: (sql: string, params: P[]) => Promise<{ changes: number; id: number }>; tx: <T>(fn: () => Promise<T>) => Promise<T> }

/** The database file on this computer. There is one connection, so other work waits while a transaction runs. */
function localEngine(): Engine {
  const d = open(), inside = new AsyncLocalStorage<true>();
  let last: Promise<unknown> = Promise.resolve(), running = 0;
  const wait = () => running > 0 && !inside.getStore();
  return {
    query: async (sql, params) => { while (wait()) await last.catch(() => {}); return d.prepare(sql).all(...params) as Record<string, unknown>[]; },
    write: async (sql, params) => { while (wait()) await last.catch(() => {}); const r = d.prepare(sql).run(...params); return { changes: Number(r.changes), id: Number(r.lastInsertRowid) }; },
    tx: async (fn) => {
      while (wait()) await last.catch(() => {});
      running++;
      const work = inside.run(true, async () => {
        d.exec('BEGIN');
        try { const r = await fn(); d.exec('COMMIT'); return r; } catch (e) { d.exec('ROLLBACK'); throw e; } finally { running--; }
      });
      last = work; return work;
    },
  };
}

const NOW = "to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD HH24:MI:SS')";
/** The queries are written for SQLite. These are the few places where Postgres says it differently. */
export function toPostgres(sql: string): string {
  let n = 0;
  const out = sql.replace(/\?/g, () => `$${++n}`).replace(/datetime\('now'\)/g, NOW)
    .replace(/date\('now', '(-\d+ day)'\)/g, "to_char((now() AT TIME ZONE 'utc') + interval '$1', 'YYYY-MM-DD')");
  return /^\s*INSERT INTO (?!settings|sessions)/i.test(out) ? out + ' RETURNING id' : out;
}

function supabaseEngine(): Engine {
  let url = setting('DATABASE_URL');
  // Vercel runs many short copies of the server. Supabase's port 6543 is made for that; 5432 would run out of connections.
  if (onVercel) url = url.replace(/(\.pooler\.supabase\.com):5432\b/, '$1:6543');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const missing = ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_SECRET_KEY'].filter((k) => !setting(k));
  if (missing.length) throw new NotConnected(`Missing server settings: ${missing.join(', ')}.`);
  if (/\[?YOUR-(DATABASE-)?PASSWORD\]?/i.test(url)) throw new NotConnected('DATABASE_URL still has the example password in it.');
  if (!/^postgres(ql)?:\/\//.test(url)) throw new NotConnected('DATABASE_URL must start with postgresql://');
  if (/@db\.[a-z0-9]+\.supabase\.co/.test(url) && onVercel) throw new NotConnected('DATABASE_URL is the direct address. Vercel needs the Session pooler address.');
  const number = { to: 20, from: [20, 1700], serialize: (x: number) => String(x), parse: (x: string) => Number(x) };
  const sql = postgres(url, {
    max: Number(process.env.DB_POOL) || (onVercel ? 3 : 6), idle_timeout: onVercel ? 20 : 0, max_lifetime: 1800, connect_timeout: 15, ssl: local ? false : 'require',
    prepare: !/:6543\//.test(url), types: { number }, onnotice: () => {},
  });
  const inside = new AsyncLocalStorage<postgres.TransactionSql>();
  // NaN means "not a number was asked for": SQLite reads that as nothing found, so Postgres does too
  const go = (q: string, params: P[]) => (inside.getStore() ?? sql).unsafe(toPostgres(q), params.map((v) => (v === undefined || Number.isNaN(v) ? null : v)) as never[], { prepare: !/:6543\//.test(url) });
  return {
    query: async (q, params) => [...(await go(q, params))] as Record<string, unknown>[],
    write: async (q, params) => { const r = await go(q, params); return { changes: r.count, id: Number(r[0]?.id ?? 0) }; },
    tx: async <T>(fn: () => Promise<T>) => (await sql.begin((t) => inside.run(t, fn))) as T,
  };
}

// One connection per server process (survives hot reloads in development). Opened on first use, so building needs no database.
const g = globalThis as unknown as { __horizonEngine?: Engine };
const engine = () => (g.__horizonEngine ??= usesSupabase ? supabaseEngine() : localEngine());

export const all = async <T>(sql: string, ...params: P[]) => (await engine().query(sql, params)) as T[];
export const one = async <T>(sql: string, ...params: P[]) => (await engine().query(sql, params))[0] as T | undefined;
export const run = (sql: string, ...params: P[]) => engine().write(sql, params);
/** Runs everything inside `fn` as one step: all of it is saved, or none of it. */
export const tx = <T>(fn: () => Promise<T>) => engine().tx(fn);
/** Inside tx(): undoes only this part when it fails, and lets the rest go on. */
export async function attempt<T>(fn: () => Promise<T>): Promise<T> {
  await run('SAVEPOINT part');
  try { const r = await fn(); await run('RELEASE SAVEPOINT part'); return r; } catch (e) { await run('ROLLBACK TO SAVEPOINT part'); throw e; }
}

export async function getSettings(): Promise<Settings> {
  const out = { ...DEFAULT_SETTINGS };
  for (const r of await all<{ key: keyof Settings; value: string }>(`SELECT key, value FROM settings WHERE key IN (${Object.keys(DEFAULT_SETTINGS).map(() => '?').join(', ')})`, ...Object.keys(DEFAULT_SETTINGS))) if (r.key in DEFAULT_SETTINGS) out[r.key] = r.value ?? '';
  return out;
}

/** Kept apart from getSettings(), which the public website can read. */
export const getMapKey = async () => (await one<{ value: string }>("SELECT value FROM settings WHERE key = 'google_maps_key'"))?.value || '';

export async function getLists(): Promise<Lists> {
  const out = Object.fromEntries(LIST_NAMES.map((n) => [n, []])) as unknown as Lists;
  for (const r of await all<{ id: number; list_name: ListName; value: string }>('SELECT id, list_name, value FROM lists ORDER BY list_name, sort, id')) {
    (out[r.list_name] ||= []).push({ id: r.id, value: r.value });
  }
  // Systems that are older than this status do not have it in their list yet
  if (!out.status.some((x) => x.value === RESERVED)) { const at = out.status.findIndex((x) => x.value === 'Sold'); out.status.splice(at < 0 ? out.status.length : at, 0, { id: 0, value: RESERVED }); }
  return out;
}
