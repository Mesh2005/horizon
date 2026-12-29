// The 3D plot of the "plot" first screen. Everything is in metres, so the house, car and land are true to each other.
import {
  AmbientLight, BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, DirectionalLight, Float32BufferAttribute, Group, HemisphereLight,
  IcosahedronGeometry, Mesh, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, WebGLRenderer, type Object3D,
} from 'three';

const PERCH = 25.293; // square metres
const mat = (color: string, extra = {}) => new MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);
/** Drops in with a small bounce at the end. */
const land = (t: number) => { t = Math.min(1, Math.max(0, t)); return 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2); };

/** A hipped roof: four sloping sides, `w` by `d`, `h` high. */
function roof(w: number, d: number, h: number, m: MeshStandardMaterial) {
  const x = w / 2, z = d / 2, r = Math.max(0, z - x), g = new BufferGeometry();
  const A = [-x, 0, z], B = [x, 0, z], C = [x, 0, -z], D = [-x, 0, -z], E = [0, h, r], F = [0, h, -r];
  g.setAttribute('position', new Float32BufferAttribute([A, B, E, B, C, F, B, F, E, C, D, F, D, A, E, D, E, F].flat(), 3));
  g.computeVertexNormals();
  return new Mesh(g, m);
}

export function plotModel(host: HTMLElement, startPerches: number, isReduced: () => boolean) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
  host.append(renderer.domElement);
  const scene = new Scene(), camera = new PerspectiveCamera(26, 1, 1, 400), world = new Group();
  scene.add(world, new AmbientLight('#ffffff', 0.35), new HemisphereLight('#eaffda', '#23513a', 1.3));
  const sun = new DirectionalLight('#fff1cf', 3.1);
  sun.position.set(-26, 38, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 110 });
  scene.add(sun);

  const M = {
    grass: mat('#74b843'), soil: mat('#5b4330'), wall: mat('#f4f1e6'), wall2: mat('#dfe6d6'), roof: mat('#b4553a', { side: 2 }), glass: mat('#2b4a55', { roughness: 0.25 }),
    wood: mat('#7a4c2c'), path: mat('#cfc9b8'), fence: mat('#e9eede'), leaf: mat('#2f7d3f'), leaf2: mat('#4a9a44'), trunk: mat('#6a4b33'), car: mat('#d8372c', { roughness: 0.4 }), tyre: mat('#1b1f1d'), skin: mat('#8a5a3c'), shirt: mat('#f2f7ec'),
  };
  const add = (to: Object3D, m: Mesh, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const box = (to: Object3D, w: number, h: number, d: number, m: MeshStandardMaterial, x = 0, y = 0, z = 0) => add(to, new Mesh(new BoxGeometry(w, h, d), m), x, y + h / 2, z);

  const under = new Mesh(new PlaneGeometry(200, 200), new ShadowMaterial({ opacity: 0.28 }));
  under.rotation.x = -Math.PI / 2; under.position.y = -1.7; under.receiveShadow = true; world.add(under);
  const soil = box(world, 1, 1.4, 1, M.soil, 0, -1.65), grass = box(world, 1, 0.3, 1, M.grass, 0, -0.3);

  // Boundary wall: back, two sides, and the front in two pieces with the gate between them
  const walls = [0, 1, 2, 3, 4].map(() => box(world, 1, 1.3, 1, M.fence));
  const drive = box(world, 3, 0.06, 1, M.path);

  // The house in the order it is built: floor, walls, upper floor, roofs
  const house = new Group(); world.add(house);
  const part = () => { const g = new Group(); house.add(g); return g; };
  const base = part(), ground = part(), upper = part(), top = part(), porch = part();
  box(base, 9, 0.3, 8.4, M.path);
  box(ground, 8.4, 3, 7.8, M.wall, 0, 0.3);
  box(ground, 1.1, 2.2, 0.12, M.wood, -0.9, 0.3, 3.92);
  for (const x of [1.6, -3]) box(ground, 1.6, 1.3, 0.12, M.glass, x, 1.2, 3.92);
  for (const z of [-2, 1.6]) { box(ground, 0.12, 1.3, 1.7, M.glass, 4.22, 1.2, z); box(ground, 0.12, 1.3, 1.7, M.glass, -4.22, 1.2, z); }
  box(upper, 8.8, 0.25, 8.2, M.path, 0, 3.3);
  box(upper, 6, 2.7, 7.4, M.wall2, -1.1, 3.55);
  box(upper, 3.4, 1.7, 0.12, M.glass, -1.1, 4.1, 3.72);
  for (const z of [-1.8, 1.6]) box(upper, 0.12, 1.3, 1.6, M.glass, 1.92, 4.2, z);
  for (let z = -3.8; z <= 3.8; z += 0.95) box(upper, 0.08, 0.9, 0.08, M.fence, 4.2, 3.55, z);
  box(upper, 0.1, 0.1, 7.8, M.wood, 4.2, 4.4, 0);
  top.add(roof(7.4, 8.8, 2, M.roof)); top.children[0].position.set(-1.1, 6.25, 0); top.children[0].castShadow = true;
  for (const x of [-2.6, 0.8]) box(porch, 0.18, 2.5, 0.18, M.wood, x, 0.3, 5.6);
  box(porch, 4, 0.18, 2.3, M.roof, -0.9, 2.8, 4.9);

  const car = new Group(); world.add(car);
  box(car, 1.75, 0.6, 4.1, M.car, 0, 0.35); box(car, 1.5, 0.55, 2.1, M.glass, 0, 0.95, -0.15); box(car, 1.45, 0.08, 1.8, M.car, 0, 1.5, -0.15);
  for (const x of [-0.8, 0.8]) for (const z of [-1.25, 1.25]) { const t = add(car, new Mesh(new CylinderGeometry(0.34, 0.34, 0.22, 14), M.tyre), x, 0.34, z); t.rotation.z = Math.PI / 2; }

  const person = new Group(); world.add(person);
  box(person, 0.36, 0.8, 0.24, M.glass); box(person, 0.46, 0.62, 0.28, M.shirt, 0, 0.8); add(person, new Mesh(new IcosahedronGeometry(0.16, 1), M.skin), 0, 1.6);

  // Garden: each tree has a place given as a share of the plot, and comes up once there is room for it
  const trees = ([[-0.4, -0.42, 11, 1], [0.38, -0.4, 14, 0], [0, -0.42, 18, 1], [-0.4, 0.08, 22, 0], [0.4, 0.06, 26, 1], [-0.38, 0.38, 13, 1], [0.2, -0.3, 30, 0], [-0.22, -0.28, 34, 1], [-0.4, -0.18, 37, 0], [0.4, -0.18, 32, 1]] as const).map(([x, z, from, round], i) => {
    const g = new Group(), k = 0.85 + ((i * 7) % 5) * 0.08; world.add(g);
    add(g, new Mesh(new CylinderGeometry(0.13, 0.2, 1.5, 7), M.trunk), 0, 0.75);
    if (round) { add(g, new Mesh(new IcosahedronGeometry(1.25, 1), i % 2 ? M.leaf : M.leaf2), 0, 2.4); add(g, new Mesh(new IcosahedronGeometry(0.85, 1), M.leaf2), 0.7, 2, 0.3); }
    else for (let c = 0; c < 3; c++) add(g, new Mesh(new ConeGeometry(1.25 - c * 0.28, 1.5, 9), M.leaf), 0, 1.7 + c * 0.85);
    return { g, x, z, from, k, now: 0 };
  });

  let target = startPerches, size = isReduced() ? startPerches : 6, turn = -0.62, vel = 0, drag: number | null = null, raf = 0, seen = true, t0 = performance.now(), last = t0;

  const place = () => {
    const w = Math.sqrt(size * PERCH / 1.25), d = w * 1.25, W = w / 2 - 0.12, D = d / 2 - 0.12, gate = 3.6, gx = W - 0.5 - gate / 2;
    grass.scale.set(w, 1, d); soil.scale.set(w, 1, d);
    const [back, left, right, a, b] = walls;
    back.scale.set(w, 1, 0.2); back.position.z = -D; left.scale.set(0.2, 1, d); left.position.x = -W; right.scale.set(0.2, 1, d); right.position.x = W;
    const la = gx - gate / 2 + W, lb = W - gx - gate / 2;
    a.scale.set(la, 1, 0.2); a.position.set(-W + la / 2, a.position.y, D); b.scale.set(lb, 1, 0.2); b.position.set(W - lb / 2, b.position.y, D);
    const room = Math.max(0, w - 12.5), hx = -room * 0.16, hz = -Math.max(0, d - 13) * 0.14 - (d < 15 ? 0.9 : 0);
    house.position.set(hx, 0, hz); const small = Math.min(1, (w - 1.4) / 9.4); house.scale.set(small, 1, small);
    const dl = Math.min(d * 0.45, 9); drive.scale.z = dl; drive.position.set(gx, 0.03, D - dl / 2);
    car.position.set(gx, 0.05, D - Math.min(dl / 2, 3.2)); car.visible = size > 9.5;
    person.position.set(hx - 0.9, 0, Math.min(D - 0.9, hz + 7.2));
    for (const t of trees) t.g.position.set(t.x * w, 0, t.z * d);
  };

  const build = (s: number) => {
    base.scale.setScalar(Math.max(0.001, ease((s - 0.5) / 0.6)));
    ground.scale.y = Math.max(0.001, ease((s - 0.9) / 0.9));
    upper.position.y = (1 - ease((s - 1.6) / 0.9)) * 16; upper.visible = s > 1.6;
    top.position.y = (1 - land((s - 2.2) / 0.9)) * 18; top.visible = s > 2.2;
    porch.position.y = (1 - ease((s - 2.7) / 0.8)) * 10; porch.visible = s > 2.7;
    car.scale.setScalar(Math.max(0.001, ease((s - 3) / 0.6))); person.scale.setScalar(Math.max(0.001, ease((s - 3.2) / 0.5)));
  };

  const frame = (now: number) => {
    raf = 0;
    const still = isReduced(), dt = Math.min(0.05, (now - last) / 1000), s = still ? 99 : (now - t0) / 1000; last = now;
    size += (target - size) * (still ? 1 : 1 - Math.exp(-dt * 5));
    if (Math.abs(target - size) < 0.01) size = target;
    if (drag === null) { turn += vel; vel *= 0.93; if (!still) turn += dt * 0.07; }
    let growing = false;
    for (const t of trees) { const to = size >= t.from && s > 2.4 ? 1 : 0; t.now += (to - t.now) * (still ? 1 : 1 - Math.exp(-dt * 7)); growing ||= Math.abs(to - t.now) > 0.01; t.g.visible = t.now > 0.02; t.g.scale.setScalar(Math.max(0.001, t.now * t.k)); }
    place(); build(s); world.rotation.y = turn;
    renderer.render(scene, camera);
    if (seen && !document.hidden && (!still || growing || drag !== null || Math.abs(vel) > 0.0004 || size !== target)) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  const fit = () => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(w, h);
    // Wide screens keep the plot on the right, beside the words; upright ones put it in the lower part
    const wide = innerWidth > innerHeight; camera.aspect = w / h;
    const far = wide ? Math.max(88, 116 / Math.min(1.6, camera.aspect)) : 110 / Math.min(1.1, camera.aspect);
    camera.position.set(0, far * 0.55, far * 0.83); camera.lookAt(0, 1, 0);
    camera.setViewOffset(w, h, wide ? -w * 0.21 : 0, wide ? -h * 0.02 : 0, w, h);
    camera.updateProjectionMatrix(); wake();
  };

  let px = 0;
  const down = (e: PointerEvent) => { drag = turn; px = e.clientX; vel = 0; renderer.domElement.setPointerCapture(e.pointerId); wake(); };
  const move = (e: PointerEvent) => { if (drag === null) return; const dx = (e.clientX - px) * 0.007; px = e.clientX; turn += dx; vel = isReduced() ? 0 : dx; wake(); };
  const up = () => { drag = null; wake(); };
  const c = renderer.domElement;
  c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  const ro = new ResizeObserver(fit); ro.observe(host);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); io.observe(host);
  document.addEventListener('visibilitychange', wake); addEventListener('hz-motion', wake);
  fit();

  return {
    setSize(p: number) { target = p; wake(); },
    dispose() {
      cancelAnimationFrame(raf); raf = -1; ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', wake); removeEventListener('hz-motion', wake);
      scene.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); Object.values(M).forEach((m) => m.dispose()); renderer.dispose(); c.remove();
    },
  };
}
