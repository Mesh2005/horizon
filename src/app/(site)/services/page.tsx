import type { Metadata } from 'next';
import { DEFAULT_SETTINGS, getSettings } from '@/lib/db';
import Banner from '@/components/site/Banner';
import Questions from '@/components/site/Questions';
import { PictureRow } from '@/components/site/Sections';
import SitePage from '@/components/site/SitePage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Services | Horizon', description: 'Buying, selling and brokering land in Kurunegala, with deeds checked by our own legal team.' };

export default async function ServicesPage() {
  const settings = await getSettings().catch(() => DEFAULT_SETTINGS);
  return (
    <SitePage settings={settings}>
      <Banner picture="road" title="Services">One team, from the first visit to the signed deed.</Banner>
      <section className="rows" id="services">
        <PictureRow picture="buy" title="Buy land" href="/buy" action="See land for sale">Plots matched to your budget, size and location, and checked by our team before you visit.</PictureRow>
        <PictureRow picture="sell" title="Sell your land" href="/sell" action="Sell my land" flip>We bring serious buyers through targeted digital marketing and handle the process from first call to deed transfer.</PictureRow>
        <PictureRow picture="house" title="Houses and commercial" href="/buy?type=With+house" action="See houses">Homes with land, shops and offices along the main roads of Kurunegala.</PictureRow>
        <PictureRow picture="road" title="Brokering" href="/contact?for=contact" action="Ask us" flip>Transparent brokering for land and other property, backed by a lawyer with 35+ years in this industry.</PictureRow>
      </section>
      <Questions />
    </SitePage>
  );
}
