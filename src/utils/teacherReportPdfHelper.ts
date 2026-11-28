/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import {
  SchoolStageType,
  TeacherQuotaItem,
  TeacherTask,
  UserProfile,
} from '../types.ts';
import {
  ALL_STAGES_TIMETABLES,
  STAGE_ORDER,
} from '../components/AllStagesSchoolTimetable.tsx';
import {
  STAGE_FLEXIBLE_GRACE_CONFIGS,
  STAGE_PRESENCE_CONFIGS,
} from './flexibleWorkHours.ts';
import { escapeHtml } from './printAndPdfHelper.ts';

export interface TeacherComprehensivePdfOptions {
  activeUser?: UserProfile | null;
  teachers: TeacherQuotaItem[];
  tasks: TeacherTask[];
  selectedStage: SchoolStageType;
  scopeMode: 'filtered' | 'all';
  filterSummaryLabel?: string;
  includeQuotas: boolean;
  includeTimetables: boolean;
  includeTasks: boolean;
}

export interface TeacherReportMetrics {
  totalTeachers: number;
  totalQuota: number;
  totalAssigned: number;
  totalReserve: number;
  quotaCoveragePct: number;
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  taskCompletionPct: number;
  avgAttendanceRate: number;
}

export function computeTeacherReportMetrics(
  teachers: TeacherQuotaItem[],
  tasks: TeacherTask[]
): TeacherReportMetrics {
  const totalTeachers = teachers.length;
  const totalQuota = teachers.reduce((acc, t) => acc + (t.weeklyQuota || 0), 0);
  const totalAssigned = teachers.reduce((acc, t) => acc + (t.actualClassesAssigned || 0), 0);
  const totalReserve = teachers.reduce((acc, t) => acc + (t.reserveClassesCount || 0), 0);
  const quotaCoveragePct =
    totalQuota > 0 ? Math.round((totalAssigned / totalQuota) * 100) : 0;

  const avgAttendanceRate =
    totalTeachers > 0
      ? Math.round(
          teachers.reduce((acc, t) => acc + (t.attendanceRate ?? 100), 0) / totalTeachers
        )
      : 100;

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const inProgressTasks = tasks.filter((t) => t.status !== 'completed').length;
  const taskCompletionPct =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    totalTeachers,
    totalQuota,
    totalAssigned,
    totalReserve,
    quotaCoveragePct,
    totalTasks,
    completedTasks,
    inProgressTasks,
    taskCompletionPct,
    avgAttendanceRate,
  };
}

function getPriorityLabelAr(priority: TeacherTask['priority']): string {
  if (priority === 'high') return 'عاجلة';
  if (priority === 'medium') return 'متوسطة';
  return 'عادية';
}

function getPeriodTypeLabelAr(
  type: 'assembly' | 'class' | 'break' | 'prayer' | 'activity' | 'dismissal'
): string {
  switch (type) {
    case 'assembly':
      return 'طابور / استقبال';
    case 'class':
      return 'حصة دراسية';
    case 'break':
      return 'فرصة / استراحة';
    case 'prayer':
      return 'فرصة صلاة';
    case 'activity':
      return 'نشاط';
    case 'dismissal':
      return 'انصراف';
    default:
      return 'فترة';
  }
}

export function buildTeacherComprehensiveReportHtml(
  options: TeacherComprehensivePdfOptions
): string {
  const {
    activeUser,
    teachers,
    tasks,
    selectedStage,
    scopeMode,
    filterSummaryLabel,
    includeQuotas,
    includeTimetables,
    includeTasks,
  } = options;

  const userName = activeUser?.name || 'عضو الهيئة التعليمية';
  const userCivilId = activeUser?.civilId || '294010100000';
  const userJobTitle = activeUser?.jobTitle || activeUser?.title || 'معلم / رئيس قسم';
  const userZone = activeUser?.zone || 'منطقة العاصمة التعليمية';
  const userWorkplace =
    activeUser?.workplace ||
    teachers[0]?.schoolName ||
    activeUser?.department ||
    'العاصمة — مدرسة التعليم العام';

  const currentDate = new Date().toLocaleDateString('ar-KW', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const docRefNumber = `MOE-TCH-${userCivilId.slice(-4)}-${new Date().getFullYear()}`;
  const metrics = computeTeacherReportMetrics(teachers, tasks);
  const stageMeta = ALL_STAGES_TIMETABLES[selectedStage];

  const quotasRowsHtml =
    teachers.length === 0
      ? `<tr>
          <td colspan="9" style="text-align: center; padding: 14px; color: #475569; font-weight: 700;">
            لا توجد سجلات معلمين مطابقة لنطاق العرض المحدد حالياً.
          </td>
        </tr>`
      : teachers
          .map((t, idx) => {
            const pct =
              t.weeklyQuota > 0
                ? Math.round((t.actualClassesAssigned / t.weeklyQuota) * 100)
                : 0;
            const totalLoad = t.actualClassesAssigned + t.reserveClassesCount;
            const attendance = t.attendanceRate ?? 100;
            return `
              <tr>
                <td style="text-align: center; font-weight: 700; background: #f8fafc;">${idx + 1}</td>
                <td style="text-align: right;">
                  <div style="font-weight: 800; color: #0f172a;">${escapeHtml(t.name)}</div>
                  <div style="font-size: 9px; font-family: monospace; color: #475569;">المدني: ${escapeHtml(t.civilId)}</div>
                </td>
                <td style="text-align: right;">
                  <div style="font-weight: 700;">${escapeHtml(t.subject)}</div>
                  <div style="font-size: 9px; color: #64748b;">${escapeHtml(t.department)}</div>
                </td>
                <td style="text-align: right;">
                  <div style="font-weight: 700;">${escapeHtml(t.stage === 'رياض أطفال' ? 'رياض الأطفال' : t.stage)}</div>
                  <div style="font-size: 9px; color: #64748b;">${escapeHtml(t.schoolName)}</div>
                </td>
                <td style="text-align: center; font-family: monospace; font-weight: 700;">${t.weeklyQuota}</td>
                <td style="text-align: center; font-family: monospace; font-weight: 800; color: #047857;">${t.actualClassesAssigned}</td>
                <td style="text-align: center; font-family: monospace; font-weight: 800; color: #b45309;">${t.reserveClassesCount}</td>
                <td style="text-align: center; font-family: monospace; font-weight: 800; background: #ecfdf5; color: #065f46;">${totalLoad}</td>
                <td style="text-align: center; font-family: monospace; font-weight: 700;">${pct}% · ${attendance}%</td>
              </tr>
            `;
          })
          .join('');

  const stagesSummaryRowsHtml = STAGE_ORDER.map((stg) => {
    const meta = ALL_STAGES_TIMETABLES[stg];
    const grace = STAGE_FLEXIBLE_GRACE_CONFIGS[stg];
    const presenceCfg = STAGE_PRESENCE_CONFIGS[stg];
    const isCurrent = stg === selectedStage;
    return `
      <tr style="${isCurrent ? 'background-color: #ecfdf5;' : ''}">
        <td style="text-align: right; font-weight: 800; color: ${isCurrent ? '#065f46' : '#0f172a'};">
          ${escapeHtml(meta.shortTitle)} ${isCurrent ? ' (المختارة)' : ''}
        </td>
        <td style="text-align: center; font-family: monospace; font-weight: 700;">
          ${escapeHtml(presenceCfg.officialStart12Ar)} – ${escapeHtml(presenceCfg.officialEnd12Ar)}
        </td>
        <td style="text-align: center; font-family: monospace; font-weight: 700;">
          ${escapeHtml(grace.graceStartBandAr)}
        </td>
        <td style="text-align: center; font-family: monospace; font-weight: 700;">
          ${escapeHtml(grace.graceEndBandAr)}
        </td>
        <td style="text-align: center; font-weight: 700;">
          ${escapeHtml(grace.workDurationLabelAr)}
        </td>
      </tr>
    `;
  }).join('');

  const stageScheduleRowsHtml = stageMeta.schedule
    .map((p, idx) => {
      const isBreakOrPrayer = p.type === 'break' || p.type === 'prayer';
      return `
        <tr style="${isBreakOrPrayer ? 'background-color: #fffbeb;' : ''}">
          <td style="text-align: center; font-weight: 700; font-family: monospace;">${idx + 1}</td>
          <td style="text-align: right; font-weight: 800; color: #0f172a;">${escapeHtml(p.periodName)}</td>
          <td style="text-align: center; font-family: monospace; font-weight: 700;">${escapeHtml(p.startTime)}</td>
          <td style="text-align: center; font-family: monospace; font-weight: 700;">${escapeHtml(p.endTime)}</td>
          <td style="text-align: center; font-family: monospace; font-weight: 700;">${p.durationMinutes} د</td>
          <td style="text-align: right; font-size: 9.5px; color: #334155;">
            <strong style="color: #065f46;">${getPeriodTypeLabelAr(p.type)}:</strong> ${escapeHtml(p.description)}
          </td>
        </tr>
      `;
    })
    .join('');

  const tasksRowsHtml =
    tasks.length === 0
      ? `<tr>
          <td colspan="7" style="text-align: center; padding: 14px; color: #475569; font-weight: 700;">
            لا توجد مهام تدريسية مسجلة ضمن نطاق العرض المحدد حالياً.
          </td>
        </tr>`
      : tasks
          .map((task, idx) => {
            const isCompleted = task.status === 'completed';
            const subTotal = task.subtasks.length;
            const subDone = task.subtasks.filter((s) => s.completed).length;
            const metaLine = [task.subject, task.gradeLevel, task.period, task.dutyLocation]
              .filter(Boolean)
              .join(' · ');
            return `
              <tr>
                <td style="text-align: center; font-weight: 700; font-family: monospace; background: #f8fafc;">${idx + 1}</td>
                <td style="text-align: right;">
                  <div style="font-weight: 800; color: #0f172a;">${escapeHtml(task.title)}</div>
                  ${
                    task.description
                      ? `<div style="font-size: 9px; color: #475569; margin-top: 2px;">${escapeHtml(task.description)}</div>`
                      : ''
                  }
                </td>
                <td style="text-align: right; font-weight: 700;">${escapeHtml(task.category)}</td>
                <td style="text-align: right; font-size: 9.5px; color: #334155;">${escapeHtml(metaLine || 'عام — المدرسة')}</td>
                <td style="text-align: center; font-weight: 800; color: ${
                  task.priority === 'high' ? '#b91c1c' : task.priority === 'medium' ? '#b45309' : '#334155'
                };">
                  ${getPriorityLabelAr(task.priority)}
                </td>
                <td style="text-align: center; font-family: monospace; font-weight: 700;">${escapeHtml(task.dueDate)}</td>
                <td style="text-align: center; font-weight: 800; color: ${
                  isCompleted ? '#047857' : '#b45309'
                }; background: ${isCompleted ? '#ecfdf5' : '#fffbeb'};">
                  <div>${isCompleted ? 'مكتملة ✓' : 'قيد التنفيذ'}</div>
                  ${
                    subTotal > 0
                      ? `<div style="font-size: 8.5px; font-family: monospace; color: #475569;">(${subDone}/${subTotal} بنود)</div>`
                      : ''
                  }
                </td>
              </tr>
            `;
          })
          .join('');

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>الكشف الشامل لمهام المعلم والنصاب وتواقيت الدوام — ${escapeHtml(userName)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm 10mm;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      background: #ffffff;
      color: #0f172a;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      direction: rtl;
      font-size: 10.5px;
      line-height: 1.4;
      margin: 0;
      padding: 0;
    }
    .page-sheet {
      width: 100%;
      max-width: 210mm;
      margin: 0 auto;
      padding: 6mm 8mm;
      background: #ffffff;
    }
    .header-table {
      width: 100%;
      border-bottom: 2.5px solid #047857;
      padding-bottom: 8px;
      margin-bottom: 10px;
      border-collapse: collapse;
    }
    .header-right {
      text-align: right;
      width: 36%;
      vertical-align: top;
    }
    .header-center {
      text-align: center;
      width: 28%;
      vertical-align: middle;
    }
    .header-left {
      text-align: left;
      width: 36%;
      vertical-align: top;
    }
    .title-banner {
      background: linear-gradient(135deg, #064e3b 0%, #047857 100%);
      color: #ffffff;
      padding: 8px 12px;
      border-radius: 8px;
      text-align: center;
      margin-bottom: 10px;
      border: 1px solid #065f46;
    }
    .meta-box {
      background: #f8fafc;
      border: 1.5px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 10px;
      margin-bottom: 10px;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 5px 12px;
    }
    .meta-item {
      display: flex;
      gap: 5px;
      align-items: baseline;
    }
    .meta-label {
      color: #475569;
      font-weight: 700;
      font-size: 10px;
      white-space: nowrap;
    }
    .meta-val {
      color: #0f172a;
      font-weight: 800;
      font-size: 10.5px;
    }
    .stats-row {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 12px;
    }
    .stat-card {
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 6px 8px;
      text-align: center;
    }
    .stat-card-title {
      font-size: 9px;
      color: #475569;
      font-weight: 700;
    }
    .stat-card-val {
      font-size: 13px;
      font-weight: 900;
      color: #047857;
      font-family: monospace;
      margin-top: 2px;
    }
    .section-heading {
      background: #0f172a;
      color: #ffffff;
      padding: 6px 10px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 800;
      margin-top: 10px;
      margin-bottom: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .sub-heading {
      font-size: 10px;
      font-weight: 800;
      color: #064e3b;
      margin: 8px 0 4px;
    }
    table.report-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
      page-break-inside: auto;
    }
    table.report-table thead {
      display: table-header-group;
    }
    table.report-table tr {
      page-break-inside: avoid;
    }
    table.report-table th,
    table.report-table td {
      border: 1px solid #475569;
      padding: 4.5px 6px;
      font-size: 9.8px;
    }
    table.report-table th {
      background-color: #1e293b;
      color: #ffffff;
      font-weight: 800;
      text-align: center;
    }
    table.report-table tbody tr:nth-child(even) {
      background-color: #f8fafc;
    }
    .signatures-table {
      width: 100%;
      margin-top: 14px;
      border-top: 1.5px dashed #94a3b8;
      padding-top: 10px;
      page-break-inside: avoid;
      border-collapse: collapse;
    }
    .sig-cell {
      text-align: center;
      vertical-align: top;
      width: 33.33%;
    }
    .sig-title {
      font-size: 10.5px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 3px;
    }
    .sig-subtitle {
      font-size: 9px;
      color: #64748b;
    }
    .stamp-box {
      width: 80px;
      height: 80px;
      border: 2px dashed #047857;
      border-radius: 50%;
      margin: 2px auto;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #047857;
      font-size: 8px;
      font-weight: 800;
      line-height: 1.25;
      transform: rotate(-4deg);
    }
    .doc-footer {
      margin-top: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 8.5px;
      color: #64748b;
      border-top: 1px solid #e2e8f0;
      padding-top: 5px;
    }
  </style>
</head>
<body>
  <div class="page-sheet">
    <!-- Official MOE Header -->
    <table class="header-table">
      <tr>
        <td class="header-right">
          <div style="font-size: 12.5px; font-weight: 900; color: #064e3b;">العاصمة</div>
          <div style="font-size: 11.5px; font-weight: 800; color: #0f172a;">منظومة إنجاز</div>
          <div style="font-size: 9.5px; color: #475569; margin-top: 2px;">${escapeHtml(userZone)}</div>
          <div style="font-size: 9.5px; color: #64748b;">${escapeHtml(userWorkplace)}</div>
        </td>
        <td class="header-center">
          <img src="/moe-injaz-official-logo.jpeg" alt="شعار منظومة إنجاز" style="width: 50px; height: 50px; object-fit: contain; border-radius: 10px; border: 1.5px solid #d97706;" />
          <div style="font-size: 8.5px; font-weight: 800; color: #047857; margin-top: 2px;">منظومة إنجاز المعتمدة</div>
        </td>
        <td class="header-left">
          <div style="font-size: 9.5px; font-weight: 700; color: #064e3b;">التاريخ: ${escapeHtml(currentDate)}</div>
          <div style="font-size: 9px; font-family: monospace; color: #334155; margin-top: 2px;">الرقم المرجعي: ${escapeHtml(docRefNumber)}</div>
          <div style="font-size: 9px; color: #64748b;">العام الدراسي: 2026 / 2027 م</div>
          <div style="display: inline-block; background-color: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; border-radius: 4px; padding: 1px 6px; font-size: 8px; font-weight: 800; margin-top: 3px;">
            كشف رسمي شامل A4
          </div>
        </td>
      </tr>
    </table>

    <!-- Banner -->
    <div class="title-banner">
      <div style="font-size: 13px; font-weight: 900;">
        الكشف الشامل لمنظومة مهام المعلم والنصاب وتواقيت الدوام المدرسي
      </div>
      <div style="font-size: 9.5px; opacity: 0.95; margin-top: 2px;">
        توثيق رسمي لأنصبة الحصص الأسبوعية، جداول الدوام المرن للمراحل الأربع، وسجل المهام التربوية
      </div>
    </div>

    <!-- Metadata Card -->
    <div class="meta-box">
      <div class="meta-grid">
        <div class="meta-item">
          <span class="meta-label">مُعدّ الكشف:</span>
          <span class="meta-val">${escapeHtml(userName)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">الرقم المدني:</span>
          <span class="meta-val" style="font-family: monospace;">${escapeHtml(userCivilId)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">المسمى الوظيفي:</span>
          <span class="meta-val">${escapeHtml(userJobTitle)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">المدرسة / الجهة:</span>
          <span class="meta-val">${escapeHtml(userWorkplace)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">المرحلة المختارة:</span>
          <span class="meta-val">${escapeHtml(stageMeta.shortTitle)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">نطاق التقرير:</span>
          <span class="meta-val" style="color: #047857;">
            ${scopeMode === 'filtered' && filterSummaryLabel ? escapeHtml(filterSummaryLabel) : 'جميع السجلات المعتمدة'}
          </span>
        </div>
      </div>
    </div>

    <!-- 4 KPI Cards -->
    <div class="stats-row">
      <div class="stat-card">
        <div class="stat-card-title">إجمالي المعلمين</div>
        <div class="stat-card-val">${metrics.totalTeachers}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-title">الحصص المسندة / النصاب</div>
        <div class="stat-card-val">${metrics.totalAssigned} / ${metrics.totalQuota} (${metrics.quotaCoveragePct}%)</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-title">حصص الاحتياط</div>
        <div class="stat-card-val" style="color: #b45309;">${metrics.totalReserve}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-title">إنجاز المهام التربوية</div>
        <div class="stat-card-val">${metrics.completedTasks} / ${metrics.totalTasks} (${metrics.taskCompletionPct}%)</div>
      </div>
    </div>

    ${
      includeQuotas
        ? `
      <div class="section-heading">
        <span>أولاً: كشف أنصبة المعلمين والأعباء التدريسية الأسبوعية</span>
        <span style="font-family: monospace; font-size: 9.5px;">العدد: ${metrics.totalTeachers}</span>
      </div>
      <table class="report-table">
        <thead>
          <tr>
            <th style="width: 28px;">م</th>
            <th style="text-align: right;">اسم المعلم / الرقم المدني</th>
            <th style="text-align: right;">المادة والقسم</th>
            <th style="text-align: right;">المرحلة والمدرسة</th>
            <th style="width: 44px;">النصاب</th>
            <th style="width: 44px;">الفعلي</th>
            <th style="width: 46px;">الاحتياط</th>
            <th style="width: 48px; background: #064e3b;">الإجمالي</th>
            <th style="width: 68px;">التغطية / الحضور</th>
          </tr>
        </thead>
        <tbody>
          ${quotasRowsHtml}
        </tbody>
        ${
          teachers.length > 0
            ? `<tfoot>
                <tr style="background-color: #e2e8f0; font-weight: 900;">
                  <td colspan="4" style="text-align: right; font-weight: 900;">المجموع الكلي للأنصبة والأعباء التدريسية:</td>
                  <td style="text-align: center; font-family: monospace;">${metrics.totalQuota}</td>
                  <td style="text-align: center; font-family: monospace; color: #047857;">${metrics.totalAssigned}</td>
                  <td style="text-align: center; font-family: monospace; color: #b45309;">${metrics.totalReserve}</td>
                  <td style="text-align: center; font-family: monospace; background: #d1fae5; color: #065f46;">${metrics.totalAssigned + metrics.totalReserve}</td>
                  <td style="text-align: center; font-family: monospace;">${metrics.quotaCoveragePct}% · ${metrics.avgAttendanceRate}%</td>
                </tr>
              </tfoot>`
            : ''
        }
      </table>
    `
        : ''
    }

    ${
      includeTimetables
        ? `
      <div class="section-heading">
        <span>ثانياً: تواقيت الدوام المدرسي والدوام المرن للمراحل الأربع</span>
        <span style="font-size: 9.5px;">${escapeHtml(stageMeta.shortTitle)}</span>
      </div>
      <div class="sub-heading">1. مقارنة الدوام الرسمي وسماح الدوام المرن للمراحل الأربع</div>
      <table class="report-table">
        <thead>
          <tr>
            <th style="text-align: right;">المرحلة التعليمية</th>
            <th>الدوام الرسمي</th>
            <th>سماح البداية المرن</th>
            <th>سماح النهاية المرن</th>
            <th>صافي مدة الدوام</th>
          </tr>
        </thead>
        <tbody>
          ${stagesSummaryRowsHtml}
        </tbody>
      </table>

      <div class="sub-heading">2. جدول الحصص والفرص التفصيلي — ${escapeHtml(stageMeta.title)} (${escapeHtml(stageMeta.periodsCountLabel)})</div>
      <table class="report-table">
        <thead>
          <tr>
            <th style="width: 28px;">م</th>
            <th style="text-align: right; width: 24%;">الحصة / الفترة</th>
            <th style="width: 65px;">من</th>
            <th style="width: 65px;">إلى</th>
            <th style="width: 48px;">المدة</th>
            <th style="text-align: right;">الوصف والتنظيم الزمني</th>
          </tr>
        </thead>
        <tbody>
          ${stageScheduleRowsHtml}
        </tbody>
      </table>
    `
        : ''
    }

    ${
      includeTasks
        ? `
      <div class="section-heading">
        <span>ثالثاً: كشف مهام المعلم والأنشطة والخطط التربوية</span>
        <span style="font-family: monospace; font-size: 9.5px;">المكتمل: ${metrics.completedTasks} من ${metrics.totalTasks}</span>
      </div>
      <table class="report-table">
        <thead>
          <tr>
            <th style="width: 28px;">م</th>
            <th style="text-align: right; width: 31%;">عنوان المهمة والوصف</th>
            <th style="text-align: right; width: 17%;">التصنيف</th>
            <th style="text-align: right; width: 18%;">المادة / الصف / الموقع</th>
            <th style="width: 52px;">الأولوية</th>
            <th style="width: 68px;">الاستحقاق</th>
            <th style="width: 74px;">الحالة</th>
          </tr>
        </thead>
        <tbody>
          ${tasksRowsHtml}
        </tbody>
      </table>
    `
        : ''
    }

    <!-- Official MOE Signatures -->
    <table class="signatures-table">
      <tr>
        <td class="sig-cell">
          <div class="sig-title">المعلم / المعدّ</div>
          <div class="sig-subtitle">المقر بصحة البيانات والأنصبة</div>
          <div style="font-weight: 800; color: #0f172a; margin-top: 14px;">${escapeHtml(userName)}</div>
          <div style="font-size: 8.5px; color: #047857; margin-top: 3px;">✓ موقع إلكترونياً</div>
        </td>
        <td class="sig-cell">
          <div class="stamp-box">
            <span>العاصمة</span>
            <span style="font-size: 9px; margin: 1px 0;">منظومة إنجاز</span>
            <span>الختم المعتمد</span>
            <span style="font-size: 6.5px; font-family: monospace; margin-top: 1px;">VERIFIED</span>
          </div>
        </td>
        <td class="sig-cell">
          <div class="sig-title">رئيس القسم / مدير المدرسة</div>
          <div class="sig-subtitle">يعتمد بعد التدقيق والمطابقة</div>
          <div style="font-weight: 800; color: #0f172a; margin-top: 14px;">مدير المدرسة / الموجه الفني</div>
          <div style="font-size: 8.5px; color: #047857; margin-top: 3px;">✓ جاهز للاعتماد الإداري</div>
        </td>
      </tr>
    </table>

    <!-- Digital Verification Footer -->
    <div class="doc-footer">
      <span>منظومة إنجاز الرسمية — العاصمة</span>
      <span style="font-family: monospace;">رمز التحقق: KW-INJAZ-TCH-${escapeHtml(userCivilId)}</span>
      <span>مستند رسمي بمقاس A4</span>
    </div>
  </div>
</body>
</html>`;
}

function fallbackWindowPrint() {
  document.body.classList.add('document-print-active');
  const cleanup = () => {
    document.body.classList.remove('document-print-active');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  setTimeout(() => {
    window.focus();
    try {
      window.print();
    } catch (e) {
      console.error('Print failed:', e);
    }
    setTimeout(cleanup, 3000);
  }, 150);
}

/**
 * Triggers native AirPrint / A4 browser print via an isolated dedicated iframe
 */
export function triggerTeacherReportAirPrint(
  options: TeacherComprehensivePdfOptions
): void {
  const htmlContent = buildTeacherComprehensiveReportHtml(options);

  try {
    let iframe = document.getElementById('dedicated-print-iframe') as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement('iframe');
      iframe.id = 'dedicated-print-iframe';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.zIndex = '-9999';
      document.body.appendChild(iframe);
    }

    const iframeDoc = iframe.contentWindow?.document;
    if (iframeDoc && iframe.contentWindow) {
      iframeDoc.open();
      iframeDoc.write(htmlContent);
      iframeDoc.close();

      setTimeout(() => {
        try {
          iframe?.contentWindow?.focus();
          iframe?.contentWindow?.print();
        } catch (printErr) {
          console.warn('Iframe print error, falling back to window.print:', printErr);
          fallbackWindowPrint();
        }
      }, 350);
      return;
    }
  } catch (err) {
    console.warn('Isolated iframe preparation failed, using window.print fallback:', err);
  }

  fallbackWindowPrint();
}

/**
 * Generates and downloads a multi-page standalone A4 PDF file using html2canvas + jsPDF
 */
export async function downloadTeacherComprehensivePdf(
  options: TeacherComprehensivePdfOptions,
  onProgress?: (msg: string) => void
): Promise<boolean> {
  onProgress?.('جارٍ تجهيز الكشف الشامل بصيغة A4...');

  const htmlContent = buildTeacherComprehensiveReportHtml(options);
  const safeName = (options.activeUser?.name || 'المعلم').replace(/\s+/g, '_');
  const dateTag = new Date().toISOString().split('T')[0];

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.top = '-99999px';
  container.style.left = '0';
  container.style.width = '794px';
  container.style.backgroundColor = '#ffffff';
  container.style.zIndex = '-99999';
  container.innerHTML = htmlContent;

  document.body.appendChild(container);

  try {
    const images = container.querySelectorAll('img');
    await Promise.all(
      Array.from(images).map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete) resolve(true);
            else {
              img.onload = () => resolve(true);
              img.onerror = () => resolve(true);
            }
          })
      )
    );

    onProgress?.('جارٍ معالجة الصفحات بدقة طباعة عالية...');

    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    onProgress?.('جارٍ تقسيم الصفحات وإنشاء ملف PDF...');

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidthMm = 210;
    const pageHeightMm = 297;
    const marginMm = 6;
    const contentWidthMm = pageWidthMm - marginMm * 2;
    const contentHeightMm = pageHeightMm - marginMm * 2;

    // Pixels on source canvas that correspond to one A4 content page
    const pxPerMm = canvas.width / contentWidthMm;
    const pageSliceHeightPx = Math.max(1, Math.floor(contentHeightMm * pxPerMm));

    let offsetY = 0;
    let pageIndex = 0;

    while (offsetY < canvas.height) {
      const sliceHeightPx = Math.min(pageSliceHeightPx, canvas.height - offsetY);
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceHeightPx;

      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(
          canvas,
          0,
          offsetY,
          canvas.width,
          sliceHeightPx,
          0,
          0,
          canvas.width,
          sliceHeightPx
        );
      }

      const pageImgData = pageCanvas.toDataURL('image/jpeg', 0.95);
      const drawnHeightMm = sliceHeightPx / pxPerMm;

      if (pageIndex > 0) {
        pdf.addPage();
      }
      pdf.addImage(
        pageImgData,
        'JPEG',
        marginMm,
        marginMm,
        contentWidthMm,
        drawnHeightMm
      );

      offsetY += sliceHeightPx;
      pageIndex += 1;
    }

    const fileName = `كشف_مهام_المعلم_والنصاب_${safeName}_${dateTag}.pdf`;
    pdf.save(fileName);

    onProgress?.(`تم تنزيل ملف PDF بنجاح (${pageIndex} ${pageIndex === 1 ? 'صفحة' : 'صفحات'})`);
    return true;
  } catch (err) {
    console.error('Failed to generate Teacher Comprehensive PDF via html2canvas:', err);
    try {
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `كشف_مهام_المعلم_والنصاب_${safeName}_${dateTag}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onProgress?.('تم تنزيل نسخة الكشف المستقلة بنجاح');
      return true;
    } catch (fallbackErr) {
      console.error('Fallback download failed:', fallbackErr);
      return false;
    }
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}
