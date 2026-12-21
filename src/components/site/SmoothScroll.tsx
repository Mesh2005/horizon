'use client';
import Lenis from 'lenis';
import { useEffect } from 'react';
import { useReducedMotion } from '@/lib/client/motion';

let lenis: Lenis | null = null;

/** Scrolls to a position or element, gliding when smooth scrolling is on. */
export function glideTo(target: number | HTMLElement) {
  if (lenis) lenis.scrollTo(target, { duration: 1.4, offset: typeof target === 'number' ? 0 : -84 });
  else if (typeof target === 'number') scrollTo({ top: target });
  else target.scrollIntoView();
}

/** Turns mouse-wheel steps into one continuous glide. Touch screens keep their own feel. */
export default function SmoothScroll() {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const l = new Lenis({ autoRaf: true, respectReducedMotion: false, lerp: 0.11, anchors: { offset: -84 }, stopInertiaOnNavigate: true });
    lenis = l;
    return () => { l.destroy(); if (lenis === l) lenis = null; };
  }, [reduced]);
  return null;
}
