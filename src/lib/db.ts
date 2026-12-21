import 'server-only';
import path from 'node:path';
import fs from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { ListName, Lists, Settings } from './types';

export const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('admin','office','field')),
  phone TEXT, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now'))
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
CREATE INDEX IF NOT EXISTS idx_photos_land ON photos(land_id);
CREATE INDEX IF NOT EXISTS idx_visits_land ON visits(land_id);
CREATE INDEX IF NOT EXISTS idx_activity_land ON activity(land_id);
`;

// Dropdown lists, taken from the "Lists" tab of the Horizon Land Inventory sheet.
export const DEFAULT_LISTS: Record<ListName, string[]> = {
  road: ['Puttalam Road', 'Negombo Road', 'Colombo Road', 'Dambulla Road', 'Kandy Road', 'Out of Kurunegala', 'Other'],
  property_type: ['Land only', 'With house', 'With building'],
  deed_type: ['Sinnakkara', 'Bim Saviya', 'Swarnabhoomi', 'Jayabhoomi', 'Grant', 'Permit', 'Prescriptive title', 'Other / not sure'],
  status: ['New lead', 'Called', 'Verified', 'Listed', 'Negotiating', 'Sold', 'Dropped'],
  selling_point: ['Near school', 'Main road frontage', 'Tar road access', 'Electricity', 'Water', 'Flat land', 'Corner plot',
    'Near hospital', 'Near town', 'Near bus route', 'Clear deed', 'Fenced'],
};
export const LIST_NAMES = Object.keys(DEFAULT_LISTS) as ListName[];

const DEFAULT_SETTINGS: Settings = {
  company_name: 'Horizon', tagline: 'Find the land that fits — faster.', phone: '', whatsapp: '', email: '',
  address: 'Kurunegala, Sri Lanka', facebook: '',
};

/** Adds columns that older databases do not have yet. */
function upgrade(d: DatabaseSync) {
  const have = new Set((d.prepare('PRAGMA table_info(lands)').all() as { name: string }[]).map((c) => c.name));
  // Map position. pin_from: 'map' = clicked by staff, 'link' = read from the Google link, 'none' = the link holds no position.
  for (const [name, type] of [['lat', 'REAL'], ['lng', 'REAL'], ['pin_from', 'TEXT']]) if (!have.has(name)) d.exec(`ALTER TABLE lands ADD COLUMN ${name} ${type}`);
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

// One connection per server process (survives hot reloads in development).
const g = globalThis as unknown as { __horizonDb?: DatabaseSync };
export const db: DatabaseSync = g.__horizonDb ?? (g.__horizonDb = open());

type P = SQLInputValue;
export const one = <T>(sql: string, ...params: P[]) => db.prepare(sql).get(...params) as T | undefined;
export const all = <T>(sql: string, ...params: P[]) => db.prepare(sql).all(...params) as T[];
export const run = (sql: string, ...params: P[]) => {
  const r = db.prepare(sql).run(...params);
  return { changes: Number(r.changes), id: Number(r.lastInsertRowid) };
};

export function tx<T>(fn: () => T): T {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

export function getSettings(): Settings {
  const out = { ...DEFAULT_SETTINGS };
  for (const r of all<{ key: keyof Settings; value: string }>('SELECT key, value FROM settings')) if (r.key in DEFAULT_SETTINGS) out[r.key] = r.value ?? '';
  return out;
}

/** Kept apart from getSettings(), which the public website can read. */
export const getMapKey = () => one<{ value: string }>("SELECT value FROM settings WHERE key = 'google_maps_key'")?.value || '';

export function getLists(): Lists {
  const out = Object.fromEntries(LIST_NAMES.map((n) => [n, []])) as unknown as Lists;
  for (const r of all<{ id: number; list_name: ListName; value: string }>('SELECT id, list_name, value FROM lists ORDER BY list_name, sort, id')) {
    (out[r.list_name] ||= []).push({ id: r.id, value: r.value });
  }
  return out;
}
