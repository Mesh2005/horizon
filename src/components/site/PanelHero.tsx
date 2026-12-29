'use client';
// First screen: three slanted pictures with a line of gold light between them, one for each thing people come for.
import type { ReactNode } from 'react';
import { Words } from './Heading';
import { useSiteStrict } from './SiteProvider';

const icon = (d: ReactNode) => <svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;

export default function PanelHero() {
  const { showListings, startSelling, draft } = useSiteStrict();
  const panels = [
    { img: 'buy', title: 'Buy land', text: 'Checked plots around Kurunegala', go: () => showListings({ type: 'Land only' }), d: <><path d="M8 12h13v13H8zM8 29h13v11H8zM25 12h15v8" /><path d="M33 41s-8-7-8-12a8 8 0 0 1 16 0c0 5-8 12-8 12z" /><circle cx="33" cy="29" r="2.6" /></> },
    { img: 'sell', title: 'Sell your land', text: 'We find the buyer and handle the papers', go: () => startSelling(draft), d: <><path d="M12 41V8M12 11h25l-5 7 5 7H12" /><path d="M7 41h34" /></> },
    { img: 'house', title: 'Houses', text: 'Homes with their own land', go: () => showListings({ type: 'With house' }), d: <><path d="M6 23L24 9l18 14M11 20v20h26V20" /><path d="M20 40V28h8v12" /></> },
  ];
  return (
    <section className="trio" id="top">
      <div className="trio-stage">
        {panels.map((p) => (
          <button key={p.img} type="button" className="trio-panel" onClick={p.go}>
            <img src={`/home/${p.img}.webp`} srcSet={`/home/${p.img}-m.webp 1100w, /home/${p.img}.webp 1920w`} sizes="(max-width: 899px) 100vw, 1400px" alt="" fetchPriority="high" />
            <span className="trio-label">{icon(p.d)}<b>{p.title}</b><small>{p.text}</small></span>
          </button>
        ))}
        <i className="trio-light" aria-hidden="true" /><i className="trio-light" aria-hidden="true" />
      </div>
      <div className="trio-head"><h1 className="rise first"><Words>Buy and sell land in Kurunegala</Words></h1><p>Every deed is checked before you visit.</p></div>
    </section>
  );
}
