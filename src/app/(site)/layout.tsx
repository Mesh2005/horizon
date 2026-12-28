import type { Metadata, Viewport } from 'next';
import { Outfit, Plus_Jakarta_Sans } from 'next/font/google';
import '@/styles/site.css';
import '@/styles/site-motion.css';
import MotionScript from '@/components/MotionScript';
import SmoothScroll from '@/components/site/SmoothScroll';
import Reveal from '@/components/site/Reveal';
import LiveUpdates from '@/components/site/LiveUpdates';
import { siteVersion } from '@/lib/publicLand';

const display = Outfit({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-display', display: 'swap' });
const sans = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-sans', display: 'swap' });

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : 'http://localhost:3000'), // link previews need full addresses
  title: 'Horizon: buy and sell land in Kurunegala',
  description: 'Land for sale in Kurunegala, Sri Lanka, with deeds checked by our own legal team. Sell your land with us too. Houses and commercial buildings also available.',
  icons: { icon: '/brand/horizon-mark.svg', apple: '/brand/apple-icon.png' },
};
export const viewport: Viewport = { themeColor: '#0c1f19' };

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const version = await siteVersion().catch(() => ''); // without a database the website still opens
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`} suppressHydrationWarning>
      <head><MotionScript on /></head>
      <body>{children}<Reveal /><SmoothScroll /><LiveUpdates version={version} /></body>
    </html>
  );
}
