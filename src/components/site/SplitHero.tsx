'use client';
// First screen, "split": one half for buying land, one half for selling it. The half you point at grows.
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { publicMoney, sizeLabel } from '@/lib/util';
import { BUDGETS, ROADS } from './HeroSearch';
import { useSiteStrict } from './SiteProvider';

export default function SplitHero() {
  const { lands, showListings, startSelling } = useSiteStrict();
  const [open, setOpen] = useState<'' | 'buy' | 'sell'>('');
  const values = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };
  const side = (k: 'buy' | 'sell') => ({ className: `half half-${k}`, onPointerEnter: () => setOpen(k), onFocusCapture: () => setOpen(k) });

  return (
    <section className="split" id="top" data-open={open} onPointerLeave={() => setOpen('')}>
      <h1 className="sr-only">Buy and sell land in Kurunegala</h1>
      <div {...side('buy')}><div className="half-in">
        <h2><span>Buy</span> <span>land</span></h2>
        <p>Plots around Kurunegala, with the deed checked before you visit.</p>
        <form onSubmit={(e) => showListings(values(e))}>
          <label><span>Area</span><select name="road" defaultValue=""><option value="">All of Kurunegala</option>{ROADS.map((r) => <option key={r}>{r}</option>)}</select></label>
          <label><span>Budget up to</span><select name="budget" defaultValue=""><option value="">Any budget</option>{BUDGETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <button className="btn" type="submit">Find land</button>
        </form>
        {lands.length > 0 && <ul className="half-new" aria-label="Newest listings">{lands.slice(0, 3).map((l) => (
          <li key={l.code}><Link href={`/land/${encodeURIComponent(l.code)}`}><b>{l.perches ? sizeLabel(l.perches, true) : 'Land'}</b><span>{l.road || l.town || 'Kurunegala'}</span><span>{publicMoney(l.total_price)}</span></Link></li>))}</ul>}
      </div></div>
      <div {...side('sell')}><div className="half-in">
        <h2><span>Sell</span> <span>land</span></h2>
        <p>Tell us where it is. We visit, find the buyer and handle the papers.</p>
        <form onSubmit={(e) => { const v = values(e); startSelling({ area: v.area, perches: v.perches }); }}>
          <label><span>Where is it?</span><input name="area" placeholder="Village, road or town" autoComplete="off" /></label>
          <label><span>Size in perches</span><input name="perches" inputMode="decimal" placeholder="20" autoComplete="off" /></label>
          <button className="btn" type="submit">Sell my land</button>
        </form>
      </div></div>
    </section>
  );
}
