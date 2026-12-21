// The Horizon landscape: plots near Kurunegala with the big rock, a lake and one empty plot. As the page scrolls the plot
// is matched, surveyed, planned and built on. `chapter`: 0 sunrise, 1 match, 2 check, 3 plan, 4 structure, 5 half-built, 6 home.
import * as THREE from 'three';
import { createConstruction, picture } from './construction';
import { assemble, clamp01, disposeScene, ease, foliage, houseParts, lerp, materials, merge, palmParts, pinMesh, ramp, rng, settle, skyAmbient, skyLight, tbox, type Assets, type V3 } from './kit';

export interface LandscapeInput { chapter: number; yaw: number; px: number; py: number }
/** A caption that follows a spot in the 3D world. `show` is the chapter it belongs to. */
export interface Tag { at: [number, number, number]; show: number }
export const LAST = 6;

interface Shot { az: number; el: number; dist: number; y: number }
const WIDE: Shot[] = [{ az: 17, el: 9.5, dist: 26, y: 2.6 }, { az: -10, el: 44, dist: 32, y: 0 }, { az: 33, el: 25, dist: 16.5, y: 1 }, { az: 14, el: 44, dist: 15.5, y: 0.7 }, { az: 38, el: 20, dist: 15, y: 1.5 }, { az: 4, el: 15, dist: 15, y: 1.6 }, { az: -27, el: 10, dist: 15, y: 1.6 }];
const TALL: Shot[] = [{ az: 14, el: 11, dist: 30, y: 2.2 }, { az: -8, el: 52, dist: 42, y: 0 }, { az: 30, el: 28, dist: 24, y: 1 }, { az: 10, el: 50, dist: 24, y: 0.6 }, { az: 34, el: 22, dist: 22, y: 1.5 }, { az: 4, el: 17, dist: 22, y: 1.6 }, { az: -24, el: 12, dist: 21.5, y: 1.6 }];

/** Light at each chapter. `day` mixes the two sky photos; top and low tint them. */
const col = (c: string) => new THREE.Color(c), vec = (...v: V3) => new THREE.Vector3(...v);
const noon = { top: col('#ffffff'), low: col('#ffffff'), fog: col('#b1c1c6'), sun: col('#fff2de'), power: 4.3, env: 0.78, light: vec(10, 17, 10), disc: vec(0.7, 0.8, 0.6).normalize(), day: 1, glow: 0 };
const SKY = [
  { top: col('#8fb0d8'), low: col('#ffc48c'), fog: col('#d9ab85'), sun: col('#ffc890'), power: 4.6, env: 0.8, light: vec(15, 7, 3), disc: vec(0.2, 0.07, -1).normalize(), day: 0, glow: 1 },
  { ...noon, light: vec(9, 18, 9) }, { ...noon, light: vec(12, 15, 10) }, { ...noon, light: vec(12, 17, 8) }, { ...noon, light: vec(13, 14, 10) },
  { ...noon, low: col('#ffe9cf'), sun: col('#ffe0b4'), light: vec(14, 10, 11), power: 4.2 },
  { top: col('#42567f'), low: col('#f39a62'), fog: col('#a9705c'), sun: col('#ffa15c'), power: 3.5, env: 0.6, light: vec(13, 6, 9), disc: vec(0.55, 0.05, -0.8).normalize(), day: 0, glow: 0.85 },
];

const PLOT_W = 6.2, PLOT_D = 5.6;
/** x, z, size, roof colour */
const HOMES: [number, number, number, number][] = [[-14, 0, 0.92, 0], [14, 0, 0.88, 1], [-7, -7.6, 0.85, 0], [7, -7.6, 0.9, 2], [21, -7.6, 0.85, 0], [-21, -7.6, 0.9, 1]];
const EMPTY: [number, number][] = [[-7, 0], [7, 0], [0, -7.6], [-14, -7.6], [14, -7.6]];

const LAKE = { x: -4, z: -27, rx: 17, rz: 6.5 };
/** Ground height. Flat where the plots and road are, a bowl for the lake, hills further away. */
function ground(x: number, z: number) {
  const away = Math.max(Math.abs(x) - 26, z - 12, -13 - z, 0);
  const rise = ease(clamp01(away / 26));
  const bumps = Math.sin(x * 0.23 + 1.3) * Math.cos(z * 0.19) * 1.5 + Math.sin(x * 0.09 - z * 0.13) * 2.2 + 1.6;
  const far = ease(clamp01((-z - 40) / 26)) * (5.5 + Math.sin(x * 0.11) * 3 + Math.sin(x * 0.29 + 2) * 1.1);
  const lake = 1 - clamp01(((x - LAKE.x) / (LAKE.rx + 4)) ** 2 + ((z - LAKE.z) / (LAKE.rz + 4)) ** 2);
  return lerp(rise * bumps * (1 - ease(clamp01(lake * 3))) + far, -1, ease(clamp01(lake * 2.4))) - 0.02;
}
const roadZ = (x: number) => 4.9 + ease(clamp01((Math.abs(x) - 17) / 34)) * Math.sign(x) * -9;

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }`;

/** Ground with real grass, soil, rock and road photos, blended by position. */
function terrain({ tex }: Assets) {
  const g = new THREE.PlaneGeometry(170, 120, 170, 120).rotateX(-Math.PI / 2).translate(0, 0, -26), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, envMapIntensity: 0.75 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tG: { value: tex.grass }, tGn: { value: tex['grass-n'] }, tS: { value: tex.soil }, tR: { value: tex.rough }, tA: { value: tex.road }, tAn: { value: tex['road-n'] } });
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = `varying vec3 vW; uniform sampler2D tG, tGn, tS, tR, tA, tAn; float road;
      ${NOISE}
      float roadZ(float x) { return 4.9 - smoothstep(0., 1., clamp((abs(x) - 17.) / 34., 0., 1.)) * sign(x) * 9.; }
      ` + s.fragmentShader.replace('#include <map_fragment>', `
      vec2 p = vW.xz; float big = noise(p * .17), mid = noise(p * 1.1 + 9.), fine = noise(p * 5.);
      vec3 grass = mix(texture2D(tG, p * .36).rgb, texture2D(tG, p.yx * .13 + .37).rgb, .4);
      grass *= mix(vec3(.46, .86, .26), vec3(.72, .98, .38), big * .7 + mid * .3);
      vec3 soil = texture2D(tS, p * .4).rgb * vec3(2.0, 1.85, 2.0), rough = texture2D(tR, p * .1).rgb * vec3(.7, .9, .55);
      vec3 c = mix(grass, rough, smoothstep(.52, .85, big) * .45 + smoothstep(24., 40., length(p * vec2(.75, 1.))) * .5);
      c = mix(c, grass * vec3(.5, .72, .45), smoothstep(30., 62., -p.y));
      // Worn boundary paths between the plots
      float inX = step(abs(p.x), 24.5) * step(p.y, 3.2) * step(-10.8, p.y), lx = abs(mod(p.x + 3.5, 7.) - 3.5), lz = min(abs(p.y), abs(p.y + 7.6));
      float worn = max(smoothstep(3.0, 3.35, lx + (mid - .5) * .3), smoothstep(2.75, 3.1, lz + (mid - .5) * .3)) * inX;
      c = mix(c, soil, worn * (.45 + .4 * fine));
      // Paddy fields
      vec2 f = (p - vec2(21.6, -27.)) / vec2(4.9, 3.1); float paddy = step(0., f.x) * step(f.x, 5.) * step(0., f.y) * step(f.y, 4.); vec2 q = abs(fract(f) - .5);
      c = mix(c, mix(vec3(.2, .36, .05), vec3(.32, .42, .08), hash(floor(f))) * (.8 + .4 * fine), paddy); c = mix(c, soil * .8, paddy * smoothstep(.45, .48, max(q.x, q.y)));
      c = mix(c, soil * 1.1, smoothstep(-.05, -.2, vW.y));
      // Road with dusty edges
      float d = abs(p.y - roadZ(p.x)); vec3 tar = texture2D(tA, p * .28).rgb * vec3(1.25, 1.22, 1.16) * (.85 + .3 * big);
      c = mix(c, soil * 1.12, (1. - smoothstep(1.1, 1.75, d + (mid - .5) * .6)) * .85);
      road = 1. - smoothstep(.93, 1.0, d + (fine - .5) * .09 + (mid - .5) * .07);
      tar = mix(tar, vec3(.72, .69, .6), smoothstep(.045, .032, d) * step(fract(p.x / 2.4), .5) * smoothstep(.2, .5, fine + .2) * .85);
      tar = mix(tar, soil, smoothstep(.72, .98, d) * .4 * mid);
      diffuseColor.rgb = mix(c, tar, road);`)
      .replace('#include <normal_fragment_maps>', `
      vec3 nm = mix(texture2D(tGn, vW.xz * .36).xyz, texture2D(tAn, vW.xz * .28).xyz, road) * 2. - 1.;
      normal = normalize(normal + mat3(viewMatrix) * vec3(nm.x, 0., -nm.y) * .75);`);
  };
  return new THREE.Mesh(g, m);
}

/** The big rock that watches over Kurunegala. */
function rock({ tex }: Assets) {
  const g = new THREE.IcosahedronGeometry(1, 40), p = g.attributes.position, v = new THREE.Vector3(), nor = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 4 + 1) * 0.06 + Math.sin(v.y * 7 + v.x * 3) * 0.035 + Math.cos(v.z * 6 + v.x * 5) * 0.045 + Math.sin(v.x * 21 + v.y * 6) * Math.sin(v.z * 17) * 0.012;
    const hump = 1 + 0.34 * Math.exp(-((v.x + 0.35) ** 2) * 6) * Math.max(0, v.y);
    nor.setXYZ(i, v.x / 17 + Math.sin(v.y * 9 + v.x * 14) * 0.014, v.y / 11.5, v.z / 10 + Math.sin(v.x * 17) * 0.014);
    v.multiplyScalar(1 + n); p.setXYZ(i, v.x * 17, v.y * hump * 11.5, v.z * 10);
  }
  g.normalizeNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.6 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tK: { value: tex.rock }, tR: { value: tex.rough } });
    s.vertexShader = 'varying vec3 vW, vN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vN = normal;');
    s.fragmentShader = `varying vec3 vW, vN; uniform sampler2D tK, tR; ${NOISE}\n` + s.fragmentShader.replace('#include <map_fragment>', `
      vec3 b = pow(abs(normalize(vN)), vec3(4.)); b /= b.x + b.y + b.z;
      vec3 k = texture2D(tK, vW.zy * .11).rgb * b.x + texture2D(tK, vW.xz * .11).rgb * b.y + texture2D(tK, vW.xy * .11).rgb * b.z;
      float streak = noise(vec2(vW.x * 1.3 + vW.z, vW.y * .16)); k = mix(vec3(dot(k, vec3(.33))), k, .4) * mix(.45, 1.35, streak);
      float moss = smoothstep(.45, .8, normalize(vN).y + (noise(vW.xz * .5) - .5) * .8);
      diffuseColor.rgb = mix(k, texture2D(tR, vW.xz * .12).rgb * vec3(.35, .55, .28), moss * .75);`);
  };
  const o = new THREE.Mesh(g, m); o.position.set(19, -1.5, -47); o.rotation.y = 0.25;
  return o;
}

const deedTexture = () => picture(384, 512, (x) => {
  x.fillStyle = '#fdf8ea'; x.fillRect(0, 0, 384, 512);
  x.strokeStyle = '#0f6b52'; x.lineWidth = 5; x.strokeRect(20, 20, 344, 472); x.lineWidth = 1.5; x.strokeRect(30, 30, 324, 452);
  x.fillStyle = '#0f3d30'; x.font = '600 40px Georgia, serif'; x.textAlign = 'center'; x.fillText('Title Deed', 192, 94);
  x.fillStyle = '#b9ae95'; [130, 156, 182, 208].forEach((y, i) => x.fillRect(56, y, i === 3 ? 170 : 272, 8));
  x.strokeStyle = '#0f6b52'; x.lineWidth = 4; x.beginPath(); x.moveTo(88, 270); x.lineTo(286, 254); x.lineTo(302, 372); x.lineTo(104, 392); x.closePath(); x.stroke();
  x.fillStyle = 'rgba(15,107,82,.13)'; x.fill();
  x.fillStyle = '#b9ae95'; x.fillRect(56, 432, 130, 8);
});
const stampTexture = () => picture(256, 256, (x) => {
  x.fillStyle = '#e8892a'; x.beginPath();
  for (let i = 0; i <= 48; i++) { const r = i % 2 ? 112 : 124, a = (i / 48) * Math.PI * 2; x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
  x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(128, 128, 92, 0, 7); x.stroke();
  x.lineWidth = 20; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(86, 130); x.lineTo(116, 160); x.lineTo(172, 98); x.stroke();
});

// The sky photos cover the upper half; each is turned so its sun sits where the scene's light comes from.
const SKY_COLOR = `
uniform sampler2D tDawn, tDay; uniform vec3 top, low, disc, tint; uniform float glow, day, time, uDawn, uDay;
vec3 skyColor(vec3 n) {
  float a = atan(n.z, n.x) / 6.2831853 + .5 + time * .0006, y = asin(clamp(n.y, .004, 1.)) / 1.5707963;
  vec3 c = mix(texture2D(tDawn, vec2(a + uDawn, y)).rgb, texture2D(tDay, vec2(a + uDay, y)).rgb, day) * mix(low, top, smoothstep(0., .42, n.y));
  float s = max(dot(n, normalize(disc)), 0.);
  return c + tint * (pow(s, 14.) * .22 + pow(s, 160.) * .5 + smoothstep(.9993, .9997, s) * .9) * glow;
}`;

export function createLandscape(renderer: THREE.WebGLRenderer, assets: Assets) {
  const { tex, plant } = assets, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.5, 260);
  const time = { value: 0 }, fog = new THREE.Fog('#d99a6b', 38, 190), env = skyLight(renderer, tex);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.shadowMap.autoUpdate = false; renderer.localClippingEnabled = true;
  scene.fog = fog; scene.environment = env.texture;
  const add = <T extends THREE.Object3D>(o: T, parent: THREE.Object3D = scene) => { parent.add(o); return o; };

  // ---- Light and sky ----
  const sun = add(new THREE.DirectionalLight('#fff', 3));
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 17, bottom: -15, near: 1, far: 70 });
  const turn = (sunAt: number, d: THREE.Vector3) => sunAt - (Math.atan2(d.z, d.x) / (Math.PI * 2) + 0.5);
  const skyU = {
    tDawn: { value: tex['sky-dawn'] }, tDay: { value: tex['sky-day'] }, uDawn: { value: turn(0.5796, SKY[0].disc) }, uDay: { value: turn(0.5947, SKY[1].disc) }, day: { value: 0 },
    top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, disc: { value: new THREE.Vector3() }, tint: { value: new THREE.Color() }, glow: { value: 1 }, time,
  };
  const sky = add(new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyU, toneMapped: false,
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.)).xyww; }',
    fragmentShader: `varying vec3 d; ${SKY_COLOR} void main() { gl_FragColor = vec4(skyColor(normalize(d)), 1.);
      #include <colorspace_fragment>
    }`,
  })));
  sky.renderOrder = 1; sky.frustumCulled = false; // drawn last, only where nothing covers it

  // ---- Land ----
  add(terrain(assets)).receiveShadow = true;
  add(rock(assets));
  const lake = add(new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: skyU, transparent: true, toneMapped: false,
    vertexShader: 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; ${SKY_COLOR} ${NOISE}
      void main() {
        vec3 v = normalize(w - cameraPosition); vec2 a = w.xz * vec2(1.1, 2.6) + time * vec2(.35, .2), b = w.xz * vec2(2.7, 5.) - time * vec2(.3, .45);
        vec2 r = vec2(noise(a) - noise(a + 7.3), noise(b) - noise(b + 3.1)) * .07; vec3 n = normalize(vec3(r.x, 1., r.y)), m = reflect(v, n); m.y = abs(m.y);
        float fres = .12 + .88 * pow(1. - max(dot(-v, n), 0.), 3.);
        gl_FragColor = vec4(mix(vec3(.035, .075, .06), skyColor(normalize(m)) * .85, fres), .96);
        #include <colorspace_fragment>
      }`,
  })));
  lake.position.set(LAKE.x, -0.35, LAKE.z); lake.scale.set(LAKE.rx + 3, 1, LAKE.rz + 3);

  // ---- Neighbours: homes with garden walls ----
  const mats = materials(tex), roofs = [mats.roof, ...['#a98d80', '#8d8078'].map((c) => { const m = mats.roof.clone(); m.color.set(c); return m; })];
  const model = assemble(houseParts(), mats);
  for (const [x, z, s, roof] of HOMES) {
    const h = add(model.clone()); h.position.set(x, 0, z - 0.3); h.scale.setScalar(s);
    h.children.forEach((c) => { const m = c as THREE.Mesh; if (m.material === mats.roof) m.material = roofs[roof]; });
  }
  const fence: THREE.BufferGeometry[] = [], caps: THREE.BufferGeometry[] = [];
  const wall = (x: number, z: number, w: number, d: number) => { fence.push(tbox(w, 0.44, d, [x, 0.2, z])); caps.push(tbox(w + 0.06, 0.05, d + 0.06, [x, 0.44, z])); };
  for (const [x, z] of HOMES) {
    for (const s of [-1, 1]) { wall(x + s * 3.05, z, 0.1, 5.5); wall(x + s * 1.95, z + 2.75, 2.2, 0.1); fence.push(tbox(0.2, 0.62, 0.2, [x + s * 0.85, 0.31, z + 2.75])); caps.push(tbox(0.26, 0.06, 0.26, [x + s * 0.85, 0.64, z + 2.75])); }
    wall(x, z - 2.75, 6.1, 0.1);
  }
  for (const [g, m] of [[fence, mats.wall], [caps, mats.trim]] as const) { const o = add(new THREE.Mesh(merge(g), m)); o.castShadow = o.receiveShadow = true; }

  // ---- Plants ----
  const leaf = foliage({ map: tex.leaf, alphaTest: 0.35, color: '#b4d67e' }, time, 0.006, 0.6, 1.5), bark = foliage({ map: tex.bark, color: '#c9b9a4', side: THREE.FrontSide }, time, 0, 0);
  const shrub = foliage({ map: tex.shrub, color: '#b5dc7c' }, time, 0.02, 0.35, 1.5), frond = foliage({ vertexColors: true, color: '#86a64c' }, time, 0.0035, 0.5);
  const grass = foliage({ map: tex.blade, alphaTest: 0.3, color: '#c2e070' }, time, 1.6, 0.6, 2.3), trunkSway = foliage({ map: tex.bark, color: '#c4b5a0', side: THREE.FrontSide }, time, 0.0035, 0);
  const tint = new THREE.Color();
  type Spot = [number, number, number];
  const scatter = (geo: THREE.BufferGeometry, m: THREE.Material, spots: Spot[], opt: { cast?: boolean; flat?: number; vary?: number; receive?: boolean } = {}) => {
    const im = new THREE.InstancedMesh(geo, m, spots.length), o = new THREE.Object3D(), r = rng(11), v = opt.vary ?? 0;
    spots.forEach(([x, z, s], i) => {
      o.position.set(x, ground(x, z) - 0.01, z); o.rotation.y = i * 2.4; o.scale.set(s, s * (opt.flat ?? 1), s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, tint.setRGB(1 - v * r(), 1 - v * 0.7 * r(), 1 - v * r()));
    });
    im.castShadow = !!opt.cast; im.receiveShadow = !!opt.receive; im.frustumCulled = false;
    return add(im);
  };
  const rand = rng(42);
  const wild = (n: number, x0: number, x1: number, z0: number, z1: number, lo: number, hi: number) => {
    const out: Spot[] = [];
    for (let i = 0; out.length < n && i < n * 20; i++) {
      const x = lerp(x0, x1, rand()), z = lerp(z0, z1, rand());
      const wet = ((x - LAKE.x) / (LAKE.rx + 3.4)) ** 2 + ((z - LAKE.z) / (LAKE.rz + 3.4)) ** 2 < 1;
      if (wet || Math.abs(z - roadZ(x)) < 2.4 || (x > 20 && z < -12 && z > -28)) continue;
      out.push([x, z, lerp(lo, hi, rand())]);
    }
    return out;
  };
  const near: Spot[] = [[-10.4, 2.2, 1], [-3.6, -10.8, 1.1], [10.5, 2, 1.05], [17.6, -3, 1.15], [-17.6, 2, 1.05], [3.7, -10.9, 0.95], [-17.5, -4.2, 1.2], [10.5, -10.7, 1.1], [18.5, 8, 1.2], [-11.5, 8.8, 1.1]];
  const palms = [palmParts(true, 1), palmParts(true, 2)];
  palms.forEach((p, k) => { const l = near.filter((_, i) => i % 2 === k); scatter(p.trunk, trunkSway, l, { cast: true, receive: true }); scatter(p.crown, frond, l, { cast: true, vary: 0.15 }); });
  const farPalms = [...wild(26, -40, 42, -24, -13, 0.9, 1.35), ...wild(16, 25, 50, -13, 12, 0.9, 1.35), ...wild(16, -50, -25, -14, 12, 0.9, 1.35)], simple = palmParts(false, 5);
  scatter(simple.trunk, trunkSway, farPalms); scatter(simple.crown, frond, farPalms, { vary: 0.25 });

  const trees: Spot[] = [[-16.2, -4.2, 1.25], [16.4, -3.6, 1.3], [-9.6, -10.7, 1.35], [6.6, -11.4, 1.5], [12.4, 9.2, 1.35], [-16, 9.4, 1.5]];
  scatter(plant('trunk'), bark, trees, { cast: true }); scatter(plant('twigs'), bark, trees); scatter(plant('leaves'), leaf, trees, { cast: true, vary: 0.2 });
  const woods = [...wild(190, -70, 70, -66, -13, 1.2, 2.5), ...wild(34, 27, 62, -13, 10, 1.2, 2.1), ...wild(34, -62, -27, -13, 10, 1.2, 2.1)];
  scatter(plant('leavesFar'), leaf, woods.filter(([, z]) => z > -32), { vary: 0.4 }); scatter(plant('leavesTiny'), leaf, woods.filter(([, z]) => z <= -32), { vary: 0.4 }); scatter(plant('trunkFar'), bark, woods.filter(([, z]) => z > -34));
  const hedge: Spot[] = [[-12.2, 2.4, 0.5], [-15.8, 2.4, 0.45], [12.1, 2.4, 0.5], [16, 2.4, 0.45], [-9.1, -5.2, 0.5], [9, -5.2, 0.5], [-5.4, -5.3, 0.45], [5.2, -5.3, 0.5], ...wild(18, -22, 22, 7.6, 11, 0.4, 0.75)];
  scatter(plant('shrubA'), shrub, hedge.filter((_, i) => i % 2 === 0), { cast: true, vary: 0.25 }); scatter(plant('shrubB'), shrub, hedge.filter((_, i) => i % 2), { cast: true, vary: 0.25 });

  // Real grass blades where the camera comes close
  const lawn: Spot[] = [], tall: Spot[] = [];
  for (let x = -4.6; x <= 4.6; x += 0.92) for (let z = -3.7; z <= 3.3; z += 0.92) lawn.push([x + (rand() - 0.5) * 0.3, z + (rand() - 0.5) * 0.3, 1.1 + rand() * 0.3]);
  for (let x = -19; x <= 19; x += 1.35) for (let z = -5; z <= 11; z += 1.35) {
    const a = x + (rand() - 0.5) * 0.8, b = z + (rand() - 0.5) * 0.8;
    if (Math.abs(b - roadZ(a)) < 1.9 || (Math.abs(a) < 5 && b < 3.6 && b > -4) || (Math.abs(a) > 10.6 && b < 3)) continue;
    tall.push([a, b, 1.3 + rand() * 0.5]);
  }
  const turf = scatter(plant('turf'), grass, lawn, { flat: 0.75, vary: 0.25, receive: true }); scatter(plant('meadow'), grass, tall, { flat: 0.6, vary: 0.3, receive: true });

  const birdPaint = new THREE.MeshBasicMaterial({ color: '#23323a', side: THREE.DoubleSide, fog: false });
  const birds = [...Array(7)].map((_, i) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(18), 3));
    const m = add(new THREE.Mesh(g, birdPaint)); m.frustumCulled = false; m.scale.setScalar(0.6);
    return { m, r: 13 + (i % 3) * 1.4, a: i * 0.17, h: 8.4 + (i % 4) * 0.6 };
  });

  // ---- Matching ----
  const glowPaint = (color: string) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false });
  const pads = [[0, 0], ...EMPTY].map(([x, z], i) => {
    const m = glowPaint(i ? '#ffffff' : '#ffc04d');
    add(new THREE.Mesh(new THREE.PlaneGeometry(PLOT_W, PLOT_D).rotateX(-Math.PI / 2), m)).position.set(x, 0.13, z);
    const pin = add(pinMesh(i ? '#54736c' : '#f09a24')); pin.position.set(x, 0, z);
    return { m, pin, i };
  });
  const rings = [0, 1, 2].map(() => {
    const m = glowPaint('#ffc04d'), o = add(new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96).rotateX(-Math.PI / 2), m)); o.position.y = 0.2;
    return { o, m };
  });

  // ---- Survey and deed ----
  const X = PLOT_W / 2, Z = PLOT_D / 2, corners = [[-X, Z], [X, Z], [X, -Z], [-X, -Z]], red = new THREE.MeshStandardMaterial({ color: '#c4311f', roughness: 0.6 });
  const posts = corners.map(([x, z]) => {
    const p = add(new THREE.Group()); p.position.set(x, 0, z);
    for (const [g, m] of [[tbox(0.12, 0.62, 0.12, [0, 0.31, 0]), mats.stone], [tbox(0.125, 0.16, 0.125, [0, 0.7, 0]), red]] as const) add(new THREE.Mesh(g, m), p).castShadow = true;
    return p;
  });
  const linePaint = new THREE.MeshBasicMaterial({ color: '#ffd062', fog: false, toneMapped: false });
  const lines = corners.map(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % 4], len = Math.hypot(nx - x, nz - z);
    const o = add(new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, 0.045).translate(len / 2, 0, 0), linePaint));
    o.position.set(x, 0.46, z); o.rotation.y = -Math.atan2(nz - z, nx - x);
    return o;
  });
  const beamAlpha = { value: 0 };
  const beam = add(new THREE.Mesh(new THREE.PlaneGeometry(PLOT_D, 2.4).rotateY(Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: beamAlpha },
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 u; uniform float a; void main() { gl_FragColor = vec4(.2, .75, .5, (pow(1. - u.y, 2.) * .4 + step(u.y, .02)) * a); }',
  })));
  const deed = add(new THREE.Group());
  const sheet = add(new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.8, 16, 1), new THREE.MeshStandardMaterial({ map: deedTexture(), side: THREE.DoubleSide, roughness: 0.8, color: '#e9e6de' })), deed);
  const sp = sheet.geometry.attributes.position;
  for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.cos(sp.getX(i) * 1.3) * 0.16);
  sheet.geometry.computeVertexNormals(); sheet.castShadow = true;
  const stampPaint = new THREE.MeshBasicMaterial({ map: stampTexture(), transparent: true, fog: false, toneMapped: false });
  const stamp = add(new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), stampPaint), deed); stamp.position.set(0.6, -0.95, 0.24);

  // ---- The build, then its garden ----
  const build = createConstruction(assets); add(build.root);
  const path = add(new THREE.Mesh(merge([0, 1].map((i) => tbox(1.1, 0.06, 0.36, [-0.38, 0.05, 2.68 + i * 0.44]))), mats.stone)); path.receiveShadow = true;
  const gardenPlan: [[THREE.BufferGeometry, THREE.Material][], number, number, number][] = [
    [[[palms[0].trunk, trunkSway], [palms[0].crown, frond]], 2.65, 2.1, 0.8], [[[plant('shrubA'), shrub]], 1.4, 2.55, 0.42], [[[plant('shrubB'), shrub]], 2.2, 2.6, 0.45], [[[plant('shrubB'), shrub]], -2.3, 2.5, 0.5],
    [[[plant('trunk'), bark], [plant('twigs'), bark], [plant('leaves'), leaf]], -2.75, -2.3, 1.05],
  ];
  const garden = gardenPlan.map(([l, x, z, s], i) => { const g = add(new THREE.Group()); l.forEach(([geo, m]) => { add(new THREE.Mesh(geo, m), g).castShadow = true; }); g.position.set(x, 0, z); g.rotation.y = i * 2; return { m: g, s }; });

  // ---- Each frame ----
  let now = -1, vel = 0, intro = 0, yaw = 0, px = 0, py = 0, w = 1, h = 1, drawn = -1, tick = 0;
  const spot = new THREE.Vector3();
  const between = (c: number) => { const i = Math.min(LAST - 1, Math.floor(c)); return [i, clamp01(c - i)] as const; };

  function pose(c: number, still: boolean) {
    const tall = w / h < 0.95, shots = tall ? TALL : WIDE, [i, k] = between(c), t = ease(k), a = shots[i], b = shots[i + 1];
    const enter = still ? 1 : 1 - (1 - intro) ** 3, drift = still ? 0 : Math.sin(time.value * 0.16) * 2.2;
    const az = THREE.MathUtils.degToRad(lerp(a.az, b.az, t) + drift + px * 2.5 + (1 - enter) * 20) + yaw;
    const el = THREE.MathUtils.degToRad(lerp(a.el, b.el, t) - py * 1.2 - (1 - enter) * 4);
    // Narrower windows step back, so the plot always fits beside the text.
    const dist = lerp(a.dist, b.dist, t) * (tall ? 1 : Math.max(1, 1.6 / (w / h))) + (1 - enter) * 14, y = lerp(a.y, b.y, t);
    camera.position.set(Math.sin(az) * Math.cos(el) * dist, y + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    camera.lookAt(0, y, 0);
    if (tall) camera.setViewOffset(w, h, 0, h * 0.2, w, h); else camera.setViewOffset(w, h, -w * 0.18, h * 0.02, w, h);
  }

  function light(c: number) {
    const [i, t] = between(c), a = SKY[i], b = SKY[i + 1];
    skyU.top.value.lerpColors(a.top, b.top, t); skyU.low.value.lerpColors(a.low, b.low, t); skyU.tint.value.lerpColors(a.sun, b.sun, t);
    skyU.disc.value.lerpVectors(a.disc, b.disc, t).normalize(); skyU.glow.value = lerp(a.glow, b.glow, t); skyU.day.value = lerp(a.day, b.day, t);
    fog.color.lerpColors(a.fog, b.fog, t); scene.environmentIntensity = lerp(a.env, b.env, t); skyAmbient.value.set('#dbe6f2').lerp(fog.color, 0.35).multiplyScalar(scene.environmentIntensity * 1.15);
    sun.color.copy(skyU.tint.value); sun.intensity = lerp(a.power, b.power, t); sun.position.lerpVectors(a.light, b.light, t).multiplyScalar(1.6);
    mats.glass.emissiveIntensity = Math.max(1 - clamp01(c * 2.2), ramp(c, 5.6, 5.95)) * 1.3;
  }

  function story(c: number, still: boolean) {
    const T = time.value;
    const show = (o: THREE.Object3D, s: number) => { o.visible = s > 0.01; o.scale.setScalar(Math.max(0.001, s)); };

    const match = ramp(c, 0.45, 0.95) * (1 - ramp(c, 1.35, 1.75));
    pads.forEach(({ m, pin, i }) => {
      const on = clamp01(match * 1.9 - i * 0.14);
      m.opacity = on * (i ? 0.14 : 0.42 + (still ? 0 : Math.sin(T * 2.6) * 0.12));
      show(pin, settle(on) * (i ? 0.75 : 1.2));
      pin.position.y = 0.15 + (1 - ease(on)) * 5 + (i || still ? 0 : Math.abs(Math.sin(T * 1.8)) * 0.4);
    });
    rings.forEach(({ o, m }, k) => { const q = still ? 0.4 + k * 0.2 : (T * 0.32 + k / 3) % 1; o.scale.setScalar(1.5 + q * 9); m.opacity = (1 - q) * 0.65 * match; });

    const check = ramp(c, 1.5, 1.95) * (1 - ramp(c, 2.2, 2.5)), draw = ramp(c, 1.45, 2) * 4, stay = 1 - ramp(c, 3.2, 3.5);
    posts.forEach((p, i) => show(p, settle(clamp01(ramp(c, 1.35, 1.7) * 2 - i * 0.25)) * stay));
    lines.forEach((l, i) => { const s = clamp01(draw - i) * stay; l.visible = s > 0.01; l.scale.x = Math.max(0.001, s); });
    beamAlpha.value = check; beam.visible = check > 0.01; beam.position.set(still ? 0 : Math.sin(T * 1.1) * X, 1.3, 0);
    show(deed, settle(check) * 1.05);
    deed.position.set(0.2, 2.75 + (still ? 0 : Math.sin(T * 1.2) * 0.12), 0.2); deed.rotation.set(-0.12, 0.45 + (still ? 0 : Math.sin(T * 0.7) * 0.16), 0.03);
    const press = ramp(c, 1.86, 1.99); show(stamp, press > 0.01 ? 1 + (1 - press) * 2.2 : 0); stampPaint.opacity = press; stamp.rotation.z = -0.22 - (1 - press) * 0.5;

    const { garden: green, pathShown } = build.update(c); path.visible = pathShown;
    garden.forEach(({ m, s }, i) => show(m, settle(clamp01(green * 1.7 - i * 0.16)) * s));
    // The turf is trodden down while the builders are there.
    turf.scale.y = 1 - 0.72 * ramp(c, 2.4, 2.8) * (1 - ramp(c, 5.5, 5.9));

    birds.forEach(({ m, r, a, h: height }) => {
      const s = a - T * 0.13, flap = Math.sin(T * 7 + a * 30) * 0.24, p = m.geometry.attributes.position as THREE.BufferAttribute;
      m.position.set(Math.cos(s) * r + 4, height, Math.sin(s) * r * 0.6 - 18); m.rotation.y = -s;
      p.array.set([0, 0, -0.16, 0, 0, 0.16, 0.62, flap, 0, 0, 0, 0.16, 0, 0, -0.16, -0.62, flap, 0]); p.needsUpdate = true;
    });
  }

  return {
    scene, camera,
    resize(nw: number, nh: number) { w = nw; h = nh; camera.aspect = nw / nh; camera.updateProjectionMatrix(); },
    /** Draws one frame. `still` stops all movement and shows the nearest finished chapter. */
    frame(dt: number, input: LandscapeInput, still: boolean, tags: (HTMLElement | null)[] = [], spots: Tag[] = []) {
      const step = Math.min(dt, 0.05);
      if (!still) { time.value += step; intro = Math.min(1, intro + step / 2.8); }
      const target = still ? Math.round(input.chapter) : input.chapter;
      if (now < 0 || still) { now = target; vel = 0; } else {
        // Critically damped: eases in as well as out, so wheel steps never show as jerks.
        const long = Math.min(dt, 0.25), k = 2 / 0.32, x = k * long, d = 1 / (1 + x + 0.48 * x * x + 0.235 * x ** 3), gap = now - target, s = (vel + k * gap) * long;
        vel = (vel - k * s) * d; now = target + (gap + s) * d;
      }
      const soft = still ? 1 : 1 - Math.exp(-step * 4);
      yaw += (input.yaw - yaw) * soft; px += ((still ? 0 : input.px) - px) * soft; py += ((still ? 0 : input.py) - py) * soft;
      const c = Math.min(LAST, Math.max(0, now));
      light(c); story(c, still); pose(c, still);
      // Shadows are the expensive part: refresh them only while something that casts one is moving.
      const moving = Math.abs(c - drawn) > 0.0005, floating = c > 0.4 && c < 2.6;
      if (still || tick < 3 || moving || (floating && tick % 2 === 0)) renderer.shadowMap.needsUpdate = true;
      tick++;
      drawn = c;
      renderer.render(scene, camera);
      spots.forEach((s, i) => {
        const el = tags[i]; if (!el) return;
        const o = ramp(1 - Math.abs(c - s.show), 0.7, 0.95) * (s.show === 0 && !still ? ramp(intro, 0.7, 1) : 1);
        spot.set(...s.at).project(camera);
        el.style.opacity = o.toFixed(3); el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
        el.style.transform = `translate3d(${((spot.x + 1) / 2) * w}px, ${((1 - spot.y) / 2) * h + (1 - o) * 14}px, 0) translate(-50%, -100%)`;
      });
    },
    dispose() { disposeScene(scene); env.dispose(); },
  };
}
