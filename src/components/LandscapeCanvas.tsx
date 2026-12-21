'use client';
// Puts the 3D landscape on the page. If the device has no 3D support, the drawing behind it simply stays.
import { useEffect, useRef, type RefObject } from 'react';
import { useReducedMotion } from '@/lib/client/motion';
import type { LandscapeInput, Tag } from '@/three/landscape';

interface Props { input: RefObject<LandscapeInput>; tags?: RefObject<(HTMLElement | null)[]>; spots?: Tag[]; className?: string }

export default function LandscapeCanvas({ input, tags, spots, className = 'scene3d' }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const still = useRef(reduced);
  useEffect(() => { still.current = reduced; }, [reduced]);

  useEffect(() => {
    const el = host.current!;
    let stop = () => {}, gone = false;
    (async () => {
      const loaded = await Promise.all([import('three'), import('@/three/landscape'), import('@/three/kit').then((k) => k.loadAssets())]).catch(() => null);
      if (gone || !loaded) return;
      const [THREE, { createLandscape }, assets] = loaded;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { return; }
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
      const land = createLandscape(renderer, assets);

      // Sharpness steps down on slower devices until the motion is fluid.
      const levels = [Math.min(devicePixelRatio, 1.6), Math.min(devicePixelRatio, 1.15), 0.85];
      let level = innerWidth < 760 ? 1 : 0, dirty = true, seen = true, raf = 0, last = 0, frames = 0, slow = 0, lastKey = '';
      const fit = () => { const { clientWidth: w, clientHeight: h } = el; if (!w || !h) return; renderer.setPixelRatio(levels[level]); renderer.setSize(w, h); land.resize(w, h); dirty = true; };
      const ro = new ResizeObserver(fit), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; if (seen && !raf) raf = requestAnimationFrame(tick); });
      function tick(t: number) {
        raf = seen && !gone ? requestAnimationFrame(tick) : 0;
        const dt = last ? (t - last) / 1000 : 0.016; last = t;
        const key = `${Math.round(input.current.chapter)}|${input.current.yaw}`;
        if (still.current && !dirty && key === lastKey) return; // nothing moves, so nothing to draw
        lastKey = key; dirty = false;
        land.frame(dt, input.current, still.current, tags?.current, spots);
        if (still.current || dt > 0.25) return;
        frames++; slow += dt;
        if (frames === 60) { if (slow / 60 > 1 / 42 && level < levels.length - 1) { level++; fit(); } frames = 0; slow = 0; }
      }
      stop = () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); land.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); };
      fit();
      await renderer.compileAsync(land.scene, land.camera).catch(() => {});
      if (gone) { stop(); return; }
      el.append(renderer.domElement); ro.observe(el); io.observe(el);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('ready')));
    })();
    return () => { gone = true; stop(); };
  }, [input, tags, spots]);

  return <div ref={host} className={className} aria-hidden="true" />;
}
