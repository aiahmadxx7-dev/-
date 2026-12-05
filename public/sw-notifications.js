/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Service Worker Notification, Web Push & Smartwatch Bridge for Injaz
 * Supports Garmin (Fenix 7 / Epix / Venu via Garmin Connect), Apple Watch,
 * Wear OS / Galaxy Watch, and Huawei Watch.
 * NOTE: Intentionally contains NO fetch handler so it never interferes with Vite dev modules.
 */

const LEGACY_RUNTIME_CACHES = [
  'injaz-hashed-assets-v1',
  'injaz-pages-v1',
];

self.addEventListener('install', () => {
  if (typeof self.skipWaiting === 'function') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => LEGACY_RUNTIME_CACHES.includes(key))
              .map((key) => caches.delete(key))
          )
        )
        .catch(() => undefined),
      self.clients && typeof self.clients.claim === 'function'
        ? self.clients.claim().catch(() => undefined)
        : Promise.resolve(),
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification && event.notification.data && event.notification.data.url) ||
    '/?tab=attendance';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            if ('navigate' in client && typeof client.navigate === 'function') {
              try {
                const current = new URL(client.url);
                const desired = new URL(targetUrl, self.location.origin);
                if (current.pathname !== desired.pathname || current.search !== desired.search) {
                  client.navigate(desired.href).catch(() => {});
                }
              } catch {
                // Ignore URL parsing errors
              }
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;

  if (data.type === 'PING_WATCH_SW') {
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({ ok: true, version: 2 });
    }
    return;
  }

  if (data.type !== 'SCHEDULE_WATCH_NOTIFICATION') return;

  const delayMs = Math.max(1000, Math.min(60000, Number(data.delayMs) || 15000));
  const title = typeof data.title === 'string' ? data.title : 'تنبيه بصمة · إنجاز';
  const options = {
    body: typeof data.body === 'string' ? data.body : '',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: typeof data.tag === 'string' ? data.tag : `injaz-watch-${Date.now()}`,
    renotify: true,
    silent: false,
    requireInteraction: data.urgent !== false,
    vibrate: Array.isArray(data.vibrate) ? data.vibrate : [350, 110, 350, 110, 480],
    dir: data.dir === 'ltr' ? 'ltr' : 'rtl',
    lang: data.lang === 'en' ? 'en' : 'ar',
    timestamp: Date.now() + delayMs,
    data: { url: typeof data.url === 'string' ? data.url : '/?tab=attendance' },
  };

  event.waitUntil(
    new Promise((resolve) => {
      setTimeout(() => {
        self.registration
          .showNotification(title, options)
          .catch(() => {})
          .finally(() => resolve());
      }, delayMs);
    })
  );
});

self.addEventListener('push', (event) => {
  let payload = {
    title: '⌚ تنبيه بصمة · إنجاز',
    body: 'يرجى مراجعة موعد البصمة الآن',
    url: '/?tab=attendance',
    tag: `injaz-push-${Date.now()}`,
    urgent: true,
    dir: 'rtl',
    lang: 'ar',
    vibrate: [350, 110, 350, 110, 480],
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    try {
      if (event.data) payload.body = event.data.text();
    } catch {
      // Fallback to default payload
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: payload.tag || `injaz-push-${Date.now()}`,
      renotify: true,
      silent: false,
      requireInteraction: payload.urgent !== false,
      vibrate: Array.isArray(payload.vibrate) ? payload.vibrate : [350, 110, 350, 110, 480],
      dir: payload.dir === 'ltr' ? 'ltr' : 'rtl',
      lang: payload.lang === 'en' ? 'en' : 'ar',
      timestamp: Date.now(),
      data: { url: payload.url || '/?tab=attendance' },
    })
  );
});
