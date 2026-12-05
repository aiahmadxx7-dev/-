/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Server-side Real Web Push (VAPID) Engine & Background Smartwatch Alert Scheduler
 * Persists VAPID keys and user PushSubscriptions permanently in Cloud SQL (PostgreSQL)
 * with graceful local disk + in-memory cache so Garmin Fenix 7, Apple Watch, and Wear OS
 * locked-screen alerts survive server restarts and redeployments.
 */

import type { Express, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import type * as WebPushModule from 'web-push';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { smartwatchPushConfig, smartwatchPushSubscriptions } from '../db/schema.ts';
import type { SmartwatchPushSchedulePayload, WatchLeadMinutes } from '../utils/smartwatchAlerts.ts';
import { formatTimeHHMM12Ar, parseHHMMToMinutes } from '../utils/flexibleWorkHours.ts';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as typeof WebPushModule;

interface StoredPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  expirationTime?: number | null;
}

interface PushRecord {
  subscription: StoredPushSubscription;
  schedule: SmartwatchPushSchedulePayload;
  updatedAt: string;
}

interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const VAPID_FILE = path.join(DATA_DIR, 'vapid-keys.json');
const SUBS_FILE = path.join(DATA_DIR, 'push-subscriptions.json');
const MAX_SUBSCRIPTIONS = 1000;
const VAPID_CONFIG_KEY = 'vapid_keys';

let vapidKeys: VapidKeys | null = null;
let cloudHydrated = false;
let cloudHydrationPromise: Promise<void> | null = null;
const subscriptions = new Map<string, PushRecord>();
const firedTodayKeys = new Set<string>();
let lastPrunedDateKey = '';
let schedulerStarted = false;

function hasDatabaseEnv(): boolean {
  return Boolean(process.env.SQL_HOST && process.env.SQL_USER && process.env.SQL_DB_NAME);
}

function ensureDataDir(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch {
    // Ignore read-only filesystem errors
  }
}

function applyVapidToWebPush(keys: VapidKeys): void {
  const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:alerts@injaz-alasimah.local';
  webpush.setVapidDetails(subject, keys.publicKey, keys.privateKey);
}

function readLocalVapidKeys(): VapidKeys | null {
  try {
    if (fs.existsSync(VAPID_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8')) as Partial<VapidKeys>;
      if (parsed.publicKey && parsed.privateKey) {
        return { publicKey: parsed.publicKey, privateKey: parsed.privateKey };
      }
    }
  } catch {
    // Ignore read errors
  }
  return null;
}

function writeLocalVapidKeys(keys: VapidKeys): void {
  try {
    ensureDataDir();
    fs.writeFileSync(VAPID_FILE, JSON.stringify(keys, null, 2), { mode: 0o600 });
  } catch {
    // Ignore disk write errors
  }
}

function loadSubscriptionsFromDisk(): void {
  try {
    if (!fs.existsSync(SUBS_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(SUBS_FILE, 'utf8')) as PushRecord[];
    if (!Array.isArray(raw)) return;
    for (const rec of raw) {
      if (rec?.subscription?.endpoint && rec?.subscription?.keys?.p256dh && rec?.subscription?.keys?.auth) {
        subscriptions.set(rec.subscription.endpoint, rec);
      }
    }
  } catch {
    // Start fresh if file is missing or malformed
  }
}

function persistSubscriptionsToDisk(): void {
  try {
    ensureDataDir();
    const list = Array.from(subscriptions.values());
    fs.writeFileSync(SUBS_FILE, JSON.stringify(list, null, 2), { mode: 0o600 });
  } catch {
    // Ignore disk write errors
  }
}

async function ensureCloudHydrated(): Promise<void> {
  if (cloudHydrated) return;
  if (cloudHydrationPromise) return cloudHydrationPromise;

  cloudHydrationPromise = (async () => {
    // 1. Resolve VAPID keys: Env -> Cloud SQL -> Local disk -> Generate & Save to Cloud SQL + disk
    const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
    const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();

    if (envPub && envPriv) {
      vapidKeys = { publicKey: envPub, privateKey: envPriv };
      applyVapidToWebPush(vapidKeys);
    } else if (hasDatabaseEnv()) {
      try {
        const rows = await db
          .select()
          .from(smartwatchPushConfig)
          .where(eq(smartwatchPushConfig.configKey, VAPID_CONFIG_KEY))
          .limit(1);
        if (rows[0]?.valueJson) {
          const parsed = JSON.parse(rows[0].valueJson) as Partial<VapidKeys>;
          if (parsed.publicKey && parsed.privateKey) {
            vapidKeys = { publicKey: parsed.publicKey, privateKey: parsed.privateKey };
            writeLocalVapidKeys(vapidKeys);
          }
        }
      } catch {
        // Fallback to local/generate below
      }

      if (!vapidKeys) {
        vapidKeys = readLocalVapidKeys() || webpush.generateVAPIDKeys();
        writeLocalVapidKeys(vapidKeys);
        try {
          await db
            .insert(smartwatchPushConfig)
            .values({
              configKey: VAPID_CONFIG_KEY,
              valueJson: JSON.stringify(vapidKeys),
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: smartwatchPushConfig.configKey,
              set: {
                valueJson: JSON.stringify(vapidKeys),
                updatedAt: new Date(),
              },
            });
        } catch {
          // Keep in-memory + disk keys
        }
      }
      applyVapidToWebPush(vapidKeys);
    } else {
      vapidKeys = readLocalVapidKeys() || webpush.generateVAPIDKeys();
      writeLocalVapidKeys(vapidKeys);
      applyVapidToWebPush(vapidKeys);
    }

    // 2. Load Push Subscriptions from Cloud SQL (merging with any disk backup)
    loadSubscriptionsFromDisk();
    if (hasDatabaseEnv()) {
      try {
        const dbRows = await db.select().from(smartwatchPushSubscriptions);
        for (const row of dbRows) {
          try {
            const parsedSchedule = sanitizeSchedule(JSON.parse(row.scheduleJson || '{}'));
            subscriptions.set(row.endpoint, {
              subscription: {
                endpoint: row.endpoint,
                keys: {
                  p256dh: row.p256dh,
                  auth: row.authKey,
                },
                expirationTime: row.expirationTime ? Number(row.expirationTime) : null,
              },
              schedule: parsedSchedule,
              updatedAt: row.updatedAt ? row.updatedAt.toISOString() : new Date().toISOString(),
            });
          } catch {
            // Skip corrupted row
          }
        }
        persistSubscriptionsToDisk();
      } catch {
        // Continue cleanly with disk/in-memory cache
      }
    }

    cloudHydrated = true;
  })().finally(() => {
    cloudHydrationPromise = null;
  });

  return cloudHydrationPromise;
}

async function persistSubscriptionToCloud(record: PushRecord): Promise<void> {
  if (!hasDatabaseEnv()) return;
  try {
    await db
      .insert(smartwatchPushSubscriptions)
      .values({
        endpoint: record.subscription.endpoint,
        appUserId: record.schedule.userId || 'default',
        p256dh: record.subscription.keys.p256dh,
        authKey: record.subscription.keys.auth,
        expirationTime:
          record.subscription.expirationTime != null
            ? String(record.subscription.expirationTime)
            : null,
        scheduleJson: JSON.stringify(record.schedule),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: smartwatchPushSubscriptions.endpoint,
        set: {
          appUserId: record.schedule.userId || 'default',
          p256dh: record.subscription.keys.p256dh,
          authKey: record.subscription.keys.auth,
          expirationTime:
            record.subscription.expirationTime != null
              ? String(record.subscription.expirationTime)
              : null,
          scheduleJson: JSON.stringify(record.schedule),
          updatedAt: new Date(),
        },
      });
  } catch {
    // Disk + memory fallback already updated
  }
}

async function deleteSubscriptionFromCloud(endpoint: string): Promise<void> {
  if (!hasDatabaseEnv()) return;
  try {
    await db
      .delete(smartwatchPushSubscriptions)
      .where(eq(smartwatchPushSubscriptions.endpoint, endpoint));
  } catch {
    // Ignore transient DB errors
  }
}

function isValidPushSubscription(raw: unknown): raw is StoredPushSubscription {
  if (!raw || typeof raw !== 'object') return false;
  const sub = raw as Partial<StoredPushSubscription>;
  if (
    typeof sub.endpoint !== 'string' ||
    !sub.endpoint.startsWith('https://') ||
    sub.endpoint.length > 2048
  ) {
    return false;
  }
  if (
    !sub.keys ||
    typeof sub.keys.p256dh !== 'string' ||
    sub.keys.p256dh.length < 16 ||
    typeof sub.keys.auth !== 'string' ||
    sub.keys.auth.length < 8
  ) {
    return false;
  }
  return true;
}

function pickHHMM(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && /^\d{2}:\d{2}$/.test(raw) ? raw : fallback;
}

function pickLead(raw: unknown, fallback: WatchLeadMinutes): WatchLeadMinutes {
  const n = Number(raw);
  return n === 0 || n === 5 || n === 10 || n === 15 ? n : fallback;
}

function sanitizeSchedule(raw: unknown): SmartwatchPushSchedulePayload {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<SmartwatchPushSchedulePayload>;
  return {
    userId: typeof s.userId === 'string' ? s.userId.slice(0, 120) : 'default',
    shiftLabel:
      typeof s.shiftLabel === 'string' && s.shiftLabel.trim()
        ? s.shiftLabel.trim().slice(0, 80)
        : 'دوام منظومة إنجاز',
    platform:
      s.platform === 'garmin' ||
      s.platform === 'apple_watch' ||
      s.platform === 'wear_os' ||
      s.platform === 'huawei_other'
        ? s.platform
        : 'garmin',
    enabled: s.enabled !== false,
    checkInEnabled: s.checkInEnabled !== false,
    checkInTime24: pickHHMM(s.checkInTime24, '07:00'),
    checkInGraceWarnEnabled: s.checkInGraceWarnEnabled !== false,
    presenceEnabled: s.presenceEnabled !== false,
    presenceStart24: pickHHMM(s.presenceStart24, '09:01'),
    presenceEnd24: pickHHMM(s.presenceEnd24, '10:00'),
    presenceLeadMinutes: pickLead(s.presenceLeadMinutes, 10),
    checkOutEnabled: s.checkOutEnabled !== false,
    checkOutTime24: pickHHMM(s.checkOutTime24, '13:15'),
    checkOutLeadMinutes: pickLead(s.checkOutLeadMinutes, 10),
    shortWatchText: s.shortWatchText !== false,
  };
}

async function sendWebPush(
  subscription: StoredPushSubscription,
  payload: {
    title: string;
    body: string;
    tag: string;
    url?: string;
    urgent?: boolean;
  }
): Promise<{ ok: boolean; statusCode?: number; error?: string }> {
  try {
    await ensureCloudHydrated();
    await webpush.sendNotification(
      subscription,
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        tag: payload.tag,
        url: payload.url || '/?tab=attendance',
        urgent: payload.urgent !== false,
        vibrate: [350, 110, 350, 110, 480],
        dir: 'rtl',
        lang: 'ar',
      }),
      {
        TTL: 120,
        urgency: payload.urgent !== false ? 'high' : 'normal',
      }
    );
    return { ok: true };
  } catch (err: unknown) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number((err as { statusCode?: number }).statusCode)
        : undefined;
    if (statusCode === 404 || statusCode === 410) {
      subscriptions.delete(subscription.endpoint);
      persistSubscriptionsToDisk();
      void deleteSubscriptionFromCloud(subscription.endpoint);
    }
    return {
      ok: false,
      statusCode,
      error: err instanceof Error ? err.message : 'Push delivery failed',
    };
  }
}

function getKuwaitClock(): { dateKey: string; dayOfWeek: number; totalMinutes: number } {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
  const kuwait = new Date(utcMs + 3 * 60 * 60_000);
  const y = kuwait.getFullYear();
  const m = String(kuwait.getMonth() + 1).padStart(2, '0');
  const d = String(kuwait.getDate()).padStart(2, '0');
  return {
    dateKey: `${y}-${m}-${d}`,
    dayOfWeek: kuwait.getDay(), // 0=Sun .. 4=Thu, 5=Fri, 6=Sat
    totalMinutes: kuwait.getHours() * 60 + kuwait.getMinutes(),
  };
}

async function runScheduledPushTick(): Promise<void> {
  await ensureCloudHydrated();
  if (subscriptions.size === 0) return;

  const { dateKey, dayOfWeek, totalMinutes } = getKuwaitClock();
  if (lastPrunedDateKey !== dateKey) {
    firedTodayKeys.clear();
    lastPrunedDateKey = dateKey;
  }

  // Official Kuwait workweek: Sunday (0) through Thursday (4)
  if (dayOfWeek === 5 || dayOfWeek === 6) return;

  for (const record of subscriptions.values()) {
    const s = record.schedule;
    if (!s.enabled) continue;

    const subHash = crypto
      .createHash('sha1')
      .update(record.subscription.endpoint)
      .digest('hex')
      .slice(0, 12);

    const candidates: Array<{
      id: string;
      minute: number;
      title: string;
      body: string;
      urgent: boolean;
    }> = [];

    if (s.checkInEnabled) {
      const ciMin = parseHHMMToMinutes(s.checkInTime24, 7 * 60);
      candidates.push({
        id: `ci_${s.checkInTime24}`,
        minute: ciMin,
        title: s.shortWatchText ? '⌚ بصمة الحضور الآن' : '⌚ حان موعد تسجيل بصمة الحضور الآن',
        body: `التوقيت ${formatTimeHHMM12Ar(s.checkInTime24)} · ${s.shiftLabel}`,
        urgent: true,
      });

      if (s.checkInGraceWarnEnabled) {
        const graceMin = 8 * 60 + 20;
        if (Math.abs(graceMin - ciMin) >= 10) {
          candidates.push({
            id: 'ci_grace_0820',
            minute: graceMin,
            title: '⚠️ تنبيه حضور · متبقي 10 د',
            body: 'بادر ببصمة الحضور قبل انتهاء السماح الصباحي (08:30 ص)',
            urgent: true,
          });
        }
      }
    }

    if (s.presenceEnabled) {
      const pStart = parseHHMMToMinutes(s.presenceStart24, 9 * 60 + 1);
      const pEnd = parseHHMMToMinutes(s.presenceEnd24, 10 * 60);
      if (s.presenceLeadMinutes > 0) {
        candidates.push({
          id: `pr_lead_${s.presenceLeadMinutes}`,
          minute: pStart - s.presenceLeadMinutes,
          title: `⌚ التواجد بعد ${s.presenceLeadMinutes} د`,
          body: `تبدأ نافذة إثبات التواجد الساعة ${formatTimeHHMM12Ar(s.presenceStart24)}`,
          urgent: false,
        });
      }
      candidates.push({
        id: `pr_start_${s.presenceStart24}`,
        minute: pStart,
        title: '⌚ بدأت نافذة التواجد الآن',
        body: `سجّل بصمة التواجد حتى ${formatTimeHHMM12Ar(s.presenceEnd24)}`,
        urgent: true,
      });
      if (pEnd - pStart > 15) {
        candidates.push({
          id: `pr_end10_${s.presenceEnd24}`,
          minute: pEnd - 10,
          title: '⚠️ متبقي 10 د لإغلاق التواجد',
          body: `تنتهي نافذة التواجد الساعة ${formatTimeHHMM12Ar(s.presenceEnd24)}`,
          urgent: true,
        });
        candidates.push({
          id: `pr_end5_${s.presenceEnd24}`,
          minute: pEnd - 5,
          title: '🚨 عاجل: 5 دقائق على إغلاق التواجد!',
          body: `سجّل بصمة التواجد فوراً قبل ${formatTimeHHMM12Ar(s.presenceEnd24)}`,
          urgent: true,
        });
      }
    }

    if (s.checkOutEnabled) {
      const coMin = parseHHMMToMinutes(s.checkOutTime24, 13 * 60 + 15);
      if (s.checkOutLeadMinutes > 0) {
        candidates.push({
          id: `co_lead_${s.checkOutLeadMinutes}`,
          minute: coMin - s.checkOutLeadMinutes,
          title: `⌚ الانصراف بعد ${s.checkOutLeadMinutes} د`,
          body: `موعد بصمة الانصراف ${formatTimeHHMM12Ar(s.checkOutTime24)}`,
          urgent: false,
        });
      }
      candidates.push({
        id: `co_now_${s.checkOutTime24}`,
        minute: coMin,
        title: '⌚ حان موعد بصمة الانصراف',
        body: `الساعة ${formatTimeHHMM12Ar(s.checkOutTime24)} · يعطيك العافية`,
        urgent: true,
      });
    }

    for (const c of candidates) {
      if (totalMinutes === c.minute) {
        const dedupKey = `${dateKey}|${subHash}|${c.id}`;
        if (firedTodayKeys.has(dedupKey)) continue;
        firedTodayKeys.add(dedupKey);
        void sendWebPush(record.subscription, {
          title: c.title,
          body: c.body,
          tag: `injaz-sched-${c.id}-${dateKey}`,
          url: '/?tab=attendance',
          urgent: c.urgent,
        });
      }
    }
  }
}

export function registerSmartwatchPushRoutes(
  app: Express,
  isRateLimited: (key: string, maxPerMinute: number) => boolean
): void {
  // Warm up Cloud SQL hydration asynchronously on server boot
  void ensureCloudHydrated();

  if (!schedulerStarted) {
    schedulerStarted = true;
    setInterval(() => {
      void runScheduledPushTick();
    }, 30_000);
  }

  app.get('/api/push/vapid-public-key', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`push-key:${clientIp}`, 60)) {
      return res.status(429).json({ error: 'Too many requests' });
    }
    await ensureCloudHydrated();
    if (!vapidKeys) {
      return res.status(503).json({ error: 'VAPID keys not initialized' });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      publicKey: vapidKeys.publicKey,
      cloudPersisted: hasDatabaseEnv(),
    });
  });

  app.post('/api/push/subscribe', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`push-sub:${clientIp}`, 30)) {
      return res.status(429).json({ error: 'Too many subscription requests' });
    }
    await ensureCloudHydrated();
    const { subscription, schedule } = req.body || {};
    if (!isValidPushSubscription(subscription)) {
      return res.status(400).json({ error: 'Invalid push subscription payload' });
    }

    if (!subscriptions.has(subscription.endpoint) && subscriptions.size >= MAX_SUBSCRIPTIONS) {
      const firstKey = subscriptions.keys().next().value;
      if (firstKey) {
        subscriptions.delete(firstKey);
        void deleteSubscriptionFromCloud(firstKey);
      }
    }

    const record: PushRecord = {
      subscription: {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
        expirationTime: subscription.expirationTime ?? null,
      },
      schedule: sanitizeSchedule(schedule),
      updatedAt: new Date().toISOString(),
    };

    subscriptions.set(subscription.endpoint, record);
    persistSubscriptionsToDisk();
    await persistSubscriptionToCloud(record);

    return res.json({ ok: true, cloudPersisted: hasDatabaseEnv() });
  });

  app.post('/api/push/unsubscribe', async (req: Request, res: Response) => {
    await ensureCloudHydrated();
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
    if (endpoint) {
      subscriptions.delete(endpoint);
      persistSubscriptionsToDisk();
      await deleteSubscriptionFromCloud(endpoint);
    }
    return res.json({ ok: true });
  });

  app.post('/api/push/test', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`push-test:${clientIp}`, 15)) {
      return res.status(429).json({ error: 'يرجى الانتظار قليلاً قبل إرسال اختبار آخر.' });
    }
    await ensureCloudHydrated();

    const { endpoint, subscription, delaySeconds, title, body, tag, url, urgent } = req.body || {};
    let targetSub: StoredPushSubscription | null = null;
    if (isValidPushSubscription(subscription)) {
      targetSub = subscription;
    } else if (typeof endpoint === 'string' && subscriptions.has(endpoint)) {
      targetSub = subscriptions.get(endpoint)!.subscription;
    }

    if (!targetSub) {
      return res.status(400).json({ error: 'لا يوجد اشتراك إشعارات سحابية نشط لهذا الجهاز.' });
    }

    const safeTitle =
      typeof title === 'string' && title.trim()
        ? title.trim().slice(0, 120)
        : '⌚ اختبار تنبيه قارمن 7 · إنجاز';
    const safeBody =
      typeof body === 'string' && body.trim()
        ? body.trim().slice(0, 240)
        : 'تم توصيل التنبيه السحابي بنجاح إلى ساعتك الذكية!';
    const safeTag =
      typeof tag === 'string' && tag.trim()
        ? tag.trim().slice(0, 80)
        : `injaz-push-test-${Date.now()}`;
    const safeUrl =
      typeof url === 'string' && url.startsWith('/') ? url.slice(0, 120) : '/?tab=attendance';
    const delaySec = Math.max(0, Math.min(60, Math.round(Number(delaySeconds) || 0)));

    if (delaySec > 0) {
      setTimeout(() => {
        void sendWebPush(targetSub!, {
          title: safeTitle,
          body: safeBody,
          tag: safeTag,
          url: safeUrl,
          urgent: urgent !== false,
        });
      }, delaySec * 1000);
      return res.json({ ok: true, scheduledInSeconds: delaySec });
    }

    const result = await sendWebPush(targetSub, {
      title: safeTitle,
      body: safeBody,
      tag: safeTag,
      url: safeUrl,
      urgent: urgent !== false,
    });
    if (!result.ok) {
      return res.status(502).json({
        error:
          result.statusCode === 404 || result.statusCode === 410
            ? 'انتهت صلاحية اشتراك الإشعارات — يرجى إعادة تفعيل زر الإشعار السحابي.'
            : 'تعذر إيصال الإشعار السحابي للمتصفح حالياً.',
      });
    }
    return res.json({ ok: true, scheduledInSeconds: 0 });
  });
}
