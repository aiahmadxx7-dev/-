/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarPlus,
  CheckCircle2,
  Clock,
  CloudLightning,
  Copy,
  ExternalLink,
  Fingerprint,
  LogOut,
  RefreshCw,
  Repeat,
  Send,
  ShieldCheck,
  Smartphone,
  Timer,
  Vibrate,
  Watch,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { formatTimeHHMM12Ar } from '../utils/flexibleWorkHours.ts';
import {
  SmartwatchAlertSettings,
  SmartwatchDiagnostics,
  SmartwatchPhoneOs,
  SmartwatchPlatform,
  SmartwatchPushSchedulePayload,
  SmartwatchVibrationLevel,
  SMARTWATCH_ALERTS_UPDATED_EVENT,
  WatchLeadMinutes,
  buildGoogleCalendarQuickAddUrl,
  dispatchSmartwatchNotification,
  downloadSmartwatchIcsFile,
  ensureSmartwatchServiceWorker,
  getSmartwatchAlertSettings,
  getSmartwatchDiagnostics,
  saveSmartwatchAlertSettings,
  scheduleDelayedSmartwatchTest,
  subscribeSmartwatchWebPush,
  syncSmartwatchPushSchedule,
  unsubscribeSmartwatchWebPush,
} from '../utils/smartwatchAlerts.ts';
import { addNotification } from '../utils/storage.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';

interface SmartwatchAlertsCardProps {
  userId: string;
  contextLabel: string;
  checkInRecordedTime12?: string | null;
  presenceWindowStart24: string;
  presenceWindowEnd24: string;
  isPresenceRecordedToday?: boolean;
  isPresenceExemptToday?: boolean;
  departureTime24: string;
  isCheckOutRecordedToday?: boolean;
}

const PLATFORM_OPTIONS: Array<{
  id: SmartwatchPlatform;
  labelAr: string;
  labelEn: string;
  subAr: string;
  subEn: string;
}> = [
  {
    id: 'garmin',
    labelAr: 'Garmin · قارمن 7',
    labelEn: 'Garmin (Fenix 7)',
    subAr: 'Fenix 7 / Epix / Venu',
    subEn: 'Fenix 7 / Epix / Venu',
  },
  {
    id: 'apple_watch',
    labelAr: 'Apple Watch',
    labelEn: 'Apple Watch',
    subAr: 'عكس iOS + التقويم',
    subEn: 'iOS Mirror + Calendar',
  },
  {
    id: 'wear_os',
    labelAr: 'Galaxy / Wear OS',
    labelEn: 'Galaxy / Wear OS',
    subAr: 'Android + Google',
    subEn: 'Android + Google',
  },
  {
    id: 'huawei_other',
    labelAr: 'Huawei / أخرى',
    labelEn: 'Huawei / Other',
    subAr: 'Health + .ics',
    subEn: 'Health + .ics',
  },
];

const VIBRATION_OPTIONS: Array<{
  id: SmartwatchVibrationLevel;
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'gentle', labelAr: 'اهتزاز خفيف', labelEn: 'Gentle' },
  { id: 'balanced', labelAr: 'اهتزاز متوسط', labelEn: 'Balanced' },
  { id: 'strong', labelAr: 'اهتزاز قوي متكرر', labelEn: 'Strong Repeat' },
];

const LEAD_OPTIONS: WatchLeadMinutes[] = [0, 5, 10, 15];

function getPlatformSteps(
  platform: SmartwatchPlatform,
  phoneOs: SmartwatchPhoneOs,
  isEn: boolean
): string[] {
  if (platform === 'garmin') {
    if (phoneOs === 'ios') {
      return isEn
        ? [
            'Install Injaz to iPhone Home Screen (Safari → Share → Add to Home Screen) so iOS allows background Web Push, OR tap "2-Min Garmin Calendar Test (.ics)" below for instant offline wrist alerts.',
            'On iPhone: Settings → Notifications → Injaz → enable Lock Screen + Notification Center and set Show Previews to "Always" (required for Garmin Connect forwarding).',
            'On iPhone: Settings → Bluetooth → tap (i) next to Garmin Fenix 7 → turn ON "Share System Notifications".',
            'On Garmin Fenix 7: hold UP → Notifications & Alerts → Smart Notifications → General Use → Status: On, and verify Do Not Disturb is OFF.',
          ]
        : [
            'في iPhone: افتح التطبيق في Safari ثم «مشاركة ↑ ← إضافة إلى الشاشة الرئيسية» لتفعيل الإشعار السحابي بالخلفية، أو استخدم زر «تجربة تقويم قارمن خلال دقيقتين (.ics)» للمزامنة المضمونة 100% مع تقويم الساعة.',
            'في إعدادات iPhone: «الإشعارات ← إنجاز» ← فعّل (شاشة القفل + مركز الإشعارات) واجعل «إظهار المعاينات: دائماً (Always)» لأن قارمن لا تستقبل الإشعارات المخفية.',
            'في إعدادات iPhone: «البلوتوث ← علامة (i) بجانب ساعة قارمن 7» ← تأكد من تفعيل خيار «مشاركة إشعارات النظام (Share System Notifications)».',
            'في ساعة قارمن 7 نفسها: اضغط مطوّلاً على زر (UP) ← Notifications & Alerts ← Smart Notifications ← General Use ← Status: On، وتأكد من إيقاف وضع عدم الإزعاج (Do Not Disturb).',
          ];
    }
    return isEn
      ? [
          'Tap "Enable Cloud Background Push" above so alerts reach your phone even when the screen is locked and browser is closed.',
          'Open Garmin Connect app on Android → More → Settings → Notifications → App Notifications → switch ON "Chrome" (or Injaz app) AND "Calendar".',
          'On Garmin Fenix 7: hold UP → Notifications & Alerts → Smart Notifications → General Use → Status: On, and verify Do Not Disturb is OFF.',
          'For 100% offline Calendar Glance wrist vibration, tap "2-Min Garmin Calendar Test (.ics)" or "Add to Google Calendar" below.',
        ]
      : [
          'اضغط زر «تفعيل إشعارات الخلفية السحابية» بالأعلى ليصل التنبيه لهاتفك حتى مع قفل الشاشة وإغلاق المتصفح.',
          'افتح تطبيق Garmin Connect على أندرويد ← «المزيد (More) ← الإعدادات ← الإشعارات ← إشعارات التطبيقات (App Notifications)» ← فعّل متصفح (Chrome / تطبيق إنجاز) وتطبيق (التقويم Calendar).',
          'في ساعة قارمن 7: اضغط مطوّلاً على زر (UP) ← Notifications & Alerts ← Smart Notifications ← General Use ← Status: On، وتأكد من إيقاف وضع عدم الإزعاج (DND).',
          'لتنبيهات مضمونة 100% داخل تقويم قارمن (Calendar Glance) حتى بدون إنترنت، استخدم «تجربة تقويم قارمن خلال دقيقتين (.ics)» أو «إضافة لتقويم Google».',
        ];
  }
  if (platform === 'apple_watch') {
    return isEn
      ? [
          'Add Injaz to iPhone Home Screen (Safari → Share → Add to Home Screen), enable Cloud Background Push, then enable mirroring in the iPhone Watch app.',
          'Or tap "Sync Weekly (.ics)" to add Sun–Thu alarms directly into Apple Calendar so Apple Watch taps your wrist even offline.',
        ]
      : [
          'أضف التطبيق إلى الشاشة الرئيسية في iPhone (مشاركة ← إضافة للشاشة الرئيسية) وفعّل الإشعار السحابي، ثم من تطبيق Watch فعّل عكس تنبيهات iPhone.',
          'أو اضغط «مزامنة الأسبوع (.ics)» لإضافتها لتقويم iPhone فتصلك هزّات الساعة حتى مع إغلاق المتصفح.',
        ];
  }
  if (platform === 'wear_os') {
    return isEn
      ? [
          'Enable Cloud Background Push above, then in Galaxy Wearable / Wear OS app allow notifications for Chrome / Injaz and Calendar.',
          'For offline wrist alarms, tap "Sync Weekly (.ics)" or "Add to Google Calendar".',
        ]
      : [
          'فعّل الإشعار السحابي بالأعلى، ثم من تطبيق Galaxy Wearable أو Wear OS فعّل إشعارات المتصفح / إنجاز وتطبيق التقويم على الساعة.',
          'ولتنبيهات مضمونة 100% حتى بدون إنترنت، اضغط «مزامنة الأسبوع (.ics)» أو «إضافة لتقويم Google».',
        ];
  }
  return isEn
    ? [
        'Enable Cloud Background Push above, then allow Chrome / Injaz & Calendar notifications inside Huawei Health or your watch companion app.',
        'You can also import the (.ics) calendar schedule for guaranteed native wrist alarms.',
      ]
    : [
        'فعّل الإشعار السحابي بالأعلى ثم اسمح بعكس إشعارات المتصفح والتقويم داخل تطبيق Huawei Health أو تطبيق ساعتك الذكية.',
        'كما يمكنك استيراد ملف التقويم (.ics) ليصل تنبيه الحضور والتواجد والانصراف مباشرة إلى معصمك في موعده.',
      ];
}

export const SmartwatchAlertsCard: React.FC<SmartwatchAlertsCardProps> = ({
  userId,
  contextLabel,
  checkInRecordedTime12,
  presenceWindowStart24,
  presenceWindowEnd24,
  isPresenceRecordedToday = false,
  isPresenceExemptToday = false,
  departureTime24,
  isCheckOutRecordedToday = false,
}) => {
  const { isEn } = useLanguage();
  const [settings, setSettings] = useState<SmartwatchAlertSettings>(() =>
    getSmartwatchAlertSettings(userId)
  );
  const [diagnostics, setDiagnostics] = useState<SmartwatchDiagnostics | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const [delayedCountdown, setDelayedCountdown] = useState<number>(0);
  const [isActivatingPush, setIsActivatingPush] = useState(false);
  const [isActivatingSw, setIsActivatingSw] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const cancelDelayedRef = useRef<(() => void) | null>(null);

  const buildPushSchedule = useCallback(
    (s: SmartwatchAlertSettings): SmartwatchPushSchedulePayload => ({
      userId,
      shiftLabel: contextLabel,
      platform: s.platform,
      enabled: s.enabled,
      checkInEnabled: s.checkInEnabled,
      checkInTime24: s.checkInTime24,
      checkInGraceWarnEnabled: s.checkInGraceWarnEnabled,
      presenceEnabled: s.presenceEnabled,
      presenceStart24: presenceWindowStart24,
      presenceEnd24: presenceWindowEnd24,
      presenceLeadMinutes: s.presenceLeadMinutes,
      checkOutEnabled: s.checkOutEnabled,
      checkOutTime24: departureTime24,
      checkOutLeadMinutes: s.checkOutLeadMinutes,
      shortWatchText: s.shortWatchText,
    }),
    [userId, contextLabel, presenceWindowStart24, presenceWindowEnd24, departureTime24]
  );

  const refreshDiagnostics = useCallback(async () => {
    const diag = await getSmartwatchDiagnostics();
    setDiagnostics(diag);
    return diag;
  }, []);

  useEffect(() => {
    setSettings(getSmartwatchAlertSettings(userId));
  }, [userId]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      await ensureSmartwatchServiceWorker(2000);
      const diag = await getSmartwatchDiagnostics();
      if (active) setDiagnostics(diag);
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onUpdated = () => {
      setSettings(getSmartwatchAlertSettings(userId));
    };
    window.addEventListener(SMARTWATCH_ALERTS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(SMARTWATCH_ALERTS_UPDATED_EVENT, onUpdated);
  }, [userId]);

  // Auto-sync updated shift times / toggles with Server Web Push if already subscribed
  useEffect(() => {
    if (!diagnostics?.pushSubscribed) return;
    const timer = window.setTimeout(() => {
      void syncSmartwatchPushSchedule(buildPushSchedule(settings));
    }, 600);
    return () => window.clearTimeout(timer);
  }, [diagnostics?.pushSubscribed, settings, buildPushSchedule]);

  useEffect(() => {
    if (delayedCountdown <= 0) return;
    const timer = window.setInterval(() => {
      setDelayedCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [delayedCountdown]);

  useEffect(() => {
    return () => {
      if (cancelDelayedRef.current) cancelDelayedRef.current();
    };
  }, []);

  const updateSettings = (patch: Partial<SmartwatchAlertSettings>) => {
    setSettings((prev) => {
      const next: SmartwatchAlertSettings = { ...prev, ...patch };
      saveSmartwatchAlertSettings(userId, next);
      return next;
    });
  };

  const watchDisplayName =
    settings.platform === 'garmin'
      ? isEn
        ? 'Garmin Fenix 7'
        : 'ساعة قارمن 7'
      : settings.platform === 'apple_watch'
        ? 'Apple Watch'
        : settings.platform === 'wear_os'
          ? 'Galaxy / Wear OS'
          : isEn
            ? 'Smartwatch'
            : 'ساعتك الذكية';

  const handleActivateServiceWorker = async () => {
    setIsActivatingSw(true);
    const reg = await ensureSmartwatchServiceWorker(4000);
    const diag = await refreshDiagnostics();
    setIsActivatingSw(false);
    if (reg?.active || diag.serviceWorkerActive) {
      setFeedback({
        type: 'success',
        text: isEn
          ? 'Background engine (Service Worker) is now active!'
          : 'تم تفعيل محرك الخلفية (Service Worker) بنجاح! يمكنك الآن تفعيل الإشعار السحابي والاختبار.',
      });
    } else {
      setFeedback({
        type: 'error',
        text: isEn
          ? 'Could not activate Service Worker inside this frame — open the direct app URL first.'
          : 'تعذر تفعيل محرك الخلفية داخل هذا الإطار — افتح التطبيق بالرابط المباشر في متصفح الهاتف أو استخدم مزامنة التقويم (.ics).',
      });
    }
  };

  const handleEnableCloudPush = async () => {
    setIsActivatingPush(true);
    setFeedback(null);
    const res = await subscribeSmartwatchWebPush(buildPushSchedule(settings));
    await refreshDiagnostics();
    setIsActivatingPush(false);
    if (res.ok) {
      setFeedback({
        type: 'success',
        text: isEn
          ? `Cloud background push enabled & synced with ${watchDisplayName}! Now run the 15s Lock-Screen Test.`
          : `تم تفعيل ومزامنة الإشعارات السحابية بالخلفية مع ${watchDisplayName} بنجاح! اضغط الآن «اختبار قفل الشاشة (15 ثانية)» واقفل هاتفك لتتأكد من اهتزاز ساعتك.`,
      });
    } else {
      setFeedback({
        type: 'error',
        text:
          res.error ||
          (isEn
            ? 'Could not enable cloud push in this browser. Use the 2-Min Calendar Sync (.ics) below!'
            : 'تعذر تفعيل الإشعارات السحابية في هذا المتصفح — استخدم «تجربة تقويم قارمن خلال دقيقتين (.ics)» بالأسفل فهو يعمل 100% بدون قيود المتصفح.'),
      });
    }
  };

  const handleDisableCloudPush = async () => {
    setIsActivatingPush(true);
    await unsubscribeSmartwatchWebPush();
    await refreshDiagnostics();
    setIsActivatingPush(false);
    setFeedback({
      type: 'info',
      text: isEn
        ? 'Cloud background push disabled on this device.'
        : 'تم إيقاف الإشعارات السحابية بالخلفية على هذا الجهاز.',
    });
  };

  const handleRequestPermissionOnly = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setFeedback({
        type: 'info',
        text: isEn
          ? 'On iPhone Safari, add Injaz to Home Screen first — or use Calendar Sync (.ics) below for Garmin 7.'
          : 'في iPhone Safari يجب إضافة التطبيق للشاشة الرئيسية لتفعيل إشعارات النظام، أو استخدم مزامنة التقويم (.ics) لقارمن 7 مباشرة بالأسفل.',
      });
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      await ensureSmartwatchServiceWorker(2500);
      await refreshDiagnostics();
      if (perm === 'granted') {
        setFeedback({
          type: 'success',
          text: isEn
            ? 'Notification permission granted! Now tap "Enable Cloud Push" for locked-screen Garmin delivery.'
            : 'تم منح إذن الإشعارات بنجاح! اضغط الآن «تفعيل الإشعارات السحابية» لضمان وصول التنبيه عند قفل الهاتف.',
        });
      } else {
        setFeedback({
          type: 'error',
          text: isEn
            ? 'Permission was blocked. Enable notifications in browser/phone settings or use Calendar (.ics).'
            : 'لم يتم منح إذن الإشعارات — يمكنك تفعيله من إعدادات المتصفح/الهاتف، أو استخدام مزامنة تقويم قارمن (.ics) المضمونة.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        text: isEn
          ? 'This embedded frame blocks permission requests. Open the direct app URL first.'
          : 'المعاينة المدمجة تمنع طلب إذن الإشعارات — افتح التطبيق بالرابط المباشر بالأعلى أو استخدم مزامنة التقويم (.ics).',
      });
    }
  };

  const handleInstantTest = async () => {
    setFeedback(null);
    if (diagnostics?.notificationPermission === 'default') {
      await handleRequestPermissionOnly();
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    }
    const title = settings.shortWatchText
      ? `⌚ اختبار ${watchDisplayName} · إنجاز`
      : `⌚ تنبيه تجريبي لساعة ${watchDisplayName} — منظومة إنجاز`;
    const body = `نافذة التواجد: ${formatTimeHHMM12Ar(
      presenceWindowStart24
    )} – ${formatTimeHHMM12Ar(presenceWindowEnd24)} · الانصراف ${formatTimeHHMM12Ar(
      departureTime24
    )}`;

    const res = await dispatchSmartwatchNotification(
      {
        title,
        body,
        tag: `injaz-watch-instant-${Date.now()}`,
        vibrationLevel: settings.vibrationLevel,
        urgent: true,
        url: '/?tab=attendance',
      },
      { preferWebPush: Boolean(diagnostics?.pushSubscribed) }
    );

    if (res.ok) {
      addNotification({
        title: `⌚ اختبار فوري (${watchDisplayName})`,
        message: body,
        type: 'presence',
      });
      const viaLabel =
        res.via === 'web_push'
          ? 'عبر الإشعار السحابي الحقيقي (Web Push)'
          : res.via === 'service_worker'
            ? 'عبر محرك الخلفية (Service Worker)'
            : 'عبر إشعارات المتصفح';
      setFeedback({
        type: 'success',
        text: isEn
          ? `Instant alert sent! Note: Garmin Connect forwards alerts best when your phone screen is locked — try the 15s Lock-Screen Test next.`
          : `تم إرسال التنبيه الفوري بنجاح (${viaLabel}). ملاحظة مهمة لقارمن 7: الهاتف يمرر الإشعار للساعة بشكل أفضل عندما تكون الشاشة مقفلة — جرّب «اختبار قفل الشاشة (15 ثانية)» الآن!`,
      });
    } else {
      setFeedback({
        type: 'error',
        text:
          res.error ||
          (isEn
            ? 'Could not dispatch OS alert. Try the 2-Min Garmin Calendar Test (.ics) below!'
            : 'تعذر إرسال إشعار النظام — جرّب زر «تجربة تقويم قارمن خلال دقيقتين (.ics)» المضمون بالأسفل.'),
      });
    }
  };

  const handleDelayedWatchTest = async () => {
    setFeedback(null);
    if (diagnostics?.notificationPermission === 'default') {
      await handleRequestPermissionOnly();
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    }

    if (cancelDelayedRef.current) {
      cancelDelayedRef.current();
      cancelDelayedRef.current = null;
    }

    const title = `⌚ اختبار قفل الشاشة (${watchDisplayName})`;
    const body = `نجح الربط! تنبيه البصمة وصل إلى ${watchDisplayName} والهاتف مقفل · منظومة إنجاز`;

    const res = await scheduleDelayedSmartwatchTest(
      {
        title,
        body,
        tag: `injaz-watch-delayed-${Date.now()}`,
        vibrationLevel: settings.vibrationLevel,
        urgent: true,
        url: '/?tab=attendance',
      },
      15_000
    );

    if (res.ok) {
      cancelDelayedRef.current = res.cancel || null;
      setDelayedCountdown(15);
      const modeHint =
        res.via === 'web_push'
          ? 'عبر الخادم السحابي الحقيقي (APNs/FCM) — سيصل حتى لو أغلقت التطبيق!'
          : res.via === 'service_worker_timer'
            ? 'عبر محرك الخلفية (Service Worker)'
            : 'عبر مؤقت المتصفح';
      setFeedback({
        type: 'info',
        text: isEn
          ? `Scheduled! Lock your phone screen RIGHT NOW — alert will arrive on ${watchDisplayName} in 15 seconds.`
          : `اقفل شاشة الهاتف الآن فوراً! سيصل التنبيه إلى ${watchDisplayName} خلال 15 ثانية (${modeHint}).`,
      });
    } else {
      setFeedback({
        type: 'error',
        text:
          res.error ||
          (isEn
            ? 'Could not schedule delayed alert. Use the 2-Min Garmin Calendar Test (.ics) below.'
            : 'تعذر جدولة الاختبار المؤجل — استخدم «تجربة تقويم قارمن خلال دقيقتين (.ics)» بالأسفل.'),
      });
    }
  };

  const handleSyncIcs = (mode: 'today' | 'weekly' | 'quick_test') => {
    const ok = downloadSmartwatchIcsFile({
      mode,
      shiftLabel: contextLabel,
      watchName: settings.platform === 'garmin' ? 'قارمن 7' : watchDisplayName,
      checkInEnabled: settings.checkInEnabled,
      checkInTime24: settings.checkInTime24,
      checkInGraceWarnEnabled: settings.checkInGraceWarnEnabled,
      presenceEnabled: settings.presenceEnabled,
      presenceStart24: presenceWindowStart24,
      presenceEnd24: presenceWindowEnd24,
      presenceLeadMinutes: settings.presenceLeadMinutes,
      checkOutEnabled: settings.checkOutEnabled,
      checkOutTime24: departureTime24,
      checkOutLeadMinutes: settings.checkOutLeadMinutes,
    });

    if (ok) {
      if (mode === 'quick_test') {
        setFeedback({
          type: 'success',
          text: isEn
            ? '2-Minute Garmin Calendar test opened! Tap "Add" in Calendar, lock your phone, and feel your Garmin 7 vibrate in 1–2 minutes.'
            : 'تم تجهيز حدث اختبار تقويم قارمن (بعد دقيقتين)! اضغط «إضافة / حفظ» في التقويم ثم اقفل هاتفك وستظهر وتهتز ساعة قارمن 7 خلال دقيقة إلى دقيقتين.',
        });
      } else {
        setFeedback({
          type: 'success',
          text:
            mode === 'weekly'
              ? isEn
                ? 'Weekly (Sun–Thu) Calendar alerts ready! Tap "Add All" — Garmin Connect syncs them automatically to your Fenix 7 Calendar Glance.'
                : 'تم فتح جدول تنبيهات الأسبوع (الأحد–الخميس .ics)! اضغط «إضافة الكل» في التقويم وسيتزامن تلقائياً مع تقويم ساعة قارمن 7 ويعمل حتى بدون إنترنت.'
              : isEn
                ? 'Today’s Calendar alerts (.ics) opened! Tap "Add All" to sync with your watch.'
                : 'تم فتح تنبيهات اليوم (.ics)! اضغط «إضافة الكل» في التقويم ليصلك التنبيه والاهتزاز مباشرة على ساعة قارمن 7.',
        });
      }
    } else {
      setFeedback({
        type: 'error',
        text: isEn
          ? 'Could not generate calendar file.'
          : 'تعذر تجهيز ملف التقويم (.ics) حالياً.',
      });
    }
  };

  const handleCopyDirectUrl = async () => {
    const url = diagnostics?.directAppUrl || `${window.location.origin}/?tab=attendance`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const googleCalPresenceUrl = buildGoogleCalendarQuickAddUrl({
    title: '⌚ بصمة إثبات التواجد · إنجاز',
    details: `نافذة بصمة إثبات التواجد (${contextLabel}): ${formatTimeHHMM12Ar(
      presenceWindowStart24
    )} – ${formatTimeHHMM12Ar(presenceWindowEnd24)}`,
    startHHMM: presenceWindowStart24,
    endHHMM: presenceWindowEnd24,
    weekly: true,
  });

  const activeTriggersCount =
    (settings.enabled ? 1 : 0) *
    ((settings.checkInEnabled ? 1 + (settings.checkInGraceWarnEnabled ? 1 : 0) : 0) +
      (settings.presenceEnabled ? 2 : 0) +
      (settings.checkOutEnabled ? 1 + (settings.checkOutLeadMinutes > 0 ? 1 : 0) : 0));

  const setupSteps = getPlatformSteps(settings.platform, settings.phoneOs, isEn);

  const isIframeBlocked = Boolean(diagnostics?.isInIframe);
  const isIosNotStandalone = Boolean(diagnostics?.isIOS && !diagnostics?.isStandalone);
  const permStatus = diagnostics?.notificationPermission || 'default';
  const swActive = Boolean(diagnostics?.serviceWorkerActive);
  const pushSubscribed = Boolean(diagnostics?.pushSubscribed);

  return (
    <div className="mt-6 rounded-3xl border border-cyan-200 dark:border-cyan-500/30 bg-gradient-to-br from-cyan-50/80 via-white to-indigo-50/60 dark:from-cyan-950/30 dark:via-slate-900 dark:to-indigo-950/20 p-5 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-cyan-200/70 dark:border-cyan-500/20">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-cyan-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Watch className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                {isEn
                  ? 'Smartwatch Alerts (Garmin 7 · Apple · Galaxy)'
                  : 'تنبيهات الساعات الذكية (قارمن 7 · Apple · Galaxy)'}
              </h4>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${
                  settings.enabled
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30'
                    : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                }`}
              >
                {settings.enabled
                  ? isEn
                    ? `Active (${activeTriggersCount} alerts)`
                    : `مفعّل (${activeTriggersCount} تنبيهات)`
                  : isEn
                    ? 'Paused'
                    : 'متوقف مؤقتاً'}
              </span>
              {pushSubscribed && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg border bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-500/30 inline-flex items-center gap-1">
                  <CloudLightning className="w-3 h-3" />
                  <span>{isEn ? 'Cloud Push Ready' : 'إشعار سحابي نشط'}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {isEn
                ? `Dual-engine wrist delivery (Real Background Web Push + Offline Calendar Glance .ics) for ${contextLabel}.`
                : `توصيل مزدوج مضمون لمعصمك (إشعارات سحابية حقيقية للخلفية + مزامنة تقويم قارمن .ics بدون إنترنت) لمواعيد ${contextLabel}.`}
            </p>
          </div>
        </div>

        {/* Master Toggle */}
        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none self-start sm:self-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 shadow-xs">
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => updateSettings({ enabled: e.target.checked })}
            className="w-4 h-4 accent-cyan-600 rounded cursor-pointer"
          />
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
            {isEn ? 'Enable watch alerts' : 'تفعيل تنبيهات الساعة'}
          </span>
        </label>
      </div>

      {/* Live Diagnostic & 1-Click Auto-Fix Readiness Panel */}
      <div className="mt-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
            <ShieldCheck className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>
              {isEn
                ? 'Live Watch Connection Readiness & Auto-Fix'
                : 'فحص جاهزية التوصيل لساعة قارمن 7 والإصلاح الفوري'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refreshDiagnostics()}
            className="text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{isEn ? 'Refresh check' : 'تحديث الفحص'}</span>
          </button>
        </div>

        {/* Blocker Alert if opened inside embedded preview iframe */}
        {isIframeBlocked && (
          <div className="mb-3 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/35 p-3 text-xs text-amber-950 dark:text-amber-200 space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <strong>
                  {isEn
                    ? 'Important: You are viewing the app inside an embedded frame.'
                    : 'سبب مهم لعدم وصول الإشعارات: التطبيق مفتوح داخل نافذة معاينة مدمجة!'}
                </strong>{' '}
                {isEn
                  ? 'Browsers block OS & Garmin Connect push notifications inside iframes. Open the direct app URL in Safari/Chrome OR use the guaranteed Calendar Sync (.ics) below.'
                  : 'المتصفحات تمنع إشعارات النظام وساعة قارمن داخل الإطارات المدمجة. افتح التطبيق بالرابط المباشر في Safari أو Chrome، أو استخدم مزامنة تقويم قارمن (.ics) بالأسفل فهي تعمل فوراً.'}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <a
                href={diagnostics?.directAppUrl || '/?tab=attendance'}
                target="_top"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isEn ? 'Open Direct App URL' : 'فتح التطبيق مباشرة (خارج الإطار)'}</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopyDirectUrl()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 font-bold text-[11px] hover:bg-amber-100/60 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>
                  {copiedUrl
                    ? isEn
                      ? 'Link copied!'
                      : 'تم نسخ الرابط!'
                    : isEn
                      ? 'Copy direct link for phone'
                      : 'نسخ الرابط لفتحه على الهاتف'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* iOS Safari Standalone Warning */}
        {isIosNotStandalone && !isIframeBlocked && (
          <div className="mb-3 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/80 dark:bg-indigo-950/30 p-3 text-xs text-indigo-950 dark:text-indigo-200 flex items-start gap-2">
            <Smartphone className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong>
                {isEn ? 'iPhone + Garmin 7 Tip:' : 'معلومة مهمة لمستخدمي iPhone + قارمن 7:'}
              </strong>{' '}
              {isEn
                ? 'Apple requires adding this web app to your Home Screen (Safari Share → Add to Home Screen) for Push Notifications — OR simply tap "2-Min Garmin Calendar Test (.ics)" below which works immediately without installing!'
                : 'نظام iOS يشترط إضافة التطبيق للشاشة الرئيسية (زر المشاركة ↑ ← إضافة للشاشة الرئيسية) لتعمل إشعارات الويب، أو يمكنك استخدام «مزامنة تقويم قارمن (.ics)» بالأسفل فوراً بدون تثبيت وتصلك الهزات على قارمن 7 100%!'}
            </div>
          </div>
        )}

        {/* 4 Status Diagnostic Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* 1. Notification Permission */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                {isEn ? '1. OS Permission' : '1. إذن الإشعارات'}
              </span>
              {permStatus === 'granted' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : permStatus === 'denied' ? (
                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              )}
            </div>
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {permStatus === 'granted'
                ? isEn
                  ? 'Allowed'
                  : 'مسموح ومفعّل'
                : permStatus === 'denied'
                  ? isEn
                    ? 'Blocked in browser'
                    : 'محظور من المتصفح'
                  : permStatus === 'unsupported'
                    ? isEn
                      ? 'Use Home Screen / .ics'
                      : 'استخدم .ics أو الشاشة الرئيسية'
                    : isEn
                      ? 'Needs approval'
                      : 'بانتظار الموافقة'}
            </div>
            {permStatus === 'default' && (
              <button
                type="button"
                onClick={() => void handleRequestPermissionOnly()}
                className="w-full py-1.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold transition-colors cursor-pointer"
              >
                {isEn ? 'Allow Now' : 'السماح الآن'}
              </button>
            )}
          </div>

          {/* 2. Service Worker Engine */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                {isEn ? '2. Background Engine' : '2. محرك الخلفية (SW)'}
              </span>
              {swActive ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              )}
            </div>
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {swActive
                ? isEn
                  ? 'Active & Ready'
                  : 'نشط وجاهز'
                : isEn
                  ? 'Not active yet'
                  : 'غير مفعّل بعد'}
            </div>
            {!swActive && (
              <button
                type="button"
                disabled={isActivatingSw}
                onClick={() => void handleActivateServiceWorker()}
                className="w-full py-1.5 px-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-[11px] font-bold transition-colors cursor-pointer"
              >
                {isActivatingSw
                  ? isEn
                    ? 'Activating...'
                    : 'جاري التفعيل...'
                  : isEn
                    ? 'Activate Engine'
                    : 'تفعيل المحرك الآن'}
              </button>
            )}
          </div>

          {/* 3. Real Cloud Web Push (Locked-screen Garmin Delivery) */}
          <div className="rounded-xl border border-cyan-200 dark:border-cyan-500/35 bg-cyan-50/60 dark:bg-cyan-950/25 p-2.5 flex flex-col justify-between gap-2 sm:col-span-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-extrabold text-cyan-900 dark:text-cyan-200 flex items-center gap-1.5">
                <CloudLightning className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>
                  {isEn
                    ? '3. Cloud Lock-Screen Push (Wakes Phone → Garmin 7)'
                    : '3. الإشعار السحابي للخلفية (يوصل التنبيه لقارمن 7 والهاتف مقفل)'}
                </span>
              </span>
              {pushSubscribed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Bell className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {pushSubscribed
                  ? isEn
                    ? 'Connected! Sun–Thu schedule is synced to cloud push.'
                    : 'متصل ومزامن! مواعيد الحضور والتواجد والانصراف تصل تلقائياً حتى لو أغلقت المتصفح.'
                  : isEn
                    ? 'Activate once so alerts arrive on Garmin 7 even with screen locked.'
                    : 'فعّله مرة واحدة ليصل التنبيه لهاتفك وساعة قارمن 7 حتى عند قفل الشاشة.'}
              </span>
              {pushSubscribed ? (
                <button
                  type="button"
                  disabled={isActivatingPush}
                  onClick={() => void handleDisableCloudPush()}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                >
                  {isEn ? 'Disconnect' : 'إيقاف السحابي'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isActivatingPush}
                  onClick={() => void handleEnableCloudPush()}
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 text-white text-[11px] font-extrabold transition-colors cursor-pointer shrink-0 shadow-xs"
                >
                  {isActivatingPush
                    ? isEn
                      ? 'Connecting...'
                      : 'جاري التفعيل...'
                    : isEn
                      ? 'Enable Cloud Push for Garmin 7'
                      : 'تفعيل الإشعار السحابي لقارمن 7'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Watch Platform Selector (Garmin 7 First!) */}
      <div className="mt-4">
        <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
          <Watch className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
          <span>{isEn ? 'Select Your Smartwatch' : 'اختر نوع ساعتك الذكية'}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PLATFORM_OPTIONS.map((p) => {
            const active = settings.platform === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => updateSettings({ platform: p.id })}
                className={`text-start rounded-xl px-3 py-2.5 border transition-all cursor-pointer ${
                  active
                    ? 'bg-cyan-600 text-white border-cyan-600 shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-cyan-400'
                }`}
              >
                <div className="text-xs font-extrabold truncate">
                  {isEn ? p.labelEn : p.labelAr}
                </div>
                <div
                  className={`text-[10px] mt-0.5 truncate ${
                    active ? 'text-cyan-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isEn ? p.subEn : p.subAr}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* TWO-PATH GUARANTEED DELIVERY PANEL */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Path A: Live Push & 15s Lock-Screen Watch Test */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
              <Send className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>
                {isEn
                  ? `Path 1: Live Notification Test (${watchDisplayName})`
                  : `المسار الأول: اختبار الإشعار المباشر (${watchDisplayName})`}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              {isEn
                ? 'Garmin Connect mirrors phone notifications to your wrist mainly when your phone is locked. Use the 15-second test and lock your phone right away.'
                : 'تطبيق Garmin Connect ينقل الإشعارات لساعة قارمن 7 بشكل مثالي عند قفل شاشة الهاتف. اضغط «اختبار قفل الشاشة (15 ثانية)» ثم اقفل هاتفك فوراً.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleInstantTest()}
              className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isEn ? 'Send Instant Alert' : 'إرسال تنبيه فوري'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDelayedWatchTest()}
              className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>
                {delayedCountdown > 0
                  ? isEn
                    ? `Lock phone now... (${delayedCountdown}s)`
                    : `اقفل الهاتف الآن... (${delayedCountdown} ث)`
                  : isEn
                    ? '15s Lock-Screen Test'
                    : 'اختبار قفل الشاشة (15 ثانية)'}
              </span>
            </button>
          </div>
        </div>

        {/* Path B: 100% Guaranteed Offline Garmin Calendar Glance Sync (.ics) */}
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/35 bg-gradient-to-br from-emerald-50/80 to-teal-50/50 dark:from-emerald-950/30 dark:to-teal-950/20 p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-950 dark:text-emerald-200">
                <CalendarPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {isEn
                    ? 'Path 2: Guaranteed Garmin Calendar Glance (.ics)'
                    : 'المسار الثاني (مضمون 100% لقارمن 7): تقويم الساعة (.ics)'}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white shrink-0">
                <WifiOff className="w-2.5 h-2.5" />
                <span>{isEn ? 'Works Offline' : 'بدون إنترنت'}</span>
              </span>
            </div>
            <p className="text-[11px] text-emerald-900/85 dark:text-emerald-200/85 mt-1 leading-relaxed">
              {isEn
                ? 'Adds alerts natively to your phone Calendar → syncs directly into Garmin Fenix 7 Calendar Glance with strong native wrist vibration even if browser is closed.'
                : 'يضيف التنبيهات لتقويم الهاتف (Apple / Google) فتظهر مباشرة في ويدجت التقويم بساعة قارمن 7 وتهتز الساعة في الموعد حتى لو كان المتصفح مغلقاً تماماً!'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSyncIcs('quick_test')}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              <Watch className="w-4 h-4" />
              <span>
                {isEn
                  ? '2-Minute Live Garmin Calendar Test (.ics)'
                  : 'تجربة تقويم قارمن 7 خلال دقيقتين (.ics) — موصى به'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSyncIcs('today')}
              className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-slate-800 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-500/40 text-xs font-bold transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>{isEn ? 'Sync Today (.ics)' : 'مزامنة اليوم (.ics)'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSyncIcs('weekly')}
              className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-slate-800 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-500/40 text-xs font-bold transition-colors cursor-pointer"
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>{isEn ? 'Weekly Sun–Thu (.ics)' : 'الأسبوع (أحد–خميس)'}</span>
            </button>
            <a
              href={googleCalPresenceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-colors"
              title={isEn ? 'Add recurring Presence alert to Google Calendar' : 'إضافة تنبيه التواجد مباشرة لتقويم Google'}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isEn ? 'Google Cal' : 'تقويم Google'}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mt-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold border flex items-start gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
              : feedback.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200'
                : 'bg-cyan-50 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-500/30 text-cyan-900 dark:text-cyan-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : feedback.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <Bell className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{feedback.text}</span>
        </div>
      )}

      {/* 3 Attendance Alert Schedule Cards */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* 1. Check-in */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-3.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {isEn ? 'Check-In Alert' : 'بصمة الحضور'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {checkInRecordedTime12
                    ? isEn
                      ? `Logged at ${checkInRecordedTime12}`
                      : `مسجلة اليوم (${checkInRecordedTime12})`
                    : formatTimeHHMM12Ar(settings.checkInTime24)}
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.checkInEnabled}
              onChange={(e) => updateSettings({ checkInEnabled: e.target.checked })}
              className="w-4 h-4 accent-emerald-600 cursor-pointer"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span>{isEn ? 'Morning reminder time' : 'موعد التنبيه الصباحي'}</span>
              <input
                type="time"
                value={settings.checkInTime24}
                onChange={(e) => updateSettings({ checkInTime24: e.target.value })}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-xs"
              />
            </label>
            <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.checkInGraceWarnEnabled}
                onChange={(e) => updateSettings({ checkInGraceWarnEnabled: e.target.checked })}
                className="w-3.5 h-3.5 accent-emerald-600 cursor-pointer"
              />
              <span>
                {isEn
                  ? 'Warn at 08:20 AM (10m before grace ends)'
                  : 'تحذير 08:20 ص قبل انتهاء السماح الصباحي'}
              </span>
            </label>
          </div>
        </div>

        {/* 2. Presence Window */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-3.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                <Fingerprint className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {isEn ? 'Presence Window' : 'بصمة إثبات التواجد'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isPresenceRecordedToday
                    ? isEn
                      ? 'Completed today'
                      : 'تم توثيقها اليوم'
                    : isPresenceExemptToday
                      ? isEn
                        ? 'Exempt today'
                        : 'معفى اليوم'
                      : `${formatTimeHHMM12Ar(presenceWindowStart24)} – ${formatTimeHHMM12Ar(
                          presenceWindowEnd24
                        )}`}
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.presenceEnabled}
              onChange={(e) => updateSettings({ presenceEnabled: e.target.checked })}
              className="w-4 h-4 accent-amber-600 cursor-pointer"
            />
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              {isEn ? 'Early wrist reminder before window opens:' : 'التذكير المسبق قبل فتح النافذة:'}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {LEAD_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => updateSettings({ presenceLeadMinutes: mins })}
                  className={`py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    settings.presenceLeadMinutes === mins
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                  }`}
                >
                  {mins === 0 ? (isEn ? 'Exact' : 'الوقت') : isEn ? `${mins}m` : `${mins} د`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Check-Out */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-3.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
                <LogOut className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                  {isEn ? 'Check-Out Alert' : 'بصمة الانصراف'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isCheckOutRecordedToday
                    ? isEn
                      ? 'Logged today'
                      : 'تم تسجيلها اليوم'
                    : formatTimeHHMM12Ar(departureTime24)}
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.checkOutEnabled}
              onChange={(e) => updateSettings({ checkOutEnabled: e.target.checked })}
              className="w-4 h-4 accent-indigo-600 cursor-pointer"
            />
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              {isEn ? 'Early reminder before departure:' : 'التذكير المسبق قبل الانصراف:'}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {LEAD_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => updateSettings({ checkOutLeadMinutes: mins })}
                  className={`py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    settings.checkOutLeadMinutes === mins
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                  }`}
                >
                  {mins === 0 ? (isEn ? 'Exact' : 'الوقت') : isEn ? `${mins}m` : `${mins} د`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Vibration & Concise Text Options */}
      <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/70 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
            <Vibrate className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>{isEn ? 'Vibration:' : 'نمط الاهتزاز:'}</span>
          </span>
          <div className="flex items-center gap-1.5">
            {VIBRATION_OPTIONS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => updateSettings({ vibrationLevel: v.id })}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  settings.vibrationLevel === v.id
                    ? 'bg-cyan-600 text-white border-cyan-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {isEn ? v.labelEn : v.labelAr}
              </button>
            ))}
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.shortWatchText}
            onChange={(e) => updateSettings({ shortWatchText: e.target.checked })}
            className="w-3.5 h-3.5 accent-cyan-600 cursor-pointer"
          />
          <span>
            {isEn
              ? 'Concise text optimized for Garmin / small watch screens'
              : 'نص مختصر واضح لشاشة ساعة قارمن والساعات الذكية'}
          </span>
        </label>
      </div>

      {/* Tailored Setup Checklist (with iPhone vs Android Toggle for Garmin 7!) */}
      <div className="mt-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
            <Smartphone className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>
              {settings.platform === 'garmin'
                ? isEn
                  ? 'Garmin Fenix 7 Activation Checklist'
                  : 'خطوات تفعيل التنبيهات على ساعة قارمن 7 (Garmin Connect)'
                : isEn
                  ? `Setup Guide for ${watchDisplayName}`
                  : `دليل التفعيل السريع لساعة ${watchDisplayName}`}
            </span>
          </div>

          {settings.platform === 'garmin' && (
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5">
              {(['ios', 'android'] as SmartwatchPhoneOs[]).map((os) => (
                <button
                  key={os}
                  type="button"
                  onClick={() => updateSettings({ phoneOs: os })}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    settings.phoneOs === os
                      ? 'bg-cyan-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {os === 'ios' ? 'iPhone (iOS)' : 'Android'}
                </button>
              ))}
            </div>
          )}
        </div>

        <ol className="space-y-2">
          {setupSteps.map((step, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed"
            >
              <span className="w-5 h-5 rounded-md bg-cyan-100 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};
