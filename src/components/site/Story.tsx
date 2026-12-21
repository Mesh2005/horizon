'use client';
// The opening: one piece of land that stays in view while the chapters scroll past, from an empty plot to a finished home.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TabLink } from './Effects';
import Film from './Film';
import { ArrowRight } from './icons';
import { glideTo } from './SmoothScroll';

const NAV = ['Land', 'Plan', 'Structure', 'Half-built', 'Home'];

export default function Story({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null), chapter = useRef(0);
  const [current, setCurrent] = useState(0);
  const tops = () => [...root.current!.querySelectorAll<HTMLElement>('.chapter')].map((c) => c.getBoundingClientRect().top + scrollY);

  useEffect(() => {
    let t: number[] = [];
    const measure = () => { if (root.current) { t = tops(); on(); } };
    const on = () => {
      let c = 0;
      for (let i = 0; i < t.length - 1; i++) c += Math.min(1, Math.max(0, (scrollY - t[i]) / (t[i + 1] - t[i])));
      chapter.current = c; setCurrent(Math.round(c));
    };
    measure(); addEventListener('scroll', on, { passive: true });
    const ro = new ResizeObserver(measure); ro.observe(document.body);
    return () => { removeEventListener('scroll', on); ro.disconnect(); };
  }, []);

  return (
    <section ref={root} className="story" id="top">
      <div className="story-stage">
        <Film chapter={chapter} />
        <div className="story-shade" />
        <nav className="story-nav" aria-label="Story"><ol className="wrap">{NAV.map((n, i) => (
          <li key={n}><button type="button" aria-current={i === current ? 'step' : undefined} onClick={() => glideTo(tops()[i])}>{n}<i /></button></li>))}</ol></nav>
      </div>
      <div className="story-text">
        <div className="chapter first"><div className="wrap">{children}</div></div>
        <div className="chapter"><div className="wrap"><div className="chapter-copy">
          <h2>We check the land. You draw the plan.</h2>
          <p>Our team walks the plot and takes real photos, and our Head of Legal, with 35+ years in this work, goes through the deed before you commit.</p>
          <TabLink className="btn btn-ghost" tab="buy">Tell us what you need</TabLink>
        </div></div></div>
        <div className="chapter"><div className="wrap"><div className="chapter-copy">
          <h2>The structure goes up.</h2>
          <p>Foundation, columns, beams, floor slab. A plot with good road access lets every delivery reach the site.</p>
        </div></div></div>
        <div className="chapter"><div className="wrap"><div className="chapter-copy">
          <h2>Brick by brick, it takes shape.</h2>
          <p>Walls rise, roof timbers go on and the first tiles are laid.</p>
        </div></div></div>
        <div className="chapter"><div className="wrap"><div className="chapter-copy">
          <h2>And one evening, you&apos;re home.</h2>
          <p>It all starts with the right piece of land. Prefer to move straight in? We also have houses and apartments.</p>
          <a className="btn btn-sun" href="#listings">Browse properties <ArrowRight /></a>
        </div></div></div>
      </div>
    </section>
  );
}
