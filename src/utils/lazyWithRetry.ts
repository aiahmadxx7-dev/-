/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

const RELOAD_GUARD_KEY = 'injaz_chunk_reload_guard_ts';

export function isDynamicImportFetchError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('failed to load module script') ||
    msg.includes('loading chunk') ||
    msg.includes('mime type') ||
    msg.includes('text/html') ||
    msg.includes('unable to preload') ||
    msg.includes('load failed')
  );
}

export async function purgeStaleAppCaches(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // Ignore CacheStorage errors
  }

  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map(async (reg) => {
          try {
            await reg.update();
            if (reg.waiting) {
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
          } catch {
            // Ignore individual SW update errors
          }
        })
      );
    }
  } catch {
    // Ignore SW errors
  }
}

export async function recoverFromStaleChunkReload(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const lastReload = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    const now = Date.now();
    if (!lastReload || now - lastReload > 15_000) {
      sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
      await purgeStaleAppCaches();
      window.location.reload();
      return true;
    }
  } catch {
    // Ignore sessionStorage errors and surface to ErrorBoundary
  }
  return false;
}

async function loadModuleWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  options: { allowReload?: boolean } = {}
): Promise<{ default: T }> {
  const allowReload = options.allowReload ?? true;
  const delays = [350, 900];
  let lastError: unknown;

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await importer();
    } catch (err) {
      lastError = err;
      if (attempt < delays.length && isDynamicImportFetchError(err)) {
        await new Promise((resolve) => window.setTimeout(resolve, delays[attempt]));
        continue;
      }
      break;
    }
  }

  if (allowReload && typeof window !== 'undefined' && isDynamicImportFetchError(lastError)) {
    const didReload = await recoverFromStaleChunkReload();
    if (didReload) {
      return await new Promise<{ default: T }>(() => {});
    }
  }

  throw lastError;
}

/**
 * Resilient React.lazy wrapper that retries transient dynamic import failures
 * (such as dev server restarts or stale cached chunks) and performs at most one
 * cache-purged page reload when a stale bundle is detected.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(() => loadModuleWithRetry(importer, { allowReload: true }));
}

export interface PreloadableViewHandle<T extends React.ComponentType<any> = React.ComponentType<any>> {
  Component: React.FC<React.ComponentProps<T>>;
  preload: () => Promise<void>;
  isLoaded: () => boolean;
}

/**
 * Preloadable lazy view that caches the resolved React component synchronously
 * once loaded, completely eliminating React.lazy Promise throws and Suspense
 * spinner flashes on first visit after preloading.
 *
 * Also recreates the internal React.lazy wrapper after any failure so a failed
 * background preload NEVER permanently locks a tab into a rejected state.
 */
export function createPreloadableView<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): PreloadableViewHandle<T> {
  let Resolved: T | null = null;
  let inFlight: Promise<{ default: T }> | null = null;

  const load = (allowReload: boolean): Promise<{ default: T }> => {
    if (Resolved) {
      return Promise.resolve({ default: Resolved });
    }
    if (!inFlight) {
      inFlight = loadModuleWithRetry(importer, { allowReload })
        .then((mod) => {
          Resolved = mod.default;
          return mod;
        })
        .catch((err) => {
          inFlight = null;
          LazyFallback = React.lazy(() => load(true));
          throw err;
        });
    }
    return inFlight;
  };

  let LazyFallback = React.lazy(() => load(true));

  const PreloadableComponent: React.FC<React.ComponentProps<T>> = (props) => {
    if (Resolved) {
      return React.createElement(Resolved, props);
    }
    return React.createElement(LazyFallback, props);
  };

  return {
    Component: PreloadableComponent,
    preload: () =>
      load(false)
        .then(() => undefined)
        .catch(() => undefined),
    isLoaded: () => Resolved !== null,
  };
}
