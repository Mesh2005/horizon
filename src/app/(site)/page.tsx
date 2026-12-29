import Link from 'next/link';
import { connectionProblem, DEFAULT_SETTINGS, getSettings } from '@/lib/db';
import { publicLands, publicStats } from '@/lib/publicLand';
import { OPENING } from '@/lib/opening';
import Heading from '@/components/site/Heading';
import HeroSearch from '@/components/site/HeroSearch';
import LandCard from '@/components/site/LandCard';
import PanelHero from '@/components/site/PanelHero';
import Questions from '@/components/site/Questions';
import { HowWeMatch, PictureRow, Stats } from '@/components/site/Sections';
import SitePage from '@/components/site/SitePage';
import Story from '@/components/site/Story';

export const dynamic = 'force-dynamic';

export default async function Home() {
  // Without a database the website still opens, only without listings
  const [settings, lands, stats] = await Promise.all([getSettings(), publicLands(), publicStats()])
    .catch((e: Error) => { console.error('Home page without database:', connectionProblem(e) ?? e.message); return [DEFAULT_SETTINGS, [], null] as const; });

  return (
    <SitePage settings={settings} lands={[...lands]}>
      {OPENING === 'house' ? <Story /> : <PanelHero />}
      <div className="finder"><div className="finder-box"><h2>Find your property</h2><HeroSearch /></div></div>
      <section id="listings">
        <div className="wrap">
          <div className="section-head"><Heading>Land for sale around Kurunegala</Heading>
            <p>{lands.length ? 'The newest on our list. Our team checks every one before it is listed.' : 'Our team is checking photos and deeds for new lands right now. Tell us what you need and we will call you.'}</p></div>
          {lands.length > 0 && <div className="grid">{lands.slice(0, 6).map((l, i) => <LandCard key={l.code} land={l} index={i} />)}</div>}
          <p className="see-all"><Link className="btn btn-green" href={lands.length ? '/buy' : '/contact?for=buy'}>{lands.length ? 'See all property' : 'Find land for me'}</Link></p>
        </div>
      </section>
      <section className="rows"><PictureRow picture="sell" title="Own land? We find the buyer." href="/sell" action="Sell my land">We visit, take the photos, check the deed, advertise it and stay with you until the transfer is signed.</PictureRow></section>
      <HowWeMatch />
      <Stats stats={stats} />
      <Questions />
    </SitePage>
  );
}
