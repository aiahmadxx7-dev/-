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

const AUTO_UPDATE_RELOAD_PARAM = '_app_v';
const AUTO_UPDATE_RELOAD_TS_KEY = 'injaz_auto_update_reload_ts_v2';
const AUTO_UPDATE_APPLIED_SIG_KEY = 'injaz_auto_update_applied_sig_v2';

export interface ServerAppVersionInfo {
  version: string;
  buildId?: string;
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

export interface AutoUpdateNoticeState {
  status: 'idle' | 'deferred' | 'updating';
  targetVersion?: string;
  targetReleaseTag?: string;
  applyNow: () => void;
}

export function cleanupAutoUpdateUrlParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(AUTO_UPDATE_RELOAD_PARAM)) return;
    url.searchParams.delete(AUTO_UPDATE_RELOAD_PARAM);
    const cleaned = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(window.history.state, '', cleaned);
  } catch {
    // Ignore history API restrictions
  }
}

export function wasAutoUpdateReloadRecent(cooldownMs = 15_000): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const lastTs = Number(sessionStorage.getItem(AUTO_UPDATE_RELOAD_TS_KEY) || '0');
    return Boolean(lastTs && Date.now() - lastTs < cooldownMs);
  } catch {
    return false;
  }
}

export function reloadAppBypassingCache(cacheBusterTag?: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(AUTO_UPDATE_RELOAD_TS_KEY, String(Date.now()));
  } catch {
    // Ignore sessionStorage restrictions
  }

  try {
    const url = new URL(window.location.href);
    const token = cacheBusterTag
      ? `${cacheBusterTag.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 24)}-${Date.now().toString(36)}`
      : Date.now().toString(36);
    url.searchParams.set(AUTO_UPDATE_RELOAD_PARAM, token);
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}

export function isUserActivelyEditingForm(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === 'TEXTAREA') {
    const ta = el as HTMLTextAreaElement;
    return !ta.disabled && !ta.readOnly;
  }
  if (tag === 'INPUT') {
    const input = el as HTMLInputElement;
    if (input.disabled || input.readOnly) return false;
    const type = (input.type || 'text').toLowerCase();
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'file', 'hidden'].includes(type);
  }
  return false;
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
    const buildId = typeof data?.buildId === 'string' && data.buildId ? data.buildId : undefined;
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
      buildId,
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

function buildUpdateSignature(version: string, buildId?: string): string {
  return `${version}::${buildId || ''}`;
}

function wasSignatureAlreadyApplied(signature: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = sessionStorage.getItem(AUTO_UPDATE_APPLIED_SIG_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { sig?: string; ts?: number };
    return Boolean(parsed.sig === signature && parsed.ts && Date.now() - parsed.ts < 120_000);
  } catch {
    return false;
  }
}

function markSignatureApplied(signature: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(
      AUTO_UPDATE_APPLIED_SIG_KEY,
      JSON.stringify({ sig: signature, ts: Date.now() })
    );
  } catch {
    // Ignore sessionStorage restrictions
  }
}

export async function applyAutomaticAppUpdate(target: {
  version: string;
  buildId?: string;
}): Promise<boolean> {
  const signature = buildUpdateSignature(target.version, target.buildId);
  if (wasSignatureAlreadyApplied(signature) || wasAutoUpdateReloadRecent(12_000)) {
    return false;
  }

  markSignatureApplied(signature);

  // Preserve ALL user data in localStorage — only record version metadata
  try {
    localStorage.setItem(LAST_VERSION_STORAGE_KEY, target.version);
    localStorage.setItem(LAST_UPDATE_AT_STORAGE_KEY, new Date().toISOString());
  } catch {
    // Ignore storage quota errors
  }

  await Promise.all([purgeBrowserAppCaches(), updateActiveServiceWorkers()]);
  reloadAppBypassingCache(target.buildId || target.version);
  return true;
}

export function startAutomaticAppUpdateMonitor(options?: {
  onStateChange?: (state: AutoUpdateNoticeState) => void;
  checkIntervalMs?: number;
  minCheckGapMs?: number;
  initialDelayMs?: number;
}): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  const checkIntervalMs = options?.checkIntervalMs ?? 180_000;
  const minCheckGapMs = options?.minCheckGapMs ?? 15_000;
  const initialDelayMs = options?.initialDelayMs ?? 400;

  let disposed = false;
  let inFlight = false;
  let lastCheckAt = 0;
  let baselineBuildId: string | null = null;
  let pendingTarget: { version: string; buildId?: string; releaseTag: string } | null = null;
  let applyTimer: number | null = null;
  let blurSettleTimer: number | null = null;

  const emitState = (status: 'idle' | 'deferred' | 'updating') => {
    if (disposed) return;
    options?.onStateChange?.({
      status,
      targetVersion: pendingTarget?.version,
      targetReleaseTag: pendingTarget?.releaseTag,
      applyNow: triggerImmediateUpdate,
    });
  };

  const triggerImmediateUpdate = () => {
    if (disposed || !pendingTarget) return;
    if (applyTimer !== null) {
      window.clearTimeout(applyTimer);
      applyTimer = null;
    }
    if (blurSettleTimer !== null) {
      window.clearTimeout(blurSettleTimer);
      blurSettleTimer = null;
    }
    const target = pendingTarget;
    emitState('updating');
    applyTimer = window.setTimeout(() => {
      if (disposed) return;
      void applyAutomaticAppUpdate(target);
    }, 950);
  };

  const handleFocusOut = () => {
    if (disposed || !pendingTarget) return;
    if (blurSettleTimer !== null) {
      window.clearTimeout(blurSettleTimer);
    }
    blurSettleTimer = window.setTimeout(() => {
      blurSettleTimer = null;
      if (disposed || !pendingTarget) return;
      if (!isUserActivelyEditingForm()) {
        document.removeEventListener('focusout', handleFocusOut, true);
        triggerImmediateUpdate();
      }
    }, 500);
  };

  const scheduleDetectedUpdate = (target: {
    version: string;
    buildId?: string;
    releaseTag: string;
  }) => {
    if (disposed) return;
    const signature = buildUpdateSignature(target.version, target.buildId);
    if (wasSignatureAlreadyApplied(signature) || wasAutoUpdateReloadRecent(12_000)) {
      return;
    }

    pendingTarget = target;

    if (isUserActivelyEditingForm()) {
      emitState('deferred');
      document.addEventListener('focusout', handleFocusOut, true);
      return;
    }

    emitState('updating');
    if (applyTimer !== null) {
      window.clearTimeout(applyTimer);
    }
    applyTimer = window.setTimeout(() => {
      if (disposed) return;
      void applyAutomaticAppUpdate(target);
    }, 1150);
  };

  const runCheck = async (force = false) => {
    if (disposed || inFlight || pendingTarget) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const now = Date.now();
    if (!force && lastCheckAt && now - lastCheckAt < minCheckGapMs) {
      return;
    }

    inFlight = true;
    lastCheckAt = now;

    try {
      const serverInfo = await fetchServerAppVersion();
      if (disposed || !serverInfo.online || !serverInfo.version) return;

      const versionChanged = serverInfo.version !== APP_VERSION;
      const buildChanged = Boolean(
        baselineBuildId && serverInfo.buildId && serverInfo.buildId !== baselineBuildId
      );

      if (!baselineBuildId && serverInfo.buildId) {
        baselineBuildId = serverInfo.buildId;
      }

      if (versionChanged || buildChanged) {
        scheduleDetectedUpdate({
          version: serverInfo.version,
          buildId: serverInfo.buildId,
          releaseTag: serverInfo.releaseTag || `v${serverInfo.version}`,
        });
      }
    } finally {
      inFlight = false;
    }
  };

  const initialTimer = window.setTimeout(() => {
    void runCheck(true);
  }, initialDelayMs);

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      void updateActiveServiceWorkers();
      void runCheck(false);
    }
  };

  const handleWindowFocus = () => {
    void runCheck(false);
  };

  const handlePageShow = (event: PageTransitionEvent) => {
    if (event.persisted) {
      void updateActiveServiceWorkers();
      void runCheck(true);
    }
  };

  const handleOnline = () => {
    void updateActiveServiceWorkers();
    void runCheck(true);
  };

  const intervalId = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void runCheck(false);
    }
  }, checkIntervalMs);

  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('focus', handleWindowFocus);
  window.addEventListener('pageshow', handlePageShow);
  window.addEventListener('online', handleOnline);

  return () => {
    disposed = true;
    window.clearTimeout(initialTimer);
    window.clearInterval(intervalId);
    if (applyTimer !== null) window.clearTimeout(applyTimer);
    if (blurSettleTimer !== null) window.clearTimeout(blurSettleTimer);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    document.removeEventListener('focusout', handleFocusOut, true);
    window.removeEventListener('focus', handleWindowFocus);
    window.removeEventListener('pageshow', handlePageShow);
    window.removeEventListener('online', handleOnline);
  };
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
