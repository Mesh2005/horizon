'use client';
import { setMotion, useReducedMotion } from '@/lib/client/motion';

/** Lets every visitor stop the movement on the website, or start it again. */
export default function MotionToggle() {
  const off = useReducedMotion();
  return <button type="button" className="motion-toggle" onClick={() => setMotion(off ? 'full' : 'reduced')}>{off ? 'Play animations' : 'Stop animations'}</button>;
}
