// Three small turning models for the "What are you looking for?" cards.
import * as THREE from 'three';
import { assemble, disposeScene, foliage, houseParts, materials, palmParts, pinMesh, rng, shopParts, skyLight, tbox, type Assets, type PlantName } from './kit';

export type DioramaKind = 'land' | 'house' | 'shop';

export function createDiorama(kind: DioramaKind, renderer: THREE.WebGLRenderer, { tex, plant }: Assets) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 1, 60), time = { value: 0 }, turn = new THREE.Group(), env = skyLight(renderer, tex);
  const sun = new THREE.DirectionalLight('#fff0d6', 3.6);
  sun.position.set(5, 9, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 25 });
  scene.add(turn, sun); scene.environment = env.texture; scene.environmentIntensity = 0.95;
  const mats = materials(tex);
  const solid = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, z = 0, s = 1) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.position.set(x, 0, z); o.scale.setScalar(s); turn.add(o); return o; };
  const leaf = foliage({ map: tex.leaf, alphaTest: 0.35, color: '#b4d67e' }, time, 0.006, 0.6, 1.5), bark = foliage({ map: tex.bark, color: '#c9b9a4', side: THREE.FrontSide }, time, 0, 0);
  const shrub = foliage({ map: tex.shrub, color: '#b5dc7c' }, time, 0.02, 0.35, 1.5), frond = foliage({ vertexColors: true, color: '#86a64c' }, time, 0.0035, 0.5), blade = foliage({ map: tex.blade, alphaTest: 0.3, color: '#c2e070' }, time, 1.6, 0.6, 2.3);
  const plantAt = (g: THREE.BufferGeometry, m: THREE.Material, x: number, z: number, s: number) => { solid(g, m, x, z, s).receiveShadow = false; };
  const tree = (x: number, z: number, s: number) => (['trunk', 'twigs', 'leaves'] as PlantName[]).forEach((n) => plantAt(plant(n), n === 'leaves' ? leaf : bark, x, z, s));
  const palm = (x: number, z: number, s: number) => { const p = palmParts(true, 1); plantAt(p.trunk, bark, x, z, s); plantAt(p.crown, frond, x, z, s); };
  const bush = (x: number, z: number, s: number, n: PlantName = 'shrubA') => plantAt(plant(n), shrub, x, z, s);

  // A round piece of real ground: turf on top, soil below.
  const top = new THREE.CircleGeometry(3.7, 64).rotateX(-Math.PI / 2), uv = top.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.6, uv.getY(i) * 2.6);
  solid(top, new THREE.MeshStandardMaterial({ map: tex.grass, normalMap: tex['grass-n'], color: '#b6d86c', roughness: 0.95 }));
  const earth = new THREE.CylinderGeometry(3.7, 3.15, 0.85, 64, 1, true).translate(0, -0.43, 0), eu = earth.attributes.uv; for (let i = 0; i < eu.count; i++) eu.setXY(i, eu.getX(i) * 8, eu.getY(i) * 0.4);
  solid(earth, new THREE.MeshStandardMaterial({ map: tex.rock, normalMap: tex['rock-n'], color: '#b08a6c', roughness: 1 }));
  const spots: [number, number][] = []; for (let x = -3; x <= 3; x += 0.95) for (let z = -3; z <= 3; z += 0.95) if (Math.hypot(x, z) < 3.15 && (kind === 'land' || Math.abs(x) > 1.6 || z > 2 || z < -1.6)) spots.push([x, z]);
  const lawn = new THREE.InstancedMesh(plant('turf'), blade, spots.length), o = new THREE.Object3D(), r = rng(4); lawn.receiveShadow = true;
  spots.forEach(([x, z], i) => { o.position.set(x, 0, z); o.rotation.y = r() * 6; o.scale.set(1.1, 0.7, 1.1); o.updateMatrix(); lawn.setMatrixAt(i, o.matrix); }); turn.add(lawn);

  let pin: THREE.Group | null = null;
  if (kind === 'land') {
    const line = new THREE.MeshBasicMaterial({ color: '#ffc04d', toneMapped: false }), red = new THREE.MeshStandardMaterial({ color: '#c4311f', roughness: 0.6 });
    for (const s of [-1, 1]) { solid(tbox(4.2, 0.05, 0.05, [0, 0.42, s * 1.7]), line); solid(tbox(0.05, 0.05, 3.4, [s * 2.1, 0.42, 0]), line); }
    for (const x of [-2.1, 2.1]) for (const z of [-1.7, 1.7]) { solid(tbox(0.14, 0.56, 0.14, [x, 0.28, z]), mats.stone); solid(tbox(0.145, 0.15, 0.145, [x, 0.63, z]), red); }
    pin = pinMesh('#0f7a5c'); pin.scale.setScalar(1.1); turn.add(pin);
    palm(-2.6, -1.6, 0.68); tree(2.55, -1.7, 0.95); bush(2.75, 1.5, 0.45); bush(-2.8, 1.4, 0.4, 'shrubB');
  } else if (kind === 'house') {
    const h = assemble(houseParts(), mats); h.position.z = -0.3; turn.add(h);
    palm(2.85, 1, 0.75); tree(-2.75, -1.7, 1); bush(1.4, 2.7, 0.4); bush(-1.7, 2.7, 0.42, 'shrubB');
  } else {
    turn.add(assemble(shopParts(), mats)); solid(tbox(2.6, 0.03, 1.1, [0, 0.03, 2.4]), mats.stone);
    tree(-2.65, 0.8, 0.95); tree(2.7, -1, 0.9); bush(2.1, 2.1, 0.4); bush(-1.9, 2.5, 0.38, 'shrubB');
  }

  let spin = 0, boost = 0;
  return {
    scene, camera,
    frame(dt: number, hover: boolean, still: boolean) {
      if (still) { turn.rotation.y = -0.5; return; }
      time.value += dt; boost += ((hover ? 1 : 0) - boost) * Math.min(1, dt * 4); spin += dt * (0.22 + boost * 1.1);
      turn.rotation.y = -0.5 + (kind === 'land' ? spin : Math.sin(spin) * 0.75); // buildings swing, so their front stays in view
      if (pin) pin.position.y = 0.1 + Math.abs(Math.sin(time.value * 1.6)) * 0.35;
    },
    aim(aspect: number) {
      const d = Math.max(17.5, 19 / aspect);
      camera.aspect = aspect; camera.position.set(0, d * 0.36, d * 0.93); camera.lookAt(0, 1.35, 0); camera.updateProjectionMatrix();
    },
    dispose() { disposeScene(scene); env.dispose(); },
  };
}
