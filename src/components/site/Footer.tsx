import Link from 'next/link';
import type { Settings } from '@/lib/types';
import MotionToggle from './MotionToggle';
import { contactItems } from './contact';

export default function Footer({ settings, home = true }: { settings: Settings; home?: boolean }) {
  const base = home ? '' : '/';
  return (
    <footer>
      <div className="wrap">
        <div>
          <Link className="brand" href="/"><img className="logo" src="/brand/horizon-logo-light.svg" alt={settings.company_name} width={176} height={52} /></Link>
          <p style={{ maxWidth: 340, marginTop: 14 }}>Real estate in Kurunegala, Sri Lanka. Buying, selling and brokering land, houses, apartments and commercial buildings.</p>
        </div>
        <div><h4>Explore</h4>
          <a href={`${base}#services`}>Services</a><a href={`${base}#how`}>Smart matching</a>
          <a href={`${base}#listings`}>Properties</a><a href={`${base}#about`}>About us</a></div>
        <div><h4>Contact</h4>
          {contactItems(settings).map((c) => c.href
            ? <a key={c.key} href={c.href} {...(c.external ? { target: '_blank', rel: 'noopener' } : {})}>{c.label}</a>
            : <a key={c.key}>{c.label}</a>)}
        </div>
        <div className="copyright">
          <span>© {new Date().getFullYear()} {settings.company_name}. All rights reserved.</span>
          <a href="/admin" style={{ display: 'inline', padding: 0 }}>Staff login</a>
          <MotionToggle />
        </div>
      </div>
    </footer>
  );
}
