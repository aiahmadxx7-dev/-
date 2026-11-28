/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  APP_OFFICIAL_WEB_URL,
  APP_RELEASE_DATE,
  APP_RELEASE_TAG,
  APP_UPDATE_HIGHLIGHTS,
  APP_VERSION,
} from './appVersion.ts';
import {
  getOfficialWebUrl,
  syncOfficialWebUrlFromServerInfo,
} from './appLinks.ts';

export const LAST_VERSION_STORAGE_KEY = 'injaz_app_installed_version_v1';
export const LAST_UPDATE_AT_STORAGE_KEY = 'injaz_app_last_updated_at_v1';

export interface ServerAppVersionInfo {
  version: string;
  releaseTag: string;
  releaseDate: string;
  serverStartedAt?: string;
  officialWebUrl: string;
  defaultOfficialWebUrl?: string;
  isCustomOfficialWebUrl?: boolean;
  devUrl?: string;
  highlights: string;
  online: boolean;
}

export interface AppUpdateExecutionResult {
  ok: boolean;
  version: string;
  releaseTag: string;
  hasNewVersion: boolean;
  clearedCachesCount: number;
  swUpdated: boolean;
  cloudSynced: boolean;
  offline: boolean;
  shouldReload: boolean;
  message: string;
}

export async function fetchServerAppVersion(): Promise<ServerAppVersionInfo> {
  try {
    const res = await fetch(`/api/app/version?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const version = typeof data?.version === 'string' && data.version ? data.version : APP_VERSION;
    const rawOfficialUrl =
      typeof data?.officialWebUrl === 'string' && data.officialWebUrl
        ? data.officialWebUrl
        : APP_OFFICIAL_WEB_URL;
    const syncedUrl = syncOfficialWebUrlFromServerInfo(
      rawOfficialUrl,
      typeof data?.isCustomOfficialWebUrl === 'boolean' ? data.isCustomOfficialWebUrl : undefined
    );

    return {
      version,
      releaseTag: typeof data?.releaseTag === 'string' && data.releaseTag ? data.releaseTag : `v${version}`,
      releaseDate:
        typeof data?.releaseDate === 'string' && data.releaseDate ? data.releaseDate : APP_RELEASE_DATE,
      serverStartedAt: typeof data?.serverStartedAt === 'string' ? data.serverStartedAt : undefined,
      officialWebUrl: syncedUrl,
      defaultOfficialWebUrl:
        typeof data?.defaultOfficialWebUrl === 'string' && data.defaultOfficialWebUrl
          ? data.defaultOfficialWebUrl
          : APP_OFFICIAL_WEB_URL,
      isCustomOfficialWebUrl: Boolean(data?.isCustomOfficialWebUrl),
      devUrl: typeof data?.devUrl === 'string' ? data.devUrl : undefined,
      highlights:
        typeof data?.highlights === 'string' && data.highlights
          ? data.highlights
          : APP_UPDATE_HIGHLIGHTS,
      online: true,
    };
  } catch {
    return {
      version: APP_VERSION,
      releaseTag: APP_RELEASE_TAG,
      releaseDate: APP_RELEASE_DATE,
      officialWebUrl: getOfficialWebUrl(),
      defaultOfficialWebUrl: APP_OFFICIAL_WEB_URL,
      highlights: APP_UPDATE_HIGHLIGHTS,
      online: false,
    };
  }
}

export function getInstalledAppVersion(): string {
  try {
    return localStorage.getItem(LAST_VERSION_STORAGE_KEY) || APP_VERSION;
  } catch {
    return APP_VERSION;
  }
}

export function getLastAppUpdateTimestamp(): string | null {
  try {
    return localStorage.getItem(LAST_UPDATE_AT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function purgeBrowserAppCaches(): Promise<number> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return 0;
  }
  try {
    const keys = await window.caches.keys();
    if (!keys.length) return 0;
    const results = await Promise.all(keys.map((key) => window.caches.delete(key)));
    return results.filter(Boolean).length;
  } catch {
    return 0;
  }
}

export async function updateActiveServiceWorkers(): Promise<{
  updated: boolean;
  hadWaiting: boolean;
}> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { updated: false, hadWaiting: false };
  }

  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    if (!registrations.length) {
      return { updated: false, hadWaiting: false };
    }

    let hadWaiting = false;
    await Promise.all(
      registrations.map(async (reg) => {
        try {
          await reg.update();
          if (reg.waiting) {
            hadWaiting = true;
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
        } catch {
          // Ignore individual SW registration update errors
        }
      })
    );

    return { updated: true, hadWaiting };
  } catch {
    return { updated: false, hadWaiting: false };
  }
}

export async function performFullAppUpdate(options?: {
  onRefreshLocalData?: () => void;
  onSyncCloud?: () => Promise<void> | void;
  forceReloadOnSuccess?: boolean;
}): Promise<AppUpdateExecutionResult> {
  const previousVersion = getInstalledAppVersion();
  const forceReloadOnSuccess = options?.forceReloadOnSuccess ?? true;

  // 1. Immediate local data refresh
  try {
    options?.onRefreshLocalData?.();
  } catch {
    // Non-fatal
  }

  // 2. Check server version without cache
  const serverInfo = await fetchServerAppVersion();

  // 3. Optional cloud snapshot sync
  let cloudSynced = false;
  if (serverInfo.online && options?.onSyncCloud) {
    try {
      await options.onSyncCloud();
      cloudSynced = true;
    } catch {
      cloudSynced = false;
    }
  }

  // 4. Purge stale CacheStorage entries & refresh SW registrations
  const [clearedCachesCount, swResult] = await Promise.all([
    purgeBrowserAppCaches(),
    updateActiveServiceWorkers(),
  ]);

  const hasNewVersion =
    serverInfo.version !== previousVersion ||
    serverInfo.version !== APP_VERSION ||
    swResult.hadWaiting;

  try {
    localStorage.setItem(LAST_VERSION_STORAGE_KEY, serverInfo.version);
    localStorage.setItem(LAST_UPDATE_AT_STORAGE_KEY, new Date().toISOString());
  } catch {
    // Ignore storage quota errors
  }

  const offline = !serverInfo.online;
  const shouldReload = !offline && (forceReloadOnSuccess || hasNewVersion || clearedCachesCount > 0);

  let message = '';
  if (offline) {
    message = `تم تحديث البيانات المحلية وتفريغ الكاش (${serverInfo.releaseTag}) — وضع عدم الاتصال.`;
  } else if (hasNewVersion) {
    message = `تم اكتشاف وتفعيل الإصدار الأحدث ${serverInfo.releaseTag} ومسح ${clearedCachesCount} من ملفات الكاش، جاري إعادة التحميل...`;
  } else if (clearedCachesCount > 0) {
    message = `تم تفريغ ذاكرة الكاش (${clearedCachesCount}) ومزامنة النظام على الإصدار ${serverInfo.releaseTag}، جاري تحديث الواجهة...`;
  } else {
    message = `أنت على أحدث إصدار معتمد (${serverInfo.releaseTag}) وتمت مزامنة البيانات وتحديث الجلسة بنجاح.`;
  }

  return {
    ok: true,
    version: serverInfo.version,
    releaseTag: serverInfo.releaseTag,
    hasNewVersion,
    clearedCachesCount,
    swUpdated: swResult.updated,
    cloudSynced,
    offline,
    shouldReload,
    message,
  };
}
