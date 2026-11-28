/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  UserProfile,
  PresenceAttendanceRecord,
  WorkPermissionType,
  WorkPermissionDurationHours,
  WorkPermissionRecord,
  MonthlyWorkPermissionSummary,
} from '../types.ts';
import {
  addPresenceRecord,
  deletePresenceRecord,
  addNotification,
  getTodayWorkPermission,
  getMonthlyWorkPermissionStats,
  saveWorkPermission,
  deleteWorkPermission,
  syncAutoExemptPresenceRecord,
  removeAutoExemptPresenceRecord,
  isAutoExemptPresenceRecord,
  WORK_PERMISSIONS_UPDATED_EVENT,
} from '../utils/storage.ts';
import {
  getFlexibleHoursTable,
  calculateFlexibleDeparture,
  calculatePresenceProofTime,
  evaluateWorkPermissionPresenceExemption,
  extractArrivalHHMMFromRecord,
  formatTimeHHMM12Ar,
  getMaxCheckOutCutoff,
  clampCheckOutTimeHHMM,
  getCheckOutQuickPresets,
  clampPresenceWindowTimes,
  MORNING_PERMISSION_BRACKETS,
} from '../utils/flexibleWorkHours.ts';
import { ProfessionalImageViewer } from './ProfessionalImageViewer.tsx';
import { AttendanceSheetActualDaysReader } from './AttendanceSheetActualDaysReader.tsx';
import { MorningAttendanceSheetAttachment } from './MorningAttendanceSheetAttachment.tsx';
import { MonthlyPermissionsSummaryCard } from './MonthlyPermissionsSummaryCard.tsx';
import { PresenceSirenSettingsPanel } from './PresenceSirenSettingsPanel.tsx';
import { getTodayMorningSheetAttachment } from '../utils/attendanceSheetPhoto.ts';
import {
  PresenceSirenSettings,
  getPresenceSirenSettings,
  computePresenceSirenTriggers,
  presenceSirenEngine,
  PRESENCE_SIREN_SETTINGS_UPDATED_EVENT,
} from '../utils/presenceSirenAlert.ts';
import {
  Fingerprint,
  Clock,
  LogOut,
  Check,
  CheckCircle2,
  X,
  AlertTriangle,
  FileText,
  FileSearch,
  CalendarClock,
  Trash2,
  ShieldCheck,
  Table2,
  Image as ImageIcon,
  Search,
  ZoomIn,
  Pencil,
  Copy,
  ArrowLeft,
  RotateCcw,
  BellRing,
  Volume2,
  Square,
} from 'lucide-react';

interface AttendanceSystemViewProps {
  activeUser: UserProfile;
  todayPunches?: {
    checkIn: PresenceAttendanceRecord | null;
    presence: PresenceAttendanceRecord | null;
    checkOut: PresenceAttendanceRecord | null;
  };
  shiftGender: 'female' | 'male';
  onChangeShiftGender: (gender: 'female' | 'male') => void;
  onDataMutated: () => void;
}

const OFFICIAL_CIRCULAR_55_IMAGE_URL = '/assets/aistudio/images_17960ecd.jpeg';

const MORNING_QUICK_PRESETS: Array<{ label: string; value: string }> = [
  { label: '07:00 ص', value: '07:00' },
  { label: '07:15 ص', value: '07:15' },
  { label: '07:30 ص', value: '07:30' },
  { label: '07:45 ص', value: '07:45' },
  { label: '08:00 ص', value: '08:00' },
  { label: '08:30 ص', value: '08:30' },
];

const MORNING_PERMISSION_STARTS: Array<{
  label: string;
  value: '07:00' | '07:30' | '08:00';
  windowRange: string;
}> = [
  { label: '07:00 ص', value: '07:00', windowRange: '09:01 – 10:00' },
  { label: '07:30 ص', value: '07:30', windowRange: '09:31 – 10:30' },
  { label: '08:00 ص', value: '08:00', windowRange: '10:01 – 11:00' },
];

const MIDDAY_PERMISSION_PRESETS: Array<{ label: string; value: string }> = [
  { label: '09:00 ص', value: '09:00' },
  { label: '10:00 ص', value: '10:00' },
  { label: '11:00 ص', value: '11:00' },
  { label: '12:00 م', value: '12:00' },
];

const PERMISSION_REASON_PRESETS: string[] = [
  'مراجعة طبية',
  'ظرف عائلي',
  'مراجعة حكومية',
  'ظرف شخصي',
];

function parseHHMMToTotalMinutes(hhmm: string): number {
  const [hStr, mStr] = (hhmm || '07:00').split(':');
  const h = parseInt(hStr || '0', 10);
  const m = parseInt(mStr || '0', 10);
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
}

function formatNetDurationAr(totalMinutes: number): string {
  const safe = Math.max(1, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} دقيقة`;
  const hLabel = h === 1 ? 'ساعة' : h === 2 ? 'ساعتان' : `${h} ساعات`;
  return m > 0 ? `${hLabel} و ${m} دقيقة` : hLabel;
}

function formatCountdownCompactAr(totalMinutes: number): string {
  const safe = Math.max(1, Math.ceil(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} د`;
  return m > 0 ? `${h} س ${m} د` : `${h} س`;
}

function splitWindowLabel24(windowLabel24: string): { start24: string; end24: string } {
  const parts = (windowLabel24 || '09:01 - 10:00').split('-').map((s) => s.trim());
  return {
    start24: parts[0] || '09:01',
    end24: parts[1] || '10:00',
  };
}

function addMinutesToHHMM(hhmm: string, deltaMinutes: number): string {
  const baseMin = parseHHMMToTotalMinutes(hhmm);
  const total = Math.max(0, Math.min(23 * 60 + 59, baseMin + deltaMinutes));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(
    2,
    '0'
  )}`;
}

function formatPermissionDurationAr(hours: WorkPermissionDurationHours): string {
  if (hours === 1) return 'ساعة واحدة';
  if (hours === 2) return 'ساعتان';
  return '3 ساعات';
}

function getPermissionTypeLabelAr(type: WorkPermissionType): string {
  if (type === 'morning') return 'بداية الدوام';
  if (type === 'midday') return 'أثناء الدوام';
  return 'نهاية الدوام';
}

function isArrivalMatchingCircularRow(
  arrivalHHMM: string,
  rowArrival: string,
  isGrace?: boolean
): boolean {
  if (isGrace) {
    return arrivalHHMM >= '08:01' && arrivalHHMM <= '08:30';
  }
  return arrivalHHMM === rowArrival;
}

function normalizeManualCheckInTime(
  rawHHMM: string,
  hasMorningPermission: boolean
): { time24: string; notice: string | null } {
  const m = (rawHHMM || '').trim().match(/(\d{1,2}):(\d{2})/);
  if (!m) {
    return { time24: '07:00', notice: null };
  }
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const total = Math.max(6 * 60, Math.min(12 * 60, h * 60 + min));
  const normalized = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(
    total % 60
  ).padStart(2, '0')}`;

  if (total < 7 * 60) {
    return {
      time24: normalized,
      notice: 'حضور مبكر قبل 07:00 ص — يبدأ احتساب الدوام والتواجد من 07:00 ص',
    };
  }
  if (!hasMorningPermission && total > 8 * 60 + 30) {
    return {
      time24: normalized,
      notice: 'حضور بعد 08:30 ص — التواجد (10:01 – 11:00 ص) والانصراف عند السقف الرسمي',
    };
  }
  if (!hasMorningPermission && total >= 8 * 60 + 1 && total <= 8 * 60 + 30) {
    return {
      time24: normalized,
      notice: 'ضمن فترة السماح (08:01 – 08:30 ص) — الانصراف 02:45 م إناث / 03:00 م ذكور',
    };
  }
  return { time24: normalized, notice: null };
}

export const AttendanceSystemView: React.FC<AttendanceSystemViewProps> = ({
  activeUser,
  todayPunches,
  shiftGender,
  onChangeShiftGender,
  onDataMutated,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [isInlineMorningEditOpen, setIsInlineMorningEditOpen] = useState<boolean>(false);
  const [isInlineEveningEditOpen, setIsInlineEveningEditOpen] = useState<boolean>(false);
  const [isPermissionOpen, setIsPermissionOpen] = useState<boolean>(false);
  const [isCircularModalOpen, setIsCircularModalOpen] = useState<boolean>(false);
  const [circularModalTab, setCircularModalTab] = useState<'table' | 'image'>('table');
  const [tableFilter, setTableFilter] = useState<'all' | 'early' | 'late'>('all');
  const [tableQuery, setTableQuery] = useState<string>('');
  const [circularImgError, setCircularImgError] = useState<boolean>(false);
  const [isFullscreenImageOpen, setIsFullscreenImageOpen] = useState<boolean>(false);
  const [isActualDaysReaderOpen, setIsActualDaysReaderOpen] = useState<boolean>(false);
  const [isSirenSettingsOpen, setIsSirenSettingsOpen] = useState<boolean>(false);
  const [sirenSettings, setSirenSettings] = useState<PresenceSirenSettings>(() =>
    getPresenceSirenSettings(activeUser.id)
  );
  const [sirenPlayback, setSirenPlayback] = useState(() => presenceSirenEngine.getState());
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'emerald' | 'amber' } | null>(
    null
  );

  useEffect(() => {
    setSirenSettings(getPresenceSirenSettings(activeUser.id));
    const onSirenChange = () => setSirenSettings(getPresenceSirenSettings(activeUser.id));
    window.addEventListener(PRESENCE_SIREN_SETTINGS_UPDATED_EVENT, onSirenChange);
    const unsubAudio = presenceSirenEngine.subscribe(setSirenPlayback);
    return () => {
      window.removeEventListener(PRESENCE_SIREN_SETTINGS_UPDATED_EVENT, onSirenChange);
      unsubAudio();
    };
  }, [activeUser.id]);

  // Work Permissions state (Kuwait CSC: 12h / 4 times monthly, max 3h/day)
  const [todayPermission, setTodayPermission] = useState<WorkPermissionRecord | null>(() =>
    getTodayWorkPermission(activeUser.id)
  );
  const [monthlyPermissionStats, setMonthlyPermissionStats] =
    useState<MonthlyWorkPermissionSummary>(() => getMonthlyWorkPermissionStats(activeUser.id));

  // Permission form state (supports both quick presets & manual start/end entry)
  const [permEntryMode, setPermEntryMode] = useState<'quick' | 'manual'>('quick');
  const [permType, setPermType] = useState<WorkPermissionType>(
    () => todayPermission?.type || 'morning'
  );
  const [permMorningStart, setPermMorningStart] = useState<'07:00' | '07:30' | '08:00'>(() =>
    todayPermission?.type === 'morning' &&
    (todayPermission.startTime24 === '07:00' ||
      todayPermission.startTime24 === '07:30' ||
      todayPermission.startTime24 === '08:00')
      ? todayPermission.startTime24
      : '07:00'
  );
  const [permMiddayStart, setPermMiddayStart] = useState<string>(() =>
    todayPermission?.type === 'midday' ? todayPermission.startTime24 : '10:00'
  );
  const [permManualStart, setPermManualStart] = useState<string>(
    () => todayPermission?.startTime24 || '08:00'
  );
  const [permManualEnd, setPermManualEnd] = useState<string>(
    () => todayPermission?.endTime24 || '10:00'
  );
  const [permDuration, setPermDuration] = useState<WorkPermissionDurationHours>(
    () => todayPermission?.durationHours || 2
  );
  const [permReason, setPermReason] = useState<string>(
    () => todayPermission?.reason || 'مراجعة طبية'
  );
  const [permError, setPermError] = useState<string | null>(null);

  const checkInRecord = todayPunches?.checkIn || null;
  const presenceRecord = todayPunches?.presence || null;
  const checkOutRecord = todayPunches?.checkOut || null;

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 6000);
    return () => window.clearTimeout(t);
  }, [feedback]);

  useEffect(() => {
    const syncPerms = () => {
      setTodayPermission(getTodayWorkPermission(activeUser.id));
      setMonthlyPermissionStats(getMonthlyWorkPermissionStats(activeUser.id));
    };
    syncPerms();
    window.addEventListener(WORK_PERMISSIONS_UPDATED_EVENT, syncPerms);
    return () => {
      window.removeEventListener(WORK_PERMISSIONS_UPDATED_EVENT, syncPerms);
    };
  }, [activeUser.id]);

  useEffect(() => {
    if (!isCircularModalOpen || isFullscreenImageOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCircularModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCircularModalOpen, isFullscreenImageOpen]);

  const currentClock24 = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
  const currentTotalMin = now.getHours() * 60 + now.getMinutes();
  const currentClock12 = now.toLocaleTimeString('ar-KW', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const todayDateArabic = now.toLocaleDateString('ar-KW', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const recordedArrivalHHMM = useMemo(() => {
    const extracted = extractArrivalHHMMFromRecord(checkInRecord);
    if (!extracted) return null;
    return normalizeManualCheckInTime(extracted, todayPermission?.type === 'morning').time24;
  }, [checkInRecord, todayPermission?.type]);

  const checkOutCutoff = useMemo(() => getMaxCheckOutCutoff(shiftGender), [shiftGender]);

  // Inline time editor states — defaults cleanly to 07:00 ص (Females 01:15 م / Males 01:30 م)
  const [editMorningTime, setEditMorningTime] = useState<string>(
    () => recordedArrivalHHMM || '07:00'
  );
  const [hasManualMorningSelection, setHasManualMorningSelection] = useState<boolean>(false);

  const [editEveningTime, setEditEveningTime] = useState<string>(() => {
    if (checkOutRecord) {
      const d = new Date(checkOutRecord.timestamp);
      if (!isNaN(d.getTime())) {
        const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(
          2,
          '0'
        )}`;
        return clampCheckOutTimeHHMM(hhmm, shiftGender).clampedTime24;
      }
    }
    return shiftGender === 'female' ? '13:15' : '13:30';
  });

  const [morningClampNotice, setMorningClampNotice] = useState<string | null>(null);
  const [eveningClampNotice, setEveningClampNotice] = useState<string | null>(null);

  const isCurrentClockWithinFlexibleMorning =
    todayPermission?.type === 'morning'
      ? now.getHours() >= 7 && now.getHours() <= 11
      : now.getHours() === 7 || (now.getHours() === 8 && now.getMinutes() <= 30);

  const effectiveArrivalHHMM =
    recordedArrivalHHMM ||
    (todayPermission?.type === 'morning' && !hasManualMorningSelection
      ? todayPermission.endTime24
      : editMorningTime);

  const presenceCalcOptions = useMemo(
    () => ({
      hasMorningPermission: todayPermission?.type === 'morning',
      permissionStart:
        todayPermission?.type === 'morning' ? todayPermission.startTime24 : undefined,
      permissionEnd: todayPermission?.type === 'morning' ? todayPermission.endTime24 : undefined,
      middayPermissionStart:
        todayPermission?.type === 'midday' ? todayPermission.startTime24 : undefined,
      middayPermissionEnd:
        todayPermission?.type === 'midday' ? todayPermission.endTime24 : undefined,
    }),
    [todayPermission]
  );

  const baseDepartureCalc = useMemo(
    () => calculateFlexibleDeparture(effectiveArrivalHHMM, shiftGender, presenceCalcOptions),
    [effectiveArrivalHHMM, shiftGender, presenceCalcOptions]
  );

  // Exact minute deduction for evening permission (supports manual minute ranges too)
  const totalEveningDeductionMin = useMemo(() => {
    if (todayPermission?.type !== 'evening') return 0;
    const diff =
      parseHHMMToTotalMinutes(todayPermission.endTime24) -
      parseHHMMToTotalMinutes(todayPermission.startTime24);
    return diff > 0 ? diff : todayPermission.durationHours * 60;
  }, [todayPermission]);

  const netWorkDurationLabel = useMemo(() => {
    const baseMin = shiftGender === 'female' ? 6 * 60 + 15 : 6 * 60 + 30;
    return totalEveningDeductionMin > 0
      ? formatNetDurationAr(Math.max(60, baseMin - totalEveningDeductionMin))
      : baseDepartureCalc.workDurationHours;
  }, [shiftGender, totalEveningDeductionMin, baseDepartureCalc.workDurationHours]);

  const departureCalc = useMemo(() => {
    if (totalEveningDeductionMin <= 0) {
      return {
        ...baseDepartureCalc,
        workDurationHours: netWorkDurationLabel,
      };
    }
    const rawAdjusted24 = addMinutesToHHMM(
      baseDepartureCalc.departureTime24,
      -totalEveningDeductionMin
    );
    const adjustedDep24 = rawAdjusted24 < '09:00' ? '09:00' : rawAdjusted24;
    return {
      ...baseDepartureCalc,
      departureTime24: adjustedDep24,
      departureTime12: formatTimeHHMM12Ar(adjustedDep24),
      workDurationHours: netWorkDurationLabel,
    };
  }, [baseDepartureCalc, totalEveningDeductionMin, netWorkDurationLabel]);

  const bothGendersDeparture = useMemo(() => {
    const rawFemale = calculateFlexibleDeparture(
      effectiveArrivalHHMM,
      'female',
      presenceCalcOptions
    );
    const rawMale = calculateFlexibleDeparture(effectiveArrivalHHMM, 'male', presenceCalcOptions);
    if (totalEveningDeductionMin <= 0) {
      return { female: rawFemale, male: rawMale };
    }
    const delta = -totalEveningDeductionMin;
    const fRaw24 = addMinutesToHHMM(rawFemale.departureTime24, delta);
    const mRaw24 = addMinutesToHHMM(rawMale.departureTime24, delta);
    const fDep24 = fRaw24 < '09:00' ? '09:00' : fRaw24;
    const mDep24 = mRaw24 < '09:00' ? '09:00' : mRaw24;
    return {
      female: {
        ...rawFemale,
        departureTime24: fDep24,
        departureTime12: formatTimeHHMM12Ar(fDep24),
      },
      male: {
        ...rawMale,
        departureTime24: mDep24,
        departureTime12: formatTimeHHMM12Ar(mDep24),
      },
    };
  }, [effectiveArrivalHHMM, presenceCalcOptions, totalEveningDeductionMin]);

  const presenceCalc = useMemo(
    () => calculatePresenceProofTime(effectiveArrivalHHMM, presenceCalcOptions),
    [effectiveArrivalHHMM, presenceCalcOptions]
  );

  const isPresenceExemptToday = Boolean(presenceCalc.isExemptFromPresence);
  const isPresenceAutoExemptLogged = Boolean(
    presenceRecord && isAutoExemptPresenceRecord(presenceRecord)
  );
  const isPresenceSatisfied = Boolean(presenceRecord || isPresenceExemptToday);

  // Presence Proof window: +2:01 from check-in for 1h, strictly capped at 10:01 ص – 11:00 ص
  const activePresenceWindow = useMemo(() => {
    const { start24, end24 } = splitWindowLabel24(presenceCalc.presenceWindowRange24);
    return clampPresenceWindowTimes(start24, end24);
  }, [presenceCalc.presenceWindowRange24]);

  const sirenTriggers = useMemo(
    () =>
      computePresenceSirenTriggers(
        sirenSettings,
        activePresenceWindow.startTime24,
        activePresenceWindow.endTime24
      ),
    [sirenSettings, activePresenceWindow.startTime24, activePresenceWindow.endTime24]
  );

  const handleToggleQuickSirenTest = () => {
    presenceSirenEngine.unlockAudio();
    if (sirenPlayback.playing) {
      presenceSirenEngine.stop();
      setFeedback({ text: 'تم إيقاف صفارة الإنذار.', tone: 'emerald' });
      return;
    }
    const ok = presenceSirenEngine.start(sirenSettings.sirenStyle, sirenSettings.volume, 'test');
    if (ok) {
      setFeedback({
        text: 'صفارة الإنذار تعمل الآن — اضغط «إيقاف» لإسكات الصوت.',
        tone: 'amber',
      });
    } else {
      setFeedback({
        text: 'تعذّر تشغيل الصوت في المتصفح الحالي — تأكد من إلغاء كتم الصوت.',
        tone: 'amber',
      });
    }
  };

  // Live Presence Window & Shift Progress Metrics
  const liveShiftState = useMemo(() => {
    const startMin = parseHHMMToTotalMinutes(effectiveArrivalHHMM);
    const presStartMin = parseHHMMToTotalMinutes(activePresenceWindow.startTime24);
    const presEndMin = parseHHMMToTotalMinutes(activePresenceWindow.endTime24);
    const endMin = Math.max(startMin + 60, parseHHMMToTotalMinutes(departureCalc.departureTime24));
    const span = Math.max(1, endMin - startMin);

    const clampPct = (m: number) => Math.max(0, Math.min(100, ((m - startMin) / span) * 100));

    const presStartPct = clampPct(presStartMin);
    const presEndPct = clampPct(presEndMin);
    const nowPct = clampPct(currentTotalMin);
    const isNowDuringShift = currentTotalMin >= startMin && currentTotalMin <= endMin;

    let presenceWindowPhase: 'before' | 'open' | 'ended';
    let presencePhaseLabel: string;
    let presenceCountdownText: string | null = null;

    if (currentTotalMin < presStartMin) {
      presenceWindowPhase = 'before';
      const minsLeft = presStartMin - currentTotalMin;
      presencePhaseLabel = `تفتح الساعة ${activePresenceWindow.startTime12Ar}`;
      presenceCountdownText = `بعد ${formatCountdownCompactAr(minsLeft)}`;
    } else if (currentTotalMin <= presEndMin) {
      presenceWindowPhase = 'open';
      const minsLeft = Math.max(1, presEndMin - currentTotalMin);
      presencePhaseLabel = 'النافذة مفتوحة الآن';
      presenceCountdownText = `متبقي ${formatCountdownCompactAr(minsLeft)} للإغلاق`;
    } else {
      presenceWindowPhase = 'ended';
      presencePhaseLabel = `أُغلقت الساعة ${activePresenceWindow.endTime12Ar}`;
      presenceCountdownText = null;
    }

    const minsUntilDeparture = endMin - currentTotalMin;
    const isDepartureReached = currentTotalMin >= endMin;

    const completedCount =
      (checkInRecord ? 1 : 0) + (isPresenceSatisfied ? 1 : 0) + (checkOutRecord ? 1 : 0);

    let nextStep: 'check_in' | 'presence' | 'check_out' | 'done';
    let nextStepTitle: string;
    let nextStepHint: string;
    let nextStepActionLabel: string;

    if (!checkInRecord) {
      nextStep = 'check_in';
      nextStepTitle = 'الخطوة التالية: تسجيل بصمة الحضور الصباحي';
      nextStepHint = isCurrentClockWithinFlexibleMorning
        ? `الوقت الحالي (${currentClock12}) ضمن نافذة الدوام المرن — سيتم احتساب التواجد والانصراف تلقائياً.`
        : `المرجع المختار (${formatTimeHHMM12Ar(effectiveArrivalHHMM)}) · يمكنك تسجيله فوراً أو تعديل الوقت من بطاقة الحضور.`;
      nextStepActionLabel = 'تسجيل الحضور الآن';
    } else if (!isPresenceSatisfied) {
      nextStep = 'presence';
      if (presenceWindowPhase === 'open') {
        nextStepTitle = 'الخطوة التالية: حان وقت بصمة التواجد الآن';
        nextStepHint = `النافذة مفتوحة (${activePresenceWindow.startTime12Ar} – ${activePresenceWindow.endTime12Ar}) · متبقي ${formatCountdownCompactAr(
          Math.max(1, presEndMin - currentTotalMin)
        )} قبل الإغلاق.`;
      } else if (presenceWindowPhase === 'before') {
        nextStepTitle = `الخطوة القادمة: بصمة التواجد الساعة ${activePresenceWindow.startTime12Ar}`;
        nextStepHint = `متبقي ${formatCountdownCompactAr(
          presStartMin - currentTotalMin
        )} لفتح النافذة (${activePresenceWindow.startTime12Ar} – ${activePresenceWindow.endTime12Ar}).`;
      } else {
        nextStepTitle = 'الخطوة التالية: توثيق بصمة التواجد';
        nextStepHint = `النافذة الرسمية كانت (${activePresenceWindow.startTime12Ar} – ${activePresenceWindow.endTime12Ar}) — يمكنك توثيقها أو تسجيل استئذان إعفاء.`;
      }
      nextStepActionLabel = 'تسجيل بصمة التواجد';
    } else if (!checkOutRecord) {
      nextStep = 'check_out';
      if (isDepartureReached) {
        nextStepTitle = 'الخطوة التالية: اكتمل النصاب — سجّل الانصراف الآن';
        nextStepHint = `موعد الانصراف المقرر (${departureCalc.departureTime12}) · السقف الرسمي (${checkOutCutoff.maxTime12Ar}).`;
      } else {
        nextStepTitle = `الخطوة القادمة: الانصراف المقرر الساعة ${departureCalc.departureTime12}`;
        nextStepHint = `متبقي ${formatCountdownCompactAr(
          minsUntilDeparture
        )} لإتمام النصاب اليومي (${departureCalc.workDurationHours}).`;
      }
      nextStepActionLabel = 'تسجيل الانصراف الآن';
    } else {
      nextStep = 'done';
      nextStepTitle = 'اكتملت بصمات اليوم بالكامل (3 / 3)';
      nextStepHint = `الحضور ${checkInRecord.timeFormatted} · التواجد ${
        isPresenceExemptToday ? 'معفي ✓' : 'موثّق ✓'
      } · الانصراف ${checkOutRecord.timeFormatted}`;
      nextStepActionLabel = 'مكتمل';
    }

    return {
      presStartPct,
      presEndPct,
      nowPct,
      isNowDuringShift,
      presenceWindowPhase,
      presencePhaseLabel,
      presenceCountdownText,
      minsUntilDeparture,
      isDepartureReached,
      completedCount,
      nextStep,
      nextStepTitle,
      nextStepHint,
      nextStepActionLabel,
    };
  }, [
    effectiveArrivalHHMM,
    activePresenceWindow,
    departureCalc.departureTime24,
    departureCalc.departureTime12,
    departureCalc.workDurationHours,
    currentTotalMin,
    currentClock12,
    checkInRecord,
    presenceRecord,
    checkOutRecord,
    isPresenceSatisfied,
    isPresenceExemptToday,
    isCurrentClockWithinFlexibleMorning,
    checkOutCutoff.maxTime12Ar,
  ]);

  // Official Circular 55 full table rows (07:00–08:00 minute-by-minute + 08:01–08:30 grace row)
  const circular55Rows = useMemo(() => getFlexibleHoursTable(), []);

  const filteredCircularRows = useMemo(() => {
    const q = tableQuery.trim();
    return circular55Rows.filter((row) => {
      if (tableFilter === 'early' && (row.isGracePeriodEnd || row.arrivalTime > '07:30')) {
        return false;
      }
      if (tableFilter === 'late' && !row.isGracePeriodEnd && row.arrivalTime <= '07:30') {
        return false;
      }
      if (!q) return true;
      return (
        row.arrivalTime.includes(q) ||
        row.femaleDeparture.includes(q) ||
        row.maleDeparture.includes(q) ||
        (row.presenceWindowText || '').includes(q)
      );
    });
  }, [circular55Rows, tableFilter, tableQuery]);

  // Keep inline editors synced when closed
  useEffect(() => {
    if (isInlineMorningEditOpen) return;
    if (recordedArrivalHHMM) {
      setEditMorningTime(recordedArrivalHHMM);
    }
  }, [recordedArrivalHHMM, isInlineMorningEditOpen]);

  useEffect(() => {
    if (isInlineEveningEditOpen) {
      setEditEveningTime((prev) => {
        const clamped = clampCheckOutTimeHHMM(prev, shiftGender);
        if (clamped.wasClamped) {
          setEveningClampNotice(clamped.clampNoticeAr);
          return clamped.clampedTime24;
        }
        return prev;
      });
      return;
    }

    if (checkOutRecord) {
      const d = new Date(checkOutRecord.timestamp);
      if (!isNaN(d.getTime())) {
        const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(
          2,
          '0'
        )}`;
        setEditEveningTime(clampCheckOutTimeHHMM(hhmm, shiftGender).clampedTime24);
        return;
      }
    }
    setEditEveningTime(
      clampCheckOutTimeHHMM(departureCalc.departureTime24, shiftGender).clampedTime24
    );
  }, [checkOutRecord, departureCalc.departureTime24, shiftGender, isInlineEveningEditOpen]);

  // Live preview for inline morning & evening editors
  const editorPreview = useMemo(() => {
    const cleanMorning = normalizeManualCheckInTime(
      editMorningTime,
      todayPermission?.type === 'morning'
    ).time24;
    const rawDep = calculateFlexibleDeparture(cleanMorning, shiftGender, presenceCalcOptions);
    const dep =
      totalEveningDeductionMin > 0
        ? {
            ...rawDep,
            departureTime24: (() => {
              const adj = addMinutesToHHMM(rawDep.departureTime24, -totalEveningDeductionMin);
              return adj < '09:00' ? '09:00' : adj;
            })(),
            departureTime12: formatTimeHHMM12Ar(
              (() => {
                const adj = addMinutesToHHMM(rawDep.departureTime24, -totalEveningDeductionMin);
                return adj < '09:00' ? '09:00' : adj;
              })()
            ),
          }
        : rawDep;
    const pres = calculatePresenceProofTime(cleanMorning, presenceCalcOptions);
    const clampedPres = (() => {
      const { start24, end24 } = splitWindowLabel24(pres.presenceWindowRange24);
      return clampPresenceWindowTimes(start24, end24);
    })();
    const clampedOut = clampCheckOutTimeHHMM(editEveningTime, shiftGender);
    const diffOutMin =
      parseHHMMToTotalMinutes(clampedOut.clampedTime24) -
      parseHHMMToTotalMinutes(departureCalc.departureTime24);

    return {
      morningTime24: cleanMorning,
      morningTime12Ar: formatTimeHHMM12Ar(cleanMorning),
      dep,
      pres,
      presWindow12: `${clampedPres.startTime12Ar} – ${clampedPres.endTime12Ar}`,
      eveningTime24: clampedOut.clampedTime24,
      eveningTime12Ar: clampedOut.clampedTime12Ar,
      isEveningCompliant: diffOutMin >= 0,
      eveningStatusLabel:
        diffOutMin >= 0
          ? clampedOut.clampedTime24 === checkOutCutoff.maxTime24
            ? `مطابق · عند السقف الرسمي (${checkOutCutoff.maxTime12Ar}) ✓`
            : 'مكتمل النصاب اليومي ✓'
          : `أبكر من المقرر بـ ${Math.abs(diffOutMin)} دقيقة`,
    };
  }, [
    editMorningTime,
    editEveningTime,
    shiftGender,
    checkOutCutoff,
    todayPermission?.type,
    presenceCalcOptions,
    totalEveningDeductionMin,
    departureCalc.departureTime24,
  ]);

  const eveningQuickPresets = useMemo(
    () =>
      getCheckOutQuickPresets(
        shiftGender,
        departureCalc.departureTime24,
        departureCalc.departureTime12
      ),
    [shiftGender, departureCalc.departureTime24, departureCalc.departureTime12]
  );

  const activeMorningEditorPresets = useMemo(() => {
    if (todayPermission?.type === 'morning') {
      const bracket = MORNING_PERMISSION_BRACKETS.find(
        (b) => b.start === todayPermission.startTime24
      );
      if (bracket) {
        return bracket.presets.map((p) => ({
          label: p.desc === 'معفى تواجد' ? `${p.label} · معفي` : p.label,
          value: p.value,
        }));
      }
    }
    return MORNING_QUICK_PRESETS;
  }, [todayPermission]);

  // Unified live validation & preview of the permission form (Quick or Manual Start/End)
  const permissionDraftPreview = useMemo(() => {
    let start24: string;
    let end24: string;
    let durationHours: WorkPermissionDurationHours;
    let durationLabel: string;

    if (permEntryMode === 'manual') {
      start24 = /^\d{2}:\d{2}$/.test(permManualStart) ? permManualStart : '08:00';
      end24 = /^\d{2}:\d{2}$/.test(permManualEnd) ? permManualEnd : '10:00';
      const diffMin = parseHHMMToTotalMinutes(end24) - parseHHMMToTotalMinutes(start24);
      const effectiveMin = diffMin > 0 ? diffMin : 60;
      durationHours = Math.min(3, Math.max(1, Math.ceil(effectiveMin / 60))) as WorkPermissionDurationHours;
      durationLabel = diffMin > 0 ? formatNetDurationAr(diffMin) : 'وقت غير صالح';
    } else if (permType === 'morning') {
      start24 = permMorningStart;
      end24 = addMinutesToHHMM(start24, permDuration * 60);
      durationHours = permDuration;
      durationLabel = formatPermissionDurationAr(permDuration);
    } else if (permType === 'evening') {
      const anchorDep = calculateFlexibleDeparture(effectiveArrivalHHMM, shiftGender);
      end24 = anchorDep.departureTime24 < '09:00' ? '09:00' : anchorDep.departureTime24;
      const rawStart24 = addMinutesToHHMM(end24, -permDuration * 60);
      start24 = rawStart24 < '09:00' ? '09:00' : rawStart24;
      durationHours = permDuration;
      durationLabel = formatPermissionDurationAr(permDuration);
    } else {
      start24 = /^\d{2}:\d{2}$/.test(permMiddayStart) ? permMiddayStart : '10:00';
      end24 = addMinutesToHHMM(start24, permDuration * 60);
      durationHours = permDuration;
      durationLabel = formatPermissionDurationAr(permDuration);
    }

    const arrivalForValidation =
      permType === 'morning' ? recordedArrivalHHMM : effectiveArrivalHHMM;

    const validation = evaluateWorkPermissionPresenceExemption({
      type: permType,
      startTime24: start24,
      endTime24: end24,
      arrivalTime24: arrivalForValidation,
    });

    let departureNote = '';
    if (validation.isValidRange) {
      if (permType === 'morning') {
        const previewDep = calculateFlexibleDeparture(end24, shiftGender, {
          hasMorningPermission: true,
          permissionStart: start24,
          permissionEnd: end24,
        });
        departureNote = `الانصراف المقرر: ${previewDep.departureTime12}`;
      } else if (permType === 'evening') {
        const anchorDep = calculateFlexibleDeparture(effectiveArrivalHHMM, shiftGender);
        const adjRaw = addMinutesToHHMM(
          anchorDep.departureTime24,
          -validation.durationMinutes
        );
        const adjDep24 = adjRaw < '09:00' ? '09:00' : adjRaw;
        departureNote = `الانصراف المعدّل: ${formatTimeHHMM12Ar(adjDep24)} بدلاً من ${anchorDep.departureTime12}`;
      } else {
        departureNote = `موعد الانصراف كما هو: ${departureCalc.departureTime12}`;
      }
    }

    return {
      start24: validation.startTime24,
      end24: validation.endTime24,
      start12: formatTimeHHMM12Ar(validation.startTime24),
      end12: formatTimeHHMM12Ar(validation.endTime24),
      durationHours,
      durationLabel,
      isValidRange: validation.isValidRange,
      validation,
      departureNote,
      impactNote: !validation.isValidRange
        ? validation.reasonAr
        : `${durationLabel} · ${departureNote}`,
    };
  }, [
    permEntryMode,
    permManualStart,
    permManualEnd,
    permType,
    permMorningStart,
    permMiddayStart,
    permDuration,
    shiftGender,
    recordedArrivalHHMM,
    effectiveArrivalHHMM,
    departureCalc.departureTime12,
  ]);

  // Storage & Mutation Actions
  const saveCheckInTime = (rawHHMM: string, isManualEdit: boolean) => {
    const normalizedMorning = normalizeManualCheckInTime(
      rawHHMM,
      todayPermission?.type === 'morning'
    );
    const [hStr, mStr] = normalizedMorning.time24.split(':');
    const hour = Math.min(12, Math.max(6, parseInt(hStr || '7', 10)));
    const minute = Math.min(59, Math.max(0, parseInt(mStr || '0', 10)));

    const punchDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0);
    const timeFormatted = punchDate.toLocaleTimeString('ar-KW', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const dateFormatted = punchDate.toLocaleDateString('ar-KW');
    const dateStamp = `${punchDate.getFullYear()}${String(punchDate.getMonth() + 1).padStart(
      2,
      '0'
    )}${String(punchDate.getDate()).padStart(2, '0')}`;

    const pres = calculatePresenceProofTime(normalizedMorning.time24, presenceCalcOptions);
    const clampedPres = (() => {
      const { start24, end24 } = splitWindowLabel24(pres.presenceWindowRange24);
      return clampPresenceWindowTimes(start24, end24);
    })();
    const rawDep = calculateFlexibleDeparture(
      normalizedMorning.time24,
      shiftGender,
      presenceCalcOptions
    );
    const finalDep24 =
      totalEveningDeductionMin > 0
        ? (() => {
            const adj = addMinutesToHHMM(rawDep.departureTime24, -totalEveningDeductionMin);
            return adj < '09:00' ? '09:00' : adj;
          })()
        : rawDep.departureTime24;
    const finalDep12 = formatTimeHHMM12Ar(finalDep24);
    const presWindow12 = `${clampedPres.startTime12Ar} – ${clampedPres.endTime12Ar}`;

    addPresenceRecord({
      userId: activeUser.id,
      userName: activeUser.name,
      civilId: activeUser.civilId || activeUser.employeeNumber || 'غير مسجل',
      department: activeUser.department,
      jobTitle: activeUser.jobTitle,
      punchType: 'check_in',
      timestamp: punchDate.toISOString(),
      timeFormatted,
      dateFormatted,
      method: isManualEdit ? 'manual' : 'fingerprint',
      deviceInfo: isManualEdit
        ? 'تعديل يدوي لبصمة الحضور (نشرة 55)'
        : 'تسجيل فوري — بصمة الحضور (نشرة 55)',
      gpsLocation: activeUser.workplace || 'ديوان عام الوزارة / المنطقة التعليمية',
      verificationCode: `KW-IN-${dateStamp}-${Date.now().toString().slice(-4)}`,
      status: 'verified',
      hasMorningPermission: Boolean(presenceCalcOptions.hasMorningPermission),
      permissionStartTime: presenceCalcOptions.permissionStart,
      isPresenceExempt: Boolean(pres.isExemptFromPresence),
      presenceExemptionReason: pres.exemptionReason,
      notes: pres.isExemptFromPresence
        ? `الحضور (${timeFormatted}) · استئذان صباحي (معفي من التواجد) · الانصراف (${finalDep12})`
        : `الحضور (${timeFormatted}) · التواجد (${presWindow12}) · الانصراف (${finalDep12})`,
      ...(() => {
        const sheet = getTodayMorningSheetAttachment('hq', activeUser.id);
        return sheet
          ? {
              attendanceSheetImageUrl: sheet.imageUrl,
              attendanceSheetImageName: sheet.fileName,
              attendanceSheetAttachedAt: sheet.attachedAt,
            }
          : {};
      })(),
    });

    if (todayPermission) {
      if (pres.isExemptFromPresence) {
        syncAutoExemptPresenceRecord({
          user: activeUser,
          permissionStart24: todayPermission.startTime24,
          hasMorningPermission: todayPermission.type === 'morning',
          windowRange24: pres.presenceWindowRange24,
          exemptionReason:
            pres.exemptionReason ||
            `معفي من بصمة التواجد (${pres.presenceWindowRange24} ص)`,
        });
      } else {
        removeAutoExemptPresenceRecord(activeUser.id);
      }
    }

    onDataMutated();

    return {
      timeFormatted,
      presWindow: pres.isExemptFromPresence ? 'معفي ✓' : presWindow12,
      depTime12: finalDep12,
    };
  };

  const saveCheckOutTime = (rawHHMM: string, isManualEdit: boolean) => {
    const clampedOut = clampCheckOutTimeHHMM(rawHHMM, shiftGender);
    const [hStr, mStr] = clampedOut.clampedTime24.split(':');
    const minOutHour = totalEveningDeductionMin > 0 ? 9 : 12;
    const hour = Math.min(15, Math.max(minOutHour, parseInt(hStr || '13', 10)));
    const minute = Math.min(59, Math.max(0, parseInt(mStr || '15', 10)));

    const punchDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0);
    const timeFormatted = punchDate.toLocaleTimeString('ar-KW', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const dateFormatted = punchDate.toLocaleDateString('ar-KW');
    const dateStamp = `${punchDate.getFullYear()}${String(punchDate.getMonth() + 1).padStart(
      2,
      '0'
    )}${String(punchDate.getDate()).padStart(2, '0')}`;

    addPresenceRecord({
      userId: activeUser.id,
      userName: activeUser.name,
      civilId: activeUser.civilId || activeUser.employeeNumber || 'غير مسجل',
      department: activeUser.department,
      jobTitle: activeUser.jobTitle,
      punchType: 'check_out',
      timestamp: punchDate.toISOString(),
      timeFormatted,
      dateFormatted,
      method: isManualEdit ? 'manual' : 'fingerprint',
      deviceInfo: isManualEdit
        ? 'تعديل يدوي لبصمة الانصراف (نشرة 55)'
        : 'تسجيل فوري — بصمة الانصراف (نشرة 55)',
      gpsLocation: activeUser.workplace || 'ديوان عام الوزارة / المنطقة التعليمية',
      verificationCode: `KW-OUT-${dateStamp}-${Date.now().toString().slice(-4)}`,
      status: 'verified',
      notes: clampedOut.wasClamped
        ? `انصراف مقيّد بالسقف الرسمي (${checkOutCutoff.genderLabel}): ${checkOutCutoff.maxTime12Ar}`
        : `انصراف مسائي (${timeFormatted}) · السقف الرسمي (${checkOutCutoff.genderLabel}): ${checkOutCutoff.maxTime12Ar}`,
    });

    onDataMutated();
    return {
      timeFormatted,
      wasClamped: clampedOut.wasClamped,
    };
  };

  const handleInstantCheckIn = () => {
    const useLiveClock = !hasManualMorningSelection && isCurrentClockWithinFlexibleMorning;
    const rawTarget = useLiveClock
      ? currentClock24
      : hasManualMorningSelection
      ? editMorningTime
      : effectiveArrivalHHMM;
    const result = saveCheckInTime(rawTarget, !useLiveClock);
    setFeedback({
      text: `تم تسجيل الحضور (${result.timeFormatted}) ✓ · التواجد (${result.presWindow}) · الانصراف (${result.depTime12})`,
      tone: 'emerald',
    });
  };

  const handleInstantPresence = () => {
    const punchDate = new Date();
    const timeFormatted = punchDate.toLocaleTimeString('ar-KW', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const dateFormatted = punchDate.toLocaleDateString('ar-KW');
    const dateStamp = `${punchDate.getFullYear()}${String(punchDate.getMonth() + 1).padStart(
      2,
      '0'
    )}${String(punchDate.getDate()).padStart(2, '0')}`;

    const activeWindowLabel = `${activePresenceWindow.startTime12Ar} – ${activePresenceWindow.endTime12Ar}`;
    const [openH, openM] = activePresenceWindow.startTime24.split(':').map((n) => parseInt(n, 10));
    const [closeH, closeM] = activePresenceWindow.endTime24.split(':').map((n) => parseInt(n, 10));
    const openMs = new Date(
      punchDate.getFullYear(),
      punchDate.getMonth(),
      punchDate.getDate(),
      isNaN(openH) ? 9 : openH,
      isNaN(openM) ? 1 : openM,
      0
    ).getTime();
    const closeMs = new Date(
      punchDate.getFullYear(),
      punchDate.getMonth(),
      punchDate.getDate(),
      isNaN(closeH) ? 10 : closeH,
      isNaN(closeM) ? 0 : closeM,
      59
    ).getTime();

    const isWithinAllowedWindow =
      isPresenceExemptToday || (punchDate.getTime() >= openMs && punchDate.getTime() <= closeMs);

    addPresenceRecord({
      userId: activeUser.id,
      userName: activeUser.name,
      civilId: activeUser.civilId || activeUser.employeeNumber || 'غير مسجل',
      department: activeUser.department,
      jobTitle: activeUser.jobTitle,
      punchType: 'presence',
      timestamp: punchDate.toISOString(),
      timeFormatted,
      dateFormatted,
      method: 'fingerprint',
      deviceInfo: 'تسجيل بصمة التواجد (النشرة 55)',
      gpsLocation: activeUser.workplace || 'ديوان عام الوزارة / المنطقة التعليمية',
      verificationCode: `KW-PR-${dateStamp}-${Date.now().toString().slice(-4)}`,
      status: 'verified',
      isWithinAllowedWindow,
      isPresenceExempt: isPresenceExemptToday,
      presenceExemptionReason: presenceCalc.exemptionReason,
      notes: isPresenceExemptToday
        ? `توثيق اختياري (${timeFormatted}) — غير ملزم ببصمة التواجد بسبب الاستئذان`
        : isWithinAllowedWindow
        ? `تواجد معتمد (${timeFormatted}) ضمن النافذة (${activeWindowLabel})`
        : `تواجد مسجّل (${timeFormatted}) خارج النافذة (${activeWindowLabel})`,
    });

    onDataMutated();
    setFeedback({
      text: isPresenceExemptToday
        ? 'تم توثيق التواجد اختيارياً — علماً بأنك غير ملزم بها اليوم ✓'
        : isWithinAllowedWindow
        ? `تم توثيق بصمة التواجد بنجاح ضمن النافذة (${activeWindowLabel}) ✓`
        : `تم توثيق بصمة التواجد ✓ — النافذة الرسمية هي (${activeWindowLabel}).`,
      tone: isWithinAllowedWindow ? 'emerald' : 'amber',
    });
  };

  const handleInstantCheckOut = () => {
    const rawTarget =
      now.getHours() >= 12 && now.getHours() <= 15
        ? currentClock24
        : departureCalc.departureTime24;
    const result = saveCheckOutTime(rawTarget, false);
    setFeedback({
      text: result.wasClamped
        ? `تم تسجيل الانصراف (${result.timeFormatted}) — مقيّد بالسقف الرسمي (${checkOutCutoff.maxTime12Ar}).`
        : `تم تسجيل بصمة الانصراف بنجاح (${result.timeFormatted}) ✓`,
      tone: 'emerald',
    });
  };

  const handleSmartNextStepAction = () => {
    if (liveShiftState.nextStep === 'check_in') {
      handleInstantCheckIn();
    } else if (liveShiftState.nextStep === 'presence') {
      handleInstantPresence();
    } else if (liveShiftState.nextStep === 'check_out') {
      handleInstantCheckOut();
    }
  };

  const handleMorningInputChange = (val: string) => {
    const normalized = normalizeManualCheckInTime(val, todayPermission?.type === 'morning');
    setEditMorningTime(normalized.time24);
    setHasManualMorningSelection(true);
    setMorningClampNotice(normalized.notice);

    const calcDep = calculateFlexibleDeparture(
      normalized.time24,
      shiftGender,
      presenceCalcOptions
    );
    const targetDep24 =
      totalEveningDeductionMin > 0
        ? (() => {
            const adj = addMinutesToHHMM(calcDep.departureTime24, -totalEveningDeductionMin);
            return adj < '09:00' ? '09:00' : adj;
          })()
        : calcDep.departureTime24;
    const clampedDep = clampCheckOutTimeHHMM(targetDep24, shiftGender);
    setEditEveningTime(clampedDep.clampedTime24);
    setEveningClampNotice(clampedDep.wasClamped ? clampedDep.clampNoticeAr : null);
  };

  const handleStepMorningMinutes = (deltaMinutes: number) => {
    handleMorningInputChange(addMinutesToHHMM(editMorningTime, deltaMinutes));
  };

  const handleStepEveningMinutes = (deltaMinutes: number) => {
    handleEveningInputChange(addMinutesToHHMM(editEveningTime, deltaMinutes));
  };

  const handleClearCheckInRecord = () => {
    if (!checkInRecord) return;
    deletePresenceRecord(checkInRecord.id, activeUser.id);
    if (todayPermission) {
      const ev = evaluateWorkPermissionPresenceExemption({
        type: todayPermission.type,
        startTime24: todayPermission.startTime24,
        endTime24: todayPermission.endTime24,
      });
      if (!ev.isExemptFromPresence) {
        removeAutoExemptPresenceRecord(activeUser.id);
      }
    }
    setHasManualMorningSelection(false);
    setEditMorningTime(
      todayPermission?.type === 'morning' ? todayPermission.endTime24 : '07:00'
    );
    setMorningClampNotice(null);
    setIsInlineMorningEditOpen(false);
    setFeedback({
      text: 'تم مسح بصمة الحضور المسجّلة لليوم.',
      tone: 'amber',
    });
    onDataMutated();
  };

  const handleClearPresenceRecord = () => {
    if (!presenceRecord || isPresenceAutoExemptLogged) return;
    deletePresenceRecord(presenceRecord.id, activeUser.id);
    setFeedback({
      text: 'تم مسح بصمة التواجد المسجّلة لليوم.',
      tone: 'amber',
    });
    onDataMutated();
  };

  const handleClearCheckOutRecord = () => {
    if (!checkOutRecord) return;
    deletePresenceRecord(checkOutRecord.id, activeUser.id);
    setIsInlineEveningEditOpen(false);
    setEveningClampNotice(null);
    setFeedback({
      text: 'تم مسح بصمة الانصراف المسجّلة لليوم.',
      tone: 'amber',
    });
    onDataMutated();
  };

  const handleEveningInputChange = (val: string) => {
    const clamped = clampCheckOutTimeHHMM(val, shiftGender);
    setEditEveningTime(clamped.clampedTime24);
    setEveningClampNotice(clamped.wasClamped ? clamped.clampNoticeAr : null);
  };

  const handleSelectCircularRow = (arrivalTime: string, isGrace?: boolean) => {
    const targetArrival = isGrace ? '08:01' : arrivalTime;
    handleMorningInputChange(targetArrival);
    setIsCircularModalOpen(false);
    setIsPermissionOpen(false);
    setIsInlineEveningEditOpen(false);
    setIsInlineMorningEditOpen(true);
    setFeedback({
      text: isGrace
        ? 'تم اختيار فترة السماح (08:01 – 08:30 ص) من النشرة 55 — اضغط «حفظ الحضور» لتثبيته.'
        : `تم اختيار وقت الحضور (${formatTimeHHMM12Ar(targetArrival)}) من جدول النشرة 55 — اضغط «حفظ الحضور» لتثبيته.`,
      tone: 'emerald',
    });
  };

  const handleSaveMorningOnly = () => {
    const res = saveCheckInTime(editMorningTime, true);
    setMorningClampNotice(null);
    setIsInlineMorningEditOpen(false);
    setFeedback({
      text: `تم حفظ بصمة الحضور (${res.timeFormatted}) ✓ · التواجد (${res.presWindow}) · الانصراف (${res.depTime12})`,
      tone: 'emerald',
    });
  };

  const handleSaveEveningOnly = () => {
    const res = saveCheckOutTime(editEveningTime, true);
    setEveningClampNotice(null);
    setIsInlineEveningEditOpen(false);
    setFeedback({
      text: `تم حفظ بصمة الانصراف (${res.timeFormatted}) ✓`,
      tone: 'emerald',
    });
  };

  const handleOpenPermissionPanel = () => {
    setPermError(null);
    if (!isPermissionOpen) {
      setIsInlineMorningEditOpen(false);
      setIsInlineEveningEditOpen(false);
      if (todayPermission) {
        setPermType(todayPermission.type);
        setPermDuration(todayPermission.durationHours);
        setPermReason(todayPermission.reason);
        setPermManualStart(todayPermission.startTime24);
        setPermManualEnd(todayPermission.endTime24);
        if (
          todayPermission.type === 'morning' &&
          (todayPermission.startTime24 === '07:00' ||
            todayPermission.startTime24 === '07:30' ||
            todayPermission.startTime24 === '08:00')
        ) {
          setPermMorningStart(todayPermission.startTime24);
        } else if (todayPermission.type === 'midday') {
          setPermMiddayStart(todayPermission.startTime24);
        }
      }
    }
    setIsPermissionOpen((prev) => !prev);
  };

  const handleEditPermissionRecord = (record: WorkPermissionRecord) => {
    setPermError(null);
    setIsInlineMorningEditOpen(false);
    setIsInlineEveningEditOpen(false);
    setPermType(record.type);
    setPermDuration(record.durationHours);
    setPermReason(record.reason || 'مراجعة طبية');
    setPermManualStart(record.startTime24);
    setPermManualEnd(record.endTime24);
    if (
      record.type === 'morning' &&
      (record.startTime24 === '07:00' ||
        record.startTime24 === '07:30' ||
        record.startTime24 === '08:00')
    ) {
      setPermMorningStart(record.startTime24);
      setPermEntryMode('quick');
    } else if (record.type === 'midday') {
      setPermMiddayStart(record.startTime24);
      setPermEntryMode('manual');
    } else {
      setPermEntryMode('manual');
    }
    setIsPermissionOpen(true);
  };

  const handleQuickSelectExemptionBracket = (start: '07:00' | '07:30' | '08:00') => {
    setPermError(null);
    setIsInlineMorningEditOpen(false);
    setIsInlineEveningEditOpen(false);
    setPermEntryMode('quick');
    setPermType('morning');
    setPermMorningStart(start);
    setPermDuration(3);
    setPermManualStart(start);
    setPermManualEnd(addMinutesToHHMM(start, 180));
    setIsPermissionOpen(true);
  };

  const handleSavePermission = (e: React.FormEvent) => {
    e.preventDefault();
    setPermError(null);
    if (!permissionDraftPreview.isValidRange) {
      setPermError(permissionDraftPreview.validation.reasonAr);
      return;
    }

    const { validation } = permissionDraftPreview;

    const result = saveWorkPermission({
      userId: activeUser.id,
      userName: activeUser.name,
      type: permType,
      startTime24: permissionDraftPreview.start24,
      endTime24: permissionDraftPreview.end24,
      durationHours: permissionDraftPreview.durationHours,
      reason: permReason,
      isPresenceExempt: validation.isExemptFromPresence,
      presenceWindowRange24: validation.presenceWindowRange24,
      presenceExemptionReason: validation.isExemptFromPresence ? validation.reasonAr : undefined,
    });

    if (!result.ok) {
      setPermError(result.error);
      return;
    }

    let autoLoggedExemption = false;
    if (validation.isExemptFromPresence) {
      const syncRes = syncAutoExemptPresenceRecord({
        user: activeUser,
        permissionStart24: result.record.startTime24,
        hasMorningPermission: result.record.type === 'morning',
        windowRange24: validation.presenceWindowRange24,
        exemptionReason: validation.reasonAr,
      });
      autoLoggedExemption = syncRes.synced;
    } else {
      removeAutoExemptPresenceRecord(activeUser.id);
    }

    setTodayPermission(result.record);
    setMonthlyPermissionStats(getMonthlyWorkPermissionStats(activeUser.id));

    if (result.record.type === 'morning') {
      setHasManualMorningSelection(false);
    }

    addNotification({
      title: validation.isExemptFromPresence
        ? `استئذان معفى من بصمة التواجد (${getPermissionTypeLabelAr(result.record.type)})`
        : `تم تسجيل استئذان (${getPermissionTypeLabelAr(result.record.type)})`,
      message: validation.isExemptFromPresence
        ? `من ${permissionDraftPreview.start12} إلى ${permissionDraftPreview.end12} · تم توثيق الإعفاء التلقائي لفترة التواجد (${validation.presenceWindowRange24} ص).`
        : `من ${permissionDraftPreview.start12} إلى ${permissionDraftPreview.end12} (${permissionDraftPreview.durationLabel}) — ${result.record.reason}`,
      type: 'system',
      linkTab: 'attendance',
      priority: 'normal',
    });

    setFeedback({
      text: validation.isExemptFromPresence
        ? `تم ${result.replacedExisting ? 'تحديث' : 'حفظ'} الاستئذان (${permissionDraftPreview.start12} – ${permissionDraftPreview.end12}) ${
            autoLoggedExemption
              ? 'وتوثيق الإعفاء التلقائي من بصمة التواجد في السجل'
              : 'مع تفعيل الإعفاء من بصمة التواجد'
          } (${validation.presenceWindowRange24} ص) ✓`
        : `تم ${result.replacedExisting ? 'تحديث' : 'تسجيل'} استئذان ${getPermissionTypeLabelAr(
            result.record.type
          )} (${permissionDraftPreview.start12} – ${permissionDraftPreview.end12}) ✓`,
      tone: 'emerald',
    });
    setIsPermissionOpen(false);
    onDataMutated();
  };

  const handleDeletePermission = (record: WorkPermissionRecord) => {
    const isDeletingToday = todayPermission?.id === record.id;
    deleteWorkPermission(record.id);
    if (isDeletingToday) {
      removeAutoExemptPresenceRecord(activeUser.id);
    }
    setTodayPermission(getTodayWorkPermission(activeUser.id));
    setMonthlyPermissionStats(getMonthlyWorkPermissionStats(activeUser.id));
    setFeedback({
      text: isDeletingToday
        ? `تم إلغاء استئذان اليوم (${formatTimeHHMM12Ar(record.startTime24)} – ${formatTimeHHMM12Ar(
            record.endTime24
          )}) وتحديث حالة بصمة التواجد.`
        : `تم حذف سجل الاستئذان (${record.dateFormatted} · ${formatTimeHHMM12Ar(
            record.startTime24
          )} – ${formatTimeHHMM12Ar(record.endTime24)}).`,
      tone: 'amber',
    });
    onDataMutated();
  };

  const handleCopyTodaySummary = async () => {
    const lines = [
      `ملخص البصمة اليومي — ${todayDateArabic}`,
      `الموظف: ${activeUser.name} (${shiftGender === 'female' ? 'إناث' : 'ذكور'})`,
      `1) الحضور: ${
        checkInRecord
          ? `${checkInRecord.timeFormatted} (مسجّل)`
          : `${formatTimeHHMM12Ar(effectiveArrivalHHMM)} (غير مسجّل بعد)`
      }`,
      `2) التواجد: ${
        isPresenceExemptToday
          ? 'معفي من بصمة التواجد ✓'
          : presenceRecord
          ? `تم التوثيق ✓ (النافذة ${activePresenceWindow.startTime12Ar} – ${activePresenceWindow.endTime12Ar})`
          : `النافذة ${activePresenceWindow.startTime12Ar} – ${activePresenceWindow.endTime12Ar}`
      }`,
      `3) الانصراف: ${
        checkOutRecord
          ? `${checkOutRecord.timeFormatted} (مسجّل)`
          : `المقرر ${departureCalc.departureTime12}`
      }`,
    ];
    if (todayPermission) {
      lines.push(
        `الاستئذان: ${getPermissionTypeLabelAr(todayPermission.type)} (${formatTimeHHMM12Ar(
          todayPermission.startTime24
        )} – ${formatTimeHHMM12Ar(todayPermission.endTime24)})`
      );
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setFeedback({ text: 'تم نسخ ملخص البصمة اليومي بنجاح ✓', tone: 'emerald' });
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      setFeedback({ text: 'تعذّر النسخ التلقائي إلى الحافظة.', tone: 'amber' });
    }
  };

  return (
    <div className="space-y-4 pb-24" dir="rtl">
      {/* Main Unified Attendance Console */}
      <section
        aria-label="بصمة الحضور والتواجد والانصراف وفق النشرة 55"
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        {/* Zone 1: Executive Header + Live Clock + Gender Switcher */}
        <div className="px-4 py-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                بصمة الحضور والتواجد والانصراف
              </h1>
              <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {liveShiftState.completedCount} / 3 موثّقة
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {todayDateArabic} · النشرة التوضيحية 55 · التعميم الوزاري 23/2024
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {/* Gender Shift Segmented Control */}
            <div
              role="group"
              aria-label="اختيار فئة الإناث أو الذكور حسب النشرة 55"
              className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <button
                type="button"
                onClick={() => onChangeShiftGender('female')}
                aria-pressed={shiftGender === 'female'}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  shiftGender === 'female'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                إناث · 01:15–02:45 م
              </button>
              <button
                type="button"
                onClick={() => onChangeShiftGender('male')}
                aria-pressed={shiftGender === 'male'}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  shiftGender === 'male'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                ذكور · 01:30–03:00 م
              </button>
            </div>

            {/* Live Clock Readout */}
            <div className="flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono tabular-nums text-sm font-bold shrink-0">
              <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{currentClock12}</span>
            </div>
          </div>
        </div>

        {/* Secondary Utility Toolbar (Quiet, Scannable, Non-Competing) */}
        <div className="px-4 py-2.5 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenPermissionPanel}
              aria-expanded={isPermissionOpen}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isPermissionOpen || todayPermission
                  ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
              <span>{todayPermission ? 'استئذان اليوم' : 'تسجيل استئذان'}</span>
              <span className="font-mono tabular-nums text-[11px] opacity-80">
                ({monthlyPermissionStats.usedCount}/{monthlyPermissionStats.maxCount} ·{' '}
                {monthlyPermissionStats.remainingHours} س)
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCircularModalTab('table');
                setIsCircularModalOpen(true);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>جدول النشرة 55 والصورة</span>
            </button>

            <button
              type="button"
              onClick={() => {
                presenceSirenEngine.unlockAudio();
                setIsSirenSettingsOpen((prev) => !prev);
              }}
              aria-expanded={isSirenSettingsOpen}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                sirenPlayback.playing
                  ? 'border-rose-400 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                  : isSirenSettingsOpen || sirenSettings.enabled
                  ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <BellRing className={`w-3.5 h-3.5 shrink-0 ${sirenPlayback.playing ? 'animate-pulse' : ''}`} />
              <span>صفارة التواجد</span>
              <span className="font-mono tabular-nums text-[11px] opacity-85">
                {sirenPlayback.playing
                  ? 'تعمل الآن'
                  : sirenSettings.enabled && sirenTriggers[0]
                  ? formatTimeHHMM12Ar(sirenTriggers[0].time24)
                  : 'متوقفة'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsActualDaysReaderOpen(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSearch className="w-3.5 h-3.5 shrink-0" />
              <span>حاسبة الأيام الفعلية</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyTodaySummary}
            className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedSummary ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Copy className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{copiedSummary ? 'تم النسخ' : 'نسخ ملخص اليوم'}</span>
          </button>
        </div>

        {/* Transient Feedback Notification Bar */}
        {feedback && (
          <div
            role="status"
            className={`px-4 py-2.5 sm:px-6 border-b text-xs font-medium flex items-center justify-between gap-2 ${
              feedback.tone === 'emerald'
                ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200'
                : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-900/60 text-amber-900 dark:text-amber-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Zone 2: Smart "Next Step" Action Banner & Live Shift Timeline */}
        <div className="px-4 py-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2">
                {liveShiftState.nextStep === 'done' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <ArrowLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {liveShiftState.nextStepTitle}
                </h2>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {liveShiftState.nextStepHint}
              </p>
            </div>

            {liveShiftState.nextStep !== 'done' && (
              <button
                type="button"
                onClick={handleSmartNextStepAction}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {liveShiftState.nextStep === 'check_in' && (
                  <Fingerprint className="w-4 h-4 shrink-0" />
                )}
                {liveShiftState.nextStep === 'presence' && <Clock className="w-4 h-4 shrink-0" />}
                {liveShiftState.nextStep === 'check_out' && <LogOut className="w-4 h-4 shrink-0" />}
                <span>{liveShiftState.nextStepActionLabel}</span>
              </button>
            )}
          </div>

          {/* Interactive Shift Progress Bar */}
          <div className="space-y-2">
            <div className="relative h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              {/* Elapsed progress */}
              <div
                className="absolute inset-y-0 right-0 bg-emerald-500/80 dark:bg-emerald-500/70 transition-all duration-500"
                style={{ width: `${liveShiftState.nowPct}%` }}
              />
              {/* Presence Window Highlight Zone (RTL: right offset = presStartPct) */}
              {!isPresenceExemptToday && (
                <div
                  title={`نافذة بصمة التواجد: ${activePresenceWindow.startTime12Ar} – ${activePresenceWindow.endTime12Ar}`}
                  className="absolute inset-y-0 bg-amber-400/90 dark:bg-amber-400/80"
                  style={{
                    right: `${liveShiftState.presStartPct}%`,
                    width: `${Math.max(4, liveShiftState.presEndPct - liveShiftState.presStartPct)}%`,
                  }}
                />
              )}
              {/* Current Time Marker */}
              {liveShiftState.isNowDuringShift && (
                <div
                  className="absolute top-0 bottom-0 w-1 bg-slate-900 dark:bg-white rounded-full"
                  style={{ right: `calc(${liveShiftState.nowPct}% - 2px)` }}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-1.5">
                <span className="font-sans font-semibold text-slate-700 dark:text-slate-300">
                  الحضور:
                </span>
                <span>
                  {checkInRecord
                    ? checkInRecord.timeFormatted
                    : formatTimeHHMM12Ar(effectiveArrivalHHMM)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-sans font-semibold text-amber-700 dark:text-amber-400">
                  التواجد:
                </span>
                <span>
                  {isPresenceExemptToday
                    ? 'معفي ✓'
                    : `${activePresenceWindow.startTime12Ar} – ${activePresenceWindow.endTime12Ar}`}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-sans font-semibold text-rose-700 dark:text-rose-400">
                  الانصراف:
                </span>
                <span>
                  {checkOutRecord ? checkOutRecord.timeFormatted : departureCalc.departureTime12}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Active Today's Work Permission Slim Strip */}
        {todayPermission && (
          <div className="px-4 py-2.5 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-emerald-50/50 dark:bg-emerald-950/20 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-800 dark:text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-bold">
                استئذان اليوم ({getPermissionTypeLabelAr(todayPermission.type)}):
              </span>
              <span className="font-mono tabular-nums font-semibold">
                {formatTimeHHMM12Ar(todayPermission.startTime24)} –{' '}
                {formatTimeHHMM12Ar(todayPermission.endTime24)}
              </span>
              <span className="text-slate-500 dark:text-slate-400">· {todayPermission.reason}</span>
              {isPresenceExemptToday && (
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  · معفي من بصمة التواجد تلقائياً ✓
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleOpenPermissionPanel}
                className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:underline cursor-pointer whitespace-nowrap"
              >
                تعديل
              </button>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                |
              </span>
              <button
                type="button"
                onClick={() => handleDeletePermission(todayPermission)}
                className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                إلغاء الاستئذان
              </button>
            </div>
          </div>
        )}

        {/* Zone 3: Balanced 3-Step Punch Grid (Single Elevation, Consistent Inline Editing) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-slate-800">
          {/* 01 · Check-In Card */}
          <div className="p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    01
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    الحضور الصباحي
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsInlineEveningEditOpen(false);
                      setIsInlineMorningEditOpen((prev) => !prev);
                    }}
                    aria-expanded={isInlineMorningEditOpen}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      isInlineMorningEditOpen
                        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Pencil className="w-3 h-3 shrink-0" />
                    <span>{isInlineMorningEditOpen ? 'إغلاق' : 'تعديل'}</span>
                  </button>

                  {checkInRecord && (
                    <button
                      type="button"
                      onClick={handleClearCheckInRecord}
                      title="مسح بصمة الحضور المسجّلة"
                      aria-label="مسح بصمة الحضور المسجّلة"
                      className="min-h-[30px] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                  {checkInRecord
                    ? checkInRecord.timeFormatted
                    : formatTimeHHMM12Ar(effectiveArrivalHHMM)}
                </div>
                <p
                  className={`text-xs mt-1 font-medium ${
                    checkInRecord
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {checkInRecord
                    ? checkInRecord.method === 'manual'
                      ? 'مسجّل يدوياً ✓'
                      : 'تم تسجيل الحضور ✓'
                    : 'غير مسجّل بعد · نافذة المرونة 07:00 – 08:30 ص'}
                </p>
              </div>

              {/* Key Shift Metrics */}
              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    نصاب العمل اليومي
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {departureCalc.workDurationHours}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    حالة الحضور
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {effectiveArrivalHHMM >= '08:01' && effectiveArrivalHHMM <= '08:30'
                      ? 'ضمن فترة السماح'
                      : effectiveArrivalHHMM > '08:30'
                      ? todayPermission?.type === 'morning'
                        ? 'مع استئذان صباحي'
                        : 'بعد السماح (تأخير)'
                      : 'ضمن الدوام المرن'}
                  </span>
                </div>
              </div>

              {/* Morning Attendance Sheet Photo Attachment & Auto-Reader (قراءة ومرفق صورة كشف الحضور) */}
              <MorningAttendanceSheetAttachment
                scope="hq"
                userId={activeUser.id}
                userName={activeUser.name}
                contextLabel="ديوان عام الوزارة والمناطق التعليمية"
                recordImageUrl={checkInRecord?.attendanceSheetImageUrl}
                recordImageName={checkInRecord?.attendanceSheetImageName}
                recordAttachedAt={checkInRecord?.attendanceSheetAttachedAt}
                computeSchedulePreview={(rawTime24) => {
                  const hasMorningPerm = todayPermission?.type === 'morning';
                  const norm = normalizeManualCheckInTime(rawTime24, hasMorningPerm);
                  const rawDep = calculateFlexibleDeparture(
                    norm.time24,
                    shiftGender,
                    presenceCalcOptions
                  );
                  const depTime24 =
                    totalEveningDeductionMin > 0
                      ? (() => {
                          const adj = addMinutesToHHMM(
                            rawDep.departureTime24,
                            -totalEveningDeductionMin
                          );
                          return adj < '09:00' ? '09:00' : adj;
                        })()
                      : rawDep.departureTime24;
                  const depTime12 = formatTimeHHMM12Ar(depTime24);
                  const pres = calculatePresenceProofTime(norm.time24, presenceCalcOptions);
                  const { start24, end24 } = splitWindowLabel24(pres.presenceWindowRange24);
                  const clampedPres = clampPresenceWindowTimes(start24, end24);
                  const statusLabel =
                    norm.time24 >= '08:01' && norm.time24 <= '08:30'
                      ? 'ضمن فترة السماح (08:01 – 08:30 ص)'
                      : norm.time24 > '08:30'
                      ? hasMorningPerm
                        ? 'حضور مع استئذان صباحي'
                        : 'بعد فترة السماح (تأخير)'
                      : 'ضمن الدوام المرن الرسمي';
                  return {
                    time12Ar: formatTimeHHMM12Ar(norm.time24),
                    presenceLabel: pres.isExemptFromPresence
                      ? 'معفي تلقائياً ✓'
                      : `${clampedPres.startTime12Ar} – ${clampedPres.endTime12Ar}`,
                    presenceIsExempt: pres.isExemptFromPresence,
                    departureLabel: depTime12,
                    statusLabel,
                    statusTone: norm.time24 > '08:30' && !hasMorningPerm ? 'amber' : 'emerald',
                  };
                }}
                onApplyCheckInTime={(time24) => {
                  const result = saveCheckInTime(time24, true);
                  setEditMorningTime(time24);
                  setIsInlineMorningEditOpen(false);
                  setFeedback({
                    text: `تم اعتماد الحضور من صورة الكشف (${result.timeFormatted}) ✓ · التواجد (${result.presWindow}) · الانصراف (${result.depTime12})`,
                    tone: 'emerald',
                  });
                }}
                onEditExtractedTime={(time24) => {
                  if (time24) {
                    handleMorningInputChange(time24);
                  }
                  setIsInlineEveningEditOpen(false);
                  setIsInlineMorningEditOpen(true);
                }}
                onFeedback={(message, tone) =>
                  setFeedback({
                    text: message,
                    tone: tone === 'success' ? 'emerald' : 'amber',
                  })
                }
                onAttachmentChange={() => onDataMutated()}
              />

              {/* Inline Quick Check-In Time Editor */}
              {isInlineMorningEditOpen && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      aria-label="تعديل وقت الحضور الصباحي"
                      value={editMorningTime}
                      onChange={(e) => handleMorningInputChange(e.target.value)}
                      className="flex-1 min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleStepMorningMinutes(-5)}
                      className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      -5د
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepMorningMinutes(5)}
                      className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      +5د
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {activeMorningEditorPresets.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => handleMorningInputChange(preset.value)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                          editMorningTime === preset.value
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {morningClampNotice && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">
                      {morningClampNotice}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    <span>
                      التواجد:{' '}
                      <strong className="text-amber-700 dark:text-amber-400">
                        {editorPreview.pres.isExemptFromPresence
                          ? 'معفي ✓'
                          : editorPreview.presWindow12}
                      </strong>
                    </span>
                    <span>
                      الانصراف:{' '}
                      <strong className="text-rose-700 dark:text-rose-400">
                        {editorPreview.dep.departureTime12}
                      </strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveMorningOnly}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>حفظ الحضور ({editorPreview.morningTime12Ar})</span>
                  </button>
                </div>
              )}
            </div>

            {!isInlineMorningEditOpen && (
              <button
                type="button"
                onClick={handleInstantCheckIn}
                className={`w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  checkInRecord
                    ? 'border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                <Fingerprint className="w-4 h-4 shrink-0" />
                <span>{checkInRecord ? 'تحديث بصمة الحضور' : 'تسجيل الحضور الآن'}</span>
              </button>
            )}
          </div>

          {/* 02 · Presence Proof Card */}
          <div className="p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    02
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    بصمة التواجد (+2:01)
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {presenceRecord && !isPresenceAutoExemptLogged && (
                    <button
                      type="button"
                      onClick={handleClearPresenceRecord}
                      title="مسح بصمة التواجد المسجّلة"
                      aria-label="مسح بصمة التواجد المسجّلة"
                      className="min-h-[30px] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {isPresenceExemptToday ? (
                <div>
                  <div className="text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-400 tracking-tight">
                    غير ملزم (معفي) ✓
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {presenceCalc.exemptionReason ||
                      `تم توثيق الإعفاء التلقائي لفترة التواجد (${activePresenceWindow.startTime12Ar} – ${activePresenceWindow.endTime12Ar}).`}
                  </p>
                </div>
              ) : presenceRecord ? (
                <div>
                  <div className="text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-400 tracking-tight">
                    تم التوثيق ✓
                  </div>
                  <p className="text-xs mt-1 font-medium text-emerald-700 dark:text-emerald-400">
                    تم توثيق بصمة التواجد بنجاح
                  </p>
                </div>
              ) : (
                <div>
                  <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                    {activePresenceWindow.startTime12Ar}
                  </div>
                  <p
                    className={`text-xs mt-1 font-medium ${
                      liveShiftState.presenceWindowPhase === 'open'
                        ? 'text-amber-700 dark:text-amber-400 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {liveShiftState.presenceCountdownText
                      ? `${liveShiftState.presencePhaseLabel} · ${liveShiftState.presenceCountdownText}`
                      : liveShiftState.presencePhaseLabel}
                  </p>
                </div>
              )}

              {/* Window Bounds & Exemption Quick Shortcut */}
              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                <div>
                  <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 block">
                    بداية النافذة
                  </span>
                  <span className="font-bold text-amber-700 dark:text-amber-400">
                    {activePresenceWindow.startTime12Ar}
                  </span>
                </div>
                <div>
                  <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 block">
                    نهاية النافذة (سقف 11:00)
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {activePresenceWindow.endTime12Ar}
                  </span>
                </div>
              </div>

              {!isPresenceExemptToday && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400">إعفاء باستئذان صباحي:</span>
                  <div className="flex items-center gap-1.5 font-mono tabular-nums">
                    {MORNING_PERMISSION_STARTS.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => handleQuickSelectExemptionBracket(item.value)}
                        className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-emerald-400 dark:hover:border-emerald-600 text-slate-700 dark:text-slate-200 font-semibold transition-colors cursor-pointer"
                      >
                        {item.value}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Presence Proof Siren Quick Control Strip */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <BellRing
                    className={`w-3.5 h-3.5 shrink-0 ${
                      sirenPlayback.playing
                        ? 'text-rose-600 dark:text-rose-400 animate-pulse'
                        : sirenSettings.enabled
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
                    {sirenPlayback.playing
                      ? 'صفارة الإنذار تعمل الآن'
                      : sirenSettings.enabled && sirenTriggers[0]
                      ? `الصفارة: ${formatTimeHHMM12Ar(sirenTriggers[0].time24)}`
                      : 'صفارة الإنذار متوقفة'}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleQuickSirenTest}
                    className={`min-h-[26px] px-2 py-0.5 rounded-md border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      sirenPlayback.playing
                        ? 'border-rose-400 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-amber-400 dark:hover:border-amber-600 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {sirenPlayback.playing ? (
                      <>
                        <Square className="w-2.5 h-2.5 shrink-0" />
                        <span>إيقاف</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3 h-3 shrink-0" />
                        <span>تجربة</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      presenceSirenEngine.unlockAudio();
                      setIsSirenSettingsOpen((prev) => !prev);
                    }}
                    className={`min-h-[26px] px-2 py-0.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isSirenSettingsOpen
                        ? 'border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    إعدادات
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleInstantPresence}
              className={`w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                isPresenceExemptToday || presenceRecord
                  ? 'border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                  : liveShiftState.presenceWindowPhase === 'open'
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                {isPresenceExemptToday
                  ? 'توثيق اختياري (معفي)'
                  : presenceRecord
                  ? 'تحديث بصمة التواجد'
                  : 'تسجيل بصمة التواجد'}
              </span>
            </button>
          </div>

          {/* 03 · Check-Out Card */}
          <div className="p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    03
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    الانصراف الرسمي
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsInlineMorningEditOpen(false);
                      setIsInlineEveningEditOpen((prev) => !prev);
                    }}
                    aria-expanded={isInlineEveningEditOpen}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      isInlineEveningEditOpen
                        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Pencil className="w-3 h-3 shrink-0" />
                    <span>{isInlineEveningEditOpen ? 'إغلاق' : 'تعديل'}</span>
                  </button>

                  {checkOutRecord && (
                    <button
                      type="button"
                      onClick={handleClearCheckOutRecord}
                      title="مسح بصمة الانصراف المسجّلة"
                      aria-label="مسح بصمة الانصراف المسجّلة"
                      className="min-h-[30px] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                  {checkOutRecord ? checkOutRecord.timeFormatted : departureCalc.departureTime12}
                </div>
                <p
                  className={`text-xs mt-1 font-medium ${
                    checkOutRecord
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : liveShiftState.isDepartureReached
                      ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {checkOutRecord
                    ? 'تم تسجيل الانصراف ✓'
                    : liveShiftState.isDepartureReached
                    ? `حان وقت الانصراف المقرر (${departureCalc.departureTime12}) ✓`
                    : `متبقي ${formatCountdownCompactAr(
                        liveShiftState.minsUntilDeparture
                      )} · السقف الرسمي ${checkOutCutoff.maxTime12Ar}`}
                </p>
              </div>

              {/* Female vs Male Official Departure Comparison */}
              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                <div>
                  <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 block">
                    انصراف الإناث
                  </span>
                  <span
                    className={
                      shiftGender === 'female'
                        ? 'font-bold text-rose-700 dark:text-rose-400'
                        : 'font-semibold text-slate-700 dark:text-slate-300'
                    }
                  >
                    {bothGendersDeparture.female.departureTime12}
                  </span>
                </div>
                <div>
                  <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 block">
                    انصراف الذكور
                  </span>
                  <span
                    className={
                      shiftGender === 'male'
                        ? 'font-bold text-rose-700 dark:text-rose-400'
                        : 'font-semibold text-slate-700 dark:text-slate-300'
                    }
                  >
                    {bothGendersDeparture.male.departureTime12}
                  </span>
                </div>
              </div>

              {/* Inline Quick Check-Out Time Editor */}
              {isInlineEveningEditOpen && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      aria-label="تعديل وقت الانصراف المسائي"
                      value={editEveningTime}
                      max={checkOutCutoff.maxTime24}
                      onChange={(e) => handleEveningInputChange(e.target.value)}
                      className="flex-1 min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleStepEveningMinutes(-5)}
                      className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      -5د
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepEveningMinutes(5)}
                      className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      +5د
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {eveningQuickPresets.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => handleEveningInputChange(preset.value)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                          editEveningTime === preset.value
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {eveningClampNotice && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">
                      {eveningClampNotice}
                    </p>
                  )}

                  <p
                    className={`text-[11px] font-semibold ${
                      editorPreview.isEveningCompliant
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {editorPreview.eveningStatusLabel}
                  </p>

                  <button
                    type="button"
                    onClick={handleSaveEveningOnly}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>حفظ الانصراف ({editorPreview.eveningTime12Ar})</span>
                  </button>
                </div>
              )}
            </div>

            {!isInlineEveningEditOpen && (
              <button
                type="button"
                onClick={handleInstantCheckOut}
                className={`w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  checkOutRecord
                    ? 'border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                    : liveShiftState.isDepartureReached && checkInRecord
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900'
                }`}
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{checkOutRecord ? 'تحديث بصمة الانصراف' : 'تسجيل الانصراف الآن'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Quiet 1-Line Official Circular 55 Reference Footer */}
        <div className="px-4 py-2.5 sm:px-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          <span>حضور 07:00 ص ← التواجد 09:01–10:00 ص · الانصراف 01:15 م إناث / 01:30 م ذكور</span>
          <span>السماح (08:01–08:30 ص) ← التواجد 10:01–11:00 ص · الانصراف 02:45 م / 03:00 م</span>
        </div>
      </section>

      {/* Collapsible Presence Proof Siren Alarm Settings Panel */}
      {isSirenSettingsOpen && (
        <PresenceSirenSettingsPanel
          userId={activeUser.id}
          windowStart24={activePresenceWindow.startTime24}
          windowEnd24={activePresenceWindow.endTime24}
          contextLabel="ديوان عام الوزارة والمناطق التعليمية"
          isExemptToday={isPresenceExemptToday}
          isAlreadyRecordedToday={Boolean(presenceRecord && !isPresenceAutoExemptLogged)}
          onClose={() => setIsSirenSettingsOpen(false)}
          onNotify={(message, tone) =>
            setFeedback({ text: message, tone: tone === 'success' ? 'emerald' : 'amber' })
          }
        />
      )}

      {/* Dedicated Monthly Employee Permissions Counter & Log Section */}
      <MonthlyPermissionsSummaryCard
        monthKey={monthlyPermissionStats.monthKey}
        usedCount={monthlyPermissionStats.usedCount}
        remainingCount={monthlyPermissionStats.remainingCount}
        maxCount={monthlyPermissionStats.maxCount}
        usedHours={monthlyPermissionStats.usedHours}
        remainingHours={monthlyPermissionStats.remainingHours}
        maxHours={monthlyPermissionStats.maxHours}
        subtitle="الحد الشهري المعتمد للعاملين بديوان عام الوزارة والمناطق التعليمية (4 مرات · 12 ساعة)"
        isFormOpen={isPermissionOpen}
        onToggleAddPermission={handleOpenPermissionPanel}
        records={monthlyPermissionStats.records.map((rec) => ({
          id: rec.id,
          dateFormatted: rec.dateFormatted,
          type: rec.type,
          startTime24: rec.startTime24,
          endTime24: rec.endTime24,
          durationHours: rec.durationHours,
          reason: rec.reason,
          isPresenceExempt: rec.isPresenceExempt,
          isToday: todayPermission?.id === rec.id,
        }))}
        onEditRecord={(id) => {
          const found = monthlyPermissionStats.records.find((r) => r.id === id);
          if (found) handleEditPermissionRecord(found);
        }}
        onDeleteRecord={(id) => {
          const found = monthlyPermissionStats.records.find((r) => r.id === id);
          if (found) handleDeletePermission(found);
        }}
      />

      {/* Zone 4: Streamlined Work Permissions Panel (Kuwait CSC: 12h / 4 times monthly) */}
      {isPermissionOpen && (
        <section
          aria-label="إدارة الاستئذان الشهري"
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
        >
          <div className="px-4 py-3.5 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                تسجيل الاستئذان الشهري
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                الرصيد المتبقي: {monthlyPermissionStats.remainingHours} ساعة من{' '}
                {monthlyPermissionStats.maxHours} · {monthlyPermissionStats.remainingCount} مرات من{' '}
                {monthlyPermissionStats.maxCount}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsPermissionOpen(false)}
              aria-label="إغلاق لوحة الاستئذان"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSavePermission} className="p-4 sm:p-6 space-y-5">
            {/* Permission Type + Entry Mode */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="group"
                aria-label="نوع الاستئذان"
                className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 w-fit"
              >
                {(
                  [
                    { id: 'morning', label: 'بداية الدوام' },
                    { id: 'midday', label: 'أثناء الدوام' },
                    { id: 'evening', label: 'نهاية الدوام' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPermType(item.id);
                      setPermError(null);
                    }}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      permType === item.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div
                role="group"
                aria-label="طريقة إدخال الوقت"
                className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 w-fit"
              >
                <button
                  type="button"
                  onClick={() => setPermEntryMode('quick')}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    permEntryMode === 'quick'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  اختيار سريع
                </button>
                <button
                  type="button"
                  onClick={() => setPermEntryMode('manual')}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    permEntryMode === 'manual'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  وقت مخصص
                </button>
              </div>
            </div>

            {/* Time Selection Fields */}
            {permEntryMode === 'quick' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {permType === 'morning' && (
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      بداية الاستئذان الصباحي (شرائح الإعفاء الرسمية)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {MORNING_PERMISSION_STARTS.map((b) => (
                        <button
                          key={b.value}
                          type="button"
                          onClick={() => setPermMorningStart(b.value)}
                          className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer ${
                            permMorningStart === b.value
                              ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="text-xs font-bold font-mono tabular-nums">{b.label}</div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                            {b.windowRange}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {permType === 'midday' && (
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      بداية الاستئذان أثناء الدوام
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {MIDDAY_PERMISSION_PRESETS.map((p) => (
                        <button
                          key={p.value}
                          type="button"
                          onClick={() => setPermMiddayStart(p.value)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                            permMiddayStart === p.value
                              ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    مدة الاستئذان (الحد الأقصى 3 ساعات يومياً)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {([1, 2, 3] as WorkPermissionDurationHours[]).map((hrs) => (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() => setPermDuration(hrs)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          permDuration === hrs
                            ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {formatPermissionDurationAr(hrs)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="perm-manual-start"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                  >
                    من الساعة
                  </label>
                  <input
                    id="perm-manual-start"
                    type="time"
                    value={permManualStart}
                    onChange={(e) => setPermManualStart(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="perm-manual-end"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                  >
                    إلى الساعة
                  </label>
                  <input
                    id="perm-manual-end"
                    type="time"
                    value={permManualEnd}
                    onChange={(e) => setPermManualEnd(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            {/* Reason Selector */}
            <div className="space-y-2">
              <label
                htmlFor="perm-reason-input"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
              >
                سبب الاستئذان
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {PERMISSION_REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPermReason(preset)}
                    className={`min-h-[34px] px-3 py-1 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                      permReason === preset
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
                <input
                  id="perm-reason-input"
                  type="text"
                  value={permReason}
                  onChange={(e) => setPermReason(e.target.value)}
                  placeholder="أو اكتب السبب..."
                  className="flex-1 min-w-[180px] min-h-[34px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Live Impact & Presence Exemption Verification Bar */}
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                !permissionDraftPreview.isValidRange
                  ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 text-rose-800 dark:text-rose-300'
                  : permissionDraftPreview.validation.isExemptFromPresence
                  ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-200'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                <span>
                  {permissionDraftPreview.validation.statusLabelAr} ·{' '}
                  <span className="font-mono tabular-nums">
                    {permissionDraftPreview.start12} – {permissionDraftPreview.end12}
                  </span>
                </span>
                <span className="font-mono tabular-nums text-[11px]">
                  {permissionDraftPreview.impactNote}
                </span>
              </div>
              <p className="text-[11px] opacity-90">{permissionDraftPreview.validation.reasonAr}</p>
            </div>

            {permError && (
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{permError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsPermissionOpen(false)}
                className="min-h-[38px] px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={!permissionDraftPreview.isValidRange}
                className="min-h-[38px] px-5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{todayPermission ? 'تحديث استئذان اليوم' : 'اعتماد وحفظ الاستئذان'}</span>
              </button>
            </div>

            {/* Monthly Permissions Log */}
            {monthlyPermissionStats.records.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  سجل استئذانات الشهر الحالي ({monthlyPermissionStats.usedCount} من{' '}
                  {monthlyPermissionStats.maxCount})
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {monthlyPermissionStats.records.map((rec) => (
                    <div
                      key={rec.id}
                      className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white dark:bg-slate-900"
                    >
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                          {rec.dateFormatted}
                        </span>
                        <span className="text-slate-600 dark:text-slate-400">
                          {getPermissionTypeLabelAr(rec.type)}
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatTimeHHMM12Ar(rec.startTime24)} – {formatTimeHHMM12Ar(rec.endTime24)}
                        </span>
                        {rec.isPresenceExempt && (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            · معفي تواجد ✓
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePermission(rec)}
                        aria-label="حذف الاستئذان"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        </section>
      )}

      {/* Circular 55 Reference Modal: Tab 1 (Interactive Table) + Tab 2 (Original Circular Image) */}
      {isCircularModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="circular-55-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCircularModalOpen(false);
          }}
        >
          <div className="w-full max-w-3xl max-h-[88vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="circular-55-modal-title"
                  className="text-sm sm:text-base font-bold text-slate-900 dark:text-white"
                >
                  النشرة التوضيحية رقم 55 — الدوام المرن
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  التعميم الوزاري رقم (23) لسنة 2024 · ديوان عام الوزارة والمناطق التعليمية · 31 أكتوبر 2024
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div
                  role="tablist"
                  aria-label="طريقة عرض النشرة 55"
                  className="inline-flex items-center p-0.5 rounded-xl bg-slate-200/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={circularModalTab === 'table'}
                    onClick={() => setCircularModalTab('table')}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      circularModalTab === 'table'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Table2 className="w-3.5 h-3.5 shrink-0" />
                    <span>الجدول التفاعلي</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={circularModalTab === 'image'}
                    onClick={() => setCircularModalTab('image')}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      circularModalTab === 'image'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>صورة النشرة</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsCircularModalOpen(false)}
                  aria-label="إغلاق نافذة النشرة 55"
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {circularModalTab === 'table' ? (
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="px-4 py-3 sm:px-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white dark:bg-slate-900">
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 w-fit">
                    {(
                      [
                        { id: 'all', label: 'الكل (07:00 – 08:30)' },
                        { id: 'early', label: '07:00 – 07:30' },
                        { id: 'late', label: '07:31 – 08:30' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setTableFilter(f.id)}
                        aria-pressed={tableFilter === f.id}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                          tableFilter === f.id
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative flex-1 sm:max-w-[230px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={tableQuery}
                      onChange={(e) => setTableQuery(e.target.value)}
                      placeholder="بحث بوقت (مثلاً 07:20)"
                      className="w-full min-h-[34px] pr-8 pl-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono tabular-nums text-slate-900 dark:text-white placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-auto">
                  {filteredCircularRows.length === 0 ? (
                    <div className="py-12 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      لا توجد صفوف مطابقة للبحث. جرّب صيغة مثل <span className="font-mono">07:15</span> أو{' '}
                      <span className="font-mono">08:00</span>.
                    </div>
                  ) : (
                    <table className="w-full text-right border-collapse text-xs">
                      <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                        <tr>
                          <th className="py-2.5 px-3 sm:px-4 font-semibold whitespace-nowrap">
                            وقت الحضور
                          </th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                            انصراف الإناث
                          </th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                            انصراف الذكور
                          </th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                            بصمة التواجد (+2:01)
                          </th>
                          <th className="py-2.5 px-3 sm:px-4 font-semibold text-left whitespace-nowrap">
                            تطبيق
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                        {filteredCircularRows.map((row) => {
                          const isCurrent = isArrivalMatchingCircularRow(
                            effectiveArrivalHHMM,
                            row.arrivalTime,
                            row.isGracePeriodEnd
                          );
                          return (
                            <tr
                              key={row.arrivalTime}
                              onClick={() =>
                                handleSelectCircularRow(row.arrivalTime, row.isGracePeriodEnd)
                              }
                              className={`transition-colors cursor-pointer ${
                                isCurrent
                                  ? 'bg-emerald-50/90 dark:bg-emerald-950/40'
                                  : row.isGracePeriodEnd
                                  ? 'bg-amber-50/60 dark:bg-amber-950/20 hover:bg-amber-100/60 dark:hover:bg-amber-950/40'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                              }`}
                            >
                              <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                {row.arrivalTime} ص
                                {isCurrent && (
                                  <span className="mr-2 font-sans text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                    الحالي
                                  </span>
                                )}
                              </td>
                              <td
                                className={`py-2.5 px-3 whitespace-nowrap ${
                                  shiftGender === 'female'
                                    ? 'font-bold text-rose-700 dark:text-rose-400'
                                    : 'text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {row.femaleDeparture} م
                              </td>
                              <td
                                className={`py-2.5 px-3 whitespace-nowrap ${
                                  shiftGender === 'male'
                                    ? 'font-bold text-rose-700 dark:text-rose-400'
                                    : 'text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {row.maleDeparture} م
                              </td>
                              <td className="py-2.5 px-3 text-amber-700 dark:text-amber-400 font-semibold whitespace-nowrap">
                                {row.presenceWindowText} ص
                              </td>
                              <td className="py-2.5 px-3 sm:px-4 text-left whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectCircularRow(row.arrivalTime, row.isGracePeriodEnd);
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 text-slate-700 dark:text-slate-200 font-sans text-[11px] font-semibold transition-colors cursor-pointer"
                                >
                                  اختيار
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="px-4 py-2.5 sm:px-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>انقر على أي صف لتطبيقه مباشرة في بطاقة الحضور.</span>
                    <span className="font-mono tabular-nums">
                      المعروض: {filteredCircularRows.length} صف
                    </span>
                  </div>
                  <p className="font-mono tabular-nums text-[10px] text-emerald-700 dark:text-emerald-400">
                    إعفاء التواجد بالاستئذان: 07:00 ← (09:01 إلى 10:00) · 07:30 ← (09:31 إلى 10:30) · 08:00 ← (10:01 إلى 11:00)
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-5 bg-slate-100/70 dark:bg-slate-950/60 flex flex-col items-center gap-3">
                {circularImgError ? (
                  <div className="w-full max-w-md py-16 px-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
                    <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      نشرة توضيحية رقم 55 — الدوام المرن
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      تعذر تحميل معاينة الصورة حالياً؛ يمكنك مراجعة كامل الأوقات الدقيقة عبر تبويب الجدول التفاعلي.
                    </p>
                  </div>
                ) : (
                  <div className="w-full max-w-xl space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        الوثيقة الرسمية المعتمدة — إدارة العاصمة
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsFullscreenImageOpen(true)}
                        className="min-h-[34px] px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ZoomIn className="w-3.5 h-3.5 shrink-0" />
                        <span>تكبير بملء الشاشة</span>
                      </button>
                    </div>
                    <img
                      src={OFFICIAL_CIRCULAR_55_IMAGE_URL}
                      alt="نشرة توضيحية رقم 55 — جدول الحضور والانصراف وفق قانون الدوام المرن للعاملين بديوان عام الوزارة والمناطق التعليمية"
                      referrerPolicy="no-referrer"
                      onError={() => setCircularImgError(true)}
                      onClick={() => setIsFullscreenImageOpen(true)}
                      className="w-full h-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white shadow-sm cursor-zoom-in"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Zoomable Lightbox for Official Circular 55 Image */}
      {isFullscreenImageOpen && (
        <ProfessionalImageViewer
          imageUrl={OFFICIAL_CIRCULAR_55_IMAGE_URL}
          title="نشرة توضيحية رقم 55 — الدوام المرن للعاملين بديوان عام الوزارة والمناطق التعليمية"
          decreeNumber="التعميم الوزاري رقم (23) لسنة 2024"
          issuer="العاصمة — إدارة العاصمة"
          issueDate="31 أكتوبر 2024"
          onClose={() => setIsFullscreenImageOpen(false)}
          isStandaloneModal={true}
        />
      )}

      {/* Actual Working Days Attendance Sheet Reader Modal */}
      {isActualDaysReaderOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="حاسبة الأيام الفعلية من كشف الحضور والانصراف"
          onClick={() => setIsActualDaysReaderOpen(false)}
          dir="rtl"
        >
          <div
            className="w-full max-w-5xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  حاسبة الأيام الفعلية بقراءة كشف الحضور والانصراف
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  ديوان عام الوزارة والمناطق التعليمية · رفع صورة / PDF / CSV أو استيراد من سجل التطبيق
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsActualDaysReaderOpen(false)}
                aria-label="إغلاق"
                className="min-h-[38px] w-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto">
              <AttendanceSheetActualDaysReader
                activeUser={activeUser}
                defaultTargetRuleId="admin_csc"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
