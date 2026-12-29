import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import { DEFAULT_SETTINGS, getSettings } from '@/lib/db';
import { publicStats } from '@/lib/publicLand';
import Banner from '@/components/site/Banner';
import Heading from '@/components/site/Heading';
import { PictureRow, Stats } from '@/components/site/Sections';
import SitePage from '@/components/site/SitePage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'About us | Horizon', description: 'A Kurunegala property company with its own field, technology and legal team.' };
const v = (o: Record<string, string | number>) => o as CSSProperties;

export default async function AboutPage() {
  const [settings, stats] = await Promise.all([getSettings().catch(() => DEFAULT_SETTINGS), publicStats().catch(() => null)]);
  return (
    <SitePage settings={settings}>
      <Banner picture="road" title="About us">A young Kurunegala company with an experienced team.</Banner>
        <section id="about">
          <div className="wrap team">
            <div className="reveal">
              <Heading>Built by people who know property, technology and the law.</Heading>
              <p className="quote">&ldquo;We are a young Kurunegala company with an experienced team — and a system that makes finding the right land simple.&rdquo;</p>
              <div className="legal-badge"><b>35+</b><span>years of legal experience in real estate — our Head of Legal keeps every deal safe.</span></div>
            </div>
            <div className="pillars">
              {[
                ['Digital marketing', 'Hands-on team running targeted campaigns that reach real buyers and sellers.', <path key="a" d="M3 11l18-7-7 18-2-8z" />],
                ['Technology', 'Our own matching system keeps every land, photo and deed organised.', <><rect key="a" x="3" y="4" width="18" height="12" rx="2" /><path key="b" d="M8 20h8M12 16v4" /></>],
                ['Real estate', "A co-founder from the real estate arm of one of Sri Lanka's leading construction companies.", <path key="a" d="M3 21h18M6 21V8l6-4 6 4v13" />],
                ['Legal', 'Deeds checked properly — Sinnakkara, Bim Saviya and more — before you commit.', <path key="a" d="M12 3v18M5 7h14M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z" />],
              ].map(([b, p, icon], i) => (
                <div key={String(b)} className="pillar reveal" style={v({ '--i': i })}>
                  <svg className="ic" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{icon}</svg>
                  <b>{b}</b><p>{p}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      <Stats stats={stats} />
      <section className="rows"><PictureRow picture="house" title="Come and talk to us" href="/contact" action="Contact us">Tell us what you want to buy or sell. We call you back and explain the next step.</PictureRow></section>
    </SitePage>
  );
}
