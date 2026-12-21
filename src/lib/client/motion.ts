'use client';
// Animations follow the visitor's system setting until they choose for themselves with "Play animations".
// The answer lives in <html data-motion>, so CSS and the 3D scenes always agree.
import { useSyncExternalStore } from 'react';

const EVENT = 'hz-motion';
export const isReduced = () => document.documentElement.dataset.motion === 'reduced';

export function setMotion(value: 'full' | 'reduced') {
  document.documentElement.dataset.motion = value;
  try { localStorage.setItem('hz.motion', value); } catch { /* private browsing: lasts until the tab closes */ }
  dispatchEvent(new Event(EVENT));
}
const subscribe = (cb: () => void) => { addEventListener(EVENT, cb); return () => removeEventListener(EVENT, cb); };
export const useReducedMotion = () => useSyncExternalStore(subscribe, isReduced, () => false);
