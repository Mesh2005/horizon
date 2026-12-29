'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSite } from './SiteProvider';

export default function Nav({ company, solid = false, home = true }: { company: string; solid?: boolean; home?: boolean }) {
  const [scrolled, setScrolled] = useState(solid);
  const [open, setOpen] = useState(false);
  const site = useSite();
  const base = home ? '' : '/';

  useEffect(() => {
    // Over the full-screen story the bar stays see-through; it turns solid once the story has scrolled away
    const onScroll = () => { const story = document.querySelector('.story, .ground'); setScrolled(solid || (story ? story.getBoundingClientRect().bottom < 90 : scrollY > 30)); };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [solid]);

  const links = [['listings', 'Buy land'], ['sell', 'Sell land'], ['services', 'Services'], ['about', 'About us'], ['contact', 'Contact']];
  return (
    <header className={`nav${scrolled ? ' scrolled' : ''}${open ? ' open' : ''}`}>
      <div className="wrap">
        <Link className="brand" href="/" aria-label={`${company} home`}>
          <img className="logo" src={scrolled || open ? '/brand/horizon-logo.svg' : '/brand/horizon-logo-light.svg'} alt={company} width={139} height={41} />
        </Link>
        <nav className="nav-links">
          {links.map(([id, label]) => <a key={id} href={`${base}#${id}`} onClick={() => setOpen(false)}>{label}</a>)}
        </nav>
        <a className="btn btn-sun btn-sm nav-cta" href={`${base}#contact`} onClick={() => site?.setTab('sell')}>Sell your land</a>
        <button className="menu-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
      </div>
    </header>
  );
}
