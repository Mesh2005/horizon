'use client';
import type { CSSProperties } from 'react';
import { useSiteStrict } from './SiteProvider';

const CARDS = [
  { type: 'Land only', title: 'Lands', sub: 'Plots ready for your plans', pic: 'land' },
  { type: 'With house', title: 'Houses', sub: 'Homes with land', pic: 'house' },
  { type: 'With building', title: 'Commercial', sub: 'Buildings & shops', pic: 'shop' },
];

export default function TypeCards() {
  const { lands, showListings } = useSiteStrict();
  return (
    <div className="types reveal">
      {CARDS.map((c, i) => {
        const n = lands.filter((l) => l.property_type === c.type).length;
        return (
          <button key={c.type} className={`type-card is-${c.pic}`} style={{ '--i': i } as CSSProperties} onClick={() => showListings({ type: c.type })}>
            <img className="type-pic" src={`/film/3/still/${c.pic}.webp`} alt="" width={900} height={760} loading="lazy" />
            <span className="type-body"><b>{c.title}</b><small>{c.sub}</small><span className="type-count">{n ? `${n} available` : 'Ask us'}</span></span>
            <span className="type-go">→</span>
          </button>
        );
      })}
    </div>
  );
}
