/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  PresenceAttendanceRecord,
  ReducedHoursAmount,
  ReducedHoursPlacement,
  ReducedHoursReason,
  SchoolStageType,
  TeacherPermissionMode,
  TeacherPresenceComplianceStatus,
} from '../types.ts';

export interface FlexibleHoursRow {
  arrivalTime: string;
  presenceProofTime: string; // وقت بصمة إثبات التواجد (بعد ساعتين ودقيقة: +2:01)
  presenceWindowText?: string; // نافذة الـ 60 دقيقة (مثال: 09:01 - 10:00)
  femaleDeparture: string;
  maleDeparture: string;
  isGracePeriodEnd?: boolean;
}

export interface MorningPermissionBracket {
  start: '07:00' | '07:30' | '08:00';
  label: string;
  windowRange24: string;
  windowLabelAr: string;
  defaultReturnTime: string;
  presets: { label: string; value: string; desc: string }[];
  femaleDeparture12: string;
  maleDeparture12: string;
}

export const MORNING_PERMISSION_BRACKETS: MorningPermissionBracket[] = [
  {
    start: '07:00',
    label: '07:00 ص',
    windowRange24: '09:01 - 10:00',
    windowLabelAr: '09:01 ص – 10:00 ص',
    defaultReturnTime: '09:15',
    presets: [
      { label: '08:00 ص', value: '08:00', desc: 'عودة مبكرة' },
      { label: '08:30 ص', value: '08:30', desc: 'قبل الفترة' },
      { label: '09:01 ص', value: '09:01', desc: 'معفى تواجد' },
      { label: '09:15 ص', value: '09:15', desc: 'معفى تواجد' },
      { label: '09:30 ص', value: '09:30', desc: 'معفى تواجد' },
      { label: '10:00 ص', value: '10:00', desc: 'معفى تواجد' },
    ],
    femaleDeparture12: '01:15 م',
    maleDeparture12: '01:30 م',
  },
  {
    start: '07:30',
    label: '07:30 ص',
    windowRange24: '09:31 - 10:30',
    windowLabelAr: '09:31 ص – 10:30 ص',
    defaultReturnTime: '09:45',
    presets: [
      { label: '08:30 ص', value: '08:30', desc: 'عودة مبكرة' },
      { label: '09:00 ص', value: '09:00', desc: 'قبل الفترة' },
      { label: '09:31 ص', value: '09:31', desc: 'معفى تواجد' },
      { label: '09:45 ص', value: '09:45', desc: 'معفى تواجد' },
      { label: '10:00 ص', value: '10:00', desc: 'معفى تواجد' },
      { label: '10:30 ص', value: '10:30', desc: 'معفى تواجد' },
    ],
    femaleDeparture12: '01:45 م',
    maleDeparture12: '02:00 م',
  },
  {
    start: '08:00',
    label: '08:00 ص',
    windowRange24: '10:01 - 11:00',
    windowLabelAr: '10:01 ص – 11:00 ص',
    defaultReturnTime: '10:15',
    presets: [
      { label: '09:00 ص', value: '09:00', desc: 'عودة مبكرة' },
      { label: '09:30 ص', value: '09:30', desc: 'قبل الفترة' },
      { label: '10:01 ص', value: '10:01', desc: 'معفى تواجد' },
      { label: '10:15 ص', value: '10:15', desc: 'معفى تواجد' },
      { label: '10:30 ص', value: '10:30', desc: 'معفى تواجد' },
      { label: '11:00 ص', value: '11:00', desc: 'معفى تواجد' },
    ],
    femaleDeparture12: '02:15 م',
    maleDeparture12: '02:30 م',
  },
];

export interface PresenceCalculationOptions {
  hasMorningPermission?: boolean; // وجود استئذان بداية الدوام
  permissionStart?: string; // بداية الاستئذان ("07:00" أو "07:30" أو "08:00")
  permissionEnd?: string; // نهاية الاستئذان الصباحي (مثلاً "10:00" أو "09:30")
  middayPermissionStart?: string; // بداية الاستئذان أثناء الدوام
  middayPermissionEnd?: string; // نهاية الاستئذان أثناء الدوام
  eveningPermissionStart?: string; // بداية الاستئذان نهاية الدوام
  eveningPermissionEnd?: string; // نهاية الاستئذان نهاية الدوام
  reducedHoursReason?: ReducedHoursReason | null; // نوع تخفيف ساعات العمل
  reductionMinutes?: number; // مقدار تخفيف ساعات العمل بالدقائق
  presenceExemptionEnabled?: boolean; // تفعيل/إيقاف الإعفاء اليدوي (للمعاق نفسه والمكلف برعاية معاق فقط)
}

export function isReducedHoursPresenceExempt(
  reason?: ReducedHoursReason | null,
  reductionMinutes?: number,
  presenceExemptionEnabled?: boolean
): boolean {
  if (reason !== 'disability' && reason !== 'caregiver') return false;
  if (presenceExemptionEnabled === false) return false;
  if (presenceExemptionEnabled === true) return true;
  if (typeof reductionMinutes === 'number' && reductionMinutes <= 0) return false;
  return true;
}

export function getReducedHoursPresenceExemptionReasonAr(
  reason?: ReducedHoursReason | null
): string {
  if (reason === 'disability') {
    return 'تخفيف ذوي الإعاقة (المعاق نفسه) — غير مطالب ببصمة التواجد (معفي) ✓';
  }
  if (reason === 'caregiver') {
    return 'تخفيف رعاية معاق / مكلف برعاية معاق — غير مطالب ببصمة التواجد (معفي) ✓';
  }
  return 'غير مطالب ببصمة التواجد (معفي) ✓';
}

/**
 * Format total minutes from midnight to 12-hour Arabic string (e.g. "09:01 ص" or "1:15 م")
 */
function formatMinutes12Ar(totalMinutes: number, padHour = true): string {
  const hour24 = Math.floor(totalMinutes / 60);
  const min = totalMinutes % 60;
  const hour12 = hour24 > 12 ? hour24 - 12 : hour24 === 0 ? 12 : hour24;
  const amPm = hour24 >= 12 ? 'م' : 'ص';
  const hStr = padHour ? hour12.toString().padStart(2, '0') : hour12.toString();
  return `${hStr}:${min.toString().padStart(2, '0')} ${amPm}`;
}

/**
 * Format total minutes from midnight to 24-hour HH:MM
 */
function formatMinutes24(totalMinutes: number): string {
  const hour24 = Math.floor(totalMinutes / 60);
  const min = totalMinutes % 60;
  return `${hour24.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`;
}

/**
 * Compute presence window [startMin, endMin] for a given morning permission start (in minutes from midnight)
 */
function getPermissionWindowMinutes(permBaseMin: number): { startMin: number; endMin: number } {
  if (permBaseMin > 8 * 60) {
    return { startMin: 10 * 60 + 1, endMin: 11 * 60 };
  }
  if (permBaseMin < 7 * 60) {
    return { startMin: 9 * 60 + 1, endMin: 10 * 60 };
  }
  const startMin = permBaseMin + 121;
  return { startMin, endMin: startMin + 59 };
}

/**
 * Generate full timetable as officially published in circular وت / و / 55
 * Under Secretary - Ministry of Education, State of Kuwait
 * Enhanced with "وقت إثبات التواجد (ساعتين ودقيقة - نافذة 60 دقيقة)"
 */
export function getFlexibleHoursTable(): FlexibleHoursRow[] {
  const rows: FlexibleHoursRow[] = [];

  // Minutes from 7:00 (0) to 8:00 (60)
  for (let m = 0; m <= 60; m++) {
    const arrivalHour = m < 60 ? 7 : 8;
    const arrivalMinute = m < 60 ? m : 0;
    const arrivalStr = `${arrivalHour.toString().padStart(2, '0')}:${arrivalMinute.toString().padStart(2, '0')}`;

    // Presence Proof Time: +2 hours and 1 minute (121 minutes), 60-minute inclusive window (+59 mins)
    // 07:00 -> 09:01 - 10:00 | 07:30 -> 09:31 - 10:30 | 08:00 -> 10:01 - 11:00
    const presenceStartMin = arrivalHour * 60 + arrivalMinute + 121;
    const presenceEndMin = presenceStartMin + 59;
    const pStartStr = formatMinutes24(presenceStartMin);
    const pEndStr = formatMinutes24(presenceEndMin);

    // Female: +6 hours and 15 minutes (Total: 6:15 hours) -> 07:00 => 01:15
    const femaleMinutes = m + 15;
    const femaleHour24 = 13 + Math.floor(femaleMinutes / 60);
    const femaleMin = femaleMinutes % 60;
    const femaleHour12 = femaleHour24 > 12 ? femaleHour24 - 12 : femaleHour24;
    const femaleStr = `${femaleHour12.toString().padStart(2, '0')}:${femaleMin.toString().padStart(2, '0')}`;

    // Male: +6 hours and 30 minutes (Total: 6:30 hours) -> 07:00 => 01:30
    const maleMinutes = m + 30;
    const maleHour24 = 13 + Math.floor(maleMinutes / 60);
    const maleMin = maleMinutes % 60;
    const maleHour12 = maleHour24 > 12 ? maleHour24 - 12 : maleHour24;
    const maleStr = `${maleHour12.toString().padStart(2, '0')}:${maleMin.toString().padStart(2, '0')}`;

    rows.push({
      arrivalTime: arrivalStr,
      presenceProofTime: `${pStartStr} - ${pEndStr}`,
      presenceWindowText: `${pStartStr} - ${pEndStr}`,
      femaleDeparture: femaleStr,
      maleDeparture: maleStr,
    });
  }

  // Grace Period End Bracket: 08:01 - 08:30 (وقت إثبات التواجد: من 10:01 إلى 11:00)
  rows.push({
    arrivalTime: '08:01 - 08:30',
    presenceProofTime: '10:01 - 11:00',
    presenceWindowText: '10:01 - 11:00',
    femaleDeparture: '02:45',
    maleDeparture: '03:00',
    isGracePeriodEnd: true,
  });

  return rows;
}

export interface PresenceProofCalculation {
  presenceProofTime12: string; // e.g. "09:01 ص"
  presenceProofTime24: string; // e.g. "09:01"
  presenceWindowEnd12: string; // e.g. "10:00 ص"
  presenceWindowRange24: string; // e.g. "09:01 - 10:00"
  ruleText: string;
  isAfter801Rule?: boolean;
  hasMorningPermission?: boolean;
  permissionStart24?: string; // e.g. "07:00" | "07:30" | "08:00"
  isExemptFromPresence?: boolean;
  exemptionReason?: string;
}

export interface DepartureCalculationResult {
  arrivalTime: string;
  presenceProofTime12: string;
  presenceProofTime24: string;
  presenceRuleLabel: string;
  presenceWindowEnd12: string;
  presenceWindowRange24: string;
  departureTime12: string;
  departureTime24: string;
  workDurationHours: string;
  genderLabel: string;
  statusNote: string;
  isWithinFlexibility: boolean;
  isLate: boolean;
  isEarly: boolean;
  hasMorningPermission?: boolean;
  permissionStart24?: string;
  isExemptFromPresence?: boolean;
  exemptionReason?: string;
}

/**
 * Calculate Presence Proof Time (وقت بصمة إثبات التواجد)
 * - حضور 07:00 إلى 08:00: بعد ساعتين ودقيقة (+121 دقيقة) ولمدة 60 دقيقة شاملة.
 * - حضور بعد 08:00 ص (08:01 - 08:30): من الساعة 10:01 ص إلى 11:00 ص.
 * - إثبات التواجد مع استئذان بداية الدوام:
 *   • بداية الاستئذان 07:00 ⬅️ الفترة (09:01 - 10:00) — بصمة خلال الفترة = غير ملزم ببصمة تواجد.
 *   • بداية الاستئذان 07:30 ⬅️ الفترة (09:31 - 10:30) — بصمة خلال الفترة = غير ملزم ببصمة تواجد.
 *   • بداية الاستئذان 08:00 ⬅️ الفترة (10:01 - 11:00) — بصمة خلال الفترة = غير ملزم ببصمة تواجد.
 */
export function calculatePresenceProofTime(
  arrivalInput: string,
  options?: PresenceCalculationOptions
): PresenceProofCalculation {
  const cleanInput = arrivalInput.trim();
  const match = cleanInput.match(/(\d{1,2}):(\d{2})/);
  const hasPermission = Boolean(options?.hasMorningPermission);
  const isReducedExempt = isReducedHoursPresenceExempt(
    options?.reducedHoursReason,
    options?.reductionMinutes,
    options?.presenceExemptionEnabled
  );
  const reducedExemptReason = isReducedExempt
    ? getReducedHoursPresenceExemptionReasonAr(options?.reducedHoursReason)
    : undefined;

  const applyReducedExemption = (res: PresenceProofCalculation): PresenceProofCalculation => {
    if (!isReducedExempt || !reducedExemptReason) return res;
    return {
      ...res,
      isExemptFromPresence: true,
      exemptionReason: reducedExemptReason,
      ruleText: reducedExemptReason,
    };
  };

  const applyMiddayOrReducedExemption = (
    res: PresenceProofCalculation,
    winStartMin: number,
    winEndMin: number
  ): PresenceProofCalculation => {
    const checkOverlapExemption = (
      startStr?: string,
      endStr?: string,
      labelAr: string = 'استئذان أثناء الدوام'
    ): PresenceProofCalculation | null => {
      if (!startStr || !endStr) return null;
      const msMatch = startStr.trim().match(/(\d{1,2}):(\d{2})/);
      const meMatch = endStr.trim().match(/(\d{1,2}):(\d{2})/);
      if (!msMatch || !meMatch) return null;
      const permStartMin = parseInt(msMatch[1], 10) * 60 + parseInt(msMatch[2], 10);
      const permEndMin = parseInt(meMatch[1], 10) * 60 + parseInt(meMatch[2], 10);
      // Any overlap between permission and presence proof window grants automatic exemption
      if (permEndMin > permStartMin && permStartMin <= winEndMin && permEndMin >= winStartMin) {
        const permStart12 = formatMinutes12Ar(permStartMin);
        const permEnd12 = formatMinutes12Ar(permEndMin);
        const isFull = permStartMin <= winStartMin && permEndMin >= winEndMin;
        const overlapDesc = isFull ? 'يغطي نافذة التواجد بالكامل' : 'يتداخل مع نافذة التواجد';
        const reason = `معفي من بصمة التواجد — ${labelAr} (${permStart12} – ${permEnd12}) ${overlapDesc} (${res.presenceWindowRange24})`;
        return {
          ...res,
          isExemptFromPresence: true,
          exemptionReason: reason,
          ruleText: reason,
        };
      }
      return null;
    };

    if (!hasPermission) {
      const middayExempt = checkOverlapExemption(
        options?.middayPermissionStart,
        options?.middayPermissionEnd,
        'استئذان أثناء الدوام'
      );
      if (middayExempt) return middayExempt;

      const eveningExempt = checkOverlapExemption(
        options?.eveningPermissionStart,
        options?.eveningPermissionEnd,
        'استئذان نهاية الدوام'
      );
      if (eveningExempt) return eveningExempt;
    }
    return applyReducedExemption(res);
  };

  // Base permission start (defaults to 07:00 AM = 420 mins)
  let permBaseMin = 7 * 60;
  if (options?.permissionStart) {
    const pm = options.permissionStart.trim().match(/(\d{1,2}):(\d{2})/);
    if (pm) {
      permBaseMin = parseInt(pm[1], 10) * 60 + parseInt(pm[2], 10);
    }
  }
  const permStart24 = formatMinutes24(permBaseMin);

  let permEndMin: number | null = null;
  if (options?.permissionEnd) {
    const pe = options.permissionEnd.trim().match(/(\d{1,2}):(\d{2})/);
    if (pe) {
      permEndMin = parseInt(pe[1], 10) * 60 + parseInt(pe[2], 10);
    }
  }

  if (!match) {
    const { startMin, endMin } = getPermissionWindowMinutes(permBaseMin);
    const s24 = formatMinutes24(startMin);
    const e24 = formatMinutes24(endMin);
    return applyMiddayOrReducedExemption(
      {
        presenceProofTime12: formatMinutes12Ar(startMin),
        presenceProofTime24: s24,
        presenceWindowEnd12: formatMinutes12Ar(endMin),
        presenceWindowRange24: `${s24} - ${e24}`,
        ruleText: 'بعد ساعتين ودقيقة من بصمة الحضور الصباحية (نافذة 60 دقيقة)',
        isAfter801Rule: false,
        hasMorningPermission: hasPermission,
        permissionStart24: hasPermission ? permStart24 : undefined,
        isExemptFromPresence: false,
      },
      startMin,
      endMin
    );
  }

  const hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const totalMinutes = hour * 60 + minute;

  // Special Rule: Morning Permission starting at permStart24 (e.g. 07:00, 07:30, 08:00)
  // 07:00 -> (09:01 - 10:00) | 07:30 -> (09:31 - 10:30) | 08:00 -> (10:01 - 11:00)
  if (hasPermission) {
    const { startMin: windowStartMin, endMin: windowEndMin } =
      getPermissionWindowMinutes(permBaseMin);
    const start12 = formatMinutes12Ar(windowStartMin);
    const start24 = formatMinutes24(windowStartMin);
    const end12 = formatMinutes12Ar(windowEndMin);
    const end24 = formatMinutes24(windowEndMin);
    const range24 = `${start24} - ${end24}`;

    // Exempt if check-in punch OR permission end reaches/falls within the presence window
    const isPunchInOrAfterWindow = totalMinutes >= windowStartMin;
    const isPermissionCoveringWindow = permEndMin !== null && permEndMin >= windowStartMin;

    if (isPunchInOrAfterWindow || isPermissionCoveringWindow) {
      const reason = `معفى من بصمة التواجد — استئذان ${permStart24} ص (الفترة ${start24} إلى ${end24} ص)`;
      return {
        presenceProofTime12: start12,
        presenceProofTime24: start24,
        presenceWindowEnd12: end12,
        presenceWindowRange24: range24,
        ruleText: reason,
        isAfter801Rule: false,
        hasMorningPermission: true,
        permissionStart24: permStart24,
        isExemptFromPresence: true,
        exemptionReason: reason,
      };
    }

    // Punch & permission ended before windowStartMin (e.g., 1h/2h permission returning before 09:01)
    return applyReducedExemption({
      presenceProofTime12: start12,
      presenceProofTime24: start24,
      presenceWindowEnd12: end12,
      presenceWindowRange24: range24,
      ruleText: `استئذان بداية ${permStart24} ص: فترة التواجد (${start24} إلى ${end24} ص) — معفى عند البصمة خلالها`,
      isAfter801Rule: false,
      hasMorningPermission: true,
      permissionStart24: permStart24,
      isExemptFromPresence: false,
    });
  }

  // Rule: Arrival after 08:00 AM -> latest presence window 10:01 AM to 11:00 AM
  if (totalMinutes > 8 * 60) {
    return applyMiddayOrReducedExemption(
      {
        presenceProofTime12: '10:01 ص',
        presenceProofTime24: '10:01',
        presenceWindowEnd12: '11:00 ص',
        presenceWindowRange24: '10:01 - 11:00',
        ruleText: 'آخر موعد لبصمة إثبات التواجد من الساعة 10:01 ص إلى 11:00 ص',
        isAfter801Rule: true,
        hasMorningPermission: false,
        isExemptFromPresence: false,
      },
      10 * 60 + 1,
      11 * 60
    );
  }

  // Arrival before 07:00 AM (calculation starts from 7:00 AM -> 09:01 to 10:00)
  if (totalMinutes < 7 * 60) {
    return applyMiddayOrReducedExemption(
      {
        presenceProofTime12: '09:01 ص',
        presenceProofTime24: '09:01',
        presenceWindowEnd12: '10:00 ص',
        presenceWindowRange24: '09:01 - 10:00',
        ruleText: 'حضور مبكر قبل 07:00 ص (فترة التواجد من 09:01 ص إلى 10:00 ص)',
        isAfter801Rule: false,
        hasMorningPermission: false,
        isExemptFromPresence: false,
      },
      9 * 60 + 1,
      10 * 60
    );
  }

  // Normal 07:00 to 08:00 AM arrival: +2 hours and 1 minute (121 mins), 60-minute inclusive window (+59 mins)
  const presenceMinutes = totalMinutes + 121;
  const endMinutes = presenceMinutes + 59;
  const start24 = formatMinutes24(presenceMinutes);
  const end24 = formatMinutes24(endMinutes);

  return applyMiddayOrReducedExemption(
    {
      presenceProofTime12: formatMinutes12Ar(presenceMinutes),
      presenceProofTime24: start24,
      presenceWindowEnd12: formatMinutes12Ar(endMinutes),
      presenceWindowRange24: `${start24} - ${end24}`,
      ruleText:
        totalMinutes === 8 * 60
          ? 'حضور 08:00 ص: نافذة إثبات التواجد (10:01 - 11:00 ص)'
          : `بعد ساعتين ودقيقة من الحضور (${start24} - ${end24})`,
      isAfter801Rule: totalMinutes >= 8 * 60,
      hasMorningPermission: false,
      isExemptFromPresence: false,
    },
    presenceMinutes,
    endMinutes
  );
}

export interface WorkPermissionExemptionEvaluation {
  isValidRange: boolean;
  durationMinutes: number;
  startTime24: string;
  endTime24: string;
  presenceWindowStart24: string;
  presenceWindowEnd24: string;
  presenceWindowRange24: string;
  presenceWindowRange12Ar: string;
  isExemptFromPresence: boolean;
  isPartialOverlap: boolean;
  availablePresenceSlotsAr: string[];
  exemptionBasis:
    | 'morning_permission_coverage'
    | 'morning_arrival_in_window'
    | 'midday_full_coverage'
    | 'midday_overlap_coverage'
    | 'evening_full_coverage'
    | 'evening_overlap_coverage'
    | 'none';
  isOfficialBracket: boolean;
  verdictShortAr: string;
  statusLabelAr: string;
  reasonAr: string;
}

/**
 * Unified validation engine for the Work Permission entry module ("إدخال الاستئذان").
 * Evaluates automatic Presence Proof exemption:
 * - Morning permission 07:00 -> (09:01 - 10:00)
 * - Morning permission 07:30 -> (09:31 - 10:30)
 * - Morning permission 08:00 -> (10:01 - 11:00)
 * - Any other manual morning start -> (+2:01) for 1 hour, strictly capped at (10:01 - 11:00)
 * Exemption is granted when the permission end OR recorded arrival covers/falls within the window,
 * or when a midday/evening permission covers the entire computed presence window.
 */
export function evaluateWorkPermissionPresenceExemption(params: {
  type: 'morning' | 'midday' | 'evening';
  startTime24: string;
  endTime24: string;
  arrivalTime24?: string | null;
}): WorkPermissionExemptionEvaluation {
  const parseMin = (hhmm?: string | null): number | null => {
    if (!hhmm) return null;
    const m = hhmm.trim().match(/(\d{1,2}):(\d{2})/);
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  };

  const startMin = parseMin(params.startTime24) ?? 7 * 60;
  const endMin = parseMin(params.endTime24) ?? 9 * 60;
  const start24 = formatMinutes24(startMin);
  const end24 = formatMinutes24(endMin);
  const diffMin = endMin - startMin;
  const isValidRange = diffMin > 0;
  const isOfficialBracket =
    params.type === 'morning' &&
    (start24 === '07:00' || start24 === '07:30' || start24 === '08:00');

  if (params.type === 'morning') {
    const { startMin: winStartMin, endMin: winEndMin } = getPermissionWindowMinutes(startMin);
    const winStart24 = formatMinutes24(winStartMin);
    const winEnd24 = formatMinutes24(winEndMin);
    const range24 = `${winStart24} - ${winEnd24}`;
    const range12Ar = `${formatMinutes12Ar(winStartMin)} – ${formatMinutes12Ar(winEndMin)}`;

    if (!isValidRange) {
      return {
        isValidRange: false,
        durationMinutes: 0,
        startTime24: start24,
        endTime24: end24,
        presenceWindowStart24: winStart24,
        presenceWindowEnd24: winEnd24,
        presenceWindowRange24: range24,
        presenceWindowRange12Ar: range12Ar,
        isExemptFromPresence: false,
        isPartialOverlap: false,
        availablePresenceSlotsAr: [],
        exemptionBasis: 'none',
        isOfficialBracket,
        verdictShortAr: 'وقت غير صالح',
        statusLabelAr: 'وقت غير صالح',
        reasonAr: 'يجب أن يكون وقت نهاية الاستئذان بعد وقت البداية.',
      };
    }

    const arrivalMin = parseMin(params.arrivalTime24);
    const permCoversWindow = endMin >= winStartMin;
    const arrivalCoversWindow = arrivalMin !== null && arrivalMin >= winStartMin;

    if (permCoversWindow) {
      return {
        isValidRange: true,
        durationMinutes: diffMin,
        startTime24: start24,
        endTime24: end24,
        presenceWindowStart24: winStart24,
        presenceWindowEnd24: winEnd24,
        presenceWindowRange24: range24,
        presenceWindowRange12Ar: range12Ar,
        isExemptFromPresence: true,
        isPartialOverlap: false,
        availablePresenceSlotsAr: [],
        exemptionBasis: 'morning_permission_coverage',
        isOfficialBracket,
        verdictShortAr: 'معفي من بصمة التواجد ✓',
        statusLabelAr: 'معفي من بصمة التواجد تلقائياً ✓',
        reasonAr: `استئذان بداية الدوام (${formatMinutes12Ar(startMin)} – ${formatMinutes12Ar(
          endMin
        )}) يمتد حتى/خلال فترة التواجد (${range12Ar}) — غير مطالب ببصمة التواجد.`,
      };
    }

    if (arrivalCoversWindow) {
      return {
        isValidRange: true,
        durationMinutes: diffMin,
        startTime24: start24,
        endTime24: end24,
        presenceWindowStart24: winStart24,
        presenceWindowEnd24: winEnd24,
        presenceWindowRange24: range24,
        presenceWindowRange12Ar: range12Ar,
        isExemptFromPresence: true,
        isPartialOverlap: false,
        availablePresenceSlotsAr: [],
        exemptionBasis: 'morning_arrival_in_window',
        isOfficialBracket,
        verdictShortAr: 'معفي من بصمة التواجد ✓',
        statusLabelAr: 'معفي من بصمة التواجد تلقائياً ✓',
        reasonAr: `بصمة الحضور (${formatMinutes12Ar(
          arrivalMin
        )}) تقع ضمن أو بعد بداية فترة التواجد (${range12Ar}) مع استئذان ${formatMinutes12Ar(
          startMin
        )} — غير مطالب ببصمة التواجد.`,
      };
    }

    return {
      isValidRange: true,
      durationMinutes: diffMin,
      startTime24: start24,
      endTime24: end24,
      presenceWindowStart24: winStart24,
      presenceWindowEnd24: winEnd24,
      presenceWindowRange24: range24,
      presenceWindowRange12Ar: range12Ar,
      isExemptFromPresence: false,
      isPartialOverlap: false,
      availablePresenceSlotsAr: [`النافذة الكاملة: ${range12Ar} (60 دقيقة)`],
      exemptionBasis: 'none',
      isOfficialBracket,
      verdictShortAr: 'يحتاج بصمة تواجد',
      statusLabelAr: 'يحتاج بصمة تواجد خلال الفترة',
      reasonAr: `انتهى الاستئذان الصباحي (${formatMinutes12Ar(
        endMin
      )}) قبل فتح نافذة التواجد (${range12Ar}) — لذا يحتاج بصمة تواجد خلال النافذة ما لم تقع بصمة العودة الساعة ${formatMinutes12Ar(
        winStartMin
      )} أو بعدها.`,
    };
  }

  // Midday or Evening permission: presence window is computed from arrival time
  const baseArrival = params.arrivalTime24 || '07:00';
  const basePres = calculatePresenceProofTime(baseArrival, { hasMorningPermission: false });
  const parts = basePres.presenceWindowRange24.split('-').map((s) => s.trim());
  const winStart24 = parts[0] || '09:01';
  const winEnd24 = parts[1] || '10:00';
  const winStartMin = parseMin(winStart24) ?? 9 * 60 + 1;
  const winEndMin = parseMin(winEnd24) ?? 10 * 60;
  const range24 = `${winStart24} - ${winEnd24}`;
  const range12Ar = `${formatMinutes12Ar(winStartMin)} – ${formatMinutes12Ar(winEndMin)}`;

  if (!isValidRange) {
    return {
      isValidRange: false,
      durationMinutes: 0,
      startTime24: start24,
      endTime24: end24,
      presenceWindowStart24: winStart24,
      presenceWindowEnd24: winEnd24,
      presenceWindowRange24: range24,
      presenceWindowRange12Ar: range12Ar,
      isExemptFromPresence: false,
      isPartialOverlap: false,
      availablePresenceSlotsAr: [],
      exemptionBasis: 'none',
      isOfficialBracket: false,
      verdictShortAr: 'وقت غير صالح',
      statusLabelAr: 'وقت غير صالح',
      reasonAr: 'يجب أن يكون وقت نهاية الاستئذان بعد وقت البداية.',
    };
  }

  const hasOverlap = startMin <= winEndMin && endMin >= winStartMin;
  const isFullCoverage = startMin <= winStartMin && endMin >= winEndMin;

  if (hasOverlap) {
    const isEveningCover = params.type === 'evening';
    const overlapStartMin = Math.max(startMin, winStartMin);
    const overlapEndMin = Math.min(endMin, winEndMin);
    const overlapRange12 = `${formatMinutes12Ar(overlapStartMin)} – ${formatMinutes12Ar(
      overlapEndMin
    )}`;
    const typeLabelAr = isEveningCover ? 'استئذان نهاية الدوام' : 'استئذان أثناء الدوام';

    return {
      isValidRange: true,
      durationMinutes: diffMin,
      startTime24: start24,
      endTime24: end24,
      presenceWindowStart24: winStart24,
      presenceWindowEnd24: winEnd24,
      presenceWindowRange24: range24,
      presenceWindowRange12Ar: range12Ar,
      isExemptFromPresence: true,
      isPartialOverlap: !isFullCoverage,
      availablePresenceSlotsAr: [],
      exemptionBasis: isEveningCover
        ? isFullCoverage
          ? 'evening_full_coverage'
          : 'evening_overlap_coverage'
        : isFullCoverage
        ? 'midday_full_coverage'
        : 'midday_overlap_coverage',
      isOfficialBracket: false,
      verdictShortAr: 'معفي من بصمة التواجد ✓',
      statusLabelAr: isFullCoverage
        ? 'معفي من بصمة التواجد تلقائياً ✓'
        : 'معفي من بصمة التواجد (تداخل مع النافذة) ✓',
      reasonAr: isFullCoverage
        ? `${typeLabelAr} (${formatMinutes12Ar(startMin)} – ${formatMinutes12Ar(
            endMin
          )}) يغطي كامل فترة التواجد (${range12Ar}) — معفي تلقائياً من بصمة التواجد.`
        : `${typeLabelAr} (${formatMinutes12Ar(startMin)} – ${formatMinutes12Ar(
            endMin
          )}) يتداخل مع نافذة التواجد (${range12Ar}) في الفترة (${overlapRange12}) — معفي تلقائياً من بصمة التواجد.`,
    };
  }

  return {
    isValidRange: true,
    durationMinutes: diffMin,
    startTime24: start24,
    endTime24: end24,
    presenceWindowStart24: winStart24,
    presenceWindowEnd24: winEnd24,
    presenceWindowRange24: range24,
    presenceWindowRange12Ar: range12Ar,
    isExemptFromPresence: false,
    isPartialOverlap: false,
    availablePresenceSlotsAr: [`النافذة الكاملة: ${range12Ar} (60 دقيقة)`],
    exemptionBasis: 'none',
    isOfficialBracket: false,
    verdictShortAr: 'يحتاج بصمة تواجد',
    statusLabelAr:
      params.type === 'evening'
        ? 'يحتاج بصمة تواجد (استئذان نهاية الدوام)'
        : 'يحتاج بصمة تواجد (خارج نافذة التواجد)',
    reasonAr:
      params.type === 'evening'
        ? `تبقى نافذة بصمة التواجد الصباحية (${range12Ar}) مطلوبة لأن استئذان نهاية الدوام (${formatMinutes12Ar(
            startMin
          )} – ${formatMinutes12Ar(endMin)}) يقع بعد انتهاء فترة التواجد.`
        : `يلزم إثبات التواجد خلال (${range12Ar}) لأن الاستئذان (${formatMinutes12Ar(
            startMin
          )} – ${formatMinutes12Ar(endMin)}) لا يتداخل مع نافذة التواجد.`,
  };
}

export interface FlexibleMorningComparisonRow {
  bracketStart24: '07:00' | '07:30' | '08:00';
  bracketLabelAr: string;
  durationHours: 1 | 2 | 3;
  durationLabelAr: string;
  endTime24: string;
  endTime12Ar: string;
  presenceWindowRange24: string;
  presenceWindowRange12Ar: string;
  isExemptFromPresence: boolean;
  verdictShortAr: string;
  noteAr: string;
  femaleDeparture12: string;
  maleDeparture12: string;
}

/**
 * Generates the complete instant comparison matrix for the 3 official flexible morning
 * permission brackets (07:00, 07:30, 08:00) across 1h, 2h, and 3h durations.
 */
export function getFlexibleMorningPermissionComparisonMatrix(): FlexibleMorningComparisonRow[] {
  const rows: FlexibleMorningComparisonRow[] = [];
  const durations: (1 | 2 | 3)[] = [1, 2, 3];

  for (const bracket of MORNING_PERMISSION_BRACKETS) {
    const startMin = parseHHMMToMinutes(bracket.start, 7 * 60);
    for (const hrs of durations) {
      const endMin = startMin + hrs * 60;
      const end24 = formatMinutes24(endMin);
      const evalRes = evaluateWorkPermissionPresenceExemption({
        type: 'morning',
        startTime24: bracket.start,
        endTime24: end24,
        arrivalTime24: null,
      });

      rows.push({
        bracketStart24: bracket.start,
        bracketLabelAr: bracket.label,
        durationHours: hrs,
        durationLabelAr: hrs === 1 ? 'ساعة واحدة' : hrs === 2 ? 'ساعتان' : '3 ساعات',
        endTime24: end24,
        endTime12Ar: formatMinutes12Ar(endMin),
        presenceWindowRange24: evalRes.presenceWindowRange24,
        presenceWindowRange12Ar: evalRes.presenceWindowRange12Ar,
        isExemptFromPresence: evalRes.isExemptFromPresence,
        verdictShortAr: evalRes.isExemptFromPresence ? 'معفي من بصمة التواجد ✓' : 'يحتاج بصمة تواجد',
        noteAr: evalRes.isExemptFromPresence
          ? 'نهاية الاستئذان تصل/تقع ضمن نافذة التواجد'
          : `إلا إذا وقعت بصمة الحضور من ${formatMinutes12Ar(
              parseHHMMToMinutes(evalRes.presenceWindowStart24, 9 * 60 + 1)
            )} فأكثر`,
        femaleDeparture12: bracket.femaleDeparture12,
        maleDeparture12: bracket.maleDeparture12,
      });
    }
  }

  return rows;
}

/**
 * Live status for Presence Proof based on today's check-in timestamp & optional check-in record
 */
export interface PresenceProofStatus {
  hasCheckedIn: boolean;
  checkInTimeFormatted: string;
  presenceTargetTimeFormatted: string;
  presenceWindowRange24?: string;
  permissionStart24?: string;
  isReadyForPresence: boolean;
  isExemptFromPresence?: boolean;
  hasMorningPermission?: boolean;
  exemptionReason?: string;
  remainingMinutes: number;
  remainingFormatted: string;
  statusBadge: string;
  statusColor: 'green' | 'amber' | 'blue' | 'gray';
}

export function getPresenceProofStatusFromRecord(
  checkInTimestamp?: string | null,
  currentDate: Date = new Date(),
  checkInRecord?: PresenceAttendanceRecord | null,
  reducedHoursPrefs?: {
    reason?: ReducedHoursReason | null;
    reductionMinutes?: number;
    presenceExemptionEnabled?: boolean;
  } | null
): PresenceProofStatus {
  const isReducedExempt = isReducedHoursPresenceExempt(
    reducedHoursPrefs?.reason,
    reducedHoursPrefs?.reductionMinutes,
    reducedHoursPrefs?.presenceExemptionEnabled
  );

  if (isReducedExempt) {
    const exemptReason = getReducedHoursPresenceExemptionReasonAr(reducedHoursPrefs?.reason);
    let checkInFormatted = checkInRecord?.timeFormatted || '--:--';
    if (checkInTimestamp) {
      const parsed = new Date(checkInTimestamp);
      if (!isNaN(parsed.getTime())) {
        checkInFormatted = parsed.toLocaleTimeString('ar-KW', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        });
      }
    }
    return {
      hasCheckedIn: Boolean(checkInTimestamp),
      checkInTimeFormatted: checkInFormatted,
      presenceTargetTimeFormatted: 'غير مطالب ببصمة التواجد (معفي) ✓',
      isReadyForPresence: false,
      isExemptFromPresence: true,
      hasMorningPermission: Boolean(checkInRecord?.hasMorningPermission),
      permissionStart24: checkInRecord?.permissionStartTime,
      exemptionReason: exemptReason,
      remainingMinutes: 0,
      remainingFormatted: exemptReason,
      statusBadge: 'غير مطالب ببصمة التواجد (معفي) ✓',
      statusColor: 'green',
    };
  }

  if (!checkInTimestamp) {
    return {
      hasCheckedIn: false,
      checkInTimeFormatted: '--:--',
      presenceTargetTimeFormatted: 'بعد ساعتين ودقيقة من الحضور',
      isReadyForPresence: false,
      isExemptFromPresence: false,
      remainingMinutes: 0,
      remainingFormatted: 'يتطلب تسجيل بصمة الحضور الصباحي أولاً',
      statusBadge: 'بانتظار الحضور',
      statusColor: 'gray',
    };
  }

  const checkInDate = new Date(checkInTimestamp);
  if (isNaN(checkInDate.getTime())) {
    const validExempt = Boolean(checkInRecord?.isPresenceExempt);
    return {
      hasCheckedIn: true,
      checkInTimeFormatted: checkInRecord?.timeFormatted || '--:--',
      presenceTargetTimeFormatted: validExempt
        ? 'غير مطالب ببصمة التواجد (معفي) ✓'
        : 'بعد ساعتين ودقيقة',
      isReadyForPresence: !validExempt,
      isExemptFromPresence: validExempt,
      hasMorningPermission: Boolean(checkInRecord?.hasMorningPermission),
      permissionStart24: checkInRecord?.permissionStartTime,
      exemptionReason: validExempt ? checkInRecord?.presenceExemptionReason : undefined,
      remainingMinutes: 0,
      remainingFormatted: validExempt
        ? checkInRecord?.presenceExemptionReason || 'غير مطالب ببصمة التواجد (معفي) ✓'
        : 'متاح الآن',
      statusBadge: validExempt ? 'غير مطالب ببصمة التواجد (معفي) ✓' : 'متاح للإثبات',
      statusColor: 'green',
    };
  }

  const checkInHour = checkInDate.getHours();
  const checkInMinute = checkInDate.getMinutes();
  const checkInTotalMin = checkInHour * 60 + checkInMinute;

  const checkInFormatted = checkInDate.toLocaleTimeString('ar-KW', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const hasMorningPermission = Boolean(checkInRecord?.hasMorningPermission);

  // If check-in record itself carries a non-permission exemption (disability / caregiver reduced hours)
  if (!hasMorningPermission && checkInRecord?.isPresenceExempt) {
    const reason = checkInRecord.presenceExemptionReason || 'غير مطالب ببصمة التواجد (معفي) ✓';
    return {
      hasCheckedIn: true,
      checkInTimeFormatted: checkInFormatted,
      presenceTargetTimeFormatted: 'غير مطالب ببصمة التواجد (معفي) ✓',
      isReadyForPresence: false,
      isExemptFromPresence: true,
      hasMorningPermission: false,
      exemptionReason: reason,
      remainingMinutes: 0,
      remainingFormatted: reason,
      statusBadge: 'غير مطالب ببصمة التواجد (معفي) ✓',
      statusColor: 'green',
    };
  }

  // Handle Morning Permission (07:00, 07:30, 08:00, etc.)
  if (hasMorningPermission) {
    const permStartInput = checkInRecord?.permissionStartTime || '07:00';
    const arrivalHHMM = `${checkInHour.toString().padStart(2, '0')}:${checkInMinute
      .toString()
      .padStart(2, '0')}`;
    const permCalc = calculatePresenceProofTime(arrivalHHMM, {
      hasMorningPermission: true,
      permissionStart: permStartInput,
    });
    const permStart24 = permCalc.permissionStart24 || permStartInput;
    const range24 = permCalc.presenceWindowRange24;

    if (permCalc.isExemptFromPresence || checkInRecord?.isPresenceExempt) {
      const reason =
        checkInRecord?.presenceExemptionReason ||
        permCalc.exemptionReason ||
        `غير ملزم ببصمة تواجد لوقوع البصمة خلال الفترة (${range24})`;
      return {
        hasCheckedIn: true,
        checkInTimeFormatted: checkInFormatted,
        presenceTargetTimeFormatted: `${range24} (غير ملزم)`,
        presenceWindowRange24: range24,
        permissionStart24: permStart24,
        isReadyForPresence: false,
        isExemptFromPresence: true,
        hasMorningPermission: true,
        exemptionReason: reason,
        remainingMinutes: 0,
        remainingFormatted: reason,
        statusBadge: 'غير ملزم ببصمة تواجد ✓',
        statusColor: 'green',
      };
    }

    // Morning permission active, but employee punched BEFORE the presence window start
    const [sH, sM] = permCalc.presenceProofTime24.split(':').map((v) => parseInt(v, 10));
    const windowParts = range24.split('-').map((s) => s.trim());
    const [eH, eM] = (windowParts[1] || '10:00').split(':').map((v) => parseInt(v, 10));

    const targetTime = new Date(
      checkInDate.getFullYear(),
      checkInDate.getMonth(),
      checkInDate.getDate(),
      sH,
      sM,
      0
    );
    const windowEndTime = new Date(
      checkInDate.getFullYear(),
      checkInDate.getMonth(),
      checkInDate.getDate(),
      eH,
      eM,
      59
    );

    const diffMs = targetTime.getTime() - currentDate.getTime();
    const diffMinutes = Math.ceil(diffMs / (60 * 1000));
    const diffEndMs = windowEndTime.getTime() - currentDate.getTime();
    const windowAr = `${permCalc.presenceProofTime12} – ${permCalc.presenceWindowEnd12}`;

    if (diffMinutes <= 0) {
      if (diffEndMs < 0) {
        return {
          hasCheckedIn: true,
          checkInTimeFormatted: checkInFormatted,
          presenceTargetTimeFormatted: windowAr,
          presenceWindowRange24: range24,
          permissionStart24: permStart24,
          isReadyForPresence: false,
          isExemptFromPresence: false,
          hasMorningPermission: true,
          remainingMinutes: 0,
          remainingFormatted: `انتهت نافذة إثبات التواجد (${range24})`,
          statusBadge: `انتهت النافذة (${permCalc.presenceWindowEnd12})`,
          statusColor: 'amber',
        };
      }
      return {
        hasCheckedIn: true,
        checkInTimeFormatted: checkInFormatted,
        presenceTargetTimeFormatted: windowAr,
        presenceWindowRange24: range24,
        permissionStart24: permStart24,
        isReadyForPresence: true,
        isExemptFromPresence: false,
        hasMorningPermission: true,
        remainingMinutes: 0,
        remainingFormatted: `حان موعد إثبات التواجد الآن ✓ (النافذة ${range24})`,
        statusBadge: `متاح الآن (${range24})`,
        statusColor: 'green',
      };
    }

    const hoursLeft = Math.floor(diffMinutes / 60);
    const minsLeft = diffMinutes % 60;
    const timeLeftStr =
      hoursLeft > 0 ? `متبقي ${hoursLeft} ساعة و ${minsLeft} دقيقة` : `متبقي ${minsLeft} دقيقة`;

    return {
      hasCheckedIn: true,
      checkInTimeFormatted: checkInFormatted,
      presenceTargetTimeFormatted: windowAr,
      presenceWindowRange24: range24,
      permissionStart24: permStart24,
      isReadyForPresence: false,
      isExemptFromPresence: false,
      hasMorningPermission: true,
      remainingMinutes: diffMinutes,
      remainingFormatted: `${timeLeftStr} · استئذان ${permStart24} (نافذة ${range24})`,
      statusBadge: `يبدأ ${permCalc.presenceProofTime12}`,
      statusColor: 'amber',
    };
  }

  let targetTime: Date;
  let windowEndTime: Date;
  let isAfter800Rule = false;

  // Rule: Arrival at or after 08:00 AM -> 10:01 AM to 11:00 AM
  if (checkInTotalMin >= 8 * 60) {
    isAfter800Rule = true;
    targetTime = new Date(
      checkInDate.getFullYear(),
      checkInDate.getMonth(),
      checkInDate.getDate(),
      10,
      1,
      0
    );
    windowEndTime = new Date(
      checkInDate.getFullYear(),
      checkInDate.getMonth(),
      checkInDate.getDate(),
      11,
      0,
      59
    );
  } else if (checkInTotalMin < 7 * 60) {
    targetTime = new Date(
      checkInDate.getFullYear(),
      checkInDate.getMonth(),
      checkInDate.getDate(),
      9,
      1,
      0
    );
    windowEndTime = new Date(
      checkInDate.getFullYear(),
      checkInDate.getMonth(),
      checkInDate.getDate(),
      10,
      0,
      59
    );
  } else {
    // Normal 07:00 to 07:59 AM (+121 minutes, 60-minute inclusive window: +59 mins 59s)
    targetTime = new Date(checkInDate.getTime() + 121 * 60 * 1000);
    windowEndTime = new Date(targetTime.getTime() + 59 * 60 * 1000 + 59 * 1000);
  }

  const diffMs = targetTime.getTime() - currentDate.getTime();
  const diffMinutes = Math.ceil(diffMs / (60 * 1000));
  const diffEndMs = windowEndTime.getTime() - currentDate.getTime();

  const startMinTotal = targetTime.getHours() * 60 + targetTime.getMinutes();
  const endMinTotal = windowEndTime.getHours() * 60 + windowEndTime.getMinutes();
  const displayTarget = `${formatMinutes12Ar(startMinTotal)} – ${formatMinutes12Ar(endMinTotal)}`;
  const range24 = `${formatMinutes24(startMinTotal)} - ${formatMinutes24(endMinTotal)}`;

  if (diffMinutes <= 0) {
    if (diffEndMs < 0) {
      return {
        hasCheckedIn: true,
        checkInTimeFormatted: checkInFormatted,
        presenceTargetTimeFormatted: displayTarget,
        presenceWindowRange24: range24,
        isReadyForPresence: false,
        isExemptFromPresence: false,
        remainingMinutes: 0,
        remainingFormatted: `انتهت نافذة إثبات التواجد (${formatMinutes12Ar(endMinTotal)})`,
        statusBadge: 'انتهت النافذة المحددة',
        statusColor: 'amber',
      };
    }

    return {
      hasCheckedIn: true,
      checkInTimeFormatted: checkInFormatted,
      presenceTargetTimeFormatted: displayTarget,
      presenceWindowRange24: range24,
      isReadyForPresence: true,
      isExemptFromPresence: false,
      remainingMinutes: 0,
      remainingFormatted: isAfter800Rule
        ? 'حان موعد إثبات التواجد الآن ✓ (النافذة من 10:01 إلى 11:00 ص)'
        : `حان موعد إثبات التواجد الآن ✓ (${displayTarget})`,
      statusBadge: isAfter800Rule ? 'متاح الآن (10:01 – 11:00 ص)' : 'متاح الآن للإثبات',
      statusColor: 'green',
    };
  }

  const hoursLeft = Math.floor(diffMinutes / 60);
  const minsLeft = diffMinutes % 60;
  const timeLeftStr =
    hoursLeft > 0 ? `متبقي ${hoursLeft} ساعة و ${minsLeft} دقيقة` : `متبقي ${minsLeft} دقيقة`;

  return {
    hasCheckedIn: true,
    checkInTimeFormatted: checkInFormatted,
    presenceTargetTimeFormatted: displayTarget,
    presenceWindowRange24: range24,
    isReadyForPresence: false,
    isExemptFromPresence: false,
    remainingMinutes: diffMinutes,
    remainingFormatted: timeLeftStr,
    statusBadge: isAfter800Rule
      ? 'يبدأ 10:01 ص حتى 11:00 ص'
      : `يحين الساعة ${formatMinutes12Ar(startMinTotal)}`,
    statusColor: 'amber',
  };
}

/**
 * Calculate departure time and presence proof time based on arrival time, gender, and optional morning permission
 */
export function calculateFlexibleDeparture(
  arrivalInput: string,
  gender: 'female' | 'male',
  options?: PresenceCalculationOptions
): DepartureCalculationResult {
  const cleanInput = arrivalInput.trim();
  const match = cleanInput.match(/(\d{1,2}):(\d{2})/);
  const hasPermission = Boolean(options?.hasMorningPermission);

  const genderLabel = gender === 'female' ? 'موظفة (إناث)' : 'موظف (ذكور)';
  const durationLabel = gender === 'female' ? '6 ساعات و 15 دقيقة' : '6 ساعات و 30 دقيقة';

  const presenceInfo = calculatePresenceProofTime(cleanInput || '07:00', options);

  if (!match) {
    return {
      arrivalTime: cleanInput,
      presenceProofTime12: presenceInfo.presenceProofTime12,
      presenceProofTime24: presenceInfo.presenceProofTime24,
      presenceRuleLabel: presenceInfo.ruleText,
      presenceWindowEnd12: presenceInfo.presenceWindowEnd12,
      presenceWindowRange24: presenceInfo.presenceWindowRange24,
      departureTime12: gender === 'female' ? '01:15 م' : '01:30 م',
      departureTime24: gender === 'female' ? '13:15' : '13:30',
      workDurationHours: durationLabel,
      genderLabel,
      statusNote: 'يرجى إدخال وقت الحضور بصيغة (HH:MM)',
      isWithinFlexibility: true,
      isLate: false,
      isEarly: false,
      hasMorningPermission: hasPermission,
      permissionStart24: presenceInfo.permissionStart24,
      isExemptFromPresence: presenceInfo.isExemptFromPresence,
      exemptionReason: presenceInfo.exemptionReason,
    };
  }

  const hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const totalMinutes = hour * 60 + minute;

  const min7AM = 7 * 60; // 420
  const min8AM = 8 * 60; // 480
  const min830AM = 8 * 60 + 30; // 510

  // Special Case: Morning Permission starting at permissionStart (07:00, 07:30, 08:00)
  // Workday shift anchor starts at permissionStart
  if (hasPermission) {
    let permBaseMin = 7 * 60;
    if (options?.permissionStart) {
      const pm = options.permissionStart.trim().match(/(\d{1,2}):(\d{2})/);
      if (pm) {
        permBaseMin = parseInt(pm[1], 10) * 60 + parseInt(pm[2], 10);
      }
    }
    const permStart24 = formatMinutes24(permBaseMin);
    const shiftMinutes = gender === 'female' ? 6 * 60 + 15 : 6 * 60 + 30;

    let depTime12: string;
    let depTime24: string;
    if (permBaseMin < min7AM) {
      depTime12 = gender === 'female' ? '01:15 م' : '01:30 م';
      depTime24 = gender === 'female' ? '13:15' : '13:30';
    } else if (permBaseMin > min8AM) {
      depTime12 = gender === 'female' ? '02:45 م' : '03:00 م';
      depTime24 = gender === 'female' ? '14:45' : '15:00';
    } else {
      const depMinutes = permBaseMin + shiftMinutes;
      const depHour24 = Math.floor(depMinutes / 60);
      const depMin = depMinutes % 60;
      const depHour12 = depHour24 > 12 ? depHour24 - 12 : depHour24;
      depTime12 = `${depHour12.toString().padStart(2, '0')}:${depMin.toString().padStart(2, '0')} م`;
      depTime24 = `${depHour24.toString().padStart(2, '0')}:${depMin.toString().padStart(2, '0')}`;
    }

    return {
      arrivalTime: cleanInput,
      presenceProofTime12: presenceInfo.presenceProofTime12,
      presenceProofTime24: presenceInfo.presenceProofTime24,
      presenceRuleLabel: presenceInfo.ruleText,
      presenceWindowEnd12: presenceInfo.presenceWindowEnd12,
      presenceWindowRange24: presenceInfo.presenceWindowRange24,
      departureTime12: depTime12,
      departureTime24: depTime24,
      workDurationHours: durationLabel,
      genderLabel,
      statusNote: presenceInfo.isExemptFromPresence
        ? `استئذان بداية ${permStart24}: بصمة خلال (${presenceInfo.presenceWindowRange24}) — غير ملزم ببصمة تواجد.`
        : `استئذان بداية ${permStart24}: فترة التواجد (${presenceInfo.presenceWindowRange24}) والانصراف ${depTime12}.`,
      isWithinFlexibility: true,
      isLate: false,
      isEarly: false,
      hasMorningPermission: true,
      permissionStart24: permStart24,
      isExemptFromPresence: presenceInfo.isExemptFromPresence,
      exemptionReason: presenceInfo.exemptionReason,
    };
  }

  // 1. Arrival before 07:00 AM
  if (totalMinutes < min7AM) {
    const depTime12 = gender === 'female' ? '01:15 م' : '01:30 م';
    const depTime24 = gender === 'female' ? '13:15' : '13:30';
    return {
      arrivalTime: cleanInput,
      presenceProofTime12: '09:01 ص',
      presenceProofTime24: '09:01',
      presenceRuleLabel: presenceInfo.isExemptFromPresence
        ? presenceInfo.ruleText
        : 'فترة التواجد (09:01 - 10:00 ص) لحضور ما قبل 07:00 ص',
      presenceWindowEnd12: '10:00 ص',
      presenceWindowRange24: '09:01 - 10:00',
      departureTime12: depTime12,
      departureTime24: depTime24,
      workDurationHours: durationLabel,
      genderLabel,
      statusNote: 'حضور مبكر قبل 07:00 ص؛ يبدأ احتساب ساعات العمل وإثبات التواجد (09:01 - 10:00) من 07:00 ص.',
      isWithinFlexibility: true,
      isLate: false,
      isEarly: true,
      hasMorningPermission: false,
      isExemptFromPresence: presenceInfo.isExemptFromPresence,
      exemptionReason: presenceInfo.exemptionReason,
    };
  }

  // 2. Arrival between 07:00 AM and 08:00 AM (Minute-by-minute flexible calculation)
  if (totalMinutes >= min7AM && totalMinutes <= min8AM) {
    const shiftMinutes = gender === 'female' ? 6 * 60 + 15 : 6 * 60 + 30;
    const depMinutes = totalMinutes + shiftMinutes;

    const depHour24 = Math.floor(depMinutes / 60);
    const depMin = depMinutes % 60;
    const depHour12 = depHour24 > 12 ? depHour24 - 12 : depHour24;

    const depTime12 = `${depHour12.toString().padStart(2, '0')}:${depMin.toString().padStart(2, '0')} م`;
    const depTime24 = `${depHour24.toString().padStart(2, '0')}:${depMin.toString().padStart(2, '0')}`;

    return {
      arrivalTime: cleanInput,
      presenceProofTime12: presenceInfo.presenceProofTime12,
      presenceProofTime24: presenceInfo.presenceProofTime24,
      presenceRuleLabel: presenceInfo.ruleText,
      presenceWindowEnd12: presenceInfo.presenceWindowEnd12,
      presenceWindowRange24: presenceInfo.presenceWindowRange24,
      departureTime12: depTime12,
      departureTime24: depTime24,
      workDurationHours: durationLabel,
      genderLabel,
      statusNote: 'حضور معتمد ضمن فترة الدوام المرن الرسمية (دقيقة بدقيقة).',
      isWithinFlexibility: true,
      isLate: false,
      isEarly: false,
      hasMorningPermission: false,
      isExemptFromPresence: presenceInfo.isExemptFromPresence,
      exemptionReason: presenceInfo.exemptionReason,
    };
  }

  // 3. Arrival between 08:01 AM and 08:30 AM (End of grace period)
  if (totalMinutes > min8AM && totalMinutes <= min830AM) {
    const depTime12 = gender === 'female' ? '02:45 م' : '03:00 م';
    const depTime24 = gender === 'female' ? '14:45' : '15:00';
    return {
      arrivalTime: cleanInput,
      presenceProofTime12: presenceInfo.presenceProofTime12,
      presenceProofTime24: presenceInfo.presenceProofTime24,
      presenceRuleLabel: presenceInfo.isExemptFromPresence
        ? presenceInfo.ruleText
        : 'إثبات التواجد بعد 08:00 ص يكون من 10:01 ص إلى 11:00 ص',
      presenceWindowEnd12: presenceInfo.presenceWindowEnd12,
      presenceWindowRange24: presenceInfo.presenceWindowRange24,
      departureTime12: depTime12,
      departureTime24: depTime24,
      workDurationHours: durationLabel,
      genderLabel,
      statusNote: 'حضور بين 08:01 و 08:30 ص؛ إثبات التواجد (10:01 - 11:00 ص) والانصراف 02:45 م (إناث) / 03:00 م (ذكور).',
      isWithinFlexibility: true,
      isLate: false,
      isEarly: false,
      hasMorningPermission: false,
      isExemptFromPresence: presenceInfo.isExemptFromPresence,
      exemptionReason: presenceInfo.exemptionReason,
    };
  }

  // 4. Arrival after 08:30 AM (Late) — Departure capped at latest allowed punch: 02:45 PM (females) / 03:00 PM (males)
  const depTime12 = gender === 'female' ? '02:45 م' : '03:00 م';
  const depTime24 = gender === 'female' ? '14:45' : '15:00';

  return {
    arrivalTime: cleanInput,
    presenceProofTime12: presenceInfo.presenceProofTime12,
    presenceProofTime24: presenceInfo.presenceProofTime24,
    presenceRuleLabel: presenceInfo.isExemptFromPresence
      ? presenceInfo.ruleText
      : 'آخر موعد لبصمة إثبات التواجد من الساعة 10:01 ص إلى 11:00 ص',
    presenceWindowEnd12: presenceInfo.presenceWindowEnd12,
    presenceWindowRange24: presenceInfo.presenceWindowRange24,
    departureTime12: depTime12,
    departureTime24: depTime24,
    workDurationHours: durationLabel,
    genderLabel,
    statusNote:
      'آخر موعد لبصمة الانصراف هو 02:45 م (إناث) و 03:00 م (ذكور)، وآخر موعد لبصمة التواجد من 10:01 إلى 11:00 ص.',
    isWithinFlexibility: false,
    isLate: true,
    isEarly: false,
    hasMorningPermission: false,
    isExemptFromPresence: presenceInfo.isExemptFromPresence,
    exemptionReason: presenceInfo.exemptionReason,
  };
}

/**
 * Optional employee permission times for Presence Proof manual registration
 * Automatically sets the allowed punch window to 2 hours after the permission time (for 1 hour):
 * - 07:00 -> 09:00 - 10:00
 * - 07:30 -> 09:30 - 10:30
 * - 08:00 -> 10:00 - 11:00
 */
export type OptionalPresencePermissionTime = '' | '07:00' | '07:30' | '08:00';

export interface PresencePermissionWindowOption {
  permissionStart: '07:00' | '07:30' | '08:00';
  labelAr: string;
  windowStart24: string;
  windowEnd24: string;
  windowRange24: string;
  windowRange12Ar: string;
  defaultPunchTime: string;
  presets: { label: string; value: string; desc: string }[];
}

export const PRESENCE_PERMISSION_WINDOW_OPTIONS: PresencePermissionWindowOption[] = [
  {
    permissionStart: '07:00',
    labelAr: '07:00 ص',
    windowStart24: '09:01',
    windowEnd24: '10:00',
    windowRange24: '09:01 - 10:00',
    windowRange12Ar: '09:01 ص – 10:00 ص',
    defaultPunchTime: '09:15',
    presets: [
      { label: '09:01 ص', value: '09:01', desc: 'بداية الفترة' },
      { label: '09:15 ص', value: '09:15', desc: 'ضمن الفترة' },
      { label: '09:30 ص', value: '09:30', desc: 'منتصف الفترة' },
      { label: '09:45 ص', value: '09:45', desc: 'ضمن الفترة' },
      { label: '10:00 ص', value: '10:00', desc: 'نهاية الفترة' },
      { label: '10:15 ص', value: '10:15', desc: 'خارج الفترة' },
    ],
  },
  {
    permissionStart: '07:30',
    labelAr: '07:30 ص',
    windowStart24: '09:31',
    windowEnd24: '10:30',
    windowRange24: '09:31 - 10:30',
    windowRange12Ar: '09:31 ص – 10:30 ص',
    defaultPunchTime: '09:45',
    presets: [
      { label: '09:31 ص', value: '09:31', desc: 'بداية الفترة' },
      { label: '09:45 ص', value: '09:45', desc: 'ضمن الفترة' },
      { label: '10:00 ص', value: '10:00', desc: 'منتصف الفترة' },
      { label: '10:15 ص', value: '10:15', desc: 'ضمن الفترة' },
      { label: '10:30 ص', value: '10:30', desc: 'نهاية الفترة' },
      { label: '10:45 ص', value: '10:45', desc: 'خارج الفترة' },
    ],
  },
  {
    permissionStart: '08:00',
    labelAr: '08:00 ص',
    windowStart24: '10:01',
    windowEnd24: '11:00',
    windowRange24: '10:01 - 11:00',
    windowRange12Ar: '10:01 ص – 11:00 ص',
    defaultPunchTime: '10:15',
    presets: [
      { label: '10:01 ص', value: '10:01', desc: 'بداية آخر فترة' },
      { label: '10:15 ص', value: '10:15', desc: 'ضمن الفترة' },
      { label: '10:30 ص', value: '10:30', desc: 'منتصف الفترة' },
      { label: '10:45 ص', value: '10:45', desc: 'ضمن الفترة' },
      { label: '11:00 ص', value: '11:00', desc: 'آخر موعد' },
      { label: '11:15 ص', value: '11:15', desc: 'خارج الفترة' },
    ],
  },
];

export interface ManualPresenceEvaluationResult {
  punchTime24: string;
  punchTime12Ar: string;
  hasPermissionSelected: boolean;
  permissionStart24?: '07:00' | '07:30' | '08:00';
  windowStart24: string;
  windowEnd24: string;
  windowRange24: string;
  windowRange12Ar: string;
  windowBasisLabel: string;
  isWithinAllowedWindow: boolean;
  isPresenceExempt?: boolean;
  exemptionReason?: string;
  complianceStatus: 'within_window' | 'before_window' | 'after_window';
  minutesDelta: number;
  statusBadge: string;
  statusTitle: string;
  statusMessage: string;
  recordStatusNote: string;
}

export function evaluateManualPresencePunch(
  punchTimeInput: string,
  permissionStart?: OptionalPresencePermissionTime,
  checkInRecord?: PresenceAttendanceRecord | null,
  reducedHoursPrefs?: {
    reason?: ReducedHoursReason | null;
    reductionMinutes?: number;
    presenceExemptionEnabled?: boolean;
  } | null
): ManualPresenceEvaluationResult {
  let windowStartMin = 9 * 60 + 1; // 09:01 default
  let windowEndMin = 11 * 60; // 11:00 default
  let windowBasisLabel = 'الفترة العامة لإثبات التواجد بدون استئذان';
  let hasPermissionSelected = false;
  let validPermStart: '07:00' | '07:30' | '08:00' | undefined;

  if (permissionStart === '07:00' || permissionStart === '07:30' || permissionStart === '08:00') {
    hasPermissionSelected = true;
    validPermStart = permissionStart;
    const [pH, pM] = permissionStart.split(':').map((v) => parseInt(v, 10));
    const permTotalMin = pH * 60 + pM;
    // Automatically set allowed window to +2h01m (capped at latest presence window 10:01 - 11:00)
    windowStartMin = Math.min(permTotalMin + 121, 10 * 60 + 1);
    windowEndMin = Math.min(windowStartMin + 59, 11 * 60);
    windowBasisLabel = `تلقائياً بعد ساعتين ودقيقة من موعد الاستئذان (${permissionStart}) وبحد أقصى 10:01 – 11:00 ص`;
  } else if (checkInRecord) {
    let arrivalHHMM = '';
    const d = new Date(checkInRecord.timestamp);
    if (!isNaN(d.getTime())) {
      arrivalHHMM = `${d.getHours().toString().padStart(2, '0')}:${d
        .getMinutes()
        .toString()
        .padStart(2, '0')}`;
    } else if (checkInRecord.timeFormatted) {
      const m = checkInRecord.timeFormatted.match(/(\d{1,2}):(\d{2})/);
      if (m) {
        arrivalHHMM = `${m[1].padStart(2, '0')}:${m[2]}`;
      }
    }

    if (arrivalHHMM) {
      const stdCalc = calculatePresenceProofTime(arrivalHHMM, { hasMorningPermission: false });
      const parts = stdCalc.presenceWindowRange24.split('-').map((s) => s.trim());
      const [sH, sM] = (parts[0] || '09:01').split(':').map((v) => parseInt(v, 10));
      const [eH, eM] = (parts[1] || '10:00').split(':').map((v) => parseInt(v, 10));
      if (!isNaN(sH) && !isNaN(sM) && !isNaN(eH) && !isNaN(eM)) {
        windowStartMin = sH * 60 + sM;
        windowEndMin = eH * 60 + eM;
        windowBasisLabel = `محسوبة من بصمة الحضور الصباحي (${arrivalHHMM})`;
      }
    }
  }

  const windowStart24 = formatMinutes24(windowStartMin);
  const windowEnd24 = formatMinutes24(windowEndMin);
  const windowRange24 = `${windowStart24} - ${windowEnd24}`;
  const windowRange12Ar = `${formatMinutes12Ar(windowStartMin)} – ${formatMinutes12Ar(windowEndMin)}`;

  const cleanPunch = punchTimeInput.trim();
  const match = cleanPunch.match(/(\d{1,2}):(\d{2})/);
  const punchH = match ? parseInt(match[1], 10) : 9;
  const punchM = match ? parseInt(match[2], 10) : 15;
  const punchTotalMin = punchH * 60 + punchM;
  const punchTime24 = formatMinutes24(punchTotalMin);
  const punchTime12Ar = formatMinutes12Ar(punchTotalMin);

  if (
    isReducedHoursPresenceExempt(
      reducedHoursPrefs?.reason,
      reducedHoursPrefs?.reductionMinutes,
      reducedHoursPrefs?.presenceExemptionEnabled
    )
  ) {
    const exemptReason = getReducedHoursPresenceExemptionReasonAr(reducedHoursPrefs?.reason);
    return {
      punchTime24,
      punchTime12Ar,
      hasPermissionSelected,
      permissionStart24: validPermStart,
      windowStart24,
      windowEnd24,
      windowRange24,
      windowRange12Ar,
      windowBasisLabel: exemptReason,
      isWithinAllowedWindow: true,
      isPresenceExempt: true,
      exemptionReason: exemptReason,
      complianceStatus: 'within_window',
      minutesDelta: 0,
      statusBadge: 'معفي · غير مطالب ببصمة تواجد ✓',
      statusTitle: 'إعفاء معتمد من بصمة إثبات التواجد لجميع المراحل',
      statusMessage: `${exemptReason}. لا يُلزم الموظف ببصمة إثبات التواجد أثناء الدوام الرسمي.`,
      recordStatusNote: exemptReason,
    };
  }

  if (punchTotalMin >= windowStartMin && punchTotalMin <= windowEndMin) {
    return {
      punchTime24,
      punchTime12Ar,
      hasPermissionSelected,
      permissionStart24: validPermStart,
      windowStart24,
      windowEnd24,
      windowRange24,
      windowRange12Ar,
      windowBasisLabel,
      isWithinAllowedWindow: true,
      isPresenceExempt: false,
      complianceStatus: 'within_window',
      minutesDelta: 0,
      statusBadge: 'ضمن الفترة المسموح بها ✓',
      statusTitle: 'وقت البصمة ضمن الفترة المسموح بها',
      statusMessage: hasPermissionSelected
        ? `وقت بصمة إثبات التواجد (${punchTime24}) يقع ضمن الفترة المسموح بها (${windowRange24}) المحسوبة بعد ساعتين من موعد الاستئذان (${validPermStart}).`
        : `وقت بصمة إثبات التواجد (${punchTime24}) يقع ضمن الفترة المسموح بها (${windowRange24}).`,
      recordStatusNote: hasPermissionSelected
        ? `ضمن الفترة المسموح بها (${windowRange24}) · استئذان ${validPermStart}`
        : `ضمن الفترة المسموح بها (${windowRange24})`,
    };
  }

  if (punchTotalMin < windowStartMin) {
    const delta = windowStartMin - punchTotalMin;
    return {
      punchTime24,
      punchTime12Ar,
      hasPermissionSelected,
      permissionStart24: validPermStart,
      windowStart24,
      windowEnd24,
      windowRange24,
      windowRange12Ar,
      windowBasisLabel,
      isWithinAllowedWindow: false,
      complianceStatus: 'before_window',
      minutesDelta: delta,
      statusBadge: 'خارج الفترة (قبل الموعد)',
      statusTitle: 'تنبيه: وقت البصمة يسبق بداية الفترة المسموح بها',
      statusMessage: `التوقيت المختار (${punchTime24}) يسبق بداية الفترة المسموح بها (${windowRange24}) بـ ${delta} دقيقة. يمكنك المتابعة والتوثيق وسيتم حفظ هذه الحالة في السجل.`,
      recordStatusNote: hasPermissionSelected
        ? `خارج الفترة المسموح بها — قبل الموعد بـ ${delta} دقيقة (الفترة ${windowRange24} · استئذان ${validPermStart})`
        : `خارج الفترة المسموح بها — قبل الموعد بـ ${delta} دقيقة (الفترة ${windowRange24})`,
    };
  }

  const delta = punchTotalMin - windowEndMin;
  return {
    punchTime24,
    punchTime12Ar,
    hasPermissionSelected,
    permissionStart24: validPermStart,
    windowStart24,
    windowEnd24,
    windowRange24,
    windowRange12Ar,
    windowBasisLabel,
    isWithinAllowedWindow: false,
    complianceStatus: 'after_window',
    minutesDelta: delta,
    statusBadge: 'خارج الفترة (بعد الموعد)',
    statusTitle: 'تنبيه: وقت البصمة بعد انتهاء الفترة المسموح بها',
    statusMessage: `التوقيت المختار (${punchTime24}) يتجاوز نهاية الفترة المسموح بها (${windowRange24}) بـ ${delta} دقيقة. يمكنك المتابعة والتوثيق وسيتم حفظ هذه الحالة في السجل.`,
    recordStatusNote: hasPermissionSelected
      ? `خارج الفترة المسموح بها — بعد الموعد بـ ${delta} دقيقة (الفترة ${windowRange24} · استئذان ${validPermStart})`
      : `خارج الفترة المسموح بها — بعد الموعد بـ ${delta} دقيقة (الفترة ${windowRange24})`,
  };
}

export const EVENING_DEPARTURE_PREVIEW_PRESETS: { label: string; value: string }[] = [
  { label: '07:00 ص', value: '07:00' },
  { label: '07:15 ص', value: '07:15' },
  { label: '07:30 ص', value: '07:30' },
  { label: '08:00 ص', value: '08:00' },
  { label: '08:30 ص', value: '08:30' },
];

function normalizeArabicDigits(input: string): string {
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  return input.replace(/[٠-٩]/g, (ch) => String(arabicDigits.indexOf(ch)));
}

/**
 * Extract 24-hour HH:MM arrival time from a PresenceAttendanceRecord (check-in punch).
 * Safely handles ISO timestamps as well as Arabic 12-hour timeFormatted strings ("07:15 ص", "01:15 م").
 */
export function extractArrivalHHMMFromRecord(record?: PresenceAttendanceRecord | null): string | null {
  if (!record) return null;

  if (record.timestamp) {
    const parsed = new Date(record.timestamp);
    if (!isNaN(parsed.getTime())) {
      return formatMinutes24(parsed.getHours() * 60 + parsed.getMinutes());
    }
  }

  if (record.timeFormatted) {
    const normalized = normalizeArabicDigits(record.timeFormatted).trim();
    const match = normalized.match(/(\d{1,2}):(\d{2})/);
    if (match) {
      let hour = parseInt(match[1], 10);
      const minute = parseInt(match[2], 10);
      const isPM = /(?:^|\s)م(?:\s|$)|pm/i.test(normalized);
      const isAM = /(?:^|\s)ص(?:\s|$)|am/i.test(normalized);
      if (isPM && hour < 12) {
        hour += 12;
      } else if (isAM && hour === 12) {
        hour = 0;
      }
      if (!isNaN(hour) && !isNaN(minute) && hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
        return formatMinutes24(hour * 60 + minute);
      }
    }
  }

  return null;
}

/**
 * Format 24-hour HH:MM string into 12-hour Arabic label (e.g. "07:15 ص" or "01:30 م")
 */
export function formatTimeHHMM12Ar(hhmm: string): string {
  const match = normalizeArabicDigits(hhmm.trim()).match(/(\d{1,2}):(\d{2})/);
  if (!match) return hhmm;
  const hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return hhmm;
  }
  return formatMinutes12Ar(hour * 60 + minute);
}

// ============================================================================
// Stage-Aware Teacher Presence Proof Engine (بصمة التواجد لجميع المراحل الأربع)
// ============================================================================

export interface StagePresenceConfig {
  stage: SchoolStageType;
  shortTitle: string;
  officialStart24: string;
  officialEnd24: string;
  officialStart12Ar: string;
  officialEnd12Ar: string;
  defaultPermissionStart24: string;
  permissionStartPresets: string[];
  defaultArrivalPresets: string[];
  scheduleSummaryNote: string;
}

export const STAGE_PRESENCE_CONFIGS: Record<SchoolStageType, StagePresenceConfig> = {
  'رياض أطفال': {
    stage: 'رياض أطفال',
    shortTitle: 'رياض الأطفال',
    officialStart24: '06:45',
    officialEnd24: '12:05',
    officialStart12Ar: '06:45 ص',
    officialEnd12Ar: '12:05 م',
    defaultPermissionStart24: '07:15',
    permissionStartPresets: ['06:45', '07:00', '07:15', '07:30', '07:45', '08:00'],
    defaultArrivalPresets: ['06:45', '07:00', '07:15', '07:30'],
    scheduleSummaryNote:
      'العادي (3094): 06:45 ص – 12:05 م (سماح حضور 30 د حتى 07:15 ص) · المرن (3454): 06:45 ص – 11:35 ص (مرن 4 ساعات و50 د حتى 12:20 م، سماح 0 د)',
  },
  'ابتدائي': {
    stage: 'ابتدائي',
    shortTitle: 'المرحلة الابتدائية',
    officialStart24: '06:45',
    officialEnd24: '13:15',
    officialStart12Ar: '06:45 ص',
    officialEnd12Ar: '01:15 م',
    defaultPermissionStart24: '07:15',
    permissionStartPresets: ['06:45', '07:00', '07:15', '07:30', '07:45', '08:00'],
    defaultArrivalPresets: ['06:45', '07:00', '07:15', '07:30'],
    scheduleSummaryNote:
      'العادي (3095): 06:45 ص – 01:15 م (سماح حضور 30 د حتى 07:15 ص) · المرن (3434): 06:45 ص – 12:45 م (مرن 6 ساعات حتى 01:30 م، سماح 0 د)',
  },
  'متوسط': {
    stage: 'متوسط',
    shortTitle: 'المرحلة المتوسطة',
    officialStart24: '07:00',
    officialEnd24: '13:40',
    officialStart12Ar: '07:00 ص',
    officialEnd12Ar: '01:40 م',
    defaultPermissionStart24: '07:30',
    permissionStartPresets: ['07:00', '07:15', '07:30', '07:45', '08:00', '08:15'],
    defaultArrivalPresets: ['06:55', '07:00', '07:15', '07:30', '07:40'],
    scheduleSummaryNote:
      'العادي (3096): 07:00 ص – 01:40 م (سماح حضور 30 د حتى 07:30 ص) · المرن (3435): 06:55 ص – 01:05 م (مرن 6 ساعات و10 د حتى 01:50 م، سماح 0 د)',
  },
  'ثانوي': {
    stage: 'ثانوي',
    shortTitle: 'المرحلة الثانوية',
    officialStart24: '07:15',
    officialEnd24: '13:55',
    officialStart12Ar: '07:15 ص',
    officialEnd12Ar: '01:55 م',
    defaultPermissionStart24: '07:45',
    permissionStartPresets: ['07:15', '07:30', '07:45', '08:00', '08:15', '08:30'],
    defaultArrivalPresets: ['07:10', '07:15', '07:30', '07:45', '07:55'],
    scheduleSummaryNote:
      'العادي (3097): 07:15 ص – 01:55 م (سماح حضور 30 د حتى 07:45 ص) · المرن (3436): 07:10 ص – 01:20 م (مرن 6 ساعات و10 د حتى 02:05 م، سماح 0 د)',
  },
};

export function parseHHMMToMinutes(hhmm: string, fallbackMinutes = 7 * 60 + 15): number {
  const match = normalizeArabicDigits(hhmm.trim()).match(/(\d{1,2}):(\d{2})/);
  if (!match) return fallbackMinutes;
  const hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return fallbackMinutes;
  }
  return hour * 60 + minute;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentTime24(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export interface StagePresenceWindowResult {
  stage: SchoolStageType;
  stageConfig: StagePresenceConfig;
  permissionMode: TeacherPermissionMode;
  stageStartTime24: string;
  stageStartTime12Ar: string;
  referenceStartTime24: string;
  referenceStartTime12Ar: string;
  permissionStartTime24?: string;
  permissionStartTime12Ar?: string;
  windowStartMin: number;
  windowEndMin: number;
  windowStart24: string;
  windowEnd24: string;
  windowStart12Ar: string;
  windowEnd12Ar: string;
  windowRange24: string;
  windowRange12Ar: string;
  calculationBasisAr: string;
  exemptionRuleAr: string;
  isPresenceExempt: boolean;
  exemptionNoteAr?: string;
}

/**
 * Automatically calculate Teacher Presence Proof 60-minute window (+121 mins after basis)
 * for any of the 4 Kuwait MOE school stages:
 * - بدون استئذان: anchored to official stage start (07:15 / 07:30 / 07:45) or custom check-in time
 * - مع استئذان: anchored to selected permission start time (e.g. 07:15..08:30)
 */
export function calculateStagePresenceWindow(params: {
  stage: SchoolStageType;
  permissionMode: TeacherPermissionMode;
  customArrivalTime24?: string;
  permissionStartTime24?: string;
  reducedHoursReason?: ReducedHoursReason | null;
  reductionMinutes?: number;
  presenceExemptionEnabled?: boolean;
}): StagePresenceWindowResult {
  const cfg = STAGE_PRESENCE_CONFIGS[params.stage];
  const officialStartMin = parseHHMMToMinutes(cfg.officialStart24, 7 * 60 + 15);

  let basisMin = officialStartMin;
  let validPerm24: string | undefined;

  if (params.permissionMode === 'with_permission') {
    const rawPerm = params.permissionStartTime24 || cfg.defaultPermissionStart24;
    basisMin = parseHHMMToMinutes(rawPerm, officialStartMin);
    validPerm24 = formatMinutes24(basisMin);
  } else if (params.customArrivalTime24 && params.customArrivalTime24.trim()) {
    basisMin = parseHHMMToMinutes(params.customArrivalTime24, officialStartMin);
  }

  // Official +2 hours and 1 minute (+121m) start, 60-minute inclusive window (+59m),
  // capped at the official latest presence proof window (10:01 AM - 11:00 AM)
  const rawStartMin = basisMin + 121;
  const maxPresenceStartMin = 10 * 60 + 1; // 10:01 AM
  const maxPresenceEndMin = 11 * 60; // 11:00 AM
  const windowStartMin = Math.min(rawStartMin, maxPresenceStartMin);
  const windowEndMin = Math.min(windowStartMin + 59, maxPresenceEndMin);

  const referenceStartTime24 = formatMinutes24(basisMin);
  const referenceStartTime12Ar = formatMinutes12Ar(basisMin);
  const windowStart24 = formatMinutes24(windowStartMin);
  const windowEnd24 = formatMinutes24(windowEndMin);
  const windowStart12Ar = formatMinutes12Ar(windowStartMin);
  const windowEnd12Ar = formatMinutes12Ar(windowEndMin);
  const windowRange24 = `${windowStart24} - ${windowEnd24}`;
  const windowRange12Ar = `${windowStart12Ar} – ${windowEnd12Ar}`;

  const isReducedExempt = isReducedHoursPresenceExempt(
    params.reducedHoursReason,
    params.reductionMinutes,
    params.presenceExemptionEnabled
  );
  const exemptionNoteAr = isReducedExempt
    ? getReducedHoursPresenceExemptionReasonAr(params.reducedHoursReason)
    : undefined;

  const calculationBasisAr =
    params.permissionMode === 'with_permission'
      ? `حساب آلي بعد ساعتين ودقيقة من وقت الاستئذان (${referenceStartTime12Ar}) لمرحلة ${cfg.shortTitle}`
      : referenceStartTime24 === cfg.officialStart24
      ? `حساب آلي وفق بداية دوام ${cfg.shortTitle} الرسمية (${cfg.officialStart12Ar})`
      : `حساب آلي وفق وقت الحضور المسجل (${referenceStartTime12Ar}) في ${cfg.shortTitle}`;

  const exemptionRuleAr = isReducedExempt && exemptionNoteAr
    ? exemptionNoteAr
    : params.permissionMode === 'with_permission'
    ? `عند تسجيل العودة أو البصمة ضمن الفترة (${windowRange12Ar}) يُحتسب المعلم غير ملزم ببصمة تواجد إضافية ✓`
    : `يلزم إثبات التواجد خلال نافذة 60 دقيقة (${windowRange12Ar})`;

  return {
    stage: params.stage,
    stageConfig: cfg,
    permissionMode: params.permissionMode,
    stageStartTime24: cfg.officialStart24,
    stageStartTime12Ar: cfg.officialStart12Ar,
    referenceStartTime24,
    referenceStartTime12Ar,
    permissionStartTime24: validPerm24,
    permissionStartTime12Ar: validPerm24 ? formatMinutes12Ar(basisMin) : undefined,
    windowStartMin,
    windowEndMin,
    windowStart24,
    windowEnd24,
    windowStart12Ar,
    windowEnd12Ar,
    windowRange24,
    windowRange12Ar,
    calculationBasisAr,
    exemptionRuleAr,
    isPresenceExempt: isReducedExempt,
    exemptionNoteAr,
  };
}

export interface StagePresencePunchPreset {
  label: string;
  value24: string;
  desc: string;
  isWithinWindow: boolean;
}

export function getStagePresencePresets(windowInfo: StagePresenceWindowResult): StagePresencePunchPreset[] {
  const s = windowInfo.windowStartMin;
  const e = windowInfo.windowEndMin;
  const candidates = [
    { min: s - 15, desc: 'قبل النافذة', isWithinWindow: false },
    { min: s, desc: 'بداية النافذة', isWithinWindow: true },
    { min: s + 15, desc: 'ضمن النافذة', isWithinWindow: true },
    { min: s + 30, desc: 'منتصف النافذة', isWithinWindow: true },
    { min: e, desc: 'نهاية النافذة', isWithinWindow: true },
    { min: e + 15, desc: 'بعد النافذة', isWithinWindow: false },
  ];

  return candidates.map((c) => {
    const clampedMin = Math.max(0, Math.min(23 * 60 + 59, c.min));
    return {
      label: formatMinutes12Ar(clampedMin),
      value24: formatMinutes24(clampedMin),
      desc: c.desc,
      isWithinWindow: c.isWithinWindow,
    };
  });
}

export interface StagePresenceEvaluationResult {
  windowInfo: StagePresenceWindowResult;
  punchTime24: string;
  punchTime12Ar: string;
  isWithinAllowedWindow: boolean;
  isPresenceExempt: boolean;
  complianceStatus: TeacherPresenceComplianceStatus;
  minutesDelta: number;
  statusBadge: string;
  statusTitle: string;
  statusNote: string;
}

export function evaluateStagePresencePunch(params: {
  stage: SchoolStageType;
  permissionMode: TeacherPermissionMode;
  punchTime24: string;
  customArrivalTime24?: string;
  permissionStartTime24?: string;
  reducedHoursReason?: ReducedHoursReason | null;
  reductionMinutes?: number;
  presenceExemptionEnabled?: boolean;
}): StagePresenceEvaluationResult {
  const windowInfo = calculateStagePresenceWindow({
    stage: params.stage,
    permissionMode: params.permissionMode,
    customArrivalTime24: params.customArrivalTime24,
    permissionStartTime24: params.permissionStartTime24,
    reducedHoursReason: params.reducedHoursReason,
    reductionMinutes: params.reductionMinutes,
    presenceExemptionEnabled: params.presenceExemptionEnabled,
  });

  const punchMin = parseHHMMToMinutes(params.punchTime24, windowInfo.windowStartMin + 15);
  const punchTime24 = formatMinutes24(punchMin);
  const punchTime12Ar = formatMinutes12Ar(punchMin);

  if (
    isReducedHoursPresenceExempt(
      params.reducedHoursReason,
      params.reductionMinutes,
      params.presenceExemptionEnabled
    )
  ) {
    const exemptNote = getReducedHoursPresenceExemptionReasonAr(params.reducedHoursReason);
    return {
      windowInfo,
      punchTime24,
      punchTime12Ar,
      isWithinAllowedWindow: true,
      isPresenceExempt: true,
      complianceStatus: 'exempt_by_reduced_hours',
      minutesDelta: 0,
      statusBadge: 'غير ملزم ببصمة تواجد ✓',
      statusTitle: 'إعفاء معتمد من بصمة إثبات التواجد',
      statusNote: exemptNote,
    };
  }

  if (punchMin >= windowInfo.windowStartMin && punchMin <= windowInfo.windowEndMin) {
    if (params.permissionMode === 'with_permission') {
      return {
        windowInfo,
        punchTime24,
        punchTime12Ar,
        isWithinAllowedWindow: true,
        isPresenceExempt: true,
        complianceStatus: 'exempt_by_permission',
        minutesDelta: 0,
        statusBadge: 'غير ملزم بتواجد إضافي / ضمن الفترة ✓',
        statusTitle: 'توثيق مطابق مع استئذان (إعفاء آلي معتمد)',
        statusNote: `التوقيت (${punchTime12Ar}) يقع ضمن النافذة المزاحة (${windowInfo.windowRange12Ar}) بعد استئذان ${windowInfo.permissionStartTime12Ar || ''} — غير ملزم ببصمة تواجد إضافية.`,
      };
    }

    return {
      windowInfo,
      punchTime24,
      punchTime12Ar,
      isWithinAllowedWindow: true,
      isPresenceExempt: false,
      complianceStatus: 'within_window',
      minutesDelta: 0,
      statusBadge: 'ضمن الفترة المعتمدة ✓',
      statusTitle: 'بصمة التواجد ضمن النافذة المعتمدة للمرحلة',
      statusNote: `تم التوثيق في (${punchTime12Ar}) ضمن نافذة ${windowInfo.stageConfig.shortTitle} (${windowInfo.windowRange12Ar}) بدون استئذان.`,
    };
  }

  if (punchMin < windowInfo.windowStartMin) {
    const delta = windowInfo.windowStartMin - punchMin;
    return {
      windowInfo,
      punchTime24,
      punchTime12Ar,
      isWithinAllowedWindow: false,
      isPresenceExempt: false,
      complianceStatus: 'before_window',
      minutesDelta: delta,
      statusBadge: `خارج الفترة (قبل الموعد بـ ${delta} د)`,
      statusTitle: 'تنبيه: التوقيت يسبق بداية نافذة التواجد',
      statusNote: `التوقيت (${punchTime12Ar}) يسبق نافذة ${windowInfo.stageConfig.shortTitle} (${windowInfo.windowRange12Ar}) بمقدار ${delta} دقيقة.`,
    };
  }

  const delta = punchMin - windowInfo.windowEndMin;
  return {
    windowInfo,
    punchTime24,
    punchTime12Ar,
    isWithinAllowedWindow: false,
    isPresenceExempt: false,
    complianceStatus: 'after_window',
    minutesDelta: delta,
    statusBadge: `خارج الفترة (بعد الموعد بـ ${delta} د)`,
    statusTitle: 'تنبيه: التوقيت يتجاوز نهاية نافذة التواجد',
    statusNote: `التوقيت (${punchTime12Ar}) يتجاوز نهاية نافذة ${windowInfo.stageConfig.shortTitle} (${windowInfo.windowRange12Ar}) بمقدار ${delta} دقيقة.`,
  };
}

// ============================================================================
// Official MOE 4-Stage Flexible Grace Circular (الصورة الرسمية المرفقة للدوام المرن)
// ============================================================================

export const STAGE_FLEXIBLE_CIRCULAR_IMAGE_URL =
  '/assets/aistudio/WhatsApp_Image_2026-11-13_at_9.06.18_PM_93b79ad9.jpeg';

export interface StageFlexibleGraceConfig {
  stage: SchoolStageType;
  orderTitle: string;
  shortTitle: string;
  graceStartMin24: string;
  graceStartMax24: string;
  graceStartMin12Ar: string;
  graceStartMax12Ar: string;
  graceStartBandAr: string;
  graceEndMin24: string;
  graceEndMax24: string;
  graceEndMin12Ar: string;
  graceEndMax12Ar: string;
  graceEndBandAr: string;
  workDurationMinutes: number;
  workDurationLabelAr: string;
  presenceSpanAr: string;
  quickPresets24: string[];
}

export const STAGE_FLEXIBLE_GRACE_CONFIGS: Record<
  SchoolStageType,
  StageFlexibleGraceConfig
> = {
  'رياض أطفال': {
    stage: 'رياض أطفال',
    orderTitle: 'أولاً: الدوام المرن لمرحلة رياض الأطفال',
    shortTitle: 'رياض الأطفال',
    graceStartMin24: '06:45',
    graceStartMax24: '07:30',
    graceStartMin12Ar: '06:45 ص',
    graceStartMax12Ar: '07:30 ص',
    graceStartBandAr: '06:45 – 07:30 ص',
    graceEndMin24: '11:35',
    graceEndMax24: '12:20',
    graceEndMin12Ar: '11:35 ص',
    graceEndMax12Ar: '12:20 م',
    graceEndBandAr: '11:35 ص – 12:20 م',
    workDurationMinutes: 4 * 60 + 50,
    workDurationLabelAr: '4 ساعات و50 دقيقة',
    presenceSpanAr: '08:46 ص – 10:30 ص',
    quickPresets24: ['06:45', '07:00', '07:15', '07:30'],
  },
  'ابتدائي': {
    stage: 'ابتدائي',
    orderTitle: 'ثانياً: الدوام المرن للمرحلة الابتدائية',
    shortTitle: 'المرحلة الابتدائية',
    graceStartMin24: '06:45',
    graceStartMax24: '07:30',
    graceStartMin12Ar: '06:45 ص',
    graceStartMax12Ar: '07:30 ص',
    graceStartBandAr: '06:45 – 07:30 ص',
    graceEndMin24: '12:45',
    graceEndMax24: '13:30',
    graceEndMin12Ar: '12:45 م',
    graceEndMax12Ar: '01:30 م',
    graceEndBandAr: '12:45 – 01:30 م',
    workDurationMinutes: 6 * 60,
    workDurationLabelAr: '6 ساعات',
    presenceSpanAr: '08:46 ص – 10:30 ص',
    quickPresets24: ['06:45', '07:00', '07:15', '07:30'],
  },
  'متوسط': {
    stage: 'متوسط',
    orderTitle: 'ثالثاً: الدوام المرن للمرحلة المتوسطة',
    shortTitle: 'المرحلة المتوسطة',
    graceStartMin24: '06:55',
    graceStartMax24: '07:40',
    graceStartMin12Ar: '06:55 ص',
    graceStartMax12Ar: '07:40 ص',
    graceStartBandAr: '06:55 – 07:40 ص',
    graceEndMin24: '13:05',
    graceEndMax24: '13:50',
    graceEndMin12Ar: '01:05 م',
    graceEndMax12Ar: '01:50 م',
    graceEndBandAr: '01:05 – 01:50 م',
    workDurationMinutes: 6 * 60 + 10,
    workDurationLabelAr: '6 ساعات و10 دقائق',
    presenceSpanAr: '08:56 ص – 10:40 ص',
    quickPresets24: ['06:55', '07:10', '07:30', '07:40'],
  },
  'ثانوي': {
    stage: 'ثانوي',
    orderTitle: 'رابعاً: الدوام المرن للمرحلة الثانوية',
    shortTitle: 'المرحلة الثانوية',
    graceStartMin24: '07:10',
    graceStartMax24: '07:55',
    graceStartMin12Ar: '07:10 ص',
    graceStartMax12Ar: '07:55 ص',
    graceStartBandAr: '07:10 – 07:55 ص',
    graceEndMin24: '13:20',
    graceEndMax24: '14:05',
    graceEndMin12Ar: '01:20 م',
    graceEndMax12Ar: '02:05 م',
    graceEndBandAr: '01:20 – 02:05 م',
    workDurationMinutes: 6 * 60 + 10,
    workDurationLabelAr: '6 ساعات و10 دقائق',
    presenceSpanAr: '09:11 ص – 10:55 ص',
    quickPresets24: ['07:10', '07:25', '07:45', '07:55'],
  },
};

export type StageWorkMode = 'regular' | 'flexible';
export type PrimaryStageWorkMode = StageWorkMode;

export interface PrimaryStageRamadanSchedule {
  titleAr: string;
  start24: string;
  end24: string;
  start12Ar: string;
  end12Ar: string;
  durationLabelAr: string;
  arrivalGraceMaleMinutes: number;
  arrivalGraceFemaleMinutes: number;
  departureGraceMaleMinutes: number;
  departureGraceFemaleMinutes: number;
  arrivalGraceLimit12Ar: string;
}

export interface PrimaryStageSystemConfig {
  mode: PrimaryStageWorkMode;
  systemCode: '3095' | '3434';
  systemNameAr: string;
  shortLabelAr: string;
  statusAr: string;
  effectiveFromAr: string;
  regularTitleAr: string;
  start24: string;
  end24: string;
  start12Ar: string;
  end12Ar: string;
  flexibleStartMax24?: string;
  flexibleStartMax12Ar?: string;
  flexibleEndMax24?: string;
  flexibleEndMax12Ar?: string;
  durationMinutes: number;
  durationLabelAr: string;
  arrivalGraceMaleMinutes: number;
  arrivalGraceFemaleMinutes: number;
  departureGraceMaleMinutes: number;
  departureGraceFemaleMinutes: number;
  arrivalGraceLimit24: string;
  arrivalGraceLimit12Ar: string;
  summaryRuleAr: string;
  ramadan: PrimaryStageRamadanSchedule;
}

/**
 * Official Kuwait MOE Primary Stage Work Systems (النظم المتكاملة — العاصمة)
 * - 3095: دوام المرحلة الابتدائية (الدوام العادي) — ساري من 01/09/2024
 * - 3434: دوام المرحلة الابتدائية - الدوام المرن — ساري من 08/09/2024
 */
export const PRIMARY_STAGE_WORK_SYSTEMS: Record<
  PrimaryStageWorkMode,
  PrimaryStageSystemConfig
> = {
  regular: {
    mode: 'regular',
    systemCode: '3095',
    systemNameAr: 'دوام المرحلة الابتدائية (الدوام العادي)',
    shortLabelAr: 'الدوام العادي',
    statusAr: 'ساري',
    effectiveFromAr: '01/09/2024',
    regularTitleAr: 'دوام المرحلة الابتدائية - الدوام الأساسي',
    start24: '06:45',
    end24: '13:15',
    start12Ar: '06:45 ص',
    end12Ar: '01:15 م',
    durationMinutes: 6 * 60 + 30,
    durationLabelAr: '6 ساعات و30 دقيقة',
    arrivalGraceMaleMinutes: 30,
    arrivalGraceFemaleMinutes: 30,
    departureGraceMaleMinutes: 0,
    departureGraceFemaleMinutes: 0,
    arrivalGraceLimit24: '07:15',
    arrivalGraceLimit12Ar: '07:15 ص',
    summaryRuleAr: 'سماحية حضور 30 دقيقة للذكور والإناث (حتى 07:15 ص) وانصراف ثابت 01:15 م',
    ramadan: {
      titleAr: 'دوام المرحلة الابتدائية - دوام رمضان',
      start24: '09:40',
      end24: '13:40',
      start12Ar: '09:40 ص',
      end12Ar: '01:40 م',
      durationLabelAr: '4 ساعات',
      arrivalGraceMaleMinutes: 15,
      arrivalGraceFemaleMinutes: 15,
      departureGraceMaleMinutes: 0,
      departureGraceFemaleMinutes: 0,
      arrivalGraceLimit12Ar: '09:55 ص',
    },
  },
  flexible: {
    mode: 'flexible',
    systemCode: '3434',
    systemNameAr: 'دوام المرحلة الابتدائية - الدوام المرن',
    shortLabelAr: 'الدوام المرن',
    statusAr: 'ساري',
    effectiveFromAr: '08/09/2024',
    regularTitleAr: 'دوام المرحلة الابتدائية - الدوام المرن / الدوام الأساسي',
    start24: '06:45',
    end24: '12:45',
    start12Ar: '06:45 ص',
    end12Ar: '12:45 م',
    flexibleStartMax24: '07:30',
    flexibleStartMax12Ar: '07:30 ص',
    flexibleEndMax24: '13:30',
    flexibleEndMax12Ar: '01:30 م',
    durationMinutes: 6 * 60,
    durationLabelAr: '6 ساعات',
    arrivalGraceMaleMinutes: 0,
    arrivalGraceFemaleMinutes: 0,
    departureGraceMaleMinutes: 0,
    departureGraceFemaleMinutes: 0,
    arrivalGraceLimit24: '07:30',
    arrivalGraceLimit12Ar: '07:30 ص',
    summaryRuleAr: 'حضور مرن (06:45 – 07:30 ص) وانصراف بعد 6 ساعات (12:45 – 01:30 م) بسماحية 0 دقيقة',
    ramadan: {
      titleAr: 'دوام المرحلة الابتدائية - الدوام المرن / دوام رمضان',
      start24: '09:00',
      end24: '13:30',
      start12Ar: '09:00 ص',
      end12Ar: '01:30 م',
      durationLabelAr: '4 ساعات و30 دقيقة',
      arrivalGraceMaleMinutes: 0,
      arrivalGraceFemaleMinutes: 0,
      departureGraceMaleMinutes: 0,
      departureGraceFemaleMinutes: 0,
      arrivalGraceLimit12Ar: '09:00 ص',
    },
  },
};

export type StageRamadanSchedule = PrimaryStageRamadanSchedule;

export interface MiddleStageSystemConfig {
  mode: StageWorkMode;
  systemCode: '3096' | '3435';
  systemNameAr: string;
  shortLabelAr: string;
  statusAr: string;
  effectiveFromAr: string;
  regularTitleAr: string;
  start24: string;
  end24: string;
  start12Ar: string;
  end12Ar: string;
  flexibleStartMax24?: string;
  flexibleStartMax12Ar?: string;
  flexibleEndMax24?: string;
  flexibleEndMax12Ar?: string;
  durationMinutes: number;
  durationLabelAr: string;
  arrivalGraceMaleMinutes: number;
  arrivalGraceFemaleMinutes: number;
  departureGraceMaleMinutes: number;
  departureGraceFemaleMinutes: number;
  arrivalGraceLimit24: string;
  arrivalGraceLimit12Ar: string;
  quickPresets24: string[];
  summaryRuleAr: string;
  screenshotUrl: string;
  ramadan: StageRamadanSchedule;
}

/**
 * Official Kuwait MOE Middle Stage Work Systems (النظم المتكاملة — العاصمة)
 * - 3096: دوام المرحلة المتوسطة (الدوام العادي) — ساري من 01/09/2024
 *   • أساسي: 07:00 – 13:40 (سماحية حضور ذ/أ: 30.0 د حتى 07:30 ص، انصراف 0.0 د)
 *   • رمضان: 09:20 – 13:50 (سماحية حضور ذ/أ: 15.0 د حتى 09:35 ص، انصراف 0.0 د)
 * - 3435: دوام المرحلة المتوسطة - الدوام المرن — ساري من 08/09/2024
 *   • أساسي: 06:55 – 13:05 (مرن حتى 13:50 / 6 ساعات و10 د، سماحية 0.0 د)
 *   • رمضان: 09:00 – 13:30 (4 ساعات و30 د، سماحية 0.0 د)
 */
export const MIDDLE_STAGE_WORK_SYSTEMS: Record<
  StageWorkMode,
  MiddleStageSystemConfig
> = {
  regular: {
    mode: 'regular',
    systemCode: '3096',
    systemNameAr: 'دوام المرحلة المتوسطة (الدوام العادي)',
    shortLabelAr: 'الدوام العادي',
    statusAr: 'ساري',
    effectiveFromAr: '01/09/2024',
    regularTitleAr: 'دوام المرحلة المتوسطة - الدوام الأساسي',
    start24: '07:00',
    end24: '13:40',
    start12Ar: '07:00 ص',
    end12Ar: '01:40 م',
    durationMinutes: 6 * 60 + 40,
    durationLabelAr: '6 ساعات و40 دقيقة',
    arrivalGraceMaleMinutes: 30,
    arrivalGraceFemaleMinutes: 30,
    departureGraceMaleMinutes: 0,
    departureGraceFemaleMinutes: 0,
    arrivalGraceLimit24: '07:30',
    arrivalGraceLimit12Ar: '07:30 ص',
    quickPresets24: ['07:00', '07:15', '07:30', '07:40'],
    summaryRuleAr:
      'سماحية حضور 30 دقيقة للذكور والإناث (حتى 07:30 ص) وانصراف ثابت 01:40 م',
    screenshotUrl: '/assets/aistudio/___________156be11f.jpeg',
    ramadan: {
      titleAr: 'دوام المرحلة المتوسطة - دوام رمضان',
      start24: '09:20',
      end24: '13:50',
      start12Ar: '09:20 ص',
      end12Ar: '01:50 م',
      durationLabelAr: '4 ساعات و30 دقيقة',
      arrivalGraceMaleMinutes: 15,
      arrivalGraceFemaleMinutes: 15,
      departureGraceMaleMinutes: 0,
      departureGraceFemaleMinutes: 0,
      arrivalGraceLimit12Ar: '09:35 ص',
    },
  },
  flexible: {
    mode: 'flexible',
    systemCode: '3435',
    systemNameAr: 'دوام المرحلة المتوسطة - الدوام المرن',
    shortLabelAr: 'الدوام المرن',
    statusAr: 'ساري',
    effectiveFromAr: '08/09/2024',
    regularTitleAr: 'دوام المرحلة المتوسطة - الدوام المرن / الدوام الأساسي',
    start24: '06:55',
    end24: '13:05',
    start12Ar: '06:55 ص',
    end12Ar: '01:05 م',
    flexibleStartMax24: '07:40',
    flexibleStartMax12Ar: '07:40 ص',
    flexibleEndMax24: '13:50',
    flexibleEndMax12Ar: '01:50 م',
    durationMinutes: 6 * 60 + 10,
    durationLabelAr: '6 ساعات و10 دقائق',
    arrivalGraceMaleMinutes: 0,
    arrivalGraceFemaleMinutes: 0,
    departureGraceMaleMinutes: 0,
    departureGraceFemaleMinutes: 0,
    arrivalGraceLimit24: '07:40',
    arrivalGraceLimit12Ar: '07:40 ص',
    quickPresets24: ['06:55', '07:10', '07:30', '07:40'],
    summaryRuleAr:
      'حضور مرن (06:55 – 07:40 ص) وانصراف بعد 6 ساعات و10 دقائق (01:05 – 01:50 م) بسماحية 0 دقيقة',
    screenshotUrl: '/assets/aistudio/___________44b9ea5b.jpeg',
    ramadan: {
      titleAr: 'دوام المرحلة المتوسطة - الدوام المرن / دوام رمضان',
      start24: '09:00',
      end24: '13:30',
      start12Ar: '09:00 ص',
      end12Ar: '01:30 م',
      durationLabelAr: '4 ساعات و30 دقيقة',
      arrivalGraceMaleMinutes: 0,
      arrivalGraceFemaleMinutes: 0,
      departureGraceMaleMinutes: 0,
      departureGraceFemaleMinutes: 0,
      arrivalGraceLimit12Ar: '09:00 ص',
    },
  },
};

export interface HighStageSystemConfig {
  mode: StageWorkMode;
  systemCode: '3097' | '3436';
  systemNameAr: string;
  shortLabelAr: string;
  statusAr: string;
  effectiveFromAr: string;
  regularTitleAr: string;
  start24: string;
  end24: string;
  start12Ar: string;
  end12Ar: string;
  flexibleStartMax24?: string;
  flexibleStartMax12Ar?: string;
  flexibleEndMax24?: string;
  flexibleEndMax12Ar?: string;
  durationMinutes: number;
  durationLabelAr: string;
  arrivalGraceMaleMinutes: number;
  arrivalGraceFemaleMinutes: number;
  departureGraceMaleMinutes: number;
  departureGraceFemaleMinutes: number;
  arrivalGraceLimit24: string;
  arrivalGraceLimit12Ar: string;
  quickPresets24: string[];
  summaryRuleAr: string;
  ramadan: StageRamadanSchedule;
}

/**
 * Official Kuwait MOE High School Stage Work Systems (النظم المتكاملة — العاصمة)
 * - 3097: دوام المرحلة الثانوية (الدوام العادي) — ساري من 01/09/2024
 *   • أساسي: 07:15 – 13:55 (سماحية حضور ذ/أ: 30.0 د حتى 07:45 ص، انصراف 0.0 د)
 *   • رمضان: 09:30 – 14:00 (سماحية حضور ذ/أ: 15.0 د حتى 09:45 ص، انصراف 0.0 د)
 * - 3436: دوام المرحلة الثانوية - الدوام المرن — ساري من 08/09/2024
 *   • أساسي: 07:10 – 13:20 (مرن حتى 14:05 / 6 ساعات و10 د، سماحية 0.0 د)
 *   • رمضان: 09:00 – 13:30 (4 ساعات و30 د، سماحية 0.0 د)
 */
export const HIGH_STAGE_WORK_SYSTEMS: Record<
  StageWorkMode,
  HighStageSystemConfig
> = {
  regular: {
    mode: 'regular',
    systemCode: '3097',
    systemNameAr: 'دوام المرحلة الثانوية (الدوام العادي)',
    shortLabelAr: 'الدوام العادي',
    statusAr: 'ساري',
    effectiveFromAr: '01/09/2024',
    regularTitleAr: 'دوام المرحلة الثانوية - الدوام الأساسي',
    start24: '07:15',
    end24: '13:55',
    start12Ar: '07:15 ص',
    end12Ar: '01:55 م',
    durationMinutes: 6 * 60 + 40,
    durationLabelAr: '6 ساعات و40 دقيقة',
    arrivalGraceMaleMinutes: 30,
    arrivalGraceFemaleMinutes: 30,
    departureGraceMaleMinutes: 0,
    departureGraceFemaleMinutes: 0,
    arrivalGraceLimit24: '07:45',
    arrivalGraceLimit12Ar: '07:45 ص',
    quickPresets24: ['07:15', '07:30', '07:45', '07:55'],
    summaryRuleAr:
      'سماحية حضور 30 دقيقة للذكور والإناث (حتى 07:45 ص) وانصراف ثابت 01:55 م',
    ramadan: {
      titleAr: 'دوام المرحلة الثانوية - دوام رمضان',
      start24: '09:30',
      end24: '14:00',
      start12Ar: '09:30 ص',
      end12Ar: '02:00 م',
      durationLabelAr: '4 ساعات و30 دقيقة',
      arrivalGraceMaleMinutes: 15,
      arrivalGraceFemaleMinutes: 15,
      departureGraceMaleMinutes: 0,
      departureGraceFemaleMinutes: 0,
      arrivalGraceLimit12Ar: '09:45 ص',
    },
  },
  flexible: {
    mode: 'flexible',
    systemCode: '3436',
    systemNameAr: 'دوام المرحلة الثانوية - الدوام المرن',
    shortLabelAr: 'الدوام المرن',
    statusAr: 'ساري',
    effectiveFromAr: '08/09/2024',
    regularTitleAr: 'دوام المرحلة الثانوية - الدوام المرن / الدوام الأساسي',
    start24: '07:10',
    end24: '13:20',
    start12Ar: '07:10 ص',
    end12Ar: '01:20 م',
    flexibleStartMax24: '07:55',
    flexibleStartMax12Ar: '07:55 ص',
    flexibleEndMax24: '14:05',
    flexibleEndMax12Ar: '02:05 م',
    durationMinutes: 6 * 60 + 10,
    durationLabelAr: '6 ساعات و10 دقائق',
    arrivalGraceMaleMinutes: 0,
    arrivalGraceFemaleMinutes: 0,
    departureGraceMaleMinutes: 0,
    departureGraceFemaleMinutes: 0,
    arrivalGraceLimit24: '07:55',
    arrivalGraceLimit12Ar: '07:55 ص',
    quickPresets24: ['07:10', '07:25', '07:45', '07:55'],
    summaryRuleAr:
      'حضور مرن (07:10 – 07:55 ص) وانصراف بعد 6 ساعات و10 دقائق (01:20 – 02:05 م) بسماحية 0 دقيقة',
    ramadan: {
      titleAr: 'دوام المرحلة الثانوية - الدوام المرن / دوام رمضان',
      start24: '09:00',
      end24: '13:30',
      start12Ar: '09:00 ص',
      end12Ar: '01:30 م',
      durationLabelAr: '4 ساعات و30 دقيقة',
      arrivalGraceMaleMinutes: 0,
      arrivalGraceFemaleMinutes: 0,
      departureGraceMaleMinutes: 0,
      departureGraceFemaleMinutes: 0,
      arrivalGraceLimit12Ar: '09:00 ص',
    },
  },
};

export interface KindergartenStageSystemConfig {
  mode: StageWorkMode;
  systemCode: '3094' | '3454';
  systemNameAr: string;
  shortLabelAr: string;
  statusAr: string;
  effectiveFromAr: string;
  regularTitleAr: string;
  start24: string;
  end24: string;
  start12Ar: string;
  end12Ar: string;
  flexibleStartMax24?: string;
  flexibleStartMax12Ar?: string;
  flexibleEndMax24?: string;
  flexibleEndMax12Ar?: string;
  durationMinutes: number;
  durationLabelAr: string;
  arrivalGraceMaleMinutes: number;
  arrivalGraceFemaleMinutes: number;
  departureGraceMaleMinutes: number;
  departureGraceFemaleMinutes: number;
  arrivalGraceLimit24: string;
  arrivalGraceLimit12Ar: string;
  quickPresets24: string[];
  summaryRuleAr: string;
  ramadan: StageRamadanSchedule;
}

/**
 * Official Kuwait MOE Kindergarten Stage Work Systems (النظم المتكاملة — العاصمة)
 * - 3094: دوام رياض الأطفال (الدوام العادي) — ساري من 01/09/2024
 *   • أساسي: 06:45 – 12:05 (سماحية حضور ذ/أ: 30.0 د حتى 07:15 ص، انصراف 0.0 د)
 *   • رمضان: 09:40 – 13:10 (سماحية حضور ذ/أ: 15.0 د حتى 09:55 ص، انصراف 0.0 د)
 * - 3454: دوام مرحلة رياض الأطفال - الدوام المرن — ساري من 08/09/2024
 *   • أساسي: 06:45 – 11:35 (مرن حتى 12:20 / 4 ساعات و50 د، سماحية 0.0 د)
 *   • رمضان: 08:30 – 13:00 (4 ساعات و30 د، سماحية 0.0 د)
 */
export const KINDERGARTEN_STAGE_WORK_SYSTEMS: Record<
  StageWorkMode,
  KindergartenStageSystemConfig
> = {
  regular: {
    mode: 'regular',
    systemCode: '3094',
    systemNameAr: 'دوام رياض الأطفال (الدوام العادي)',
    shortLabelAr: 'الدوام العادي',
    statusAr: 'ساري',
    effectiveFromAr: '01/09/2024',
    regularTitleAr: 'دوام رياض الأطفال - الدوام الأساسي',
    start24: '06:45',
    end24: '12:05',
    start12Ar: '06:45 ص',
    end12Ar: '12:05 م',
    durationMinutes: 5 * 60 + 20,
    durationLabelAr: '5 ساعات و20 دقيقة',
    arrivalGraceMaleMinutes: 30,
    arrivalGraceFemaleMinutes: 30,
    departureGraceMaleMinutes: 0,
    departureGraceFemaleMinutes: 0,
    arrivalGraceLimit24: '07:15',
    arrivalGraceLimit12Ar: '07:15 ص',
    quickPresets24: ['06:45', '07:00', '07:15', '07:30'],
    summaryRuleAr:
      'سماحية حضور 30 دقيقة للذكور والإناث (حتى 07:15 ص) وانصراف ثابت 12:05 م',
    ramadan: {
      titleAr: 'دوام رياض الأطفال - دوام رمضان',
      start24: '09:40',
      end24: '13:10',
      start12Ar: '09:40 ص',
      end12Ar: '01:10 م',
      durationLabelAr: '3 ساعات و30 دقيقة',
      arrivalGraceMaleMinutes: 15,
      arrivalGraceFemaleMinutes: 15,
      departureGraceMaleMinutes: 0,
      departureGraceFemaleMinutes: 0,
      arrivalGraceLimit12Ar: '09:55 ص',
    },
  },
  flexible: {
    mode: 'flexible',
    systemCode: '3454',
    systemNameAr: 'دوام مرحلة رياض الأطفال - الدوام المرن',
    shortLabelAr: 'الدوام المرن',
    statusAr: 'ساري',
    effectiveFromAr: '08/09/2024',
    regularTitleAr: 'دوام مرحلة رياض الأطفال - الدوام المرن / الدوام الأساسي',
    start24: '06:45',
    end24: '11:35',
    start12Ar: '06:45 ص',
    end12Ar: '11:35 ص',
    flexibleStartMax24: '07:30',
    flexibleStartMax12Ar: '07:30 ص',
    flexibleEndMax24: '12:20',
    flexibleEndMax12Ar: '12:20 م',
    durationMinutes: 4 * 60 + 50,
    durationLabelAr: '4 ساعات و50 دقيقة',
    arrivalGraceMaleMinutes: 0,
    arrivalGraceFemaleMinutes: 0,
    departureGraceMaleMinutes: 0,
    departureGraceFemaleMinutes: 0,
    arrivalGraceLimit24: '07:30',
    arrivalGraceLimit12Ar: '07:30 ص',
    quickPresets24: ['06:45', '07:00', '07:15', '07:30'],
    summaryRuleAr:
      'حضور مرن (06:45 – 07:30 ص) وانصراف بعد 4 ساعات و50 دقيقة (11:35 ص – 12:20 م) بسماحية 0 دقيقة',
    ramadan: {
      titleAr: 'دوام مرحلة رياض الأطفال - الدوام المرن / دوام رمضان',
      start24: '08:30',
      end24: '13:00',
      start12Ar: '08:30 ص',
      end12Ar: '01:00 م',
      durationLabelAr: '4 ساعات و30 دقيقة',
      arrivalGraceMaleMinutes: 0,
      arrivalGraceFemaleMinutes: 0,
      departureGraceMaleMinutes: 0,
      departureGraceFemaleMinutes: 0,
      arrivalGraceLimit12Ar: '08:30 ص',
    },
  },
};

export interface StageGraceScheduleResult {
  stage: SchoolStageType;
  graceConfig: StageFlexibleGraceConfig;
  stageWorkMode?: StageWorkMode;
  primaryWorkMode?: PrimaryStageWorkMode;
  kindergartenSystemCode?: '3094' | '3454';
  primarySystemCode?: '3095' | '3434';
  middleSystemCode?: '3096' | '3435';
  highSystemCode?: '3097' | '3436';
  permissionMode: TeacherPermissionMode;
  arrivalTime24: string;
  arrivalTime12Ar: string;
  arrivalMinutes: number;
  graceStatus: 'within_grace' | 'before_grace' | 'after_grace';
  graceStatusLabelAr: string;
  departureTime24: string;
  departureTime12Ar: string;
  departureMinutes: number;
  presenceWindow: StagePresenceWindowResult;
  isPresenceExempt: boolean;
  exemptionNoteAr?: string;
}

export function calculateStageGraceSchedule(params: {
  stage: SchoolStageType;
  arrivalTime24?: string;
  permissionMode?: TeacherPermissionMode;
  permissionStartTime24?: string;
  reducedHoursReason?: ReducedHoursReason | null;
  reductionMinutes?: number;
  presenceExemptionEnabled?: boolean;
  stageWorkMode?: StageWorkMode;
  primaryWorkMode?: PrimaryStageWorkMode;
}): StageGraceScheduleResult {
  const cfg = STAGE_FLEXIBLE_GRACE_CONFIGS[params.stage];
  const resolvedWorkMode: StageWorkMode | undefined =
    params.stageWorkMode ??
    (params.stage === 'ابتدائي' ? params.primaryWorkMode : undefined);
  const isKindergartenRegular =
    params.stage === 'رياض أطفال' && resolvedWorkMode === 'regular';
  const isPrimaryRegular =
    params.stage === 'ابتدائي' && resolvedWorkMode === 'regular';
  const isMiddleRegular =
    params.stage === 'متوسط' && resolvedWorkMode === 'regular';
  const isHighRegular =
    params.stage === 'ثانوي' && resolvedWorkMode === 'regular';
  const kindergartenRegularCfg = KINDERGARTEN_STAGE_WORK_SYSTEMS.regular;
  const primaryRegularCfg = PRIMARY_STAGE_WORK_SYSTEMS.regular;
  const middleRegularCfg = MIDDLE_STAGE_WORK_SYSTEMS.regular;
  const highRegularCfg = HIGH_STAGE_WORK_SYSTEMS.regular;

  const minStartMin = parseHHMMToMinutes(
    isKindergartenRegular
      ? kindergartenRegularCfg.start24
      : isPrimaryRegular
      ? primaryRegularCfg.start24
      : isMiddleRegular
      ? middleRegularCfg.start24
      : isHighRegular
      ? highRegularCfg.start24
      : cfg.graceStartMin24,
    isHighRegular ? 7 * 60 + 15 : isMiddleRegular ? 7 * 60 : 6 * 60 + 45
  );
  const maxStartMin = parseHHMMToMinutes(
    isKindergartenRegular
      ? kindergartenRegularCfg.arrivalGraceLimit24
      : isPrimaryRegular
      ? primaryRegularCfg.arrivalGraceLimit24
      : isMiddleRegular
      ? middleRegularCfg.arrivalGraceLimit24
      : isHighRegular
      ? highRegularCfg.arrivalGraceLimit24
      : cfg.graceStartMax24,
    isHighRegular
      ? 7 * 60 + 45
      : isKindergartenRegular || isPrimaryRegular
      ? 7 * 60 + 15
      : 7 * 60 + 30
  );
  const officialStartMin = parseHHMMToMinutes(
    STAGE_PRESENCE_CONFIGS[params.stage].officialStart24,
    6 * 60 + 45
  );

  const rawArrival =
    (params.arrivalTime24 || '').trim() ||
    STAGE_PRESENCE_CONFIGS[params.stage].officialStart24;
  const arrivalMinutes = parseHHMMToMinutes(rawArrival, officialStartMin);
  const arrivalTime24 = formatMinutes24(arrivalMinutes);
  const arrivalTime12Ar = formatMinutes12Ar(arrivalMinutes);

  let graceStatus: 'within_grace' | 'before_grace' | 'after_grace' = 'within_grace';
  let graceStatusLabelAr = isKindergartenRegular
    ? 'ضمن سماحية الحضور الرسمية (30 دقيقة حتى 07:15 ص)'
    : isPrimaryRegular
    ? 'ضمن سماحية الحضور الرسمية (30 دقيقة حتى 07:15 ص)'
    : isMiddleRegular
    ? 'ضمن سماحية الحضور الرسمية (30 دقيقة حتى 07:30 ص)'
    : isHighRegular
    ? 'ضمن سماحية الحضور الرسمية (30 دقيقة حتى 07:45 ص)'
    : params.stage === 'رياض أطفال'
    ? 'ضمن نطاق الدوام المرن (06:45 – 07:30 ص · سماحية 0 د)'
    : params.stage === 'ابتدائي'
    ? 'ضمن نطاق الدوام المرن (06:45 – 07:30 ص · سماحية 0 د)'
    : params.stage === 'متوسط'
    ? 'ضمن نطاق الدوام المرن (06:55 – 07:40 ص · سماحية 0 د)'
    : params.stage === 'ثانوي'
    ? 'ضمن نطاق الدوام المرن (07:10 – 07:55 ص · سماحية 0 د)'
    : 'ضمن فترة السماح لبداية الدوام';

  if (arrivalMinutes < minStartMin) {
    graceStatus = 'before_grace';
    graceStatusLabelAr = `حضور مبكر قبل بداية الدوام بـ ${minStartMin - arrivalMinutes} دقيقة`;
  } else if (arrivalMinutes > maxStartMin) {
    graceStatus = 'after_grace';
    graceStatusLabelAr = isKindergartenRegular
      ? `تأخير بعد سماحية الـ 30 دقيقة (07:15 ص) بـ ${arrivalMinutes - maxStartMin} دقيقة`
      : isPrimaryRegular
      ? `تأخير بعد سماحية الـ 30 دقيقة (07:15 ص) بـ ${arrivalMinutes - maxStartMin} دقيقة`
      : isMiddleRegular
      ? `تأخير بعد سماحية الـ 30 دقيقة (07:30 ص) بـ ${arrivalMinutes - maxStartMin} دقيقة`
      : isHighRegular
      ? `تأخير بعد سماحية الـ 30 دقيقة (07:45 ص) بـ ${arrivalMinutes - maxStartMin} دقيقة`
      : `بعد نهاية نطاق الحضور المرن بـ ${arrivalMinutes - maxStartMin} دقيقة`;
  }

  const permissionMode: TeacherPermissionMode =
    params.permissionMode || 'without_permission';
  const permStartMin =
    permissionMode === 'with_permission' && params.permissionStartTime24
      ? parseHHMMToMinutes(params.permissionStartTime24, minStartMin)
      : null;

  // Regular modes have fixed official departure (12:05 KG / 13:15 Primary / 13:40 Middle / 13:55 High); Flexible adds workDurationMinutes
  let departureMinutes: number;
  if (isKindergartenRegular) {
    departureMinutes = parseHHMMToMinutes(kindergartenRegularCfg.end24, 12 * 60 + 5);
  } else if (isPrimaryRegular) {
    departureMinutes = parseHHMMToMinutes(primaryRegularCfg.end24, 13 * 60 + 15);
  } else if (isMiddleRegular) {
    departureMinutes = parseHHMMToMinutes(middleRegularCfg.end24, 13 * 60 + 40);
  } else if (isHighRegular) {
    departureMinutes = parseHHMMToMinutes(highRegularCfg.end24, 13 * 60 + 55);
  } else {
    const effectiveBasisForDismissal =
      permStartMin !== null
        ? Math.max(permStartMin, minStartMin)
        : Math.max(arrivalMinutes, minStartMin);
    departureMinutes = effectiveBasisForDismissal + cfg.workDurationMinutes;
  }

  const departureTime24 = formatMinutes24(departureMinutes);
  const departureTime12Ar = formatMinutes12Ar(departureMinutes);

  const presenceWindow = calculateStagePresenceWindow({
    stage: params.stage,
    permissionMode,
    customArrivalTime24: formatMinutes24(Math.max(arrivalMinutes, minStartMin)),
    permissionStartTime24: params.permissionStartTime24,
    reducedHoursReason: params.reducedHoursReason,
    reductionMinutes: params.reductionMinutes,
    presenceExemptionEnabled: params.presenceExemptionEnabled,
  });

  const resolvedStageMode: StageWorkMode = resolvedWorkMode || 'flexible';

  return {
    stage: params.stage,
    graceConfig: cfg,
    stageWorkMode: resolvedStageMode,
    primaryWorkMode: params.stage === 'ابتدائي' ? resolvedStageMode : undefined,
    kindergartenSystemCode:
      params.stage === 'رياض أطفال'
        ? isKindergartenRegular
          ? '3094'
          : '3454'
        : undefined,
    primarySystemCode:
      params.stage === 'ابتدائي' ? (isPrimaryRegular ? '3095' : '3434') : undefined,
    middleSystemCode:
      params.stage === 'متوسط' ? (isMiddleRegular ? '3096' : '3435') : undefined,
    highSystemCode:
      params.stage === 'ثانوي' ? (isHighRegular ? '3097' : '3436') : undefined,
    permissionMode,
    arrivalTime24,
    arrivalTime12Ar,
    arrivalMinutes,
    graceStatus,
    graceStatusLabelAr,
    departureTime24,
    departureTime12Ar,
    departureMinutes,
    presenceWindow,
    isPresenceExempt: presenceWindow.isPresenceExempt,
    exemptionNoteAr: presenceWindow.exemptionNoteAr,
  };
}

export interface StageFlexibleMinuteRow {
  arrivalTime24: string;
  arrivalTime12Ar: string;
  presenceRange24: string;
  presenceRange12Ar: string;
  departureTime24: string;
  departureTime12Ar: string;
  isOfficialStart?: boolean;
  isGraceBoundary?: boolean;
}

export function getStageFlexibleMinutesTable(stage: SchoolStageType): StageFlexibleMinuteRow[] {
  const cfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stage];
  const officialStart24 = STAGE_PRESENCE_CONFIGS[stage].officialStart24;
  const startMin = parseHHMMToMinutes(cfg.graceStartMin24, 6 * 60 + 45);
  const endMin = parseHHMMToMinutes(cfg.graceStartMax24, 7 * 60 + 30);
  const rows: StageFlexibleMinuteRow[] = [];

  for (let m = startMin; m <= endMin; m++) {
    const arr24 = formatMinutes24(m);
    const arr12 = formatMinutes12Ar(m);
    const presStart = m + 121;
    const presEnd = presStart + 59;
    const depMin = m + cfg.workDurationMinutes;

    rows.push({
      arrivalTime24: arr24,
      arrivalTime12Ar: arr12,
      presenceRange24: `${formatMinutes24(presStart)} - ${formatMinutes24(presEnd)}`,
      presenceRange12Ar: `${formatMinutes12Ar(presStart)} – ${formatMinutes12Ar(presEnd)}`,
      departureTime24: formatMinutes24(depMin),
      departureTime12Ar: formatMinutes12Ar(depMin),
      isOfficialStart: arr24 === officialStart24,
      isGraceBoundary: m === startMin || m === endMin,
    });
  }

  return rows;
}

// ============================================================================
// Reduced Working Hours & Partial Absence Calculator (تخفيف ساعات العمل والتغيب الجزئي)
// ============================================================================

export const REDUCED_HOURS_REASONS: Array<{
  id: ReducedHoursReason;
  labelAr: string;
  defaultReduction: ReducedHoursAmount;
  isPresenceExempt: boolean;
}> = [
  { id: 'none', labelAr: 'دوام اعتيادي (بدون تخفيف)', defaultReduction: 0, isPresenceExempt: false },
  { id: 'maternity', labelAr: 'ساعتين رضاعة / أمومة', defaultReduction: 120, isPresenceExempt: false },
  { id: 'medical', labelAr: 'قرار مجلس طبي / لجنة طبية', defaultReduction: 120, isPresenceExempt: false },
  {
    id: 'disability',
    labelAr: 'تخفيف ذوي الإعاقة (المعاق نفسه — معفي من بصمة التواجد)',
    defaultReduction: 120,
    isPresenceExempt: true,
  },
  {
    id: 'caregiver',
    labelAr: 'تخفيف رعاية معاق / مكلف برعاية معاق (معفي من بصمة التواجد)',
    defaultReduction: 120,
    isPresenceExempt: true,
  },
];

export function formatDurationAr(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} د`;
  if (m === 0) return `${h} س`;
  return `${h} س و ${m} د`;
}

export interface StageReducedScheduleResult {
  stage: SchoolStageType;
  stageTitleAr: string;
  reductionMinutes: ReducedHoursAmount;
  placement: ReducedHoursPlacement;
  placementLabelAr: string;
  reason: ReducedHoursReason;
  reasonLabelAr: string;
  isPresenceExempt: boolean;
  presenceExemptionNoteAr?: string;
  startOffsetMinutes: number;
  endOffsetMinutes: number;
  originalWorkMinutes: number;
  originalWorkLabelAr: string;
  requiredNetMinutes: number;
  requiredNetLabelAr: string;
  adjustedGraceStartMin24: string;
  adjustedGraceStartMax24: string;
  adjustedGraceStartBandAr: string;
  adjustedOfficialStart24: string;
  adjustedOfficialStart12Ar: string;
  adjustedGraceEndMin24: string;
  adjustedGraceEndMax24: string;
  adjustedGraceEndBandAr: string;
  requiredDepartureMin: number;
  requiredDeparture24: string;
  requiredDeparture12Ar: string;
  actualArrival24: string;
  actualArrival12Ar: string;
  actualDeparture24: string;
  actualDeparture12Ar: string;
  presenceWindowStart24: string;
  presenceWindowEnd24: string;
  presenceWindowRange24: string;
  presenceWindowRange12Ar: string;
  presenceWithinShift: boolean;
  morningLateMinutes: number;
  earlyDepartureMinutes: number;
  midDayAbsenceMinutes: number;
  totalPartialAbsenceMinutes: number;
  totalPartialAbsenceLabelAr: string;
  netWorkedMinutes: number;
  netWorkedLabelAr: string;
  attendanceCompliancePct: number;
  complianceStatus: 'compliant' | 'minor_partial_absence' | 'partial_absence_alert';
  complianceLabelAr: string;
}

export function calculateStageReducedScheduleAndAbsence(params: {
  stage: SchoolStageType;
  reductionMinutes: ReducedHoursAmount;
  placement: ReducedHoursPlacement;
  reason?: ReducedHoursReason;
  presenceExemptionEnabled?: boolean;
  actualArrival24?: string;
  actualDeparture24?: string;
  midDayAbsenceMinutes?: number;
  hasMorningPermission?: boolean;
  permissionStartTime24?: string;
}): StageReducedScheduleResult {
  const graceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[params.stage];
  const presenceCfg = STAGE_PRESENCE_CONFIGS[params.stage];

  const baseGraceStartMin = parseHHMMToMinutes(graceCfg.graceStartMin24, 6 * 60 + 45);
  const baseGraceStartMax = parseHHMMToMinutes(graceCfg.graceStartMax24, 7 * 60 + 30);
  const baseOfficialStartMin = parseHHMMToMinutes(presenceCfg.officialStart24, 7 * 60 + 15);
  const baseGraceEndMin = parseHHMMToMinutes(graceCfg.graceEndMin24, 12 * 60 + 45);
  const baseGraceEndMax = parseHHMMToMinutes(graceCfg.graceEndMax24, 13 * 60 + 30);

  const reduction: ReducedHoursAmount = params.reductionMinutes;
  const placement: ReducedHoursPlacement = reduction === 0 ? 'start' : params.placement;

  let startOffsetMinutes = 0;
  let endOffsetMinutes = 0;
  if (reduction > 0) {
    if (placement === 'start') {
      startOffsetMinutes = reduction;
    } else if (placement === 'end') {
      endOffsetMinutes = reduction;
    } else {
      startOffsetMinutes = Math.floor(reduction / 2);
      endOffsetMinutes = reduction - startOffsetMinutes;
    }
  }

  const adjGraceStartMin = baseGraceStartMin + startOffsetMinutes;
  const adjGraceStartMax = baseGraceStartMax + startOffsetMinutes;
  const adjOfficialStartMin = baseOfficialStartMin + startOffsetMinutes;
  const adjGraceEndMin = baseGraceEndMin - endOffsetMinutes;
  const adjGraceEndMax = baseGraceEndMax - endOffsetMinutes;

  const originalWorkMinutes = graceCfg.workDurationMinutes;
  const requiredNetMinutes = Math.max(60, originalWorkMinutes - reduction);

  const defaultArrivalMin = adjOfficialStartMin;
  const actualArrivalMin = params.actualArrival24
    ? parseHHMMToMinutes(params.actualArrival24, defaultArrivalMin)
    : defaultArrivalMin;

  // Effective arrival anchor inside the adjusted grace window
  const effectiveStartBasis = Math.max(actualArrivalMin, adjGraceStartMin);
  const clampedStartForRequiredEnd = Math.min(effectiveStartBasis, adjGraceStartMax);
  const requiredDepartureMin = clampedStartForRequiredEnd + requiredNetMinutes;

  const actualDepartureMin = params.actualDeparture24
    ? parseHHMMToMinutes(params.actualDeparture24, requiredDepartureMin)
    : requiredDepartureMin;

  // Morning late = arrival after the adjusted flexible morning grace end
  const morningLateMinutes = Math.max(0, actualArrivalMin - adjGraceStartMax);
  // Early departure = leaving before required departure time
  const earlyDepartureMinutes = Math.max(0, requiredDepartureMin - actualDepartureMin);
  // Mid-day partial absence / unexcused permission gap
  const midDayAbsenceMinutes = Math.max(0, Math.round(params.midDayAbsenceMinutes || 0));

  const totalPartialAbsenceMinutes =
    morningLateMinutes + earlyDepartureMinutes + midDayAbsenceMinutes;

  // Actual net worked minutes (anchor starts at adjGraceStartMin if arrived early)
  const rawStayedMinutes = Math.max(0, actualDepartureMin - effectiveStartBasis);
  const netWorkedMinutes = Math.max(0, rawStayedMinutes - midDayAbsenceMinutes);

  // Presence proof (+2 hours 1 minute = +121 mins) anchored at permission start or effective arrival
  const presenceAnchorMin =
    params.hasMorningPermission && params.permissionStartTime24
      ? parseHHMMToMinutes(params.permissionStartTime24, effectiveStartBasis)
      : effectiveStartBasis;
  const presenceStartMin = presenceAnchorMin + 121;
  const presenceEndMin = presenceStartMin + 59;
  const presenceWindowStart24 = formatMinutes24(presenceStartMin);
  const presenceWindowEnd24 = formatMinutes24(presenceEndMin);
  const presenceWindowRange24 = `${presenceWindowStart24} - ${presenceWindowEnd24}`;
  const presenceWindowRange12Ar = `${formatMinutes12Ar(presenceStartMin)} – ${formatMinutes12Ar(presenceEndMin)}`;
  const presenceWithinShift = presenceStartMin < requiredDepartureMin;

  const attendanceCompliancePct = Math.min(
    100,
    Math.round((netWorkedMinutes / Math.max(1, requiredNetMinutes)) * 100)
  );

  let complianceStatus: StageReducedScheduleResult['complianceStatus'] = 'compliant';
  let complianceLabelAr = 'مكتمل النصاب اليومي ومطابق';
  if (totalPartialAbsenceMinutes > 30) {
    complianceStatus = 'partial_absence_alert';
    complianceLabelAr = `تغيب جزئي ${totalPartialAbsenceMinutes} دقيقة`;
  } else if (totalPartialAbsenceMinutes > 0) {
    complianceStatus = 'minor_partial_absence';
    complianceLabelAr = `تأخير / تغيب جزئي طفيف (${totalPartialAbsenceMinutes} د)`;
  }

  const placementLabelAr =
    reduction === 0
      ? 'الدوام الاعتيادي الكامل'
      : placement === 'start'
      ? 'تخفيف في أول الدوام'
      : placement === 'end'
      ? 'تخفيف في آخر الدوام'
      : 'تخفيف مقسّم (أول وآخر الدوام)';

  const resolvedReason: ReducedHoursReason =
    params.reason === 'disability' || params.reason === 'caregiver'
      ? params.reason
      : reduction === 0
      ? 'none'
      : params.reason && params.reason !== 'none'
      ? params.reason
      : 'maternity';
  const reasonLabelAr =
    REDUCED_HOURS_REASONS.find((r) => r.id === resolvedReason)?.labelAr || 'تخفيف ساعات العمل';
  const isPresenceExempt = isReducedHoursPresenceExempt(
    resolvedReason,
    reduction,
    params.presenceExemptionEnabled
  );
  const presenceExemptionNoteAr = isPresenceExempt
    ? getReducedHoursPresenceExemptionReasonAr(resolvedReason)
    : undefined;

  return {
    stage: params.stage,
    stageTitleAr: graceCfg.shortTitle,
    reductionMinutes: reduction,
    placement,
    placementLabelAr,
    reason: resolvedReason,
    reasonLabelAr,
    isPresenceExempt,
    presenceExemptionNoteAr,
    startOffsetMinutes,
    endOffsetMinutes,
    originalWorkMinutes,
    originalWorkLabelAr: formatDurationAr(originalWorkMinutes),
    requiredNetMinutes,
    requiredNetLabelAr: formatDurationAr(requiredNetMinutes),
    adjustedGraceStartMin24: formatMinutes24(adjGraceStartMin),
    adjustedGraceStartMax24: formatMinutes24(adjGraceStartMax),
    adjustedGraceStartBandAr: `${formatMinutes12Ar(adjGraceStartMin)} – ${formatMinutes12Ar(adjGraceStartMax)}`,
    adjustedOfficialStart24: formatMinutes24(adjOfficialStartMin),
    adjustedOfficialStart12Ar: formatMinutes12Ar(adjOfficialStartMin),
    adjustedGraceEndMin24: formatMinutes24(adjGraceEndMin),
    adjustedGraceEndMax24: formatMinutes24(adjGraceEndMax),
    adjustedGraceEndBandAr: `${formatMinutes12Ar(adjGraceEndMin)} – ${formatMinutes12Ar(adjGraceEndMax)}`,
    requiredDepartureMin,
    requiredDeparture24: formatMinutes24(requiredDepartureMin),
    requiredDeparture12Ar: formatMinutes12Ar(requiredDepartureMin),
    actualArrival24: formatMinutes24(actualArrivalMin),
    actualArrival12Ar: formatMinutes12Ar(actualArrivalMin),
    actualDeparture24: formatMinutes24(actualDepartureMin),
    actualDeparture12Ar: formatMinutes12Ar(actualDepartureMin),
    presenceWindowStart24,
    presenceWindowEnd24,
    presenceWindowRange24,
    presenceWindowRange12Ar,
    presenceWithinShift,
    morningLateMinutes,
    earlyDepartureMinutes,
    midDayAbsenceMinutes,
    totalPartialAbsenceMinutes,
    totalPartialAbsenceLabelAr: formatDurationAr(totalPartialAbsenceMinutes),
    netWorkedMinutes,
    netWorkedLabelAr: formatDurationAr(netWorkedMinutes),
    attendanceCompliancePct,
    complianceStatus,
    complianceLabelAr,
  };
}

export interface MaxCheckOutCutoffInfo {
  gender: 'female' | 'male';
  genderLabel: string;
  shiftDurationLabel: string;
  maxTime24: '14:45' | '15:00';
  maxTime12Ar: '02:45 م' | '03:00 م';
  maxMinutes: number;
  windowRange12Ar: string;
}

export interface ClampedCheckOutResult {
  clampedTime24: string;
  clampedTime12Ar: string;
  wasClamped: boolean;
  originalTime24: string;
  originalTime12Ar: string;
  maxTime24: '14:45' | '15:00';
  maxTime12Ar: '02:45 م' | '03:00 م';
  clampNoticeAr: string | null;
}

export interface CheckOutQuickPreset {
  label: string;
  value: string;
  desc: string;
  isMaxCutoff?: boolean;
}

/**
 * Official maximum allowed check-out punch deadline per Circular 55:
 * - Female (إناث): 01:15 PM (for 07:00 AM) up to 02:45 PM (14:45)
 * - Male (ذكور): 01:30 PM (for 07:00 AM) up to 03:00 PM (15:00)
 */
export function getMaxCheckOutCutoff(gender: 'female' | 'male'): MaxCheckOutCutoffInfo {
  if (gender === 'female') {
    return {
      gender: 'female',
      genderLabel: 'إناث',
      shiftDurationLabel: '6:15 س',
      maxTime24: '14:45',
      maxTime12Ar: '02:45 م',
      maxMinutes: 14 * 60 + 45,
      windowRange12Ar: '01:15 م – 02:45 م',
    };
  }
  return {
    gender: 'male',
    genderLabel: 'ذكور',
    shiftDurationLabel: '6:30 س',
    maxTime24: '15:00',
    maxTime12Ar: '03:00 م',
    maxMinutes: 15 * 60,
    windowRange12Ar: '01:30 م – 03:00 م',
  };
}

/**
 * Auto-clamp any employee check-out time (HH:MM) to the official gender deadline:
 * - Female: max 14:45 (02:45 م)
 * - Male: max 15:00 (03:00 م)
 */
export function clampCheckOutTimeHHMM(
  rawHHMM: string,
  gender: 'female' | 'male'
): ClampedCheckOutResult {
  const cutoff = getMaxCheckOutCutoff(gender);
  const cleaned = (rawHHMM || '').trim();
  const m = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) {
    return {
      clampedTime24: cutoff.maxTime24,
      clampedTime12Ar: cutoff.maxTime12Ar,
      wasClamped: false,
      originalTime24: cutoff.maxTime24,
      originalTime12Ar: cutoff.maxTime12Ar,
      maxTime24: cutoff.maxTime24,
      maxTime12Ar: cutoff.maxTime12Ar,
      clampNoticeAr: null,
    };
  }

  const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  const totalMin = h * 60 + min;
  const orig24 = formatMinutes24(totalMin);
  const orig12 = formatMinutes12Ar(totalMin, true);

  if (totalMin > cutoff.maxMinutes) {
    return {
      clampedTime24: cutoff.maxTime24,
      clampedTime12Ar: cutoff.maxTime12Ar,
      wasClamped: true,
      originalTime24: orig24,
      originalTime12Ar: orig12,
      maxTime24: cutoff.maxTime24,
      maxTime12Ar: cutoff.maxTime12Ar,
      clampNoticeAr: `تم تقييد الوقت تلقائياً من ${orig12} إلى السقف الرسمي (${cutoff.maxTime12Ar} لفئة ${cutoff.genderLabel}).`,
    };
  }

  return {
    clampedTime24: orig24,
    clampedTime12Ar: orig12,
    wasClamped: false,
    originalTime24: orig24,
    originalTime12Ar: orig12,
    maxTime24: cutoff.maxTime24,
    maxTime12Ar: cutoff.maxTime12Ar,
    clampNoticeAr: null,
  };
}

/**
 * Gender-aware quick presets for Check-Out editing — never offers times beyond the gender cap.
 */
export function getCheckOutQuickPresets(
  gender: 'female' | 'male',
  requiredDeparture24?: string,
  requiredDeparture12?: string
): CheckOutQuickPreset[] {
  const cutoff = getMaxCheckOutCutoff(gender);
  const requiredClamped = requiredDeparture24
    ? clampCheckOutTimeHHMM(requiredDeparture24, gender)
    : null;

  const basePresets: CheckOutQuickPreset[] =
    gender === 'female'
      ? [
          { label: '01:15 م', value: '13:15', desc: 'دوام 07:00 ص' },
          { label: '01:30 م', value: '13:30', desc: 'دوام 07:15 ص' },
          { label: '01:45 م', value: '13:45', desc: 'دوام 07:30 ص' },
          { label: '02:15 م', value: '14:15', desc: 'دوام 08:00 ص' },
          { label: '02:45 م', value: '14:45', desc: 'آخر وقت إناث', isMaxCutoff: true },
        ]
      : [
          { label: '01:30 م', value: '13:30', desc: 'دوام 07:00 ص' },
          { label: '01:45 م', value: '13:45', desc: 'دوام 07:15 ص' },
          { label: '02:00 م', value: '14:00', desc: 'دوام 07:30 ص' },
          { label: '02:30 م', value: '14:30', desc: 'دوام 08:00 ص' },
          { label: '03:00 م', value: '15:00', desc: 'آخر وقت ذكور', isMaxCutoff: true },
        ];

  const merged: CheckOutQuickPreset[] = [];
  if (requiredClamped && requiredClamped.clampedTime24) {
    merged.push({
      label: requiredDeparture12 || requiredClamped.clampedTime12Ar,
      value: requiredClamped.clampedTime24,
      desc: 'الموعد المقرر',
      isMaxCutoff: requiredClamped.clampedTime24 === cutoff.maxTime24,
    });
  }

  for (const preset of basePresets) {
    if (!merged.some((item) => item.value === preset.value)) {
      merged.push(preset);
    }
  }

  return merged.slice(0, 6);
}

export interface MorningCheckInClampResult {
  clampedTime24: string;
  clampedTime12Ar: string;
  wasClamped: boolean;
  originalTime24: string;
  originalTime12Ar: string;
  clampNoticeAr: string | null;
}

/**
 * Enforce that Employee Check-In (بصمة الحضور) is strictly in the Morning (صباحاً / AM: 06:00 – 11:59 ص).
 * - If a user enters an evening time matching 06:00 PM – 11:59 PM (18:00 – 23:59), automatically converts
 *   it to the corresponding morning AM time (06:00 ص – 11:59 ص) with a clear notice.
 * - If an afternoon time (12:00 – 17:59) is entered or captured, clamps to fallbackMorningHHMM (default 08:30 ص).
 */
export function clampMorningCheckInTimeHHMM(
  rawHHMM: string,
  fallbackMorningHHMM: '07:15' | '08:30' | '11:00' = '08:30'
): MorningCheckInClampResult {
  const cleaned = (rawHHMM || '').trim();
  const m = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) {
    const [fh, fm] = fallbackMorningHHMM.split(':').map((n) => parseInt(n, 10));
    const fallback12 = formatMinutes12Ar(fh * 60 + fm, true);
    return {
      clampedTime24: fallbackMorningHHMM,
      clampedTime12Ar: fallback12,
      wasClamped: false,
      originalTime24: fallbackMorningHHMM,
      originalTime12Ar: fallback12,
      clampNoticeAr: null,
    };
  }

  const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  const totalMin = h * 60 + min;
  const orig24 = formatMinutes24(totalMin);
  const orig12 = formatMinutes12Ar(totalMin, true);

  // Strictly before 06:00 AM -> clamp to 06:00 ص
  if (totalMin < 6 * 60) {
    return {
      clampedTime24: '06:00',
      clampedTime12Ar: '06:00 ص',
      wasClamped: true,
      originalTime24: orig24,
      originalTime12Ar: orig12,
      clampNoticeAr: `بصمة الحضور مخصصة للفترة الصباحية؛ تم ضبط الوقت تلقائياً إلى 06:00 ص.`,
    };
  }

  // Valid morning AM window (06:00 ص – 11:59 ص)
  if (totalMin < 12 * 60) {
    return {
      clampedTime24: orig24,
      clampedTime12Ar: orig12,
      wasClamped: false,
      originalTime24: orig24,
      originalTime12Ar: orig12,
      clampNoticeAr: null,
    };
  }

  // 18:00 – 23:59 (6:00 PM – 11:59 PM) -> auto-convert to equivalent AM hour (06:00 – 11:59 ص)
  if (h >= 18) {
    const morningTotalMin = (h - 12) * 60 + min;
    const morning24 = formatMinutes24(morningTotalMin);
    const morning12 = formatMinutes12Ar(morningTotalMin, true);
    return {
      clampedTime24: morning24,
      clampedTime12Ar: morning12,
      wasClamped: true,
      originalTime24: orig24,
      originalTime12Ar: orig12,
      clampNoticeAr: `بصمة الحضور تكون صباحاً فقط؛ تم تحويل الوقت تلقائياً من ${orig12} إلى ${morning12}.`,
    };
  }

  // 12:00 – 17:59 (Afternoon PM) -> clamp to official morning fallback (08:30 ص / 11:00 ص)
  const [fh, fm] = fallbackMorningHHMM.split(':').map((n) => parseInt(n, 10));
  const fallback12 = formatMinutes12Ar(fh * 60 + fm, true);
  return {
    clampedTime24: fallbackMorningHHMM,
    clampedTime12Ar: fallback12,
    wasClamped: true,
    originalTime24: orig24,
    originalTime12Ar: orig12,
    clampNoticeAr: `بصمة الحضور تكون صباحاً فقط (ص)؛ تم ضبط الوقت تلقائياً إلى ${fallback12}.`,
  };
}

export interface PresenceWindowClampResult {
  startTime24: string;
  endTime24: string;
  startTime12Ar: string;
  endTime12Ar: string;
  windowRange24: string;
  durationMinutes: number;
  wasClamped: boolean;
  clampNoticeAr: string | null;
}

/**
 * Clamp and validate explicit Presence Proof (بصمة التواجد) Start & End times:
 * - Official Start ceiling: 10:01 ص (earliest 08:01 ص, i.e., 06:00 + 2:01)
 * - Official End ceiling:   11:00 ص (must always be strictly after Start)
 */
export function clampPresenceWindowTimes(
  rawStartHHMM: string,
  rawEndHHMM: string,
  options?: { syncEndToStart?: boolean }
): PresenceWindowClampResult {
  const MIN_START_MIN = 8 * 60 + 1; // 08:01 ص
  const MAX_START_MIN = 10 * 60 + 1; // 10:01 ص
  const MAX_END_MIN = 11 * 60; // 11:00 ص

  const parseHHMM = (raw: string, fallback: number): number => {
    const cleaned = (raw || '').trim();
    const m = cleaned.match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return fallback;
    const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
    const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
    return h * 60 + min;
  };

  const origStartMin = parseHHMM(rawStartHHMM, 9 * 60 + 16);
  const origEndMin = parseHHMM(rawEndHHMM, Math.min(origStartMin + 59, MAX_END_MIN));

  const notices: string[] = [];
  let startMin = origStartMin;
  let wasClamped = false;

  if (startMin < MIN_START_MIN) {
    startMin = MIN_START_MIN;
    wasClamped = true;
    notices.push('بداية التواجد لا تسبق 08:01 ص؛ تم الضبط تلقائياً إلى 08:01 ص.');
  } else if (startMin > MAX_START_MIN) {
    startMin = MAX_START_MIN;
    wasClamped = true;
    notices.push('الحد الأقصى لبداية بصمة التواجد هو 10:01 ص؛ تم التقييد تلقائياً.');
  }

  let endMin = options?.syncEndToStart
    ? Math.min(startMin + 59, MAX_END_MIN)
    : origEndMin;

  if (!options?.syncEndToStart) {
    if (endMin > MAX_END_MIN) {
      endMin = MAX_END_MIN;
      wasClamped = true;
      notices.push('الحد الأقصى لنهاية بصمة التواجد هو 11:00 ص؛ تم التقييد تلقائياً.');
    }
    if (endMin <= startMin) {
      endMin = Math.min(startMin + 59, MAX_END_MIN);
      wasClamped = true;
      notices.push(
        `يجب أن يكون وقت النهاية بعد البداية؛ تم ضبط النهاية إلى ${formatMinutes12Ar(endMin, true)}.`
      );
    }
  }

  const startTime24 = formatMinutes24(startMin);
  const endTime24 = formatMinutes24(endMin);
  const startTime12Ar = formatMinutes12Ar(startMin, true);
  const endTime12Ar = formatMinutes12Ar(endMin, true);

  return {
    startTime24,
    endTime24,
    startTime12Ar,
    endTime12Ar,
    windowRange24: `${startTime24} - ${endTime24}`,
    durationMinutes: Math.max(1, endMin - startMin + 1),
    wasClamped,
    clampNoticeAr: notices.length > 0 ? notices.join(' ') : null,
  };
}

export interface TeacherStagePermissionExemptionEvaluation {
  stage: SchoolStageType;
  stageWorkMode: StageWorkMode;
  isValidRange: boolean;
  durationMinutes: number;
  durationHoursRounded: number;
  startTime24: string;
  endTime24: string;
  presenceWindowStart24: string;
  presenceWindowEnd24: string;
  presenceWindowRange24: string;
  presenceWindowRange12Ar: string;
  effectiveAnchorTime24: string;
  effectiveAnchorTime12Ar: string;
  requiredDepartureTime24: string;
  requiredDepartureTime12Ar: string;
  isExemptFromPresence: boolean;
  isPartialOverlap: boolean;
  availablePresenceSlotsAr: string[];
  exemptionBasis:
    | 'morning_permission_coverage'
    | 'morning_arrival_in_window'
    | 'midday_full_coverage'
    | 'evening_full_coverage'
    | 'none';
  verdictShortAr: string;
  statusLabelAr: string;
  reasonAr: string;
}

/**
 * Evaluate automatic Presence Proof (+2:01 for 60 mins) exemption for Teachers across all 4 stages
 * in both Regular (العادي) and Flexible (المرن) work systems:
 * - رياض الأطفال: عادي (06:45 - 07:15) / مرن (06:45 - 07:30)
 * - المرحلة الابتدائية: عادي (06:45 - 07:15) / مرن (06:45 - 07:30)
 * - المرحلة المتوسطة: عادي (07:00 - 07:30) / مرن (06:55 - 07:40)
 * - المرحلة الثانوية: عادي (07:15 - 07:45) / مرن (07:10 - 07:55)
 */
export function evaluateTeacherStagePermissionExemption(params: {
  stage: SchoolStageType;
  type: 'morning' | 'midday' | 'evening';
  startTime24: string;
  endTime24: string;
  arrivalTime24?: string | null;
  stageWorkMode?: StageWorkMode;
}): TeacherStagePermissionExemptionEvaluation {
  const cfg = STAGE_FLEXIBLE_GRACE_CONFIGS[params.stage];
  const resolvedMode: StageWorkMode = params.stageWorkMode || 'flexible';
  const isRegular = resolvedMode === 'regular';

  const regularCfg =
    params.stage === 'رياض أطفال'
      ? KINDERGARTEN_STAGE_WORK_SYSTEMS.regular
      : params.stage === 'ابتدائي'
      ? PRIMARY_STAGE_WORK_SYSTEMS.regular
      : params.stage === 'متوسط'
      ? MIDDLE_STAGE_WORK_SYSTEMS.regular
      : HIGH_STAGE_WORK_SYSTEMS.regular;

  const stageGraceMin = parseHHMMToMinutes(
    isRegular ? regularCfg.start24 : cfg.graceStartMin24,
    6 * 60 + 45
  );
  const stageGraceMax = parseHHMMToMinutes(
    isRegular ? regularCfg.arrivalGraceLimit24 : cfg.graceStartMax24,
    7 * 60 + 30
  );
  const maxPresenceStartMin = Math.min(stageGraceMax + 121, 10 * 60 + 1);
  const maxPresenceEndMin = Math.min(maxPresenceStartMin + 59, 11 * 60);

  const startMin = parseHHMMToMinutes(params.startTime24, stageGraceMin);
  const endMin = parseHHMMToMinutes(params.endTime24, stageGraceMin + 120);
  const start24 = formatMinutes24(startMin);
  const end24 = formatMinutes24(endMin);
  const diffMin = endMin - startMin;
  const isValidRange = diffMin > 0;
  const durationHoursRounded = isValidRange ? Math.round((diffMin / 60) * 100) / 100 : 0;

  const regularEndMin = parseHHMMToMinutes(regularCfg.end24, 13 * 60 + 15);
  const computeDepartureMin = (anchorMin: number): number => {
    if (isRegular) return regularEndMin;
    return Math.max(anchorMin, stageGraceMin) + cfg.workDurationMinutes;
  };

  if (params.type === 'morning') {
    const effectiveBase = Math.max(startMin, stageGraceMin);
    const winStartMin = Math.min(effectiveBase + 121, maxPresenceStartMin);
    const winEndMin = Math.min(winStartMin + 59, maxPresenceEndMin);
    const winStart24 = formatMinutes24(winStartMin);
    const winEnd24 = formatMinutes24(winEndMin);
    const range24 = `${winStart24} - ${winEnd24}`;
    const range12Ar = `${formatMinutes12Ar(winStartMin)} – ${formatMinutes12Ar(winEndMin)}`;
    const anchor24 = formatMinutes24(effectiveBase);
    const anchor12Ar = formatMinutes12Ar(effectiveBase);
    const depMin = computeDepartureMin(effectiveBase);
    const dep24 = formatMinutes24(depMin);
    const dep12Ar = formatMinutes12Ar(depMin);

    if (!isValidRange) {
      return {
        stage: params.stage,
        stageWorkMode: resolvedMode,
        isValidRange: false,
        durationMinutes: 0,
        durationHoursRounded: 0,
        startTime24: start24,
        endTime24: end24,
        presenceWindowStart24: winStart24,
        presenceWindowEnd24: winEnd24,
        presenceWindowRange24: range24,
        presenceWindowRange12Ar: range12Ar,
        effectiveAnchorTime24: anchor24,
        effectiveAnchorTime12Ar: anchor12Ar,
        requiredDepartureTime24: dep24,
        requiredDepartureTime12Ar: dep12Ar,
        isExemptFromPresence: false,
        isPartialOverlap: false,
        availablePresenceSlotsAr: [],
        exemptionBasis: 'none',
        verdictShortAr: 'وقت غير صالح',
        statusLabelAr: 'وقت غير صالح',
        reasonAr: 'يجب أن يكون وقت نهاية الاستئذان بعد وقت البداية.',
      };
    }

    const arrivalMin =
      params.arrivalTime24 && params.arrivalTime24.trim()
        ? parseHHMMToMinutes(params.arrivalTime24, -1)
        : -1;
    const permCoversWindow = endMin >= winStartMin;
    const arrivalCoversWindow = arrivalMin >= 0 && arrivalMin >= winStartMin;

    if (permCoversWindow) {
      return {
        stage: params.stage,
        stageWorkMode: resolvedMode,
        isValidRange: true,
        durationMinutes: diffMin,
        durationHoursRounded,
        startTime24: start24,
        endTime24: end24,
        presenceWindowStart24: winStart24,
        presenceWindowEnd24: winEnd24,
        presenceWindowRange24: range24,
        presenceWindowRange12Ar: range12Ar,
        effectiveAnchorTime24: anchor24,
        effectiveAnchorTime12Ar: anchor12Ar,
        requiredDepartureTime24: dep24,
        requiredDepartureTime12Ar: dep12Ar,
        isExemptFromPresence: true,
        isPartialOverlap: false,
        availablePresenceSlotsAr: [],
        exemptionBasis: 'morning_permission_coverage',
        verdictShortAr: 'معفي من بصمة التواجد ✓',
        statusLabelAr: 'معفي من بصمة التواجد تلقائياً ✓',
        reasonAr: `استئذان بداية الدوام (${formatMinutes12Ar(startMin)} – ${formatMinutes12Ar(
          endMin
        )}) لمرحلة ${cfg.shortTitle} يمتد حتى/خلال فترة التواجد (${range12Ar}) — غير مطالب ببصمة التواجد.`,
      };
    }

    if (arrivalCoversWindow) {
      return {
        stage: params.stage,
        stageWorkMode: resolvedMode,
        isValidRange: true,
        durationMinutes: diffMin,
        durationHoursRounded,
        startTime24: start24,
        endTime24: end24,
        presenceWindowStart24: winStart24,
        presenceWindowEnd24: winEnd24,
        presenceWindowRange24: range24,
        presenceWindowRange12Ar: range12Ar,
        effectiveAnchorTime24: anchor24,
        effectiveAnchorTime12Ar: anchor12Ar,
        requiredDepartureTime24: dep24,
        requiredDepartureTime12Ar: dep12Ar,
        isExemptFromPresence: true,
        isPartialOverlap: false,
        availablePresenceSlotsAr: [],
        exemptionBasis: 'morning_arrival_in_window',
        verdictShortAr: 'معفي من بصمة التواجد ✓',
        statusLabelAr: 'معفي من بصمة التواجد تلقائياً ✓',
        reasonAr: `بصمة الحضور (${formatMinutes12Ar(
          arrivalMin
        )}) وقعت ضمن أو بعد بداية فترة التواجد (${range12Ar}) لمرحلة ${cfg.shortTitle} — غير مطالب ببصمة التواجد.`,
      };
    }

    return {
      stage: params.stage,
      stageWorkMode: resolvedMode,
      isValidRange: true,
      durationMinutes: diffMin,
      durationHoursRounded,
      startTime24: start24,
      endTime24: end24,
      presenceWindowStart24: winStart24,
      presenceWindowEnd24: winEnd24,
      presenceWindowRange24: range24,
      presenceWindowRange12Ar: range12Ar,
      effectiveAnchorTime24: anchor24,
      effectiveAnchorTime12Ar: anchor12Ar,
      requiredDepartureTime24: dep24,
      requiredDepartureTime12Ar: dep12Ar,
      isExemptFromPresence: false,
      isPartialOverlap: false,
      availablePresenceSlotsAr: [`النافذة الكاملة: ${range12Ar} (60 دقيقة)`],
      exemptionBasis: 'none',
      verdictShortAr: 'مطلوب بصمة التواجد',
      statusLabelAr: 'مطلوب بصمة تواجد خلال الفترة',
      reasonAr: `انتهى الاستئذان الصباحي (${formatMinutes12Ar(
        endMin
      )}) قبل فتح نافذة التواجد (${range12Ar}) لمرحلة ${
        cfg.shortTitle
      } — لذا يلزم إثبات التواجد خلال النافذة ما لم تقع بصمة الحضور الفعلية الساعة ${formatMinutes12Ar(
        winStartMin
      )} أو بعدها.`,
    };
  }

  // Midday or Evening permission: anchor to recorded arrival or stage official start
  const defaultBasis = isRegular
    ? regularCfg.start24
    : STAGE_PRESENCE_CONFIGS[params.stage].officialStart24;
  const arrivalMin = parseHHMMToMinutes(params.arrivalTime24 || defaultBasis, stageGraceMin);
  const effectiveArrival = Math.max(arrivalMin, stageGraceMin);
  const winStartMin = Math.min(effectiveArrival + 121, maxPresenceStartMin);
  const winEndMin = Math.min(winStartMin + 59, maxPresenceEndMin);
  const winStart24 = formatMinutes24(winStartMin);
  const winEnd24 = formatMinutes24(winEndMin);
  const range24 = `${winStart24} - ${winEnd24}`;
  const range12Ar = `${formatMinutes12Ar(winStartMin)} – ${formatMinutes12Ar(winEndMin)}`;
  const anchor24 = formatMinutes24(effectiveArrival);
  const anchor12Ar = formatMinutes12Ar(effectiveArrival);
  const depMin = computeDepartureMin(effectiveArrival);
  const dep24 = formatMinutes24(depMin);
  const dep12Ar = formatMinutes12Ar(depMin);

  if (!isValidRange) {
    return {
      stage: params.stage,
      stageWorkMode: resolvedMode,
      isValidRange: false,
      durationMinutes: 0,
      durationHoursRounded: 0,
      startTime24: start24,
      endTime24: end24,
      presenceWindowStart24: winStart24,
      presenceWindowEnd24: winEnd24,
      presenceWindowRange24: range24,
      presenceWindowRange12Ar: range12Ar,
      effectiveAnchorTime24: anchor24,
      effectiveAnchorTime12Ar: anchor12Ar,
      requiredDepartureTime24: dep24,
      requiredDepartureTime12Ar: dep12Ar,
      isExemptFromPresence: false,
      isPartialOverlap: false,
      availablePresenceSlotsAr: [],
      exemptionBasis: 'none',
      verdictShortAr: 'وقت غير صالح',
      statusLabelAr: 'وقت غير صالح',
      reasonAr: 'يجب أن يكون وقت نهاية الاستئذان بعد وقت البداية.',
    };
  }

  // Full coverage of the 60-minute presence window grants automatic exemption (midday OR short-day evening)
  if (startMin <= winStartMin && endMin >= winEndMin) {
    const isEveningCover = params.type === 'evening';
    return {
      stage: params.stage,
      stageWorkMode: resolvedMode,
      isValidRange: true,
      durationMinutes: diffMin,
      durationHoursRounded,
      startTime24: start24,
      endTime24: end24,
      presenceWindowStart24: winStart24,
      presenceWindowEnd24: winEnd24,
      presenceWindowRange24: range24,
      presenceWindowRange12Ar: range12Ar,
      effectiveAnchorTime24: anchor24,
      effectiveAnchorTime12Ar: anchor12Ar,
      requiredDepartureTime24: dep24,
      requiredDepartureTime12Ar: dep12Ar,
      isExemptFromPresence: true,
      isPartialOverlap: false,
      availablePresenceSlotsAr: [],
      exemptionBasis: isEveningCover ? 'evening_full_coverage' : 'midday_full_coverage',
      verdictShortAr: 'معفي من بصمة التواجد ✓',
      statusLabelAr: 'معفي من بصمة التواجد تلقائياً ✓',
      reasonAr: isEveningCover
        ? `استئذان نهاية الدوام (${formatMinutes12Ar(startMin)} – ${formatMinutes12Ar(
            endMin
          )}) يغطي كامل نافذة التواجد (${range12Ar}) لمرحلة ${cfg.shortTitle} — معفي تلقائياً.`
        : `استئذان أثناء الدوام (${formatMinutes12Ar(startMin)} – ${formatMinutes12Ar(
            endMin
          )}) يغطي كامل نافذة التواجد (${range12Ar}) — غير مطالب ببصمة التواجد.`,
    };
  }

  // Check for partial overlap with the presence window so we show exact remaining open slots
  const hasOverlap = startMin <= winEndMin && endMin >= winStartMin;
  const availableSlots: string[] = [];
  if (hasOverlap) {
    if (startMin > winStartMin) {
      const beforeEnd = Math.min(winEndMin, startMin - 1);
      if (beforeEnd >= winStartMin) {
        const mins = beforeEnd - winStartMin + 1;
        availableSlots.push(
          `قبل الخروج للاستئذان: ${formatMinutes12Ar(winStartMin)} – ${formatMinutes12Ar(
            beforeEnd
          )} (${mins} د)`
        );
      }
    }
    if (endMin < winEndMin) {
      const afterStart = Math.max(winStartMin, endMin + 1);
      if (afterStart <= winEndMin) {
        const mins = winEndMin - afterStart + 1;
        availableSlots.push(
          `بعد العودة من الاستئذان: ${formatMinutes12Ar(afterStart)} – ${formatMinutes12Ar(
            winEndMin
          )} (${mins} د)`
        );
      }
    }
  } else {
    availableSlots.push(`النافذة الكاملة: ${range12Ar} (60 دقيقة)`);
  }

  const partialSuffix =
    hasOverlap && availableSlots.length > 0
      ? ` — تداخل جزئي فقط؛ يجب التبصيم في الجزء المتبقي (${availableSlots.join(' أو ')}).`
      : '';

  return {
    stage: params.stage,
    stageWorkMode: resolvedMode,
    isValidRange: true,
    durationMinutes: diffMin,
    durationHoursRounded,
    startTime24: start24,
    endTime24: end24,
    presenceWindowStart24: winStart24,
    presenceWindowEnd24: winEnd24,
    presenceWindowRange24: range24,
    presenceWindowRange12Ar: range12Ar,
    effectiveAnchorTime24: anchor24,
    effectiveAnchorTime12Ar: anchor12Ar,
    requiredDepartureTime24: dep24,
    requiredDepartureTime12Ar: dep12Ar,
    isExemptFromPresence: false,
    isPartialOverlap: hasOverlap,
    availablePresenceSlotsAr: availableSlots,
    exemptionBasis: 'none',
    verdictShortAr: 'مطلوب بصمة التواجد',
    statusLabelAr: hasOverlap
      ? 'مطلوب بصمة التواجد (تغطية جزئية لا تعفي)'
      : params.type === 'evening'
      ? 'مطلوب بصمة التواجد (استئذان نهاية الدوام)'
      : 'مطلوب بصمة التواجد (خارج وقت الاستئذان)',
    reasonAr:
      params.type === 'evening'
        ? `تبقى نافذة بصمة التواجد (${range12Ar}) مطلوبة لمرحلة ${cfg.shortTitle}${
            partialSuffix || ' لأن الاستئذان يقع بعد فترة التواجد.'
          }`
        : `يلزم إثبات التواجد خلال (${range12Ar}) لأن الاستئذان (${formatMinutes12Ar(
            startMin
          )} – ${formatMinutes12Ar(endMin)}) لا يغطي كامل الـ 60 دقيقة${partialSuffix}`,
  };
}







