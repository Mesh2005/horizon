'use client';
// Plays a film of rendered images forwards and backwards with the scroll position: empty land to finished home.
import { useEffect, useRef, type RefObject } from 'react';
import tones from '@/lib/film-tones.json';
import have from '@/lib/film-frames.json';
import { useReducedMotion } from '@/lib/client/motion';

export const PER_CHAPTER = 24;
const LAST = tones.length - 1, W = 1600, H = 900, CROP = 505; // the phone set shows the right part of the same picture, from CROP on
const src = (phone: boolean, i: number) => `/film/3/${phone ? 'm' : 'd'}/${String(i).padStart(3, '0')}.webp`;
const SHIFT = 0.065; // moves the land right, clear of the words
const isPhone = () => innerWidth / innerHeight < 0.95;

export default function Film({ chapter }: { chapter: RefObject<number> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion(), still = useRef(reduced);
  useEffect(() => { still.current = reduced; }, [reduced]);

  useEffect(() => {
    const el = canvas.current!, box = el.parentElement!, g = el.getContext('2d', { alpha: false })!;
    let phone = isPhone(), files = new Map<number, Blob>(), ready = new Map<number, ImageBitmap>(), busy = new Set<number>(), run = 0;
    let shown = chapter.current, drawn = -1, raf = 0, last = 0, dir = 1, dead = false, tone = '', w = 0, h = 0, dpr = 1;

    const load = () => {
      const mine = ++run, set = phone, light = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
      files = new Map(); ready.forEach((b) => b.close()); ready = new Map(); busy = new Set(); drawn = -1;
      // Rough steps first, then the ones between, so scrolling works long before everything has arrived
      const order: number[] = [];
      for (const step of light ? [24, 12] : [24, 12, 6, 3, 1]) for (let i = 0; i <= LAST; i += step) if (!order.includes(i) && have.includes(i)) order.push(i);
      const next = async (): Promise<void> => {
        const i = order.shift(); if (i === undefined || dead || mine !== run) return;
        const blob = await fetch(src(set, i), { priority: 'low' }).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
        if (dead || mine !== run) return;
        if (blob) { files.set(i, blob); wake(); }
        return next();
      };
      for (let k = 0; k < 5; k++) next();
    };
    /** Keeps only the pictures around the current one unpacked, which saves a lot of memory. */
    const unpack = (at: number) => {
      const mine = run, near = [...files.keys()].filter((i) => Math.abs(i - at) <= 9 || i === nearest(files, at)).sort((a, b) => Math.abs(a - at - dir) - Math.abs(b - at - dir));
      for (const i of near) {
        if (busy.size >= 3) break;
        if (ready.has(i) || busy.has(i)) continue;
        busy.add(i);
        createImageBitmap(files.get(i)!).then((b) => { if (dead || mine !== run) return b.close(); ready.set(i, b); }, () => files.delete(i)).finally(() => { if (mine === run) { busy.delete(i); wake(); } });
      }
      ready.forEach((b, i) => { if (Math.abs(i - at) > 14 && ready.size > 14) { b.close(); ready.delete(i); } });
    };
    const nearest = (m: Map<number, unknown>, at: number) => { let best = -1; for (const i of m.keys()) if (best < 0 || Math.abs(i - at) < Math.abs(best - at)) best = i; return best; };

    const place = () => (phone ? { s: w / (W - CROP), x: (-CROP * w) / (W - CROP), y: 58 } : (() => { const s = Math.max(w / W, h / H); return { s, x: (w - W * s) * 0.74 + w * SHIFT, y: (h - H * s) * 0.55 }; })());
    const paint = (i: number) => {
      const b = ready.get(i)!, { s, x, y } = place(), [top, low] = tones[i], px = phone ? 0 : x, pw = phone ? w : W * s, ph = H * s;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingQuality = 'medium';
      if (phone) { g.fillStyle = top; g.fillRect(0, 0, w, y + ph / 2); g.fillStyle = low; g.fillRect(0, y + ph / 2, w, h); }
      else if (x > 0) g.drawImage(b, 0, 0, 3, H, 0, y, x + 1, ph); // the plain backdrop carries on to the left edge
      g.drawImage(b, px, y, pw, ph);
      if (phone) for (const [c, from, to] of [[top, y - 1, y + 46], [low, y + ph + 1, y + ph - 60]] as const) { const f = g.createLinearGradient(0, from, 0, to); f.addColorStop(0, c); f.addColorStop(1, c + '00'); g.fillStyle = f; g.fillRect(0, Math.min(from, to), w, Math.abs(to - from)); }
      if (low !== tone) { tone = low; box.style.setProperty('--film', low); }
      drawn = i; if (!el.classList.contains('ready')) el.classList.add('ready');
    };
    function tick(now: number) {
      raf = 0;
      const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016), goal = still.current ? Math.round(chapter.current) : chapter.current; last = now;
      const before = shown; shown = still.current ? goal : shown + (goal - shown) * (1 - Math.exp(-dt * 11)); if (Math.abs(goal - shown) < 0.002) shown = goal;
      if (shown !== before) dir = shown > before ? 2 : -2;
      const at = Math.min(LAST, Math.max(0, Math.round(shown * PER_CHAPTER)));
      unpack(at);
      const i = nearest(ready, at); if (i >= 0 && i !== drawn) paint(i);
      if (shown !== goal) wake(); else last = 0;
    }
    const wake = () => { if (!dead) raf ||= requestAnimationFrame(tick); };
    const fit = () => {
      w = box.clientWidth; h = box.clientHeight; dpr = Math.min(devicePixelRatio, 2, Math.max(1, (phone ? 900 : W) / w)); el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); drawn = -1;
      if (phone !== isPhone()) { phone = !phone; load(); }
      wake();
    };
    const ro = new ResizeObserver(fit); ro.observe(box); load();
    addEventListener('scroll', wake, { passive: true }); addEventListener('hz-motion', wake);
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('scroll', wake); removeEventListener('hz-motion', wake); ready.forEach((b) => b.close()); };
  }, [chapter]);

  return (
    <div className="film" aria-hidden="true">
      <picture><source media="(max-aspect-ratio: 19/20)" srcSet={src(true, 0)} /><img src={src(false, 0)} alt="" fetchPriority="high" /></picture>
      <canvas ref={canvas} />
    </div>
  );
}
