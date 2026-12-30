import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import '@/styles/ui.css';
import ThemeScript from '@/components/ThemeScript';
import MotionScript from '@/components/MotionScript';
import '@/styles/field.css';

const sans = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  title: 'Horizon Field',
  robots: { index: false, follow: false },
  manifest: '/field/manifest.webmanifest',
  icons: { icon: '/brand/horizon-mark.svg', apple: '/brand/apple-icon.png' },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Horizon Field' },
};
export const viewport: Viewport = { themeColor: '#0f6b52', viewportFit: 'cover' };

export default function FieldRoot({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={sans.variable} suppressHydrationWarning><head><MotionScript /><ThemeScript /></head><body>{children}</body></html>;
}
