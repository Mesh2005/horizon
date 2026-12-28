'use client';
// The two things people come for: buying land and selling land.
import type { CSSProperties } from 'react';
import { TabLink } from './Effects';
import { useSiteStrict } from './SiteProvider';

export default function Doors() {
  const { lands, showListings } = useSiteStrict();
  const count = (type: string) => lands.filter((l) => l.property_type === type).length;
  const plots = count('Land only');
  const more = ([['With house', 'Houses with land'], ['With building', 'Commercial buildings']] as const).filter(([type]) => count(type));
  return (
    <>
      <div className="doors">
        <button type="button" className="door" onClick={() => showListings({ type: 'Land only' })}>
          <img src="/film/5/still/buy.webp" alt="" width={1440} height={1020} loading="lazy" />
          <span className="door-words"><b>Buy land</b><small>Plots around Kurunegala, with the deed checked before you visit.</small><span className="btn btn-gold">{plots ? `See ${plots} ${plots === 1 ? 'plot' : 'plots'}` : 'See land for sale'}</span></span>
        </button>
        <TabLink className="door" tab="sell" style={{ '--i': 1 } as CSSProperties}>
          <img src="/film/5/still/sell.webp" alt="" width={1360} height={963} loading="lazy" />
          <span className="door-words"><b>Sell your land</b><small>Tell us where it is. We visit, find the buyer and handle the papers.</small><span className="btn btn-gold">Sell my land</span></span>
        </TabLink>
      </div>
      {more.length > 0 && <p className="doors-more">Also for sale: {more.map(([type, label]) => <button key={type} type="button" onClick={() => showListings({ type })}>{label} ({count(type)})</button>)}</p>}
    </>
  );
}
