/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { UserProfile, WeeklyAchievementItem } from '../types.ts';
import { getKuwaitGregorianDate, getKuwaitHijriDate } from './kuwaitDates.ts';

export interface GeneratePdfOptions {
  activeUser: UserProfile;
  matrixData: WeeklyAchievementItem[];
  grandTotal: number;
  stageLabel?: string;
  /** When true (default), only items with weekly total > 0 are printed */
  completedOnly?: boolean;
  /** Optional employee / report notes printed below the table */
  notes?: string;
}

export interface PreparedAchievementRow {
  displayIndex: number;
  item: WeeklyAchievementItem;
  rowTotal: number;
  percentage: number;
}

export interface PreparedAchievementReport {
  completedOnly: boolean;
  rows: PreparedAchievementRow[];
  totalApprovedItems: number;
  completedItemsCount: number;
  computedGrandTotal: number;
  dayTotals: {
    sun: number;
    mon: number;
    tue: number;
    wed: number;
    thu: number;
  };
  dailyAvg: string;
  topCategoryName: string;
  topCategoryCount: number;
  gregorianDate: string;
  hijriDate: string;
  weekRangeLabel: string;
  docRefNumber: string;
  zoneLabel: string;
  departmentHeaderLabel: string;
  stageDisplayLabel: string;
  workplaceLabel: string;
  jobTitleLabel: string;
  civilIdLabel: string;
  notes: string;
}

export function escapeHtml(str: string | undefined | null): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getKuwaitWorkweekRange(baseDate: Date = new Date()): string {
  try {
    const dayOfWeek = baseDate.getDay(); // 0 = Sun ... 6 = Sat
    const sunday = new Date(baseDate);
    sunday.setDate(baseDate.getDate() - dayOfWeek);
    const thursday = new Date(sunday);
    thursday.setDate(sunday.getDate() + 4);

    const fmt = new Intl.DateTimeFormat('ar-KW', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return `الأحد ${fmt.format(sunday)} – الخميس ${fmt.format(thursday)}`;
  } catch {
    return 'الأحد – الخميس (أسبوع العمل الحالي)';
  }
}

export function getAchievementItemTotal(item: WeeklyAchievementItem): number {
  return (
    (item.counts.sun || 0) +
    (item.counts.mon || 0) +
    (item.counts.tue || 0) +
    (item.counts.wed || 0) +
    (item.counts.thu || 0)
  );
}

/**
 * Single source of truth used by both the live A4 Preview Modal and the HTML/PDF Print Engine.
 */
export function prepareAchievementReportSummary({
  activeUser,
  matrixData,
  grandTotal,
  stageLabel,
  completedOnly = true,
  notes,
}: GeneratePdfOptions): PreparedAchievementReport {
  const safeMatrix = Array.isArray(matrixData) ? matrixData : [];

  const allWithTotals = safeMatrix.map((item) => ({
    item,
    rowTotal: getAchievementItemTotal(item),
  }));

  const completedEntries = allWithTotals.filter((entry) => entry.rowTotal > 0);
  const selectedEntries = completedOnly ? completedEntries : allWithTotals;

  const summedTotal = allWithTotals.reduce((acc, entry) => acc + entry.rowTotal, 0);
  const computedGrandTotal = summedTotal > 0 ? summedTotal : Math.max(0, grandTotal || 0);

  const dayTotals = {
    sun: safeMatrix.reduce((acc, item) => acc + (item.counts.sun || 0), 0),
    mon: safeMatrix.reduce((acc, item) => acc + (item.counts.mon || 0), 0),
    tue: safeMatrix.reduce((acc, item) => acc + (item.counts.tue || 0), 0),
    wed: safeMatrix.reduce((acc, item) => acc + (item.counts.wed || 0), 0),
    thu: safeMatrix.reduce((acc, item) => acc + (item.counts.thu || 0), 0),
  };

  let topCategoryName = 'لا يوجد إنجاز مسجل';
  let topCategoryCount = 0;
  for (const entry of completedEntries) {
    if (entry.rowTotal > topCategoryCount) {
      topCategoryCount = entry.rowTotal;
      topCategoryName = entry.item.name;
    }
  }

  const rows: PreparedAchievementRow[] = selectedEntries.map((entry, index) => ({
    displayIndex: index + 1,
    item: entry.item,
    rowTotal: entry.rowTotal,
    percentage:
      computedGrandTotal > 0
        ? Math.round((entry.rowTotal / computedGrandTotal) * 100)
        : 0,
  }));

  const now = new Date();
  const gregorianDate = getKuwaitGregorianDate(now);
  const hijriDate = getKuwaitHijriDate(now);
  const weekRangeLabel = getKuwaitWorkweekRange(now);

  const civilDigits = (activeUser.civilId || '').replace(/\D/g, '');
  const civilSuffix = civilDigits.length >= 4 ? civilDigits.slice(-4) : '0000';
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const docRefNumber = `MOE-CAP-LV-${civilSuffix}-${yyyy}${mm}${dd}`;

  const zoneLabel = activeUser.zone?.trim() || 'منطقة العاصمة التعليمية';
  const departmentHeaderLabel = 'قسم الإجازات والدوام';
  const stageDisplayLabel =
    stageLabel?.trim() || activeUser.department?.trim() || 'قسم الإجازات والدوام';
  const workplaceLabel =
    activeUser.department?.trim() ||
    activeUser.workplace?.trim() ||
    'قسم الإجازات والدوام — منطقة العاصمة التعليمية';
  const jobTitleLabel =
    activeUser.jobTitle?.trim() || activeUser.title?.trim() || 'موظف مختص';
  const civilIdLabel = activeUser.civilId?.trim() || '—';

  return {
    completedOnly,
    rows,
    totalApprovedItems: safeMatrix.length,
    completedItemsCount: completedEntries.length,
    computedGrandTotal,
    dayTotals,
    dailyAvg: (computedGrandTotal / 5).toFixed(1),
    topCategoryName,
    topCategoryCount,
    gregorianDate,
    hijriDate,
    weekRangeLabel,
    docRefNumber,
    zoneLabel,
    departmentHeaderLabel,
    stageDisplayLabel,
    workplaceLabel,
    jobTitleLabel,
    civilIdLabel,
    notes: (notes || '').trim(),
  };
}

function formatDayCell(val: number): string {
  const num = val || 0;
  if (num === 0) {
    return `<span class="cell-zero">0</span>`;
  }
  return `<span class="cell-active">${num}</span>`;
}

/**
 * Builds the scoped styles + report DOM fragment so it can be embedded safely
 * both in a standalone print iframe and inside an offscreen PDF rendering div
 * without leaking CSS onto the host application.
 */
function buildScopedAchievementReportFragment(options: GeneratePdfOptions): string {
  const report = prepareAchievementReportSummary(options);
  const { activeUser } = options;

  const rowsHtml =
    report.rows.length > 0
      ? report.rows
          .map((row) => {
            const { item, displayIndex, rowTotal, percentage } = row;
            return `
              <tr>
                <td class="col-idx">${displayIndex}</td>
                <td class="col-item">
                  <div class="item-title">
                    <span>${escapeHtml(item.name)}</span>
                    <span class="item-code">بند #${item.number}</span>
                  </div>
                  ${
                    item.shortDesc
                      ? `<div class="item-desc">${escapeHtml(item.shortDesc)}</div>`
                      : ''
                  }
                </td>
                <td class="col-num">${formatDayCell(item.counts.sun)}</td>
                <td class="col-num">${formatDayCell(item.counts.mon)}</td>
                <td class="col-num">${formatDayCell(item.counts.tue)}</td>
                <td class="col-num">${formatDayCell(item.counts.wed)}</td>
                <td class="col-num">${formatDayCell(item.counts.thu)}</td>
                <td class="col-total">${rowTotal}</td>
                <td class="col-pct">${percentage}%</td>
              </tr>
            `;
          })
          .join('')
      : `
        <tr>
          <td colspan="9" class="empty-table-cell">
            لا توجد بنود منجزة (أكبر من صفر) مسجّلة خلال هذا الأسبوع حتى تاريخ إعداد التقرير.
          </td>
        </tr>
      `;

  const notesHtml = report.notes
    ? `
      <div class="notes-box">
        <div class="notes-header">ملاحظات الموظف / التقرير</div>
        <div class="notes-body">${escapeHtml(report.notes)}</div>
      </div>
    `
    : '';

  return `
    <style>
      .moe-a4-report,
      .moe-a4-report *,
      .moe-a4-report *::before,
      .moe-a4-report *::after {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      .moe-a4-report {
        width: 100%;
        max-width: 210mm;
        margin: 0 auto;
        padding: 7mm 8mm;
        background: #ffffff;
        color: #0f172a;
        font-family: 'Cairo', 'Tajawal', 'Segoe UI', system-ui, -apple-system, sans-serif;
        direction: rtl;
        font-size: 10.5px;
        line-height: 1.45;
      }

      .moe-a4-report .header-wrap {
        width: 100%;
        border-collapse: collapse;
        border-bottom: 2px solid #064e3b;
        margin-bottom: 3px;
      }

      .moe-a4-report .header-accent-rule {
        height: 2px;
        background: #d97706;
        margin-bottom: 10px;
      }

      .moe-a4-report .header-wrap td {
        padding-bottom: 8px;
        vertical-align: top;
      }

      .moe-a4-report .hdr-right {
        width: 38%;
        text-align: right;
      }

      .moe-a4-report .hdr-center {
        width: 22%;
        text-align: center;
        vertical-align: middle !important;
      }

      .moe-a4-report .hdr-left {
        width: 40%;
        text-align: left;
      }

      .moe-a4-report .ministry-country {
        font-size: 13px;
        font-weight: 900;
        color: #064e3b;
        line-height: 1.3;
      }

      .moe-a4-report .ministry-name {
        font-size: 12px;
        font-weight: 800;
        color: #0f172a;
        line-height: 1.35;
      }

      .moe-a4-report .ministry-zone {
        font-size: 10.5px;
        font-weight: 700;
        color: #334155;
        margin-top: 2px;
      }

      .moe-a4-report .ministry-dept {
        font-size: 10.5px;
        font-weight: 800;
        color: #047857;
      }

      .moe-a4-report .logo-frame {
        width: 50px;
        height: 50px;
        margin: 0 auto 3px auto;
        border-radius: 10px;
        border: 1.5px solid #cbd5e1;
        background: #0f172a;
        padding: 2px;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }

      .moe-a4-report .logo-frame img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        border-radius: 7px;
      }

      .moe-a4-report .logo-caption {
        font-size: 8.5px;
        font-weight: 800;
        color: #475569;
      }

      .moe-a4-report .meta-line {
        font-size: 9.5px;
        color: #334155;
        line-height: 1.55;
      }

      .moe-a4-report .meta-line strong {
        color: #0f172a;
        font-weight: 800;
      }

      .moe-a4-report .mono-num {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-variant-numeric: tabular-nums;
      }

      .moe-a4-report .title-band {
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-top: 2.5px solid #064e3b;
        border-radius: 6px;
        padding: 8px 12px;
        text-align: center;
        margin-bottom: 10px;
      }

      .moe-a4-report .title-main {
        font-size: 13.5px;
        font-weight: 900;
        color: #0f172a;
      }

      .moe-a4-report .title-sub {
        font-size: 9.5px;
        font-weight: 600;
        color: #475569;
        margin-top: 2px;
      }

      .moe-a4-report .emp-card {
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        overflow: hidden;
        margin-bottom: 10px;
      }

      .moe-a4-report .emp-table {
        width: 100%;
        border-collapse: collapse;
      }

      .moe-a4-report .emp-table td {
        padding: 5px 8px;
        border: 1px solid #e2e8f0;
        font-size: 10px;
      }

      .moe-a4-report .emp-k {
        background: #f8fafc;
        color: #475569;
        font-weight: 700;
        width: 15%;
        white-space: nowrap;
      }

      .moe-a4-report .emp-v {
        background: #ffffff;
        color: #0f172a;
        font-weight: 800;
        width: 35%;
      }

      .moe-a4-report .kpi-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 7px;
        margin-bottom: 11px;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .moe-a4-report .kpi-card {
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        padding: 6px 8px;
        background: #ffffff;
        text-align: center;
      }

      .moe-a4-report .kpi-card-accent {
        background: #f0fdf4;
        border-color: #86efac;
      }

      .moe-a4-report .kpi-label {
        font-size: 9px;
        font-weight: 700;
        color: #475569;
      }

      .moe-a4-report .kpi-value {
        font-size: 13.5px;
        font-weight: 900;
        color: #0f172a;
        margin-top: 2px;
        font-variant-numeric: tabular-nums;
      }

      .moe-a4-report .kpi-value-emerald {
        color: #065f46;
      }

      .moe-a4-report .kpi-value-text {
        font-size: 10px;
        font-weight: 800;
        color: #0f172a;
        margin-top: 3px;
        line-height: 1.3;
      }

      .moe-a4-report .kpi-sub {
        font-size: 8.5px;
        color: #64748b;
        font-weight: 600;
      }

      .moe-a4-report table.data-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 10px;
        page-break-inside: auto;
      }

      .moe-a4-report table.data-table thead {
        display: table-header-group;
      }

      .moe-a4-report table.data-table tr {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .moe-a4-report table.data-table th {
        background: #0f172a;
        color: #ffffff;
        font-weight: 800;
        font-size: 9.5px;
        padding: 6px 5px;
        border: 1px solid #334155;
        text-align: center;
        white-space: nowrap;
      }

      .moe-a4-report table.data-table th.th-item {
        text-align: right;
        padding-right: 8px;
      }

      .moe-a4-report table.data-table th.th-total {
        background: #064e3b;
      }

      .moe-a4-report table.data-table td {
        border: 1px solid #cbd5e1;
        padding: 5px 5px;
        font-size: 10px;
        vertical-align: middle;
      }

      .moe-a4-report table.data-table tbody tr:nth-child(even) {
        background: #f8fafc;
      }

      .moe-a4-report .col-idx {
        width: 30px;
        text-align: center;
        font-weight: 800;
        color: #475569;
        background: #f1f5f9;
        font-variant-numeric: tabular-nums;
      }

      .moe-a4-report .col-item {
        text-align: right;
        padding-right: 8px !important;
      }

      .moe-a4-report .item-title {
        font-weight: 800;
        color: #0f172a;
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 6px;
      }

      .moe-a4-report .item-code {
        font-size: 8.5px;
        font-weight: 700;
        color: #64748b;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }

      .moe-a4-report .item-desc {
        font-size: 8.5px;
        color: #64748b;
        font-weight: 500;
        margin-top: 1px;
      }

      .moe-a4-report .col-num {
        width: 44px;
        text-align: center;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-variant-numeric: tabular-nums;
      }

      .moe-a4-report .cell-zero {
        color: #94a3b8;
        font-weight: 500;
      }

      .moe-a4-report .cell-active {
        color: #0f172a;
        font-weight: 800;
      }

      .moe-a4-report .col-total {
        width: 58px;
        text-align: center;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-variant-numeric: tabular-nums;
        font-weight: 900;
        font-size: 11px;
        color: #065f46;
        background: #ecfdf5;
      }

      .moe-a4-report .col-pct {
        width: 46px;
        text-align: center;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-variant-numeric: tabular-nums;
        font-weight: 700;
        font-size: 9.5px;
        color: #475569;
      }

      .moe-a4-report .empty-table-cell {
        text-align: center;
        padding: 18px 12px !important;
        color: #475569;
        font-weight: 700;
        background: #f8fafc;
      }

      .moe-a4-report .tfoot-daily td {
        background: #f1f5f9;
        font-weight: 800;
        color: #0f172a;
        border-top: 2px solid #475569;
      }

      .moe-a4-report .tfoot-daily .col-total {
        background: #d1fae5;
        color: #064e3b;
        font-size: 11.5px;
      }

      .moe-a4-report .tfoot-grand td {
        background: #0f172a;
        color: #ffffff;
        font-weight: 900;
        border-color: #1e293b;
        padding: 7px 10px;
      }

      .moe-a4-report .tfoot-grand-val {
        background: #065f46 !important;
        color: #ffffff !important;
        text-align: center;
        font-size: 12.5px;
        font-variant-numeric: tabular-nums;
      }

      .moe-a4-report .notes-box {
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        overflow: hidden;
        margin-bottom: 12px;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .moe-a4-report .notes-header {
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
        padding: 5px 10px;
        font-size: 10px;
        font-weight: 800;
        color: #0f172a;
      }

      .moe-a4-report .notes-body {
        padding: 8px 10px;
        font-size: 10px;
        color: #1e293b;
        white-space: pre-wrap;
        word-break: break-word;
        line-height: 1.6;
        background: #ffffff;
      }

      .moe-a4-report .signatures-block {
        margin-top: 12px;
        padding-top: 12px;
        border-top: 1.5px solid #cbd5e1;
        break-inside: avoid;
        page-break-inside: avoid;
      }

      .moe-a4-report .sig-table {
        width: 100%;
        border-collapse: collapse;
      }

      .moe-a4-report .sig-cell {
        width: 33.33%;
        text-align: center;
        vertical-align: top;
        padding: 0 8px;
      }

      .moe-a4-report .sig-role {
        font-size: 10.5px;
        font-weight: 800;
        color: #0f172a;
      }

      .moe-a4-report .sig-sub {
        font-size: 9px;
        color: #64748b;
        margin-top: 2px;
      }

      .moe-a4-report .sig-name {
        font-size: 10.5px;
        font-weight: 800;
        color: #0f172a;
        margin-top: 14px;
      }

      .moe-a4-report .sig-line {
        border-bottom: 1px dashed #94a3b8;
        width: 82%;
        margin: 18px auto 5px auto;
      }

      .moe-a4-report .sig-date {
        font-size: 8.5px;
        color: #64748b;
      }

      .moe-a4-report .stamp-circle {
        width: 84px;
        height: 84px;
        margin: 2px auto 0 auto;
        border: 1.5px dashed #047857;
        border-radius: 50%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: #065f46;
        font-size: 8px;
        font-weight: 800;
        line-height: 1.3;
      }

      .moe-a4-report .doc-footer {
        margin-top: 12px;
        padding-top: 6px;
        border-top: 1px solid #e2e8f0;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 8.5px;
        color: #64748b;
        break-inside: avoid;
        page-break-inside: avoid;
      }
    </style>

    <div class="moe-a4-report">
      <!-- Official Ministerial Header -->
      <table class="header-wrap">
        <tr>
          <td class="hdr-right">
            <div class="ministry-country">العاصمة</div>
            <div class="ministry-name">منظومة إنجاز</div>
            <div class="ministry-zone">${escapeHtml(report.zoneLabel)}</div>
            <div class="ministry-dept">${escapeHtml(report.departmentHeaderLabel)}</div>
          </td>
          <td class="hdr-center">
            <div class="logo-frame">
              <img src="/moe-injaz-official-logo.jpeg" alt="شعار منظومة إنجاز" />
            </div>
            <div class="logo-caption">منظومة إنجاز المعتمدة</div>
          </td>
          <td class="hdr-left">
            <div class="meta-line"><strong>الرقم المرجعي:</strong> <span class="mono-num">${escapeHtml(report.docRefNumber)}</span></div>
            <div class="meta-line"><strong>التاريخ الهجري:</strong> ${escapeHtml(report.hijriDate)}</div>
            <div class="meta-line"><strong>التاريخ الميلادي:</strong> ${escapeHtml(report.gregorianDate)}</div>
            <div class="meta-line"><strong>فترة التقرير:</strong> ${escapeHtml(report.weekRangeLabel)}</div>
          </td>
        </tr>
      </table>
      <div class="header-accent-rule"></div>

      <!-- Document Title Band -->
      <div class="title-band">
        <div class="title-main">تقرير ملخص بنود الإنجاز الأسبوعي</div>
        <div class="title-sub">
          ${
            report.completedOnly
              ? `كشف رسمي بالبنود المنجزة فعلياً فقط (${report.completedItemsCount} بنداً منجزاً من أصل ${report.totalApprovedItems} بنداً معتمداً — الأحد إلى الخميس)`
              : `كشف رسمي شامل لجميع بنود الإنجاز المعتمدة (${report.totalApprovedItems} بنداً — الأحد إلى الخميس)`
          }
        </div>
      </div>

      <!-- Employee Details Card -->
      <div class="emp-card">
        <table class="emp-table">
          <tr>
            <td class="emp-k">اسم الموظف</td>
            <td class="emp-v">${escapeHtml(activeUser.name)}</td>
            <td class="emp-k">الرقم المدني</td>
            <td class="emp-v mono-num">${escapeHtml(report.civilIdLabel)}</td>
          </tr>
          <tr>
            <td class="emp-k">المسمى الوظيفي</td>
            <td class="emp-v">${escapeHtml(report.jobTitleLabel)}</td>
            <td class="emp-k">القسم / المرحلة</td>
            <td class="emp-v">${escapeHtml(report.stageDisplayLabel)}</td>
          </tr>
          <tr>
            <td class="emp-k">المنطقة التعليمية</td>
            <td class="emp-v">${escapeHtml(report.zoneLabel)}</td>
            <td class="emp-k">جهة العمل</td>
            <td class="emp-v">${escapeHtml(report.workplaceLabel)}</td>
          </tr>
        </table>
      </div>

      <!-- 4-Metric Executive KPI Strip -->
      <div class="kpi-grid">
        <div class="kpi-card kpi-card-accent">
          <div class="kpi-label">إجمالي المعاملات المنجزة</div>
          <div class="kpi-value kpi-value-emerald mono-num">${report.computedGrandTotal}</div>
          <div class="kpi-sub">معاملة خلال الأسبوع</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">البنود المنجزة</div>
          <div class="kpi-value mono-num">${report.completedItemsCount} / ${report.totalApprovedItems}</div>
          <div class="kpi-sub">بنداً فعالاً (&gt; 0)</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">المتوسط اليومي</div>
          <div class="kpi-value mono-num">${report.dailyAvg}</div>
          <div class="kpi-sub">معاملة / يوم عمل</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">أعلى بند إنجازاً</div>
          <div class="kpi-value-text">${escapeHtml(report.topCategoryName)}</div>
          <div class="kpi-sub mono-num">${report.topCategoryCount > 0 ? `${report.topCategoryCount} معاملة` : '—'}</div>
        </div>
      </div>

      <!-- Completed Items Breakdown Table -->
      <table class="data-table">
        <thead>
          <tr>
            <th style="width: 30px;">م</th>
            <th class="th-item">بند الإنجاز الوظيفي المعتمد</th>
            <th>الأحد</th>
            <th>الإثنين</th>
            <th>الثلاثاء</th>
            <th>الأربعاء</th>
            <th>الخميس</th>
            <th class="th-total">المجموع</th>
            <th>النسبة</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
        <tfoot>
          <tr class="tfoot-daily">
            <td colspan="2" style="text-align: right; padding-right: 8px;">المجموع اليومي للمعاملات</td>
            <td class="col-num">${report.dayTotals.sun}</td>
            <td class="col-num">${report.dayTotals.mon}</td>
            <td class="col-num">${report.dayTotals.tue}</td>
            <td class="col-num">${report.dayTotals.wed}</td>
            <td class="col-num">${report.dayTotals.thu}</td>
            <td class="col-total">${report.computedGrandTotal}</td>
            <td class="col-pct">${report.computedGrandTotal > 0 ? '100%' : '0%'}</td>
          </tr>
          <tr class="tfoot-grand">
            <td colspan="7" style="text-align: right;">
              إجمالي الإنجاز الأسبوعي المعتمد (${report.completedItemsCount} بنداً منجزاً من أصل ${report.totalApprovedItems})
            </td>
            <td colspan="2" class="tfoot-grand-val mono-num">
              ${report.computedGrandTotal} معاملة
            </td>
          </tr>
        </tfoot>
      </table>

      <!-- Optional Employee / Report Notes -->
      ${notesHtml}

      <!-- Formal Signatures & Stamp Footer -->
      <div class="signatures-block">
        <table class="sig-table">
          <tr>
            <td class="sig-cell">
              <div class="sig-role">توقيع الموظف</div>
              <div class="sig-sub">المقرّ بصحة بيانات الإنجاز أعلاه</div>
              <div class="sig-name">${escapeHtml(activeUser.name)}</div>
              <div class="sig-line"></div>
              <div class="sig-date">التوقيع والتاريخ: .... / .... / ${new Date().getFullYear()}</div>
            </td>
            <td class="sig-cell">
              <div class="sig-role">اعتماد رئيس القسم</div>
              <div class="sig-sub">${escapeHtml(report.departmentHeaderLabel)}</div>
              <div class="sig-name">&nbsp;</div>
              <div class="sig-line"></div>
              <div class="sig-date">الاسم والتوقيع: ......................</div>
            </td>
            <td class="sig-cell">
              <div class="sig-role">الختم الرسمي</div>
              <div class="sig-sub">${escapeHtml(report.zoneLabel)}</div>
              <div class="stamp-circle">
                <span>العاصمة</span>
                <span>منظومة إنجاز</span>
                <span>${escapeHtml(report.zoneLabel)}</span>
                <span>${escapeHtml(report.departmentHeaderLabel)}</span>
              </div>
            </td>
          </tr>
        </table>
      </div>

      <!-- Verification Footer -->
      <div class="doc-footer">
        <span>منظومة إنجاز — ${escapeHtml(report.departmentHeaderLabel)} · ${escapeHtml(report.zoneLabel)}</span>
        <span class="mono-num">${escapeHtml(report.docRefNumber)}</span>
        <span>نموذج طباعة وزاري رسمي A4</span>
      </div>
    </div>
  `;
}

/**
 * Builds clean self-contained HTML for official Kuwait MOE A4 achievement report (multi-page ready)
 */
export function buildAchievementReportHtml(options: GeneratePdfOptions): string {
  const fragment = buildScopedAchievementReportFragment(options);

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ملخص بنود الإنجاز الأسبوعي — ${escapeHtml(options.activeUser.name)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Tajawal:wght@400;500;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      direction: rtl;
      font-family: 'Cairo', 'Tajawal', 'Segoe UI', system-ui, sans-serif;
    }
  </style>
</head>
<body>
  ${fragment}
</body>
</html>`;
}

/**
 * Triggers native AirPrint (iPhone / iPad), Android Print, and PC/Mac Print dialog
 * using an isolated dedicated iframe for flawless printing without layout side effects
 */
export function triggerAirPrintDocument(options: GeneratePdfOptions): void {
  const htmlContent = buildAchievementReportHtml(options);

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

      let printed = false;
      const runPrint = () => {
        if (printed) return;
        printed = true;
        try {
          iframe?.contentWindow?.focus();
          iframe?.contentWindow?.print();
        } catch (printErr) {
          console.warn('Iframe print error, falling back to window.print:', printErr);
          fallbackWindowPrint();
        }
      };

      const fontsReady = (iframeDoc as Document & { fonts?: FontFaceSet }).fonts?.ready;
      if (fontsReady) {
        Promise.race([
          fontsReady,
          new Promise((resolve) => setTimeout(resolve, 450)),
        ]).finally(() => {
          setTimeout(runPrint, 120);
        });
      } else {
        setTimeout(runPrint, 400);
      }
      return;
    }
  } catch (err) {
    console.warn('Isolated iframe preparation failed, using window.print fallback:', err);
  }

  fallbackWindowPrint();
}

/**
 * Fallback to direct window.print() with helper classes
 */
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
 * Generates and downloads a real standalone PDF file using html2canvas + jsPDF
 */
export async function downloadAchievementPdf(
  options: GeneratePdfOptions,
  onProgress?: (msg: string) => void
): Promise<boolean> {
  onProgress?.('جارٍ تجهيز التقرير الوزاري بصيغة PDF...');

  const fragmentHtml = buildScopedAchievementReportFragment(options);
  const fullHtmlFallback = buildAchievementReportHtml(options);

  // Create an isolated off-screen container (scoped CSS avoids host style leakage)
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.top = '-99999px';
  container.style.left = '0';
  container.style.width = '794px'; // Standard A4 width at 96 DPI
  container.style.backgroundColor = '#ffffff';
  container.style.zIndex = '-99999';
  container.innerHTML = fragmentHtml;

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

    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 400)),
      ]);
    }

    onProgress?.('جارٍ معالجة صفحات المستند A4...');

    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    onProgress?.('جارٍ حفظ ملف PDF الرسمي...');

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidthMm = 210;
    const pageHeightMm = 297;
    const marginXMm = 7;
    const marginTopMm = 7;
    const footerReserveMm = 9;
    const contentWidthMm = pageWidthMm - marginXMm * 2;
    const contentHeightMm = pageHeightMm - marginTopMm - footerReserveMm;

    const pxPerMm = canvas.width / contentWidthMm;
    const pageSliceHeightPx = Math.max(1, Math.floor(contentHeightMm * pxPerMm));
    const totalPages = Math.max(1, Math.ceil(canvas.height / pageSliceHeightPx));

    let offsetY = 0;
    let pageIndex = 0;

    while (offsetY < canvas.height) {
      const sliceHeightPx = Math.min(pageSliceHeightPx, canvas.height - offsetY);
      const footerPx = Math.round(footerReserveMm * pxPerMm);
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceHeightPx + (totalPages > 1 ? footerPx : 0);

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

        if (totalPages > 1) {
          ctx.fillStyle = '#64748b';
          ctx.font = '600 18px Cairo, Tajawal, sans-serif';
          ctx.textAlign = 'center';
          ctx.direction = 'rtl';
          ctx.fillText(
            `صفحة ${pageIndex + 1} من ${totalPages}`,
            pageCanvas.width / 2,
            sliceHeightPx + Math.round(footerPx * 0.65)
          );
        }
      }

      const pageImgData = pageCanvas.toDataURL('image/jpeg', 0.96);
      const drawnHeightMm = pageCanvas.height / pxPerMm;

      if (pageIndex > 0) {
        pdf.addPage();
      }
      pdf.addImage(
        pageImgData,
        'JPEG',
        marginXMm,
        marginTopMm,
        contentWidthMm,
        drawnHeightMm
      );

      offsetY += sliceHeightPx;
      pageIndex += 1;
    }

    const safeName = (options.activeUser.name || 'الموظف').replace(/\s+/g, '_');
    const fileName = `ملخص_بنود_الإنجاز_الأسبوعي_${safeName}.pdf`;
    pdf.save(fileName);

    onProgress?.(
      `تم تصدير ملف PDF بنجاح (${pageIndex} ${pageIndex === 1 ? 'صفحة' : 'صفحات'})`
    );
    return true;
  } catch (err) {
    console.error('Failed to generate PDF via html2canvas:', err);
    try {
      const blob = new Blob([fullHtmlFallback], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ملخص_بنود_الإنجاز_الأسبوعي_${options.activeUser.name.replace(/\s+/g, '_')}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onProgress?.('تم تصدير نسخة HTML الرسمية بنجاح');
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
