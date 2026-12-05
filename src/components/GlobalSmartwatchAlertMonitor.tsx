/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, Clock, Square, BellOff } from 'lucide-react';
import { UserProfile } from '../types.ts';
import {
  getTodayAllPunches,
  getTodayWorkPermission,
  isAutoExemptPresenceRecord,
  getTeacherPreferredStage,
  getTodayTeacherStagePunches,
  getTodayTeacherStagePermission,
  PRESENCE_LOGS_UPDATED_EVENT,
  WORK_PERMISSIONS_UPDATED_EVENT,
  TEACHER_STAGE_PUNCHES_UPDATED_EVENT,
  TEACHER_STAGE_PERMISSIONS_UPDATED_EVENT,
} from '../utils/storage.ts';
import {
  calculateFlexibleDeparture,
  calculatePresenceProofTime,
  clampPresenceWindowTimes,
  extractArrivalHHMMFromRecord,
  calculateStageGraceSchedule,
  evaluateTeacherStagePermissionExemption,
  formatTimeHHMM12Ar,
  parseHHMMToMinutes,
} from '../utils/flexibleWorkHours.ts';
import {
  SmartwatchAlertSettings,
  SMARTWATCH_ALERTS_UPDATED_EVENT,
  computeCheckInWatchTriggers,
  dispatchSmartwatchNotification,
  ensureSmartwatchServiceWorker,
  getSmartwatchAlertSettings,
  syncSmartwatchPushSchedule,
} from '../utils/smartwatchAlerts.ts';
import {
  AttendanceSirenSettings,
  AttendanceSirenTone,
  ATTENDANCE_SIREN_UPDATED_EVENT,
  attendanceSirenEngine,
  computeSirenTriggerTime,
  getAttendanceSirenSettings,
  getFiredSirenKeysToday,
  markSirenKeyFiredToday,
  saveAttendanceSirenSettings,
} from '../utils/attendanceSiren.ts';

interface GlobalSmartwatchAlertMonitorProps {
  activeUser: UserProfile;
  shiftGender?: 'female' | 'male';
}

interface ResolvedShiftWindow {
  scope: 'hq' | 'teacher';
  scopeLabel: string;
  hasCheckIn: boolean;
  isRecorded: boolean;
  isExempt: boolean;
  isCheckOutRecorded: boolean;
  windowStart24: string;
  windowEnd24: string;
  windowRange12Ar: string;
  departureTime24: string;
  departureTime12Ar: string;
  checkInSortMs: number;
}

interface ActiveSirenBanner {
  kind: 'presence' | 'checkout';
  scope: 'hq' | 'teacher';
  title: string;
  subtitle: string;
  tone: AttendanceSirenTone;
}

const FIRED_WATCH_STORAGE_PREFIX = 'injaz_watch_fired_v1_';

function getTodayDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function getFiredWatchTriggersToday(userId: string, d: Date = new Date()): string[] {
  try {
    const raw = localStorage.getItem(
      `${FIRED_WATCH_STORAGE_PREFIX}${userId || 'default'}_${getTodayDateKey(d)}`
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function markWatchTriggerFiredToday(userId: string, triggerId: string, d: Date = new Date()): void {
  try {
    const key = `${FIRED_WATCH_STORAGE_PREFIX}${userId || 'default'}_${getTodayDateKey(d)}`;
    const existing = getFiredWatchTriggersToday(userId, d);
    if (!existing.includes(triggerId)) {
      localStorage.setItem(key, JSON.stringify([...existing, triggerId]));
    }
  } catch {
    // Ignore storage errors
  }
}

function purgeLegacySirenStorage(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('kuwait_presence_siren_')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

function splitRange24(rangeStr: string): { start24: string; end24: string } {
  const parts = (rangeStr || '').split('-').map((p) => p.trim());
  return {
    start24: /^\d{2}:\d{2}$/.test(parts[0] || '') ? parts[0] : '09:01',
    end24: /^\d{2}:\d{2}$/.test(parts[1] || '') ? parts[1] : '10:00',
  };
}

function subtractMinutesHHMM(hhmm: string, minsToSubtract: number): string {
  const base = parseHHMMToMinutes(hhmm, 13 * 60 + 15);
  const next = Math.max(9 * 60, base - Math.max(0, minsToSubtract));
  return `${String(Math.floor(next / 60)).padStart(2, '0')}:${String(next % 60).padStart(2, '0')}`;
}

function resolveHqWindow(
  userId: string,
  shiftGender: 'female' | 'male' = 'female'
): ResolvedShiftWindow {
  const punches = getTodayAllPunches(userId);
  const perm = getTodayWorkPermission(userId);
  const arrival24 = punches.checkIn
    ? extractArrivalHHMMFromRecord(punches.checkIn) || '07:00'
    : '07:00';

  const hasMorningPerm = perm?.type === 'morning';
  const calcOpts = {
    hasMorningPermission: hasMorningPerm,
    permissionStart: hasMorningPerm ? perm?.startTime24 : undefined,
    permissionEnd: hasMorningPerm ? perm?.endTime24 : undefined,
    middayPermissionStart: perm?.type === 'midday' ? perm.startTime24 : undefined,
    middayPermissionEnd: perm?.type === 'midday' ? perm.endTime24 : undefined,
    eveningPermissionStart: perm?.type === 'evening' ? perm.startTime24 : undefined,
    eveningPermissionEnd: perm?.type === 'evening' ? perm.endTime24 : undefined,
  };
  const pres = calculatePresenceProofTime(arrival24, calcOpts);
  const baseDep = calculateFlexibleDeparture(arrival24, shiftGender, calcOpts);
  let depTime24 = baseDep.departureTime24;
  if (perm?.type === 'evening') {
    const diff =
      parseHHMMToMinutes(perm.endTime24, 0) - parseHHMMToMinutes(perm.startTime24, 0);
    const deduct = diff > 0 ? diff : perm.durationHours * 60;
    depTime24 = subtractMinutesHHMM(depTime24, deduct);
  }

  const { start24, end24 } = splitRange24(pres.presenceWindowRange24);
  const clamped = clampPresenceWindowTimes(start24, end24);

  const isExempt =
    Boolean(pres.isExemptFromPresence) ||
    Boolean(perm?.isPresenceExempt) ||
    Boolean(punches.presence && isAutoExemptPresenceRecord(punches.presence));

  const isRecorded = Boolean(punches.presence && !isAutoExemptPresenceRecord(punches.presence));

  return {
    scope: 'hq',
    scopeLabel: 'الديوان والمناطق التعليمية',
    hasCheckIn: Boolean(punches.checkIn),
    isRecorded,
    isExempt,
    isCheckOutRecorded: Boolean(punches.checkOut),
    windowStart24: clamped.startTime24,
    windowEnd24: clamped.endTime24,
    windowRange12Ar: `${clamped.startTime12Ar} – ${clamped.endTime12Ar}`,
    departureTime24: depTime24,
    departureTime12Ar: formatTimeHHMM12Ar(depTime24),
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

  let depTime24 = sched.departureTime24;
  if (perm?.type === 'evening') {
    const diff =
      parseHHMMToMinutes(perm.endTime24, 0) - parseHHMMToMinutes(perm.startTime24, 0);
    const deduct = diff > 0 ? diff : perm.durationHours * 60;
    depTime24 = subtractMinutesHHMM(depTime24, deduct);
  }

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
    isCheckOutRecorded: Boolean(punches.checkOut),
    windowStart24: sched.presenceWindow.windowStart24,
    windowEnd24: sched.presenceWindow.windowEnd24,
    windowRange12Ar: sched.presenceWindow.windowRange12Ar,
    departureTime24: depTime24,
    departureTime12Ar: formatTimeHHMM12Ar(depTime24),
    checkInSortMs: punches.checkIn ? new Date(punches.checkIn.recordedAt).getTime() || 0 : 0,
  };
}

function pickActiveWindow(
  user: UserProfile,
  shiftGender: 'female' | 'male'
): ResolvedShiftWindow {
  const hq = resolveHqWindow(user.id, shiftGender);
  const teacher = resolveTeacherWindow(user);

  if (teacher.hasCheckIn && !hq.hasCheckIn) return teacher;
  if (hq.hasCheckIn && !teacher.hasCheckIn) return hq;
  if (teacher.hasCheckIn && hq.hasCheckIn) {
    if (!teacher.isCheckOutRecorded && hq.isCheckOutRecorded) return teacher;
    if (!hq.isCheckOutRecorded && teacher.isCheckOutRecorded) return hq;
    return teacher.checkInSortMs > hq.checkInSortMs ? teacher : hq;
  }
  return hq;
}

export const GlobalSmartwatchAlertMonitor: React.FC<GlobalSmartwatchAlertMonitorProps> = ({
  activeUser,
  shiftGender = 'female',
}) => {
  const [watchSettings, setWatchSettings] = useState<SmartwatchAlertSettings>(() =>
    getSmartwatchAlertSettings(activeUser.id)
  );
  const [sirenSettings, setSirenSettings] = useState<AttendanceSirenSettings>(() =>
    getAttendanceSirenSettings(activeUser.id)
  );
  const [activeBanner, setActiveBanner] = useState<ActiveSirenBanner | null>(null);
  const [snoozeUntilMs, setSnoozeUntilMs] = useState<number | null>(null);
  const snoozedBannerRef = useRef<ActiveSirenBanner | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      purgeLegacySirenStorage();
      void ensureSmartwatchServiceWorker(2500);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, []);

  // Keep server Web Push schedule synced with today's resolved flexible attendance window
  useEffect(() => {
    const syncResolvedSchedule = () => {
      const resolved = pickActiveWindow(activeUser, shiftGender);
      void syncSmartwatchPushSchedule({
        userId: activeUser.id,
        shiftLabel: resolved.scopeLabel,
        platform: watchSettings.platform,
        enabled: watchSettings.enabled,
        checkInEnabled: watchSettings.checkInEnabled,
        checkInTime24: watchSettings.checkInTime24,
        checkInGraceWarnEnabled: watchSettings.checkInGraceWarnEnabled,
        presenceEnabled: watchSettings.presenceEnabled && !resolved.isRecorded && !resolved.isExempt,
        presenceStart24: resolved.windowStart24,
        presenceEnd24: resolved.windowEnd24,
        presenceLeadMinutes: watchSettings.presenceLeadMinutes,
        checkOutEnabled: watchSettings.checkOutEnabled && !resolved.isCheckOutRecorded,
        checkOutTime24: resolved.departureTime24,
        checkOutLeadMinutes: watchSettings.checkOutLeadMinutes,
        shortWatchText: watchSettings.shortWatchText,
      });
    };
    const timer = window.setTimeout(syncResolvedSchedule, 2800);
    const events = [
      PRESENCE_LOGS_UPDATED_EVENT,
      WORK_PERMISSIONS_UPDATED_EVENT,
      TEACHER_STAGE_PUNCHES_UPDATED_EVENT,
      TEACHER_STAGE_PERMISSIONS_UPDATED_EVENT,
    ];
    events.forEach((ev) => window.addEventListener(ev, syncResolvedSchedule));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, syncResolvedSchedule));
    };
  }, [activeUser, shiftGender, watchSettings]);

  useEffect(() => {
    setWatchSettings(getSmartwatchAlertSettings(activeUser.id));
    setSirenSettings(getAttendanceSirenSettings(activeUser.id));
    const onWatchUpdate = () => setWatchSettings(getSmartwatchAlertSettings(activeUser.id));
    const onSirenUpdate = () => {
      const updated = getAttendanceSirenSettings(activeUser.id);
      setSirenSettings(updated);
      setActiveBanner((prev) => {
        if (!prev) return null;
        if (
          (prev.kind === 'presence' && !updated.presenceEnabled) ||
          (prev.kind === 'checkout' && !updated.checkOutEnabled)
        ) {
          attendanceSirenEngine.stop();
          return null;
        }
        return prev;
      });
    };
    window.addEventListener(SMARTWATCH_ALERTS_UPDATED_EVENT, onWatchUpdate);
    window.addEventListener(ATTENDANCE_SIREN_UPDATED_EVENT, onSirenUpdate);
    return () => {
      window.removeEventListener(SMARTWATCH_ALERTS_UPDATED_EVENT, onWatchUpdate);
      window.removeEventListener(ATTENDANCE_SIREN_UPDATED_EVENT, onSirenUpdate);
    };
  }, [activeUser.id]);

  // Auto-stop siren when the matching punch is recorded or exempted
  const checkAutoSilence = useCallback(() => {
    if (!activeBanner && snoozeUntilMs === null) return;
    const kind = activeBanner?.kind || snoozedBannerRef.current?.kind;
    const scope = activeBanner?.scope || snoozedBannerRef.current?.scope;
    if (!kind) return;
    const resolved =
      scope === 'teacher'
        ? resolveTeacherWindow(activeUser)
        : scope === 'hq'
        ? resolveHqWindow(activeUser.id, shiftGender)
        : pickActiveWindow(activeUser, shiftGender);

    const done =
      kind === 'checkout'
        ? resolved.isCheckOutRecorded
        : resolved.isRecorded || resolved.isExempt;

    if (done) {
      attendanceSirenEngine.stop();
      setActiveBanner(null);
      setSnoozeUntilMs(null);
      snoozedBannerRef.current = null;
    }
  }, [activeBanner, snoozeUntilMs, activeUser, shiftGender]);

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

  useEffect(() => {
    return () => {
      if (attendanceSirenEngine.getState().mode === 'alarm') {
        attendanceSirenEngine.stop();
      }
    };
  }, []);

  useEffect(() => {
    const anyWatchEnabled =
      watchSettings.enabled &&
      (watchSettings.checkInEnabled ||
        watchSettings.presenceEnabled ||
        watchSettings.checkOutEnabled);
    const anySirenEnabled = sirenSettings.presenceEnabled || sirenSettings.checkOutEnabled;

    if (!anyWatchEnabled && !anySirenEnabled) {
      if (activeBanner) {
        attendanceSirenEngine.stop();
        setActiveBanner(null);
      }
      setSnoozeUntilMs(null);
      return;
    }

    const tick = () => {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const resolved = pickActiveWindow(activeUser, shiftGender);
      const targetUrl =
        resolved.scope === 'teacher' ? '/?tab=teacherAttendance' : '/?tab=attendance';

      // Handle snooze expiration for siren
      if (snoozeUntilMs !== null && Date.now() >= snoozeUntilMs) {
        const snap = snoozedBannerRef.current;
        setSnoozeUntilMs(null);
        snoozedBannerRef.current = null;
        if (snap) {
          const stillAllowed =
            snap.kind === 'presence'
              ? sirenSettings.presenceEnabled && !resolved.isRecorded && !resolved.isExempt
              : sirenSettings.checkOutEnabled && !resolved.isCheckOutRecorded;
          if (stillAllowed) {
            setActiveBanner(snap);
            attendanceSirenEngine.start(snap.tone, sirenSettings.volume, 'alarm', snap.kind);
          }
        }
      }

      // --- A) Opt-In Presence & Check-Out Audio Siren ---
      if (!activeBanner && snoozeUntilMs === null) {
        const firedSiren = getFiredSirenKeysToday(activeUser.id, now);

        if (sirenSettings.presenceEnabled && !resolved.isRecorded && !resolved.isExempt) {
          const trig = computeSirenTriggerTime(
            resolved.windowStart24,
            sirenSettings.presenceLeadMinutes,
            6 * 60
          );
          const key = `${resolved.scope}_presence_${trig.time24}_${sirenSettings.presenceLeadMinutes}`;
          if (
            !firedSiren.includes(key) &&
            nowMin >= trig.totalMinutes &&
            nowMin <= trig.totalMinutes + 2
          ) {
            markSirenKeyFiredToday(activeUser.id, key, now);
            const banner: ActiveSirenBanner = {
              kind: 'presence',
              scope: resolved.scope,
              title: 'تنبيه بصمة التواجد الآن',
              subtitle: `${resolved.scopeLabel} · ${resolved.windowRange12Ar}`,
              tone: sirenSettings.presenceTone,
            };
            setActiveBanner(banner);
            attendanceSirenEngine.start(
              sirenSettings.presenceTone,
              sirenSettings.volume,
              'alarm',
              'presence'
            );
          }
        }

        if (sirenSettings.checkOutEnabled && !resolved.isCheckOutRecorded) {
          const trig = computeSirenTriggerTime(
            resolved.departureTime24,
            sirenSettings.checkOutLeadMinutes,
            9 * 60
          );
          const key = `${resolved.scope}_checkout_${trig.time24}_${sirenSettings.checkOutLeadMinutes}`;
          if (
            !firedSiren.includes(key) &&
            nowMin >= trig.totalMinutes &&
            nowMin <= trig.totalMinutes + 2
          ) {
            markSirenKeyFiredToday(activeUser.id, key, now);
            const banner: ActiveSirenBanner = {
              kind: 'checkout',
              scope: resolved.scope,
              title: 'تنبيه بصمة الانصراف الآن',
              subtitle: `${resolved.scopeLabel} · الانصراف ${resolved.departureTime12Ar}`,
              tone: sirenSettings.checkOutTone,
            };
            setActiveBanner(banner);
            attendanceSirenEngine.start(
              sirenSettings.checkOutTone,
              sirenSettings.volume,
              'alarm',
              'checkout'
            );
          }
        }
      }

      // --- B) Silent Smartwatch OS Notifications ---
      if (!anyWatchEnabled) return;
      const dayOfWeek = now.getDay(); // 5 = Friday, 6 = Saturday
      const isWeekendWithoutCheckIn = (dayOfWeek === 5 || dayOfWeek === 6) && !resolved.hasCheckIn;
      if (isWeekendWithoutCheckIn) return;

      const firedToday = getFiredWatchTriggersToday(activeUser.id, now);

      if (watchSettings.checkInEnabled && !resolved.hasCheckIn) {
        const checkInTriggers = computeCheckInWatchTriggers(watchSettings);
        for (const trig of checkInTriggers) {
          const scopedId = `${resolved.scope}_${trig.id}`;
          if (firedToday.includes(scopedId)) continue;
          if (nowMin >= trig.totalMinutes && nowMin <= trig.totalMinutes + 4) {
            markWatchTriggerFiredToday(activeUser.id, scopedId, now);
            void dispatchSmartwatchNotification({
              title: trig.titleAr,
              body: `${resolved.scopeLabel} · ${trig.captionAr}`,
              tag: `injaz-checkin-${scopedId}`,
              vibrationLevel: watchSettings.vibrationLevel,
              urgent: true,
              url: targetUrl,
            });
            return;
          }
        }
      }

      if (watchSettings.presenceEnabled && !resolved.isRecorded && !resolved.isExempt) {
        const startMin = parseHHMMToMinutes(resolved.windowStart24, 9 * 60 + 1);
        const endMin = parseHHMMToMinutes(resolved.windowEnd24, 10 * 60);
        const triggers: Array<{ id: string; totalMinutes: number; titleAr: string }> = [];
        if (watchSettings.presenceLeadMinutes > 0) {
          triggers.push({
            id: `watch_presence_lead_${watchSettings.presenceLeadMinutes}`,
            totalMinutes: Math.max(6 * 60, startMin - watchSettings.presenceLeadMinutes),
            titleAr: watchSettings.shortWatchText
              ? `بصمة التواجد بعد ${watchSettings.presenceLeadMinutes} د`
              : `تذكير بصمة التواجد قبل ${watchSettings.presenceLeadMinutes} دقائق`,
          });
        }
        triggers.push({
          id: 'watch_presence_start',
          totalMinutes: startMin,
          titleAr: watchSettings.shortWatchText
            ? 'بصمة التواجد الآن'
            : 'فُتحت نافذة بصمة التواجد الآن',
        });
        if (endMin - startMin > 15) {
          triggers.push({
            id: 'watch_presence_preclose',
            totalMinutes: endMin - 10,
            titleAr: watchSettings.shortWatchText
              ? 'عاجل: التواجد يُغلق خلال 10 د'
              : 'تحذير عاجل: متبقي 10 دقائق على إغلاق نافذة بصمة التواجد!',
          });
        }

        for (const trig of triggers) {
          const scopedId = `${resolved.scope}_${trig.id}`;
          if (firedToday.includes(scopedId)) continue;
          if (nowMin >= trig.totalMinutes && nowMin <= trig.totalMinutes + 4) {
            markWatchTriggerFiredToday(activeUser.id, scopedId, now);
            void dispatchSmartwatchNotification({
              title: trig.titleAr,
              body: `${resolved.scopeLabel} · نافذة التواجد ${resolved.windowRange12Ar}`,
              tag: `injaz-presence-${scopedId}`,
              vibrationLevel: watchSettings.vibrationLevel,
              urgent: true,
              url: targetUrl,
            });
            return;
          }
        }
      }

      if (watchSettings.checkOutEnabled && !resolved.isCheckOutRecorded) {
        const depMin = parseHHMMToMinutes(resolved.departureTime24, 13 * 60 + 15);
        const triggers: Array<{ id: string; totalMinutes: number; titleAr: string }> = [];
        if (watchSettings.checkOutLeadMinutes > 0) {
          triggers.push({
            id: `watch_checkout_lead_${watchSettings.checkOutLeadMinutes}`,
            totalMinutes: Math.max(9 * 60, depMin - watchSettings.checkOutLeadMinutes),
            titleAr: watchSettings.shortWatchText
              ? `بصمة الانصراف بعد ${watchSettings.checkOutLeadMinutes} د`
              : `تذكير بصمة الانصراف قبل ${watchSettings.checkOutLeadMinutes} دقائق`,
          });
        }
        triggers.push({
          id: 'watch_checkout_exact',
          totalMinutes: depMin,
          titleAr: watchSettings.shortWatchText
            ? 'بصمة الانصراف الآن'
            : 'حان موعد بصمة الانصراف الآن',
        });

        for (const trig of triggers) {
          const scopedId = `${resolved.scope}_${trig.id}`;
          if (firedToday.includes(scopedId)) continue;
          if (nowMin >= trig.totalMinutes && nowMin <= trig.totalMinutes + 4) {
            markWatchTriggerFiredToday(activeUser.id, scopedId, now);
            void dispatchSmartwatchNotification({
              title: trig.titleAr,
              body: `${resolved.scopeLabel} · موعد الانصراف ${resolved.departureTime12Ar}`,
              tag: `injaz-checkout-${scopedId}`,
              vibrationLevel: watchSettings.vibrationLevel,
              urgent: true,
              url: targetUrl,
            });
            return;
          }
        }
      }
    };

    tick();
    const intervalMs = activeBanner || snoozeUntilMs !== null ? 2_000 : 15_000;
    const timer = window.setInterval(tick, intervalMs);
    return () => window.clearInterval(timer);
  }, [activeUser, shiftGender, watchSettings, sirenSettings, activeBanner, snoozeUntilMs]);

  if (!activeBanner) return null;

  const handleStop = () => {
    attendanceSirenEngine.stop();
    setActiveBanner(null);
    setSnoozeUntilMs(null);
    snoozedBannerRef.current = null;
  };

  const handleSnooze5 = () => {
    attendanceSirenEngine.stop();
    snoozedBannerRef.current = activeBanner;
    setActiveBanner(null);
    setSnoozeUntilMs(Date.now() + 5 * 60 * 1000);
  };

  const handleDisableCategory = () => {
    attendanceSirenEngine.stop();
    saveAttendanceSirenSettings(activeUser.id, {
      ...sirenSettings,
      presenceEnabled: activeBanner.kind === 'presence' ? false : sirenSettings.presenceEnabled,
      checkOutEnabled: activeBanner.kind === 'checkout' ? false : sirenSettings.checkOutEnabled,
    });
    setActiveBanner(null);
    setSnoozeUntilMs(null);
    snoozedBannerRef.current = null;
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:left-4 sm:right-auto z-[75] max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-950 text-white shadow-2xl px-4 py-3 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
          <BellRing className="w-4 h-4" />
        </span>
        <div className="min-w-0">
          <div className="text-xs font-bold truncate">{activeBanner.title}</div>
          <div className="text-[11px] text-slate-300 font-mono tabular-nums truncate">
            {activeBanner.subtitle}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleStop}
          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Square className="w-3 h-3 fill-current shrink-0" />
          <span>إيقاف</span>
        </button>
        <button
          type="button"
          onClick={handleSnooze5}
          title="غفوة 5 دقائق"
          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>5 د</span>
        </button>
        <button
          type="button"
          onClick={handleDisableCategory}
          title="تعطيل هذه الصفارة"
          aria-label="تعطيل هذه الصفارة"
          className="min-h-[36px] px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          <BellOff className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
