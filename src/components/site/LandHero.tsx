'use client';
// The first screen: a drawn view over the land at sunrise, what Horizon does, and the search.
import { useEffect, useRef } from 'react';
import { isReduced } from '@/lib/client/motion';
import { TabLink } from './Effects';
import { Words } from './Heading';
import HeroSearch from './HeroSearch';
import LandScene from './LandScene';

export default function LandHero() {
  const root = useRef<HTMLElement>(null);

  // The layers lean a little towards the cursor, the near ones most
  useEffect(() => {
    if (!matchMedia('(hover: hover)').matches) return;
    let raf = 0, x = 0, to = 0;
    const el = root.current!;
    const step = () => { x += (to - x) * 0.07; el.style.setProperty('--lean', x.toFixed(4)); raf = Math.abs(to - x) > 0.002 ? requestAnimationFrame(step) : 0; };
    const move = (e: PointerEvent) => { if (isReduced()) return; to = e.clientX / innerWidth - 0.5; raf ||= requestAnimationFrame(step); };
    el.addEventListener('pointermove', move);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('pointermove', move); };
  }, []);

  return (
    <section ref={root} className="land-hero" id="top">
      <LandScene />
      <div className="wrap land-hero-in">
        <div>
          <h1 className="rise first"><Words>Buy and sell land in Kurunegala.</Words></h1>
          <p>Find a plot with a checked deed, or let us find a buyer for the land you own.</p>
          <div className="stage-actions">
            <a className="btn btn-gold" href="#listings">Buy land</a>
            <TabLink className="btn btn-clear" tab="sell">Sell my land</TabLink>
          </div>
        </div>
        <div className="land-hero-search"><HeroSearch /></div>
      </div>
    </section>
  );
}
