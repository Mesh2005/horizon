'use client';
// A drawn view over the land around Kurunegala: the Elephant Rock, paddy fields and coconut palms. No photo files are needed.
// Every layer is its own svg, so the browser can move the layers without drawing them again. The movements are in site-motion.css.
import { Fragment, type ReactNode } from 'react';

type P = readonly [number, number];
const n = (v: number) => v.toFixed(1);
const s = (v: number) => String(Number(v.toFixed(1)));
/** Random-looking numbers that are the same on the server and in the browser. */
const mix = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return Math.round((v - Math.floor(v)) * 1000) / 1000; };

/* ---------- Paddy fields: rows get deeper towards the viewer, banks run to one point on the horizon ---------- */
const rowY = (r: number, x: number) => 606 + 3.4 * r + 4.1 * r * r + Math.sin(x / 210 + r * 1.3) * (1 + r * 1.9);
const bankX = (c: number, r: number) => { const y = 3.4 * r + 4.1 * r * r; return 930 + (c - 7) * (62 + y * 1.02) + Math.sin(r * 2.1 + c) * (3 + r * 3); };
const FIELDS = Array.from({ length: 9 }, (_, r) => Array.from({ length: 17 }, (_, i) => {
  const shift = (r % 2) * 0.5, a = i - 1.5 + shift, b = a + 1;
  const [x1, x2, x3, x4] = [bankX(a, r), bankX(b, r), bankX(b, r + 1), bankX(a, r + 1)];
  const top = [0, 0.25, 0.5, 0.75, 1].map((t): P => { const x = x1 + (x2 - x1) * t; return [x, rowY(r, x)]; });
  const low = [1, 0.75, 0.5, 0.25, 0].map((t): P => { const x = x4 + (x3 - x4) * t; return [x, rowY(r + 1, x)]; });
  return { d: `M${[...top, ...low].map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`, tone: Math.floor(mix(r * 31 + i) * 5), out: Math.max(x2, x3) < -40 || Math.min(x1, x4) > 1640 };
})).flat().filter((f) => !f.out);
const TONES = [0, 1, 2, 3, 4].map((t) => FIELDS.filter((f) => f.tone === t).map((f) => f.d).join(''));

/* ---------- Coconut palms ---------- */
function palm(x: number, base: number, h: number, lean: number, fronds: number, seed: number) {
  const top: P = [x + lean, base - h], w = h * 0.021, bend = lean * 0.15;
  const trunk = `M${n(x - w)} ${n(base)}Q${n(x + bend - w * 0.6)} ${n(base - h * 0.55)} ${n(top[0] - w * 0.45)} ${n(top[1])}L${n(top[0] + w * 0.45)} ${n(top[1])}Q${n(x + bend + w * 0.6)} ${n(base - h * 0.55)} ${n(x + w)} ${n(base)}Z`;
  let ribs = '', leaves = '';
  const steps = h > 260 ? 24 : 5;
  for (let i = 0; i < fronds; i++) {
    // Fronds fan out all the way round; the ones at the sides hang, the ones in the middle stand up
    const a = -Math.PI * (1.2 - (1.4 * (i + 0.5)) / fronds) + (mix(seed + i) - 0.5) * 0.22, len = h * (0.4 + mix(seed + i + 50) * 0.12), out = Math.abs(Math.cos(a));
    const mid: P = [top[0] + Math.cos(a) * len * 0.55, top[1] + Math.sin(a) * len * 0.62 - len * 0.1], end: P = [top[0] + Math.cos(a) * len * 1.08, top[1] + Math.sin(a) * len * 0.62 + len * (0.12 + 0.24 * out)];
    ribs += `M${n(top[0])} ${n(top[1])}Q${n(mid[0])} ${n(mid[1])} ${n(end[0])} ${n(end[1])}`;
    for (let k = 1; k <= steps; k++) {
      const t = 0.1 + (k / steps) * 0.9, u = 1 - t, px = u * u * top[0] + 2 * u * t * mid[0] + t * t * end[0], py = u * u * top[1] + 2 * u * t * mid[1] + t * t * end[1];
      const dx = 2 * u * (mid[0] - top[0]) + 2 * t * (end[0] - mid[0]), dy = 2 * u * (mid[1] - top[1]) + 2 * t * (end[1] - mid[1]), l = Math.hypot(dx, dy) || 1, ex = dx / l, ey = dy / l;
      const size = len * (0.09 + 0.24 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.08))), half = len * (h > 260 ? 0.011 : 0.036);
      for (const side of [1, -1]) {
        const j = 0.88 + mix(seed + i * 40 + k * 2 + side) * 0.24, tx = (ex * 0.82 - ey * 0.5 * side) * size * j, ty = (ey * 0.82 + ex * 0.5 * side) * size * j + size * 0.3;
        leaves += `M${n(px - ex * half)} ${n(py - ey * half)}l${s(tx + ex * half)} ${s(ty + ey * half)} ${s(ex * half - tx)} ${s(ey * half - ty)}z`;
      }
    }
  }
  return { trunk, ribs, leaves, top, w, h };
}
const Palm = ({ p }: { p: ReturnType<typeof palm> }) => (
  <>
    <path d={p.trunk + p.leaves} /><path className="ribs" d={p.ribs} strokeWidth={n(p.h * 0.0075)} />
    {[-1, 0, 1].map((k) => <circle key={k} cx={n(p.top[0] + k * p.h * 0.021)} cy={n(p.top[1] + p.h * (k ? 0.022 : 0.03))} r={n(p.h * 0.0155)} />)}
  </>
);
const FAR = Array.from({ length: 15 }, (_, i) => palm(30 + i * 112 + mix(i) * 70, 622, 62 + mix(i + 9) * 40, (mix(i + 20) - 0.5) * 24, 9, i * 7));
const NEAR = [palm(1400, 900, 390, 44, 13, 3), palm(1600, 960, 640, -70, 15, 40)];

/* ---------- Trees along the far edge of the fields ---------- */
const TREES = `M-20 640${Array.from({ length: 56 }, (_, i) => { const x = -20 + i * 30, h = 16 + mix(i + 300) * 24; return `L${x} ${n(612 - h * 0.35)}q15 ${n(-h)} 30 0`; }).join('')}V640Z`;

/** `view` picks the part of the drawing, `near` shows the two big palms, `simple` leaves out the palms and fields for small cards. */
export default function LandScene({ time = 'dawn', view = '0 0 1600 900', near = true, simple = false }: { time?: 'dawn' | 'day' | 'dusk'; view?: string; near?: boolean; simple?: boolean }) {
  const id = `scene-${time}`;
  const layer = (name: string, children: ReactNode) => <svg className={`layer ${name}`} viewBox={view} preserveAspectRatio="xMidYMax slice">{children}</svg>;
  return (
    <div className={`scene ${time}`} aria-hidden="true">
      {layer('sky', <>
        <defs>
          <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--s1)" /><stop offset=".55" stopColor="var(--s2)" /><stop offset="1" stopColor="var(--s3)" /></linearGradient>
          <radialGradient id={`${id}-glow`}><stop offset="0" stopColor="var(--sunlight)" stopOpacity=".85" /><stop offset=".35" stopColor="var(--sunlight)" stopOpacity=".28" /><stop offset="1" stopColor="var(--sunlight)" stopOpacity="0" /></radialGradient>
          <radialGradient id={`${id}-mist`}><stop offset="0" stopColor="var(--mist)" stopOpacity=".6" /><stop offset="1" stopColor="var(--mist)" stopOpacity="0" /></radialGradient>
          <linearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--dark)" stopOpacity="0" /><stop offset=".3" stopColor="var(--dark)" stopOpacity=".34" /><stop offset="1" stopColor="var(--dark)" stopOpacity=".9" /></linearGradient>
        </defs>
        <rect x="-200" y="-400" width="2000" height="1050" fill={`url(#${id}-sky)`} />
      </>)}
      {layer('sun-layer', <><circle cx="1180" cy="440" r="520" fill={`url(#${id}-glow)`} /><circle cx="1180" cy="440" r="62" fill="var(--sunlight)" /></>)}
      {!simple && layer('birds', <path d="M610 330q10-10 18 0q9-10 18 0M668 306q8-8 14 0q7-8 14 0M560 296q7-7 12 0q6-7 12 0M700 344q6-6 10 0q5-6 10 0" />)}
      {layer('rock', <>
        <path className="hill" d="M-40 640V560C120 500 240 520 380 552S620 500 780 530S1040 560 1240 526S1520 500 1640 540V640Z" />
        <path d="M700 640C760 596 792 560 830 508C868 456 928 428 1000 420C1052 414 1096 424 1130 446C1160 466 1182 480 1222 484C1276 490 1300 516 1322 550C1344 584 1380 606 1440 640Z" />
        <path className="rock-light" d="M1000 420C1052 414 1096 424 1130 446C1160 466 1182 480 1222 484C1276 490 1300 516 1322 550C1344 584 1380 606 1440 640H1290C1262 590 1232 548 1180 526C1120 500 1068 474 1000 420Z" />
      </>)}
      {layer('mist-a', <ellipse cx="700" cy="600" rx="620" ry="46" fill={`url(#${id}-mist)`} />)}
      {layer('trees', <><path d={TREES} />{!simple && FAR.map((p, i) => <Palm key={i} p={p} />)}</>)}
      {layer('fields', <>
        <rect x="-200" y="612" width="2000" height="500" className="bank" />
        {!simple && TONES.map((d, i) => <path key={i} className={`f${i}`} d={d} />)}
        <rect className="front" x="-200" y="640" width="2000" height="480" fill={`url(#${id}-front)`} />
      </>)}
      {!simple && layer('mist-b', <ellipse cx="1050" cy="650" rx="560" ry="34" fill={`url(#${id}-mist)`} />)}
      {near && !simple && NEAR.map((p, i) => <Fragment key={i}>{layer(`near near-${i}`, <Palm p={p} />)}</Fragment>)}
    </div>
  );
}
