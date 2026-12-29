'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { filterLands, useSiteStrict } from './SiteProvider';
import LandCard from './LandCard';
import { BUDGETS } from './HeroSearch';

export default function Listings() {
  const { lands, filters: f, setFilters } = useSiteStrict();
  const list = useMemo(() => filterLands(lands, f), [lands, f]);
  const roads = useMemo(() => {
    const set = new Set(lands.map((l) => l.road).filter(Boolean) as string[]);
    if (f.road) set.add(f.road);
    return [...set].sort();
  }, [lands, f.road]);
  const chips: [string, string][] = [['', 'All'], ['Land only', 'Land'], ['With house', 'Houses'], ['With building', 'Buildings']];

  return (
    <>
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
            <Link className="btn btn-green" href="/contact?for=buy">Find land for me</Link>
          </div>
        )}
      </div>
    </>
  );
}
