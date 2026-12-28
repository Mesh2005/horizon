'use client';
// The opening without the house film: a land plan that draws itself, the search, and the newest property with its price.
import Link from 'next/link';
import { publicMoney, sizeLabel } from '@/lib/util';
import { TabLink } from './Effects';
import { Words } from './Heading';
import HeroSearch from './HeroSearch';
import LandPlan from './LandPlan';
import { useSiteStrict } from './SiteProvider';

export default function LandHero() {
  const l = useSiteStrict().lands[0];
  return (
    <section className="land-hero" id="top">
      <LandPlan plot={7} view="-60 -110 1600 1000" />
      <div className="wrap land-hero-in">
        <div>
          <h1 className="rise first"><Words>Buy and sell land in Kurunegala.</Words></h1>
          <p>Find a plot with a checked deed, or let us find a buyer for the land you own.</p>
          <div className="stage-actions">
            <a className="btn btn-gold" href="#listings">Buy land</a>
            <TabLink className="btn btn-clear" tab="sell">Sell my land</TabLink>
          </div>
        </div>
        {l && <Link className="land-tag" href={`/land/${encodeURIComponent(l.code)}`}>
          <small>For sale now</small><b>{publicMoney(l.total_price)}</b><span>{l.title}</span>
          <small>{[l.perches ? sizeLabel(l.perches, true) : '', l.road].filter(Boolean).join(', ')}</small>
        </Link>}
        <div className="land-hero-search"><HeroSearch /></div>
      </div>
    </section>
  );
}
