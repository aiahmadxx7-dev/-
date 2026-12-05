/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  SchoolStageType,
  WorkPermissionType,
  WorkPermissionDurationHours,
} from '../types.ts';
import {
  STAGE_FLEXIBLE_GRACE_CONFIGS,
  KINDERGARTEN_STAGE_WORK_SYSTEMS,
  PRIMARY_STAGE_WORK_SYSTEMS,
  MIDDLE_STAGE_WORK_SYSTEMS,
  HIGH_STAGE_WORK_SYSTEMS,
  StageWorkMode,
  evaluateTeacherStagePermissionExemption,
  formatTimeHHMM12Ar,
  parseHHMMToMinutes,
} from '../utils/flexibleWorkHours.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';
import {
  Calculator,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  CalendarClock,
  Check,
  Info,
  Table2,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
} from 'lucide-react';

interface TeacherPermissionPresenceCalculatorProps {
  stage: SchoolStageType;
  stageWorkMode: StageWorkMode;
  recordedCheckIn24?: string | null;
  onChangeStage?: (stage: SchoolStageType) => void;
  onChangeStageWorkMode?: (mode: StageWorkMode) => void;
  onApplyAsTodayPermission?: (payload: {
    type: WorkPermissionType;
    startTime24: string;
    endTime24: string;
  }) => void;
}

const ALL_STAGES: SchoolStageType[] = ['رياض أطفال', 'ابتدائي', 'متوسط', 'ثانوي'];

const STAGE_TITLES: Record<SchoolStageType, { ar: string; shortAr: string; en: string }> = {
  'رياض أطفال': { ar: 'رياض الأطفال', shortAr: 'رياض أطفال', en: 'Kindergarten' },
  'ابتدائي': { ar: 'المرحلة الابتدائية', shortAr: 'ابتدائي', en: 'Primary' },
  'متوسط': { ar: 'المرحلة المتوسطة', shortAr: 'متوسط', en: 'Intermediate' },
  'ثانوي': { ar: 'المرحلة الثانوية', shortAr: 'ثانوي', en: 'Secondary' },
};

function minutesToHHMM(totalMinutes: number): string {
  const safe = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function shiftHHMM(
  hhmm: string,
  deltaMinutes: number,
  minBound = 6 * 60,
  maxBound = 18 * 60
): string {
  const base = parseHHMMToMinutes(hhmm, 7 * 60);
  return minutesToHHMM(Math.max(minBound, Math.min(maxBound, base + deltaMinutes)));
}

function formatDurationLabel(totalMinutes: number, isEn: boolean): string {
  if (totalMinutes <= 0) return isEn ? '0m' : '0 د';
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (isEn) {
    if (h === 0) return `${m} min`;
    if (m === 0) return h === 1 ? '1 hr' : `${h} hrs`;
    return `${h}h ${m}m`;
  }
  if (h === 0) return `${m} دقيقة`;
  if (m === 0) return h === 1 ? 'ساعة واحدة' : h === 2 ? 'ساعتان' : `${h} ساعات`;
  return `${h} س و ${m} د`;
}

function formatAxisHour(hour24: number, isEn: boolean): string {
  const suffix = hour24 >= 12 ? (isEn ? 'PM' : 'م') : isEn ? 'AM' : 'ص';
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${h12}:00 ${suffix}`;
}

function getStageStartEndDefaults(stage: SchoolStageType, mode: StageWorkMode) {
  const flexCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stage];
  const regCfg =
    stage === 'رياض أطفال'
      ? KINDERGARTEN_STAGE_WORK_SYSTEMS.regular
      : stage === 'ابتدائي'
      ? PRIMARY_STAGE_WORK_SYSTEMS.regular
      : stage === 'متوسط'
      ? MIDDLE_STAGE_WORK_SYSTEMS.regular
      : HIGH_STAGE_WORK_SYSTEMS.regular;

  const start24 = mode === 'regular' ? regCfg.start24 : flexCfg.graceStartMin24;
  const end24 = mode === 'regular' ? regCfg.end24 : flexCfg.graceEndMin24;
  const presets: string[] =
    mode === 'regular' && 'quickPresets24' in regCfg
      ? regCfg.quickPresets24
      : flexCfg.quickPresets24;
  return {
    start24,
    end24,
    presets,
    graceMax24: mode === 'regular' ? regCfg.arrivalGraceLimit24 : flexCfg.graceStartMax24,
  };
}

export const TeacherPermissionPresenceCalculator: React.FC<
  TeacherPermissionPresenceCalculatorProps
> = ({
  stage: stageProp,
  stageWorkMode: stageWorkModeProp,
  recordedCheckIn24,
  onChangeStage,
  onChangeStageWorkMode,
  onApplyAsTodayPermission,
}) => {
  const { isEn, t } = useLanguage();
  const sectionTopRef = useRef<HTMLElement>(null);

  const [localStage, setLocalStage] = useState<SchoolStageType>(stageProp);
  const [localWorkMode, setLocalWorkMode] = useState<StageWorkMode>(stageWorkModeProp);

  useEffect(() => {
    setLocalStage(stageProp);
  }, [stageProp]);

  useEffect(() => {
    setLocalWorkMode(stageWorkModeProp);
  }, [stageWorkModeProp]);

  const stage = localStage;
  const stageWorkMode = localWorkMode;

  const handleSwitchStage = (nextStage: SchoolStageType) => {
    setLocalStage(nextStage);
    onChangeStage?.(nextStage);
  };

  const handleSwitchWorkMode = (nextMode: StageWorkMode) => {
    setLocalWorkMode(nextMode);
    onChangeStageWorkMode?.(nextMode);
  };

  const stageDefaults = useMemo(
    () => getStageStartEndDefaults(stage, stageWorkMode),
    [stage, stageWorkMode]
  );

  const [permType, setPermType] = useState<WorkPermissionType>('morning');
  const [arrival24, setArrival24] = useState<string>(
    () => recordedCheckIn24 || stageDefaults.start24
  );
  const [includeMorningReturnCheckIn, setIncludeMorningReturnCheckIn] = useState<boolean>(false);
  const [permStart24, setPermStart24] = useState<string>(() => stageDefaults.start24);
  const [permEnd24, setPermEnd24] = useState<string>(() => shiftHHMM(stageDefaults.start24, 180));

  // Progressive disclosure toggles — collapsed by default for a calm, fast workflow
  const [isComparisonOpen, setIsComparisonOpen] = useState<boolean>(false);
  const [isRulesOpen, setIsRulesOpen] = useState<boolean>(false);
  const [comparisonTab, setComparisonTab] = useState<'current_stage' | 'all_stages'>(
    'current_stage'
  );

  // Keep defaults synced when teacher switches school stage or regular/flexible mode
  useEffect(() => {
    const nextStart = recordedCheckIn24 || stageDefaults.start24;
    setArrival24(nextStart);
    if (permType === 'morning') {
      setPermStart24(stageDefaults.start24);
      setPermEnd24(shiftHHMM(stageDefaults.start24, 180));
    } else if (permType === 'midday') {
      const presStart = shiftHHMM(nextStart, 121);
      setPermStart24(presStart);
      setPermEnd24(shiftHHMM(presStart, 120));
    } else {
      setPermEnd24(stageDefaults.end24);
      setPermStart24(shiftHHMM(stageDefaults.end24, -120));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, stageWorkMode]);

  const handleSelectPermType = (nextType: WorkPermissionType) => {
    setPermType(nextType);
    if (nextType === 'morning') {
      setPermStart24(stageDefaults.start24);
      setPermEnd24(shiftHHMM(stageDefaults.start24, 180));
      setIncludeMorningReturnCheckIn(false);
    } else if (nextType === 'midday') {
      const baseArrival = recordedCheckIn24 || stageDefaults.start24;
      setArrival24(baseArrival);
      const winStart = shiftHHMM(baseArrival, 121);
      setPermStart24(winStart);
      setPermEnd24(shiftHHMM(winStart, 120));
    } else {
      const baseArrival = recordedCheckIn24 || stageDefaults.start24;
      setArrival24(baseArrival);
      setPermEnd24(stageDefaults.end24);
      setPermStart24(shiftHHMM(stageDefaults.end24, -120));
    }
  };

  const handleApplyDuration = (hours: WorkPermissionDurationHours) => {
    if (permType === 'evening') {
      setPermStart24(shiftHHMM(permEnd24, -hours * 60, 6 * 60, 17 * 60));
    } else {
      setPermEnd24(shiftHHMM(permStart24, hours * 60, 6 * 60, 18 * 60));
    }
  };

  const scrollToCalculatorTop = () => {
    sectionTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const evaluation = useMemo(() => {
    return evaluateTeacherStagePermissionExemption({
      stage,
      stageWorkMode,
      type: permType,
      startTime24: permStart24,
      endTime24: permEnd24,
      arrivalTime24:
        permType === 'morning'
          ? includeMorningReturnCheckIn
            ? arrival24
            : null
          : arrival24,
    });
  }, [
    stage,
    stageWorkMode,
    permType,
    permStart24,
    permEnd24,
    arrival24,
    includeMorningReturnCheckIn,
  ]);

  const activeDurationHours = useMemo(() => {
    if (!evaluation.isValidRange) return null;
    if (evaluation.durationMinutes === 60) return 1;
    if (evaluation.durationMinutes === 120) return 2;
    if (evaluation.durationMinutes === 180) return 3;
    return null;
  }, [evaluation.isValidRange, evaluation.durationMinutes]);

  const exceedsDailyMax = evaluation.isValidRange && evaluation.durationMinutes > 180;

  // Adjusted departure preview when taking an end-of-day permission
  const adjustedDeparture12 = useMemo(() => {
    if (permType === 'evening' && evaluation.isValidRange && evaluation.durationMinutes > 0) {
      const baseDepMin = parseHHMMToMinutes(evaluation.requiredDepartureTime24, 13 * 60 + 15);
      const earlyMin = Math.max(8 * 60, baseDepMin - evaluation.durationMinutes);
      return {
        display12: formatTimeHHMM12Ar(minutesToHHMM(earlyMin)),
        display24: minutesToHHMM(earlyMin),
        original12: evaluation.requiredDepartureTime12Ar,
      };
    }
    return {
      display12: evaluation.requiredDepartureTime12Ar,
      display24: evaluation.requiredDepartureTime24,
      original12: null as string | null,
    };
  }, [permType, evaluation]);

  // Visual Workday Timeline SVG coordinates (Zero inline CSS)
  const timelineData = useMemo(() => {
    const startRef24 = permType === 'morning' ? permStart24 : arrival24;
    const shiftStartMin = parseHHMMToMinutes(startRef24, 6 * 60 + 45);
    const permStartMin = parseHHMMToMinutes(evaluation.startTime24, 6 * 60 + 45);
    const permEndMin = parseHHMMToMinutes(evaluation.endTime24, 9 * 60 + 45);
    const winStartMin = parseHHMMToMinutes(evaluation.presenceWindowStart24, 8 * 60 + 46);
    const winEndMin = parseHHMMToMinutes(evaluation.presenceWindowEnd24, 9 * 60 + 45);
    const depMin = parseHHMMToMinutes(adjustedDeparture12.display24, 13 * 60 + 15);
    const fullShiftEndMin = parseHHMMToMinutes(evaluation.requiredDepartureTime24, depMin);
    const returnMin =
      permType === 'morning' && includeMorningReturnCheckIn
        ? parseHHMMToMinutes(arrival24, permEndMin)
        : null;

    const axisStartMin = Math.min(
      6 * 60,
      Math.floor(Math.min(shiftStartMin, permStartMin) / 60) * 60
    );
    const maxTimeMin = Math.max(14 * 60 + 30, fullShiftEndMin + 20, permEndMin + 20, winEndMin + 20);
    const axisEndMin = Math.ceil(maxTimeMin / 60) * 60;
    const axisSpan = Math.max(60, axisEndMin - axisStartMin);

    const svgWidth = 1000;
    const padX = 36;
    const trackW = svgWidth - padX * 2;

    const toX = (m: number) => {
      const clamped = Math.max(axisStartMin, Math.min(axisEndMin, m));
      const ratio = (clamped - axisStartMin) / axisSpan;
      return isEn ? padX + ratio * trackW : padX + (1 - ratio) * trackW;
    };

    const segment = (s: number, e: number) => {
      const x1 = toX(s);
      const x2 = toX(e);
      return {
        x: Math.min(x1, x2),
        w: Math.max(6, Math.abs(x2 - x1)),
      };
    };

    const overlapStart = Math.max(permStartMin, winStartMin);
    const overlapEnd = Math.min(permEndMin, winEndMin);
    const hasOverlap = evaluation.isValidRange && overlapEnd >= overlapStart;

    const ticks: Array<{ hour: number; x: number; label: string }> = [];
    for (let h = Math.ceil(axisStartMin / 60); h <= Math.floor(axisEndMin / 60); h++) {
      ticks.push({
        hour: h,
        x: toX(h * 60),
        label: formatAxisHour(h, isEn),
      });
    }

    return {
      svgWidth,
      padX,
      trackW,
      ticks,
      workdayBar: segment(shiftStartMin, fullShiftEndMin),
      presenceBar: segment(winStartMin, winEndMin),
      permBar: evaluation.isValidRange ? segment(permStartMin, permEndMin) : null,
      overlapBar: hasOverlap ? segment(overlapStart, overlapEnd) : null,
      startMarkerX: toX(shiftStartMin),
      departureMarkerX: toX(depMin),
      returnMarkerX: returnMin !== null ? toX(returnMin) : null,
      startLabel12: formatTimeHHMM12Ar(startRef24),
      departureLabel12: adjustedDeparture12.display12,
    };
  }, [
    permType,
    permStart24,
    arrival24,
    includeMorningReturnCheckIn,
    evaluation,
    adjustedDeparture12,
    isEn,
  ]);

  // Current Stage Morning Comparison Matrix (presets × 1h/2h/3h)
  const currentStageMorningRows = useMemo(() => {
    const startPresets = stageDefaults.presets.slice(0, 3);
    const rows: Array<{
      start24: string;
      end24: string;
      durationHours: WorkPermissionDurationHours;
      evalRes: ReturnType<typeof evaluateTeacherStagePermissionExemption>;
    }> = [];

    for (const st of startPresets) {
      for (const hrs of [1, 2, 3] as WorkPermissionDurationHours[]) {
        const end = shiftHHMM(st, hrs * 60);
        rows.push({
          start24: st,
          end24: end,
          durationHours: hrs,
          evalRes: evaluateTeacherStagePermissionExemption({
            stage,
            stageWorkMode,
            type: 'morning',
            startTime24: st,
            endTime24: end,
            arrivalTime24: null,
          }),
        });
      }
    }
    return rows;
  }, [stage, stageWorkMode, stageDefaults.presets]);

  // Midday & Evening Quick Comparison Scenarios for Teachers (highlighting the 60-min full coverage rule)
  const middayEveningTeacherCases = useMemo(() => {
    const baseArrival = arrival24 || stageDefaults.start24;
    const baseEval = evaluateTeacherStagePermissionExemption({
      stage,
      stageWorkMode,
      type: 'midday',
      startTime24: shiftHHMM(baseArrival, 121),
      endTime24: shiftHHMM(baseArrival, 241),
      arrivalTime24: baseArrival,
    });
    const winStartMin = parseHHMMToMinutes(baseEval.presenceWindowStart24, 8 * 60 + 46);
    const depMin = parseHHMMToMinutes(baseEval.requiredDepartureTime24, 13 * 60 + 15);

    // Case 1: Full 60-minute coverage (Exempt!)
    const fullStart24 = minutesToHHMM(Math.max(7 * 60, winStartMin - 5));
    const fullEnd24 = minutesToHHMM(winStartMin + 65);
    const fullEval = evaluateTeacherStagePermissionExemption({
      stage,
      stageWorkMode,
      type: 'midday',
      startTime24: fullStart24,
      endTime24: fullEnd24,
      arrivalTime24: baseArrival,
    });

    // Case 2: Partial overlap (NOT exempt for teachers — must punch in remaining minutes!)
    const partialStart24 = minutesToHHMM(winStartMin + 25);
    const partialEnd24 = minutesToHHMM(winStartMin + 25 + 90);
    const partialEval = evaluateTeacherStagePermissionExemption({
      stage,
      stageWorkMode,
      type: 'midday',
      startTime24: partialStart24,
      endTime24: partialEnd24,
      arrivalTime24: baseArrival,
    });

    // Case 3: End of Day (last 2 hours)
    const eveningStart24 = minutesToHHMM(Math.max(8 * 60, depMin - 120));
    const eveningEnd24 = minutesToHHMM(depMin);
    const eveningEval = evaluateTeacherStagePermissionExemption({
      stage,
      stageWorkMode,
      type: 'evening',
      startTime24: eveningStart24,
      endTime24: eveningEnd24,
      arrivalTime24: baseArrival,
    });

    return [
      {
        id: 'teacher-midday-full',
        title: t('أثناء الدوام (تغطية كاملة للنافذة)', 'Midday (Full 60m Coverage)'),
        type: 'midday' as WorkPermissionType,
        start24: fullStart24,
        end24: fullEnd24,
        evalRes: fullEval,
        departure12: fullEval.requiredDepartureTime12Ar,
      },
      {
        id: 'teacher-midday-partial',
        title: t('أثناء الدوام (تداخل جزئي فقط)', 'Midday (Partial Overlap)'),
        type: 'midday' as WorkPermissionType,
        start24: partialStart24,
        end24: partialEnd24,
        evalRes: partialEval,
        departure12: partialEval.requiredDepartureTime12Ar,
      },
      {
        id: 'teacher-evening-2h',
        title: t('نهاية الدوام (آخر ساعتين)', 'End of Day (Last 2 hrs)'),
        type: 'evening' as WorkPermissionType,
        start24: eveningStart24,
        end24: eveningEnd24,
        evalRes: eveningEval,
        departure12: formatTimeHHMM12Ar(eveningStart24),
      },
    ];
  }, [stage, stageWorkMode, arrival24, stageDefaults.start24, t]);

  // Cross-Stage Comparison Table (All 4 School Stages for Regular vs Flexible morning 3h & 2h)
  const allStagesComparisonRows = useMemo(() => {
    return ALL_STAGES.map((st) => {
      const defaults = getStageStartEndDefaults(st, stageWorkMode);
      const twoHourEval = evaluateTeacherStagePermissionExemption({
        stage: st,
        stageWorkMode,
        type: 'morning',
        startTime24: defaults.start24,
        endTime24: shiftHHMM(defaults.start24, 120),
      });
      const threeHourEval = evaluateTeacherStagePermissionExemption({
        stage: st,
        stageWorkMode,
        type: 'morning',
        startTime24: defaults.start24,
        endTime24: shiftHHMM(defaults.start24, 180),
      });
      return {
        stage: st,
        startLabel: formatTimeHHMM12Ar(defaults.start24),
        graceMaxLabel: formatTimeHHMM12Ar(defaults.graceMax24),
        presenceWindow: twoHourEval.presenceWindowRange12Ar,
        twoHourExempt: twoHourEval.isExemptFromPresence,
        threeHourExempt: threeHourEval.isExemptFromPresence,
        departureLabel: threeHourEval.requiredDepartureTime12Ar,
      };
    });
  }, [stageWorkMode]);

  const verdictTitle = !evaluation.isValidRange
    ? t('الوقت غير صالح', 'Invalid Time Range')
    : evaluation.isExemptFromPresence
    ? t('معفي من بصمة التواجد', 'Exempt from Presence Punch')
    : t('يحتاج بصمة تواجد', 'Presence Punch Required');

  const stageTitle = isEn ? STAGE_TITLES[stage].en : STAGE_TITLES[stage].ar;
  const workModeLabel =
    stageWorkMode === 'regular'
      ? t('الدوام العادي', 'Regular Hours')
      : t('الدوام المرن', 'Flexible Hours');

  return (
    <section
      ref={sectionTopRef}
      id="teacher-permission-presence-calculator"
      aria-label={t(
        'حاسبة ومقارنة الاستئذان مع الدوام المرن وبصمة التواجد للمعلمين',
        'Teachers Permission & Flexible Presence Calculator'
      )}
      className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
    >
      {/* Clean Single-Row Header */}
      <div className="px-4 py-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Calculator className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
              {t('حاسبة ومقارنة الاستئذان لبصمة المعلمين', 'Teachers Permission & Presence Calculator')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-700 dark:text-slate-300">{stageTitle}</span>
              <span aria-hidden="true">·</span>
              <span>{workModeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{t('خطوتان سريعتان', '2 quick steps')}</span>
            </p>
          </div>
        </div>

        {recordedCheckIn24 && (
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{t('حضورك المسجل:', 'Recorded arrival:')}</span>
            <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
              {formatTimeHHMM12Ar(recordedCheckIn24)}
            </strong>
          </div>
        )}
      </div>

      {/* Direct In-Calculator Stage & Work Mode Switcher Bar */}
      <div className="px-4 py-3 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div
          role="group"
          aria-label={t('اختيار المرحلة التعليمية', 'Select school stage')}
          className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/90"
        >
          {ALL_STAGES.map((st) => {
            const active = stage === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => handleSwitchStage(st)}
                className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isEn ? STAGE_TITLES[st].en : STAGE_TITLES[st].shortAr}
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label={t('اختيار نظام الدوام (مرن أو عادي)', 'Select work schedule mode')}
          className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/90 shrink-0"
        >
          {(
            [
              { id: 'flexible' as const, ar: 'الدوام المرن', en: 'Flexible' },
              { id: 'regular' as const, ar: 'الدوام العادي', en: 'Regular' },
            ] as const
          ).map((m) => {
            const active = stageWorkMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSwitchWorkMode(m.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isEn ? m.en : m.ar}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <div className="p-4 sm:p-6 space-y-6">
        {/* TWO-STEP INPUT FLOW */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          {/* STEP 1: Permission Type & Stage Morning Start / Arrival */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-extrabold font-mono flex items-center justify-center shrink-0">
                1
              </span>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                {t('نوع الاستئذان وبداية دوام المرحلة', 'Permission Type & Stage Shift Start')}
              </h3>
            </div>

            {/* Segmented Permission Type Control */}
            <div
              role="tablist"
              aria-label={t('نوع الاستئذان للمعلمين', 'Teacher permission type')}
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80"
            >
              {(
                [
                  { id: 'morning', ar: 'بداية الدوام', en: 'Morning' },
                  { id: 'midday', ar: 'أثناء الدوام', en: 'Midday' },
                  { id: 'evening', ar: 'نهاية الدوام', en: 'End of Day' },
                ] as const
              ).map((item) => {
                const active = permType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectPermType(item.id)}
                    className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {isEn ? item.en : item.ar}
                  </button>
                );
              })}
            </div>

            {/* Stage Quick Start Presets (Morning) OR Manual Arrival Time (Midday/Evening) */}
            {permType === 'morning' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {t(`أوقات بداية الدوام المقررة (${stageTitle})`, `Official Start Times (${stageTitle})`)}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {formatTimeHHMM12Ar(stageDefaults.start24)} – {formatTimeHHMM12Ar(stageDefaults.graceMax24)}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {stageDefaults.presets.slice(0, 4).map((preset) => {
                    const isSelected = permStart24 === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          const currentDur = evaluation.isValidRange
                            ? Math.min(180, Math.max(60, evaluation.durationMinutes))
                            : 180;
                          setPermStart24(preset);
                          setPermEnd24(shiftHHMM(preset, currentDur));
                        }}
                        className={`min-h-[46px] px-2 py-2 rounded-xl border text-center transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                        }`}
                      >
                        <div className="text-xs font-mono tabular-nums font-extrabold">
                          {formatTimeHHMM12Ar(preset)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="calc-teacher-arrival-input"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t('وقت بصمة الحضور الصباحي', 'Morning Check-In Time')}
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    {stageDefaults.presets.slice(0, 4).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setArrival24(preset)}
                        className={`px-2 py-1 rounded-md text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                          arrival24 === preset
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  id="calc-teacher-arrival-input"
                  type="time"
                  value={arrival24}
                  onChange={(e) => setArrival24(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            )}
          </div>

          {/* STEP 2: Direct Manual Permission Hours */}
          <div className="space-y-4 lg:border-s lg:border-slate-200 dark:lg:border-slate-800 lg:ps-8">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-extrabold font-mono flex items-center justify-center shrink-0">
                  2
                </span>
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                  {t('وقت الاستئذان (إدخال مباشر)', 'Permission Hours (Direct Input)')}
                </h3>
              </div>
              <span
                className={`text-xs font-mono tabular-nums font-bold ${
                  exceedsDailyMax
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {formatDurationLabel(evaluation.durationMinutes, isEn)}
                {exceedsDailyMax && ` (${t('تجاوز 3 س', 'Max 3h')})`}
              </span>
            </div>

            {/* Direct From -> To Time Inputs */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="calc-teacher-perm-start"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{t('من الساعة', 'From')}</span>
                </label>
                <input
                  id="calc-teacher-perm-start"
                  type="time"
                  value={permStart24}
                  onChange={(e) => setPermStart24(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="calc-teacher-perm-end"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>{t('إلى الساعة', 'To')}</span>
                </label>
                <input
                  id="calc-teacher-perm-end"
                  type="time"
                  value={permEnd24}
                  onChange={(e) => setPermEnd24(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Quick Duration Helpers + Optional Actual Return Check-In Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {t('ضبط سريع:', 'Quick span:')}
                </span>
                {([1, 2, 3] as WorkPermissionDurationHours[]).map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => handleApplyDuration(hrs)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      activeDurationHours === hrs
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                    }`}
                  >
                    {isEn
                      ? `${hrs}h`
                      : hrs === 1
                      ? 'ساعة'
                      : hrs === 2
                      ? 'ساعتان'
                      : '3 ساعات'}
                  </button>
                ))}
              </div>

              {permType === 'morning' && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !includeMorningReturnCheckIn;
                    setIncludeMorningReturnCheckIn(next);
                    if (next) setArrival24(permEnd24);
                  }}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                    includeMorningReturnCheckIn
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {includeMorningReturnCheckIn
                    ? t('✓ اختبار بصمة العودة مفعّل', '✓ Return punch test on')
                    : t('+ اختبار بصمة العودة الفعلية', '+ Test actual return punch')}
                </button>
              )}
            </div>

            {permType === 'morning' && includeMorningReturnCheckIn && (
              <div className="flex items-center gap-3 pt-1">
                <label
                  htmlFor="calc-teacher-return-arrival"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  {t('وقت بصمة الدخول الفعلية:', 'Actual check-in time:')}
                </label>
                <input
                  id="calc-teacher-return-arrival"
                  type="time"
                  value={arrival24}
                  onChange={(e) => setArrival24(e.target.value)}
                  className="flex-1 min-h-[40px] px-3 rounded-xl border border-emerald-400/70 dark:border-emerald-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>
            )}
          </div>
        </div>

        {/* FOCAL ANCHOR: INSTANT VERDICT + VISUAL WORKDAY TIMELINE + KEY METRICS */}
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 overflow-hidden"
        >
          {/* Verdict Banner */}
          <div
            className={`p-4 sm:p-5 border-b transition-colors ${
              !evaluation.isValidRange
                ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/30'
                : evaluation.isExemptFromPresence
                ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30'
                : 'border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    !evaluation.isValidRange
                      ? 'bg-rose-600 text-white'
                      : evaluation.isExemptFromPresence
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-600 text-white'
                  }`}
                >
                  {evaluation.isExemptFromPresence ? (
                    <ShieldCheck className="w-5 h-5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5" />
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span
                      className={`text-base sm:text-lg font-extrabold tracking-tight ${
                        !evaluation.isValidRange
                          ? 'text-rose-900 dark:text-rose-200'
                          : evaluation.isExemptFromPresence
                          ? 'text-emerald-900 dark:text-emerald-200'
                          : 'text-amber-950 dark:text-amber-200'
                      }`}
                    >
                      {verdictTitle}
                    </span>
                    {evaluation.isValidRange && (
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        · {formatTimeHHMM12Ar(evaluation.startTime24)} –{' '}
                        {formatTimeHHMM12Ar(evaluation.endTime24)}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      !evaluation.isValidRange
                        ? 'text-rose-800 dark:text-rose-300'
                        : evaluation.isExemptFromPresence
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : 'text-amber-900 dark:text-amber-300'
                    }`}
                  >
                    {evaluation.reasonAr}
                  </p>

                  {/* Remaining Open Punch Slots for Teachers when Partially Overlapped */}
                  {!evaluation.isExemptFromPresence &&
                    evaluation.isValidRange &&
                    evaluation.availablePresenceSlotsAr.length > 0 && (
                      <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="font-bold text-amber-950 dark:text-amber-200">
                          {t('الوقت المتاح للتبصيم:', 'Remaining window to punch:')}
                        </span>
                        <span className="font-mono tabular-nums font-extrabold text-amber-900 dark:text-amber-100">
                          {evaluation.availablePresenceSlotsAr.join('  ·  ')}
                        </span>
                      </div>
                    )}
                </div>
              </div>

              {onApplyAsTodayPermission && evaluation.isValidRange && (
                <button
                  type="button"
                  onClick={() =>
                    onApplyAsTodayPermission({
                      type: permType,
                      startTime24: evaluation.startTime24,
                      endTime24: evaluation.endTime24,
                    })
                  }
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{t('اعتماد كاستئذان اليوم', 'Apply as Today’s Permission')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Visual Workday Timeline Bar (Pure Proportional SVG — Zero Inline CSS) */}
          <div className="px-4 py-4 sm:px-5 space-y-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {t(`الشريط الزمني ليوم المعلم (${stageTitle})`, `Teacher Workday Timeline (${stageTitle})`)}
              </span>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 inline-block" />
                  <span>{t('فترة الاستئذان', 'Permission')}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                  <span>{t('نافذة التواجد (60 د)', 'Presence Window')}</span>
                </span>
                {timelineData.overlapBar && (
                  <span
                    className={`inline-flex items-center gap-1.5 font-bold ${
                      evaluation.isExemptFromPresence
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-xs inline-block ${
                        evaluation.isExemptFromPresence ? 'bg-emerald-600' : 'bg-amber-600'
                      }`}
                    />
                    <span>
                      {evaluation.isExemptFromPresence
                        ? t('تغطية مُعفية', 'Exempt Coverage')
                        : t('تداخل جزئي (يلزم التبصيم بالمتبقي)', 'Partial Overlap (Punch Remaining)')}
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${timelineData.svgWidth} 106`}
                className="w-full min-w-[540px] h-auto block select-none"
                role="img"
                aria-label={t(
                  'مخطط زمني ليوم المعلم يوضح الاستئذان ونافذة التواجد وموعد الانصراف',
                  'Teacher workday timeline showing permission span, presence window, overlap, and departure'
                )}
              >
                {/* Base Full-Day Track */}
                <rect
                  x={timelineData.padX}
                  y={42}
                  width={timelineData.trackW}
                  height={22}
                  rx={11}
                  className="fill-slate-100 dark:fill-slate-800"
                />

                {/* Active Workday Span */}
                <rect
                  x={timelineData.workdayBar.x}
                  y={42}
                  width={timelineData.workdayBar.w}
                  height={22}
                  rx={11}
                  className="fill-slate-200/90 dark:fill-slate-700/80"
                />

                {/* Presence Proof 60-min Window */}
                <rect
                  x={timelineData.presenceBar.x}
                  y={36}
                  width={timelineData.presenceBar.w}
                  height={34}
                  rx={8}
                  className="fill-amber-400/35 dark:fill-amber-500/30 stroke-amber-500 dark:stroke-amber-400"
                  strokeWidth={2}
                />

                {/* Permission Duration Bar */}
                {timelineData.permBar && (
                  <rect
                    x={timelineData.permBar.x}
                    y={43}
                    width={timelineData.permBar.w}
                    height={20}
                    rx={7}
                    className="fill-sky-500/85 dark:fill-sky-400/85"
                  />
                )}

                {/* Overlap Segment (Emerald if exempt, Amber if partial overlap still requiring punch) */}
                {timelineData.overlapBar && (
                  <rect
                    x={timelineData.overlapBar.x}
                    y={39}
                    width={timelineData.overlapBar.w}
                    height={28}
                    rx={7}
                    className={
                      evaluation.isExemptFromPresence
                        ? 'fill-emerald-600 dark:fill-emerald-500'
                        : 'fill-amber-600/85 dark:fill-amber-500/85'
                    }
                  />
                )}

                {/* Shift Start Marker */}
                <line
                  x1={timelineData.startMarkerX}
                  y1={24}
                  x2={timelineData.startMarkerX}
                  y2={72}
                  className="stroke-slate-700 dark:stroke-slate-300"
                  strokeWidth={2}
                  strokeDasharray="3 3"
                />
                <circle
                  cx={timelineData.startMarkerX}
                  cy={53}
                  r={5}
                  className="fill-slate-900 dark:fill-white"
                />
                <text
                  x={timelineData.startMarkerX}
                  y={16}
                  textAnchor="middle"
                  className="fill-slate-700 dark:fill-slate-200 text-[12px] font-bold font-mono"
                >
                  {t('البداية', 'Start')} {timelineData.startLabel12}
                </text>

                {/* Optional Actual Morning Return Check-in Marker */}
                {timelineData.returnMarkerX !== null && (
                  <>
                    <line
                      x1={timelineData.returnMarkerX}
                      y1={28}
                      x2={timelineData.returnMarkerX}
                      y2={74}
                      className="stroke-emerald-600 dark:stroke-emerald-400"
                      strokeWidth={2}
                    />
                    <circle
                      cx={timelineData.returnMarkerX}
                      cy={53}
                      r={5}
                      className="fill-emerald-600 dark:fill-emerald-400"
                    />
                  </>
                )}

                {/* Departure Marker */}
                <line
                  x1={timelineData.departureMarkerX}
                  y1={24}
                  x2={timelineData.departureMarkerX}
                  y2={72}
                  className="stroke-rose-600 dark:stroke-rose-400"
                  strokeWidth={2}
                  strokeDasharray="3 3"
                />
                <circle
                  cx={timelineData.departureMarkerX}
                  cy={53}
                  r={5}
                  className="fill-rose-600 dark:fill-rose-400"
                />
                <text
                  x={timelineData.departureMarkerX}
                  y={16}
                  textAnchor="middle"
                  className="fill-rose-700 dark:fill-rose-300 text-[12px] font-bold font-mono"
                >
                  {t('الانصراف', 'Out')} {timelineData.departureLabel12}
                </text>

                {/* Hourly Axis Ticks */}
                {timelineData.ticks.map((tick) => (
                  <g key={tick.hour}>
                    <line
                      x1={tick.x}
                      y1={72}
                      x2={tick.x}
                      y2={79}
                      className="stroke-slate-300 dark:stroke-slate-700"
                      strokeWidth={1.5}
                    />
                    <text
                      x={tick.x}
                      y={96}
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
                    >
                      {tick.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* 3 Clean Key Metrics Separated by Hairline Dividers */}
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 dark:divide-slate-800">
            <div className="px-4 py-3">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                {t('حالة بصمة التواجد', 'Presence Status')}
              </span>
              <span
                className={`text-sm font-extrabold mt-0.5 flex items-center gap-1.5 ${
                  evaluation.isExemptFromPresence
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {evaluation.isExemptFromPresence ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{verdictTitle}</span>
              </span>
            </div>

            <div className="px-4 py-3">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                {t('نافذة التواجد المرجعية (+2:01 · 60 د)', 'Presence Window (+2:01 · 60m)')}
              </span>
              <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5 block">
                {evaluation.presenceWindowRange12Ar}
              </span>
            </div>

            <div className="px-4 py-3">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                {adjustedDeparture12.original12
                  ? t(
                      `موعد الانصراف المعدّل (بدلاً من ${adjustedDeparture12.original12})`,
                      `Adjusted Departure (was ${adjustedDeparture12.original12})`
                    )
                  : t(`موعد الانصراف المقرر (${stageTitle})`, `Scheduled Departure (${stageTitle})`)}
              </span>
              <span className="text-sm font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 mt-0.5 block">
                {adjustedDeparture12.display12}
              </span>
            </div>
          </div>
        </div>

        {/* PROGRESSIVE DISCLOSURE CONTROLS (Collapsed by Default) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setIsComparisonOpen((prev) => !prev)}
            aria-expanded={isComparisonOpen}
            className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              isComparisonOpen
                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 hover:border-emerald-400 text-slate-800 dark:text-slate-200'
            }`}
          >
            <Table2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {isComparisonOpen
                ? t('إخفاء جدول مقارنة المعلمين', 'Hide Teacher Comparison Table')
                : t(`عرض جدول المقارنة (${stageTitle} والمراحل الأربع)`, `Show Comparison (${stageTitle} & All Stages)`)}
            </span>
            {isComparisonOpen ? (
              <ChevronUp className="w-4 h-4 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsRulesOpen((prev) => !prev)}
            aria-expanded={isRulesOpen}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Info className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{t('ضوابط الإعفاء للمعلمين', 'Teacher Exemption Rules')}</span>
            {isRulesOpen ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>
        </div>

        {/* COLLAPSIBLE COMPARISON DRAWER */}
        {isComparisonOpen && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-5 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {comparisonTab === 'current_stage'
                    ? t(`مقارنة حالات استئذان ${stageTitle} (${workModeLabel})`, `${stageTitle} Permission Comparison (${workModeLabel})`)
                    : t(`مقارنة المراحل التعليمية الأربع (${workModeLabel})`, `All 4 School Stages Comparison (${workModeLabel})`)}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {comparisonTab === 'current_stage'
                    ? t(
                        'اضغط على أي صف لمعاينته فوراً على الشريط الزمني أو اعتماده كاستئذان اليوم',
                        'Click any row to load it onto the timeline or apply it as today’s permission'
                      )
                    : t(
                        'نظرة شاملة على أوقات البداية ونوافذ التواجد والإعفاء لجميع المراحل',
                        'Overview of start times, presence windows, and exemptions across all 4 stages'
                      )}
                </p>
              </div>

              {/* Drawer Mode Switcher */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setComparisonTab('current_stage')}
                  className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    comparisonTab === 'current_stage'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {stageTitle}
                </button>
                <button
                  type="button"
                  onClick={() => setComparisonTab('all_stages')}
                  className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    comparisonTab === 'all_stages'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t('المراحل الأربع', 'All 4 Stages')}
                </button>
              </div>
            </div>

            {comparisonTab === 'current_stage' ? (
              <>
                {/* Streamlined 5-Column Morning Comparison Table for Current Stage */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-start border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                          {t('البداية والمدة', 'Start & Span')}
                        </th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                          {t('وقت الاستئذان', 'Permission Time')}
                        </th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                          {t('نافذة التواجد', 'Presence Window')}
                        </th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                          {t('الحالة', 'Verdict')}
                        </th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap text-end">
                          {t('الانصراف / إجراء', 'Departure / Action')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                      {currentStageMorningRows.map((row) => {
                        const isActive =
                          permType === 'morning' &&
                          permStart24 === row.start24 &&
                          permEnd24 === row.end24;
                        return (
                          <tr
                            key={`${row.start24}-${row.durationHours}`}
                            onClick={() => {
                              setPermType('morning');
                              setPermStart24(row.start24);
                              setPermEnd24(row.end24);
                              setIncludeMorningReturnCheckIn(false);
                              scrollToCalculatorTop();
                            }}
                            className={`transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                                {formatTimeHHMM12Ar(row.start24)}
                              </span>
                              <span className="mx-1.5 text-slate-400">·</span>
                              <span className="font-semibold text-slate-600 dark:text-slate-300">
                                {formatDurationLabel(row.durationHours * 60, isEn)}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {formatTimeHHMM12Ar(row.start24)} – {formatTimeHHMM12Ar(row.end24)}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {row.evalRes.presenceWindowRange12Ar}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`font-extrabold ${
                                  row.evalRes.isExemptFromPresence
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {row.evalRes.verdictShortAr}
                              </span>
                            </td>
                            <td
                              className="py-2.5 px-3 whitespace-nowrap text-end"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-2.5">
                                <span className="font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400">
                                  {row.evalRes.requiredDepartureTime12Ar}
                                </span>
                                {onApplyAsTodayPermission ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onApplyAsTodayPermission({
                                        type: 'morning',
                                        startTime24: row.start24,
                                        endTime24: row.end24,
                                      })
                                    }
                                    className="min-h-[30px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-300 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors cursor-pointer"
                                  >
                                    {t('اعتماد', 'Apply')}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPermType('morning');
                                      setPermStart24(row.start24);
                                      setPermEnd24(row.end24);
                                      setIncludeMorningReturnCheckIn(false);
                                      scrollToCalculatorTop();
                                    }}
                                    className="min-h-[30px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                                  >
                                    {t('معاينة', 'Preview')}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Midday & Evening 3-Card Comparison Strip for Current Teacher Stage */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {t('مقارنة سريعة لاستئذان أثناء ونهاية الدوام لحضور', 'Quick Midday & Evening comparison for arrival')}{' '}
                      <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatTimeHHMM12Ar(arrival24 || stageDefaults.start24)}
                      </span>
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t('للمعلمين: التغطية الكاملة للـ 60 دقيقة تعفي فقط', 'Teachers: Full 60-min coverage required to exempt')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30">
                    {middayEveningTeacherCases.map((item) => (
                      <div key={item.id} className="p-3.5 flex flex-col justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {item.title}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setPermType(item.type);
                                setPermStart24(item.start24);
                                setPermEnd24(item.end24);
                                scrollToCalculatorTop();
                              }}
                              className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <span>{t('تجربة', 'Try')}</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {formatTimeHHMM12Ar(item.start24)} – {formatTimeHHMM12Ar(item.end24)} ·{' '}
                            {t('الانصراف:', 'Out:')}{' '}
                            <strong className="text-rose-700 dark:text-rose-400">
                              {item.departure12}
                            </strong>
                          </div>
                        </div>
                        <div
                          className={`text-xs font-extrabold ${
                            item.evalRes.isExemptFromPresence
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {item.evalRes.verdictShortAr}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              /* Cross-Stage Comparison Table (All 4 School Stages) */
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-start border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                      <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                        {t('المرحلة', 'Stage')}
                      </th>
                      <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                        {t('بداية الدوام والسماح', 'Start & Grace')}
                      </th>
                      <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                        {t('نافذة التواجد المرجعية', 'Presence Window')}
                      </th>
                      <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                        {t('استئذان صباحي (ساعتين / 3 س)', 'Morning (2h / 3h)')}
                      </th>
                      <th className="py-2.5 px-3 font-bold whitespace-nowrap text-end">
                        {t('الانصراف', 'Departure')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                    {allStagesComparisonRows.map((r) => {
                      const isCurrent = r.stage === stage;
                      return (
                        <tr
                          key={r.stage}
                          onClick={() => {
                            handleSwitchStage(r.stage);
                            scrollToCalculatorTop();
                          }}
                          className={`transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-emerald-50/60 dark:bg-emerald-950/25'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                            {isEn ? STAGE_TITLES[r.stage].en : STAGE_TITLES[r.stage].ar}
                            {isCurrent && (
                              <span className="ms-1.5 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-400">
                                ({t('الحالية', 'Active')})
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {r.startLabel} – {r.graceMaxLabel}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {r.presenceWindow}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={
                                r.twoHourExempt
                                  ? 'font-bold text-emerald-700 dark:text-emerald-400'
                                  : 'font-semibold text-amber-700 dark:text-amber-400'
                              }
                            >
                              {r.twoHourExempt ? t('معفي', 'Exempt') : t('يلزم بصمة', 'Required')}
                            </span>
                            <span className="mx-1.5 text-slate-400">/</span>
                            <span
                              className={
                                r.threeHourExempt
                                  ? 'font-bold text-emerald-700 dark:text-emerald-400'
                                  : 'font-semibold text-amber-700 dark:text-amber-400'
                              }
                            >
                              {r.threeHourExempt ? t('معفي', 'Exempt') : t('يلزم بصمة', 'Required')}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 text-end whitespace-nowrap">
                            {r.departureLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* COLLAPSIBLE TEACHER EXEMPTION RULES DRAWER */}
        {isRulesOpen && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-4 text-[11.5px] text-slate-600 dark:text-slate-400 leading-relaxed animate-fade-in">
            <div>
              <strong className="text-slate-900 dark:text-white block mb-0.5">
                {t('01. استئذان بداية الدوام', '01. Morning Permission')}
              </strong>
              <span>
                {t(
                  'معفي إذا امتد الاستئذان أو وقعت بصمة العودة داخل نافذة التواجد (+2:01) أو بعدها (مثل استئذان 3 ساعات). أما استئذان ساعة أو ساعتين قبل فتح النافذة فيتطلب التبصيم.',
                  'Exempt if permission end or return check-in reaches the presence window (+2:01); 1h/2h ending earlier still requires punching.'
                )}
              </span>
            </div>
            <div>
              <strong className="text-slate-900 dark:text-white block mb-0.5">
                {t('02. استئذان أثناء الدوام', '02. Midday Permission')}
              </strong>
              <span>
                {t(
                  'معفي فقط إذا غطّى الاستئذان كامل ساعة التواجد (الـ 60 دقيقة بالكامل). التغطية الجزئية لا تعفي ويلزم التبصيم في الجزء المتبقي من النافذة.',
                  'Exempt only when covering the full 60-minute presence window. Partial overlap requires punching in the remaining minutes.'
                )}
              </span>
            </div>
            <div>
              <strong className="text-slate-900 dark:text-white block mb-0.5">
                {t('03. استئذان نهاية الدوام', '03. End-of-Day Permission')}
              </strong>
              <span>
                {t(
                  'مطلوب بصمة التواجد كالمعتاد لأن الاستئذان يقع بعد فترة التواجد الصباحية، إلا إذا غطّى كامل ساعة التواجد (مثل استئذان 3 ساعات برياض الأطفال).',
                  'Morning presence punch is required as usual unless the permission covers the entire 60-minute window.'
                )}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
