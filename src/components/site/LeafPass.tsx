'use client';
// The change from one section to the next: a photo grows out of the middle in the shape of a leaf until it fills the screen,
// then a leaf-shaped opening shows the next section. It follows the scroll position, forwards and backwards.
import { useEffect, useRef } from 'react';
import { isReduced } from '@/lib/client/motion';
import { glideTo, isGliding } from './SmoothScroll';

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** A leaf around the middle of a box. At size 2 it covers the whole box. */
function leaf(w: number, h: number, size: number) {
  if (size <= 0) return '';
  const at = (x: number, y: number) => `${(w + x * w * size).toFixed(1)} ${(h + y * h * size).toFixed(1)}`;
  return `M${at(-1, -1)}C${at(0.5, -1)} ${at(1, -0.5)} ${at(1, 1)}C${at(-0.5, 1)} ${at(-1, 0.5)} ${at(-1, -1)}Z`;
}

export default function LeafPass({ photo, focus = '50% 50%' }: { photo: string; focus?: string }) {
  const root = useRef<HTMLDivElement>(null), pane = useRef<HTMLDivElement>(null), rim = useRef<SVGPathElement>(null), img = useRef<HTMLImageElement>(null), cut = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!, box = pane.current!, pic = img.current!, edge = rim.current!, frame = cut.current!;
    let raf = 0, idle = 0, touching = false, lastY = scrollY, down = true;
    const progress = () => { const r = el.getBoundingClientRect(); return -r.top / (r.height - box.offsetHeight); };

    const draw = () => {
      raf = 0;
      const p = progress(), live = p > 0 && p < 1;
      box.classList.toggle('live', live);
      if (!live) return;
      const w = box.clientWidth / 2, h = box.clientHeight / 2;
      const grow = 2 * clamp((p - 0.06) / 0.42) ** 1.5, open = 2 * clamp((p - 0.55) / 0.41) ** 1.7;
      const shape = leaf(w, h, grow) + leaf(w, h, open);
      frame.style.clipPath = shape ? `path(evenodd, "${shape}")` : 'inset(50%)';
      pic.style.transform = `scale(${(1.16 - 0.16 * Math.min(1, p / 0.55)).toFixed(4)})`;
      edge.setAttribute('d', leaf(w, h, grow && grow + 0.03) + leaf(w, h, open - 0.03));
    };
    /** Nobody should be left looking at half a leaf: when scrolling rests midway, it finishes in the direction of travel. */
    const settle = () => {
      const p = progress();
      if (touching || isReduced() || isGliding() || p <= 0.07 || p >= 0.965) return;
      const left = down ? 1 - p : p, top = el.getBoundingClientRect().top + scrollY;
      glideTo(top + (down ? el.offsetHeight - box.offsetHeight : 0), 0.5 + 0.9 * left, true);
    };
    const on = () => {
      if (scrollY !== lastY) { down = scrollY > lastY; lastY = scrollY; }
      raf ||= requestAnimationFrame(draw);
      clearTimeout(idle); idle = window.setTimeout(settle, 220);
    };
    const press = () => { touching = true; }, release = (e: TouchEvent) => { touching = e.touches.length > 0; if (!touching) on(); };
    draw();
    // The photo is fetched while the visitor is still a few screens away
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { pic.loading = 'eager'; near.disconnect(); } }, { rootMargin: '300% 0px' });
    near.observe(el);
    addEventListener('scroll', on, { passive: true }); addEventListener('resize', on);
    addEventListener('touchstart', press, { passive: true }); addEventListener('touchend', release); addEventListener('touchcancel', release);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(idle); near.disconnect();
      removeEventListener('scroll', on); removeEventListener('resize', on);
      removeEventListener('touchstart', press); removeEventListener('touchend', release); removeEventListener('touchcancel', release);
    };
  }, []);

  return (
    <div ref={root} className="pass" aria-hidden="true">
      <div ref={pane} className="pass-in">
        <svg><path ref={rim} fillRule="evenodd" /></svg>
        <div ref={cut}><img ref={img} src={photo} alt="" loading="lazy" decoding="async" style={{ objectPosition: focus }} /></div>
      </div>
    </div>
  );
}
