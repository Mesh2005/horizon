import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import type { Settings } from '@/lib/types';
import type { publicStats } from '@/lib/publicLand';
import { Picture } from './Banner';
import { contactItems } from './contact';
import { Counter } from './Effects';
import Heading from './Heading';
import LeadForm from './LeadForm';

const nth = (i: number) => ({ '--i': i }) as CSSProperties;

export function Stats({ stats }: { stats: Awaited<ReturnType<typeof publicStats>> | null }) {
  return stats && (
    <section className="stats">
      <div className="wrap"><div className="stats-grid">
        <div className="stat"><Counter to={stats.inventory} suffix="+" /><span>Properties in our inventory</span></div>
        {stats.listed > 0 && <div className="stat"><Counter to={stats.listed} /><span>Checked and listed now</span></div>}
        <div className="stat"><Counter to={35} suffix="+" /><span>Years of legal experience</span></div>
        <div className="stat"><Counter to={5} /><span>Main roads around Kurunegala</span></div>
      </div></div>
    </section>
  );
}

/** How we match a buyer with land, in three steps. */
export function HowWeMatch() {
  return (
    <section className="match" id="how">
      <div className="wrap match-grid">
        <div className="section-head"><Heading>Tell us the land you need. We find it.</Heading>
          <p>We compare every property in our inventory with your requirements, not only the ones on this page.</p>
          <Link className="btn btn-sun" href="/contact?for=buy">Find land for me</Link></div>
        <div className="steps">
          {[
            ['Share your requirements', 'Budget, size in perches, area, house or bare land, and must-haves like road access or a clear deed.'],
            ['We match and verify', 'The system scores every property against your needs. Our field team visits and checks photos and deeds.'],
            ['Visit only the best', 'You get a short list of properties that really fit, with honest details. Then we help you close safely.'],
          ].map(([h, p], i) => <div key={h} className="step" style={nth(i)}><div><h3>{h}</h3><p>{p}</p></div></div>)}
        </div>
      </div>
    </section>
  );
}

/** A picture on one side, words and one button on the other. */
export function PictureRow({ picture, title, children, href, action, flip = false }: { picture: 'buy' | 'sell' | 'house' | 'road'; title: string; children: ReactNode; href: string; action: string; flip?: boolean }) {
  return (
    <div className={`picture-row${flip ? ' flip' : ''}`}>
      <div className="picture-side"><Picture name={picture} sizes="(max-width: 899px) 100vw, 50vw" /></div>
      <div className="word-side"><Heading>{title}</Heading><p>{children}</p><Link className="btn btn-green" href={href}>{action}</Link></div>
    </div>
  );
}

export function Contact({ settings, title = 'Selling land, or looking for some?' }: { settings: Settings; title?: string }) {
  return (
    <section className="forms" id="contact">
      <div className="wrap"><div className="form-shell">
        <aside className="form-side">
          <Heading>{title}</Heading>
          <p>Leave your details and our team will call you back. It takes less than a minute.</p>
          <ul className="contact-list">
            {contactItems(settings).map((c) => c.href
              ? <li key={c.key}><a href={c.href} {...(c.external ? { target: '_blank', rel: 'noopener' } : {})}><span className="ic">{c.icon}</span>{c.label}</a></li>
              : <li key={c.key}><span className="ic">{c.icon}</span>{c.label}</li>)}
          </ul>
        </aside>
        <LeadForm />
      </div></div>
    </section>
  );
}
