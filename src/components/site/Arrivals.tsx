'use client';
import { useEffect } from 'react';

/**
 * Marks every section of the home page with `here` once its top has reached the middle of the screen, which is when the
 * leaf in front of it opens. The movements themselves are in site-motion.css, under "What moves when a section arrives".
 */
export default function Arrivals() {
  useEffect(() => {
    const io = new IntersectionObserver((list) => {
      for (const e of list) if (e.isIntersecting) { e.target.classList.add('here'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -42% 0px' });
    document.querySelectorAll('main > section[id]:not(.story)').forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);
  return null;
}
