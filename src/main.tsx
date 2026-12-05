import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ChunkErrorBoundary } from './components/ChunkErrorBoundary.tsx';
import { purgeStaleAppCaches, recoverFromStaleChunkReload } from './utils/lazyWithRetry.ts';
import {
  cleanupAutoUpdateUrlParam,
  reloadAppBypassingCache,
  wasAutoUpdateReloadRecent,
} from './utils/appUpdate.ts';
import { LanguageProvider } from './i18n/LanguageContext.tsx';
import './index.css';

// Strip any cache-busting query param left by an automatic app update reload
cleanupAutoUpdateUrlParam();

// Recover automatically if Vite encounters a stale dynamic chunk after deployment/restart
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    void recoverFromStaleChunkReload();
  });
}

createRoot(document.getElementById('root')!).render(
  <ChunkErrorBoundary>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </ChunkErrorBoundary>
);

// Register Service Worker ONLY in production builds so dev Vite modules are never intercepted
if (typeof window !== 'undefined' && import.meta.env.PROD) {
  const hadControllerOnBoot = Boolean(
    'serviceWorker' in navigator && navigator.serviceWorker.controller
  );

  // When a newer Service Worker replaces an older one on an existing user's device,
  // reload once cleanly bypassing cache so the page immediately runs the latest HTML & JS.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadControllerOnBoot) return;
      if (wasAutoUpdateReloadRecent(15_000)) return;
      reloadAppBypassingCache('sw');
    });
  }

  const startSw = () => {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;

        const checkSwUpdate = () => {
          if (navigator.onLine === false) return;
          void registration.update().catch(() => undefined);
        };

        // Immediately activate any waiting Service Worker
        if (registration.waiting && navigator.serviceWorker.controller) {
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              installing.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });

        checkSwUpdate();

        // Check for updated SW when user returns from background, reconnects, or periodically
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkSwUpdate();
          }
        });
        window.addEventListener('online', checkSwUpdate);
        window.addEventListener('pageshow', (event) => {
          if (event.persisted) checkSwUpdate();
        });
        window.setInterval(() => {
          if (document.visibilityState === 'visible') {
            checkSwUpdate();
          }
        }, 180_000);
      },
      onRegisterError() {
        void purgeStaleAppCaches();
      },
    });
  };
  if (document.readyState === 'complete') {
    window.setTimeout(startSw, 300);
  } else {
    window.addEventListener('load', () => window.setTimeout(startSw, 300), { once: true });
  }
} else if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  // In non-production builds, register ONLY the lightweight notification/push worker
  // (/sw-notifications.js has zero fetch handlers so Vite modules are never intercepted)
  const registerNotificationSw = () => {
    navigator.serviceWorker
      .register('/sw-notifications.js', { scope: '/' })
      .catch(() => undefined);
  };
  if (document.readyState === 'complete') {
    window.setTimeout(registerNotificationSw, 300);
  } else {
    window.addEventListener('load', () => window.setTimeout(registerNotificationSw, 300), {
      once: true,
    });
  }
}
