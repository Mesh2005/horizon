import type { Metadata } from 'next';
import { DEFAULT_SETTINGS, getSettings } from '@/lib/db';
import { publicLands } from '@/lib/publicLand';
import Banner from '@/components/site/Banner';
import Listings from '@/components/site/Listings';
import Questions from '@/components/site/Questions';
import { HowWeMatch } from '@/components/site/Sections';
import SitePage from '@/components/site/SitePage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Land for sale in Kurunegala | Horizon', description: 'Land, houses and buildings for sale around Kurunegala. Filter by road and budget. Every deed is checked by our own legal team.' };

export default async function BuyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [settings, lands, q] = await Promise.all([getSettings().catch(() => DEFAULT_SETTINGS), publicLands().catch(() => []), searchParams]);
  const pick = (k: string) => (typeof q[k] === 'string' ? q[k] : '');
  return (
    <SitePage settings={settings} lands={lands} filters={{ type: pick('type'), road: pick('road'), town: pick('town'), budget: pick('budget') }}>
      <Banner picture="buy" title="Buy land">Land, houses and buildings around Kurunegala. Our team checks every one before it is listed.</Banner>
      <section id="lands"><div className="wrap"><Listings /></div></section>
      <HowWeMatch />
      <Questions />
    </SitePage>
  );
}
