'use client';
// Plays the building film forwards and backwards with the scroll position: from the plan on an empty plot to a finished home.
// The film is five short H.264 tracks (one per step) that the browser unpacks picture by picture, so every picture can be
// shown exactly when the scroll position asks for it. Browsers that cannot do this fade between the six finished stages.
import { useEffect, useRef, type RefObject } from 'react';
import film from '@/lib/film.json';

type Kind = 'd' | 'm';
type Picture = VideoFrame | ImageBitmap;
type Track = { data: Uint8Array; from: number[] };

const PER = film.perStep, GROUP = film.group, STEPS = film.steps, LAST = STEPS * PER;
const base = (kind: Kind) => `/film/${film.folder}/${kind}`;
const still = (kind: Kind, i: number) => `${base(kind)}/stage-${i}.webp`;
const isPhone = () => innerWidth / innerHeight < 0.95;
/** The picture rests for a moment on every finished stage before the next one starts. */
const rest = (c: number) => { const i = Math.floor(c), f = Math.min(1, Math.max(0, (c - i - 0.1) / 0.8)); return i + f; };
/** Every picture belongs to a group that starts with a complete picture. Groups are unpacked as a whole. */
const groupOf = (n: number) => Math.floor(Math.min(n, LAST - 1) / GROUP);
const LAST_GROUP = groupOf(LAST);

export default function Film({ stage }: { stage: RefObject<number> }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current!, box = el.parentElement!, g = el.getContext('2d', { alpha: false })!;
    const canPlay = typeof VideoDecoder !== 'undefined';
    let kind: Kind = isPhone() ? 'm' : 'd', run = 0, dead = false;
    let stills: (ImageBitmap | null)[] = [], tracks: (Track | null)[] = [], groups = new Map<number, VideoFrame[]>();
    let decoder: VideoDecoder | null = null, working = -1, incoming: VideoFrame[] = [];
    let shown = rest(stage.current) * PER, drawn = '', raf = 0, last = 0, dir = 1;

    const drop = (list?: VideoFrame[]) => list?.forEach((f) => f.close());
    const clear = () => {
      groups.forEach(drop); groups = new Map(); drop(incoming); incoming = []; working = -1;
      if (decoder && decoder.state !== 'closed') decoder.close();
      decoder = null; stills.forEach((s) => s?.close()); stills = []; tracks = []; drawn = '';
    };

    const load = async () => {
      const mine = ++run, k = kind, old = () => dead || mine !== run;
      clear();
      const picture = async (i: number) => {
        const blob = await fetch(still(k, i)).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
        const bmp = blob && await createImageBitmap(blob).catch(() => null);
        if (old()) { bmp?.close(); return; }
        stills[i] = bmp; wake();
      };
      const track = async (i: number) => {
        const data = await fetch(`${base(k)}/${i + 1}.h264`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
        if (old() || !data) return;
        const from = [0]; for (const size of film.sizes[k][i]) from.push(from[from.length - 1] + size);
        tracks[i] = { data: new Uint8Array(data), from }; wake();
      };
      const start = Math.min(STEPS - 1, Math.floor(stage.current));
      await picture(Math.round(stage.current));
      if (old()) return;
      if (canPlay) { await track(start); if (old()) return; }
      await Promise.all(Array.from({ length: STEPS + 1 }, (_, i) => i).filter((i) => !stills[i]).map(picture));
      if (!canPlay) return;
      for (let i = 0; i < STEPS && !old(); i++) if (!tracks[i]) await track(i);
    };

    /** Unpacks one group at a time: the one on screen first, then its neighbours in the direction of travel. */
    const unpack = (at: number) => {
      if (!canPlay || working >= 0) return;
      const here = groupOf(at), wanted = [here, here + dir, here - dir, here + 2 * dir].filter((n) => n >= 0 && n <= LAST_GROUP);
      groups.forEach((list, n) => { if (!wanted.includes(n)) { drop(list); groups.delete(n); } });
      const next = wanted.find((n) => !groups.has(n) && tracks[Math.floor((n * GROUP) / PER)]);
      if (next === undefined) return;
      const step = Math.floor((next * GROUP) / PER), t = tracks[step]!, first = next * GROUP - step * PER;
      const count = next === LAST_GROUP ? t.from.length - 1 - first : GROUP, mine = run;
      if (!decoder || decoder.state === 'closed') {
        decoder = new VideoDecoder({ output: (f) => { if (dead || working < 0) f.close(); else incoming.push(f); }, error: () => { decoder = null; } });
        decoder.configure({ codec: film.codec[kind], hardwareAcceleration: 'prefer-software', optimizeForLatency: true });
      }
      working = next;
      for (let i = first; i < first + count; i++) {
        // The first picture of the group is complete; the others only hold what changed
        decoder.decode(new EncodedVideoChunk({ type: i === first ? 'key' : 'delta', timestamp: i, data: t.data.subarray(t.from[i], t.from[i + 1]) }));
      }
      decoder.flush().then(() => {
        if (dead || mine !== run) return;
        groups.set(working, incoming); incoming = []; working = -1; wake();
      }, () => { if (mine === run) { drop(incoming); incoming = []; working = -1; decoder = null; } });
    };

    const frame = (n: number) => { const k = groupOf(n), list = groups.get(k); return list?.[Math.min(list.length - 1, n - k * GROUP)]; };
    const put = (b: Picture, alpha = 1) => {
      const w = 'displayWidth' in b ? b.displayWidth : b.width, h = 'displayHeight' in b ? b.displayHeight : b.height;
      const W = el.width, H = el.height, s = Math.max(W / w, H / h);
      g.globalAlpha = alpha; g.drawImage(b, (W - w * s) / 2, (H - h * s) * 0.6, w * s, h * s); g.globalAlpha = 1;
    };
    const paint = (pos: number) => {
      const n = Math.round(pos), f = frame(n);
      let key = `f${n}`;
      if (f) { if (key !== drawn) put(f); }
      else if (!drawn.startsWith('f') || !tracks[Math.min(STEPS - 1, Math.floor(pos / PER))]) {
        // Nothing unpacked yet for this moment: fade between the finished stages
        const c = pos / PER, i = Math.min(STEPS - 1, Math.floor(c)), a = stills[i], b = stills[i + 1], mix = c - i;
        const one = a && b ? null : a ?? b ?? stills.find(Boolean);
        if (!a && !one) return;
        key = one ? `s${stills.indexOf(one)}` : `s${i}-${mix.toFixed(2)}`;
        if (key !== drawn) { if (one) put(one); else { put(a!); if (mix > 0.01) put(b!, mix); } }
      } else return; // keep the last picture for the few milliseconds that unpacking takes
      drawn = key; el.classList.add('ready');
    };

    function tick(now: number) {
      raf = 0;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016), goal = rest(stage.current) * PER; last = now;
      const before = shown;
      // Follows the scroll position with a soft delay, so the steps of a mouse wheel become one movement
      shown += (goal - shown) * (1 - Math.exp(-dt * 7)); if (Math.abs(goal - shown) < 0.2) shown = goal;
      if (shown !== before) dir = shown > before ? 1 : -1;
      unpack(Math.round(shown)); paint(shown);
      if (shown !== goal) wake(); else last = 0;
    }
    const wake = () => { if (!dead) raf ||= requestAnimationFrame(tick); };
    const fit = () => {
      const dpr = Math.min(devicePixelRatio, 2), most = 1920 / Math.max(1, box.clientWidth * dpr), k = Math.min(1, most);
      el.width = Math.round(box.clientWidth * dpr * k); el.height = Math.round(box.clientHeight * dpr * k);
      g.imageSmoothingQuality = 'high'; drawn = '';
      const now: Kind = isPhone() ? 'm' : 'd'; if (now !== kind) { kind = now; load(); }
      wake();
    };
    const ro = new ResizeObserver(fit); ro.observe(box); load();
    addEventListener('scroll', wake, { passive: true });
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('scroll', wake); clear(); };
  }, [stage]);

  return (
    <div className="film" aria-hidden="true">
      <picture><source media="(max-aspect-ratio: 19/20)" srcSet={still('m', 0)} /><img src={still('d', 0)} alt="" fetchPriority="high" /></picture>
      <canvas ref={canvas} />
    </div>
  );
}
