'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

const EVERY = 4000;

/**
 * Brings an open page up to date when the office saves a change. Only the parts that changed are replaced:
 * the scroll position, filters and half-filled forms stay. `version` is what the page on the screen was made from.
 */
export default function LiveUpdates({ version }: { version: string }) {
  const router = useRouter();
  const shown = useRef(version);
  useEffect(() => { shown.current = version; }, [version]);
  useEffect(() => {
    let busy = false;
    const look = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const res = await fetch('/api/public/version', { cache: 'no-cache' });
        if (res.ok && (await res.json()).version !== shown.current) router.refresh();
      } catch { /* no connection: the next look tries again */ }
      busy = false;
    };
    const t = setInterval(look, EVERY);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, [router]);
  return null;
}
