'use client';
import Lenis from 'lenis';
import { useEffect } from 'react';
import { useReducedMotion } from '@/lib/client/motion';

let lenis: Lenis | null = null, trips = 0;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** True while a link is taking the visitor to another part of the page. */
export const isGliding = () => trips > 0;

/** Scrolls to a position or element, gliding when smooth scrolling is on. `quiet` moves only finish what the visitor started. */
export function glideTo(target: number | HTMLElement, seconds = 1.6, quiet = false) {
  if (!lenis) { if (typeof target === 'number') scrollTo({ top: target }); else target.scrollIntoView(); return; }
  if (quiet) { lenis.scrollTo(target, { duration: seconds, easing: easeOut }); return; }
  // The leaves between the sections stay away on a trip across the page, or they would flash past
  const leaves = seconds <= 5, end = () => { if (--trips <= 0) { trips = 0; document.documentElement.classList.remove('gliding'); } };
  trips++; if (leaves) document.documentElement.classList.add('gliding');
  let over = false; const once = () => { if (!over) { over = true; end(); } };
  lenis.scrollTo(target, { duration: seconds, ...(seconds > 5 && { easing: (t: number) => t }), onComplete: once });
  setTimeout(once, seconds * 1000 + 200); // also when the visitor takes over halfway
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
