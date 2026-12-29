'use client';
// First screen: a drone view over land for sale. Scrolling marks the plots, builds a home on one and brings the evening.
// The pictures are 3D renders of our own scene (see README), moved in depth by airView.ts.
import { useEffect, useRef, useState } from 'react';
import { isReduced } from '@/lib/client/motion';
import type { AirView } from './airView';
import plots from './airPlots.json';
import { TabLink } from './Effects';
import { Words } from './Heading';
import HeroSearch from './HeroSearch';

const STEPS = 4;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
type Kind = 'd' | 'm';

export default function AirHero() {
  const root = useRef<HTMLElement>(null), holder = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), tag = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const el = root.current!, box = holder.current!;
    const kind: Kind = innerWidth / innerHeight < 0.9 ? 'm' : 'd';
    const shapes = Object.values(plots[kind]) as number[][][], main = (plots[kind] as Record<string, number[][]>)['0,0'];
    let view: AirView | null = null, raf = 0, gone = false, seen = true, px = 0, py = 0, x = 0, y = 0, k = 0, last = -1;

    const frame = (now: number) => {
      raf = 0;
      const still = isReduced(), r = el.getBoundingClientRect(), to = clamp(-r.top / (r.height - innerHeight));
      k = still ? to : k + (to - k) * 0.14; if (Math.abs(to - k) < 0.0004) k = to;
      const s = Math.min(STEPS - 1, Math.floor(k * STEPS + 0.12)); if (s !== last) setStep(last = s);
      x += (px - x) * 0.05; y += (py - y) * 0.05;
      const t = now / 1000, sway = still ? 0 : 1;
      view?.draw({ home: smooth(k, 0.47, 0.66), dusk: smooth(k, 0.73, 0.93), push: k * 0.09 + sway * 0.006 * Math.sin(t * 0.21), x: sway * (x * 0.028 + 0.010 * Math.sin(t * 0.16)), y: sway * (y * 0.012 + 0.004 * Math.sin(t * 0.23)) });
      if (view) {
        const mark = smooth(k, 0.14, 0.26) * (1 - smooth(k, 0.44, 0.52));
        el.style.setProperty('--mark', mark.toFixed(3));
        svg.current!.querySelectorAll('polygon').forEach((p, i) => p.setAttribute('points', shapes[i].map((c) => view!.place(c).map((v) => v.toFixed(1)).join()).join(' ')));
        const [a, , c] = main.map((q) => view!.place(q)); tag.current!.style.transform = `translate(${((a[0] + c[0]) / 2).toFixed(1)}px, ${((a[1] + c[1]) / 2).toFixed(1)}px)`;
      }
      if (seen && !document.hidden && (!still || k !== to)) raf = requestAnimationFrame(frame);
    };
    const wake = () => { raf ||= requestAnimationFrame(frame); };
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; } };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); io.observe(el);
    import('./airView').then(({ airView }) => airView(box, kind)).then((v) => { if (gone) return v?.dispose(); view = v; if (v) el.dataset.ready = ''; wake(); }).catch(() => { /* the still picture stays */ });
    addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake); addEventListener('hz-motion', wake); document.addEventListener('visibilitychange', wake); el.addEventListener('pointermove', move);
    wake();
    return () => { gone = true; cancelAnimationFrame(raf); io.disconnect(); view?.dispose(); removeEventListener('scroll', wake); removeEventListener('resize', wake); removeEventListener('hz-motion', wake); document.removeEventListener('visibilitychange', wake); el.removeEventListener('pointermove', move); };
  }, []);

  const on = (i: number) => ({ className: `air-copy${step === i ? ' on' : ''}`, inert: step !== i });
  return (
    <section ref={root} className="air" id="top" data-step={step}>
      <div className="air-stage">
        <div className="air-view" ref={holder} aria-hidden="true">
          <picture><source media="(max-aspect-ratio: 9/10)" srcSet="/land/m-plot.webp" /><img src="/land/d-plot.webp" alt="" fetchPriority="high" /></picture>
        </div>
        <svg className="air-plots" ref={svg} aria-hidden="true">{Object.keys(plots.d).map((id) => <polygon key={id} className={id === '0,0' ? 'main' : ''} pathLength="100" />)}</svg>
        <div className="air-tag" ref={tag} aria-hidden="true"><b>15 perches</b><span>17 m wide, 23 m deep</span></div>
        <div className="air-shade" />
        <div className="wrap air-in">
          <div {...on(0)}>
            <h1 className="rise first"><Words>Buy and sell land in Kurunegala.</Words></h1>
            <p>Plots, houses and commercial land, with the deed checked before you visit.</p>
            <div className="air-actions"><a className="btn btn-gold" href="#listings">Buy land</a><TabLink className="btn btn-clear" tab="sell">Sell my land</TabLink></div>
          </div>
          <div {...on(1)}><h2>Find the plot that fits.</h2><p>Tell us your budget, the size in perches and the area. We match you with land from our whole list.</p></div>
          <div {...on(2)}><h2>Build your home on it.</h2><p>Our legal team goes through the papers first, so the land you build on is really yours.</p><div className="air-actions"><a className="btn btn-gold" href="#listings">See land for sale</a></div></div>
          <div {...on(3)}><h2>Own land already?</h2><p>We visit, find the buyer and stay until the deed is signed.</p><div className="air-actions"><TabLink className="btn btn-gold" tab="sell">Sell my land</TabLink></div></div>
        </div>
        <div className="wrap air-search" inert={step !== 0}><HeroSearch /></div>
      </div>
    </section>
  );
}
