'use client';
import { setMotion, useReducedMotion } from '@/lib/client/motion';

/** Shown only when the device asks for less movement: lets the visitor switch the animations on. */
export default function PlayMotion({ className = 'play-motion' }: { className?: string }) {
  if (!useReducedMotion()) return null;
  return (
    <button type="button" className={className} onClick={() => setMotion('full')}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>Play animations
    </button>
  );
}
