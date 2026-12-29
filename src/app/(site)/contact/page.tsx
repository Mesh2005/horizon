import type { Metadata } from 'next';
import { DEFAULT_SETTINGS, getSettings } from '@/lib/db';
import Banner from '@/components/site/Banner';
import Questions from '@/components/site/Questions';
import { Contact } from '@/components/site/Sections';
import SitePage from '@/components/site/SitePage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Contact | Horizon', description: 'Call, message or leave your details. Our team in Kurunegala will call you back.' };

export default async function ContactPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [settings, q] = await Promise.all([getSettings().catch(() => DEFAULT_SETTINGS), searchParams]);
  return (
    <SitePage settings={settings} tab={q.for === 'buy' || q.for === 'sell' ? q.for : 'contact'}>
      <Banner picture="house" title="Contact us">Call us, or leave your number and we will call you.</Banner>
      <Contact settings={settings} title="How can we help?" />
      <Questions />
    </SitePage>
  );
}
