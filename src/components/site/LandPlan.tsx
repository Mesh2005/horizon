// A drawn survey plan: plots along a road, with one plot marked. It stands wherever a real photo is not available,
// so the website never shows a picture of a place that is not for sale.
const road = (x: number) => 610 - x * 0.13 + 46 * Math.sin(x / 380);
const EDGES = [-260, -60, 130, 300, 505, 680, 860, 930, 1120, 1290, 1490, 1660, 1880];
const LANE = 6; // the gap between EDGES[6] and EDGES[7] is a side road
const ROWS = [[-36, -270], [-270, -500], [-500, -760], [36, 280], [280, 520], [520, 780]] as const;
const at = (x: number, off: number) => [x + off * 0.16, road(x) + off] as const;
const n = (v: number) => v.toFixed(1);

const PLOTS = ROWS.flatMap(([a, b]) => EDGES.slice(0, -1).flatMap((x, i) => (i === LANE ? [] : [[at(x, a), at(EDGES[i + 1], a), at(EDGES[i + 1], b), at(x, b)]])));
const shape = (p: (typeof PLOTS)[number]) => `M${p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;
const LINES = PLOTS.map(shape).join('');
const ROAD = `M${Array.from({ length: 23 }, (_, i) => `${i * 100 - 260} ${n(road(i * 100 - 260))}`).join('L')}`;
const FILLED = PLOTS.filter((_, i) => i % 5 === 1).map(shape).join('');

/** `look` picks the colours. `plot` is the number of the marked plot. */
export default function LandPlan({ look = 'night', plot = 4, view = '0 0 1600 1000', pin = true }: { look?: 'night' | 'green' | 'lime' | 'pale'; plot?: number; view?: string; pin?: boolean }) {
  const mine = PLOTS[plot], cx = mine.reduce((s, p) => s + p[0], 0) / 4, cy = mine.reduce((s, p) => s + p[1], 0) / 4;
  return (
    <svg className={`plan ${look}`} viewBox={view} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path className="plan-fill" d={FILLED} />
      <path className="plan-lines" d={LINES} />
      <path className="plan-road" d={ROAD} />
      <path className="plan-dash" d={ROAD} />
      <path className="plan-mine" d={shape(mine)} />
      <path className="plan-edge" d={shape(mine)} pathLength={1} />
      {mine.map(([x, y], i) => <circle key={i} className="plan-peg" cx={n(x)} cy={n(y)} r="8" />)}
      {pin && <path className="plan-pin" transform={`translate(${n(cx)} ${n(cy + 34)})`} d="M0 0C-10-22-34-40-34-66a34 34 0 0 1 68 0C34-40 10-22 0 0ZM0-54a12 12 0 1 0 0-24 12 12 0 0 0 0 24Z" fillRule="evenodd" />}
    </svg>
  );
}
