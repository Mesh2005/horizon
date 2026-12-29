import type { Metadata } from 'next';
import { DEFAULT_SETTINGS, getSettings } from '@/lib/db';
import Banner from '@/components/site/Banner';
import Journey from '@/components/site/Journey';
import { Contact } from '@/components/site/Sections';
import SitePage from '@/components/site/SitePage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sell your land in Kurunegala | Horizon', description: 'Offer your land to Horizon in Kurunegala. We visit, check the papers and look for the buyer.' };

export default async function SellPage() {
  const settings = await getSettings().catch(() => DEFAULT_SETTINGS);
  return (
    <SitePage settings={settings} tab="sell">
      <Banner picture="sell" title="Sell your land">Tell us about it once. We visit, check the papers and look for the buyer.</Banner>
      <Journey />
      <Contact settings={settings} title="Tell us about your land" />
    </SitePage>
  );
}
