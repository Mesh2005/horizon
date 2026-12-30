import 'server-only';
// Imports rows in the "Horizon Land Inventory" Google Sheet format (Lands tab, downloaded as CSV).
import { attempt, one, run, tx } from './db';
import { findMatches } from './alerts';
import { insertLand, logActivity, sanitizeLand } from './lands';
import { parseNum } from './util';

const HEADER_MAP: Record<string, string> = {
  'land id': 'land_code', 'road facing': 'road_facing', 'perches': 'perches', 'acres (for big lands)': 'acres', 'acres': 'acres',
  'per perch price (lkr)': 'price_per_perch', 'per acres price (lkr)': 'price_per_acre', 'per acre price (lkr)': 'price_per_acre',
  'total price (lkr)': 'total_price', 'negotiable': 'negotiable', 'property type': 'property_type', 'deed type': 'deed_type',
  'distance from kurunegala': 'distance_km', 'km from kurunegala': 'distance_km',
  'town / area (type it, if outside kurunegala)': 'town', 'town / area': 'town', 'city': 'city', 'owner name': 'owner_name',
  'owner phone': 'owner_phone', 'exact location / area': 'location', 'google maps link': 'maps_link',
  'selling points': 'selling_points', 'status': 'status', 'date added': 'date_added',
  'lead source (facebook ad)': 'lead_source', 'lead source': 'lead_source', 'notes': 'notes',
};

export function parseCSV(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let field = ''; let q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const normalizeCode = (v?: string) => {
  const s = String(v || '').trim();
  if (!s) return null;
  return /^\d+$/.test(s) ? 'L' + s.padStart(3, '0') : s.toUpperCase();
};

export interface ImportResult { added: number; updated: number; skipped: number; errors: string[] }

export async function importRows(rows: string[][], opts: { userId?: number; updateExisting?: boolean; seesOwner?: boolean } = {}): Promise<ImportResult> {
  if (!rows.length) return { added: 0, updated: 0, skipped: 0, errors: ['The file is empty.'] };
  const cols = rows[0].map((h) => HEADER_MAP[String(h).trim().toLowerCase()] || null);
  if (!cols.includes('land_code') && !cols.includes('owner_phone')) {
    return { added: 0, updated: 0, skipped: 0, errors: ['Could not find the sheet columns (e.g. "Land ID", "Owner phone"). Download the Lands tab as CSV.'] };
  }
  let added = 0, updated = 0, skipped = 0; const errors: string[] = [];
  await tx(async () => {
    for (const [idx, r] of rows.slice(1).entries()) {
      const raw: Record<string, string | null> = {};
      cols.forEach((f, i) => { if (f && r[i] !== undefined && String(r[i]).trim() !== '') raw[f] = String(r[i]).trim(); });
      if (!['owner_phone', 'owner_name', 'location', 'town', 'total_price', 'perches'].some((k) => raw[k])) { skipped++; continue; }
      const extra: string[] = [];
      if (raw.price_per_perch && raw.price_per_perch.includes('/')) extra.push(`Per perch price in sheet: ${raw.price_per_perch}`);
      if (raw.distance_km && parseNum(raw.distance_km) === null) extra.push(`Distance in sheet: ${raw.distance_km}`);
      raw.land_code = normalizeCode(raw.land_code ?? undefined);
      const d = sanitizeLand(raw);
      if (extra.length) d.notes = [d.notes, ...extra].filter(Boolean).join('\n');
      try { await attempt(async () => {
        const existing = d.land_code ? await one<{ id: number }>('SELECT id FROM lands WHERE land_code = ?', String(d.land_code)) : undefined;
        if (existing) {
          if (!opts.updateExisting) { skipped++; return; }
          const keys = Object.keys(d).filter((k) => k !== 'land_code' && (opts.seesOwner || !k.startsWith('owner_')));
          const cur = (await one<{ perches: number | null; acres: number | null; total_price: number | null }>('SELECT perches, acres, total_price FROM lands WHERE id = ?', existing.id))!;
          const p = ('perches' in d ? d.perches : cur.perches) as number | null;
          const a = ('acres' in d ? d.acres : cur.acres) as number | null;
          await run(`UPDATE lands SET ${keys.map((k) => `${k} = ?`).join(', ')}, total_perches = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?`,
            ...keys.map((k) => d[k] ?? null), p == null && a == null ? null : (p || 0) + (a || 0) * 160, opts.userId ?? null, existing.id);
          if ('total_price' in d && d.total_price !== cur.total_price) await logActivity(opts.userId, existing.id, 'Updated by sheet import', `Total price: ${cur.total_price ?? '—'} → ${d.total_price ?? '—'}`);
          updated++;
        } else { await insertLand(d, opts.userId); added++; }
      }); } catch (e) { errors.push(`Row ${idx + 2}: ${(e as Error).message}`); }
    }
  });
  await logActivity(opts.userId, null, 'Imported sheet', `${added} added, ${updated} updated, ${skipped} skipped`);
  if (added || updated) await findMatches();
  return { added, updated, skipped, errors };
}
