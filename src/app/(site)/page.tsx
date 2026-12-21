import type { CSSProperties } from 'react';
import { connectionProblem, DEFAULT_SETTINGS, getSettings } from '@/lib/db';
import { publicLands, publicStats } from '@/lib/publicLand';
import SiteProvider from '@/components/site/SiteProvider';
import Nav from '@/components/site/Nav';
import Footer from '@/components/site/Footer';
import HeroSearch from '@/components/site/HeroSearch';
import TypeCards from '@/components/site/TypeCards';
import Listings from '@/components/site/Listings';
import LeadForm from '@/components/site/LeadForm';
import Story from '@/components/site/Story';
import fs from 'node:fs';
import path from 'node:path';
import HomeTour from '@/components/site/HomeTour';
import Journey from '@/components/site/Journey';
import PlayMotion from '@/components/PlayMotion';
import { Counter, FloatingButtons, Tilt, TabLink } from '@/components/site/Effects';
import { contactItems, waNumber } from '@/components/site/contact';
import { ArrowRight } from '@/components/site/icons';

/** The home tour needs 142 rendered pictures. Until they are all there, the section stays hidden. */
const tourReady = () => { try { return fs.readdirSync(path.join(process.cwd(), 'public/film/3/td')).length >= 142; } catch { return false; } };

export const dynamic = 'force-dynamic';

/** Headline that animates in word by word (pure CSS, delays set here). */
function SplitTitle() {
  let i = 0;
  const words = (text: string) => text.split(' ').map((w, k, arr) => (
    <span key={k}><span className="split-word" style={{ animationDelay: `${0.15 + i++ * 0.07}s` }}>{w}</span>{k < arr.length - 1 ? ' ' : ''}</span>
  ));
  return <h1>{words('Land that fits your plans.')} <em>{words('Found faster.')}</em></h1>;
}

const v = (o: Record<string, string | number>) => o as CSSProperties;

export default async function Home() {
  // Without a database the website still opens, only without listings
  const [settings, lands, stats] = await Promise.all([getSettings(), publicLands(), publicStats()])
    .catch((e: Error) => { console.error('Home page without database:', connectionProblem(e) ?? e.message); return [DEFAULT_SETTINGS, [], null] as const; });
  const contacts = contactItems(settings);

  return (
    <SiteProvider lands={[...lands]}>
      <Nav company={settings.company_name} />
      <main>
        <Story>
          <div className="hero-copy">
            <span className="eyebrow"><span className="dot" /> Kurunegala, Sri Lanka</span>
            <SplitTitle />
            <p className="lead">We buy, sell and broker land, houses, apartments and commercial buildings, and match you with the properties that truly fit.</p>
            <div className="hero-actions">
              <a className="btn btn-sun" href="#listings">Browse properties <ArrowRight /></a>
              <TabLink className="btn btn-ghost" tab="sell">Sell my land</TabLink>
              <PlayMotion />
            </div>
            <HeroSearch />
          </div>
        </Story>
        {tourReady() && <HomeTour />}

        {stats && <section className="stats">
          <div className="wrap"><div className="stats-grid">
            <div className="stat"><Counter to={stats.inventory} suffix="+" /><span>Properties in our inventory</span></div>
            <div className="stat"><Counter to={stats.listed} /><span>Verified &amp; listed now</span></div>
            <div className="stat"><Counter to={35} suffix="+" /><span>Years of legal experience</span></div>
            <div className="stat"><Counter to={5} /><span>Main roads around Kurunegala</span></div>
          </div></div>
        </section>}

        <section className="explore" id="explore">
          <div className="wrap">
            <div className="section-head reveal">
              <span className="kicker">Explore</span>
              <h2>What are you looking for?</h2>
              <p>Land, houses and commercial buildings around Kurunegala. Pick a type to see what&apos;s available right now.</p>
            </div>
            <TypeCards />
          </div>
        </section>

        <section id="services">
          <div className="wrap">
            <div className="section-head reveal">
              <span className="kicker">What we do</span>
              <h2>Everything property, under one roof.</h2>
              <p>Whether you are buying your first plot or selling a commercial building, our team handles the search, the paperwork and the negotiation.</p>
            </div>
            <div className="services">
              {[
                ['Buy property', 'Land, houses and apartments matched to your budget, size and location — checked by our team before you visit.', <><path key="a" d="M3 20h18M5 20V10l7-5 7 5v10" /><path key="b" d="M10 20v-5h4v5" /></>],
                ['Sell your land', 'We bring serious buyers through targeted digital marketing and handle the process from first call to deed transfer.', <path key="a" d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />],
                ['Brokering', 'Trusted, transparent brokering for land and other property, backed by a lawyer with 35+ years in this industry.', <><path key="a" d="M8 13l3 3 5-6" /><path key="b" d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" /></>],
                ['Commercial buildings', "Shops, offices and buildings along Kurunegala's main roads, with the details investors need.", <><rect key="a" x="4" y="3" width="16" height="18" rx="2" /><path key="b" d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1" /></>],
              ].map(([title, text, icon], i) => (
                <article key={String(title)} data-tilt className="service reveal" style={v({ '--i': i })}>
                  <div className="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icon}</svg></div>
                  <h3>{title}</h3><p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="match" id="how">
          <div className="wrap match-grid">
            <div>
              <div className="section-head reveal">
                <span className="kicker">Smart matching</span>
                <h2>Tell us what you need. We find the land that fits.</h2>
                <p>Our system compares every property in our inventory with your requirements and ranks the best matches — no endless scrolling.</p>
              </div>
              <div className="steps">
                {[
                  ['Share your requirements', 'Budget, size in perches, area, house or bare land, and must-haves like road access or a clear deed.'],
                  ['We match and verify', 'The system scores every property against your needs. Our field team visits and checks photos and deeds.'],
                  ['Visit only the best', 'You get a short list of properties that really fit, with honest details — then we help you close safely.'],
                ].map(([h, p], i) => <div key={h} className="step reveal" style={v({ '--i': i })}><div><h3>{h}</h3><p>{p}</p></div></div>)}
              </div>
            </div>
            <div className="match-visual reveal" aria-hidden="true">
              <div className="radar" />
              {([[26, 40, ''], [62, 33, 'dim'], [76, 56, ''], [18, 58, 'dim'], [48, 52, 'best'], [58, 70, 'dim'], [36, 68, '']] as const).map(([x, y, kind], i) => (
                <span key={i} className={`pin ${kind}`} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.7}s` }} />))}
              <div className="match-card">
                <div className="score"><span>94%</span></div>
                <div><b>30 perch land · Kandy Road</b><small>Example: within budget, size fits, clear deed</small></div>
              </div>
            </div>
          </div>
        </section>

        <Journey />

        <section id="listings">
          <div className="wrap">
            <div className="section-head reveal">
              <span className="kicker">Properties</span>
              <h2>Available now around Kurunegala</h2>
              <p>Every listing is checked by our team. Ask us for the full details, deed information and a site visit.</p>
            </div>
            <Listings />
          </div>
        </section>

        <section id="about">
          <div className="wrap team">
            <div className="reveal">
              <span className="kicker">Our background</span>
              <h2>Built by people who know property, technology and the law.</h2>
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
                <div key={String(b)} data-tilt className="pillar reveal" style={v({ '--i': i })}>
                  <svg className="ic" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{icon}</svg>
                  <b>{b}</b><p>{p}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="forms" id="contact">
          <div className="wrap">
            <div className="form-shell reveal">
              <aside className="form-side">
                <span className="kicker" style={{ color: 'var(--sun)' }}>Talk to us</span>
                <h2>Selling or searching? Let&apos;s start.</h2>
                <p>Leave your details and our team will call you back. It takes less than a minute.</p>
                <ul className="contact-list">
                  {contacts.map((c) => c.href
                    ? <li key={c.key}><a href={c.href} {...(c.external ? { target: '_blank', rel: 'noopener' } : {})}><span className="ic">{c.icon}</span>{c.label}</a></li>
                    : <li key={c.key}><span className="ic">{c.icon}</span>{c.label}</li>)}
                </ul>
              </aside>
              <LeadForm />
            </div>
          </div>
        </section>
      </main>
      <Footer settings={settings} />
      <FloatingButtons phone={settings.phone} wa={waNumber(settings)} />
      <Tilt />
    </SiteProvider>
  );
}
