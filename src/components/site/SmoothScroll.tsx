'use client';
import Lenis from 'lenis';
import { useEffect } from 'react';
import { useReducedMotion } from '@/lib/client/motion';

let lenis: Lenis | null = null;

/** Scrolls to a position or element, gliding when smooth scrolling is on. */
export function glideTo(target: number | HTMLElement, seconds = 1.6) {
  if (!lenis) { if (typeof target === 'number') scrollTo({ top: target }); else target.scrollIntoView(); return; }
  lenis.scrollTo(target, { duration: seconds, ...(seconds > 5 && { easing: (t: number) => t }) });
}

/** Turns mouse-wheel steps into one continuous glide. Touch screens keep their own feel. */
export default function SmoothScroll() {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const l = new Lenis({ autoRaf: true, respectReducedMotion: false, lerp: 0.1, stopInertiaOnNavigate: true });
    lenis = l;
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[href*="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || a.pathname !== location.pathname || a.hash.length < 2) return;
      const el = document.getElementById(a.hash.slice(1)); if (!el) return;
      e.preventDefault(); if (location.hash !== a.hash) history.pushState(null, '', a.hash); glideTo(el);
    };
    document.addEventListener('click', click);
    return () => { document.removeEventListener('click', click); l.destroy(); if (lenis === l) lenis = null; };
  }, [reduced]);
  return null;
}
