'use client';
import type { CSSProperties } from 'react';
import { useSiteStrict } from './SiteProvider';

const CARDS = [
  { type: 'Land only', title: 'Land', sub: 'Plots ready for your plans', pic: 'land' },
  { type: 'With house', title: 'Houses', sub: 'Homes with land', pic: 'house' },
  { type: 'With building', title: 'Commercial', sub: 'Buildings and shops', pic: 'building' },
];

export default function TypeCards() {
  const { lands, showListings } = useSiteStrict();
  return (
    <div className="types reveal">
      {CARDS.map((c, i) => {
        const n = lands.filter((l) => l.property_type === c.type).length;
        return (
          <button key={c.type} className="type-card" style={{ '--i': i } as CSSProperties} onClick={() => showListings({ type: c.type })}>
            <img className="type-pic" src={`/film/5/still/${c.pic}.webp`} alt="" width={900} height={1013} loading="lazy" />
            <span className="type-body"><b>{c.title}</b><small>{c.sub}</small><span className="type-count">{n ? `${n} available` : 'Ask us'}</span></span>
          </button>
        );
      })}
    </div>
  );
}
