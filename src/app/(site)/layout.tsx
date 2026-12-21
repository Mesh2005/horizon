import type { Metadata, Viewport } from 'next';
import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import '@/styles/site.css';
import '@/styles/site-motion.css';
import MotionScript from '@/components/MotionScript';
import SmoothScroll from '@/components/site/SmoothScroll';
import Reveal from '@/components/site/Reveal';

const display = Fraunces({ subsets: ['latin'], weight: ['500', '600'], style: ['normal', 'italic'], variable: '--font-display', display: 'swap' });
const sans = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  title: 'Horizon — Land, Houses & Commercial Property in Kurunegala',
  description: 'Horizon helps you buy and sell land, houses, apartments and commercial buildings in Kurunegala, Sri Lanka. Our smart matching system finds land that fits your needs.',
  icons: { icon: '/brand/horizon-mark.svg', apple: '/brand/apple-icon.png' },
};
export const viewport: Viewport = { themeColor: '#0b1f2a' };

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`} suppressHydrationWarning>
      <head><MotionScript /></head>
      <body>{children}<Reveal /><SmoothScroll /></body>
    </html>
  );
}
