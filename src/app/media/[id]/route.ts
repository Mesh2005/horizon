// Serves uploaded photos. Logged-in staff see every photo (including deeds);
// the public only sees property photos of lands published on the website.
import path from 'node:path';
import fs from 'node:fs/promises';
import { one, UPLOAD_DIR } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { CLOSED_STATUSES } from '@/lib/util';

const TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.heic': 'image/heic', '.heif': 'image/heif' };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = one<{ filename: string; kind: string; show_public: number; is_public: number; status: string }>(
    `SELECT p.filename, p.kind, p.show_public, l.is_public, l.status FROM photos p JOIN lands l ON l.id = p.land_id WHERE p.id = ?`, Number(id));
  const notFound = () => new Response(null, { status: 404 });
  if (!p) return notFound();
  const isPublic = p.kind === 'property' && !!p.show_public && !!p.is_public && !CLOSED_STATUSES.includes(p.status);
  if (!isPublic && !(await currentUser())) return notFound();
  const file = path.basename(p.filename);
  try {
    const data = await fs.readFile(path.join(UPLOAD_DIR, file));
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': isPublic ? 'public, max-age=3600' : 'private, max-age=3600',
      },
    });
  } catch { return notFound(); }
}
