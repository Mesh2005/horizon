'use client';
// Opening the system always asks for the username and password. A login belongs to the open Horizon tabs: once they are all closed,
// the next visit starts at the login screen, even in browsers that keep their cookies. A second tab beside an open one shares its login.
const KEY = 'hz_open', FRESH = 30 * 60_000, WAIT = 300;
let channel: BroadcastChannel | null = null, timer = 0;

const seen = () => { try { return Date.now() - Number(sessionStorage.getItem(KEY) || 0) < FRESH; } catch { return false; } };
const touch = () => { try { sessionStorage.setItem(KEY, String(Date.now())); } catch { /* storage is blocked: a reload asks again */ } };

/** Call after a login, and when this tab turns out to be logged in. */
export function loggedInHere() {
  touch();
  if (timer) return;
  timer = window.setInterval(touch, 30_000);
  addEventListener('pagehide', touch);
  if ('BroadcastChannel' in window) { channel = new BroadcastChannel('hz-login'); channel.onmessage = (e) => { if (e.data === 'anyone?') channel?.postMessage('yes'); }; }
}
/** Call when this tab is logged out. */
export function loggedOutHere() {
  clearInterval(timer); timer = 0; channel?.close(); channel = null;
  removeEventListener('pagehide', touch);
  try { sessionStorage.removeItem(KEY); } catch { /* nothing was kept */ }
}

const askTabs = () => new Promise<boolean>((done) => {
  if (!('BroadcastChannel' in window)) return done(false);
  const c = new BroadcastChannel('hz-login'), end = (yes: boolean) => { clearTimeout(t); c.close(); done(yes); };
  const t = setTimeout(() => end(false), WAIT);
  c.onmessage = (e) => { if (e.data === 'yes') end(true); };
  c.postMessage('anyone?');
});

let first: Promise<boolean> | null = null;
/** Once per page load: may this tab use the login it finds? If not, that login is ended on the server. */
export const mayStay = () => (first ??= (async () => {
  if (seen() || await askTabs()) { loggedInHere(); return true; }
  await fetch('/api/logout', { method: 'POST', headers: { 'X-Requested-With': 'horizon' } }).catch(() => {});
  return false;
})());
