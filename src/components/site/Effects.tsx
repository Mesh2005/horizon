'use client';
// Small interactive touches for the homepage.
import { useEffect, useRef, useState } from 'react';
import { isReduced } from '@/lib/client/motion';
import { useSite } from './SiteProvider';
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

/** Cards marked data-tilt lean towards the cursor in 3D, with a soft light following it. */
export function Tilt() {
  useEffect(() => {
    let cur: HTMLElement | null = null;
    const move = (e: PointerEvent) => {
      const el = e.pointerType === 'mouse' ? (e.target as Element).closest<HTMLElement>('[data-tilt]') : null;
      if (cur && cur !== el) cur.style.rotate = '';
      cur = el;
      if (!el) return;
      const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      el.style.setProperty('--mx', `${x}px`); el.style.setProperty('--my', `${y}px`);
      if (isReduced()) return;
      const dx = x / r.width - 0.5, dy = y / r.height - 0.5;
      el.style.rotate = `${(-dy).toFixed(3)} ${(dx || 0.001).toFixed(3)} 0 ${(Math.hypot(dx, dy) * 13).toFixed(2)}deg`;
    };
    document.addEventListener('pointermove', move, { passive: true });
    return () => document.removeEventListener('pointermove', move);
  }, []);
  return null;
}

/** "Speak to us" (after scrolling past the opening) and the WhatsApp bubble. */
export function FloatingButtons({ phone, wa, home = true }: { phone: string; wa: string; home?: boolean }) {
  const [show, setShow] = useState(false);
  const site = useSite();
  useEffect(() => {
    // Stays out of the way of the full-screen story
    const on = () => { const story = document.querySelector('.story'); setShow(story ? story.getBoundingClientRect().bottom < innerHeight * 0.5 : scrollY > innerHeight * 0.8); };
    on(); addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  return (
    <>
      <a className={`speak${show ? ' show' : ''}`} href={phone ? 'tel:' + phone.split(/[/,]/)[0].replace(/\s/g, '') : home ? '#contact' : '/#contact'}
        onClick={() => { if (!phone) site?.setTab('contact'); }}>
        <span className="speak-dot" />Speak to us
      </a>
      {wa && <a className="wa-float" href={`https://wa.me/${wa}`} target="_blank" rel="noopener" aria-label="Chat on WhatsApp"><WhatsAppIcon /></a>}
    </>
  );
}

/** Link to the selling page, or to the form at the bottom of the home page with the right tab open. */
export function TabLink({ tab, className, style, children }: { tab: 'sell' | 'buy' | 'contact'; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const site = useSite();
  return <a className={className} style={style} href={tab === 'sell' ? '/sell' : '#contact'} onClick={() => site?.setTab(tab)}>{children}</a>;
}
