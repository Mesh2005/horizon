import type { Metadata } from 'next';
import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import MotionScript from '@/components/MotionScript';
import '@/styles/site.css';

const display = Fraunces({ subsets: ['latin'], weight: ['600'], variable: '--font-display', display: 'swap' });
const sans = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = { title: 'Page not found — Horizon', icons: { icon: '/brand/horizon-mark.svg' } };

export default function GlobalNotFound() {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${sans.variable}`}>
      <head><MotionScript /></head>
      <body style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24 }}>
        <div>
          <img src="/brand/horizon-logo.svg" alt="Horizon" width={190} height={56} style={{ margin: '0 auto 20px' }} />
          <h1 style={{ fontFamily: 'var(--display)', fontSize: '2.4rem', margin: '0 0 8px' }}>This page is beyond the horizon.</h1>
          <p style={{ color: 'var(--ink-2)', margin: '0 0 24px' }}>The page you are looking for does not exist.</p>
          <a className="btn btn-green" href="/">Back to home</a>
        </div>
      </body>
    </html>
  );
}
