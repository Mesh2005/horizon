'use client';
import { useEffect } from 'react';

/** Counts a look at this property, once per visit. */
export default function CountView({ code }: { code: string }) {
  useEffect(() => {
    const key = 'hz.seen.' + code;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch { /* private window */ }
    fetch('/api/public/views', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'horizon' }, body: JSON.stringify({ code }), keepalive: true }).catch(() => {});
  }, [code]);
  return null;
}
