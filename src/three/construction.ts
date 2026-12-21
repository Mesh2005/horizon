// The house going up: floor plan, concrete frame, brick walls with scaffolding, then the finished home.
// Every step is a function of the scroll position, so it runs forwards and backwards.
import * as THREE from 'three';
import { assemble, clamp01, houseParts, lerp, materials, merge, ramp, tbox, type Assets, type V3 } from './kit';

const SCALE = 1.08, BASE: V3 = [0, 0.02, -0.35];
const LOW: [number, number, number, V3] = [4.95, 4.2, 0.92, [0, 1.56, 0.25]], HIGH: [number, number, number, V3] = [3.2, 2.6, 0.78, [-0.55, 2.88, 0]];

export function picture(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.own = true;
  return t;
}

/** Clay bricks in running bond, each a slightly different colour, with rough mortar between them. */
const brickTexture = () => {
  const t = picture(512, 512, (x) => {
    let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    x.fillStyle = '#a39a8c'; x.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 16; row++) for (let i = -1; i < 8; i++) {
      const X = i * 64 + (row % 2) * 32, Y = row * 32, l = 34 + r() * 13;
      x.fillStyle = `hsl(${12 + r() * 9} ${42 + r() * 16}% ${l}%)`; x.fillRect(X + 3 + r() * 2, Y + 3 + r() * 1.5, 58 - r() * 2, 26 - r() * 2);
      x.fillStyle = 'rgba(255,220,190,.14)'; x.fillRect(X + 4, Y + 4, 55, 3); x.fillStyle = 'rgba(40,10,0,.2)'; x.fillRect(X + 4, Y + 25, 55, 3);
    }
    for (let i = 0; i < 9000; i++) { x.fillStyle = r() > 0.5 ? 'rgba(255,240,220,.07)' : 'rgba(30,10,0,.1)'; x.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 2); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/** The ground floor drawing: walls, doors, room names and measurements. 1 unit of the scene = 160 pixels. */
const planTexture = () => picture(1024, 900, (x) => {
  const P = 160, X = (v: number) => 512 + v * P, Y = (v: number) => 410 + v * P;
  x.fillStyle = 'rgba(16,58,96,.93)'; x.fillRect(0, 0, 1024, 900);
  x.lineWidth = 1; for (let i = 0; i <= 1024; i += 32) { x.strokeStyle = i % 160 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.16)'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 900); x.moveTo(0, i); x.lineTo(1024, i); x.stroke(); }
  const line = (w: number, ...p: [number, number][]) => { x.lineWidth = w; x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](X(a), Y(b))); x.stroke(); };
  x.strokeStyle = '#fff'; x.lineCap = 'square'; x.lineJoin = 'miter';
  line(11, [-0.76, 1.25], [-1.9, 1.25], [-1.9, -1.25], [1.9, -1.25], [1.9, 1.25], [0.05, 1.25]);
  line(7, [0.2, 1.25], [0.2, 0.55]); line(7, [0.2, -0.05], [0.2, -1.25]); line(7, [-1.9, -0.1], [-1.1, -0.1]); line(7, [-0.4, -0.1], [0.2, -0.1]); line(7, [0.2, -0.05], [1.05, -0.05]); line(7, [1.55, -0.05], [1.9, -0.05]);
  x.setLineDash([14, 9]); line(3, [-2.25, 1.25], [-2.25, 2.2], [2.25, 2.2], [2.25, 1.25]); x.setLineDash([]);
  for (const c of [-2.1, -1, 0.32, 2.1]) x.strokeRect(X(c) - 9, Y(1.95) - 9, 18, 18);
  x.lineWidth = 2.5; for (const [cx, cz, a] of [[-0.76, 1.25, -Math.PI / 2], [-1.1, -0.1, -Math.PI / 2], [1.05, -0.05, 0]]) { x.beginPath(); x.moveTo(X(cx), Y(cz)); x.arc(X(cx), Y(cz), 0.62 * P, a, a + Math.PI / 2); x.stroke(); }
  x.strokeStyle = '#8fd0ff'; for (const [a, b] of [[0.5, 1.6], [-1.75, -1.09]]) line(5, [a, 1.25], [b, 1.25]); line(5, [1.9, -0.05], [1.9, 0.75]); line(5, [-1.9, -0.65], [-1.9, 0.25]);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '600 27px system-ui, sans-serif';
  for (const [t, a, b] of [['Living', -0.95, 0.65], ['Kitchen', -0.85, -0.68], ['Bedroom', 1.05, 0.65], ['Bedroom', 1.05, -0.68], ['Verandah', 0, 1.72]] as const) x.fillText(t, X(a), Y(b));
  x.strokeStyle = x.fillStyle = '#ffd27a'; x.font = '600 24px system-ui, sans-serif';
  line(2.5, [-1.9, -1.75], [1.9, -1.75]); for (const a of [-1.9, 1.9]) line(2.5, [a, -1.65], [a, -1.85]); x.fillText('10.0 m', X(0), Y(-1.83));
  line(2.5, [2.62, -1.25], [2.62, 1.25]); for (const b of [-1.25, 1.25]) line(2.5, [2.52, b], [2.72, b]); x.save(); x.translate(X(2.83), Y(0)); x.rotate(-Math.PI / 2); x.fillText('6.5 m', 0, 0); x.restore();
});

/** Brick wall with real window and door openings. */
function brickWall(w: number, y0: number, h: number, holes: [number, number, number, number][], at: V3, turn: number) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  for (const [cx, cy, a, b] of holes) { const q = new THREE.Path(), y = Math.max(0.001, cy - y0 - b / 2); q.moveTo(cx - a / 2, y); q.lineTo(cx - a / 2, cy - y0 + b / 2); q.lineTo(cx + a / 2, cy - y0 + b / 2); q.lineTo(cx + a / 2, y); q.closePath(); s.holes.push(q); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.95, uv.getY(i) / 0.95);
  return g.translate(0, y0, -0.12).applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(...at));
}

const beam = (a: V3, b: V3, t: number) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = tbox(t, t * 1.6, d.length(), [0, 0, 0], 0.8);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize())).translate(...A.add(B).multiplyScalar(0.5).toArray() as V3);
};
/** Roof timbers just under where the tiles will lie. */
function timbers(w: number, d: number, h: number, [px, py, pz]: V3) {
  const x = w / 2 - 0.06, z = d / 2 - 0.06, r = Math.max(0.05, (w - d) / 2), top = h - 0.09, out = [beam([-r, top, 0], [r, top, 0], 0.07)];
  for (const s of [-1, 1]) {
    out.push(beam([-x, -0.02, s * z], [-r, top, 0], 0.06), beam([x, -0.02, s * z], [r, top, 0], 0.06), beam([-x, -0.02, s * z], [x, -0.02, s * z], 0.055), beam([s * x, -0.02, -z], [s * x, -0.02, z], 0.055));
    for (let a = -x + 0.34; a < x - 0.1; a += 0.34) { const k = Math.min(1, (x - Math.abs(a)) / (x - r)); out.push(beam([a, -0.02, s * z], [a, lerp(-0.02, top, k), s * z * (1 - k)], 0.038)); }
    for (let a = -z + 0.34; a < z - 0.1; a += 0.34) { const k = 1 - Math.abs(a) / z; out.push(beam([s * x, -0.02, a], [s * lerp(x, r, k), lerp(-0.02, top, k), a], 0.038)); }
    for (const k of [0.25, 0.5, 0.75]) { const X = lerp(x, r, k), Z = z * (1 - k), y = lerp(-0.02, top, k) + 0.035; out.push(beam([-X, y, s * Z], [X, y, s * Z], 0.022), beam([s * X, y, -Z], [s * X, y, Z], 0.022)); }
  }
  return merge(out).translate(px, py, pz);
}

export function createConstruction({ tex }: Assets) {
  const root = new THREE.Group(), home = new THREE.Group(); home.position.set(...BASE); home.scale.setScalar(SCALE); root.add(home);
  const plane = (x: number, y: number, z: number) => new THREE.Plane(new THREE.Vector3(x, y, z), 0);
  const cut = (...p: THREE.Plane[]) => ({ clippingPlanes: p, clipShadows: true, side: THREE.DoubleSide });
  const planCut = plane(-1, 0, 0), brickCut = plane(0, -1, 0), bodyCut = plane(0, -1, 0), lowCut = plane(-1, 0, 0), highCut = plane(-1, 0, 0);
  const wy = (y: number) => BASE[1] + y * SCALE; // heights in the house, as heights in the world
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = home) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

  // 1. Plan
  const paper = new THREE.MeshBasicMaterial({ map: planTexture(), transparent: true, depthWrite: false, fog: false, toneMapped: false, clippingPlanes: [planCut] });
  const plan = mesh(new THREE.PlaneGeometry(6.4, 5.625).rotateX(-Math.PI / 2).translate(0, 0.16, 0.25), paper); plan.castShadow = plan.receiveShadow = false; plan.renderOrder = 2;
  const glow = new THREE.MeshBasicMaterial({ color: '#9fe0ff', transparent: true, fog: false, toneMapped: false }), pen = mesh(tbox(0.035, 0.05, 5.6, [0, 0.18, 0.25]), glow); pen.castShadow = false;
  const edges: number[] = [], seg = (a: V3, b: V3) => edges.push(...a, ...b);
  for (const [w, d, y0, y1, cx] of [[3.8, 2.5, 0.2, 1.56, 0], [2.5, 1.9, 1.56, 2.88, -0.55]]) for (const s of [-1, 1]) {
    for (const y of [y0, y1]) { seg([cx - w / 2, y, s * d / 2], [cx + w / 2, y, s * d / 2]); seg([cx + s * w / 2, y, -d / 2], [cx + s * w / 2, y, d / 2]); }
    seg([cx - w / 2, y0, s * d / 2], [cx - w / 2, y1, s * d / 2]); seg([cx + w / 2, y0, s * d / 2], [cx + w / 2, y1, s * d / 2]);
  }
  for (const [w, d, h, [px, py, pz]] of [LOW, HIGH]) { const r = (w - d) / 2; seg([px - r, py + h, pz], [px + r, py + h, pz]); for (const s of [-1, 1]) { seg([px - w / 2, py, pz + s * d / 2], [px + w / 2, py, pz + s * d / 2]); seg([px + s * w / 2, py, pz - d / 2], [px + s * w / 2, py, pz + d / 2]); for (const q of [-1, 1]) seg([px + q * w / 2, py, pz + s * d / 2], [px + q * r, py + h, pz]); } }
  const ghostCut = plane(0, -1, 0), ghostInk = new THREE.LineBasicMaterial({ color: '#dff4ff', transparent: true, fog: false, toneMapped: false, clippingPlanes: [ghostCut] });
  const ghost = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(edges, 3)), ghostInk); home.add(ghost);

  // 2. Structure: each piece has its own moment
  const concrete = new THREE.MeshStandardMaterial({ map: tex.wall, normalMap: tex['wall-n'], color: '#a9a69f', roughness: 0.95 }), steel = new THREE.MeshStandardMaterial({ color: '#6b4331', roughness: 0.7, metalness: 0.5 });
  const pieces: { m: THREE.Object3D; a: number; b: number; grow: 'y' | 'drop' }[] = [];
  const piece = (g: THREE.BufferGeometry, y: number, a: number, b: number, grow: 'y' | 'drop' = 'y', mat: THREE.Material = concrete) => { const m = mesh(g, mat); m.position.y = y; m.userData.y = y; pieces.push({ m, a, b, grow }); };
  piece(tbox(4.42, 0.19, 3.82, [0, 0.095, 0.25]), 0, 0, 0.2);
  const lower: [number, number][] = []; for (const x of [-1.76, -0.55, 0.6, 1.76]) for (const z of [-1.11, 1.11]) lower.push([x, z]);
  lower.forEach(([x, z], i) => piece(tbox(0.17, 1.3, 0.17, [x, 0.65, z]), 0.19, 0.16 + i * 0.022, 0.36 + i * 0.022));
  [-2.1, -1, 0.32, 2.1].forEach((x, i) => piece(tbox(0.11, 1.3, 0.11, [x, 0.65, 1.95]), 0.19, 0.26 + i * 0.03, 0.44 + i * 0.03));
  piece(merge([...[-1.11, 1.11].map((z) => tbox(3.69, 0.16, 0.17, [0, 0, z])), ...[-1.76, -0.55, 0.6, 1.76].map((x) => tbox(0.17, 0.16, 2.2, [x, 0, 0])), tbox(4.31, 0.13, 0.11, [0, 0.01, 1.95])]), 1.41, 0.48, 0.62, 'drop');
  piece(tbox(3.7, 0.1, 2.4, [0, 0, 0]), 1.52, 0.58, 0.7, 'drop');
  const upper: [number, number][] = []; for (const x of [-1.7, -0.55, 0.6]) for (const z of [-0.85, 0.85]) upper.push([x, z]);
  upper.forEach(([x, z], i) => piece(tbox(0.15, 1.2, 0.15, [x, 0.6, z]), 1.57, 0.66 + i * 0.025, 0.82 + i * 0.025));
  piece(merge([...[-0.85, 0.85].map((z) => tbox(2.45, 0.13, 0.15, [-0.55, 0, z])), ...[-1.7, -0.55, 0.6].map((x) => tbox(0.15, 0.13, 1.7, [x, 0, 0]))]), 2.78, 0.88, 1, 'drop');
  const rods: THREE.BufferGeometry[] = []; for (const x of [1.76]) for (const z of [-1.11, 1.11]) for (const a of [-0.05, 0.05]) for (const b of [-0.05, 0.05]) rods.push(tbox(0.014, 0.42, 0.014, [x + a, 0.2, z + b]));
  piece(merge(rods), 1.56, 0.7, 0.85, 'y', steel); const rebar = pieces[pieces.length - 1].m;

  // 3. Half-built: bricks, timbers, scaffolding and what lies around a building site
  const brick = new THREE.MeshStandardMaterial({ map: brickTexture(), roughness: 0.95, ...cut(brickCut) }), pile = new THREE.MeshStandardMaterial({ map: brick.map, roughness: 0.95 });
  const Q = Math.PI / 2, D: [number, number, number, number] = [-0.29, 0.72, 1.0, 1.1];
  const bricks = mesh(merge([
    brickWall(3.72, 0.19, 1.34, [[1.05, 0.87, 1.1, 0.72], [-1.42, 0.87, 0.66, 0.72], D], [0, 0, 1.21], 0), brickWall(3.72, 0.19, 1.34, [[0.9, 0.9, 0.8, 0.6], [-0.9, 0.9, 0.8, 0.6]], [0, 0, -1.21], Math.PI),
    brickWall(2.42, 0.19, 1.34, [[-0.35, 0.9, 0.8, 0.62], [0.75, 0.9, 0.5, 0.62]], [1.86, 0, 0], Q), brickWall(2.42, 0.19, 1.34, [[-0.2, 0.9, 0.9, 0.62]], [-1.86, 0, 0], -Q),
    brickWall(2.42, 1.57, 1.28, [[-0.57, 2.33, 0.68, 0.62], [0.57, 2.33, 0.68, 0.62]], [-0.55, 0, 0.92], 0), brickWall(2.42, 1.57, 1.28, [[0, 2.33, 0.8, 0.62]], [-0.55, 0, -0.92], Math.PI),
    brickWall(1.82, 1.57, 1.28, [[0, 2.36, 0.7, 0.55]], [0.66, 0, 0], Q), brickWall(1.82, 1.57, 1.28, [[0, 2.36, 0.7, 0.55]], [-1.76, 0, 0], -Q),
  ]), brick);
  const lumber = new THREE.MeshStandardMaterial({ map: tex.wood, normalMap: tex['wood-n'], color: '#e0b88c', roughness: 0.8 });
  const lowFrame = mesh(timbers(...LOW), lumber), highFrame = mesh(timbers(...HIGH), lumber);
  const poles: THREE.BufferGeometry[] = [], stand = (x: number, z: number) => poles.push(tbox(0.045, 3.5, 0.045, [x, 1.75, z], 0.6)), bar = (a: V3, b: V3) => poles.push(beam(a, b, 0.032));
  const LX = [-2.68, -1.34, 0, 1.34, 2.68], FZ = 2.6, BZ = -2.05;
  for (const x of LX) stand(x, FZ); for (const s of [-1, 1]) for (const z of [BZ, -0.5, 1.05]) stand(s * 2.68, z);
  for (const y of [0.95, 1.95, 2.95]) { bar([-2.75, y, FZ], [2.75, y, FZ]); for (const s of [-1, 1]) bar([s * 2.68, y, BZ - 0.1], [s * 2.68, y, FZ + 0.1]); }
  for (const s of [-1, 1]) { bar([s * 2.68, 0.1, BZ], [s * 2.68, 1.95, 1.05]); bar([s * 1.34, 0.95, FZ], [s * 2.68, 2.95, FZ]); poles.push(tbox(0.3, 0.035, 4.7, [s * 2.52, 1.99, 0.28], 0.8)); }
  poles.push(tbox(5.4, 0.035, 0.28, [0, 1.99, 2.44], 0.8));
  const scaffold = mesh(merge(poles), new THREE.MeshStandardMaterial({ map: tex.wood, color: '#d9bd93', roughness: 0.85 }));
  const site = new THREE.Group(); home.add(site);
  mesh(merge([tbox(0.62, 0.3, 0.36, [2.42, 0.17, 3.05], 0.7), tbox(0.42, 0.14, 0.36, [2.36, 0.39, 3.05], 0.7), tbox(0.5, 0.24, 0.34, [1.6, 0.14, 3.08], 0.7, [0, 0.25, 0])]), pile, site);
  const sand = new THREE.ConeGeometry(0.62, 0.42, 28, 6), sp = sand.attributes.position; for (let i = 0; i < sp.count; i++) { const a = sp.getX(i), b = sp.getZ(i); sp.setY(i, sp.getY(i) * 0.95 + Math.sin(a * 9) * Math.cos(b * 8) * 0.03); } sand.computeVertexNormals();
  mesh(sand.translate(-2.25, 0.2, 3.05), new THREE.MeshStandardMaterial({ map: tex.soil, color: '#ffe2b0', roughness: 1, emissive: '#7a5f38', emissiveIntensity: 0.35 }), site);
  mesh(merge([0, 1, 2, 3].map((i) => tbox(1.5, 0.05, 0.13, [-0.9 + (i % 2) * 0.05, 0.06 + Math.floor(i / 2) * 0.055, 3.02 + (i % 2) * 0.15], 0.9, [0, 0.06 * i, 0]))), lumber, site);

  // 4. Finished home: plaster, windows and doors rise over the bricks; the tiles are laid from one side
  const own = materials(tex, cut(bodyCut)), body = assemble(houseParts('body'), own), low = assemble(houseParts('low'), materials(tex, cut(lowCut))), high = assemble(houseParts('high'), materials(tex, cut(highCut)));
  home.add(body, low, high);
  const porch = new THREE.PointLight('#ffb35a', 0, 9, 1.6); porch.position.set(-0.3, 1.3, 1.9); home.add(porch);
  const structure = pieces.map((p) => p.m);

  return {
    root,
    /** `c` is the chapter: 3 plan, 4 structure, 5 half-built, 6 finished. */
    update(c: number) {
      const at = (a: number, b: number) => ramp(c, a, b);
      const draw = at(2.4, 2.95), gone = at(3.3, 3.7);
      planCut.constant = -3.3 * SCALE + draw * 6.6 * SCALE; plan.visible = draw > 0.001 && gone < 0.999; paper.opacity = 1 - gone;
      pen.visible = draw > 0.001 && draw < 0.999; pen.position.x = planCut.constant / SCALE;
      const lift = at(2.75, 3), fade = 1 - at(3.75, 4.1); ghost.visible = lift > 0.001 && fade > 0.01; ghostInk.opacity = 0.85 * fade; ghostCut.constant = wy(lift * 3.8);

      const s = clamp01((c - 3.06) / 0.86);
      for (const { m, a, b, grow } of pieces) {
        const k = ramp(s, a, b); m.visible = k > 0.001; if (!m.visible) continue;
        if (grow === 'y') m.scale.y = Math.max(0.001, k); else m.position.y = m.userData.y + (1 - k) ** 2 * 2.6;
      }

      const h = clamp01((c - 4.05) / 0.88), f = clamp01((c - 5.04) / 0.86);
      brickCut.constant = wy(lerp(lerp(0.18, 1.54, ramp(h, 0.1, 0.55)), 2.3, ramp(h, 0.55, 0.95)) + ramp(f, 0, 0.18) * 0.6); bricks.visible = h > 0.08;
      const drop = (m: THREE.Object3D, k: number) => { m.visible = k > 0.001; m.position.y = (1 - k) ** 2 * 2.2; };
      drop(lowFrame, ramp(h, 0.5, 0.75)); drop(highFrame, ramp(f, 0.12, 0.3));
      const tiles = ramp(h, 0.74, 1) * 0.46 + ramp(f, 0.12, 0.42) * 0.54; lowCut.constant = (-2.6 + tiles * 5.2) * SCALE; low.visible = tiles > 0.001;
      const tilesUp = ramp(f, 0.3, 0.55); highCut.constant = (-2.3 + tilesUp * 3.5) * SCALE; high.visible = tilesUp > 0.001;
      rebar.visible = s > 0.7 && h < 0.5;
      const scaff = ramp(h, 0, 0.32) * (1 - ramp(f, 0.62, 0.8)); scaffold.visible = scaff > 0.001; scaffold.scale.y = Math.max(0.001, scaff);
      const stuff = at(3.2, 3.5) * (1 - ramp(f, 0.6, 0.72)); site.visible = stuff > 0.001; site.scale.y = Math.max(0.001, stuff);

      const plaster = ramp(f, 0.18, 0.62); bodyCut.constant = wy(plaster * 3); body.visible = plaster > 0.001;
      if (f > 0.99) structure.forEach((m) => { m.visible = false; });
      const lamps = ramp(f, 0.86, 1); own.glass.emissiveIntensity = lamps * 1.6; porch.intensity = lamps * 7;
      return { garden: ramp(f, 0.66, 0.95), pathShown: f > 0.66 };
    },
  };
}
