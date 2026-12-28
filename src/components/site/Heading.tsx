'use client';
import { useEffect, useRef, type CSSProperties } from 'react';

/** A section heading whose words rise into place once it is well inside the screen. */
export default function Heading({ children }: { children: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('in'); io.disconnect(); } }, { rootMargin: '0px 0px -22% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <h2 ref={ref} className="rise">
      {children.split(' ').map((w, i) => <span key={i}><i style={{ '--w': i } as CSSProperties}>{w}</i>{' '}</span>)}
    </h2>
  );
}
