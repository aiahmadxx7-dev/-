/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import type { UserProfile } from '../types.ts';
import { escapeHtml } from './printAndPdfHelper.ts';
import {
  AttendanceSheetMeta,
  ExtractedAttendanceDay,
  getArabicWeekdayFromDate,
  getDayOfWeekFromDateKey,
  isValidPunchTime,
  normalizeArabicDigits,
  normalizeSheetDateKey,
} from './attendanceSheetActualDays.ts';

export const MIN_OVERTIME_MINUTES = 120; // ساعتان على الأقل من بصمة لبصمة

export type OvertimeDayVerdict =
  | 'counted_regular'
  | 'counted_friday'
  | 'excluded_under_two_hours'
  | 'excluded_incomplete'
  | 'excluded_no_punch';

export type OvertimeDayBucket = 'regular' | 'friday' | 'excluded';

export interface EvaluatedOvertimeDay extends ExtractedAttendanceDay {
  dayOfWeek: number | null; // 0=Sun..4=Thu, 5=Fri, 6=Sat
  isFriday: boolean;
  isSaturday: boolean;
  hasCheckIn: boolean;
  hasCheckOut: boolean;
  /** Elapsed full minutes from check-in punch to check-out punch (null if incomplete/unparseable) */
  durationMinutes: number | null;
  /** Compact Arabic duration label (e.g. "2 س 15 د", "1 س 30 د", "—") */
  durationLabelAr: string;
  /** True only when duration from check-in to check-out is >= 2 hours (120 minutes) */
  meetsMinTwoHours: boolean;
  verdict: OvertimeDayVerdict;
  bucket: OvertimeDayBucket;
  verdictLabelAr: string;
  regularColumnMark: string;
  fridayColumnMark: string;
}

export interface OvertimeActualDaysSummary {
  totalRows: number;
  /** Sunday–Thursday + Saturday with BOTH check-in & check-out AND duration >= 2 hours (Friday NEVER included here) */
  regularOvertimeDays: number;
  /** Quiet breakdown: how many of regularOvertimeDays fell on Saturday */
  saturdayIncludedInRegularDays: number;
  /** Friday with BOTH check-in & check-out AND duration >= 2 hours (COMPLETELY INDEPENDENT slot) */
  fridayOvertimeDays: number;
  /** Days with both punches present, but elapsed duration < 2 hours (120 min) — NOT counted */
  excludedUnderTwoHoursDays: number;
  /** Days with only 1 punch (check-in OR check-out only) — permanently excluded */
  excludedIncompletePunchDays: number;
  /** Days without check-in & check-out punches (absence / leave / empty) */
  excludedNoPunchDays: number;
  totalExcludedDays: number;
  evaluatedDays: EvaluatedOvertimeDay[];
}

export interface SavedOvertimeSheetSession {
  meta: AttendanceSheetMeta;
  days: ExtractedAttendanceDay[];
}

const OVERTIME_SESSION_KEY_PREFIX = 'masari_overtime_actual_days_v1_';

export const OVERTIME_VERDICT_LABELS_AR: Record<OvertimeDayVerdict, string> = {
  counted_regular: 'محتسب — يوم عادي (ساعتان فأكثر)',
  counted_friday: 'محتسب — خانة يوم الجمعة المستقلة (ساعتان فأكثر)',
  excluded_under_two_hours: 'لا يُحتسب — المدة بين البصمتين أقل من ساعتين',
  excluded_incomplete: 'مستبعد نهائياً — بصمة واحدة فقط',
  excluded_no_punch: 'مستبعد — بدون بصمتي حضور وانصراف',
};

/**
 * Parses a punch timestamp string (supports 24h HH:MM, HH:MM:SS, Arabic/Hindi digits, AM/PM, ص/م)
 * into total seconds since midnight, or null if invalid.
 */
export function parseOvertimePunchToSeconds(raw: string | undefined | null): number | null {
  if (!raw) return null;
  const clean = normalizeArabicDigits(String(raw)).trim();
  if (!clean || clean === '—' || clean === '-' || clean === '--:--' || clean === '00:00') {
    return null;
  }

  const match = clean.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const seconds = match[3] ? parseInt(match[3], 10) : 0;

  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59 ||
    seconds < 0 ||
    seconds > 59
  ) {
    return null;
  }

  const isPm = /(?:pm|م|مساء|مساءً)/i.test(clean);
  const isAm = /(?:am|ص|صباح|صباحاً)/i.test(clean);

  if (isPm && hours < 12) {
    hours += 12;
  } else if (isAm && hours === 12) {
    hours = 0;
  }

  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Computes elapsed full minutes between check-in and check-out punches.
 * Supports legitimate late-evening overnight shifts (check-in >= 18:00 and check-out < 06:00).
 * Returns null if either time cannot be parsed, or 0 if check-out <= check-in on same day.
 */
export function computeOvertimePunchDurationMinutes(
  checkIn: string | undefined | null,
  checkOut: string | undefined | null
): number | null {
  const inSec = parseOvertimePunchToSeconds(checkIn);
  const outSec = parseOvertimePunchToSeconds(checkOut);
  if (inSec === null || outSec === null) return null;

  let diffSec = outSec - inSec;
  // Support legitimate overnight shift crossing midnight (e.g., 22:00 -> 01:00)
  if (diffSec < 0 && inSec >= 18 * 3600 && outSec < 6 * 3600) {
    diffSec += 24 * 3600;
  }

  if (diffSec <= 0) return 0;
  return Math.floor(diffSec / 60);
}

export function formatOvertimeDurationAr(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return '—';
  const safe = Math.max(0, Math.floor(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} د`;
  return m > 0 ? `${h} س ${m} د` : `${h} س`;
}

function detectIsFriday(dow: number | null, dayNameAr: string, statusAndNotes: string): boolean {
  if (dow === 5) return true;
  if (dow !== null) return false;
  return /الجمعة|الجمعه|جمعة|جمعه|\bfriday\b|\bfri\b/i.test(`${dayNameAr} ${statusAndNotes}`);
}

function detectIsSaturday(dow: number | null, dayNameAr: string, statusAndNotes: string): boolean {
  if (dow === 6) return true;
  if (dow !== null) return false;
  return /السبت|سبت|\bsaturday\b|\bsat\b/i.test(`${dayNameAr} ${statusAndNotes}`);
}

/**
 * Deterministic Evaluator for Overtime (الأعمال الإضافية):
 * - Requires BOTH valid check-in AND valid check-out punches on the date.
 * - Requires elapsed duration between check-in and check-out >= 2 hours (120 minutes).
 *   If < 2 hours -> NOT counted (`excluded_under_two_hours`).
 * - Friday (يوم الجمعة) -> counted strictly in its own independent bucket (`counted_friday`).
 * - Sunday–Thursday AND Saturday -> counted in regular overtime days (`counted_regular`).
 * - Single-punch or missing-punch rows -> permanently excluded.
 */
export function evaluateOvertimeDay(row: ExtractedAttendanceDay): EvaluatedOvertimeDay {
  const normDate = normalizeSheetDateKey(row.date);
  const dow = getDayOfWeekFromDateKey(normDate);
  const weekdayAr = getArabicWeekdayFromDate(normDate) || row.dayNameAr || '';
  const combinedLabel = `${row.statusText || ''} ${row.notes || ''}`;

  const isFriday = detectIsFriday(dow, weekdayAr, combinedLabel);
  const isSaturday = !isFriday && detectIsSaturday(dow, weekdayAr, combinedLabel);

  const hasCheckIn = isValidPunchTime(row.checkIn);
  const hasCheckOut = isValidPunchTime(row.checkOut);

  if (hasCheckIn && hasCheckOut) {
    const durationMinutes = computeOvertimePunchDurationMinutes(row.checkIn, row.checkOut);
    const durationLabelAr = formatOvertimeDurationAr(durationMinutes);
    const meetsMinTwoHours =
      durationMinutes !== null && durationMinutes >= MIN_OVERTIME_MINUTES;

    if (!meetsMinTwoHours) {
      return {
        ...row,
        date: normDate || row.date,
        dayNameAr: weekdayAr || (isFriday ? 'الجمعة' : ''),
        dayOfWeek: dow,
        isFriday,
        isSaturday,
        hasCheckIn,
        hasCheckOut,
        durationMinutes,
        durationLabelAr,
        meetsMinTwoHours: false,
        verdict: 'excluded_under_two_hours',
        bucket: 'excluded',
        verdictLabelAr: `لا يُحتسب — المدة بين البصمتين (${durationLabelAr}) أقل من ساعتين`,
        regularColumnMark: '—',
        fridayColumnMark: '—',
      };
    }

    if (isFriday) {
      return {
        ...row,
        date: normDate || row.date,
        dayNameAr: weekdayAr || 'الجمعة',
        dayOfWeek: dow,
        isFriday: true,
        isSaturday: false,
        hasCheckIn,
        hasCheckOut,
        durationMinutes,
        durationLabelAr,
        meetsMinTwoHours: true,
        verdict: 'counted_friday',
        bucket: 'friday',
        verdictLabelAr: `محتسب — خانة يوم الجمعة المستقلة (${durationLabelAr})`,
        regularColumnMark: '—',
        fridayColumnMark: '1 يوم جمعة',
      };
    }

    return {
      ...row,
      date: normDate || row.date,
      dayNameAr: weekdayAr,
      dayOfWeek: dow,
      isFriday: false,
      isSaturday,
      hasCheckIn,
      hasCheckOut,
      durationMinutes,
      durationLabelAr,
      meetsMinTwoHours: true,
      verdict: 'counted_regular',
      bucket: 'regular',
      verdictLabelAr: isSaturday
        ? `محتسب — يوم عادي (السبت · ${durationLabelAr})`
        : `محتسب — يوم عادي (${durationLabelAr})`,
      regularColumnMark: '1 يوم عادي',
      fridayColumnMark: '—',
    };
  }

  if (hasCheckIn !== hasCheckOut) {
    return {
      ...row,
      date: normDate || row.date,
      dayNameAr: weekdayAr,
      dayOfWeek: dow,
      isFriday,
      isSaturday,
      hasCheckIn,
      hasCheckOut,
      durationMinutes: null,
      durationLabelAr: '—',
      meetsMinTwoHours: false,
      verdict: 'excluded_incomplete',
      bucket: 'excluded',
      verdictLabelAr: OVERTIME_VERDICT_LABELS_AR.excluded_incomplete,
      regularColumnMark: '—',
      fridayColumnMark: '—',
    };
  }

  return {
    ...row,
    date: normDate || row.date,
    dayNameAr: weekdayAr,
    dayOfWeek: dow,
    isFriday,
    isSaturday,
    hasCheckIn,
    hasCheckOut,
    durationMinutes: null,
    durationLabelAr: '—',
    meetsMinTwoHours: false,
    verdict: 'excluded_no_punch',
    bucket: 'excluded',
    verdictLabelAr: OVERTIME_VERDICT_LABELS_AR.excluded_no_punch,
    regularColumnMark: '—',
    fridayColumnMark: '—',
  };
}

export function computeOvertimeActualDaysSummary(
  days: ExtractedAttendanceDay[]
): OvertimeActualDaysSummary {
  let regularOvertimeDays = 0;
  let saturdayIncludedInRegularDays = 0;
  let fridayOvertimeDays = 0;
  let excludedUnderTwoHoursDays = 0;
  let excludedIncompletePunchDays = 0;
  let excludedNoPunchDays = 0;

  const evaluatedDays: EvaluatedOvertimeDay[] = days.map((row) => {
    const evaluated = evaluateOvertimeDay(row);

    switch (evaluated.verdict) {
      case 'counted_regular':
        regularOvertimeDays += 1;
        if (evaluated.isSaturday) saturdayIncludedInRegularDays += 1;
        break;
      case 'counted_friday':
        fridayOvertimeDays += 1;
        break;
      case 'excluded_under_two_hours':
        excludedUnderTwoHoursDays += 1;
        break;
      case 'excluded_incomplete':
        excludedIncompletePunchDays += 1;
        break;
      case 'excluded_no_punch':
        excludedNoPunchDays += 1;
        break;
    }

    return evaluated;
  });

  return {
    totalRows: days.length,
    regularOvertimeDays,
    saturdayIncludedInRegularDays,
    fridayOvertimeDays,
    excludedUnderTwoHoursDays,
    excludedIncompletePunchDays,
    excludedNoPunchDays,
    totalExcludedDays:
      excludedUnderTwoHoursDays + excludedIncompletePunchDays + excludedNoPunchDays,
    evaluatedDays,
  };
}

export function loadSavedOvertimeSession(userId?: string): SavedOvertimeSheetSession | null {
  try {
    const key = `${OVERTIME_SESSION_KEY_PREFIX}${userId || 'default'}`;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.days)) return null;
    return {
      meta: parsed.meta,
      days: parsed.days,
    };
  } catch {
    return null;
  }
}

export function saveOvertimeSession(
  userId: string | undefined,
  session: SavedOvertimeSheetSession
): void {
  try {
    const key = `${OVERTIME_SESSION_KEY_PREFIX}${userId || 'default'}`;
    localStorage.setItem(key, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearOvertimeSession(userId?: string): void {
  try {
    localStorage.removeItem(`${OVERTIME_SESSION_KEY_PREFIX}${userId || 'default'}`);
  } catch {
    // Ignore
  }
}

/**
 * Formats an optional time string cleanly to HH:MM (24h) if recognized.
 */
export function sanitizeManualPunchTime(raw: string): string {
  const clean = normalizeArabicDigits(raw || '').trim();
  if (!clean) return '';
  const m = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return clean.slice(0, 16);
  const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function buildOvertimeWhatsAppReport(params: {
  userName?: string;
  meta: AttendanceSheetMeta;
  summary: OvertimeActualDaysSummary;
}): string {
  const { userName, meta, summary } = params;
  const satNote =
    summary.saturdayIncludedInRegularDays > 0
      ? ` (شاملاً ${summary.saturdayIncludedInRegularDays} يوم سبت)`
      : '';

  return [
    'العاصمة | كشف الأيام الفعلية للأعمال الإضافية',
    `الاسم: ${meta.employeeName || userName || 'موظف / معلم'}`,
    meta.sourceDepartment ? `جهة التكليف: ${meta.sourceDepartment}` : '',
    meta.periodLabel ? `الفترة: ${meta.periodLabel}` : '',
    'قاعدة الاحتساب: يشترط بصمتي حضور وانصراف بمدة ساعتين فأكثر من بصمة لبصمة (أقل من ساعتين لا يُحتسب) · يوم الجمعة مستقل',
    '────────────────────',
    `• الأيام الفعلية العادية (الأحد – الخميس + السبت): ${summary.regularOvertimeDays} يوماً${satNote}`,
    `• أيام الجمعة (خانة مستقلة): ${summary.fridayOvertimeDays} يوماً`,
    '────────────────────',
    `صفوف مستبعدة: أقل من ساعتين (${summary.excludedUnderTwoHoursDays}) · بصمة ناقصة (${summary.excludedIncompletePunchDays}) · بدون بصمة (${summary.excludedNoPunchDays})`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function downloadOvertimeAuditCsv(params: {
  meta: AttendanceSheetMeta;
  summary: OvertimeActualDaysSummary;
  activeUser?: UserProfile | null;
}): void {
  const { meta, summary, activeUser } = params;

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    'التاريخ',
    'اليوم',
    'الحضور',
    'الانصراف',
    'المدة بين البصمتين',
    'خانة الأيام العادية (الأحد–الخميس + السبت)',
    'خانة يوم الجمعة المستقلة',
    'نتيجة التدقيق',
    'ملاحظات',
  ];

  const rows = summary.evaluatedDays.map((d) => [
    d.date,
    d.dayNameAr || '—',
    d.checkIn || '—',
    d.checkOut || '—',
    d.durationLabelAr,
    d.verdict === 'counted_regular' ? '1' : '0',
    d.verdict === 'counted_friday' ? '1' : '0',
    d.verdictLabelAr,
    d.notes || d.statusText || '',
  ]);

  const lines = [
    [
      'كشف حساب الأيام الفعلية للأعمال الإضافية (شرط ساعتين فأكثر من بصمة لبصمة · يوم الجمعة بخانة مستقلة)',
      meta.employeeName || activeUser?.name || '',
      meta.sourceDepartment || '',
      meta.periodLabel || '',
    ],
    [
      `الأيام الفعلية العادية (الأحد–الخميس + السبت): ${summary.regularOvertimeDays}`,
      `منها أيام سبت: ${summary.saturdayIncludedInRegularDays}`,
      `أيام الجمعة (خانة مستقلة تماماً): ${summary.fridayOvertimeDays}`,
      `مستبعد أقل من ساعتين: ${summary.excludedUnderTwoHoursDays}`,
      `مستبعد بصمة واحدة: ${summary.excludedIncompletePunchDays}`,
      `مستبعد بدون بصمة: ${summary.excludedNoPunchDays}`,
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
  a.download = `الأعمال-الإضافية-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadOvertimeAuditPdf(params: {
  meta: AttendanceSheetMeta;
  summary: OvertimeActualDaysSummary;
  activeUser?: UserProfile | null;
}): Promise<void> {
  const { meta, summary, activeUser } = params;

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
      const rowBg =
        d.verdict === 'counted_friday'
          ? '#fffbeb'
          : d.verdict === 'counted_regular'
          ? '#ffffff'
          : '#f8fafc';
      const regularBadge =
        d.verdict === 'counted_regular'
          ? '<span style="color:#047857;font-weight:700;">نعم (1)</span>'
          : '<span style="color:#94a3b8;">—</span>';
      const fridayBadge =
        d.verdict === 'counted_friday'
          ? '<span style="color:#b45309;font-weight:700;">جمعة مستقل (1)</span>'
          : '<span style="color:#94a3b8;">—</span>';
      const durationColor =
        d.verdict === 'excluded_under_two_hours'
          ? '#be123c'
          : d.meetsMinTwoHours
          ? '#047857'
          : '#64748b';

      return `
        <tr style="background:${rowBg};border-bottom:1px solid #e2e8f0;">
          <td style="padding:7px 8px;font-family:monospace;font-size:11px;white-space:nowrap;">${escapeHtml(d.date)}</td>
          <td style="padding:7px 8px;font-size:11px;font-weight:${d.isFriday ? '700' : '500'};color:${d.isFriday ? '#b45309' : '#0f172a'};">${escapeHtml(d.dayNameAr || '—')}</td>
          <td style="padding:7px 8px;font-family:monospace;font-size:11px;">${escapeHtml(d.checkIn || '—')}</td>
          <td style="padding:7px 8px;font-family:monospace;font-size:11px;">${escapeHtml(d.checkOut || '—')}</td>
          <td style="padding:7px 8px;font-family:monospace;font-size:11px;font-weight:700;color:${durationColor};white-space:nowrap;">${escapeHtml(d.durationLabelAr)}</td>
          <td style="padding:7px 8px;font-size:11px;text-align:center;">${regularBadge}</td>
          <td style="padding:7px 8px;font-size:11px;text-align:center;">${fridayBadge}</td>
          <td style="padding:7px 8px;font-size:10.5px;color:#475569;">${escapeHtml(d.verdictLabelAr)}</td>
        </tr>
      `;
    })
    .join('');

  const satSubline =
    summary.saturdayIncludedInRegularDays > 0
      ? `يشمل ${summary.saturdayIncludedInRegularDays} يوم سبت (بصمتان بمدة ساعتين فأكثر)`
      : 'أيام الأحد – الخميس والسبت المكتملة بساعتين فأكثر فقط';

  container.innerHTML = `
    <div style="border-bottom:2px solid #0f172a;padding-bottom:14px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:flex-start;">
      <div>
        <div style="font-size:11px;color:#475569;margin-bottom:4px;">العاصمة · كشف تدقيق الأعمال الإضافية</div>
        <div style="font-size:19px;font-weight:800;color:#0f172a;">حساب الأيام الفعلية للأعمال الإضافية</div>
        <div style="font-size:11px;color:#64748b;margin-top:4px;">يشترط ساعتين فأكثر من بصمة الحضور إلى الانصراف (أقل من ساعتين لا يُحتسب) · يوم الجمعة خانة مستقلة</div>
      </div>
      <div style="text-align:left;font-size:11px;color:#475569;">
        <div>تاريخ الإصدار: ${escapeHtml(new Date().toLocaleDateString('ar-KW'))}</div>
        ${meta.periodLabel ? `<div>الفترة: ${escapeHtml(meta.periodLabel)}</div>` : ''}
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px;font-size:11.5px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;">
      <div><span style="color:#64748b;">الاسم: </span><strong>${escapeHtml(meta.employeeName || activeUser?.name || '—')}</strong></div>
      <div><span style="color:#64748b;">الرقم المدني: </span><strong style="font-family:monospace;">${escapeHtml(meta.civilId || activeUser?.civilId || '—')}</strong></div>
      <div><span style="color:#64748b;">جهة العمل / التكليف: </span><strong>${escapeHtml(meta.sourceDepartment || activeUser?.department || '—')}</strong></div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px;">
      <div style="border:1.5px solid #a7f3d0;background:#ecfdf5;border-radius:10px;padding:14px 16px;">
        <div style="font-size:11px;font-weight:700;color:#065f46;margin-bottom:6px;">خانة الأيام الفعلية العادية (الأحد – الخميس + السبت)</div>
        <div style="font-size:30px;font-weight:800;color:#047857;font-family:monospace;line-height:1.1;">${summary.regularOvertimeDays} <span style="font-size:13px;font-weight:700;">يوماً</span></div>
        <div style="font-size:10.5px;color:#047857;margin-top:6px;">${escapeHtml(satSubline)}</div>
      </div>

      <div style="border:1.5px solid #fcd34d;background:#fffbeb;border-radius:10px;padding:14px 16px;">
        <div style="font-size:11px;font-weight:700;color:#92400e;margin-bottom:6px;">خانة يوم الجمعة المستقلة (مفصولة تماماً عن العادي)</div>
        <div style="font-size:30px;font-weight:800;color:#b45309;font-family:monospace;line-height:1.1;">${summary.fridayOvertimeDays} <span style="font-size:13px;font-weight:700;">يوماً</span></div>
        <div style="font-size:10.5px;color:#92400e;margin-top:6px;">أيام الجمعة المكتملة بساعتين فأكثر من بصمة لبصمة فقط</div>
      </div>
    </div>

    <div style="font-size:11px;color:#475569;margin-bottom:14px;padding:8px 12px;border:1px solid #e2e8f0;border-radius:8px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
      <span>إجمالي الصفوف المقروءة: <strong style="font-family:monospace;color:#0f172a;">${summary.totalRows}</strong></span>
      <span>مستبعد (أقل من ساعتين): <strong style="font-family:monospace;color:#be123c;">${summary.excludedUnderTwoHoursDays}</strong></span>
      <span>مستبعد (بصمة واحدة ناقصة): <strong style="font-family:monospace;color:#be123c;">${summary.excludedIncompletePunchDays}</strong></span>
      <span>مستبعد (بدون بصمة): <strong style="font-family:monospace;color:#475569;">${summary.excludedNoPunchDays}</strong></span>
    </div>

    <table style="width:100%;border-collapse:collapse;border:1px solid #cbd5e1;font-size:11px;">
      <thead>
        <tr style="background:#0f172a;color:#ffffff;text-align:right;">
          <th style="padding:8px;">التاريخ</th>
          <th style="padding:8px;">اليوم</th>
          <th style="padding:8px;">الحضور</th>
          <th style="padding:8px;">الانصراف</th>
          <th style="padding:8px;">المدة</th>
          <th style="padding:8px;text-align:center;">الأيام العادية</th>
          <th style="padding:8px;text-align:center;">خانة الجمعة</th>
          <th style="padding:8px;">حالة التدقيق</th>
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

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const usableWidth = pageWidth - margin * 2;
    const imgHeight = (canvas.height * usableWidth) / canvas.width;
    const imgData = canvas.toDataURL('image/png');

    let heightLeft = imgHeight;
    let position = margin;

    pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
    heightLeft -= pageHeight - margin * 2;

    while (heightLeft > 1) {
      position = heightLeft - imgHeight + margin;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
      heightLeft -= pageHeight - margin * 2;
    }

    pdf.save(`كشف-الأعمال-الإضافية-${new Date().toISOString().slice(0, 10)}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}
