// Serves uploaded photos. Logged-in staff see every photo (including deeds);
// partners see the property photos of verified lands that are still available, except the ones hidden from the website;
// the public only sees property photos of lands published on the website, or in a private list that staff made for a buyer.
import { one } from '@/lib/db';
import { photo } from '@/lib/files';
import { currentUser } from '@/lib/auth';
import { getShare } from '@/lib/shares';
import { STAFF } from '@/lib/http';
import { CLOSED_STATUSES, partnerSees } from '@/lib/util';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await one<{ filename: string; kind: string; show_public: number; is_public: number; status: string; land_id: number }>(
    `SELECT p.filename, p.kind, p.show_public, l.is_public, l.status, l.id AS land_id FROM photos p JOIN lands l ON l.id = p.land_id WHERE p.id = ?`, Number(id));
  const notFound = () => new Response(null, { status: 404 });
  if (!p) return notFound();
  const shown = p.kind === 'property' && !!p.show_public, forPartners = shown && partnerSees(p);
  const isPublic = shown && !!p.is_public && !CLOSED_STATUSES.includes(p.status);
  const token = new URL(req.url).searchParams.get('list');
  const forBuyer = !isPublic && shown && !!token && !CLOSED_STATUSES.includes(p.status) && !!(await getShare(token))?.lands.includes(p.land_id);
  // Staff see the photo as it was taken. In the office a photo that is on the website has the logo too, unless "plain" is asked for (posters).
  const plain = new URL(req.url).searchParams.has('plain'), u = (isPublic || forBuyer) && !plain ? null : await currentUser(), staff = !!u && STAFF.includes(u.role);
  if (!isPublic && !forBuyer && !staff && !(u?.role === 'partner' && forPartners)) return notFound();
  const w = Number(new URL(req.url).searchParams.get('w')) || undefined;
  const file = await photo(p.filename, w, !staff).catch(() => null);
  if (!file) return notFound();
  // A photo never changes once it is uploaded. The short public time lets it disappear soon after a land leaves the website.
  return new Response(new Uint8Array(file.data), { headers: { 'Content-Type': file.type, 'Cache-Control': isPublic && !plain ? 'public, max-age=3600' : 'private, max-age=86400' } });
}
