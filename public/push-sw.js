// Pushmeldingen in de service worker (wordt door Workbox geladen via importScripts, zie vite.config.ts).
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Recepkes', {
      body: data.body || '',
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      tag: data.tag || undefined,
      renotify: !!data.tag,
      data: { url: data.url || '#/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '#/', self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const win = wins.find((c) => c.url.startsWith(self.registration.scope));
      if (win) {
        await win.focus();
        // HashRouter: alleen de hash wisselen, de app laadt niet opnieuw
        win.postMessage({ type: 'recepkes-open', url: target });
        return;
      }
      await self.clients.openWindow(target);
    })(),
  );
});
