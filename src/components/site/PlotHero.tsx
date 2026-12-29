'use client';
// First screen, "plot": a 3D plot with a house on it. Slide to see how big a number of perches really is.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { isReduced } from '@/lib/client/motion';
import { Words } from './Heading';
import { useSiteStrict } from './SiteProvider';

const MIN = 6, MAX = 40;

export default function PlotHero() {
  const { showListings, startSelling } = useSiteStrict();
  const box = useRef<HTMLDivElement>(null);
  const model = useRef<{ setSize: (p: number) => void; dispose: () => void } | null>(null);
  const [perches, setPerches] = useState(20);
  const latest = useRef(perches); latest.current = perches;

  useEffect(() => {
    let gone = false;
    import('./plotModel').then(({ plotModel }) => {
      if (gone || !box.current) return;
      model.current = plotModel(box.current, latest.current, isReduced);
    }).catch(() => { /* no 3D on this device: the words and the slider still work */ });
    return () => { gone = true; model.current?.dispose(); model.current = null; };
  }, []);

  return (
    <section className="plot-hero" id="top">
      <div className="plot-3d" ref={box} aria-hidden="true" />
      <div className="wrap plot-in">
        <h1 className="rise first"><Words>See how big your land really is.</Words></h1>
        <p>Buy or sell land around Kurunegala, with the deed checked and one team until it is signed.</p>
        <div className="plot-size">
          <output htmlFor="plot-range"><b>{perches} perches</b><span>{Math.round(perches * 272.25).toLocaleString('en-US')} square feet</span></output>
          <input id="plot-range" type="range" min={MIN} max={MAX} value={perches} aria-label="Size of the land in perches" style={{ '--at': (perches - MIN) / (MAX - MIN) } as CSSProperties}
            onChange={(e) => { setPerches(+e.target.value); model.current?.setSize(+e.target.value); }} />
        </div>
        <div className="plot-actions">
          <button type="button" className="btn btn-gold" onClick={() => showListings({})}>Buy land</button>
          <button type="button" className="btn btn-clear" onClick={() => startSelling({ area: '', perches: String(perches) })}>Sell my land</button>
        </div>
      </div>
    </section>
  );
}
