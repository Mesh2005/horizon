'use client';
// "Selling with us": five pictures that open one after another as you scroll, joined by a line that fills up.
import { useEffect, useRef, useState } from 'react';
import { isReduced } from '@/lib/client/motion';
import { TabLink } from './Effects';

const STOPS = [
  ['You call or message', 'Tell us where the land is, its size and your price.'],
  ['We visit', 'Our team walks the land and takes photos.'],
  ['We check the deed', 'Our legal team goes through the papers.'],
  ['We find buyers', 'Targeted ads, plus buyers already matched in our system.'],
  ['The deed is transferred', 'We stay until everything is signed.'],
];

export default function Journey() {
  const root = useRef<HTMLOListElement>(null);
  const [reached, setReached] = useState(0);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = 0;
      const el = root.current; if (!el) return;
      const r = el.getBoundingClientRect(), k = isReduced() ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.86 - r.top) / (r.height * 0.7 + innerHeight * 0.18)));
      el.style.setProperty('--k', k.toFixed(4)); setReached(isReduced() ? 5 : Math.min(5, Math.floor(k * 5 + 0.75)));
    };
    const on = () => { raf ||= requestAnimationFrame(draw); };
    draw(); addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); addEventListener('hz-motion', on);
    return () => { cancelAnimationFrame(raf); removeEventListener('scroll', on); removeEventListener('resize', on); removeEventListener('hz-motion', on); };
  }, []);

  return (
    <section className="journey" id="sell">
      <div className="wrap">
        <div className="section-head reveal"><h2>Selling your land? Here&apos;s how it goes.</h2><p>Five steps from your first call to the signed deed, with one team the whole way.</p></div>
        <ol ref={root} className="journey-steps">{STOPS.map(([t, d], i) => (
          <li key={t} className={i < reached ? 'on' : ''}>
            <span className="journey-pic"><img src={`/film/3/still/step${i + 1}.webp`} alt="" width={720} height={900} loading="lazy" /></span>
            <i>{i + 1}</i><b>{t}</b><p>{d}</p>
          </li>))}</ol>
        <TabLink className="btn btn-green" tab="sell">Sell my land</TabLink>
      </div>
    </section>
  );
}
