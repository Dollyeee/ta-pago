/* Service worker do web app: só notificações (Web Push). Não guarda nada em cache,
   então cada abertura sempre pega a versão mais nova do site. */
/* eslint-env serviceworker */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const scope = self.registration.scope;
  // No iPhone toda mensagem precisa virar notificação visível, senão o Safari cancela a assinatura
  event.waitUntil(
    self.registration.showNotification(data.title || 'Tá Pago', {
      body: data.body || '',
      icon: scope + 'icon-192.png',
      badge: scope + 'badge-96.png',
      data: { url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/' },
    })
  );
});

// Tocou na notificação: abre a tela certa (usa a janela aberta, se tiver)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || '/';
  const scope = self.registration.scope;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        if (client.url.startsWith(scope)) {
          client.postMessage({ type: 'open', url: path });
          if ('focus' in client) await client.focus();
          return;
        }
      }
      await self.clients.openWindow(scope + '?__p=' + encodeURIComponent(path));
    })()
  );
});
