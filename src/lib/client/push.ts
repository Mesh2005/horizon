'use client';
// Turning phone alerts on and off for this device.
import { api } from './api';

const has = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iPhone = () => /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const installed = () => matchMedia('(display-mode: standalone)').matches;
export type PushState = 'on' | 'off' | 'blocked' | 'install' | 'none';

const current = async () => (await (await navigator.serviceWorker.getRegistration('/admin/'))?.pushManager.getSubscription()) ?? null;
const remember = (on: boolean) => { try { if (on) localStorage.setItem('hz.push', '1'); else localStorage.removeItem('hz.push'); } catch { /* only used to avoid showing a message twice */ } };
/** Alerts arrive by push here, so the open page does not show the same one again. */
export const pushIsOn = () => { try { return localStorage.getItem('hz.push') === '1'; } catch { return false; } };

export async function pushState(): Promise<PushState> {
  if (!has()) return iPhone() && !installed() ? 'install' : 'none';
  if (Notification.permission === 'denied') return 'blocked';
  const s = Notification.permission === 'granted' ? await current() : null;
  const on = !!s && (await api<{ on: boolean }>(`/api/push?at=${encodeURIComponent(s.endpoint)}`)).on;
  remember(on);
  return on ? 'on' : 'off';
}
export async function turnOn(): Promise<PushState> {
  if (await Notification.requestPermission() !== 'granted') return Notification.permission === 'denied' ? 'blocked' : 'off';
  await navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin/' });
  const reg = (await navigator.serviceWorker.getRegistration('/admin/'))!;
  if (!reg.active) await new Promise<void>((done) => { const w = reg.installing ?? reg.waiting; if (!w) return done(); w.addEventListener('statechange', () => { if (w.state === 'activated') done(); }); });
  const { key } = await api<{ key: string }>('/api/push');
  const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  let s = await reg.pushManager.getSubscription();
  if (s) await s.unsubscribe(); // from another person on this device, or from an old key
  s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  await api('/api/push', { method: 'POST', body: { sub: s.toJSON() } });
  remember(true);
  return 'on';
}
export async function turnOff(): Promise<PushState> {
  const s = await current();
  if (s) { await api('/api/push', { method: 'DELETE', body: { endpoint: s.endpoint } }); await s.unsubscribe(); }
  remember(false);
  return 'off';
}
