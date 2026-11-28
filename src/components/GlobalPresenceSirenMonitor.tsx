/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  BellRing,
  Volume2,
  VolumeX,
  Clock,
  CheckCircle2,
  AlarmClock,
  ArrowLeft,
} from 'lucide-react';
import { UserProfile } from '../types.ts';
import {
  getTodayAllPunches,
  getTodayWorkPermission,
  addPresenceRecord,
  isAutoExemptPresenceRecord,
  getTeacherPreferredStage,
  getTodayTeacherStagePunches,
  getTodayTeacherStagePermission,
  saveTeacherStagePunch,
  PRESENCE_LOGS_UPDATED_EVENT,
  WORK_PERMISSIONS_UPDATED_EVENT,
  TEACHER_STAGE_PUNCHES_UPDATED_EVENT,
  TEACHER_STAGE_PERMISSIONS_UPDATED_EVENT,
} from '../utils/storage.ts';
import {
  calculatePresenceProofTime,
  clampPresenceWindowTimes,
  extractArrivalHHMMFromRecord,
  calculateStageGraceSchedule,
  evaluateTeacherStagePermissionExemption,
  formatTimeHHMM12Ar,
  parseHHMMToMinutes,
} from '../utils/flexibleWorkHours.ts';
import {
  PresenceSirenSettings,
  getPresenceSirenSettings,
  getFiredSirenTriggersToday,
  markSirenTriggerFiredToday,
  computePresenceSirenTriggers,
  presenceSirenEngine,
  PRESENCE_SIREN_SETTINGS_UPDATED_EVENT,
} from '../utils/presenceSirenAlert.ts';

interface GlobalPresenceSirenMonitorProps {
  activeUser: UserProfile;
  activeTab: string;
  onNavigateAttendanceTab: (tab: 'attendance' | 'teacherAttendance') => void;
  onDataMutated: () => void;
}

interface ActiveSirenAlarmState {
  triggerId: string;
  scope: 'hq' | 'teacher';
  scopeLabel: string;
  titleAr: string;
  captionAr: string;
  windowStart24: string;
  windowEnd24: string;
  windowRange12Ar: string;
}

interface ResolvedShiftWindow {
  scope: 'hq' | 'teacher';
  scopeLabel: string;
  hasCheckIn: boolean;
  isRecorded: boolean;
  isExempt: boolean;
  windowStart24: string;
  windowEnd24: string;
  windowRange12Ar: string;
  checkInSortMs: number;
}

function splitRange24(rangeStr: string): { start24: string; end24: string } {
  const parts = (rangeStr || '').split('-').map((p) => p.trim());
  return {
    start24: /^\d{2}:\d{2}$/.test(parts[0] || '') ? parts[0] : '09:01',
    end24: /^\d{2}:\d{2}$/.test(parts[1] || '') ? parts[1] : '10:00',
  };
}

function formatNowHHMM24(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function resolveHqWindow(userId: string): ResolvedShiftWindow {
  const punches = getTodayAllPunches(userId);
  const perm = getTodayWorkPermission(userId);
  const arrival24 = punches.checkIn
    ? extractArrivalHHMMFromRecord(punches.checkIn) || '07:00'
    : '07:00';

  const hasMorningPerm = perm?.type === 'morning';
  const pres = calculatePresenceProofTime(arrival24, {
    hasMorningPermission: hasMorningPerm,
    permissionStart: hasMorningPerm ? perm?.startTime24 : undefined,
    permissionEnd: hasMorningPerm ? perm?.endTime24 : undefined,
  });
  const { start24, end24 } = splitRange24(pres.presenceWindowRange24);
  const clamped = clampPresenceWindowTimes(start24, end24);

  const isExempt =
    Boolean(pres.isExemptFromPresence) ||
    Boolean(perm?.isPresenceExempt) ||
    Boolean(punches.presence && isAutoExemptPresenceRecord(punches.presence));

  const isRecorded = Boolean(punches.presence && !isAutoExemptPresenceRecord(punches.presence));

  return {
    scope: 'hq',
    scopeLabel: 'ديوان عام الوزارة والمناطق التعليمية',
    hasCheckIn: Boolean(punches.checkIn),
    isRecorded,
    isExempt,
    windowStart24: clamped.startTime24,
    windowEnd24: clamped.endTime24,
    windowRange12Ar: `${clamped.startTime12Ar} – ${clamped.endTime12Ar}`,
    checkInSortMs: punches.checkIn ? new Date(punches.checkIn.timestamp).getTime() || 0 : 0,
  };
}

function resolveTeacherWindow(user: UserProfile): ResolvedShiftWindow {
  const stage = getTeacherPreferredStage(user);
  const punches = getTodayTeacherStagePunches(user.id);
  const perm = getTodayTeacherStagePermission(user.id);
  const arrival24 = punches.checkIn?.time24 || '07:15';

  const sched = calculateStageGraceSchedule({
    stage,
    arrivalTime24: arrival24,
    permissionMode: perm?.type === 'morning' ? 'with_permission' : 'without_permission',
    permissionStartTime24: perm?.type === 'morning' ? perm.startTime24 : undefined,
  });

  const permEval = perm
    ? evaluateTeacherStagePermissionExemption({
        stage,
        type: perm.type,
        startTime24: perm.startTime24,
        endTime24: perm.endTime24,
        arrivalTime24: arrival24,
      })
    : null;

  const isExempt =
    Boolean(permEval?.isExemptFromPresence) ||
    Boolean(punches.presence && punches.presence.method === 'auto_exempt');

  const isRecorded = Boolean(punches.presence && punches.presence.method !== 'auto_exempt');

  return {
    scope: 'teacher',
    scopeLabel: `المعلمون والدوام المرن (${stage})`,
    hasCheckIn: Boolean(punches.checkIn),
    isRecorded,
    isExempt,
    windowStart24: sched.presenceWindow.windowStart24,
    windowEnd24: sched.presenceWindow.windowEnd24,
    windowRange12Ar: sched.presenceWindow.windowRange12Ar,
    checkInSortMs: punches.checkIn ? new Date(punches.checkIn.recordedAt).getTime() || 0 : 0,
  };
}

function pickActiveWindow(
  user: UserProfile,
  settings: PresenceSirenSettings
): ResolvedShiftWindow {
  const hq = resolveHqWindow(user.id);
  const teacher = resolveTeacherWindow(user);

  if (settings.targetScope === 'hq') return hq;
  if (settings.targetScope === 'teacher') return teacher;

  // Auto: prefer whichever shift actually checked in today and hasn't recorded presence yet
  if (teacher.hasCheckIn && !hq.hasCheckIn) return teacher;
  if (hq.hasCheckIn && !teacher.hasCheckIn) return hq;
  if (teacher.hasCheckIn && hq.hasCheckIn) {
    if (!teacher.isRecorded && hq.isRecorded) return teacher;
    if (!hq.isRecorded && teacher.isRecorded) return hq;
    return teacher.checkInSortMs > hq.checkInSortMs ? teacher : hq;
  }
  return hq;
}

export const GlobalPresenceSirenMonitor: React.FC<GlobalPresenceSirenMonitorProps> = ({
  activeUser,
  activeTab,
  onNavigateAttendanceTab,
  onDataMutated,
}) => {
  const [settings, setSettings] = useState<PresenceSirenSettings>(() =>
    getPresenceSirenSettings(activeUser.id)
  );
  const [activeAlarm, setActiveAlarm] = useState<ActiveSirenAlarmState | null>(null);
  const [snoozeUntilMs, setSnoozeUntilMs] = useState<number | null>(null);
  const [playback, setPlayback] = useState(() => presenceSirenEngine.getState());
  const [remainingMins, setRemainingMins] = useState<number | null>(null);
  const snoozedAlarmSnapshotRef = useRef<ActiveSirenAlarmState | null>(null);

  // Unlock browser AudioContext smoothly on first user interaction anywhere in app
  useEffect(() => {
    const unlock = () => {
      presenceSirenEngine.unlockAudio();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Subscribe to siren audio state & settings updates
  useEffect(() => {
    setSettings(getPresenceSirenSettings(activeUser.id));
    const onSettingsUpdate = () => setSettings(getPresenceSirenSettings(activeUser.id));
    window.addEventListener(PRESENCE_SIREN_SETTINGS_UPDATED_EVENT, onSettingsUpdate);
    const unsubAudio = presenceSirenEngine.subscribe(setPlayback);
    return () => {
      window.removeEventListener(PRESENCE_SIREN_SETTINGS_UPDATED_EVENT, onSettingsUpdate);
      unsubAudio();
    };
  }, [activeUser.id]);

  // Stop active siren immediately when Presence Proof is recorded or user becomes exempt
  const checkAutoSilence = useCallback(() => {
    if (!activeAlarm && snoozeUntilMs === null) return;
    const resolved =
      activeAlarm?.scope === 'teacher'
        ? resolveTeacherWindow(activeUser)
        : activeAlarm?.scope === 'hq'
        ? resolveHqWindow(activeUser.id)
        : pickActiveWindow(activeUser, settings);

    if (resolved.isRecorded || resolved.isExempt) {
      if (presenceSirenEngine.getState().mode === 'alarm') {
        presenceSirenEngine.stop();
      }
      setActiveAlarm(null);
      setSnoozeUntilMs(null);
      snoozedAlarmSnapshotRef.current = null;
    }
  }, [activeAlarm, snoozeUntilMs, activeUser, settings]);

  useEffect(() => {
    const events = [
      PRESENCE_LOGS_UPDATED_EVENT,
      WORK_PERMISSIONS_UPDATED_EVENT,
      TEACHER_STAGE_PUNCHES_UPDATED_EVENT,
      TEACHER_STAGE_PERMISSIONS_UPDATED_EVENT,
    ];
    events.forEach((ev) => window.addEventListener(ev, checkAutoSilence));
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, checkAutoSilence));
    };
  }, [checkAutoSilence]);

  // Cleanup siren on unmount
  useEffect(() => {
    return () => {
      if (presenceSirenEngine.getState().mode === 'alarm') {
        presenceSirenEngine.stop();
      }
    };
  }, []);

  // Main 1-second background monitor across all tabs
  useEffect(() => {
    if (!settings.enabled) {
      if (activeAlarm) {
        if (presenceSirenEngine.getState().mode === 'alarm') {
          presenceSirenEngine.stop();
        }
        setActiveAlarm(null);
      }
      setSnoozeUntilMs(null);
      return;
    }

    const tick = () => {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();

      const resolved = pickActiveWindow(activeUser, settings);

      // Update countdown if alarm is currently visible
      if (activeAlarm) {
        const closeMin = parseHHMMToMinutes(activeAlarm.windowEnd24, 10 * 60);
        setRemainingMins(Math.max(0, closeMin - nowMin));
      }

      if (resolved.isRecorded || resolved.isExempt) {
        if (activeAlarm) {
          if (presenceSirenEngine.getState().mode === 'alarm') {
            presenceSirenEngine.stop();
          }
          setActiveAlarm(null);
        }
        if (snoozeUntilMs !== null) {
          setSnoozeUntilMs(null);
          snoozedAlarmSnapshotRef.current = null;
        }
        return;
      }

      // 1) Check Snooze expiration
      if (snoozeUntilMs !== null && Date.now() >= snoozeUntilMs) {
        const snap = snoozedAlarmSnapshotRef.current;
        setSnoozeUntilMs(null);
        snoozedAlarmSnapshotRef.current = null;
        const nextAlarm: ActiveSirenAlarmState = snap || {
          triggerId: `snooze_${Date.now()}`,
          scope: resolved.scope,
          scopeLabel: resolved.scopeLabel,
          titleAr: 'تذكير غفوة: لم تُسجّل بصمة التواجد بعد!',
          captionAr: `نافذة التواجد: ${resolved.windowRange12Ar}`,
          windowStart24: resolved.windowStart24,
          windowEnd24: resolved.windowEnd24,
          windowRange12Ar: resolved.windowRange12Ar,
        };
        setActiveAlarm(nextAlarm);
        presenceSirenEngine.start(settings.sirenStyle, settings.volume, 'alarm');
        return;
      }

      // Skip firing a new scheduled trigger if already ringing or currently snoozed
      if (activeAlarm || snoozeUntilMs !== null) return;

      // 2) Check scheduled triggers (within a 2-minute trigger window so missed seconds never skip)
      const triggers = computePresenceSirenTriggers(
        settings,
        resolved.windowStart24,
        resolved.windowEnd24
      );
      const firedToday = getFiredSirenTriggersToday(activeUser.id, now);

      for (const trig of triggers) {
        const scopedTriggerId = `${resolved.scope}_${trig.id}`;
        if (firedToday.includes(scopedTriggerId)) continue;
        if (nowMin >= trig.totalMinutes && nowMin <= trig.totalMinutes + 2) {
          markSirenTriggerFiredToday(activeUser.id, scopedTriggerId, now);
          const alarmPayload: ActiveSirenAlarmState = {
            triggerId: scopedTriggerId,
            scope: resolved.scope,
            scopeLabel: resolved.scopeLabel,
            titleAr: trig.titleAr,
            captionAr: trig.captionAr,
            windowStart24: resolved.windowStart24,
            windowEnd24: resolved.windowEnd24,
            windowRange12Ar: resolved.windowRange12Ar,
          };
          setActiveAlarm(alarmPayload);
          const closeMin = parseHHMMToMinutes(resolved.windowEnd24, 10 * 60);
          setRemainingMins(Math.max(0, closeMin - nowMin));
          presenceSirenEngine.start(settings.sirenStyle, settings.volume, 'alarm');

          // Fire browser notification as optional secondary cue if already granted
          if (
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification(trig.titleAr, {
                body: `${resolved.scopeLabel} · نافذة التواجد ${resolved.windowRange12Ar}`,
              });
            } catch {
              // Ignore notification errors in iframe
            }
          }
          break;
        }
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [activeUser.id, settings, activeAlarm, snoozeUntilMs]);

  const handleStopSiren = () => {
    presenceSirenEngine.stop();
    setActiveAlarm(null);
    setSnoozeUntilMs(null);
    snoozedAlarmSnapshotRef.current = null;
  };

  const handleSnooze5Min = () => {
    presenceSirenEngine.stop();
    if (activeAlarm) {
      snoozedAlarmSnapshotRef.current = {
        ...activeAlarm,
        titleAr: 'تذكير غفوة (5 دقائق): بادر بتسجيل بصمة التواجد!',
      };
    }
    setActiveAlarm(null);
    setSnoozeUntilMs(Date.now() + 5 * 60 * 1000);
  };

  const handleRecordPresenceNow = () => {
    if (!activeAlarm) return;
    const now = new Date();
    const now24 = formatNowHHMM24(now);
    const timeFormatted = now.toLocaleTimeString('ar-KW', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const dateFormatted = now.toLocaleDateString('ar-KW');
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const startMin = parseHHMMToMinutes(activeAlarm.windowStart24, 9 * 60 + 1);
    const endMin = parseHHMMToMinutes(activeAlarm.windowEnd24, 10 * 60);
    const isWithin = nowMin >= startMin && nowMin <= endMin;

    if (activeAlarm.scope === 'teacher') {
      const stage = getTeacherPreferredStage(activeUser);
      saveTeacherStagePunch({
        userId: activeUser.id,
        userName: activeUser.name,
        stage,
        punchType: 'presence',
        time24: now24,
        time12Ar: formatTimeHHMM12Ar(now24),
        method: 'instant',
        allowedWindowRange24: `${activeAlarm.windowStart24} - ${activeAlarm.windowEnd24}`,
        isWithinAllowedWindow: isWithin,
        isPresenceExempt: false,
        notes: isWithin
          ? `توثيق فوري من تنبيه صفارة التواجد (${activeAlarm.windowRange12Ar})`
          : `توثيق من تنبيه صفارة التواجد (${activeAlarm.windowRange12Ar})`,
      });
    } else {
      const dateStamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
        2,
        '0'
      )}${String(now.getDate()).padStart(2, '0')}`;
      addPresenceRecord({
        userId: activeUser.id,
        userName: activeUser.name,
        civilId: activeUser.civilId || activeUser.employeeNumber || 'غير مسجل',
        department: activeUser.department,
        jobTitle: activeUser.jobTitle,
        punchType: 'presence',
        timestamp: now.toISOString(),
        timeFormatted,
        dateFormatted,
        method: 'fingerprint',
        deviceInfo: 'تسجيل فوري من صفارة إنذار التواجد',
        gpsLocation: activeUser.workplace || 'ديوان عام الوزارة / المنطقة التعليمية',
        verificationCode: `KW-PR-${dateStamp}-${Date.now().toString().slice(-4)}`,
        status: 'verified',
        isWithinAllowedWindow: isWithin,
        isPresenceExempt: false,
        notes: isWithin
          ? `تواجد معتمد ضمن النافذة (${activeAlarm.windowRange12Ar})`
          : `تواجد مسجّل (${activeAlarm.windowRange12Ar})`,
      });
    }

    presenceSirenEngine.stop();
    setActiveAlarm(null);
    setSnoozeUntilMs(null);
    snoozedAlarmSnapshotRef.current = null;
    onDataMutated();
  };

  if (!activeAlarm) return null;

  const targetTab = activeAlarm.scope === 'teacher' ? 'teacherAttendance' : 'attendance';
  const showNavigateButton = activeTab !== targetTab;

  return (
    <div
      role="alertdialog"
      aria-modal="false"
      aria-label="تنبيه صفارة إنذار بصمة التواجد"
      dir="rtl"
      className="fixed inset-x-0 top-3 z-[80] px-3 sm:px-6 pointer-events-none flex justify-center"
    >
      <div className="pointer-events-auto w-full max-w-2xl rounded-2xl border-2 border-rose-500 dark:border-rose-500 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* High-Contrast Emergency Header */}
        <div className="px-4 py-3 sm:px-5 bg-rose-600 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 animate-bounce">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold leading-snug truncate">
                {activeAlarm.titleAr}
              </h2>
              <p className="text-xs text-rose-100 truncate">{activeAlarm.scopeLabel}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStopSiren}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <VolumeX className="w-4 h-4 shrink-0" />
            <span>إيقاف الصفارة</span>
          </button>
        </div>

        {/* Details + Instant Controls */}
        <div className="p-4 sm:px-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <div className="text-slate-600 dark:text-slate-300 font-medium">
                {activeAlarm.captionAr}
              </div>
              <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-mono tabular-nums">
                <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>نافذة التواجد: {activeAlarm.windowRange12Ar}</span>
                {remainingMins !== null && (
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    · متبقي {remainingMins} دقيقة
                  </span>
                )}
              </div>
            </div>

            {playback.audioBlocked && (
              <button
                type="button"
                onClick={() => {
                  presenceSirenEngine.unlockAudio();
                  presenceSirenEngine.start(settings.sirenStyle, settings.volume, 'alarm');
                }}
                className="min-h-[34px] px-3 py-1 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span>تشغيل صوت الصفارة</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRecordPresenceNow}
              className="flex-1 sm:flex-none min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>تسجيل بصمة التواجد الآن</span>
            </button>

            <button
              type="button"
              onClick={handleSnooze5Min}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <AlarmClock className="w-4 h-4 shrink-0" />
              <span>غفوة 5 دقائق</span>
            </button>

            {showNavigateButton && (
              <button
                type="button"
                onClick={() => onNavigateAttendanceTab(targetTab)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>فتح صفحة البصمة</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
