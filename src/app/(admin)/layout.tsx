import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import '@/styles/ui.css';
import ThemeScript from '@/components/ThemeScript';
import MotionScript from '@/components/MotionScript';
import '@/styles/admin.css';
import '@/styles/office.css';

const sans = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = { title: 'Horizon Office', robots: { index: false, follow: false }, manifest: '/admin/manifest.webmanifest', appleWebApp: { capable: true, title: 'Horizon' }, icons: { icon: '/brand/horizon-mark.svg', apple: '/brand/apple-icon.png' } };
export const viewport: Viewport = { themeColor: '#0c1a15', viewportFit: 'cover' };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={sans.variable} suppressHydrationWarning><head><MotionScript /><ThemeScript /></head><body>{children}</body></html>;
}
