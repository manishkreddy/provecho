// Push-only service worker for Provecho alerts (Firebase Cloud Messaging web push).
// Registered with scope /push/ so it never controls or caches site pages.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function safeLink(link) {
  try {
    const url = new URL(link || '/notifications', self.location.origin);
    return url.origin === self.location.origin ? url.href : self.location.origin + '/notifications';
  } catch (e) {
    return self.location.origin + '/notifications';
  }
}

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = {};
  }
  const note = payload.notification || {};
  const data = payload.data || {};
  const link = safeLink((payload.fcmOptions && payload.fcmOptions.link) || data.link);
  event.waitUntil(
    self.registration.showNotification(note.title || 'Provecho', {
      body: note.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: payload.fcmMessageId || undefined,
      data: { link },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = safeLink(event.notification.data && event.notification.data.link);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
          return client.focus().then((c) => (c && 'navigate' in c ? c.navigate(link) : c));
        }
      }
      return self.clients.openWindow(link);
    }),
  );
});
