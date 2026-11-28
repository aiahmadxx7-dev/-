/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Plus,
  Trash2,
  RotateCcw,
  Layers,
  ShieldCheck,
  Fingerprint,
  Lock,
  Bell,
} from 'lucide-react';
import {
  ReducedHoursAmount,
  ReducedHoursPlacement,
  ReducedHoursReason,
  SchoolStageType,
  StagePartialAbsenceRecord,
  UserProfile,
  WorkPunchType,
} from '../types.ts';
import { STAGE_ORDER } from './AllStagesSchoolTimetable.tsx';
import {
  STAGE_FLEXIBLE_GRACE_CONFIGS,
  calculateStageReducedScheduleAndAbsence,
  formatDurationAr,
  getLocalDateKey,
  isReducedHoursPresenceExempt,
} from '../utils/flexibleWorkHours.ts';
import {
  addStagePartialAbsenceRecord,
  deleteStagePartialAbsenceRecord,
  getStagePartialAbsenceRecords,
  getStageReducedHoursPrefs,
  saveStageReducedHoursPrefs,
  applyPresenceModeAndNotify,
  isEligiblePresenceExemptionReason,
  STAGE_REDUCED_PREFS_EVENT,
} from '../utils/storage.ts';

interface StageReducedHoursSectionProps {
  activeUser?: UserProfile | null;
  selectedStage?: SchoolStageType;
  onStageChange?: (stage: SchoolStageType) => void;
  onRecordsMutated?: () => void;
  onOpenPresenceModal?: (
    punchType?: WorkPunchType,
    initialTab?: 'verify' | 'manual' | 'calculator' | 'settings'
  ) => void;
}

interface QuickScenarioPreset {
  reason: ReducedHoursReason;
  title: string;
  subtitle: string;
  defaultMinutes: ReducedHoursAmount;
  defaultPlacement: ReducedHoursPlacement;
  isExemptionEligible: boolean;
}

const QUICK_SCENARIO_PRESETS: QuickScenarioPreset[] = [
  {
    reason: 'none',
    title: 'دوام اعتيادي',
    subtitle: 'بدون تخفيف · بصمة إلزامية',
    defaultMinutes: 0,
    defaultPlacement: 'start',
    isExemptionEligible: false,
  },
  {
    reason: 'maternity',
    title: 'رضاعة / أمومة',
    subtitle: 'ساعتان · بصمة إلزامية',
    defaultMinutes: 120,
    defaultPlacement: 'start',
    isExemptionEligible: false,
  },
  {
    reason: 'medical',
    title: 'قرار مجلس طبي',
    subtitle: 'ساعة أو ساعتان · بصمة إلزامية',
    defaultMinutes: 120,
    defaultPlacement: 'start',
    isExemptionEligible: false,
  },
  {
    reason: 'disability',
    title: 'المعاق نفسه',
    subtitle: 'معفي من بصمة التواجد ✓',
    defaultMinutes: 120,
    defaultPlacement: 'start',
    isExemptionEligible: true,
  },
  {
    reason: 'caregiver',
    title: 'مكلف برعاية معاق',
    subtitle: 'معفي من بصمة التواجد ✓',
    defaultMinutes: 120,
    defaultPlacement: 'start',
    isExemptionEligible: true,
  },
];

export const StageReducedHoursSection: React.FC<StageReducedHoursSectionProps> = ({
  activeUser,
  selectedStage: externalStage,
  onStageChange,
  onRecordsMutated,
  onOpenPresenceModal,
}) => {
  const savedPrefs = useMemo(() => getStageReducedHoursPrefs(), []);

  const [stage, setStage] = useState<SchoolStageType>(externalStage || savedPrefs.stage || 'متوسط');
  const [reductionMinutes, setReductionMinutes] = useState<ReducedHoursAmount>(
    savedPrefs.reductionMinutes ?? 120
  );
  const [placement, setPlacement] = useState<ReducedHoursPlacement>(
    savedPrefs.placement || 'start'
  );
  const [reason, setReason] = useState<ReducedHoursReason>(
    savedPrefs.reason && savedPrefs.reason !== 'none'
      ? savedPrefs.reason
      : savedPrefs.reductionMinutes === 0
      ? 'none'
      : 'maternity'
  );
  const [presenceExemptionEnabled, setPresenceExemptionEnabled] = useState<boolean>(() =>
    isEligiblePresenceExemptionReason(savedPrefs.reason)
      ? savedPrefs.presenceExemptionEnabled !== false
      : false
  );

  // Morning permission option for presence window calculation (shown only when not exempt)
  const [presenceHasPermission, setPresenceHasPermission] = useState<boolean>(false);
  const [presencePermissionStart, setPresencePermissionStart] = useState<'07:00' | '07:30' | '08:00'>('07:00');
  const [alertSentToast, setAlertSentToast] = useState<boolean>(false);

  const isSyncingFromEventRef = useRef(false);

  useEffect(() => {
    if (externalStage) {
      setStage(externalStage);
    }
  }, [externalStage]);

  // Listen to external changes from HomeView / PresenceBiometricModal / AllStages
  useEffect(() => {
    const handlePrefsUpdate = () => {
      const latest = getStageReducedHoursPrefs();
      isSyncingFromEventRef.current = true;
      setStage(latest.stage || 'متوسط');
      setReductionMinutes(latest.reductionMinutes ?? 0);
      setPlacement(latest.placement || 'start');
      setReason(latest.reason || 'none');
      setPresenceExemptionEnabled(
        isEligiblePresenceExemptionReason(latest.reason)
          ? latest.presenceExemptionEnabled !== false
          : false
      );
      window.setTimeout(() => {
        isSyncingFromEventRef.current = false;
      }, 0);
    };
    window.addEventListener(STAGE_REDUCED_PREFS_EVENT, handlePrefsUpdate);
    return () => window.removeEventListener(STAGE_REDUCED_PREFS_EVENT, handlePrefsUpdate);
  }, []);

  // Persist user's active reduced-hours setting cleanly so HomeView & Presence modal stay synced
  useEffect(() => {
    if (isSyncingFromEventRef.current) return;
    const current = getStageReducedHoursPrefs();
    const eligible = isEligiblePresenceExemptionReason(reason);
    const nextExempt = eligible ? presenceExemptionEnabled : false;
    if (
      current.stage !== stage ||
      current.reductionMinutes !== reductionMinutes ||
      current.placement !== placement ||
      current.reason !== reason ||
      Boolean(current.presenceExemptionEnabled) !== nextExempt
    ) {
      saveStageReducedHoursPrefs({
        stage,
        reductionMinutes,
        placement,
        reason,
        presenceExemptionEnabled: nextExempt,
      });
    }
  }, [stage, reductionMinutes, placement, reason, presenceExemptionEnabled]);

  const baseSchedule = useMemo(
    () =>
      calculateStageReducedScheduleAndAbsence({
        stage,
        reductionMinutes,
        placement,
        reason,
        presenceExemptionEnabled,
        hasMorningPermission: presenceHasPermission,
        permissionStartTime24: presencePermissionStart,
      }),
    [
      stage,
      reductionMinutes,
      placement,
      reason,
      presenceExemptionEnabled,
      presenceHasPermission,
      presencePermissionStart,
    ]
  );

  // Step 3 daily actual punch & mid-day absence inputs
  const [dateKey, setDateKey] = useState<string>(() => getLocalDateKey());
  const [actualArrival24, setActualArrival24] = useState<string>(
    baseSchedule.adjustedOfficialStart24
  );
  const [actualDeparture24, setActualDeparture24] = useState<string>(
    baseSchedule.requiredDeparture24
  );
  const [midDayAbsenceMinutes, setMidDayAbsenceMinutes] = useState<number>(0);
  const [noteInput, setNoteInput] = useState<string>('');

  // Keep default arrival/departure synced cleanly when stage or reduction mode changes
  useEffect(() => {
    setActualArrival24(baseSchedule.adjustedOfficialStart24);
    setActualDeparture24(baseSchedule.requiredDeparture24);
  }, [baseSchedule.adjustedOfficialStart24, baseSchedule.requiredDeparture24]);

  const liveCalc = useMemo(
    () =>
      calculateStageReducedScheduleAndAbsence({
        stage,
        reductionMinutes,
        placement,
        reason,
        presenceExemptionEnabled,
        actualArrival24,
        actualDeparture24,
        midDayAbsenceMinutes,
        hasMorningPermission: presenceHasPermission,
        permissionStartTime24: presencePermissionStart,
      }),
    [
      stage,
      reductionMinutes,
      placement,
      reason,
      presenceExemptionEnabled,
      actualArrival24,
      actualDeparture24,
      midDayAbsenceMinutes,
      presenceHasPermission,
      presencePermissionStart,
    ]
  );

  const isCategoryEligibleForExemption = isEligiblePresenceExemptionReason(reason);
  const effectiveIsPresenceExempt = isReducedHoursPresenceExempt(
    reason,
    reductionMinutes,
    presenceExemptionEnabled
  );

  const stageComparisonRows = useMemo(
    () =>
      STAGE_ORDER.map((stg) =>
        calculateStageReducedScheduleAndAbsence({
          stage: stg,
          reductionMinutes,
          placement,
          reason,
          presenceExemptionEnabled,
          hasMorningPermission: presenceHasPermission,
          permissionStartTime24: presencePermissionStart,
        })
      ),
    [
      reductionMinutes,
      placement,
      reason,
      presenceExemptionEnabled,
      presenceHasPermission,
      presencePermissionStart,
    ]
  );

  // Saved Monthly Cumulative Ledger
  const [records, setRecords] = useState<StagePartialAbsenceRecord[]>(() =>
    getStagePartialAbsenceRecords()
  );
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() =>
    getLocalDateKey().slice(0, 7)
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  const monthlyRecords = useMemo(() => {
    return records.filter((r) => {
      if (activeUser && r.userId && r.userId !== activeUser.id) return false;
      return r.monthKey === selectedMonthKey;
    });
  }, [records, selectedMonthKey, activeUser]);

  const monthlyCumulativeStats = useMemo(() => {
    let totalPartialMinutes = 0;
    let totalLateMinutes = 0;
    let totalEarlyLeaveMinutes = 0;
    let totalMidDayMinutes = 0;
    for (const r of monthlyRecords) {
      totalPartialMinutes += r.totalPartialAbsenceMinutes;
      totalLateMinutes += r.morningLateMinutes;
      totalEarlyLeaveMinutes += r.earlyDepartureMinutes;
      totalMidDayMinutes += r.midDayAbsenceMinutes;
    }
    const dayThresholdMinutes = Math.max(60, liveCalc.requiredNetMinutes);
    const dayFractionPct = Math.min(
      100,
      Math.round((totalPartialMinutes / dayThresholdMinutes) * 100)
    );
    const equivalentDays =
      Math.round((totalPartialMinutes / dayThresholdMinutes) * 100) / 100;

    return {
      count: monthlyRecords.length,
      totalPartialMinutes,
      totalLateMinutes,
      totalEarlyLeaveMinutes,
      totalMidDayMinutes,
      dayThresholdMinutes,
      dayFractionPct,
      equivalentDays,
    };
  }, [monthlyRecords, liveCalc.requiredNetMinutes]);

  const handleSelectStage = (nextStage: SchoolStageType) => {
    setStage(nextStage);
    onStageChange?.(nextStage);
  };

  const handleSelectScenario = (preset: QuickScenarioPreset) => {
    setReason(preset.reason);
    if (preset.reason === 'none') {
      setReductionMinutes(0);
      setPresenceExemptionEnabled(false);
    } else {
      const nextMinutes: ReducedHoursAmount =
        reductionMinutes === 0 ? preset.defaultMinutes : reductionMinutes;
      setReductionMinutes(nextMinutes);
      if (preset.isExemptionEligible) {
        setPresenceExemptionEnabled(true);
      } else {
        setPresenceExemptionEnabled(false);
      }
    }
  };

  const handleSelectReduction = (amount: ReducedHoursAmount) => {
    setReductionMinutes(amount);
    if (amount === 0) {
      setReason('none');
      setPresenceExemptionEnabled(false);
    } else if (reason === 'none') {
      setReason('maternity');
      setPresenceExemptionEnabled(false);
    }
  };

  const handleBroadcastPresenceAlert = () => {
    const permStart12 =
      presencePermissionStart === '07:00'
        ? '07:00 ص'
        : presencePermissionStart === '07:30'
        ? '07:30 ص'
        : '08:00 ص';
    applyPresenceModeAndNotify(
      {
        stage,
        reductionMinutes,
        placement,
        reason,
        presenceExemptionEnabled: isCategoryEligibleForExemption ? presenceExemptionEnabled : false,
      },
      {
        windowRange12Ar: liveCalc.presenceWindowRange12Ar,
        arrival12Ar: liveCalc.actualArrival12Ar,
        hasMorningPermission: presenceHasPermission,
        permissionStart12Ar: permStart12,
      }
    );
    setAlertSentToast(true);
    window.setTimeout(() => setAlertSentToast(false), 3500);
  };

  const handleSaveDayRecord = () => {
    const cleanDate = dateKey || getLocalDateKey();
    const monthKey = cleanDate.slice(0, 7);
    addStagePartialAbsenceRecord({
      userId: activeUser?.id,
      userName: activeUser?.name,
      dateKey: cleanDate,
      monthKey,
      stage,
      reductionMinutes,
      placement,
      reason,
      actualArrival24: liveCalc.actualArrival24,
      actualDeparture24: liveCalc.actualDeparture24,
      midDayAbsenceMinutes: liveCalc.midDayAbsenceMinutes,
      morningLateMinutes: liveCalc.morningLateMinutes,
      earlyDepartureMinutes: liveCalc.earlyDepartureMinutes,
      totalPartialAbsenceMinutes: liveCalc.totalPartialAbsenceMinutes,
      netWorkedMinutes: liveCalc.netWorkedMinutes,
      requiredNetMinutes: liveCalc.requiredNetMinutes,
      presenceWindowRange24: liveCalc.presenceWindowRange24,
      presenceWindowRange12Ar: liveCalc.presenceWindowRange12Ar,
      notes: noteInput.trim() || undefined,
    });
    setRecords(getStagePartialAbsenceRecords());
    setSelectedMonthKey(monthKey);
    setNoteInput('');
    setSavedFeedback(
      liveCalc.totalPartialAbsenceMinutes > 0
        ? `تم حفظ سجل ${cleanDate} بتغيب جزئي (${liveCalc.totalPartialAbsenceMinutes} د) في التراكمي الشهري.`
        : `تم حفظ سجل ${cleanDate} كدوام مطابق مكتمل النصاب.`
    );
    window.setTimeout(() => setSavedFeedback(null), 4000);
    onRecordsMutated?.();
  };

  const handleDeleteRecord = (id: string) => {
    const updated = deleteStagePartialAbsenceRecord(id);
    setRecords(updated);
    setConfirmDeleteId(null);
    onRecordsMutated?.();
  };

  const handleResetToCompliantDay = () => {
    setActualArrival24(baseSchedule.adjustedOfficialStart24);
    setActualDeparture24(baseSchedule.requiredDeparture24);
    setMidDayAbsenceMinutes(0);
    setNoteInput('');
  };

  return (
    <div className="space-y-6">
      {/* Unified 3-Step Calculator Card */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-6">
        {/* Card Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>حاسبة تخفيف ساعات العمل والتغيب الجزئي للمراحل الأربع</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              ثلاث خطوات سريعة لحساب مواعيد الدوام المعدّلة وبصمة التواجد والتغيب الجزئي لجميع المراحل.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {onOpenPresenceModal && (
              <button
                type="button"
                onClick={() => onOpenPresenceModal('presence', 'calculator')}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Fingerprint className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>نافذة البصمة والإعفاء</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleResetToCompliantDay}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>ضبط اليوم المنضبط</span>
            </button>
          </div>
        </div>

        {/* STEP 1: Stage & Quick Scenario Preset Cards */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-mono tabular-nums font-bold flex items-center justify-center shrink-0">
                1
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                اختر المرحلة والحالة الوظيفية بضغطة واحدة
              </h4>
            </div>
            <span className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
              {stage} · بداية {STAGE_FLEXIBLE_GRACE_CONFIGS[stage].graceStartBandAr} · نهاية{' '}
              {STAGE_FLEXIBLE_GRACE_CONFIGS[stage].graceEndBandAr} (
              {STAGE_FLEXIBLE_GRACE_CONFIGS[stage].workDurationLabelAr})
            </span>
          </div>

          {/* 4 Stages Quick Switcher */}
          <div
            role="group"
            aria-label="اختيار المرحلة التعليمية"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800"
          >
            {STAGE_ORDER.map((stg) => {
              const isSelected = stage === stg;
              const stageGrace = STAGE_FLEXIBLE_GRACE_CONFIGS[stg];
              return (
                <button
                  key={stg}
                  type="button"
                  onClick={() => handleSelectStage(stg)}
                  aria-pressed={isSelected}
                  className={`min-h-[44px] py-1.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex flex-col items-center justify-center ${
                    isSelected
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{stg === 'رياض أطفال' ? 'رياض الأطفال' : `المرحلة ${stg}`}</span>
                  <span className="text-[10px] font-mono tabular-nums opacity-85 font-normal">
                    {stageGrace.graceStartBandAr} · {stageGrace.workDurationLabelAr}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 5 Ready Quick Scenario Cards (No dropdowns) */}
          <div
            role="group"
            aria-label="اختيار حالة التخفيف الجاهزة"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2"
          >
            {QUICK_SCENARIO_PRESETS.map((preset) => {
              const isSelected =
                preset.reason === 'none'
                  ? reason === 'none' || reductionMinutes === 0
                  : reason === preset.reason && reductionMinutes > 0;
              return (
                <button
                  key={preset.reason}
                  type="button"
                  onClick={() => handleSelectScenario(preset)}
                  aria-pressed={isSelected}
                  className={`min-h-[56px] p-3 rounded-xl border text-right transition-colors cursor-pointer flex flex-col justify-between gap-1 ${
                    isSelected
                      ? preset.isExemptionEligible
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-slate-900 dark:text-white'
                        : 'bg-sky-50 dark:bg-sky-950/40 border-sky-500 text-slate-900 dark:text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold whitespace-nowrap truncate">
                      {preset.title}
                    </span>
                    {isSelected && (
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          preset.isExemptionEligible
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-sky-600 dark:text-sky-400'
                        }`}
                      />
                    )}
                  </div>
                  <span
                    className={`text-[11px] leading-snug ${
                      preset.isExemptionEligible
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {preset.subtitle}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Compact Duration & Placement Fine-Tuner (Only when reduction is active) */}
          {reason !== 'none' && reductionMinutes > 0 && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  مقدار التخفيف:
                </span>
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  {([
                    { val: 60 as ReducedHoursAmount, label: 'ساعة (60 د)' },
                    { val: 120 as ReducedHoursAmount, label: 'ساعتان (120 د)' },
                  ]).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => handleSelectReduction(opt.val)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        reductionMinutes === opt.val
                          ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  توزيع التخفيف:
                </span>
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  {([
                    { val: 'start' as ReducedHoursPlacement, label: 'أول الدوام' },
                    { val: 'end' as ReducedHoursPlacement, label: 'آخر الدوام' },
                    { val: 'split' as ReducedHoursPlacement, label: 'مقسمة (نصف/نصف)' },
                  ]).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setPlacement(opt.val)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        placement === opt.val
                          ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* STEP 2: Instant Results & Presence Proof / Exemption Status */}
        <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-sky-600 text-white text-xs font-mono tabular-nums font-bold flex items-center justify-center shrink-0">
                2
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                النتائج الفورية وحالة بصمة التواجد
              </h4>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {isCategoryEligibleForExemption ? (
                <button
                  type="button"
                  onClick={() => setPresenceExemptionEnabled((prev) => !prev)}
                  aria-pressed={presenceExemptionEnabled}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    presenceExemptionEnabled
                      ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-white dark:bg-slate-900 border-amber-400 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {presenceExemptionEnabled
                      ? 'إعفاء التواجد مفعّل · تبديل'
                      : 'تفعيل إعفاء التواجد الآن'}
                  </span>
                </button>
              ) : (
                <span className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>الإعفاء مقفل لغير الإعاقة والرعاية</span>
                </span>
              )}

              <button
                type="button"
                onClick={handleBroadcastPresenceAlert}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Bell className="w-3.5 h-3.5 shrink-0" />
                <span>{alertSentToast ? 'تم تحديث التنبيه ✓' : 'مزامنة وتنبيه النظام'}</span>
              </button>
            </div>
          </div>

          {/* Flat Unified KPI Strip (No nested cards) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-slate-800 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
            <div className="p-3.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                فترة الحضور المرنة المعدّلة
              </span>
              <div className="mt-1 text-sm sm:text-base font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {liveCalc.adjustedGraceStartBandAr}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums block mt-0.5">
                البداية المعتمدة: {liveCalc.adjustedOfficialStart12Ar}
              </span>
            </div>

            <div className="p-3.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                موعد الانصراف الإلزامي
              </span>
              <div className="mt-1 text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white">
                {liveCalc.requiredDeparture12Ar}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums block mt-0.5">
                سماح النهاية: {liveCalc.adjustedGraceEndBandAr}
              </span>
            </div>

            <div className="p-3.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                ساعات الدوام المطلوبة
              </span>
              <div className="mt-1 text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white">
                {liveCalc.requiredNetLabelAr}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums block mt-0.5">
                الأصل: {liveCalc.originalWorkLabelAr} · {liveCalc.placementLabelAr}
              </span>
            </div>

            <div
              className={`p-3.5 ${
                effectiveIsPresenceExempt
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                  : 'bg-amber-50/70 dark:bg-amber-950/20'
              }`}
            >
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                {effectiveIsPresenceExempt ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Fingerprint className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
                <span>بصمة التواجد (+2:01)</span>
              </span>
              {effectiveIsPresenceExempt ? (
                <>
                  <div className="mt-1 text-sm font-black text-emerald-700 dark:text-emerald-400">
                    معفي · غير مطالب ✓
                  </div>
                  <span className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 block mt-0.5">
                    مطبق تلقائياً لجميع المراحل الأربع
                  </span>
                </>
              ) : (
                <>
                  <div className="mt-1 text-sm sm:text-base font-black font-mono tabular-nums text-amber-700 dark:text-amber-300">
                    {liveCalc.presenceWindowRange12Ar}
                  </div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-300 block mt-0.5">
                    {liveCalc.presenceWithinShift
                      ? `نافذة 60 د قبل الانصراف (${liveCalc.requiredDeparture12Ar})`
                      : `تتجاوز الانصراف (${liveCalc.requiredDeparture12Ar})`}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Morning Permission Quick Filter (Hidden cleanly when exempt) */}
          {!effectiveIsPresenceExempt && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                هل يوجد استئذان بداية الدوام لحسبة بصمة التواجد؟
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setPresenceHasPermission(false)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    !presenceHasPermission
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  بدون استئذان
                </button>
                {(['07:00', '07:30', '08:00'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setPresenceHasPermission(true);
                      setPresencePermissionStart(p);
                    }}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      presenceHasPermission && presencePermissionStart === p
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* STEP 3: Daily Partial Absence Calculation & Save */}
        <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-amber-600 text-white text-xs font-mono tabular-nums font-bold flex items-center justify-center shrink-0">
                3
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                حساب التغيب الجزئي اليومي والحفظ في السجل الشهري
              </h4>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
              {liveCalc.totalPartialAbsenceMinutes === 0 ? (
                <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>دوام منضبط (0 د تغيب) · صافي {liveCalc.netWorkedLabelAr}</span>
                </span>
              ) : (
                <span className="font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    تغيب {liveCalc.totalPartialAbsenceMinutes} د (تأخير {liveCalc.morningLateMinutes} + مبكر{' '}
                    {liveCalc.earlyDepartureMinutes} + وسطي {liveCalc.midDayAbsenceMinutes})
                  </span>
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="reduced-date-input"
                className="text-xs font-bold text-slate-600 dark:text-slate-300 block"
              >
                التاريخ
              </label>
              <input
                id="reduced-date-input"
                type="date"
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="reduced-arrival-input"
                className="text-xs font-bold text-slate-600 dark:text-slate-300 block"
              >
                بصمة الحضور الفعلية
              </label>
              <input
                id="reduced-arrival-input"
                type="time"
                value={actualArrival24}
                onChange={(e) => setActualArrival24(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="reduced-departure-input"
                className="text-xs font-bold text-slate-600 dark:text-slate-300 block"
              >
                بصمة الانصراف الفعلية
              </label>
              <input
                id="reduced-departure-input"
                type="time"
                value={actualDeparture24}
                onChange={(e) => setActualDeparture24(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="reduced-midday-input"
                className="text-xs font-bold text-slate-600 dark:text-slate-300 block"
              >
                تغيب وسطي (بالدقائق)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="reduced-midday-input"
                  type="number"
                  min={0}
                  max={360}
                  step={5}
                  value={midDayAbsenceMinutes}
                  onChange={(e) =>
                    setMidDayAbsenceMinutes(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-16 min-h-[40px] px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
                <div className="flex items-center gap-1 flex-1">
                  {[0, 15, 30, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMidDayAbsenceMinutes(m)}
                      className={`flex-1 min-h-[40px] px-2 rounded-lg text-[11px] font-mono tabular-nums font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                        midDayAbsenceMinutes === m
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {m}د
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="ملاحظة اختيارية (مثال: استئذان مراجعة / قرار مجلس طبي)..."
              className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={handleSaveDayRecord}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>اعتماد وحفظ في التراكمي الشهري</span>
            </button>
          </div>

          {savedFeedback && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{savedFeedback}</span>
            </div>
          )}
        </div>
      </section>

      {/* Interactive 4-Stage Comparison Table */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>مقارنة المراحل الأربع المباشرة ({baseSchedule.placementLabelAr})</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              اضغط على أي صف لاختيار المرحلة فوراً في الحاسبة أعلاه.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
            التخفيف: {reductionMinutes === 0 ? '0 د (دوام كامل)' : formatDurationAr(reductionMinutes)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-bold whitespace-nowrap">المرحلة التعليمية</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">سماح البداية المعدّل</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">بصمة التواجد (+2:01)</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">سماح النهاية المعدّل</th>
                <th className="py-3 px-4 font-bold whitespace-nowrap">صافي ساعات العمل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {stageComparisonRows.map((row) => {
                const isSelected = row.stage === stage;
                return (
                  <tr
                    key={row.stage}
                    onClick={() => handleSelectStage(row.stage)}
                    className={`transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/40 font-bold'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap text-slate-900 dark:text-white font-bold">
                      {row.stageTitleAr}
                      {isSelected && (
                        <span className="mr-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                          (المختارة)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap text-emerald-700 dark:text-emerald-400">
                      {row.adjustedGraceStartBandAr}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {row.isPresenceExempt ? (
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          معفي · غير مطالب ✓
                        </span>
                      ) : (
                        <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300 font-bold">
                          {row.presenceWindowRange12Ar}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {row.adjustedGraceEndBandAr}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {row.requiredNetLabelAr} (من {row.originalWorkLabelAr})
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Monthly Cumulative Partial Absence Ledger */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>سجل التغيب الجزئي والتراكمي الشهري</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              رصد تراكمي لدقائق التأخير والخروج المبكر والتغيب الوسطي ومقارنتها بمعادل يوم عمل.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="partial-month-filter" className="text-xs font-bold text-slate-600 dark:text-slate-300">
              الشهر:
            </label>
            <input
              id="partial-month-filter"
              type="month"
              value={selectedMonthKey}
              onChange={(e) => setSelectedMonthKey(e.target.value)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Unified 3-Metric Monthly Summary Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-slate-200 dark:divide-slate-800 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
          <div className="p-3.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
              التراكمي الشهري للتغيب الجزئي
            </span>
            <div className="mt-1 text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
              {monthlyCumulativeStats.totalPartialMinutes} دقيقة{' '}
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                ({formatDurationAr(monthlyCumulativeStats.totalPartialMinutes)})
              </span>
            </div>
            <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              تأخير {monthlyCumulativeStats.totalLateMinutes}د · مبكر{' '}
              {monthlyCumulativeStats.totalEarlyLeaveMinutes}د · وسطي{' '}
              {monthlyCumulativeStats.totalMidDayMinutes}د
            </p>
          </div>

          <div className="p-3.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
              المعادل مقارنة بساعات اليوم
            </span>
            <div className="mt-1 text-xl font-black font-mono tabular-nums text-amber-700 dark:text-amber-300">
              {monthlyCumulativeStats.equivalentDays} يوم عمل
            </div>
            <div className="mt-2 w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  monthlyCumulativeStats.dayFractionPct >= 80
                    ? 'bg-rose-600'
                    : monthlyCumulativeStats.dayFractionPct >= 40
                    ? 'bg-amber-500'
                    : 'bg-emerald-600'
                }`}
                style={{ width: `${monthlyCumulativeStats.dayFractionPct}%` }}
              />
            </div>
          </div>

          <div className="p-3.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
              الأيام المحفوظة هذا الشهر
            </span>
            <div className="mt-1 text-xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {monthlyCumulativeStats.count} سجل
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              معيار اليوم: {formatDurationAr(monthlyCumulativeStats.dayThresholdMinutes)} (
              {monthlyCumulativeStats.dayThresholdMinutes} د)
            </p>
          </div>
        </div>

        {/* Saved Entries Table */}
        {monthlyRecords.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
            لا توجد سجلات تغيب جزئي لشهر {selectedMonthKey}. اختر الحالة والمرحلة في الخطوة 1 ثم اضغط «اعتماد وحفظ في التراكمي الشهري».
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-right border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">التاريخ</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">المرحلة والتخفيف</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">الحضور / الانصراف</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">التغيب الجزئي</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">صافي العمل</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap">ملاحظة</th>
                  <th className="py-2.5 px-3 font-bold whitespace-nowrap text-center">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {monthlyRecords.map((rec) => (
                  <tr
                    key={rec.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap text-slate-900 dark:text-white font-bold">
                      {rec.dateKey}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                      <span>{rec.stage}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span className="font-mono tabular-nums">
                        {rec.reductionMinutes === 0
                          ? 'دوام كامل'
                          : `تخفيف ${formatDurationAr(rec.reductionMinutes)}`}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {rec.actualArrival24} — {rec.actualDeparture24}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap font-bold text-amber-700 dark:text-amber-300">
                      {rec.totalPartialAbsenceMinutes} د
                      <span className="text-[10.5px] font-normal text-slate-500 mr-1">
                        ({rec.morningLateMinutes}+{rec.earlyDepartureMinutes}+{rec.midDayAbsenceMinutes})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap text-emerald-700 dark:text-emerald-400 font-bold">
                      {formatDurationAr(rec.netWorkedMinutes)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 max-w-[180px] truncate">
                      {rec.notes || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      {confirmDeleteId === rec.id ? (
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteRecord(rec.id)}
                            className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            تأكيد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rec.id)}
                          aria-label="حذف السجل"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
