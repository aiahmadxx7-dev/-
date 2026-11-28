/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import {
  SchoolStageType,
  TeacherStagePunchRecord,
  TeacherStageWorkPermissionRecord,
  UserProfile,
} from '../types.ts';
import {
  STAGE_FLEXIBLE_GRACE_CONFIGS,
  calculateStageGraceSchedule,
  formatTimeHHMM12Ar,
  parseHHMMToMinutes,
} from './flexibleWorkHours.ts';
import { escapeHtml } from './printAndPdfHelper.ts';

export interface TeacherDailyComplianceRow {
  dateKey: string; // YYYY-MM-DD
  dateFormattedAr: string;
  stage: SchoolStageType;
  stageTitleAr: string;
  checkIn: TeacherStagePunchRecord | null;
  presence: TeacherStagePunchRecord | null;
  checkOut: TeacherStagePunchRecord | null;
  permission: TeacherStageWorkPermissionRecord | null;
  requiredDeparture24: string;
  requiredDeparture12Ar: string;
  presenceWindowRange24: string;
  morningLateMinutes: number;
  earlyDepartureMinutes: number;
  totalPartialAbsenceMinutes: number;
  isPresenceExempt: boolean;
  status: 'compliant' | 'minor_delay' | 'partial_absence' | 'incomplete';
  statusLabelAr: string;
  noteAr: string;
}

export interface TeacherMonthlyComplianceReport {
  monthKey: string; // YYYY-MM
  monthLabelAr: string;
  days: TeacherDailyComplianceRow[];
  totalLoggedDays: number;
  fullyCompliantDays: number;
  totalMorningLateMinutes: number;
  totalEarlyDepartureMinutes: number;
  totalPartialAbsenceMinutes: number;
  totalPermissionCount: number;
  totalPermissionHours: number;
  complianceRatePct: number;
  complianceLevel: 'excellent' | 'caution' | 'alert';
  complianceLevelLabelAr: string;
}

export function getMonthKeyFromDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = (monthKey || getMonthKeyFromDate()).split('-');
  const y = parseInt(yStr || '2026', 10);
  const m = parseInt(mStr || '1', 10) - 1;
  const nextDate = new Date(y, m + deltaMonths, 1);
  return getMonthKeyFromDate(nextDate);
}

export function formatMonthKeyAr(monthKey: string): string {
  const [yStr, mStr] = (monthKey || getMonthKeyFromDate()).split('-');
  const y = parseInt(yStr || '2026', 10);
  const m = parseInt(mStr || '1', 10) - 1;
  const d = new Date(y, m, 1);
  if (isNaN(d.getTime())) return monthKey;
  return d.toLocaleDateString('ar-KW', { month: 'long', year: 'numeric' });
}

export function formatMinutesAsHoursMinsAr(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe === 0) return '0 دقيقة';
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} د`;
  if (m === 0) return `${h} س`;
  return `${h} س ${m} د`;
}

function formatDateKeyAr(dateKey: string): string {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const d = new Date(
    parseInt(yStr || '2026', 10),
    Math.max(0, parseInt(mStr || '1', 10) - 1),
    parseInt(dStr || '1', 10)
  );
  if (isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString('ar-KW', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getPermissionTypeLabelAr(type: 'morning' | 'midday' | 'evening'): string {
  if (type === 'morning') return 'بداية الدوام';
  if (type === 'midday') return 'أثناء الدوام';
  return 'نهاية الدوام';
}

/**
 * Aggregate all teacher stage punches + monthly permissions for a specific month (YYYY-MM)
 * and compute automatic morning lateness, early departure, and net partial absence.
 */
export function computeTeacherMonthlyCompliance(params: {
  punches: TeacherStagePunchRecord[];
  permissions: TeacherStageWorkPermissionRecord[];
  monthKey: string;
  defaultStage: SchoolStageType;
}): TeacherMonthlyComplianceReport {
  const { punches, permissions, monthKey, defaultStage } = params;
  const monthPrefix = `${monthKey}-`;

  const monthPunches = punches.filter((p) => (p.dateKey || '').startsWith(monthPrefix));
  const monthPermissions = permissions.filter(
    (p) => p.monthKey === monthKey || (p.dateKey || '').startsWith(monthPrefix)
  );

  const dateKeysSet = new Set<string>();
  monthPunches.forEach((p) => {
    if (p.dateKey) dateKeysSet.add(p.dateKey);
  });
  monthPermissions.forEach((p) => {
    if (p.dateKey) dateKeysSet.add(p.dateKey);
  });

  const sortedDateKeys = Array.from(dateKeysSet).sort((a, b) => a.localeCompare(b));

  const days: TeacherDailyComplianceRow[] = sortedDateKeys.map((dateKey) => {
    const dayPunches = monthPunches.filter((p) => p.dateKey === dateKey);
    const checkIn = dayPunches.find((p) => p.punchType === 'check_in') || null;
    const presence = dayPunches.find((p) => p.punchType === 'presence') || null;
    const checkOut = dayPunches.find((p) => p.punchType === 'check_out') || null;
    const permission = monthPermissions.find((p) => p.dateKey === dateKey) || null;

    const stage: SchoolStageType =
      checkIn?.stage || presence?.stage || checkOut?.stage || permission?.stage || defaultStage;
    const graceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stage];
    const graceMaxMin = parseHHMMToMinutes(graceCfg.graceStartMax24, 7 * 60 + 30);

    const isMorningPerm = permission?.type === 'morning';
    const sched = calculateStageGraceSchedule({
      stage,
      arrivalTime24: checkIn?.time24 || graceCfg.graceStartMin24,
      permissionMode: isMorningPerm ? 'with_permission' : 'without_permission',
      permissionStartTime24: isMorningPerm ? permission.startTime24 : undefined,
    });

    // Morning lateness: arrival beyond stage grace end, excused if covered by morning permission end
    let morningLateMinutes = 0;
    if (checkIn) {
      const checkInMin = parseHHMMToMinutes(checkIn.time24, graceMaxMin);
      const allowedArrivalMax =
        isMorningPerm && permission
          ? Math.max(graceMaxMin, parseHHMMToMinutes(permission.endTime24, graceMaxMin))
          : graceMaxMin;
      morningLateMinutes = Math.max(0, checkInMin - allowedArrivalMax);
    }

    // Early departure: check-out before required flexible departure, excused if covered by evening permission
    let earlyDepartureMinutes = 0;
    if (checkOut) {
      const checkOutMin = parseHHMMToMinutes(checkOut.time24, sched.departureMinutes);
      let effectiveRequiredDep = sched.departureMinutes;
      if (permission && permission.type === 'evening') {
        const permStartMin = parseHHMMToMinutes(permission.startTime24, sched.departureMinutes);
        const permEndMin = parseHHMMToMinutes(permission.endTime24, sched.departureMinutes);
        if (permEndMin >= sched.departureMinutes) {
          effectiveRequiredDep = Math.min(effectiveRequiredDep, permStartMin);
        } else {
          effectiveRequiredDep = Math.max(
            0,
            effectiveRequiredDep - Math.max(0, permission.durationMinutes || 0)
          );
        }
      }
      earlyDepartureMinutes = Math.max(0, effectiveRequiredDep - checkOutMin);
    }

    const totalPartialAbsenceMinutes = morningLateMinutes + earlyDepartureMinutes;
    const isPresenceExempt = Boolean(presence?.isPresenceExempt || permission?.isPresenceExempt);

    let status: TeacherDailyComplianceRow['status'] = 'compliant';
    let statusLabelAr = 'ملتزم بالكامل';
    const notes: string[] = [];

    if (!checkIn && !checkOut && permission) {
      status = 'incomplete';
      statusLabelAr = 'استئذان مسجل';
      notes.push(`استئذان ${getPermissionTypeLabelAr(permission.type)}`);
    } else if (totalPartialAbsenceMinutes > 30) {
      status = 'partial_absence';
      statusLabelAr = `تغيب جزئي (${totalPartialAbsenceMinutes} د)`;
    } else if (totalPartialAbsenceMinutes > 0) {
      status = 'minor_delay';
      statusLabelAr = `تأخير طفيف (${totalPartialAbsenceMinutes} د)`;
    } else if (!checkIn || !checkOut) {
      status = 'incomplete';
      statusLabelAr = 'بصمة غير مكتملة';
    }

    if (morningLateMinutes > 0) {
      notes.push(`تأخير صباحي ${morningLateMinutes} د`);
    }
    if (earlyDepartureMinutes > 0) {
      notes.push(`انصراف مبكر ${earlyDepartureMinutes} د`);
    }
    if (isPresenceExempt) {
      notes.push('معفي تواجد');
    } else if (presence && presence.isWithinAllowedWindow === false) {
      notes.push('تواجد خارج النافذة');
    }
    if (permission) {
      notes.push(
        `استئذان ${getPermissionTypeLabelAr(permission.type)} (${formatTimeHHMM12Ar(
          permission.startTime24
        )}–${formatTimeHHMM12Ar(permission.endTime24)})`
      );
    }

    return {
      dateKey,
      dateFormattedAr: formatDateKeyAr(dateKey),
      stage,
      stageTitleAr: graceCfg.shortTitle,
      checkIn,
      presence,
      checkOut,
      permission,
      requiredDeparture24: sched.departureTime24,
      requiredDeparture12Ar: sched.departureTime12Ar,
      presenceWindowRange24:
        permission?.presenceWindowRange24 || sched.presenceWindow.windowRange24,
      morningLateMinutes,
      earlyDepartureMinutes,
      totalPartialAbsenceMinutes,
      isPresenceExempt,
      status,
      statusLabelAr,
      noteAr: notes.length > 0 ? notes.join(' · ') : 'دوام مرن مطابق لضوابط المرحلة',
    };
  });

  const totalLoggedDays = days.length;
  const fullyCompliantDays = days.filter(
    (d) => d.totalPartialAbsenceMinutes === 0 && (d.checkIn || d.checkOut)
  ).length;
  const totalMorningLateMinutes = days.reduce((s, d) => s + d.morningLateMinutes, 0);
  const totalEarlyDepartureMinutes = days.reduce((s, d) => s + d.earlyDepartureMinutes, 0);
  const totalPartialAbsenceMinutes = totalMorningLateMinutes + totalEarlyDepartureMinutes;
  const totalPermissionCount = monthPermissions.length;
  const totalPermissionHours =
    Math.round(
      monthPermissions.reduce((s, p) => s + (Number(p.durationHours) || 0), 0) * 100
    ) / 100;

  const complianceRatePct =
    totalLoggedDays === 0 ? 100 : Math.round((fullyCompliantDays / totalLoggedDays) * 100);

  let complianceLevel: TeacherMonthlyComplianceReport['complianceLevel'] = 'excellent';
  let complianceLevelLabelAr = 'التزام تام بضوابط الدوام المرن ✓';
  if (totalPartialAbsenceMinutes >= 60) {
    complianceLevel = 'alert';
    complianceLevelLabelAr = `تغيب جزئي تراكمي (${formatMinutesAsHoursMinsAr(
      totalPartialAbsenceMinutes
    )}) يستوجب الانتباه`;
  } else if (totalPartialAbsenceMinutes > 0) {
    complianceLevel = 'caution';
    complianceLevelLabelAr = `تأخير / تغيب جزئي طفيف (${formatMinutesAsHoursMinsAr(
      totalPartialAbsenceMinutes
    )})`;
  }

  return {
    monthKey,
    monthLabelAr: formatMonthKeyAr(monthKey),
    days,
    totalLoggedDays,
    fullyCompliantDays,
    totalMorningLateMinutes,
    totalEarlyDepartureMinutes,
    totalPartialAbsenceMinutes,
    totalPermissionCount,
    totalPermissionHours,
    complianceRatePct,
    complianceLevel,
    complianceLevelLabelAr,
  };
}

/**
 * Export official monthly attendance & flexible hours sheet as UTF-8 BOM CSV (Excel ready).
 */
export function downloadTeacherMonthlyAttendanceCsv(params: {
  activeUser: UserProfile;
  stage: SchoolStageType;
  report: TeacherMonthlyComplianceReport;
}): void {
  const { activeUser, stage, report } = params;
  const graceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stage];

  const csvCell = (val: string | number): string => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const lines: string[] = [
    [
      'العاصمة',
      'كشف الدوام المرن الشهري للمعلمين',
      report.monthLabelAr,
    ]
      .map(csvCell)
      .join(','),
    [
      `الاسم: ${activeUser.name}`,
      `الرقم المدني: ${activeUser.civilId || '—'}`,
      `المرحلة: ${graceCfg.shortTitle}`,
      `السماح الصباحي: ${graceCfg.graceStartBandAr}`,
      `الانصراف المرن: ${graceCfg.graceEndBandAr}`,
    ]
      .map(csvCell)
      .join(','),
    '',
    [
      'التاريخ',
      'المرحلة',
      'بصمة الحضور',
      'بصمة التواجد / الإعفاء',
      'بصمة الانصراف',
      'الموعد المقرر للانصراف',
      'الاستئذان',
      'التأخير الصباحي (د)',
      'الانصراف المبكر (د)',
      'إجمالي التغيب الجزئي (د)',
      'الحالة والملاحظات',
    ]
      .map(csvCell)
      .join(','),
  ];

  for (const row of report.days) {
    const presenceText = row.isPresenceExempt
      ? 'معفي تلقائياً'
      : row.presence
      ? row.presence.time12Ar
      : '—';
    const permText = row.permission
      ? `${getPermissionTypeLabelAr(row.permission.type)} (${row.permission.startTime24} - ${
          row.permission.endTime24
        })`
      : '—';

    lines.push(
      [
        row.dateKey,
        row.stageTitleAr,
        row.checkIn ? row.checkIn.time12Ar : '—',
        presenceText,
        row.checkOut ? row.checkOut.time12Ar : '—',
        row.requiredDeparture12Ar,
        permText,
        row.morningLateMinutes,
        row.earlyDepartureMinutes,
        row.totalPartialAbsenceMinutes,
        `${row.statusLabelAr} - ${row.noteAr}`,
      ]
        .map(csvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push(
    [
      'الإجمالي الشهري',
      `الأيام: ${report.totalLoggedDays}`,
      `نسبة الالتزام: ${report.complianceRatePct}%`,
      `الاستئذانات: ${report.totalPermissionCount} (${report.totalPermissionHours} س)`,
      '',
      '',
      '',
      report.totalMorningLateMinutes,
      report.totalEarlyDepartureMinutes,
      report.totalPartialAbsenceMinutes,
      report.complianceLevelLabelAr,
    ]
      .map(csvCell)
      .join(',')
  );

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `كشف-دوام-المعلمين-${report.monthKey}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Generate & download official A4 RTL Arabic PDF report for the teacher's monthly attendance.
 */
export async function downloadTeacherMonthlyAttendancePdf(params: {
  activeUser: UserProfile;
  stage: SchoolStageType;
  report: TeacherMonthlyComplianceReport;
}): Promise<void> {
  const { activeUser, stage, report } = params;
  const graceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stage];
  const issueDate = new Date().toLocaleDateString('ar-KW', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const rowsHtml =
    report.days.length === 0
      ? `<tr><td colspan="9" style="padding:22px;text-align:center;color:#64748b;font-size:12px;">لا توجد بصمات أو استئذانات مسجلة خلال شهر ${escapeHtml(
          report.monthLabelAr
        )}.</td></tr>`
      : report.days
          .map((row) => {
            const presenceText = row.isPresenceExempt
              ? 'معفي تلقائياً ✓'
              : row.presence
              ? row.presence.time12Ar
              : '—';
            const permText = row.permission
              ? `${getPermissionTypeLabelAr(row.permission.type)} (${row.permission.startTime24}–${
                  row.permission.endTime24
                })`
              : '—';
            const rowBg =
              row.totalPartialAbsenceMinutes > 30
                ? '#fff1f2'
                : row.totalPartialAbsenceMinutes > 0
                ? '#fffbeb'
                : '#ffffff';
            return `
              <tr style="background:${rowBg};border-bottom:1px solid #e2e8f0;">
                <td style="padding:7px 8px;font-weight:700;white-space:nowrap;">${escapeHtml(
                  row.dateFormattedAr
                )}</td>
                <td style="padding:7px 8px;white-space:nowrap;">${escapeHtml(row.stageTitleAr)}</td>
                <td style="padding:7px 8px;font-family:monospace;font-weight:700;white-space:nowrap;">${escapeHtml(
                  row.checkIn ? row.checkIn.time12Ar : '—'
                )}</td>
                <td style="padding:7px 8px;font-family:monospace;white-space:nowrap;color:${
                  row.isPresenceExempt ? '#047857' : '#334155'
                };font-weight:${row.isPresenceExempt ? '700' : '500'};">${escapeHtml(
              presenceText
            )}</td>
                <td style="padding:7px 8px;font-family:monospace;font-weight:700;white-space:nowrap;">${escapeHtml(
                  row.checkOut ? row.checkOut.time12Ar : '—'
                )}</td>
                <td style="padding:7px 8px;font-size:10px;color:#475569;">${escapeHtml(permText)}</td>
                <td style="padding:7px 8px;font-family:monospace;text-align:center;color:${
                  row.morningLateMinutes > 0 ? '#be123c' : '#334155'
                };font-weight:700;">${row.morningLateMinutes} د</td>
                <td style="padding:7px 8px;font-family:monospace;text-align:center;color:${
                  row.earlyDepartureMinutes > 0 ? '#be123c' : '#334155'
                };font-weight:700;">${row.earlyDepartureMinutes} د</td>
                <td style="padding:7px 8px;font-size:10px;font-weight:700;color:${
                  row.totalPartialAbsenceMinutes > 0 ? '#b45309' : '#047857'
                };">${escapeHtml(row.statusLabelAr)}</td>
              </tr>
            `;
          })
          .join('');

  const container = document.createElement('div');
  container.setAttribute('dir', 'rtl');
  container.style.cssText =
    'position:fixed;left:-10000px;top:0;width:820px;background:#ffffff;color:#0f172a;padding:28px;font-family:Tahoma,Arial,sans-serif;line-height:1.5;';

  container.innerHTML = `
    <div style="border:1.5px solid #cbd5e1;border-radius:12px;overflow:hidden;">
      <div style="background:#0f172a;color:#ffffff;padding:18px 22px;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-size:11px;color:#94a3b8;">العاصمة</div>
          <div style="font-size:18px;font-weight:700;margin-top:2px;">كشف الدوام المرن الشهري للمعلمين</div>
          <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">شهر ${escapeHtml(
            report.monthLabelAr
          )} · ${escapeHtml(graceCfg.shortTitle)}</div>
        </div>
        <div style="text-align:left;font-size:11px;color:#cbd5e1;">
          <div>تاريخ الإصدار: ${escapeHtml(issueDate)}</div>
          <div style="margin-top:3px;color:#34d399;font-weight:700;">السماح: ${escapeHtml(
            graceCfg.graceStartBandAr
          )}</div>
          <div>الانصراف: ${escapeHtml(graceCfg.graceEndBandAr)}</div>
        </div>
      </div>

      <div style="padding:16px 22px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;font-size:11px;">
        <div><span style="color:#64748b;">اسم المعلم:</span> <strong>${escapeHtml(
          activeUser.name
        )}</strong></div>
        <div><span style="color:#64748b;">الرقم المدني:</span> <strong style="font-family:monospace;">${escapeHtml(
          activeUser.civilId || '—'
        )}</strong></div>
        <div><span style="color:#64748b;">المسمى الوظيفي:</span> <strong>${escapeHtml(
          activeUser.jobTitle || 'معلم'
        )}</strong></div>
        <div><span style="color:#64748b;">جهة العمل:</span> <strong>${escapeHtml(
          activeUser.workplace || activeUser.department || 'العاصمة'
        )}</strong></div>
        <div><span style="color:#64748b;">المرحلة التعليمية:</span> <strong>${escapeHtml(
          graceCfg.shortTitle
        )}</strong></div>
        <div><span style="color:#64748b;">مدة البقاء المعتمدة:</span> <strong>${escapeHtml(
          graceCfg.workDurationLabelAr
        )}</strong></div>
      </div>

      <div style="padding:16px 22px;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;border-bottom:1px solid #e2e8f0;">
        <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;text-align:center;">
          <div style="font-size:10px;color:#64748b;">الأيام المسجلة</div>
          <div style="font-size:18px;font-weight:700;font-family:monospace;color:#0f172a;margin-top:3px;">${
            report.totalLoggedDays
          }</div>
          <div style="font-size:10px;color:#047857;">الالتزام ${report.complianceRatePct}%</div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;text-align:center;">
          <div style="font-size:10px;color:#64748b;">التأخير الصباحي</div>
          <div style="font-size:18px;font-weight:700;font-family:monospace;color:${
            report.totalMorningLateMinutes > 0 ? '#be123c' : '#0f172a'
          };margin-top:3px;">${report.totalMorningLateMinutes} د</div>
          <div style="font-size:10px;color:#64748b;">بعد استبعاد الاستئذان</div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;text-align:center;">
          <div style="font-size:10px;color:#64748b;">الانصراف المبكر</div>
          <div style="font-size:18px;font-weight:700;font-family:monospace;color:${
            report.totalEarlyDepartureMinutes > 0 ? '#be123c' : '#0f172a'
          };margin-top:3px;">${report.totalEarlyDepartureMinutes} د</div>
          <div style="font-size:10px;color:#64748b;">قبل الموعد المرن</div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;text-align:center;">
          <div style="font-size:10px;color:#64748b;">إجمالي التغيب الجزئي</div>
          <div style="font-size:18px;font-weight:700;font-family:monospace;color:${
            report.totalPartialAbsenceMinutes > 0 ? '#b45309' : '#047857'
          };margin-top:3px;">${escapeHtml(
    formatMinutesAsHoursMinsAr(report.totalPartialAbsenceMinutes)
  )}</div>
          <div style="font-size:10px;color:#64748b;">استئذانات: ${
            report.totalPermissionCount
          } (${report.totalPermissionHours} س)</div>
        </div>
      </div>

      <div style="padding:16px 22px;">
        <table style="width:100%;border-collapse:collapse;font-size:11px;text-align:right;border:1px solid #e2e8f0;">
          <thead>
            <tr style="background:#f1f5f9;color:#334155;border-bottom:1.5px solid #cbd5e1;">
              <th style="padding:8px;">التاريخ</th>
              <th style="padding:8px;">المرحلة</th>
              <th style="padding:8px;">الحضور</th>
              <th style="padding:8px;">التواجد</th>
              <th style="padding:8px;">الانصراف</th>
              <th style="padding:8px;">الاستئذان</th>
              <th style="padding:8px;text-align:center;">تأخير</th>
              <th style="padding:8px;text-align:center;">مبكر</th>
              <th style="padding:8px;">الحالة</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>

      <div style="padding:14px 22px 20px;display:grid;grid-template-columns:repeat(3,1fr);gap:16px;text-align:center;font-size:11px;color:#475569;border-top:1px solid #e2e8f0;">
        <div>
          <div style="font-weight:700;color:#0f172a;">توقيع المعلم</div>
          <div style="margin-top:22px;border-top:1px dashed #94a3b8;padding-top:4px;">${escapeHtml(
            activeUser.name
          )}</div>
        </div>
        <div>
          <div style="font-weight:700;color:#0f172a;">رئيس القسم</div>
          <div style="margin-top:22px;border-top:1px dashed #94a3b8;padding-top:4px;">الاسم والتوقيع</div>
        </div>
        <div>
          <div style="font-weight:700;color:#0f172a;">مدير / مديرة المدرسة</div>
          <div style="margin-top:22px;border-top:1px dashed #94a3b8;padding-top:4px;">الاعتماد والختم الرسمي</div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(container);
  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
    });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const printableWidth = pageWidth - margin * 2;
    const imgHeight = (canvas.height * printableWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = margin;
    pdf.addImage(imgData, 'PNG', margin, position, printableWidth, imgHeight);
    heightLeft -= pageHeight - margin * 2;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight + margin;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', margin, position, printableWidth, imgHeight);
      heightLeft -= pageHeight - margin * 2;
    }

    pdf.save(`كشف-دوام-المعلمين-${report.monthKey}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}
