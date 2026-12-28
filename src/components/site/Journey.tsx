'use client';
// "Selling with us": five steps beside one picture. The line between them fills up as you scroll.
import { useEffect, useRef, useState } from 'react';
import { isReduced } from '@/lib/client/motion';
import { TabLink } from './Effects';
import Heading from './Heading';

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
      <div className="wrap journey-grid">
        <figure className="journey-pic"><img src="/film/5/still/plot.webp" alt="An empty plot of land with coconut palms behind the wall" width={1000} height={1038} loading="lazy" /></figure>
        <div>
        <div className="section-head"><Heading>{"Selling your land? Here's how it goes."}</Heading><p>Five steps from your first call to the signed deed, with one team the whole way.</p></div>
        <ol ref={root} className="journey-steps">{STOPS.map(([t, d], i) => (
          <li key={t} className={i < reached ? 'on' : ''}>
            <i>{i + 1}</i><div><b>{t}</b><p>{d}</p></div>
          </li>))}</ol>
        <TabLink className="btn btn-green" tab="sell">Sell my land</TabLink>
        </div>
      </div>
    </section>
  );
}
