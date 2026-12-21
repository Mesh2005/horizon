// Building blocks for the realistic 3D scenes: photographed materials, scanned plants and detailed buildings.
// The files in /public/3d come from Poly Haven (CC0, see CREDITS.txt there). Buildings and palms are made in code.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];

// ---------- Small maths ----------
/** Repeatable "random", so the landscape is the same on every visit. */
export function rng(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const ease = (t: number) => t * t * (3 - 2 * t);
export const ramp = (v: number, a: number, b: number) => ease(clamp01((v - a) / (b - a)));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Overshoots slightly before settling, for things that land. */
export const settle = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);

// ---------- Files ----------
const COLOR = ['grass', 'soil', 'rough', 'road', 'roof', 'wall', 'wood', 'rock', 'bark', 'leaf', 'blade', 'shrub', 'sky-dawn', 'sky-day'] as const;
const BUMP = ['grass-n', 'road-n', 'roof-n', 'wall-n', 'wood-n', 'rock-n', 'bark-n'] as const;
type TexName = (typeof COLOR)[number] | (typeof BUMP)[number];
export type PlantName = 'trunk' | 'twigs' | 'leaves' | 'trunkFar' | 'leavesFar' | 'leavesTiny' | 'shrubA' | 'shrubB' | 'turf' | 'meadow';
interface Packed { v: number; t: number; lo: V3; span: V3; p: number; n: number; u: number; i: number }
export interface Assets { tex: Record<TexName, THREE.Texture>; plant: (name: PlantName) => THREE.BufferGeometry }

let loading: Promise<Assets> | null = null;
/** Downloads the materials once and shares them between all scenes on the page. */
export function loadAssets() {
  loading ??= (async () => {
    const loader = new THREE.TextureLoader(), tex = {} as Record<TexName, THREE.Texture>;
    const one = async (name: TexName, color: boolean) => {
      const t = await loader.loadAsync(`/3d/${name}.webp`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      if (name === 'leaf' || name === 'blade' || name === 'shrub') t.flipY = false; // scans use the glTF layout
      if (name.startsWith('sky')) { t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
      tex[name] = t;
    };
    const file = async (path: string) => { const r = await fetch(path); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r; };
    const [info, bin] = await Promise.all([
      file('/3d/plants.json').then((r) => r.json() as Promise<Record<PlantName, Packed>>), file('/3d/plants.bin').then((r) => r.arrayBuffer()),
      ...COLOR.map((n) => one(n, true)), ...BUMP.map((n) => one(n, false)),
    ]);
    const plant = (name: PlantName) => {
      const m = info[name], q = new Uint16Array(bin, m.p, m.v * 3), pos = new Float32Array(m.v * 3), g = new THREE.BufferGeometry();
      for (let i = 0; i < pos.length; i++) pos[i] = m.lo[i % 3] + (q[i] / 65535) * m.span[i % 3];
      const nor = Float32Array.from(new Int8Array(bin, m.n, m.v * 3), (x) => x / 127);
      if (name.startsWith('leaves') || name.startsWith('shrub')) {
        // Leaves shade like one soft crown instead of thousands of separate cards.
        const c = m.lo.map((x, k) => x + m.span[k] * (k === 1 ? 0.35 : 0.5));
        for (let i = 0; i < nor.length; i += 3) {
          const d = [0, 1, 2].map((k) => (pos[i + k] - c[k]) / m.span[k]), l = Math.hypot(...d) || 1, mix = [0, 1, 2].map((k) => (d[k] / l) * 0.75 + nor[i + k] * 0.4), r = Math.hypot(...mix) || 1;
          for (let k = 0; k < 3; k++) nor[i + k] = mix[k] / r;
        }
      }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bin.slice(m.u, m.u + m.v * 8)), 2));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin.slice(m.i, m.i + m.t * 2)), 1));
      return g;
    };
    return { tex, plant };
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

/** Soft surrounding light and reflections, taken from the real sky photo. */
export function skyLight(renderer: THREE.WebGLRenderer, tex: Assets['tex']) {
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex['sky-day'], side: THREE.BackSide, toneMapped: false })));
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#59683a', side: THREE.BackSide, toneMapped: false })));
  const target = pm.fromScene(s, 0.01); pm.dispose(); disposeScene(s);
  return target;
}

// ---------- Materials ----------
export function materials(tex: Assets['tex'], extra: THREE.MeshStandardMaterialParameters = {}) {
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...p, ...extra });
  return {
    wall: std({ map: tex.wall, normalMap: tex['wall-n'], color: '#fff8ea' }),
    trim: std({ color: '#f4f1ea', roughness: 0.6 }),
    stone: std({ map: tex.wall, normalMap: tex['wall-n'], color: '#b9ad9a' }),
    roof: std({ map: tex.roof, normalMap: tex['roof-n'], color: '#d8b6a4', roughness: 0.82 }),
    wood: std({ map: tex.wood, normalMap: tex['wood-n'], color: '#b98a68', roughness: 0.55 }),
    glass: std({ color: '#26353c', roughness: 0.06, metalness: 0.35, envMapIntensity: 1.7, emissive: '#ffb866', emissiveMap: roomLight(), emissiveIntensity: 0 }),
    dark: std({ color: '#26302d', roughness: 0.5, metalness: 0.4 }),
    green: std({ color: '#0f6b52', roughness: 0.45 }),
  };
}
export type Mats = ReturnType<typeof materials>;

/** What a lit room looks like through a window: curtains at the sides, a brighter middle. */
function roomLight() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#fff'); g.addColorStop(1, '#8a6a4a'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 18; i++) { x.fillStyle = i % 2 ? 'rgba(70,40,20,.45)' : 'rgba(120,80,50,.4)'; x.fillRect(i < 9 ? i * 1.8 : 48 + (i - 9) * 1.8, 0, 1.8, 64); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.own = true;
  return t;
}

const WIND = `
  #ifdef USE_INSTANCING
    float ph = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5;
  #else
    float ph = 0.;
  #endif
  float bend = position.y * position.y * uSway;
  transformed.x += (sin(uTime * 1.1 + ph) + .4 * sin(uTime * 2.7 + ph * 2. + position.z * 3.)) * bend;
  transformed.z += cos(uTime * .9 + ph + position.x * 2.) * bend * .6;`;

/** Leaves, grass and palms: cut-out edges, light shining through, tops moving in the wind. */
export const skyAmbient = { value: new THREE.Color(0.75, 0.8, 0.85) };
export function foliage(p: THREE.MeshLambertMaterialParameters, time: { value: number }, sway: number, glow = 0.35, boost = 1) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...p }), uSway = { value: sway };
  m.color.multiplyScalar(boost);
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time; s.uniforms.uSway = uSway; s.uniforms.uAmb = skyAmbient;
    s.vertexShader = 'uniform float uTime, uSway;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + WIND);
    s.fragmentShader = 'uniform vec3 uAmb;\n' + s.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection = 1.0;'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uAmb * (.62 + .38 * (vec4(normal, 0.) * viewMatrix).y);
        #if NUM_DIR_LIGHTS > 0
          float back = max(0., -dot(normal, directionalLights[0].direction));
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * back * ${glow.toFixed(2)} * vec3(.32, .36, .1);
        #endif`);
  };
  m.customProgramCacheKey = () => `foliage${glow}`;
  return m;
}

// ---------- Geometry ----------
/** A box whose texture keeps its real size, whatever the box measures. */
export function tbox(w: number, h: number, d: number, pos: V3, size = 1.4, rot: V3 = [0, 0, 0]) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const [a, b] = dims[Math.floor(i / 4)]; uv.setXY(i, (uv.getX(i) * a) / size + pos[0] * 0.13, (uv.getY(i) * b) / size + pos[1] * 0.17); }
  return g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))).translate(...pos);
}
export const merge = (parts: THREE.BufferGeometry[]) => { const m = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))); parts.forEach((p) => p.dispose()); return m; };

type Parts = Partial<Record<keyof Mats, THREE.BufferGeometry[]>>;
const put = (p: Parts, k: keyof Mats, ...g: THREE.BufferGeometry[]) => { (p[k] ??= []).push(...g); };
/** One mesh per material. */
export function assemble(p: Parts, mats: Mats) {
  const g = new THREE.Group();
  for (const [k, list] of Object.entries(p) as [keyof Mats, THREE.BufferGeometry[]][]) {
    const m = new THREE.Mesh(merge(list), mats[k]); m.castShadow = k !== 'glass'; m.receiveShadow = true; g.add(m);
  }
  return g;
}

/** Hipped clay tile roof with ridge tiles, fascia boards and a boarded ceiling under the eaves. */
function hipRoof(p: Parts, w: number, d: number, h: number, [px, py, pz]: V3) {
  const x = w / 2, z = d / 2, r = Math.max(0.05, (w - d) / 2), T = 1.3, up = Math.hypot(z, h) / T, side = Math.hypot(x - r, h) / T;
  const pos: number[] = [], uv: number[] = [];
  const slope = (pts: [V3, number, number][]) => pts.forEach(([v, a, b]) => { pos.push(...v); uv.push(a, b); });
  const L: V3 = [-r, h, 0], R: V3 = [r, h, 0];
  for (const s of [1, -1]) {
    const A: V3 = [-x * s, 0, z * s], B: V3 = [x * s, 0, z * s], l = s > 0 ? L : R, m = s > 0 ? R : L;
    slope([[A, 0, 0], [B, w / T, 0], [m, (x + r) / T, up], [A, 0, 0], [m, (x + r) / T, up], [l, (x - r) / T, up]]);
    slope([[[x * s, 0, z * s], 0, 0], [[x * s, 0, -z * s], d / T, 0], [m, z / T, side]]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  put(p, 'roof', g.translate(px, py, pz));
  const cap = (a: V3, b: V3) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), n = B.clone().sub(A), c = new THREE.CylinderGeometry(0.05, 0.05, n.length(), 7);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().normalize())).translate(...A.add(B).multiplyScalar(0.5).toArray() as V3).translate(px, py, pz);
    put(p, 'roof', c);
  };
  cap(L, R); for (const s of [-1, 1]) { cap([-x, 0, s * z], L); cap([x, 0, s * z], R); }
  for (const s of [-1, 1]) put(p, 'wood', tbox(w + 0.04, 0.13, 0.04, [px, py - 0.045, pz + s * z]), tbox(0.04, 0.13, d, [px + s * x, py - 0.045, pz]));
  put(p, 'trim', tbox(w - 0.04, 0.03, d - 0.04, [px, py - 0.07, pz]));
}

/** Window with frame, bars, sill and a small concrete shade above. `turn` faces it left (-1) or right (1). */
function windowAt(p: Parts, x: number, y: number, z: number, w: number, h: number, turn = 0, bars = 2) {
  const m = new THREE.Matrix4().makeRotationY(turn * Math.PI / 2).setPosition(x, y, z), at = (g: THREE.BufferGeometry) => g.applyMatrix4(m), f = 0.045;
  put(p, 'glass', at(new THREE.PlaneGeometry(w, h).translate(0, 0, 0.012)));
  for (const s of [-1, 1]) put(p, 'wood', at(tbox(f, h + f, 0.06, [s * w / 2, 0, 0.02])), at(tbox(w + f, f, 0.06, [0, s * h / 2, 0.02])));
  for (let i = 1; i < bars; i++) put(p, 'wood', at(tbox(f * 0.7, h, 0.05, [-w / 2 + (w * i) / bars, 0, 0.02])));
  put(p, 'wood', at(tbox(w, f * 0.6, 0.045, [0, h * 0.22, 0.02])));
  put(p, 'trim', at(tbox(w + 0.16, 0.045, 0.13, [0, -h / 2 - 0.045, 0.05])), at(tbox(w + 0.26, 0.045, 0.24, [0, h / 2 + 0.08, 0.1])));
}

/** A two-storey family home with a verandah. The front faces +z; total height about 3.7. Can give the walls or one roof only. */
export function houseParts(only?: 'body' | 'low' | 'high') {
  const p: Parts = {};
  if (!only || only === 'low') hipRoof(p, 4.95, 4.2, 0.92, [0, 1.56, 0.25]);
  if (!only || only === 'high') hipRoof(p, 3.2, 2.6, 0.78, [-0.55, 2.88, 0]);
  if (only === 'low' || only === 'high') return p;
  put(p, 'stone', tbox(4.5, 0.2, 3.9, [0, 0.1, 0.25]), tbox(1.3, 0.13, 0.32, [-0.35, 0.065, 2.34]), tbox(1.3, 0.065, 0.3, [-0.35, 0.033, 2.62]), tbox(3.86, 0.16, 2.56, [0, 0.27, 0]));
  put(p, 'wall', tbox(3.8, 1.36, 2.5, [0, 0.88, 0]), tbox(2.5, 1.75, 1.9, [-0.55, 2.0, 0]));
  put(p, 'trim', tbox(4.36, 0.12, 0.13, [0, 1.42, 1.95]), tbox(2.56, 0.05, 1.96, [-0.55, 2.8, 0]));
  for (const x of [-2.1, -1.0, 0.32, 2.1]) put(p, 'trim', tbox(0.13, 1.2, 0.13, [x, 0.8, 1.95]), tbox(0.2, 0.1, 0.2, [x, 0.25, 1.95]), tbox(0.19, 0.06, 0.19, [x, 1.34, 1.95]));
  // Verandah rail
  for (const [a, b] of [[-2.1, -1.0], [0.32, 2.1]]) {
    put(p, 'wood', tbox(b - a, 0.045, 0.06, [(a + b) / 2, 0.62, 1.95]));
    for (let x = a + 0.13; x < b - 0.05; x += 0.13) put(p, 'wood', tbox(0.022, 0.38, 0.022, [x, 0.42, 1.95]));
  }
  // Front door with side light
  put(p, 'wood', tbox(0.62, 1.04, 0.05, [-0.42, 0.74, 1.27]), tbox(0.06, 1.1, 0.09, [-0.76, 0.76, 1.27]), tbox(0.06, 1.1, 0.09, [-0.08, 0.76, 1.27]), tbox(0.06, 1.1, 0.09, [0.18, 0.76, 1.27]), tbox(1.0, 0.06, 0.09, [-0.29, 1.29, 1.27]));
  for (const y of [0.5, 0.97]) for (const x of [-0.56, -0.28]) put(p, 'wood', tbox(0.2, 0.36, 0.03, [x, y, 1.3]));
  put(p, 'glass', new THREE.PlaneGeometry(0.2, 1.02).translate(0.05, 0.75, 1.275)); put(p, 'dark', tbox(0.02, 0.12, 0.05, [-0.16, 0.74, 1.32]));
  windowAt(p, 1.05, 0.87, 1.25, 1.1, 0.72, 0, 3); windowAt(p, -1.42, 0.87, 1.25, 0.66, 0.72);
  windowAt(p, -1.12, 2.33, 0.95, 0.68, 0.62); windowAt(p, 0.02, 2.33, 0.95, 0.68, 0.62);
  windowAt(p, 1.9, 0.9, 0.35, 0.8, 0.62, 1); windowAt(p, 1.9, 0.9, -0.75, 0.5, 0.62, 1); windowAt(p, -1.9, 0.9, -0.2, 0.9, 0.62, -1); windowAt(p, 0.7, 2.36, 0, 0.7, 0.55, 1); windowAt(p, -1.8, 2.36, 0, 0.7, 0.55, -1);
  return p;
}

/** Three-storey shop building for the Commercial card. */
export function shopParts() {
  const p: Parts = {};
  put(p, 'stone', tbox(3.7, 0.16, 3.1, [0, 0.08, 0.05]), tbox(3.3, 0.08, 0.3, [0, 0.04, 1.72]));
  put(p, 'wall', tbox(2.9, 3.5, 2, [0, 1.9, -0.1]), tbox(0.85, 0.5, 0.8, [0.75, 3.95, -0.4]));
  put(p, 'trim', tbox(3.06, 0.14, 2.16, [0, 3.68, -0.1]), tbox(3.0, 0.1, 0.5, [0, 1.42, 1.08]), tbox(2.95, 0.07, 0.08, [0, 2.5, 0.92]));
  put(p, 'green', tbox(0.42, 3.9, 0.26, [-1.28, 2.05, 0.95]), tbox(2.3, 0.3, 0.07, [0.28, 1.62, 1.12]));
  put(p, 'dark', tbox(2.3, 0.05, 0.62, [0.28, 1.24, 1.2], 1.4, [0.1, 0, 0]), tbox(0.3, 0.3, 0.2, [-0.3, 3.9, -0.5]), tbox(0.3, 0.3, 0.2, [-0.75, 3.9, -0.5]));
  for (let f = 0; f < 2; f++) for (let c = 0; c < 3; c++) windowAt(p, -0.55 + c * 0.8, 2.07 + f * 1.05, 0.9, 0.62, 0.66);
  for (let f = 0; f < 3; f++) windowAt(p, 1.45, 0.85 + f * 1.05, -0.1, 1.2, 0.58, 1, 3);
  put(p, 'glass', new THREE.PlaneGeometry(1.35, 0.95).translate(-0.18, 0.68, 0.915), new THREE.PlaneGeometry(0.62, 0.95).translate(0.95, 0.68, 0.915));
  for (const x of [-0.87, -0.18, 0.5, 0.63, 0.95, 1.28]) put(p, 'dark', tbox(0.04, 1, 0.06, [x, 0.67, 0.93]));
  put(p, 'dark', tbox(2.2, 0.04, 0.06, [0.2, 1.17, 0.93]));
  return p;
}

/** Coconut palm: ringed, leaning trunk and feathered fronds. `fine` false gives a light version for far away. */
export function palmParts(fine: boolean, seed = 3) {
  const rand = rng(seed * 977 + 5), H = 4.6, lean = 0.75, bend = (y: number) => (y / H) ** 2 * lean;
  const trunk = new THREE.CylinderGeometry(0.072, 0.115, H, fine ? 9 : 5, fine ? 14 : 4, true).translate(0, H / 2, 0), tp = trunk.attributes.position, tu = trunk.attributes.uv;
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i), foot = 1 + 0.9 * Math.exp(-y * 5) + (fine ? Math.sin(y * 24) * 0.03 : 0);
    tp.setXYZ(i, tp.getX(i) * foot + bend(y), y, tp.getZ(i) * foot); tu.setXY(i, tu.getX(i) * 0.6, y * 0.55);
  }
  trunk.computeVertexNormals();
  const pos: number[] = [], nor: number[] = [], colr: number[] = [], c = new THREE.Color(), top = new THREE.Vector3(lean, H, 0);
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, shade: THREE.Color) => { for (const v of [a, b, d]) { pos.push(v.x, v.y, v.z); const n = v.clone().sub(top).multiplyScalar(0.35).add(new THREE.Vector3(0, 0.8, 0)).normalize(); nor.push(n.x, n.y, n.z); colr.push(shade.r, shade.g, shade.b); } };
  const FRONDS = fine ? 24 : 14, STEPS = fine ? 32 : 11;
  for (let k = 0; k < FRONDS; k++) {
    // Young fronds stand up in the middle, old ones hang below.
    const age = k / (FRONDS - 1), az = k * 2.4 + rand() * 0.4, len = 1.75 + rand() * 0.45 - Math.abs(age - 0.5) * 0.4, start = lerp(1.35, -0.15, age), curl = lerp(1.1, 1.5, rand());
    const out = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), wide = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az)), at = top.clone(), twist = (rand() - 0.5) * 0.5;
    c.setHSL(lerp(0.235, 0.175, age ** 3), lerp(0.62, 0.5, age), lerp(0.17, 0.13, rand()));
    const stem = new THREE.Color('#6f7d34');
    for (let i = 0; i < STEPS; i++) {
      const t = i / STEPS, e = start - curl * t * (0.6 + t), dir = out.clone().multiplyScalar(Math.cos(e)).add(new THREE.Vector3(0, Math.sin(e), 0)), next = at.clone().addScaledVector(dir, len / STEPS), th = 0.018 * (1 - t) + 0.004;
      tri(at.clone().addScaledVector(wide, th), next.clone().addScaledVector(wide, th * 0.8), next.clone().addScaledVector(wide, -th * 0.8), stem); tri(at.clone().addScaledVector(wide, th), next.clone().addScaledVector(wide, -th * 0.8), at.clone().addScaledVector(wide, -th), stem);
      if (t > 0.1) for (const s of [-1, 1]) {
        const L = 0.5 * Math.sin(Math.min(1, t * 0.86 + 0.16) * Math.PI) ** 0.7 * (0.85 + rand() * 0.3) + 0.05, w = (fine ? 0.021 : 0.062) * (1.2 - t * 0.5);
        const droop = 0.35 + 0.5 * age + rand() * 0.25 + twist * s, d = wide.clone().multiplyScalar(s * 0.86).addScaledVector(dir, 0.55).add(new THREE.Vector3(0, -droop, 0)).normalize();
        const mid = at.clone().addScaledVector(d, L * 0.5).add(new THREE.Vector3(0, 0.02, 0)), tip = at.clone().addScaledVector(d, L).add(new THREE.Vector3(0, -L * 0.16, 0)), sh = c.clone().multiplyScalar(0.75 + rand() * 0.5);
        tri(at, mid.clone().addScaledVector(dir, w), mid.clone().addScaledVector(dir, -w), sh); tri(mid.clone().addScaledVector(dir, w), tip, mid.clone().addScaledVector(dir, -w), sh);
      }
      at.copy(next);
    }
  }
  const crown = new THREE.BufferGeometry();
  const nuts = fine ? [...Array(7)].map((_, i) => new THREE.SphereGeometry(0.085, 9, 7).scale(1, 1.2, 1).translate(lean + Math.cos(i * 0.95) * 0.16, H - 0.14 - (i % 2) * 0.09, Math.sin(i * 0.95) * 0.16)) : [];
  for (const n of nuts) { const g = n.toNonIndexed(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); c.set('#7d8a35'); for (let i = 0; i < g.attributes.position.count; i++) colr.push(c.r, c.g, c.b); }
  crown.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); crown.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); crown.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  return { trunk, crown };
}

/** Smooth map pin whose tip touches y = 0. */
export function pinMesh(color: string) {
  const pts = [[0, 0], [0.05, 0.1], [0.16, 0.42], [0.33, 0.85], [0.47, 1.2], [0.5, 1.42], [0.45, 1.65], [0.31, 1.83], [0.12, 1.92], [0, 1.93]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(40), 40), new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 14, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 }));
  ring.position.y = 1.9; body.castShadow = true; g.add(body, ring);
  return g;
}

/** Frees everything a scene put on the graphics card. The downloaded pictures stay, as other scenes share them. */
export function disposeScene(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    for (const mat of [m.material].flat() as THREE.MeshStandardMaterial[]) if (mat) { for (const t of [mat.map, mat.emissiveMap]) if (t?.userData.own) t.dispose(); mat.dispose(); }
  });
}
