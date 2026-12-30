'use client';
// Makes a branded picture of a land for WhatsApp and Facebook, on this device. It never holds the owner or the exact place.
import { useEffect, useRef, useState } from 'react';
import { money, phones, sizeLabel, splitList } from '@/lib/util';
import type { LandDetail, Settings } from '@/lib/types';
import Icon from '@/components/staff/Icon';
import Modal, { ModalHead } from '@/components/staff/Modal';
import { useFeedback } from '@/components/staff/Feedback';
import { useApi } from '@/components/staff/Staff';
import { landText, landTitle } from './share';

const W = 1080, H = 1350, S = 2, DARK = '#0b2e23', LIME = '#a6f04d';
const image = (src: string) => new Promise<HTMLImageElement | null>((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });

/** Cuts a text into at most `max` lines that fit. */
function lines(c: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const out: string[] = ['']; let cut = false;
  for (const w of text.split(/\s+/)) {
    const next = out.at(-1) ? `${out.at(-1)} ${w}` : w;
    if (c.measureText(next).width <= width || !out.at(-1)) out[out.length - 1] = next;
    else if (out.length < max) out.push(w); else { cut = true; break; }
  }
  while (out.length && c.measureText(out.at(-1)! + (cut ? '…' : '')).width > width && out.at(-1)!.length > 2) { cut = true; out[out.length - 1] = out.at(-1)!.slice(0, -1); }
  if (cut) out[out.length - 1] = out.at(-1)!.trimEnd() + '…';
  return out;
}
/** For a land without a photo: its size, large. */
function sizeCard(c: CanvasRenderingContext2D, text: string, font: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = LIME; c.fillRect(x, y, w, h);
  const [n, ...unit] = text.split(' '); let size = 330;
  do { size -= 10; c.font = `800 ${size}px ${font}`; } while (c.measureText(n).width > w - 110);
  c.fillStyle = DARK; c.fillText(n, x + 48, y + h - 150); c.font = `800 72px ${font}`; c.fillText(unit.join(' '), x + 56, y + h - 56);
}

async function draw(cv: HTMLCanvasElement, l: LandDetail, s: Settings, photo: number | null, price: boolean) {
  const font = getComputedStyle(document.body).fontFamily, c = cv.getContext('2d')!;
  await Promise.all([600, 700, 800].map((w) => document.fonts.load(`${w} 40px ${font}`))).catch(() => {});
  const [logo, pic] = await Promise.all([image('/brand/horizon-logo-light.png'), photo ? image(`/media/${photo}?plain=1`) : null]);
  cv.width = W * S; cv.height = H * S; c.setTransform(S, 0, 0, S, 0, 0); c.imageSmoothingQuality = 'high'; c.textBaseline = 'alphabetic';
  const type = (weight: number, size: number, color: string) => { c.font = `${weight} ${size}px ${font}`; c.fillStyle = color; };
  c.fillStyle = DARK; c.fillRect(0, 0, W, H);
  if (logo) { const h = 68, w = (logo.width / logo.height) * h; c.drawImage(logo, (W - w) / 2, 46, w, h); }
  const x = 56, y = 150, w = W - 112, h = 590;
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, 30); c.clip();
  if (pic) { const k = Math.max(w / pic.width, h / pic.height); c.drawImage(pic, x + (w - pic.width * k) / 2, y + (h - pic.height * k) / 2, pic.width * k, pic.height * k); } else sizeCard(c, l.total_perches ? sizeLabel(l.total_perches, true) : 'Land for sale', font, x, y, w, h);
  c.restore();
  let at = 822;
  type(800, 58, '#fff'); for (const t of lines(c, landTitle(l), w, 2)) { c.fillText(t, x, at); at += 66; }
  if (price && l.total_price) { type(800, 66, LIME); const m = money(l.total_price); c.fillText(m, x, at + 12); if (l.negotiable) { const mw = c.measureText(m).width; type(700, 34, '#fff'); c.fillText('Negotiable', x + mw + 24, at + 12); } at += 82; } else at += 6;
  const facts = [pic ? sizeLabel(l.total_perches, true) : '', l.road_facing && !['Other', 'Out of Kurunegala'].includes(l.road_facing) ? l.road_facing : '', l.deed_type && l.deed_type !== 'Other / not sure' ? `${l.deed_type} deed` : ''].filter(Boolean);
  type(600, 32, '#d8e8e0'); for (const t of lines(c, facts.join('  ·  '), w, 2)) { c.fillText(t, x, at + 4); at += 44; }
  const points = splitList(l.selling_points); type(700, 29, '#fff'); let px = x; at += 26;
  for (const p of points) { const pw = c.measureText(p).width + 44; if (px + pw > x + w || at > 1150) break; c.fillStyle = 'rgba(255,255,255,.13)'; c.beginPath(); c.roundRect(px, at - 10, pw, 52, 26); c.fill(); c.fillStyle = '#fff'; c.fillText(p, px + 22, at + 26); px += pw + 12; }
  c.fillStyle = '#fff'; c.fillRect(0, H - 134, W, 134);
  const tel = [...new Set([...phones(s.phone), ...phones(s.whatsapp)])].join('  /  '), ref = `Ref ${l.land_code}`;
  type(700, 27, '#5a6a62'); const rw = c.measureText(ref).width; c.fillText(ref, W - x - rw, H - 56);
  type(800, tel ? 42 : 34, DARK); c.fillText(lines(c, tel || s.company_name || 'Horizon', w - rw - 40, 1)[0], x, H - (s.address ? 70 : 52));
  if (s.address) { type(600, 24, '#5a6a62'); c.fillText(lines(c, s.address, w - rw - 40, 1)[0], x, H - 32); }
}

/** One page with the picture on it. */
async function pdf(jpg: Blob): Promise<Blob> {
  const enc = new TextEncoder(), parts: (Uint8Array<ArrayBuffer>)[] = [], at: number[] = []; let size = 0;
  const put = (v: string | Uint8Array<ArrayBuffer>) => { const b = typeof v === 'string' ? enc.encode(v) : v; parts.push(b); size += b.length; };
  const obj = (n: number, body: string) => { at[n] = size; put(`${n} 0 obj\n${body}\nendobj\n`); };
  const img = new Uint8Array(await jpg.arrayBuffer()), page = 'q 540 0 0 675 0 0 cm /P Do Q';
  put('%PDF-1.4\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 540 675] /Resources << /XObject << /P 4 0 R >> >> /Contents 5 0 R >>');
  at[4] = size; put(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W * S} /Height ${H * S} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`); put(img); put('\nendstream\nendobj\n');
  obj(5, `<< /Length ${page.length} >>\nstream\n${page}\nendstream`);
  const x = size; put(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((n) => String(at[n]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

export default function PosterButton({ land }: { land: LandDetail }) {
  const [open, setOpen] = useState(false);
  return <><button className="btn btn-line" onClick={() => setOpen(true)}><Icon name="image" size={16} />Poster</button><Modal open={open} onClose={() => setOpen(false)} size="wide">{open && <Maker l={land} onClose={() => setOpen(false)} />}</Modal></>;
}

function Maker({ l, onClose }: { l: LandDetail; onClose: () => void }) {
  const { data: s } = useApi<Settings>('/api/public/settings');
  const { toast } = useFeedback();
  const cv = useRef<HTMLCanvasElement>(null);
  const photos = l.photos.filter((p) => p.kind === 'property');
  const [photo, setPhoto] = useState<number | null>(photos[0]?.id ?? null);
  const [price, setPrice] = useState(true);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!s || !cv.current) return;
    let left = false; setReady(false);
    const side = document.createElement('canvas'); // drawn apart, so two quick changes never mix
    draw(side, l, s, photo, price).then(() => { const c = cv.current; if (left || !c) return; c.width = side.width; c.height = side.height; c.getContext('2d')!.drawImage(side, 0, 0); setReady(true); });
    return () => { left = true; };
  }, [s, l, photo, price]);
  const jpg = () => new Promise<Blob>((ok, no) => cv.current!.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be made.'))), 'image/jpeg', 0.93));
  const save = (b: Blob, ext: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `horizon-${l.land_code}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000); };
  const guard = (fn: () => Promise<void>) => () => { fn().catch((e: Error) => { if (e.name !== 'AbortError') toast(e.message, 'err'); }); };
  const share = guard(async () => {
    const file = new File([await jpg()], `horizon-${l.land_code}.jpg`, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: landText(l) });
    else { save(file, 'jpg'); toast('Picture saved. Add it to your WhatsApp or Facebook post.'); }
  });
  return <>
    <ModalHead title={`Poster for ${l.land_code}`} onClose={onClose} />
    <div className="modal-body poster">
      <canvas ref={cv} role="img" aria-label={`Poster: ${landTitle(l)}`} />
      <div className="poster-side">
        {photos.length > 0 && <div><span className="label">Picture</span><div className="poster-pics">{photos.slice(0, 12).map((p) => <button key={p.id} aria-pressed={photo === p.id} aria-label="Use this photo" onClick={() => setPhoto(p.id)}><img src={`/media/${p.id}?w=160`} alt="" /></button>)}</div></div>}
        {!photos.length && <p className="small muted">This land has no photos yet, so the poster shows its size instead. Upload photos for a better poster.</p>}
        <label className="switch"><input type="checkbox" checked={price} onChange={(e) => setPrice(e.target.checked)} /><span className="track" />Show the price</label>
        {s && !s.phone && !s.whatsapp && <p className="note">Your phone number is not on the poster yet. Add it in Settings &amp; import.</p>}
        <button className="btn btn-primary" disabled={!ready} onClick={share}><Icon name="wa" size={18} />Share or save picture</button>
        <button className="btn btn-line" disabled={!ready} onClick={guard(async () => save(await pdf(await jpg()), 'pdf'))}><Icon name="download" size={16} />Save as PDF</button>
        <button className="btn btn-ghost" onClick={guard(async () => { await navigator.clipboard.writeText(landText(l)); toast('Text copied'); })}>Copy the text for the post</button>
      </div>
    </div>
  </>;
}
