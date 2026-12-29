import { cache, type CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import '@/styles/land.css';
import { getSettings } from '@/lib/db';
import { publicLand } from '@/lib/publicLand';
import { phones, publicMoney, sizeLabel } from '@/lib/util';
import Nav from '@/components/site/Nav';
import Footer from '@/components/site/Footer';
import Gallery from '@/components/site/Gallery';
import InterestForm from '@/components/site/InterestForm';
import CountView from '@/components/site/CountView';
import AreaMap from '@/components/site/AreaMap';
import LoanEstimate from '@/components/site/LoanEstimate';
import { LandActions, LandBar } from '@/components/site/LandActions';
import LandMotion, { PlotDrawing } from '@/components/site/LandMotion';
import Heading from '@/components/site/Heading';
import { waNumber } from '@/components/site/contact';

export const dynamic = 'force-dynamic';
/** The title and the page both need the land: read it once per visit. */
const load = cache((code: string) => publicLand(decodeURIComponent(code)));
type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = await load((await params).code);
  if (!l) return { title: 'Property not available | Horizon', robots: { index: false } };
  const title = `${l.title} | Horizon`;
  const description = [publicMoney(l.total_price), sizeLabel(l.perches, true), l.town || l.road || 'Kurunegala'].filter(Boolean).join(', ');
  return { title, description, openGraph: { title, description, siteName: 'Horizon', type: 'website', images: [l.photos[0] ? `${l.photos[0]}?w=1000` : '/brand/horizon-logo.png'] } };
}

/** Place in a row: each part moves in just after the one before it. */
const nth = (i: number) => ({ '--i': i }) as CSSProperties;
const Fact = ({ k, v, i }: { k: string; v: string | null | undefined; i: number }) => (v ? <div style={nth(i)}><dt>{k}</dt><dd>{v}</dd></div> : null);
const size = (p: number | null) => (p && p >= 160 ? `${sizeLabel(p, true)} (${+p} perches)` : sizeLabel(p, true));
const Tick = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5" /></svg>;
const Clock = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>;

const BUY_STEPS = [
  ['Visit the land', 'We show you the boundaries, the road and what is around it.'],
  ['Read the papers', 'You and your lawyer go through the deed and the survey plan.'],
  ['Agree the price', 'We talk to the owner for you.'],
  ['Sign the deed', 'A notary prepares the transfer, and it is registered at the Land Registry.'],
];

export default async function LandPage({ params }: Props) {
  const [settings, l] = await Promise.all([getSettings(), load((await params).code)]);
  if (!l) return (
    <>
      <Nav company={settings.company_name} solid home={false} />
      <main><div className="wrap detail-top"><div className="empty">
        <h3>This property is no longer available.</h3>
        <p>It may have been sold. See what else is available.</p>
        <Link className="btn btn-green" href="/#listings">View all properties</Link>
      </div></div></main>
      <Footer settings={settings} home={false} />
    </>
  );

  const contact = { code: l.code, title: l.title, phone: settings.phone, wa: waNumber(settings) };
  const place = [l.town && (l.city && l.city !== l.town ? `${l.town}, ${l.city}` : l.town), l.road].filter(Boolean).join(', ');
  return (
    <>
      <Nav company={settings.company_name} solid home={false} />
      <main className="land">
        <CountView code={l.code} />
        <div className="wrap">
          <Link className="land-back" href="/#listings">All properties</Link>
          {l.photos.length > 0 && <div className="land-photos"><Gallery photos={l.photos} code={l.code} /></div>}
          <div className="land-title">
            <div><h1>{l.title.split(' ').map((w, i) => <span key={i}><i style={{ '--w': i } as CSSProperties}>{w}</i>&nbsp;</span>)}</h1>{place && <p>{place}</p>}</div>
            <div><div className="land-price">{publicMoney(l.total_price)}</div>
              <div className="land-per">{l.price_per_perch ? `Rs. ${Math.round(l.price_per_perch).toLocaleString('en-US')} per perch, ref ${l.code}` : `Ref ${l.code}`}</div></div>
            <LandActions {...contact} />
          </div>
          <dl className="land-facts seen-in">
            <Fact i={0} k="Size" v={size(l.perches)} /><Fact i={1} k="In square feet" v={l.perches ? Math.round(l.perches * 272.25).toLocaleString('en-US') : null} />
            <Fact i={2} k="Price per acre" v={l.perches && l.perches >= 160 && l.total_price ? publicMoney(Math.round(l.total_price / (l.perches / 160))) : null} /><Fact i={1} k="Type" v={l.property_type} /><Fact i={2} k="Deed" v={l.deed_type} />
            <Fact i={3} k="Road" v={l.road} /><Fact i={4} k="To Kurunegala town" v={l.distance_km != null ? `${l.distance_km} km` : null} /><Fact i={5} k="Status" v={l.status} />
          </dl>
          {l.selling_points.length > 0 && <div className="land-has seen-in"><Heading>{l.property_type === 'Land only' || !l.property_type ? 'What the land has' : 'What it has'}</Heading><ul>{l.selling_points.map((p, i) => <li key={p} style={nth(i)}><Tick />{p}</li>)}</ul></div>}
          {l.description && <div className="land-about"><Heading>About this property</Heading><p>{l.description}</p></div>}
        </div>

        {l.checks.length > 0 && <section className="land-checks"><div className="wrap">
          <div><Heading>What our legal team has checked</Heading>
            <p>Our Head of Legal has more than 35 years of experience in property law. You see what is finished and what is still open before you visit.</p>
            <p>Ask us for the documents, and have your own lawyer read them too.</p><PlotDrawing /></div>
          <ul className="seen-in">{l.checks.map((c, i) => <li key={c.title} style={nth(i)} className={c.state}>{c.state === 'done' ? <Tick /> : <Clock />}<b>{c.title}</b><span>{c.state === 'done' ? 'Checked' : 'In progress'}</span><small>{c.text}</small></li>)}</ul>
        </div></section>}

        {(l.area || l.total_price) && <div className="wrap land-two">
          {l.area && <section><Heading>Where it is</Heading><p>The circle shows the area. We share the exact place when you book a visit.</p>
            <AreaMap {...l.area} label={`Map of the area${l.town ? ` around ${l.town}` : ''}`} /></section>}
          {l.total_price ? <LoanEstimate price={l.total_price} /> : null}
        </div>}

        <section className="buy-steps"><div className="wrap"><Heading>How you buy it</Heading>
          <ol className="seen-in">{BUY_STEPS.map(([t, d], i) => <li key={t} style={nth(i)}><i>{i + 1}</i><b>{t}</b><p>{d}</p></li>)}</ol></div></section>

        <section className="land-ask" id="ask"><div className="wrap">
          <div><Heading>Visit this property</Heading><p>Leave your number and we will call you to arrange a visit.{settings.phone ? ` You can also call ${phones(settings.phone).join(' or ')}.` : ''}</p></div>
          <InterestForm code={l.code} />
        </div></section>
        <section className="own-land"><div className="wrap"><div><Heading>Do you have land to sell?</Heading><p>Tell us about it. We visit, check the papers and look for the buyer.</p></div>
          <Link className="btn btn-sun" href="/sell">Sell your land</Link></div></section>
      </main>
      <LandMotion />
      <LandBar {...contact} />
      <Footer settings={settings} home={false} />
    </>
  );
}
