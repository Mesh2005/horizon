'use client';
import { useMemo, type FormEvent } from 'react';
import { useSiteStrict } from './SiteProvider';
import { SearchIcon } from './icons';

export const ROADS = ['Kandy Road', 'Colombo Road', 'Negombo Road', 'Puttalam Road', 'Dambulla Road'];
export const BUDGETS: [string, string][] = [['5000000', 'Rs. 5 Mn'], ['10000000', 'Rs. 10 Mn'], ['20000000', 'Rs. 20 Mn'], ['50000000', 'Rs. 50 Mn'], ['100000000', 'Rs. 100 Mn']];

export default function HeroSearch() {
  const { lands, showListings } = useSiteStrict();

  // "Popular:" quick links — the most common towns, then the main roads.
  const popular = useMemo(() => {
    const towns: Record<string, number> = {};
    lands.forEach((l) => { if (l.town) towns[l.town] = (towns[l.town] || 0) + 1; });
    const top = Object.entries(towns).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => ({ label: t, town: t }));
    return [...top, ...ROADS.map((r) => ({ label: r, road: r }))].slice(0, 4);
  }, [lands]);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    showListings({ type: String(f.get('type')), road: String(f.get('road')), budget: String(f.get('budget')) });
  };

  return (
    <>
      <form className="quick-search" onSubmit={submit}>
        <label><span>Property type</span>
          <select name="type" defaultValue=""><option value="">Any type</option><option>Land only</option><option>With house</option><option>With building</option></select></label>
        <label><span>Area / road</span>
          <select name="road" defaultValue=""><option value="">Anywhere</option>{ROADS.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label><span>Budget up to</span>
          <select name="budget" defaultValue=""><option value="">Any budget</option>{BUDGETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <button className="btn btn-green" type="submit"><SearchIcon /> Search</button>
      </form>
      <div className="popular"><span>Popular:</span>
        {popular.map((p) => <button key={p.label} type="button" onClick={() => showListings({ road: 'road' in p ? p.road : '', town: 'town' in p ? p.town : '' })}>{p.label}</button>)}
      </div>
    </>
  );
}
