/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { PresenceAttendanceRecord, UserProfile } from '../types.ts';
import {
  extractArrivalHHMMFromRecord,
  formatTimeHHMM12Ar,
} from '../utils/flexibleWorkHours.ts';
import {
  addNotification,
  getMonthlyWorkPermissionStats,
  WORK_PERMISSIONS_UPDATED_EVENT,
} from '../utils/storage.ts';
import {
  dispatchSmartwatchNotification,
  getSmartwatchAlertSettings,
} from '../utils/smartwatchAlerts.ts';

interface SmartFlexReminderCardProps {
  activeUser: UserProfile;
  todayCheckIn: PresenceAttendanceRecord | null;
  shiftGender: 'female' | 'male';
  onChangeShiftGender: (gender: 'female' | 'male') => void;
}

const ARRIVAL_PRESETS = ['07:00', '07:15', '07:30', '07:45', '08:00', '08:30'] as const;

const REMINDER_STORAGE_KEY = 'injaz_smart_flex_reminder_v1';

function hhmmToMinutes(hhmm: string): number {
  const [hStr, mStr] = (hhmm || '07:30').split(':');
  const h = Number.parseInt(hStr || '7', 10);
  const m = Number.parseInt(mStr || '30', 10);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 7 * 60 + 30;
  return Math.max(0, Math.min(23 * 60 + 59, h * 60 + m));
}

function minutesToHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatDurationAr(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} دقيقة`;
  const hLabel = h === 1 ? 'ساعة' : h === 2 ? 'ساعتان' : `${h} ساعات`;
  return m > 0 ? `${hLabel} و ${m} د` : hLabel;
}

function playGentleReminderChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880.0, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  } catch {
    // Ignore audio context errors when browser blocks autoplay
  }
}

export const SmartFlexReminderCard: React.FC<SmartFlexReminderCardProps> = ({
  activeUser,
  todayCheckIn,
  shiftGender,
  onChangeShiftGender,
}) => {
  const loggedArrival = useMemo(
    () => (todayCheckIn ? extractArrivalHHMMFromRecord(todayCheckIn) : null),
    [todayCheckIn]
  );

  const [arrivalHHMM, setArrivalHHMM] = useState<string>(() => {
    if (loggedArrival) return loggedArrival;
    try {
      const saved = JSON.parse(localStorage.getItem(REMINDER_STORAGE_KEY) || '{}');
      if (typeof saved.arrivalHHMM === 'string' && /^\d{2}:\d{2}$/.test(saved.arrivalHHMM)) {
        return saved.arrivalHHMM;
      }
    } catch {
      // Ignore storage error
    }
    return '07:30';
  });

  const [reductionHours, setReductionHours] = useState<0 | 1 | 2>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(REMINDER_STORAGE_KEY) || '{}');
      if (saved.reductionHours === 1 || saved.reductionHours === 2) return saved.reductionHours;
    } catch {
      // Ignore storage error
    }
    return 0;
  });

  const [reminderEnabled, setReminderEnabled] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(REMINDER_STORAGE_KEY) || '{}');
      return Boolean(saved.reminderEnabled);
    } catch {
      return false;
    }
  });

  const [reminderLeadMinutes, setReminderLeadMinutes] = useState<10 | 15 | 5>(10);
  const [activeAlertBanner, setActiveAlertBanner] = useState<string | null>(null);
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const [permStatsTick, setPermStatsTick] = useState(0);
  const firedDateKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (loggedArrival) {
      setArrivalHHMM(loggedArrival);
    }
  }, [loggedArrival]);

  useEffect(() => {
    try {
      localStorage.setItem(
        REMINDER_STORAGE_KEY,
        JSON.stringify({ arrivalHHMM, reductionHours, reminderEnabled })
      );
    } catch {
      // Ignore storage errors
    }
  }, [arrivalHHMM, reductionHours, reminderEnabled]);

  useEffect(() => {
    const onPermUpdated = () => setPermStatsTick((v) => v + 1);
    window.addEventListener(WORK_PERMISSIONS_UPDATED_EVENT, onPermUpdated);
    return () => window.removeEventListener(WORK_PERMISSIONS_UPDATED_EVENT, onPermUpdated);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowDate(new Date());
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const monthlyPermissions = useMemo(() => {
    void permStatsTick;
    return getMonthlyWorkPermissionStats(activeUser.id);
  }, [activeUser.id, permStatsTick]);

  const schedule = useMemo(() => {
    const arrivalMins = hhmmToMinutes(arrivalHHMM);
    const flexStartMins = 7 * 60; // 07:00
    const flexEndMins = 8 * 60 + 30; // 08:30
    const effectiveStartMins = Math.max(flexStartMins, Math.min(arrivalMins, flexEndMins));

    const delayMinutes = arrivalMins > flexEndMins ? arrivalMins - flexEndMins : 0;
    const baseWorkMinutes = shiftGender === 'female' ? 6 * 60 + 15 : 6 * 60 + 30;
    const netWorkMinutes = Math.max(60, baseWorkMinutes - reductionHours * 60);

    // Official departure = effective start + net required duration (capped to 15:00 max standard flex ceiling when within flex)
    const rawDepartureMins = effectiveStartMins + netWorkMinutes;
    const maxFlexCeiling = shiftGender === 'female' ? 14 * 60 + 45 : 15 * 60;
    const departureMins = Math.min(rawDepartureMins, maxFlexCeiling);

    const presenceStartMins = effectiveStartMins + 121; // +2h01m
    const presenceEndMins = effectiveStartMins + 180; // +3h00m

    const reminderTriggerMins = departureMins - reminderLeadMinutes;

    const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();
    const remainingToDeparture = departureMins - nowMins;

    return {
      arrivalMins,
      delayMinutes,
      netWorkMinutes,
      departureMins,
      departureHHMM: minutesToHHMM(departureMins),
      departureLabel12: formatTimeHHMM12Ar(minutesToHHMM(departureMins)),
      presenceStart12: formatTimeHHMM12Ar(minutesToHHMM(presenceStartMins)),
      presenceEnd12: formatTimeHHMM12Ar(minutesToHHMM(presenceEndMins)),
      reminderTriggerMins,
      reminderTrigger12: formatTimeHHMM12Ar(minutesToHHMM(reminderTriggerMins)),
      remainingToDeparture,
      nowMins,
    };
  }, [arrivalHHMM, shiftGender, reductionHours, reminderLeadMinutes, nowDate]);

  // Fire live pre-departure reminder when enabled
  useEffect(() => {
    if (!reminderEnabled) return;
    const todayKey = `${nowDate.toISOString().slice(0, 10)}:${schedule.departureHHMM}:${reminderLeadMinutes}`;
    if (firedDateKeyRef.current === todayKey) return;

    if (
      schedule.nowMins >= schedule.reminderTriggerMins &&
      schedule.nowMins <= schedule.departureMins + 2
    ) {
      firedDateKeyRef.current = todayKey;
      const msg =
        schedule.remainingToDeparture <= 0
          ? `حان الآن موعد الانصراف الرسمي (${schedule.departureLabel12}).`
          : `تبقى ${schedule.remainingToDeparture} دقيقة على موعد الانصراف الرسمي (${schedule.departureLabel12}).`;

      setActiveAlertBanner(msg);
      playGentleReminderChime();

      addNotification({
        title: 'تذكير موعد الانصراف الرسمي',
        message: msg,
        type: 'presence',
        priority: 'high',
        linkTab: 'attendance',
      });

      const watchCfg = getSmartwatchAlertSettings(activeUser.id);
      void dispatchSmartwatchNotification({
        title: watchCfg.shortWatchText
          ? 'تذكير الانصراف · إنجاز'
          : 'منظومة إنجاز · تذكير البصمة',
        body: msg,
        tag: todayKey,
        vibrationLevel: watchCfg.vibrationLevel,
        urgent: true,
        url: '/?tab=attendance',
      });
    }
  }, [reminderEnabled, schedule, reminderLeadMinutes, nowDate, activeUser.id]);

  const handleToggleReminder = async () => {
    if (reminderEnabled) {
      setReminderEnabled(false);
      setActiveAlertBanner(null);
      return;
    }

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Proceed with in-app audio/banner reminder even if browser denies
      }
    }
    firedDateKeyRef.current = null;
    setReminderEnabled(true);
  };

  const handleTestChime = () => {
    playGentleReminderChime();
    setActiveAlertBanner(
      `اختبار التنبيه: موعد الانصراف المحسوب هو ${schedule.departureLabel12}، وسيُطلق التذكير الساعة ${schedule.reminderTrigger12}.`
    );
  };

  const remainingHours = Math.max(0, 12 - (monthlyPermissions.usedHours || 0));
  const remainingCount = Math.max(0, 4 - (monthlyPermissions.usedCount || 0));

  return (
    <section
      aria-label="مُنبّه البصمة والدوام المرن الذكي"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Header Row */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              مُنبّه البصمة والدوام المرن الذكي
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            احسب موعد انصرافك الفعلي مع ساعات التخفيف والتأخير ورصيد الاستئذان الشهري مع تذكير تلقائي.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleTestChime}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>تجربة الصوت</span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleReminder()}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              reminderEnabled
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {reminderEnabled ? (
              <>
                <Bell className="w-3.5 h-3.5" />
                <span>التذكير مفعّل ({schedule.reminderTrigger12})</span>
              </>
            ) : (
              <>
                <BellOff className="w-3.5 h-3.5" />
                <span>تفعيل تذكير قبل {reminderLeadMinutes} د</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          {/* Arrival Time Input + Quick Presets */}
          <div className="md:col-span-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="smart-flex-arrival"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                وقت حضورك اليوم
              </label>
              {loggedArrival && (
                <button
                  type="button"
                  onClick={() => setArrivalHHMM(loggedArrival)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>بصمتك المسجلة ({formatTimeHHMM12Ar(loggedArrival)})</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="smart-flex-arrival"
                type="time"
                value={arrivalHHMM}
                onChange={(e) => {
                  if (e.target.value) setArrivalHHMM(e.target.value);
                }}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
              <div className="flex flex-wrap items-center gap-1">
                {ARRIVAL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setArrivalHHMM(preset)}
                    className={`h-8 px-2 rounded-md text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                      arrivalHHMM === preset
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Shift Gender Toggle */}
          <div className="md:col-span-3 space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              نظام ساعات العمل
            </span>
            <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => onChangeShiftGender('female')}
                className={`h-7 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  shiftGender === 'female'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                إناث (6:15)
              </button>
              <button
                type="button"
                onClick={() => onChangeShiftGender('male')}
                className={`h-7 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  shiftGender === 'male'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                ذكور (6:30)
              </button>
            </div>
          </div>

          {/* Reduction Hours + Lead Time */}
          <div className="md:col-span-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                ساعات التخفيف
              </span>
              <div className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span>التنبيه قبل:</span>
                {([5, 10, 15] as const).map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setReminderLeadMinutes(mins)}
                    className={`px-1.5 py-0.5 rounded font-mono tabular-nums cursor-pointer ${
                      reminderLeadMinutes === mins
                        ? 'bg-slate-900 dark:bg-emerald-600 text-white font-bold'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {mins}د
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              {(
                [
                  { val: 0, label: 'بدون تخفيف' },
                  { val: 1, label: 'ساعة (1)' },
                  { val: 2, label: 'ساعتان (2)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setReductionHours(opt.val)}
                  className={`h-7 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    reductionHours === opt.val
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Active Reminder Banner */}
        {activeAlertBanner && (
          <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-between gap-3 text-xs text-emerald-900 dark:text-emerald-200">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{activeAlertBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveAlertBanner(null)}
              className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer shrink-0"
            >
              إغلاق
            </button>
          </div>
        )}

        {/* Quiet 4-Column Tabular Metrics Strip (No Nested Cards) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-lg divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
          <div className="px-4 py-3">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              موعد الانصراف الرسمي
            </div>
            <div className="mt-1 text-lg sm:text-xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {schedule.departureLabel12}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {schedule.remainingToDeparture > 0
                ? `متبقي ${formatDurationAr(schedule.remainingToDeparture)}`
                : 'انتهى وقت الدوام المحدد'}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              نافذة بصمة التواجد (+2:01 – +3:00)
            </div>
            <div className="mt-1 text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {schedule.presenceStart12} – {schedule.presenceEnd12}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {reductionHours > 0
                ? `صافي الدوام ${formatDurationAr(schedule.netWorkMinutes)}`
                : 'نافذة 60 دقيقة لإثبات التواجد'}
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              حالة التأخير الصباحي
            </div>
            <div
              className={`mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums ${
                schedule.delayMinutes > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {schedule.delayMinutes > 0
                ? `${schedule.delayMinutes} دقيقة تأخير`
                : '0 د · ضمن النطاق المرن'}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              النطاق المرن: 07:00 ص – 08:30 ص
            </div>
          </div>

          <div className="px-4 py-3">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              رصيد الاستئذان الشهري المتبقي
            </div>
            <div className="mt-1 text-base sm:text-lg font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-400">
              {remainingHours} س · {remainingCount} مرات
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              المستخدم: {monthlyPermissions.usedHours || 0} من 12 ساعة ({monthlyPermissions.usedCount || 0}/4)
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
