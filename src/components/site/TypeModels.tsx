'use client';
import { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/lib/client/motion';
import type { DioramaKind } from '@/three/dioramas';

/** One canvas laid over the type cards, with a turning 3D model drawn inside each. */
export default function TypeModels({ kinds }: { kinds: DioramaKind[] }) {
  const host = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const still = useRef(reduced);
  useEffect(() => { still.current = reduced; }, [reduced]);

  useEffect(() => {
    const el = host.current!, grid = el.parentElement!, cards = [...grid.querySelectorAll<HTMLElement>('.type-card')];
    let stop = () => {}, gone = false, started = false;
    const start = async () => {
      const loaded = await Promise.all([import('three'), import('@/three/dioramas'), import('@/three/kit').then((k) => k.loadAssets())]).catch(() => null);
      if (gone || !loaded) return;
      const [THREE, { createDiorama }, assets] = loaded;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return; }
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
      const models = kinds.map((k) => createDiorama(k, renderer, assets));
      renderer.setScissorTest(true);
      let raf = 0, last = 0, seen = false, dirty = true;
      const fit = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(grid.clientWidth, grid.clientHeight); dirty = true; };
      const ro = new ResizeObserver(fit), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; if (seen && !raf) raf = requestAnimationFrame(tick); });
      function tick(t: number) {
        raf = seen && !gone ? requestAnimationFrame(tick) : 0;
        const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t;
        if (still.current && !dirty) return;
        dirty = false;
        models.forEach((m, i) => {
          const c = cards[i], w = c.offsetWidth, h = c.offsetHeight, top = Math.min(h * 0.26, 96), y = grid.clientHeight - c.offsetTop - h;
          m.aim(w / (h - top)); m.frame(dt, c.matches(':hover'), still.current);
          renderer.setViewport(c.offsetLeft, y, w, h - top); renderer.setScissor(c.offsetLeft, y, w, h - top); renderer.render(m.scene, m.camera);
        });
      }
      stop = () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); models.forEach((m) => m.dispose()); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); };
      el.append(renderer.domElement); fit(); ro.observe(grid); io.observe(grid);
      grid.classList.add('has-3d');
    };
    // Built only when the visitor gets close, so the page never sets up two scenes at once.
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting && !started) { started = true; near.disconnect(); start(); } }, { rootMargin: '60% 0px' });
    near.observe(grid);
    return () => { gone = true; near.disconnect(); stop(); grid.classList.remove('has-3d'); };
  }, [kinds]);
  return <div ref={host} className="type-models" aria-hidden="true" />;
}
