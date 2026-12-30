// Shows the alerts that Horizon sends while the office system is closed. It keeps nothing and does not touch the pages.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch (err) { /* shown without details */ }
  e.waitUntil(self.registration.showNotification(m.title || 'Horizon', { body: m.body || 'Something new in Horizon.', tag: m.tag, renotify: Boolean(m.tag), icon: '/brand/icon-192.png', badge: '/brand/icon-192.png', data: { url: m.url } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = String((e.notification.data && e.notification.data.url) || '/admin'), to = url.startsWith('/admin') ? url : '/admin';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (open) => {
    const w = open.find((c) => new URL(c.url).pathname.startsWith('/admin'));
    if (!w) return self.clients.openWindow(to);
    await w.focus();
    return new URL(w.url).pathname === to ? undefined : w.navigate(to).catch(() => {});
  }));
});
