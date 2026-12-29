'use client';
// Small interactive touches for the homepage.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { isReduced } from '@/lib/client/motion';
import { WhatsAppIcon } from './icons';


/** Number that counts up when scrolled into view. */
export function Counter({ to, suffix = '' }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      if (isReduced()) { setN(to); return; }
      const start = performance.now(), dur = 1600;
      const tick = (t: number) => {
        const p = Math.min(1, (t - start) / dur);
        setN(Math.round(to * (1 - Math.pow(1 - p, 4))));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [to]);
  return <b ref={ref}>{n}{suffix}</b>;
}

/** "Speak to us" (after scrolling past the opening) and the WhatsApp bubble. */
export function FloatingButtons({ phone, wa }: { phone: string; wa: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    // Stays out of the way of the full-screen story
    const on = () => { const story = document.querySelector('.story, .trio, .banner'); setShow(story ? story.getBoundingClientRect().bottom < innerHeight * 0.5 : scrollY > innerHeight * 0.8); };
    on(); addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  return (
    <>
      <a className={`speak${show ? ' show' : ''}`} href={phone ? 'tel:' + phone.split(/[/,]/)[0].replace(/\s/g, '') : '/contact'}>
        <span className="speak-dot" />Speak to us
      </a>
      {wa && <a className="wa-float" href={`https://wa.me/${wa}`} target="_blank" rel="noopener" aria-label="Chat on WhatsApp"><WhatsAppIcon /></a>}
    </>
  );
}

/** Link to the page with the right form for this visitor. */
export function TabLink({ tab, className, style, children }: { tab: 'sell' | 'buy' | 'contact'; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return <Link className={className} style={style} href={tab === 'sell' ? '/sell' : `/contact?for=${tab}`}>{children}</Link>;
}
