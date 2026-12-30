// Lets the field app work without internet. The screens and the last answers of the server are kept on the phone and used only
// when the server cannot be reached. The answers are removed at logout. Visits that wait are not here: see lib/client/outbox.ts.
const CACHE = 'horizon-field-v4', DATA = 'horizon-field-data';
const PAGES = ['/field', '/field/land', '/field/visit', '/field/mine', '/field/new'];
const SHELL = ['/field', '/brand/horizon-mark.svg', '/brand/horizon-logo.svg'];
// What every screen starts with. Asked for once more by "keep", because the first visit loads them before this file is running.
const BASICS = ['/api/me', '/api/lists', '/api/lands', '/api/tasks', '/api/visits?mine=1'];
const ANSWERS = /^\/api\/(me|lists|tasks|visits|lands|lands\/\d+)$/;

/** Every page with the scripts and styles it needs, so a page that was never opened still works. */
async function keep() {
  await Promise.all(BASICS.map((u) => answer(new Request(u, { headers: { 'X-Requested-With': 'horizon' }, cache: 'no-store' })).catch(() => {})));
  const c = await caches.open(CACHE);
  for (const page of PAGES) {
    const res = await fetch(page).catch(() => null);
    if (!res || !res.ok) return;
    const html = await res.clone().text();
    await c.put(page, res);
    const files = [...new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+\.(?:js|css|woff2)[^"'\\\s)<>]*/g) || [])];
    await Promise.all(files.map(async (f) => { if (!(await c.match(f))) { const r = await fetch(f).catch(() => null); if (r && r.ok) await c.put(f, r); } }));
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('horizon-field-v') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'keep') e.waitUntil(keep()); });

/** Who owns a land is never kept on the phone. */
const private_ = (k, v) => (k.startsWith('owner_') ? null : k === 'activity' ? [] : v);

async function answer(req) {
  try {
    const res = await fetch(req);
    if (res.ok) res.clone().json().then(async (d) => (await caches.open(DATA)).put(req.url, new Response(JSON.stringify(d, private_), { headers: { 'Content-Type': 'application/json' } }))).catch(() => {});
    if (res.status === 401) await caches.delete(DATA);
    return res;
  } catch (e) { const old = await (await caches.open(DATA)).match(req.url); if (old) return old; throw e; }
}
async function page(req, url) {
  try {
    const res = await fetch(req);
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req.mode === 'navigate' ? url.pathname : req, copy)); }
    return res;
  } catch (e) {
    const c = await caches.open(CACHE);
    if (req.mode === 'navigate') return (await c.match(url.pathname)) || (await c.match('/field')) || Response.error();
    const old = !url.searchParams.has('_rsc') && await c.match(req);
    if (old) return old;
    throw e; // Next then opens the whole page instead, which is kept above
  }
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/media/')) return;
  if (url.pathname.startsWith('/api/')) { if (ANSWERS.test(url.pathname)) e.respondWith(answer(e.request)); return; }
  e.respondWith(page(e.request, url));
});
