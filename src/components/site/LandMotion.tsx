'use client';
import { useEffect } from 'react';

/** Movement on the property page: headings and parts marked .seen-in get .in once they are on screen, and the photos drift a little with the scroll. */
export default function LandMotion() {
  useEffect(() => {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -16% 0px' });
    // The office can add a part while the page is open (LiveUpdates), so it also watches for new ones
    const scan = () => document.querySelectorAll('.land :is(.seen-in, .rise):not(.in)').forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.querySelector('.land')!, { childList: true, subtree: true });
    let raf = 0;
    const draw = () => {
      raf = 0;
      const hero = document.querySelector<HTMLElement>('.land-photos'), plot = document.querySelector<HTMLElement>('.land-plot');
      hero?.style.setProperty('--y', Math.min(1, scrollY / innerHeight).toFixed(4));
      if (plot) { const r = plot.getBoundingClientRect(); plot.style.setProperty('--k', Math.min(1, Math.max(0, (innerHeight * 0.92 - r.top) / (innerHeight * 0.4))).toFixed(4)); }
    };
    const on = () => { raf ||= requestAnimationFrame(draw); };
    draw(); addEventListener('scroll', on, { passive: true }); addEventListener('resize', on);
    return () => { io.disconnect(); mo.disconnect(); cancelAnimationFrame(raf); removeEventListener('scroll', on); removeEventListener('resize', on); };
  }, []);
  return null;
}

/** A piece of land on a survey plan. Its boundary is drawn as the visitor scrolls, from peg to peg. */
export function PlotDrawing() {
  const pegs = [[60, 118], [214, 40], [372, 104], [206, 196]];
  return (
    <svg className="land-plot" viewBox="0 0 430 250" aria-hidden="true">
      <path className="plot-soil" d="M60 118L206 196L372 104V128L206 222L60 142z" />
      <path className="plot-grass" d="M60 118L214 40L372 104L206 196z" />
      <path className="plot-grid" d="M98 138L254 56M136 158L294 72M172 178L334 88M111 92L262 165M162 66L317 134" />
      <path className="plot-line" pathLength={1} d="M60 118L214 40L372 104L206 196z" />
      {pegs.map(([x, y], i) => <g key={i} className="plot-peg" style={{ '--at': i / 4 } as React.CSSProperties}><path d={`M${x} ${y}v-26`} /><circle cx={x} cy={y - 28} r="5" /></g>)}
    </svg>
  );
}
