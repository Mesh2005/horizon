'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { filterLands, useSiteStrict } from './SiteProvider';
import { isReduced } from '@/lib/client/motion';
import LandCard from './LandCard';
import { BUDGETS } from './HeroSearch';

function Featured() {
  const { lands } = useSiteStrict();
  const track = useRef<HTMLDivElement>(null);
  const hold = useRef(false);
  const [pages, setPages] = useState(1);
  const [cur, setCur] = useState(0);
  const feat = lands.slice(0, 8);

  const measure = () => {
    const t = track.current; if (!t) return;
    setPages(Math.max(1, Math.ceil(t.scrollWidth / t.clientWidth - 0.05)));
    setCur(Math.round(t.scrollLeft / t.clientWidth));
  };
  const step = (dir: number) => {
    const t = track.current; if (!t) return;
    const max = t.scrollWidth - t.clientWidth, next = t.scrollLeft + dir * t.clientWidth;
    t.scrollTo({ left: next > max + 5 ? 0 : next < -5 ? max : next });
  };

  useEffect(() => {
    measure();
    addEventListener('resize', measure);
    // Gentle auto-advance; pauses while the visitor hovers or touches it.
    const id = window.setInterval(() => { if (!hold.current && !document.hidden && !isReduced()) step(1); }, 6000);
    return () => { removeEventListener('resize', measure); clearInterval(id); };
  }, []);

  return (
    <div className="featured">
      <div className="featured-head"><h3>Featured properties</h3>
        <div className="car-nav">
          <button className="car-btn" aria-label="Previous" onClick={() => step(-1)}>←</button>
          <div className="dots">{Array.from({ length: pages }, (_, i) =>
            <i key={i} className={i === cur ? 'on' : ''} onClick={() => track.current?.scrollTo({ left: i * track.current.clientWidth })} />)}</div>
          <button className="car-btn" aria-label="Next" onClick={() => step(1)}>→</button>
        </div>
      </div>
      <div className="track" ref={track} onScroll={() => requestAnimationFrame(measure)}
        onPointerEnter={() => { hold.current = true; }} onPointerLeave={() => { hold.current = false; }}>
        {feat.map((l, i) => <LandCard key={l.code} land={l} index={i} transitionName={false} />)}
      </div>
    </div>
  );
}

export default function Listings() {
  const { lands, filters: f, setFilters, setTab } = useSiteStrict();
  const list = useMemo(() => filterLands(lands, f), [lands, f]);
  const roads = useMemo(() => {
    const set = new Set(lands.map((l) => l.road).filter(Boolean) as string[]);
    if (f.road) set.add(f.road);
    return [...set].sort();
  }, [lands, f.road]);
  const showFeatured = lands.length >= 4;
  const chips: [string, string][] = [['', 'All'], ['Land only', 'Land'], ['With house', 'Houses'], ['With building', 'Buildings']];

  return (
    <>
      {showFeatured && <Featured />}
      {showFeatured && <h3 className="all-head">All properties</h3>}
      <div className="filters">
        {chips.map(([v, label]) => (
          <button key={label} className="chip" aria-pressed={f.type === v} onClick={() => setFilters({ type: v, ...(v ? {} : { town: '' }) })}>{label}</button>
        ))}
        <select aria-label="Road" value={f.road} onChange={(e) => setFilters({ road: e.target.value })}>
          <option value="">All roads</option>{roads.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select aria-label="Budget" value={f.budget} onChange={(e) => setFilters({ budget: e.target.value })}>
          <option value="">Any budget</option>{BUDGETS.map(([v, l]) => <option key={v} value={v}>Up to {l}</option>)}
        </select>
        <select aria-label="Sort" value={f.sort} onChange={(e) => setFilters({ sort: e.target.value })}>
          <option value="new">Newest</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="size">Largest first</option>
        </select>
        <span className="count">{lands.length ? `${list.length} of ${lands.length} properties${f.town ? ' in ' + f.town : ''}` : ''}</span>
      </div>
      <div className="grid">
        {list.length ? list.map((l, i) => <LandCard key={l.code} land={l} index={i} />) : (
          <div className="empty" style={{ gridColumn: '1/-1' }}>
            <div style={{ width: 90, margin: 'auto', color: 'var(--green)' }}>
              <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="28" cy="28" r="16" /><path d="M40 40l14 14" /></svg>
            </div>
            <h3>{lands.length ? 'No property matches these filters' : 'New properties are being verified'}</h3>
            <p>{lands.length ? 'Try a different road or budget — or tell us exactly what you need and we will match it for you.'
              : 'Our team is checking photos and deeds for new lands right now. Tell us what you need and we will call you with matches.'}</p>
            <a className="btn btn-green" href="#contact" onClick={() => setTab('buy')}>Find land for me</a>
          </div>
        )}
      </div>
    </>
  );
}
