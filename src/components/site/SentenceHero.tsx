'use client';
// First screen, "sentence": the search is one big sentence. Change a word and the matching land changes with it.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { isReduced } from '@/lib/client/motion';
import { publicMoney, sizeLabel } from '@/lib/util';
import { BUDGETS, ROADS } from './HeroSearch';
import { filterLands, useSiteStrict } from './SiteProvider';

type Options = readonly (readonly [string, string])[];
const DO: Options = [['buy', 'buy'], ['sell', 'sell']];
const AREAS: Options = [['', 'Kurunegala'], ...ROADS.map((r) => [r, r] as const)];
const MONEY: Options = [['', 'any budget'], ...BUDGETS];
const SIZES: Options = [['10', '10 perches'], ['20', '20 perches'], ['40', '40 perches'], ['80', 'half an acre'], ['160', '1 acre'], ['320', '2 acres']];

/** A word in the sentence that opens a list. The real select lies invisibly on top of it. */
function Pick({ label, value, options, onChange }: { label: string; value: string; options: Options; onChange: (v: string) => void }) {
  return (
    <span className="pick">
      <span key={value} aria-hidden="true">{options.find(([v]) => v === value)?.[1]}</span>
      <svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true"><path d="M2 2l8 8 8-8" fill="none" stroke="currentColor" strokeWidth="3" /></svg>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </span>
  );
}

export default function SentenceHero() {
  const { lands, showListings, startSelling } = useSiteStrict();
  const [todo, setTodo] = useState('buy');
  const [road, setRoad] = useState('');
  const [budget, setBudget] = useState('');
  const [size, setSize] = useState('20');
  const [touched, setTouched] = useState(false);

  // Shows once that the words can change, then leaves the sentence alone
  useEffect(() => {
    if (touched || isReduced()) return;
    const t = [ROADS[0], ROADS[1], ROADS[2], ''].map((r, i) => setTimeout(() => setRoad(r), 1500 + i * 850));
    return () => t.forEach(clearTimeout);
  }, [touched]);
  const set = (fn: (v: string) => void) => (v: string) => { setTouched(true); fn(v); };

  const found = filterLands(lands, { type: '', road, town: '', budget, sort: 'new' });
  const buying = todo === 'buy';
  return (
    <section className="say" id="top">
      <div className="wrap">
        <h1>
          I want to <Pick label="Buy or sell" value={todo} options={DO} onChange={set(setTodo)} />{' '}
          {buying ? 'land' : <Pick label="Size of the land" value={size} options={SIZES} onChange={set(setSize)} />}{' '}
          {road ? 'on' : 'in'} <Pick label="Area" value={road} options={AREAS} onChange={set(setRoad)} />
          {buying && <>{' '}for <Pick label="Budget up to" value={budget} options={MONEY} onChange={set(setBudget)} /></>}
        </h1>
        <div className="say-go">
          {buying
            ? <button className="btn btn-green" type="button" onClick={() => showListings({ road, budget })}>{found.length ? `See ${found.length} ${found.length === 1 ? 'property' : 'properties'}` : 'See everything for sale'}</button>
            : <button className="btn btn-green" type="button" onClick={() => startSelling({ area: road || 'Kurunegala', perches: size })}>Sell my land</button>}
          <p>{buying ? (found.length ? 'We check the deed before you visit.' : 'Nothing here fits yet. Leave your number and we will look for you.') : 'We visit, find the buyer and handle the papers.'}</p>
        </div>
        {buying && found.length > 0 && <ul className="say-found">{found.slice(0, 3).map((l) => (
          <li key={l.code}><Link href={`/land/${encodeURIComponent(l.code)}`}><b>{l.perches ? sizeLabel(l.perches, true) : l.property_type}</b><span>{l.title}</span><strong>{publicMoney(l.total_price)}</strong></Link></li>))}</ul>}
      </div>
    </section>
  );
}
