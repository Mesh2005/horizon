'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function Nav({ company, solid = false }: { company: string; solid?: boolean }) {
  const [scrolled, setScrolled] = useState(solid);
  const [open, setOpen] = useState(false);
  const path = usePathname();

  useEffect(() => {
    // Over the pictures at the top the bar stays see-through; it turns solid once they have scrolled away
    const onScroll = () => { const story = document.querySelector('.story, .trio, .banner, .sell-top'); setScrolled(solid || (story ? story.getBoundingClientRect().bottom < 90 : scrollY > 30)); };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [solid, path]);

  const links = [['/', 'Home'], ['/buy', 'Buy land'], ['/sell', 'Sell land'], ['/services', 'Services'], ['/about', 'About us'], ['/contact', 'Contact']];
  return (
    <header className={`nav${scrolled ? ' scrolled' : ''}${open ? ' open' : ''}`}>
      <div className="wrap">
        <Link className="brand" href="/" aria-label={`${company} home`}>
          <img className="logo" src="/brand/horizon-logo-light.svg" alt={company} width={139} height={41} />
        </Link>
        <nav className="nav-links">
          {links.map(([to, label]) => <Link key={to} href={to} className={path === to ? 'on' : undefined} aria-current={path === to ? 'page' : undefined} onClick={() => setOpen(false)}>{label}</Link>)}
        </nav>
        <Link className="btn btn-sun btn-sm nav-cta" href="/sell">Sell your land</Link>
        <button className="menu-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
      </div>
    </header>
  );
}
