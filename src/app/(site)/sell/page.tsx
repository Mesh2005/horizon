import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import '@/styles/land.css';
import { DEFAULT_SETTINGS, getSettings } from '@/lib/db';
import { Picture } from '@/components/site/Banner';
import Nav from '@/components/site/Nav';
import Footer from '@/components/site/Footer';
import Heading from '@/components/site/Heading';
import LandMotion from '@/components/site/LandMotion';
import SellForm from '@/components/site/SellForm';
import { waNumber } from '@/components/site/contact';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Sell your land in Kurunegala | Horizon',
  description: 'Offer your land to Horizon in Kurunegala. We visit, check the papers and look for the buyer.',
};
const nth = (i: number) => ({ '--i': i }) as CSSProperties;
const STEPS = [
  ['We call you', 'We go through the details and agree a day to visit.'],
  ['We visit the land', 'Our team walks the land and takes photos.'],
  ['We check the papers', 'Our legal team goes through the deed and the plan.'],
  ['We look for buyers', 'We advertise the land and contact buyers already matched in our system.'],
  ['You sign the deed', 'We stay with you until the transfer is finished.'],
];
const READY = ['A copy of the deed', 'The survey plan', 'Your latest tax receipt from the local council', 'A few photos of the land and the road'];

export default async function SellPage() {
  const settings = await getSettings().catch(() => DEFAULT_SETTINGS), wa = waNumber(settings);
  return (
    <>
      <Nav company={settings.company_name} />
      <main className="land sell">
        <section className="sell-top banner-sell"><Picture name="sell" first /><SellForm intro={<>
          <h1>{'Sell your land'.split(' ').map((w, i) => <span key={w}><i style={{ '--w': i } as CSSProperties}>{w}</i>&nbsp;</span>)}</h1>
          <p>Tell us about it once. We visit, check the papers and look for the buyer.</p></>} /></section>
        <section className="sell-steps"><div className="wrap"><Heading>What happens next</Heading>
          <ol className="seen-in">{STEPS.map(([t, d], i) => <li key={t} style={nth(i)}><i>{i + 1}</i><b>{t}</b><p>{d}</p></li>)}</ol></div></section>
        <section className="land-ask"><div className="wrap">
          <div><Heading>Good to have ready</Heading><p>You can offer your land without these. They help us move faster.</p></div>
          <div className="seen-in"><ul className="sell-ready">{READY.map((r, i) => <li key={r} style={nth(i)}>{r}</li>)}</ul>
            {wa && <p><a className="btn btn-green" href={`https://wa.me/${wa}?text=${encodeURIComponent('Hello Horizon, I want to sell my land. Here are the photos and papers.')}`} target="_blank" rel="noopener">Send photos on WhatsApp</a></p>}</div>
        </div></section>
      </main>
      <LandMotion />
      <Footer settings={settings} />
    </>
  );
}
