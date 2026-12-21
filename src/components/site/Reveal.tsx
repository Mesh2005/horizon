'use client';
import { useEffect } from 'react';

/**
 * Reveal-on-scroll fallback for browsers without CSS scroll-driven animations.
 * Watches the page for new `.reveal` elements (e.g. after filtering) and fades them in.
 */
export default function Reveal() {
  useEffect(() => {
    if (CSS.supports('animation-timeline: view()')) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    const scan = () => document.querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
  return null;
}
