/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import type {
  ExcellentWorkCategoryId,
  PresenceAttendanceRecord,
  TeacherStagePunchRecord,
  TeacherStageWorkPermissionRecord,
  UserProfile,
} from '../types.ts';
import { escapeHtml } from './printAndPdfHelper.ts';

export type AttendanceSheetDayCategory =
  | 'actual_work'
  | 'official_mission'
  | 'sick_leave'
  | 'unexcused_absence'
  | 'annual_or_special_leave'
  | 'weekend_or_holiday'
  | 'incomplete_punch';

export type StrictDayVerdict =
  | 'counted_actual'
  | 'counted_mission'
  | 'excluded_weekend'
  | 'excluded_official_holiday'
  | 'excluded_single_punch'
  | 'excluded_sick_leave'
  | 'excluded_absence'
  | 'excluded_other_leave';

export interface ExtractedAttendanceDay {
  id: string;
  date: string;
  dayNameAr: string;
  checkIn: string;
  presenceTime: string;
  checkOut: string;
  category: AttendanceSheetDayCategory;
  statusText: string;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  notes: string;
}

export interface EvaluatedAttendanceDay extends ExtractedAttendanceDay {
  verdict: StrictDayVerdict;
  verdictLabelAr: string;
  holidayNameAr?: string;
  holidaySource?: 'kuwait_calendar' | 'custom_user' | 'sheet_label';
  isCountedActual: boolean;
}

export interface CustomHolidayEntry {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD (same as startDate for single day)
  label: string;
}

export interface AttendanceSheetMeta {
  employeeName: string;
  civilId: string;
  periodLabel: string;
  sourceDepartment: string;
  sheetSummaryNotes: string;
  sourceNames: string[];
  analyzedAt: string;
}

export interface ActualDaysTargetRule {
  id: ExcellentWorkCategoryId | 'admin_csc';
  label: string;
  shortLabel: string;
  requiredDays: number;
  excellentCategoryId?: ExcellentWorkCategoryId;
}

export const ACTUAL_DAYS_TARGET_RULES: ActualDaysTargetRule[] = [
  {
    id: 'kindergarten',
    label: 'رياض الأطفال (128 يوماً)',
    shortLabel: 'رياض الأطفال',
    requiredDays: 128,
    excellentCategoryId: 'kindergarten',
  },
  {
    id: 'primary_intermediate',
    label: 'الابتدائية والمتوسطة (131 يوماً)',
    shortLabel: 'الابتدائي والمتوسط',
    requiredDays: 131,
    excellentCategoryId: 'primary_intermediate',
  },
  {
    id: 'secondary',
    label: 'المرحلة الثانوية (141 يوماً)',
    shortLabel: 'الثانوي',
    requiredDays: 141,
    excellentCategoryId: 'secondary',
  },
  {
    id: 'technical_supervisor',
    label: 'الموجهون الفنيون (144 يوماً)',
    shortLabel: 'الموجهون الفنيون',
    requiredDays: 144,
    excellentCategoryId: 'technical_supervisor',
  },
  {
    id: 'admin_csc',
    label: 'الإداريون / الخدمة المدنية (180 يوماً)',
    shortLabel: 'الإداريون (180)',
    requiredDays: 180,
  },
];

export const CATEGORY_LABELS_AR: Record<AttendanceSheetDayCategory, string> = {
  actual_work: 'دوام فعلي',
  official_mission: 'مهمة رسمية / دورة',
  sick_leave: 'إجازة مرضية',
  unexcused_absence: 'غياب / انقطاع',
  annual_or_special_leave: 'إجازة دورية / خاصة',
  weekend_or_holiday: 'عطلة أسبوعية / رسمية',
  incomplete_punch: 'بصمة ناقصة',
};

export const VERDICT_LABELS_AR: Record<StrictDayVerdict, string> = {
  counted_actual: 'محتسب — دوام فعلي (الأحد–الخميس · بصمتان)',
  counted_mission: 'محتسب — مهمة رسمية',
  excluded_weekend: 'مستبعد — عطلة نهاية الأسبوع (جمعة/سبت)',
  excluded_official_holiday: 'مستبعد — عطلة رسمية',
  excluded_single_punch: 'مستبعد نهائياً — بصمة واحدة فقط',
  excluded_sick_leave: 'مستبعد — إجازة مرضية',
  excluded_absence: 'مستبعد — غياب / انقطاع',
  excluded_other_leave: 'مستبعد — إجازة دورية / خاصة',
};

/**
 * Authoritative Kuwait Official Public Holidays Calendar (Fixed MM-DD + Official Islamic Holidays 2024–2027)
 */
const KUWAIT_FIXED_ANNUAL_HOLIDAYS: Record<string, string> = {
  '01-01': 'رأس السنة الميلادية',
  '02-25': 'العيد الوطني للعاصمة',
  '02-26': 'يوم التحرير للعاصمة',
};

export const KUWAIT_OFFICIAL_HOLIDAYS_BY_DATE: Record<string, string> = {
  // 2024
  '2024-02-08': 'ذكرى الإسراء والمعراج',
  '2024-04-09': 'عطلة عيد الفطر السعيد',
  '2024-04-10': 'عيد الفطر السعيد',
  '2024-04-11': 'عيد الفطر السعيد',
  '2024-04-12': 'عيد الفطر السعيد',
  '2024-06-15': 'وقفة عرفة',
  '2024-06-16': 'عيد الأضحى المبارك',
  '2024-06-17': 'عيد الأضحى المبارك',
  '2024-06-18': 'عيد الأضحى المبارك',
  '2024-07-07': 'رأس السنة الهجرية',
  '2024-09-15': 'المولد النبوي الشريف',
  // 2025
  '2025-01-27': 'ذكرى الإسراء والمعراج',
  '2025-01-30': 'عطلة الإسراء والمعراج (ترحيل رسمي)',
  '2025-03-30': 'عيد الفطر السعيد',
  '2025-03-31': 'عيد الفطر السعيد',
  '2025-04-01': 'عيد الفطر السعيد',
  '2025-04-02': 'عيد الفطر السعيد (يوم راحة)',
  '2025-06-05': 'وقفة عرفة',
  '2025-06-06': 'عيد الأضحى المبارك',
  '2025-06-07': 'عيد الأضحى المبارك',
  '2025-06-08': 'عيد الأضحى المبارك',
  '2025-06-09': 'عيد الأضحى المبارك (يوم بديل)',
  '2025-06-26': 'رأس السنة الهجرية',
  '2025-09-04': 'المولد النبوي الشريف',
  // 2026
  '2026-01-16': 'ذكرى الإسراء والمعراج',
  '2026-01-18': 'عطلة الإسراء والمعراج (يوم بديل)',
  '2026-03-20': 'عيد الفطر السعيد',
  '2026-03-21': 'عيد الفطر السعيد',
  '2026-03-22': 'عيد الفطر السعيد',
  '2026-03-23': 'عيد الفطر السعيد (يوم بديل)',
  '2026-05-26': 'وقفة عرفة',
  '2026-05-27': 'عيد الأضحى المبارك',
  '2026-05-28': 'عيد الأضحى المبارك',
  '2026-05-29': 'عيد الأضحى المبارك',
  '2026-06-16': 'رأس السنة الهجرية',
  '2026-06-17': 'رأس السنة الهجرية',
  '2026-08-25': 'المولد النبوي الشريف',
  '2026-08-26': 'المولد النبوي الشريف',
  // 2027
  '2027-01-05': 'ذكرى الإسراء والمعراج',
  '2027-03-09': 'عيد الفطر السعيد',
  '2027-03-10': 'عيد الفطر السعيد',
  '2027-03-11': 'عيد الفطر السعيد',
  '2027-05-15': 'وقفة عرفة',
  '2027-05-16': 'عيد الأضحى المبارك',
  '2027-05-17': 'عيد الأضحى المبارك',
  '2027-05-18': 'عيد الأضحى المبارك',
  '2027-06-06': 'رأس السنة الهجرية',
  '2027-08-15': 'المولد النبوي الشريف',
};

export interface AttendanceSheetActualDaysSummary {
  totalRows: number;
  actualWorkDays: number;
  officialMissionDays: number;
  sickLeaveDays: number;
  unexcusedAbsenceDays: number;
  annualOrSpecialLeaveDays: number;
  excludedWeekendDays: number;
  excludedOfficialHolidayDays: number;
  excludedKuwaitCalendarHolidays: number;
  excludedCustomHolidays: number;
  excludedSheetHolidays: number;
  excludedSinglePunchDays: number;
  totalExcludedNonWorkingDays: number;
  countedActualDays: number;
  totalDeductedLeaveDays: number;
  totalLateMinutes: number;
  totalEarlyLeaveMinutes: number;
  totalPartialAbsenceMinutes: number;
  partialAbsenceEquivalentDays: number;
  netActualDays: number;
  totalWorkableDaysInSheet: number;
  attendanceCompliancePct: number;
  evaluatedDays: EvaluatedAttendanceDay[];
}

export interface SavedAttendanceSheetSession {
  meta: AttendanceSheetMeta;
  days: ExtractedAttendanceDay[];
  customHolidays: CustomHolidayEntry[];
  targetRuleId: ActualDaysTargetRule['id'];
  countMissionsWithoutPunchAsActual: boolean;
  deductPartialAbsenceEquivalent: boolean;
}

const SHEET_SESSION_KEY_PREFIX = 'masari_attendance_sheet_actual_days_v2_';
const LEGACY_SESSION_KEY_PREFIX = 'masari_attendance_sheet_actual_days_v1_';

const ARABIC_DIGITS_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizeArabicDigits(input: string): string {
  return String(input || '').replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_DIGITS_MAP[ch] || ch);
}

export function normalizeSheetDateKey(rawDate: string): string {
  const clean = normalizeArabicDigits(rawDate).trim();
  const ymd = clean.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  }
  const dmy = clean.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  const dmyShort = clean.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})\b/);
  if (dmyShort) {
    return `20${dmyShort[3]}-${dmyShort[2].padStart(2, '0')}-${dmyShort[1].padStart(2, '0')}`;
  }
  return clean;
}

export function getDayOfWeekFromDateKey(dateKey: string): number | null {
  const m = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (isNaN(dt.getTime())) return null;
  return dt.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
}

export function getArabicWeekdayFromDate(dateKey: string): string {
  const m = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('ar-KW', { weekday: 'long' });
}

export function isValidPunchTime(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const clean = normalizeArabicDigits(String(raw)).trim();
  if (!clean || clean === '—' || clean === '-' || clean === '--:--' || clean === '00:00') {
    return false;
  }
  return /\b\d{1,2}:\d{2}\b/.test(clean);
}

export function formatMinutesCompactAr(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe === 0) return '0 د';
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} د`;
  return m > 0 ? `${h} س ${m} د` : `${h} س`;
}

export function expandCustomHolidaysToMap(
  entries: CustomHolidayEntry[]
): Map<string, string> {
  const map = new Map<string, string>();
  for (const entry of entries) {
    const startKey = normalizeSheetDateKey(entry.startDate);
    const endKey = normalizeSheetDateKey(entry.endDate || entry.startDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startKey)) continue;
    const label = entry.label.trim() || 'عطلة رسمية مخصصة';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(endKey) || endKey <= startKey) {
      map.set(startKey, label);
      continue;
    }

    const [sy, sm, sd] = startKey.split('-').map(Number);
    const [ey, em, ed] = endKey.split('-').map(Number);
    const cursor = new Date(sy, sm - 1, sd);
    const endDate = new Date(ey, em - 1, ed);
    let safety = 0;
    while (cursor <= endDate && safety < 90) {
      const k = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(cursor.getDate()).padStart(2, '0')}`;
      map.set(k, label);
      cursor.setDate(cursor.getDate() + 1);
      safety += 1;
    }
  }
  return map;
}

export function matchOfficialHoliday(
  dateKey: string,
  customMap: Map<string, string>,
  rowCategory: AttendanceSheetDayCategory,
  statusAndNotes: string
): { nameAr: string; source: 'kuwait_calendar' | 'custom_user' | 'sheet_label' } | null {
  // 1. User custom official holidays
  if (customMap.has(dateKey)) {
    return { nameAr: customMap.get(dateKey)!, source: 'custom_user' };
  }

  // 2. Built-in Kuwait official public holidays (fixed MM-DD + Islamic calendar 2024–2027)
  if (KUWAIT_OFFICIAL_HOLIDAYS_BY_DATE[dateKey]) {
    return {
      nameAr: KUWAIT_OFFICIAL_HOLIDAYS_BY_DATE[dateKey],
      source: 'kuwait_calendar',
    };
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    const mmdd = dateKey.slice(5);
    if (KUWAIT_FIXED_ANNUAL_HOLIDAYS[mmdd]) {
      return {
        nameAr: KUWAIT_FIXED_ANNUAL_HOLIDAYS[mmdd],
        source: 'kuwait_calendar',
      };
    }
  }

  // 3. Explicit official holiday wording inside the sheet itself
  const lower = statusAndNotes.toLowerCase();
  const isOfficialHolidayKeyword =
    /عطلة رسمية|عطل رسمية|إجازة رسمية|اجازة رسمية|العيد الوطني|يوم التحرير|عيد الفطر|عيد الأضحى|عيد الاضحى|رأس السنة|راس السنة|الإسراء والمعراج|المولد النبوي|عطلة الربيع|إجازة منتصف|يوم راحة|public holiday|official holiday|national day/i.test(
      lower
    );

  if (isOfficialHolidayKeyword) {
    return { nameAr: 'عطلة رسمية (واردة بالكشف)', source: 'sheet_label' };
  }

  // If the sheet marked a Sun–Thu weekday as weekend_or_holiday, treat it as an official holiday
  if (rowCategory === 'weekend_or_holiday') {
    return { nameAr: 'عطلة رسمية (واردة بالكشف)', source: 'sheet_label' };
  }

  return null;
}

/**
 * Deterministic Kuwait MOE/CSC strict evaluator per attendance day:
 * 1. Friday / Saturday -> ALWAYS excluded_weekend
 * 2. Official Kuwait / Sheet / Custom Holiday -> ALWAYS excluded_official_holiday
 * 3. Sick / Absence / Annual-Special Leave -> excluded accordingly
 * 4. Sunday–Thursday MUST have BOTH checkIn AND checkOut to count as actual_work;
 *    single-punch days are PERMANENTLY excluded_single_punch.
 */
export function evaluateAttendanceDayStrict(
  row: ExtractedAttendanceDay,
  customHolidaysMap: Map<string, string>,
  countMissionsWithoutPunchAsActual = false
): EvaluatedAttendanceDay {
  const normDate = normalizeSheetDateKey(row.date);
  const dow = getDayOfWeekFromDateKey(normDate);
  const weekdayAr = row.dayNameAr || getArabicWeekdayFromDate(normDate);
  const combinedText = `${weekdayAr} ${row.statusText || ''} ${row.notes || ''}`;

  // Layer 1: Strict Weekend Exclusion (Friday = 5, Saturday = 6)
  const isWeekendByDate = dow === 5 || dow === 6;
  const isWeekendByLabel =
    dow === null &&
    /الجمعة|جمعة|السبت|سبت|نهاية الأسبوع|نهاية الاسبوع|عطلة أسبوعية|weekend/i.test(combinedText);

  if (isWeekendByDate || isWeekendByLabel) {
    return {
      ...row,
      date: normDate || row.date,
      dayNameAr: weekdayAr,
      verdict: 'excluded_weekend',
      verdictLabelAr: VERDICT_LABELS_AR.excluded_weekend,
      isCountedActual: false,
    };
  }

  // Layer 2: Strict Official Holiday Exclusion (Custom + Kuwait Calendar + Sheet Text)
  const holidayMatch = matchOfficialHoliday(
    normDate,
    customHolidaysMap,
    row.category,
    combinedText
  );
  if (holidayMatch) {
    return {
      ...row,
      date: normDate || row.date,
      dayNameAr: weekdayAr,
      verdict: 'excluded_official_holiday',
      verdictLabelAr: `مستبعد — ${holidayMatch.nameAr}`,
      holidayNameAr: holidayMatch.nameAr,
      holidaySource: holidayMatch.source,
      isCountedActual: false,
    };
  }

  // Layer 3: Leaves & Unexcused Absence
  if (row.category === 'sick_leave') {
    return {
      ...row,
      date: normDate || row.date,
      dayNameAr: weekdayAr,
      verdict: 'excluded_sick_leave',
      verdictLabelAr: VERDICT_LABELS_AR.excluded_sick_leave,
      isCountedActual: false,
    };
  }
  if (row.category === 'unexcused_absence') {
    return {
      ...row,
      date: normDate || row.date,
      dayNameAr: weekdayAr,
      verdict: 'excluded_absence',
      verdictLabelAr: VERDICT_LABELS_AR.excluded_absence,
      isCountedActual: false,
    };
  }
  if (row.category === 'annual_or_special_leave') {
    return {
      ...row,
      date: normDate || row.date,
      dayNameAr: weekdayAr,
      verdict: 'excluded_other_leave',
      verdictLabelAr: VERDICT_LABELS_AR.excluded_other_leave,
      isCountedActual: false,
    };
  }

  // Layer 4: Strict Sunday–Thursday Dual-Punch Requirement (Check-In + Check-Out)
  const hasIn = isValidPunchTime(row.checkIn);
  const hasOut = isValidPunchTime(row.checkOut);

  if (hasIn && hasOut) {
    return {
      ...row,
      date: normDate || row.date,
      dayNameAr: weekdayAr,
      verdict: 'counted_actual',
      verdictLabelAr: VERDICT_LABELS_AR.counted_actual,
      isCountedActual: true,
    };
  }

  // Optional Official Mission without punches (only if user explicitly enables it)
  if (row.category === 'official_mission' && countMissionsWithoutPunchAsActual) {
    return {
      ...row,
      date: normDate || row.date,
      dayNameAr: weekdayAr,
      verdict: 'counted_mission',
      verdictLabelAr: VERDICT_LABELS_AR.counted_mission,
      isCountedActual: true,
    };
  }

  // Single punch (or incomplete punch) on a weekday -> PERMANENTLY EXCLUDED
  if (hasIn !== hasOut || row.category === 'incomplete_punch') {
    return {
      ...row,
      date: normDate || row.date,
      dayNameAr: weekdayAr,
      verdict: 'excluded_single_punch',
      verdictLabelAr: VERDICT_LABELS_AR.excluded_single_punch,
      isCountedActual: false,
    };
  }

  // Weekday with neither punch and not an approved mission -> treated as excluded single/missing punch or absence
  return {
    ...row,
    date: normDate || row.date,
    dayNameAr: weekdayAr,
    verdict: 'excluded_single_punch',
    verdictLabelAr: 'مستبعد نهائياً — عدم اكتمال بصمتي الحضور والانصراف',
    isCountedActual: false,
  };
}

export function loadSavedSheetSession(userId?: string): SavedAttendanceSheetSession | null {
  try {
    const key = `${SHEET_SESSION_KEY_PREFIX}${userId || 'default'}`;
    const raw = localStorage.getItem(key) || localStorage.getItem(`${LEGACY_SESSION_KEY_PREFIX}${userId || 'default'}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.days)) return null;
    return {
      meta: parsed.meta,
      days: parsed.days,
      customHolidays: Array.isArray(parsed.customHolidays) ? parsed.customHolidays : [],
      targetRuleId: parsed.targetRuleId || 'primary_intermediate',
      countMissionsWithoutPunchAsActual: Boolean(parsed.countMissionsWithoutPunchAsActual),
      deductPartialAbsenceEquivalent: Boolean(parsed.deductPartialAbsenceEquivalent),
    };
  } catch {
    return null;
  }
}

export function saveSheetSession(
  userId: string | undefined,
  session: SavedAttendanceSheetSession
): void {
  try {
    const key = `${SHEET_SESSION_KEY_PREFIX}${userId || 'default'}`;
    localStorage.setItem(key, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSheetSession(userId?: string): void {
  try {
    localStorage.removeItem(`${SHEET_SESSION_KEY_PREFIX}${userId || 'default'}`);
    localStorage.removeItem(`${LEGACY_SESSION_KEY_PREFIX}${userId || 'default'}`);
  } catch {
    // Ignore
  }
}

export function mergeExtractedAttendanceDays(
  existing: ExtractedAttendanceDay[],
  incoming: ExtractedAttendanceDay[],
  replaceExisting = false
): ExtractedAttendanceDay[] {
  const map = new Map<string, ExtractedAttendanceDay>();

  const scoreRow = (r: ExtractedAttendanceDay): number => {
    let score = 0;
    if (isValidPunchTime(r.checkIn)) score += 3;
    if (isValidPunchTime(r.checkOut)) score += 3;
    if (r.presenceTime) score += 1;
    if (r.statusText) score += 1;
    return score;
  };

  const upsert = (row: ExtractedAttendanceDay) => {
    const normDate = normalizeSheetDateKey(row.date);
    const key = normDate || row.id;
    const enriched: ExtractedAttendanceDay = {
      ...row,
      date: normDate || row.date,
      dayNameAr: row.dayNameAr || getArabicWeekdayFromDate(normDate),
    };
    const prev = map.get(key);
    if (!prev || scoreRow(enriched) >= scoreRow(prev)) {
      map.set(key, enriched);
    }
  };

  if (!replaceExisting) {
    existing.forEach(upsert);
  }
  incoming.forEach(upsert);

  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function computeActualDaysSummary(
  days: ExtractedAttendanceDay[],
  options?: {
    customHolidays?: CustomHolidayEntry[];
    countMissionsWithoutPunchAsActual?: boolean;
    deductPartialAbsenceEquivalent?: boolean;
  }
): AttendanceSheetActualDaysSummary {
  const customMap = expandCustomHolidaysToMap(options?.customHolidays || []);
  const countMissionsWithoutPunchAsActual = options?.countMissionsWithoutPunchAsActual ?? false;
  const deductPartialAbsenceEquivalent = options?.deductPartialAbsenceEquivalent ?? false;

  let actualWorkDays = 0;
  let officialMissionDays = 0;
  let sickLeaveDays = 0;
  let unexcusedAbsenceDays = 0;
  let annualOrSpecialLeaveDays = 0;
  let excludedWeekendDays = 0;
  let excludedOfficialHolidayDays = 0;
  let excludedKuwaitCalendarHolidays = 0;
  let excludedCustomHolidays = 0;
  let excludedSheetHolidays = 0;
  let excludedSinglePunchDays = 0;
  let totalLateMinutes = 0;
  let totalEarlyLeaveMinutes = 0;

  const evaluatedDays: EvaluatedAttendanceDay[] = days.map((row) => {
    const evaluated = evaluateAttendanceDayStrict(
      row,
      customMap,
      countMissionsWithoutPunchAsActual
    );

    // Only sum late/early minutes on non-weekend, non-holiday days
    if (
      evaluated.verdict !== 'excluded_weekend' &&
      evaluated.verdict !== 'excluded_official_holiday'
    ) {
      totalLateMinutes += Math.max(0, Math.round(Number(row.lateMinutes) || 0));
      totalEarlyLeaveMinutes += Math.max(0, Math.round(Number(row.earlyLeaveMinutes) || 0));
    }

    switch (evaluated.verdict) {
      case 'counted_actual':
        actualWorkDays += 1;
        break;
      case 'counted_mission':
        officialMissionDays += 1;
        break;
      case 'excluded_weekend':
        excludedWeekendDays += 1;
        break;
      case 'excluded_official_holiday':
        excludedOfficialHolidayDays += 1;
        if (evaluated.holidaySource === 'kuwait_calendar') excludedKuwaitCalendarHolidays += 1;
        else if (evaluated.holidaySource === 'custom_user') excludedCustomHolidays += 1;
        else excludedSheetHolidays += 1;
        break;
      case 'excluded_single_punch':
        excludedSinglePunchDays += 1;
        break;
      case 'excluded_sick_leave':
        sickLeaveDays += 1;
        break;
      case 'excluded_absence':
        unexcusedAbsenceDays += 1;
        break;
      case 'excluded_other_leave':
        annualOrSpecialLeaveDays += 1;
        break;
    }

    return evaluated;
  });

  const countedActualDays = actualWorkDays + officialMissionDays;
  const totalExcludedNonWorkingDays =
    excludedWeekendDays + excludedOfficialHolidayDays + excludedSinglePunchDays;
  const totalDeductedLeaveDays =
    sickLeaveDays + unexcusedAbsenceDays + annualOrSpecialLeaveDays + excludedSinglePunchDays;

  const totalPartialAbsenceMinutes = totalLateMinutes + totalEarlyLeaveMinutes;
  const partialAbsenceEquivalentDays =
    Math.round((totalPartialAbsenceMinutes / 420) * 100) / 100;

  const netActualDays = Math.max(
    0,
    Math.round(
      (countedActualDays - (deductPartialAbsenceEquivalent ? partialAbsenceEquivalentDays : 0)) *
        100
    ) / 100
  );

  // Total scheduled workdays in sheet (excluding weekends & official public holidays)
  const totalWorkableDaysInSheet =
    actualWorkDays +
    officialMissionDays +
    sickLeaveDays +
    unexcusedAbsenceDays +
    annualOrSpecialLeaveDays +
    excludedSinglePunchDays;

  const attendanceCompliancePct =
    totalWorkableDaysInSheet > 0
      ? Math.min(100, Math.round((countedActualDays / totalWorkableDaysInSheet) * 100))
      : 0;

  return {
    totalRows: days.length,
    actualWorkDays,
    officialMissionDays,
    sickLeaveDays,
    unexcusedAbsenceDays,
    annualOrSpecialLeaveDays,
    excludedWeekendDays,
    excludedOfficialHolidayDays,
    excludedKuwaitCalendarHolidays,
    excludedCustomHolidays,
    excludedSheetHolidays,
    excludedSinglePunchDays,
    totalExcludedNonWorkingDays,
    countedActualDays,
    totalDeductedLeaveDays,
    totalLateMinutes,
    totalEarlyLeaveMinutes,
    totalPartialAbsenceMinutes,
    partialAbsenceEquivalentDays,
    netActualDays,
    totalWorkableDaysInSheet,
    attendanceCompliancePct,
    evaluatedDays,
  };
}

function classifyArabicStatusLine(
  text: string,
  hasCheckIn: boolean,
  hasCheckOut: boolean,
  dateKey: string
): { category: AttendanceSheetDayCategory; statusText: string } {
  const lower = text.toLowerCase();

  const dow = getDayOfWeekFromDateKey(dateKey);
  if (dow === 5 || dow === 6) {
    return { category: 'weekend_or_holiday', statusText: 'عطلة نهاية الأسبوع' };
  }

  if (
    /عطلة رسمية|إجازة رسمية|اجازة رسمية|العيد الوطني|التحرير|عيد الفطر|عيد الأضحى|عطلة الربيع|عطلة|نهاية الأسبوع|جمعة|سبت|weekend|holiday/i.test(
      lower
    )
  ) {
    return { category: 'weekend_or_holiday', statusText: 'عطلة رسمية / أسبوعية' };
  }

  if (/مرضي|مرضية|طبي|طبية|مستشفى|عيادة|مجلس طبي|sick/i.test(lower)) {
    return { category: 'sick_leave', statusText: 'إجازة مرضية' };
  }

  if (
    /مهمة رسمية|دورة تدريبية|دورة|تكليف|ندب|ورشة|كنترول|مراقبة|mission|training/i.test(lower)
  ) {
    return { category: 'official_mission', statusText: 'مهمة رسمية / دورة' };
  }

  if (
    /دورية|خاصة|طارئة|وضع|أمومة|امومة|مرافقة|رعاية أسرة|حج|عدة|تفرغ|إجازة|اجازة|annual|leave/i.test(
      lower
    )
  ) {
    return { category: 'annual_or_special_leave', statusText: 'إجازة دورية / خاصة' };
  }

  if (/غياب|غائب|انقطاع|منقطع|absent|unexcused/i.test(lower)) {
    return { category: 'unexcused_absence', statusText: 'غياب / انقطاع' };
  }

  if (hasCheckIn && hasCheckOut) {
    return { category: 'actual_work', statusText: 'دوام فعلي مكتمل (حضور + انصراف)' };
  }

  if (hasCheckIn !== hasOutSafe(hasCheckOut)) {
    return { category: 'incomplete_punch', statusText: 'بصمة واحدة فقط (مستبعدة)' };
  }

  return { category: 'unexcused_absence', statusText: 'بدون بصمة' };
}

function hasOutSafe(val: boolean): boolean {
  return Boolean(val);
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseAttendanceSheetCsvOrText(rawInput: string): {
  days: ExtractedAttendanceDay[];
  periodLabel: string;
} {
  const normalized = normalizeArabicDigits(rawInput || '').replace(/^\uFEFF/, '');
  const lines = normalized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { days: [], periodLabel: '' };
  }

  const firstLine = lines[0];
  const delimiter = firstLine.includes('\t')
    ? '\t'
    : firstLine.includes(',')
    ? ','
    : firstLine.includes(';')
    ? ';'
    : null;

  const extracted: ExtractedAttendanceDay[] = [];
  const dateRegex = /(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})/;
  const timeRegex = /\b(\d{1,2}:\d{2})(?:\s*(?:ص|م|AM|PM|am|pm))?\b/g;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const dateMatch = line.match(dateRegex);
    if (!dateMatch) continue;

    const normDate = normalizeSheetDateKey(dateMatch[1]);
    const cols = delimiter ? splitCsvLine(line, delimiter) : [line];

    const timesFound: string[] = [];
    let m: RegExpExecArray | null;
    timeRegex.lastIndex = 0;
    while ((m = timeRegex.exec(line)) !== null) {
      timesFound.push(m[1]);
    }

    let checkIn = '';
    let presenceTime = '';
    let checkOut = '';
    if (timesFound.length === 1) {
      const hour = parseInt(timesFound[0].split(':')[0], 10);
      if (hour >= 11) {
        checkOut = timesFound[0];
      } else {
        checkIn = timesFound[0];
      }
    } else if (timesFound.length === 2) {
      checkIn = timesFound[0];
      checkOut = timesFound[1];
    } else if (timesFound.length >= 3) {
      checkIn = timesFound[0];
      presenceTime = timesFound[1];
      checkOut = timesFound[timesFound.length - 1];
    }

    let lateMinutes = 0;
    let earlyLeaveMinutes = 0;
    const lateMatch = line.match(/(?:تأخير|تاخير|late)[^\d]{0,12}(\d{1,3})/i);
    if (lateMatch) lateMinutes = Math.min(480, parseInt(lateMatch[1], 10) || 0);
    const earlyMatch = line.match(/(?:مبكر|early)[^\d]{0,12}(\d{1,3})/i);
    if (earlyMatch) earlyLeaveMinutes = Math.min(480, parseInt(earlyMatch[1], 10) || 0);

    if (delimiter && cols.length >= 9) {
      const colLate = parseInt(cols[6], 10);
      const colEarly = parseInt(cols[7], 10);
      if (!isNaN(colLate) && colLate >= 0) lateMinutes = colLate;
      if (!isNaN(colEarly) && colEarly >= 0) earlyLeaveMinutes = colEarly;
    }

    const classified = classifyArabicStatusLine(
      line,
      isValidPunchTime(checkIn),
      isValidPunchTime(checkOut),
      normDate
    );

    const lastColStatus =
      delimiter && cols.length >= 3 ? cols[cols.length - 1].replace(/^"|"$/g, '').trim() : '';

    extracted.push({
      id: `local_day_${idx}_${normDate}`,
      date: normDate,
      dayNameAr: getArabicWeekdayFromDate(normDate),
      checkIn,
      presenceTime,
      checkOut,
      category: classified.category,
      statusText:
        lastColStatus && lastColStatus.length <= 45 && !dateRegex.test(lastColStatus)
          ? lastColStatus
          : classified.statusText,
      lateMinutes,
      earlyLeaveMinutes,
      notes: '',
    });
  }

  const deduped = mergeExtractedAttendanceDays([], extracted, true);
  const periodLabel =
    deduped.length > 0
      ? deduped.length === 1
        ? deduped[0].date
        : `من ${deduped[0].date} إلى ${deduped[deduped.length - 1].date}`
      : '';

  return { days: deduped, periodLabel };
}

export function buildDaysFromSavedAppPunches(params: {
  teacherPunches: TeacherStagePunchRecord[];
  teacherPermissions: TeacherStageWorkPermissionRecord[];
  ministryPunches: PresenceAttendanceRecord[];
}): { days: ExtractedAttendanceDay[]; periodLabel: string } {
  const byDate = new Map<string, ExtractedAttendanceDay>();

  for (const p of params.teacherPunches) {
    const dateKey = normalizeSheetDateKey(p.dateKey);
    if (!dateKey) continue;
    if (!byDate.has(dateKey)) {
      byDate.set(dateKey, {
        id: `app_teacher_${dateKey}`,
        date: dateKey,
        dayNameAr: getArabicWeekdayFromDate(dateKey),
        checkIn: '',
        presenceTime: '',
        checkOut: '',
        category: 'actual_work',
        statusText: `سجل بصمة (${p.stage})`,
        lateMinutes: 0,
        earlyLeaveMinutes: 0,
        notes: '',
      });
    }
    const row = byDate.get(dateKey)!;
    if (p.punchType === 'check_in') row.checkIn = p.time24;
    if (p.punchType === 'presence') {
      row.presenceTime =
        p.isPresenceExempt || p.method === 'auto_exempt' ? 'معفي تلقائياً' : p.time24;
    }
    if (p.punchType === 'check_out') row.checkOut = p.time24;
    if (p.notes) {
      const lateM = p.notes.match(/تأخير\s*(\d+)/);
      if (lateM) row.lateMinutes = Math.max(row.lateMinutes, parseInt(lateM[1], 10) || 0);
      const earlyM = p.notes.match(/مبكر.*?(\d+)/);
      if (earlyM) {
        row.earlyLeaveMinutes = Math.max(row.earlyLeaveMinutes, parseInt(earlyM[1], 10) || 0);
      }
    }
  }

  for (const perm of params.teacherPermissions) {
    const dateKey = normalizeSheetDateKey(perm.dateKey);
    const row = byDate.get(dateKey);
    if (row) {
      row.notes = `استئذان (${perm.startTime24} – ${perm.endTime24})`;
    }
  }

  for (const rec of params.ministryPunches) {
    const rawDateSource = rec.timestamp ? rec.timestamp.slice(0, 10) : rec.dateFormatted || '';
    const dateKey = normalizeSheetDateKey(rawDateSource);
    if (!dateKey) continue;
    if (!byDate.has(dateKey)) {
      byDate.set(dateKey, {
        id: `app_ministry_${dateKey}`,
        date: dateKey,
        dayNameAr: getArabicWeekdayFromDate(dateKey),
        checkIn: '',
        presenceTime: '',
        checkOut: '',
        category: 'actual_work',
        statusText: 'سجل البصمة الرسمية',
        lateMinutes: 0,
        earlyLeaveMinutes: 0,
        notes: '',
      });
    }
    const row = byDate.get(dateKey)!;
    const tMatch = normalizeArabicDigits(rec.timeFormatted || '').match(/(\d{1,2}:\d{2})/);
    const hhmm = tMatch ? tMatch[1] : '';
    if (rec.punchType === 'check_in' && !row.checkIn) row.checkIn = hhmm;
    if (rec.punchType === 'presence' && !row.presenceTime) row.presenceTime = hhmm || 'مثبت';
    if (rec.punchType === 'check_out' && !row.checkOut) row.checkOut = hhmm;
  }

  const days = Array.from(byDate.values())
    .map((r) => {
      const hasIn = isValidPunchTime(r.checkIn);
      const hasOut = isValidPunchTime(r.checkOut);
      if (hasIn && hasOut) {
        return { ...r, category: 'actual_work' as AttendanceSheetDayCategory };
      }
      return {
        ...r,
        category: 'incomplete_punch' as AttendanceSheetDayCategory,
        statusText: 'بصمة واحدة فقط (مستبعدة تلقائياً)',
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const periodLabel =
    days.length > 0
      ? days.length === 1
        ? days[0].date
        : `من ${days[0].date} إلى ${days[days.length - 1].date}`
      : '';

  return { days, periodLabel };
}

export async function prepareFileForSheetUpload(
  file: File
): Promise<{ name: string; mimeType: string; base64Data: string }> {
  const mime = (file.type || '').toLowerCase();

  if (mime === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        resolve(res.replace(/^data:[^;]+;base64,/i, ''));
      };
      reader.onerror = () => reject(new Error('تعذر قراءة ملف PDF.'));
      reader.readAsDataURL(file);
    });
    return {
      name: file.name,
      mimeType: 'application/pdf',
      base64Data,
    };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة المرفقة.'));
    reader.readAsDataURL(file);
  });

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر معالجة الصورة.'));
      el.src = dataUrl;
    });

    const maxDim = 1800;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const compressed = canvas.toDataURL('image/jpeg', 0.88);
      return {
        name: file.name,
        mimeType: 'image/jpeg',
        base64Data: compressed.replace(/^data:[^;]+;base64,/i, ''),
      };
    }
  } catch {
    // Fallback to original base64
  }

  return {
    name: file.name,
    mimeType: mime || 'image/jpeg',
    base64Data: dataUrl.replace(/^data:[^;]+;base64,/i, ''),
  };
}

export function buildActualDaysWhatsAppReport(params: {
  userName?: string;
  meta: AttendanceSheetMeta;
  summary: AttendanceSheetActualDaysSummary;
  rule: ActualDaysTargetRule;
}): string {
  const { userName, meta, summary, rule } = params;
  const diff = Math.round((summary.netActualDays - rule.requiredDays) * 100) / 100;
  const statusLine =
    diff >= 0
      ? `مستحق (فائض +${diff} يوماً عن النصاب)`
      : `دون النصاب المطلوب بـ ${Math.abs(diff)} يوماً`;

  return [
    'العاصمة | خلاصة الأيام الفعلية من كشف الحضور والانصراف',
    `الاسم: ${meta.employeeName || userName || 'موظف / معلم'}`,
    meta.periodLabel ? `الفترة: ${meta.periodLabel}` : '',
    `القاعدة المعتمدة: الأحد – الخميس فقط · بوجود بصمتي الحضور والانصراف معاً · استبعاد العطل الرسمية والبصمة الناقصة`,
    `الفئة المرجعية: ${rule.label}`,
    `صافي الأيام الفعلية المحتسبة: ${summary.netActualDays} يوماً`,
    `المستبعدات التلقائية: جمعة/سبت (${summary.excludedWeekendDays}) · عطل رسمية (${summary.excludedOfficialHolidayDays}) · بصمة ناقصة (${summary.excludedSinglePunchDays})`,
    `الإجازات والغياب: مرضية (${summary.sickLeaveDays}) · غياب (${summary.unexcusedAbsenceDays}) · إجازات أخرى (${summary.annualOrSpecialLeaveDays})`,
    `التغيب الجزئي: ${summary.totalPartialAbsenceMinutes} دقيقة (يعادل ${summary.partialAbsenceEquivalentDays} يوم)`,
    `النتيجة: ${statusLine}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function downloadActualDaysAuditCsv(params: {
  meta: AttendanceSheetMeta;
  summary: AttendanceSheetActualDaysSummary;
  rule: ActualDaysTargetRule;
  activeUser?: UserProfile | null;
}): void {
  const { meta, summary, rule, activeUser } = params;
  const headers = [
    'التاريخ',
    'اليوم',
    'الحضور',
    'الانصراف',
    'نتيجة الاحتساب الصارم',
    'الحالة بالكشف',
    'تأخير (دقيقة)',
    'انصراف مبكر (دقيقة)',
    'ملاحظات',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = summary.evaluatedDays.map((d) => [
    d.date,
    d.dayNameAr || '—',
    d.checkIn || '—',
    d.checkOut || '—',
    d.verdictLabelAr,
    d.statusText || '—',
    d.lateMinutes,
    d.earlyLeaveMinutes,
    d.notes || '',
  ]);

  const lines = [
    [
      'تقرير حساب الأيام الفعلية (الأحد–الخميس · حضور + انصراف · دون عطل رسمية)',
      meta.employeeName || activeUser?.name || '',
      meta.periodLabel || '',
      rule.label,
    ],
    [
      `صافي الأيام الفعلية: ${summary.netActualDays}`,
      `مستبعد جمعة/سبت: ${summary.excludedWeekendDays}`,
      `مستبعد عطل رسمية: ${summary.excludedOfficialHolidayDays}`,
      `مستبعد بصمة ناقصة: ${summary.excludedSinglePunchDays}`,
      `مرضية: ${summary.sickLeaveDays}`,
      `غياب: ${summary.unexcusedAbsenceDays}`,
      `إجازات أخرى: ${summary.annualOrSpecialLeaveDays}`,
    ],
    [],
    headers,
    ...rows,
  ]
    .map((r) => r.map(escapeCsv).join(','))
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + lines], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `الأيام-الفعلية-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadActualDaysAuditPdf(params: {
  meta: AttendanceSheetMeta;
  summary: AttendanceSheetActualDaysSummary;
  rule: ActualDaysTargetRule;
  activeUser?: UserProfile | null;
}): Promise<void> {
  const { meta, summary, rule, activeUser } = params;
  const diff = Math.round((summary.netActualDays - rule.requiredDays) * 100) / 100;

  const container = document.createElement('div');
  container.dir = 'rtl';
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.background = '#ffffff';
  container.style.color = '#0f172a';
  container.style.padding = '28px';
  container.style.fontFamily = "'Cairo', 'Tajawal', 'Segoe UI', sans-serif";

  const rowsHtml = summary.evaluatedDays
    .map((d) => {
      const bg = d.isCountedActual
        ? '#ffffff'
        : d.verdict === 'excluded_weekend' || d.verdict === 'excluded_official_holiday'
        ? '#f8fafc'
        : d.verdict === 'excluded_single_punch'
        ? '#fff7ed'
        : '#fff1f2';
      const verdictColor = d.isCountedActual
        ? '#047857'
        : d.verdict === 'excluded_weekend' || d.verdict === 'excluded_official_holiday'
        ? '#64748b'
        : '#be123c';
      return `
        <tr style="background:${bg};border-bottom:1px solid #e2e8f0;">
          <td style="padding:6px 8px;font-family:monospace;font-weight:700;white-space:nowrap;">${escapeHtml(d.date)}</td>
          <td style="padding:6px 8px;white-space:nowrap;">${escapeHtml(d.dayNameAr || '—')}</td>
          <td style="padding:6px 8px;font-family:monospace;">${escapeHtml(d.checkIn || '—')}</td>
          <td style="padding:6px 8px;font-family:monospace;">${escapeHtml(d.checkOut || '—')}</td>
          <td style="padding:6px 8px;font-weight:700;color:${verdictColor};">${escapeHtml(d.verdictLabelAr)}</td>
          <td style="padding:6px 8px;font-family:monospace;text-align:center;">${d.lateMinutes + d.earlyLeaveMinutes} د</td>
        </tr>
      `;
    })
    .join('');

  container.innerHTML = `
    <div style="border-bottom:2px solid #0f172a;padding-bottom:14px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-start;">
      <div>
        <div style="font-size:11px;color:#64748b;font-weight:700;">العاصمة</div>
        <h1 style="margin:4px 0 0;font-size:18px;font-weight:800;color:#0f172a;">تقرير حساب الأيام الفعلية من كشف الحضور والانصراف</h1>
        <div style="margin-top:6px;font-size:11px;color:#334155;">
          الاسم: <strong>${escapeHtml(meta.employeeName || activeUser?.name || '—')}</strong>
          · المدني: <strong style="font-family:monospace;">${escapeHtml(meta.civilId || activeUser?.civilId || '—')}</strong>
        </div>
        <div style="margin-top:4px;font-size:10px;color:#047857;font-weight:700;">
          ضابط الاحتساب: أيام الأحد إلى الخميس فقط بوجود بصمتي الحضور والانصراف معاً (استبعاد العطل الرسمية والجمعة والسبت والبصمة الناقصة)
        </div>
      </div>
      <div style="text-align:left;font-size:11px;color:#475569;">
        <div>الفترة: <strong>${escapeHtml(meta.periodLabel || 'كشف مقروء')}</strong></div>
        <div>الفئة: <strong>${escapeHtml(rule.shortLabel)} (${rule.requiredDays} يوماً)</strong></div>
        <div>تاريخ التقرير: <strong style="font-family:monospace;">${new Date().toISOString().slice(0, 10)}</strong></div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px;">
      <div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px;">
        <div style="font-size:10px;color:#64748b;">صافي الأيام الفعلية</div>
        <div style="font-size:20px;font-weight:900;font-family:monospace;color:#047857;margin-top:4px;">${summary.netActualDays} يوم</div>
        <div style="font-size:10px;color:${diff >= 0 ? '#047857' : '#be123c'};font-weight:700;">${diff >= 0 ? `فائض +${diff}` : `نقص ${diff}`} عن النصاب</div>
      </div>
      <div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px;">
        <div style="font-size:10px;color:#64748b;">المستبعدات التلقائية</div>
        <div style="font-size:20px;font-weight:900;font-family:monospace;color:#334155;margin-top:4px;">${summary.totalExcludedNonWorkingDays} يوم</div>
        <div style="font-size:10px;color:#64748b;">جمعة/سبت ${summary.excludedWeekendDays} · رسمية ${summary.excludedOfficialHolidayDays} · ناقصة ${summary.excludedSinglePunchDays}</div>
      </div>
      <div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px;">
        <div style="font-size:10px;color:#64748b;">الإجازات والغياب</div>
        <div style="font-size:20px;font-weight:900;font-family:monospace;color:#be123c;margin-top:4px;">${summary.sickLeaveDays + summary.unexcusedAbsenceDays + summary.annualOrSpecialLeaveDays} يوم</div>
        <div style="font-size:10px;color:#64748b;">مرضية ${summary.sickLeaveDays} · غياب ${summary.unexcusedAbsenceDays} · أخرى ${summary.annualOrSpecialLeaveDays}</div>
      </div>
      <div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px;">
        <div style="font-size:10px;color:#64748b;">التغيب الجزئي</div>
        <div style="font-size:20px;font-weight:900;font-family:monospace;color:#0f172a;margin-top:4px;">${summary.totalPartialAbsenceMinutes} د</div>
        <div style="font-size:10px;color:#64748b;">يعادل ${summary.partialAbsenceEquivalentDays} يوم</div>
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:10.5px;text-align:right;border:1px solid #cbd5e1;">
      <thead>
        <tr style="background:#0f172a;color:#ffffff;">
          <th style="padding:7px 8px;">التاريخ</th>
          <th style="padding:7px 8px;">اليوم</th>
          <th style="padding:7px 8px;">الحضور</th>
          <th style="padding:7px 8px;">الانصراف</th>
          <th style="padding:7px 8px;">نتيجة التدقيق الصارم</th>
          <th style="padding:7px 8px;text-align:center;">جزئي</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  `;

  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
    });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    pdf.save(`الأيام-الفعلية-${new Date().toISOString().slice(0, 10)}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}
