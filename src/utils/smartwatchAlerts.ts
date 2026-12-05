/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { formatTimeHHMM12Ar, parseHHMMToMinutes } from './flexibleWorkHours.ts';

export type SmartwatchPlatform = 'garmin' | 'apple_watch' | 'wear_os' | 'huawei_other';
export type SmartwatchPhoneOs = 'ios' | 'android';
export type SmartwatchVibrationLevel = 'gentle' | 'balanced' | 'strong';
export type WatchLeadMinutes = 0 | 5 | 10 | 15;

export interface SmartwatchAlertSettings {
  enabled: boolean;
  platform: SmartwatchPlatform;
  phoneOs: SmartwatchPhoneOs;
  vibrationLevel: SmartwatchVibrationLevel;
  checkInEnabled: boolean;
  checkInTime24: string; // HH:MM
  checkInGraceWarnEnabled: boolean; // Warns 10 min before 08:30 morning grace cutoff
  presenceEnabled: boolean;
  presenceLeadMinutes: WatchLeadMinutes;
  checkOutEnabled: boolean;
  checkOutLeadMinutes: WatchLeadMinutes;
  shortWatchText: boolean;
}

function detectDefaultPhoneOs(): SmartwatchPhoneOs {
  if (typeof navigator === 'undefined') return 'ios';
  const ua = (navigator.userAgent || '').toLowerCase();
  if (/android/.test(ua)) return 'android';
  return 'ios';
}

export const DEFAULT_SMARTWATCH_ALERT_SETTINGS: SmartwatchAlertSettings = {
  enabled: true,
  platform: 'garmin',
  phoneOs: 'ios',
  vibrationLevel: 'strong',
  checkInEnabled: true,
  checkInTime24: '07:00',
  checkInGraceWarnEnabled: true,
  presenceEnabled: true,
  presenceLeadMinutes: 10,
  checkOutEnabled: true,
  checkOutLeadMinutes: 10,
  shortWatchText: true,
};

export const SMARTWATCH_ALERTS_UPDATED_EVENT = 'injaz_smartwatch_alerts_updated';
const STORAGE_PREFIX = 'injaz_smartwatch_alerts_v1_';

function isValidHHMM(val: unknown): val is string {
  return typeof val === 'string' && /^\d{2}:\d{2}$/.test(val);
}

function isValidLead(val: unknown): val is WatchLeadMinutes {
  return val === 0 || val === 5 || val === 10 || val === 15;
}

export function getSmartwatchAlertSettings(userId: string): SmartwatchAlertSettings {
  const defaultPhone = detectDefaultPhoneOs();
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId || 'default'}`);
    if (!raw) return { ...DEFAULT_SMARTWATCH_ALERT_SETTINGS, phoneOs: defaultPhone };
    const parsed = JSON.parse(raw) as Partial<SmartwatchAlertSettings>;
    return {
      enabled:
        typeof parsed.enabled === 'boolean'
          ? parsed.enabled
          : DEFAULT_SMARTWATCH_ALERT_SETTINGS.enabled,
      platform:
        parsed.platform === 'garmin' ||
        parsed.platform === 'apple_watch' ||
        parsed.platform === 'wear_os' ||
        parsed.platform === 'huawei_other'
          ? parsed.platform
          : DEFAULT_SMARTWATCH_ALERT_SETTINGS.platform,
      phoneOs:
        parsed.phoneOs === 'ios' || parsed.phoneOs === 'android'
          ? parsed.phoneOs
          : defaultPhone,
      vibrationLevel:
        parsed.vibrationLevel === 'gentle' ||
        parsed.vibrationLevel === 'balanced' ||
        parsed.vibrationLevel === 'strong'
          ? parsed.vibrationLevel
          : DEFAULT_SMARTWATCH_ALERT_SETTINGS.vibrationLevel,
      checkInEnabled:
        typeof parsed.checkInEnabled === 'boolean'
          ? parsed.checkInEnabled
          : DEFAULT_SMARTWATCH_ALERT_SETTINGS.checkInEnabled,
      checkInTime24: isValidHHMM(parsed.checkInTime24)
        ? parsed.checkInTime24
        : DEFAULT_SMARTWATCH_ALERT_SETTINGS.checkInTime24,
      checkInGraceWarnEnabled:
        typeof parsed.checkInGraceWarnEnabled === 'boolean'
          ? parsed.checkInGraceWarnEnabled
          : DEFAULT_SMARTWATCH_ALERT_SETTINGS.checkInGraceWarnEnabled,
      presenceEnabled:
        typeof parsed.presenceEnabled === 'boolean'
          ? parsed.presenceEnabled
          : DEFAULT_SMARTWATCH_ALERT_SETTINGS.presenceEnabled,
      presenceLeadMinutes: isValidLead(parsed.presenceLeadMinutes)
        ? parsed.presenceLeadMinutes
        : DEFAULT_SMARTWATCH_ALERT_SETTINGS.presenceLeadMinutes,
      checkOutEnabled:
        typeof parsed.checkOutEnabled === 'boolean'
          ? parsed.checkOutEnabled
          : DEFAULT_SMARTWATCH_ALERT_SETTINGS.checkOutEnabled,
      checkOutLeadMinutes: isValidLead(parsed.checkOutLeadMinutes)
        ? parsed.checkOutLeadMinutes
        : DEFAULT_SMARTWATCH_ALERT_SETTINGS.checkOutLeadMinutes,
      shortWatchText:
        typeof parsed.shortWatchText === 'boolean'
          ? parsed.shortWatchText
          : DEFAULT_SMARTWATCH_ALERT_SETTINGS.shortWatchText,
    };
  } catch {
    return { ...DEFAULT_SMARTWATCH_ALERT_SETTINGS, phoneOs: defaultPhone };
  }
}

export function saveSmartwatchAlertSettings(
  userId: string,
  settings: SmartwatchAlertSettings
): SmartwatchAlertSettings {
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${userId || 'default'}`,
      JSON.stringify(settings)
    );
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(SMARTWATCH_ALERTS_UPDATED_EVENT, {
          detail: { userId, settings },
        })
      );
    }
  } catch {
    // Ignore storage quota errors
  }
  return settings;
}

export function getWatchVibrationPattern(level: SmartwatchVibrationLevel): number[] {
  if (level === 'gentle') return [180, 80, 180];
  if (level === 'balanced') return [260, 100, 260, 100, 320];
  return [350, 110, 350, 110, 480, 110, 480];
}

export interface SmartwatchNotificationPayload {
  title: string;
  body: string;
  tag: string;
  vibrationLevel?: SmartwatchVibrationLevel;
  urgent?: boolean;
  url?: string;
}

export interface SmartwatchDispatchResult {
  ok: boolean;
  via: 'web_push' | 'service_worker' | 'window_notification' | 'unavailable';
  error?: string;
}

export interface SmartwatchDiagnostics {
  isSecureContext: boolean;
  isInIframe: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isStandalone: boolean;
  notificationSupported: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  serviceWorkerSupported: boolean;
  serviceWorkerActive: boolean;
  pushSupported: boolean;
  pushSubscribed: boolean;
  directAppUrl: string;
}

export interface SmartwatchPushSchedulePayload {
  userId: string;
  shiftLabel: string;
  platform: SmartwatchPlatform;
  enabled: boolean;
  checkInEnabled: boolean;
  checkInTime24: string;
  checkInGraceWarnEnabled: boolean;
  presenceEnabled: boolean;
  presenceStart24: string;
  presenceEnd24: string;
  presenceLeadMinutes: WatchLeadMinutes;
  checkOutEnabled: boolean;
  checkOutTime24: string;
  checkOutLeadMinutes: WatchLeadMinutes;
  shortWatchText: boolean;
}

/**
 * Ensures an active Service Worker registration exists.
 * If none is active (e.g. in dev mode or first load), registers /sw-notifications.js
 * which has zero fetch interception and activates immediately.
 */
export async function ensureSmartwatchServiceWorker(
  timeoutMs = 3500
): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    let reg = await navigator.serviceWorker.getRegistration();
    if (reg?.active) return reg;

    if (!reg) {
      reg = await navigator.serviceWorker.register('/sw-notifications.js', { scope: '/' });
    }
    if (reg?.active) return reg;

    const worker = reg.installing || reg.waiting;
    if (worker) {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(() => resolve(), timeoutMs);
        const onState = () => {
          if (worker.state === 'activated' || worker.state === 'redundant') {
            window.clearTimeout(timer);
            worker.removeEventListener('statechange', onState);
            resolve();
          }
        };
        worker.addEventListener('statechange', onState);
      });
    }

    const ready = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1200)),
    ]);
    return ready || reg || null;
  } catch {
    return null;
  }
}

async function getActiveServiceWorkerRegistration(
  timeoutMs = 1500
): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active) return existing;
    const ready = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), timeoutMs)),
    ]);
    if (ready?.active) return ready;
    return await ensureSmartwatchServiceWorker(timeoutMs);
  } catch {
    return null;
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function getActivePushSubscription(): Promise<PushSubscription | null> {
  if (typeof window === 'undefined' || !('PushManager' in window)) return null;
  try {
    const reg = await getActiveServiceWorkerRegistration(1200);
    if (!reg?.pushManager) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeSmartwatchWebPush(
  schedule: SmartwatchPushSchedulePayload
): Promise<{ ok: boolean; error?: string }> {
  if (typeof window === 'undefined') {
    return { ok: false, error: 'بيئة غير مدعومة' };
  }
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return {
      ok: false,
      error:
        'في iPhone يجب تثبيت التطبيق على الشاشة الرئيسية (Safari ← مشاركة ← إضافة للشاشة الرئيسية) أولاً لتفعيل إشعارات الخلفية لساعة قارمن، أو استخدم مزامنة التقويم (.ics).',
    };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission === 'default') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      return { ok: false, error: 'تعذر طلب إذن الإشعارات داخل هذا الإطار.' };
    }
  }
  if (permission !== 'granted') {
    return {
      ok: false,
      error: 'يرجى السماح بالإشعارات من إعدادات المتصفح/الهاتف أولاً لتصل إلى ساعتك.',
    };
  }

  const reg = await ensureSmartwatchServiceWorker(4000);
  if (!reg?.active || !reg.pushManager) {
    return {
      ok: false,
      error: 'تعذر تفعيل محرك الخلفية (Service Worker) — أعد فتح التطبيق في نافذة مستقلة.',
    };
  }

  try {
    const keyRes = await fetch('/api/push/vapid-public-key', { cache: 'no-store' });
    if (!keyRes.ok) {
      return { ok: false, error: 'تعذر الاتصال بخادم الإشعارات السحابية.' };
    }
    const keyJson = (await keyRes.json()) as { publicKey?: string };
    if (!keyJson.publicKey) {
      return { ok: false, error: 'مفتاح الإشعارات السحابية غير متاح حالياً.' };
    }

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
      });
    }

    const saveRes = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: sub.toJSON(),
        schedule,
      }),
    });

    if (!saveRes.ok) {
      return { ok: false, error: 'تعذر حفظ اشتراك الإشعارات على الخادم.' };
    }

    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('permission')) {
      return { ok: false, error: 'تم حظر إذن الإشعارات في المتصفح.' };
    }
    return {
      ok: false,
      error:
        'تعذر تفعيل الإشعارات السحابية في هذا الإطار — افتح التطبيق في متصفح الهاتف مباشرة أو استخدم مزامنة التقويم (.ics) لقارمن 7.',
    };
  }
}

export async function syncSmartwatchPushSchedule(
  schedule: SmartwatchPushSchedulePayload
): Promise<boolean> {
  try {
    const sub = await getActivePushSubscription();
    if (!sub) return false;
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: sub.toJSON(),
        schedule,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function unsubscribeSmartwatchWebPush(): Promise<boolean> {
  try {
    const sub = await getActivePushSubscription();
    if (!sub) return true;
    const endpoint = sub.endpoint;
    await sub.unsubscribe().catch(() => false);
    await fetch('/api/push/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint }),
    }).catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}

export async function sendServerSmartwatchPushTest(
  payload: SmartwatchNotificationPayload,
  delaySeconds = 0
): Promise<{ ok: boolean; error?: string }> {
  try {
    const sub = await getActivePushSubscription();
    if (!sub) {
      return { ok: false, error: 'لم يتم تفعيل الإشعار السحابي بعد.' };
    }
    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint: sub.endpoint,
        subscription: sub.toJSON(),
        delaySeconds: Math.max(0, Math.min(60, Math.round(delaySeconds))),
        title: payload.title,
        body: payload.body,
        tag: payload.tag,
        url: payload.url || '/?tab=attendance',
        urgent: payload.urgent !== false,
      }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, error: data.error || 'تعذر إرسال الإشعار السحابي.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بخادم الإشعارات.' };
  }
}

export async function getSmartwatchDiagnostics(): Promise<SmartwatchDiagnostics> {
  if (typeof window === 'undefined') {
    return {
      isSecureContext: false,
      isInIframe: false,
      isIOS: false,
      isAndroid: false,
      isStandalone: false,
      notificationSupported: false,
      notificationPermission: 'unsupported',
      serviceWorkerSupported: false,
      serviceWorkerActive: false,
      pushSupported: false,
      pushSubscribed: false,
      directAppUrl: '',
    };
  }

  const ua = (window.navigator?.userAgent || '').toLowerCase();
  const isIOS =
    /iphone|ipad|ipod/.test(ua) ||
    (window.navigator?.platform === 'MacIntel' && (window.navigator?.maxTouchPoints || 0) > 1);
  const isAndroid = /android/.test(ua);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    isInIframe = true;
  }

  const notificationSupported = 'Notification' in window;
  const notificationPermission: NotificationPermission | 'unsupported' = notificationSupported
    ? Notification.permission
    : 'unsupported';
  const serviceWorkerSupported = 'serviceWorker' in navigator;
  const reg = serviceWorkerSupported ? await getActiveServiceWorkerRegistration(1200) : null;
  const pushSupported = serviceWorkerSupported && 'PushManager' in window;
  let pushSubscribed = false;
  if (pushSupported && reg?.pushManager) {
    try {
      const sub = await reg.pushManager.getSubscription();
      pushSubscribed = Boolean(sub);
    } catch {
      pushSubscribed = false;
    }
  }

  const directAppUrl = `${window.location.origin}/?tab=attendance`;

  return {
    isSecureContext: Boolean(window.isSecureContext),
    isInIframe,
    isIOS,
    isAndroid,
    isStandalone,
    notificationSupported,
    notificationPermission,
    serviceWorkerSupported,
    serviceWorkerActive: Boolean(reg?.active),
    pushSupported,
    pushSubscribed,
    directAppUrl,
  };
}

/**
 * Dispatches an OS-level notification through Real Web Push (when subscribed),
 * active Service Worker (required for Android Chrome & iOS Standalone PWA -> Garmin Connect),
 * falling back cleanly to window.Notification when on desktop without SW.
 */
export async function dispatchSmartwatchNotification(
  payload: SmartwatchNotificationPayload,
  optionsOverride?: { preferWebPush?: boolean }
): Promise<SmartwatchDispatchResult> {
  if (typeof window === 'undefined') {
    return { ok: false, via: 'unavailable', error: 'بيئة غير مدعومة' };
  }

  const pattern = getWatchVibrationPattern(payload.vibrationLevel || 'strong');
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Vibration API not available on iOS Safari — OS notification haptics handle watch vibration
  }

  if (!('Notification' in window)) {
    return {
      ok: false,
      via: 'unavailable',
      error:
        'في iPhone يجب إضافة التطبيق للشاشة الرئيسية لتفعيل إشعارات النظام لساعة قارمن، أو استخدم «مزامنة التقويم (.ics)» المباشرة للساعة.',
    };
  }

  if (Notification.permission !== 'granted') {
    return {
      ok: false,
      via: 'unavailable',
      error: 'يرجى السماح بالإشعارات أولاً لتصل التنبيهات إلى ساعتك الذكية.',
    };
  }

  // Prefer server Web Push when explicitly requested & subscribed (triggers native APNs/FCM lock-screen delivery)
  if (optionsOverride?.preferWebPush) {
    const pushRes = await sendServerSmartwatchPushTest(payload, 0);
    if (pushRes.ok) {
      return { ok: true, via: 'web_push' };
    }
  }

  const options: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
    silent?: boolean;
  } = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag || `injaz-watch-${Date.now()}`,
    renotify: true,
    silent: false,
    requireInteraction: payload.urgent !== false,
    vibrate: pattern,
    dir: 'rtl',
    lang: 'ar',
    data: { url: payload.url || '/?tab=attendance' },
  };

  try {
    const reg = await ensureSmartwatchServiceWorker(2500);
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(payload.title, options);
      return { ok: true, via: 'service_worker' };
    }
  } catch {
    // Fall back to standard Notification constructor
  }

  try {
    new Notification(payload.title, options);
    return { ok: true, via: 'window_notification' };
  } catch {
    return {
      ok: false,
      via: 'unavailable',
      error:
        'تعذر عرض الإشعار داخل هذا الإطار — افتح التطبيق في متصفح الهاتف مباشرة أو استخدم مزامنة التقويم (.ics) لساعة قارمن.',
    };
  }
}

/**
 * Schedules a delayed wrist-test notification (default 15s) so the user can lock
 * their phone screen first — REQUIRED for Garmin Fenix 7 (via Garmin Connect),
 * Apple Watch & Wear OS to mirror the alert to the wrist instead of keeping it on screen.
 */
export async function scheduleDelayedSmartwatchTest(
  payload: SmartwatchNotificationPayload,
  delayMs = 15_000
): Promise<{
  ok: boolean;
  via: 'web_push' | 'service_worker_timer' | 'page_timer' | 'unavailable';
  cancel?: () => void;
  error?: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      ok: false,
      via: 'unavailable',
      error: 'المتصفح الحالي لا يدعم إشعارات النظام — استخدم زر «تجربة تقويم قارمن (.ics)».',
    };
  }

  if (Notification.permission !== 'granted') {
    return {
      ok: false,
      via: 'unavailable',
      error: 'يرجى السماح بالإشعارات أولاً قبل بدء اختبار الساعة.',
    };
  }

  // 1) Best path for Garmin 7 / iPhone / Android locked screen: Real Server-Side Delayed Web Push!
  const delaySec = Math.max(3, Math.round(delayMs / 1000));
  const sub = await getActivePushSubscription();
  if (sub) {
    const pushRes = await sendServerSmartwatchPushTest(payload, delaySec);
    if (pushRes.ok) {
      return { ok: true, via: 'web_push' };
    }
  }

  // 2) Service Worker waitUntil timer
  const pattern = getWatchVibrationPattern(payload.vibrationLevel || 'strong');
  const reg = await ensureSmartwatchServiceWorker(2500);
  if (reg?.active) {
    try {
      reg.active.postMessage({
        type: 'SCHEDULE_WATCH_NOTIFICATION',
        delayMs,
        title: payload.title,
        body: payload.body,
        tag: payload.tag || `injaz-delayed-${Date.now()}`,
        url: payload.url || '/?tab=attendance',
        urgent: payload.urgent !== false,
        vibrate: pattern,
      });
      return { ok: true, via: 'service_worker_timer' };
    } catch {
      // Fall through to page timer
    }
  }

  // 3) Foreground page timer fallback
  const timerId = window.setTimeout(() => {
    void dispatchSmartwatchNotification(payload);
  }, delayMs);

  return {
    ok: true,
    via: 'page_timer',
    cancel: () => window.clearTimeout(timerId),
  };
}

export interface CheckInWatchTrigger {
  id: string;
  time24: string;
  time12Ar: string;
  totalMinutes: number;
  titleAr: string;
  captionAr: string;
}

export function computeCheckInWatchTriggers(
  settings: SmartwatchAlertSettings
): CheckInWatchTrigger[] {
  if (!settings.enabled || !settings.checkInEnabled) return [];
  const triggers: CheckInWatchTrigger[] = [];

  const checkInMin = parseHHMMToMinutes(settings.checkInTime24, 7 * 60);
  const checkIn12 = formatTimeHHMM12Ar(settings.checkInTime24);
  triggers.push({
    id: `watch_checkin_${settings.checkInTime24}`,
    time24: settings.checkInTime24,
    time12Ar: checkIn12,
    totalMinutes: checkInMin,
    titleAr: settings.shortWatchText
      ? 'بصمة الحضور الآن'
      : 'حان موعد تسجيل بصمة الحضور الآن!',
    captionAr: `التوقيت المجدول ${checkIn12} · بادر بتوثيق حضورك في منظومة إنجاز`,
  });

  if (settings.checkInGraceWarnEnabled) {
    // 08:20 AM — 10 minutes before 08:30 AM flexible grace cutoff
    const warn24 = '08:20';
    const warnMin = 8 * 60 + 20;
    if (Math.abs(warnMin - checkInMin) >= 10) {
      triggers.push({
        id: 'watch_checkin_grace_0820',
        time24: warn24,
        time12Ar: formatTimeHHMM12Ar(warn24),
        totalMinutes: warnMin,
        titleAr: settings.shortWatchText
          ? 'تنبيه حضور · متبقي 10 د'
          : 'تحذير: متبقي 10 دقائق على انتهاء السماح الصباحي (08:30 ص)!',
        captionAr: 'سجّل بصمة الحضور قبل 08:30 ص لتفادي احتساب التأخير الصباحي',
      });
    }
  }

  return triggers;
}

// ============================================================================
// RFC 5545 (.ics) Calendar Alarm Generator for Native Smartwatch Wrist Alerts
// Works 100% natively on Garmin Fenix 7 (Calendar Glance), Apple Watch,
// Galaxy Watch, Wear OS & Huawei even when phone is locked or browser closed.
// ============================================================================

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function formatIcsLocalDateTime(baseDate: Date, hhmm: string): string {
  const [hStr, mStr] = (hhmm || '07:00').split(':');
  const h = Number.parseInt(hStr || '7', 10);
  const m = Number.parseInt(mStr || '0', 10);
  return (
    `${baseDate.getFullYear()}${pad2(baseDate.getMonth() + 1)}${pad2(baseDate.getDate())}` +
    `T${pad2(Number.isFinite(h) ? h : 7)}${pad2(Number.isFinite(m) ? m : 0)}00`
  );
}

function addMinutesHHMM(hhmm: string, minsToAdd: number): string {
  const total = Math.max(0, Math.min(23 * 60 + 55, parseHHMMToMinutes(hhmm, 7 * 60) + minsToAdd));
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export interface SmartwatchIcsOptions {
  mode: 'today' | 'weekly' | 'quick_test';
  shiftLabel: string;
  checkInEnabled: boolean;
  checkInTime24: string;
  checkInGraceWarnEnabled: boolean;
  presenceEnabled: boolean;
  presenceStart24: string;
  presenceEnd24: string;
  presenceLeadMinutes: WatchLeadMinutes;
  checkOutEnabled: boolean;
  checkOutTime24: string;
  checkOutLeadMinutes: WatchLeadMinutes;
  watchName?: string;
}

function getKuwaitNow(): Date {
  // Compute current date & time in Asia/Kuwait (UTC+3) so server & client always align
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
  return new Date(utcMs + 3 * 60 * 60_000);
}

function getKuwaitTodayDate(): Date {
  const kuwait = getKuwaitNow();
  return new Date(kuwait.getFullYear(), kuwait.getMonth(), kuwait.getDate());
}

function getNextWorkdayBaseDate(mode: 'today' | 'weekly' | 'quick_test'): Date {
  const d = getKuwaitTodayDate();
  if (mode === 'today' || mode === 'quick_test') return d;
  // For weekly recurring (Sun-Thu), start from today if workday (0..4), otherwise next Sunday
  const day = d.getDay(); // 0=Sun .. 4=Thu, 5=Fri, 6=Sat
  if (day === 5) d.setDate(d.getDate() + 2);
  else if (day === 6) d.setDate(d.getDate() + 1);
  return d;
}

function buildVAlarmBlock(
  triggerSpec: string,
  description: string,
  related: 'START' | 'END' = 'START'
): string[] {
  const triggerLine =
    related === 'END' ? `TRIGGER;RELATED=END:${triggerSpec}` : `TRIGGER:${triggerSpec}`;
  return [
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(description)}`,
    triggerLine,
    'END:VALARM',
  ];
}

export function buildSmartwatchIcsContent(opts: SmartwatchIcsOptions): string {
  const baseDate = getNextWorkdayBaseDate(opts.mode);
  const nowUtc = new Date();
  const dtStamp =
    `${nowUtc.getUTCFullYear()}${pad2(nowUtc.getUTCMonth() + 1)}${pad2(nowUtc.getUTCDate())}` +
    `T${pad2(nowUtc.getUTCHours())}${pad2(nowUtc.getUTCMinutes())}${pad2(nowUtc.getUTCSeconds())}Z`;
  const uidBase = `${baseDate.getFullYear()}${pad2(baseDate.getMonth() + 1)}${pad2(
    baseDate.getDate()
  )}-${opts.mode}`;
  const rruleLine = opts.mode === 'weekly' ? 'RRULE:FREQ=WEEKLY;BYDAY=SU,MO,TU,WE,TH' : null;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Injaz Al-Asimah//Smartwatch Fingerprint Alerts//AR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText('تنبيهات البصمة · إنجاز')}`,
    'X-WR-TIMEZONE:Asia/Kuwait',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Kuwait',
    'X-LIC-LOCATION:Asia/Kuwait',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0300',
    'TZOFFSETTO:+0300',
    'TZNAME:AST',
    'DTSTART:19700101T000000',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  // Instant 2-minute live test event specifically designed to verify Garmin Fenix 7 Calendar Glance + vibration
  if (opts.mode === 'quick_test') {
    const kuwaitNow = getKuwaitNow();
    const startDt = new Date(kuwaitNow.getTime() + 2 * 60_000);
    const endDt = new Date(startDt.getTime() + 10 * 60_000);
    const formatDt = (d: Date) =>
      `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}` +
      `T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;
    const watchTitle = opts.watchName || 'قارمن 7';

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:injaz-watch-quicktest-${Date.now()}@injaz.local`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;TZID=Asia/Kuwait:${formatDt(startDt)}`);
    lines.push(`DTEND;TZID=Asia/Kuwait:${formatDt(endDt)}`);
    lines.push(`SUMMARY:${escapeIcsText(`⌚ اختبار تنبيه ${watchTitle} · إنجاز`)}`);
    lines.push(
      `DESCRIPTION:${escapeIcsText(
        `إذا وصل هذا التنبيه واهتزت ساعة ${watchTitle} فهذا يؤكد نجاح ربط التقويم مع ساعتك بنجاح!`
      )}`
    );
    lines.push('STATUS:CONFIRMED');
    lines.push('TRANSP:TRANSPARENT');
    lines.push(...buildVAlarmBlock('-PT0M', `⌚ نجاح ربط ساعة ${watchTitle} مع منظومة إنجاز!`, 'START'));
    lines.push(...buildVAlarmBlock('-PT1M', `⌚ تذكير تجريبي قبل دقيقة · منظومة إنجاز`, 'START'));
    lines.push('END:VEVENT');
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  const pushEvent = (params: {
    uidSuffix: string;
    summary: string;
    description: string;
    startHHMM: string;
    endHHMM: string;
    alarms: Array<{ trigger: string; desc: string; related?: 'START' | 'END' }>;
  }) => {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:injaz-watch-${uidBase}-${params.uidSuffix}@injaz.local`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;TZID=Asia/Kuwait:${formatIcsLocalDateTime(baseDate, params.startHHMM)}`);
    lines.push(`DTEND;TZID=Asia/Kuwait:${formatIcsLocalDateTime(baseDate, params.endHHMM)}`);
    if (rruleLine) lines.push(rruleLine);
    lines.push(`SUMMARY:${escapeIcsText(params.summary)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(params.description)}`);
    lines.push('STATUS:CONFIRMED');
    lines.push('TRANSP:TRANSPARENT');
    for (const alarm of params.alarms) {
      lines.push(...buildVAlarmBlock(alarm.trigger, alarm.desc, alarm.related || 'START'));
    }
    lines.push('END:VEVENT');
  };

  if (opts.checkInEnabled) {
    const alarms: Array<{ trigger: string; desc: string; related?: 'START' | 'END' }> = [
      {
        trigger: '-PT0M',
        desc: `حان موعد بصمة الحضور (${formatTimeHHMM12Ar(opts.checkInTime24)})`,
      },
      {
        trigger: '-PT10M',
        desc: `تذكير: بصمة الحضور بعد 10 دقائق (${formatTimeHHMM12Ar(opts.checkInTime24)})`,
      },
    ];
    pushEvent({
      uidSuffix: 'checkin',
      summary: 'بصمة الحضور · إنجاز',
      description: `تذكير الساعة الذكية لتسجيل بصمة الحضور (${opts.shiftLabel}) الساعة ${formatTimeHHMM12Ar(
        opts.checkInTime24
      )}.`,
      startHHMM: opts.checkInTime24,
      endHHMM: addMinutesHHMM(opts.checkInTime24, 15),
      alarms,
    });

    if (opts.checkInGraceWarnEnabled) {
      pushEvent({
        uidSuffix: 'checkin-grace',
        summary: 'تنبيه قبل انتهاء السماح الصباحي (08:30 ص)',
        description: 'متبقي 10 دقائق على انتهاء فترة السماح الصباحي لبصمة الحضور.',
        startHHMM: '08:20',
        endHHMM: '08:30',
        alarms: [
          {
            trigger: '-PT0M',
            desc: 'متبقي 10 دقائق على نهاية السماح الصباحي (08:30 ص) — بادر بالبصمة!',
          },
        ],
      });
    }
  }

  if (opts.presenceEnabled) {
    const alarms: Array<{ trigger: string; desc: string; related?: 'START' | 'END' }> = [
      {
        trigger: '-PT0M',
        desc: `بدأت نافذة بصمة إثبات التواجد (${formatTimeHHMM12Ar(
          opts.presenceStart24
        )} – ${formatTimeHHMM12Ar(opts.presenceEnd24)})`,
      },
    ];
    if (opts.presenceLeadMinutes > 0) {
      alarms.push({
        trigger: `-PT${opts.presenceLeadMinutes}M`,
        desc: `بصمة التواجد بعد ${opts.presenceLeadMinutes} دقائق (${formatTimeHHMM12Ar(
          opts.presenceStart24
        )})`,
      });
    }
    const startMin = parseHHMMToMinutes(opts.presenceStart24, 9 * 60 + 1);
    const endMin = parseHHMMToMinutes(opts.presenceEnd24, 10 * 60);
    if (endMin - startMin > 15) {
      alarms.push({
        trigger: '-PT10M',
        related: 'END',
        desc: `تحذير عاجل: متبقي 10 دقائق على إغلاق نافذة التواجد (${formatTimeHHMM12Ar(
          opts.presenceEnd24
        )})`,
      });
    }

    pushEvent({
      uidSuffix: 'presence',
      summary: 'بصمة إثبات التواجد · إنجاز',
      description: `نافذة بصمة إثبات التواجد (${opts.shiftLabel}): من ${formatTimeHHMM12Ar(
        opts.presenceStart24
      )} حتى ${formatTimeHHMM12Ar(opts.presenceEnd24)}.`,
      startHHMM: opts.presenceStart24,
      endHHMM: opts.presenceEnd24,
      alarms,
    });
  }

  if (opts.checkOutEnabled) {
    const alarms: Array<{ trigger: string; desc: string; related?: 'START' | 'END' }> = [
      {
        trigger: '-PT0M',
        desc: `حان موعد بصمة الانصراف (${formatTimeHHMM12Ar(opts.checkOutTime24)})`,
      },
    ];
    if (opts.checkOutLeadMinutes > 0) {
      alarms.push({
        trigger: `-PT${opts.checkOutLeadMinutes}M`,
        desc: `اقترب موعد الانصراف خلال ${opts.checkOutLeadMinutes} دقائق (${formatTimeHHMM12Ar(
          opts.checkOutTime24
        )})`,
      });
    }

    pushEvent({
      uidSuffix: 'checkout',
      summary: 'بصمة الانصراف · إنجاز',
      description: `موعد بصمة الانصراف الرسمي (${opts.shiftLabel}) الساعة ${formatTimeHHMM12Ar(
        opts.checkOutTime24
      )}.`,
      startHHMM: opts.checkOutTime24,
      endHHMM: addMinutesHHMM(opts.checkOutTime24, 15),
      alarms,
    });
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function buildSmartwatchIcsUrl(
  opts: SmartwatchIcsOptions,
  forceDownload = false
): string {
  const params = new URLSearchParams({
    mode: opts.mode,
    shift: opts.shiftLabel.slice(0, 80),
    ci: opts.checkInEnabled ? '1' : '0',
    ciTime: opts.checkInTime24,
    ciGrace: opts.checkInGraceWarnEnabled ? '1' : '0',
    pr: opts.presenceEnabled ? '1' : '0',
    prStart: opts.presenceStart24,
    prEnd: opts.presenceEnd24,
    prLead: String(opts.presenceLeadMinutes),
    co: opts.checkOutEnabled ? '1' : '0',
    coTime: opts.checkOutTime24,
    coLead: String(opts.checkOutLeadMinutes),
  });
  if (opts.watchName) {
    params.set('watch', opts.watchName.slice(0, 32));
  }
  if (forceDownload) {
    params.set('download', '1');
  }
  return `/api/smartwatch/alerts.ics?${params.toString()}`;
}

/**
 * Builds a direct Google Calendar quick-add URL for Android + Garmin Fenix 7 users
 * (opens Google Calendar app directly -> syncs instantly to Garmin Connect Calendar Glance).
 */
export function buildGoogleCalendarQuickAddUrl(params: {
  title: string;
  details: string;
  startHHMM: string;
  endHHMM: string;
  weekly?: boolean;
}): string {
  const baseDate = getNextWorkdayBaseDate(params.weekly ? 'weekly' : 'today');
  const start = formatIcsLocalDateTime(baseDate, params.startHHMM);
  const end = formatIcsLocalDateTime(baseDate, params.endHHMM);
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: params.title,
    details: params.details,
    dates: `${start}/${end}`,
    ctz: 'Asia/Kuwait',
  });
  if (params.weekly) {
    query.set('recur', 'RRULE:FREQ=WEEKLY;BYDAY=SU,MO,TU,WE,TH');
  }
  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

export function downloadSmartwatchIcsFile(opts: SmartwatchIcsOptions): boolean {
  try {
    const isAndroid =
      typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent || '');

    // When online:
    // - iOS uses Content-Disposition: inline so Apple Calendar opens its native 1-tap "Add All" sheet
    // - Android uses ?download=1 (attachment) so Chrome downloads/opens the .ics cleanly in Calendar
    if (typeof window !== 'undefined' && navigator.onLine) {
      const url = buildSmartwatchIcsUrl(opts, isAndroid);
      const link = document.createElement('a');
      link.href = url;
      link.rel = 'noopener noreferrer';
      if (isAndroid) {
        link.download =
          opts.mode === 'quick_test'
            ? 'injaz-garmin-quick-test.ics'
            : opts.mode === 'weekly'
              ? 'injaz-smartwatch-weekly-alerts.ics'
              : 'injaz-smartwatch-today-alerts.ics';
      }
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return true;
    }

    const content = buildSmartwatchIcsContent(opts);
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download =
      opts.mode === 'quick_test'
        ? 'injaz-garmin-quick-test.ics'
        : opts.mode === 'weekly'
          ? 'injaz-smartwatch-weekly-alerts.ics'
          : 'injaz-smartwatch-today-alerts.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch {
    return false;
  }
}
