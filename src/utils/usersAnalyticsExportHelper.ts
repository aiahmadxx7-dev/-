/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import type { AppUserRecentEntry, AppUserStatsSummary } from '../types.ts';

export function getSectionArabicLabel(section?: string | null): string {
  switch (section) {
    case 'home':
      return 'الرئيسية';
    case 'attendance':
      return 'البصمة والدوام';
    case 'teacherAttendance':
      return 'بصمة المعلمين';
    case 'overtime':
      return 'الأعمال الإضافية';
    case 'leaves':
      return 'دليل الإجازات';
    case 'calendar':
      return 'الرزنامة والتقويم الدراسي';
    case 'tasks':
      return 'المهام الإدارية';
    case 'teacherTasks':
      return 'مهام المعلمين';
    case 'achievements':
      return 'الإنجازات';
    case 'services':
      return 'الخدمات الإلكترونية';
    case 'aiAssistant':
      return 'المساعد الذكي';
    case 'employees':
      return 'دليل الموظفين';
    case 'circulars':
      return 'التعاميم والنشرات';
    case 'login':
      return 'شاشة تسجيل الدخول';
    default:
      return section || 'غير محدد';
  }
}

export function getLoginMethodArabicLabel(method?: string | null): string {
  switch (method) {
    case 'google':
      return 'حساب Google';
    case 'civil_pin':
      return 'الرقم المدني والرمز السري';
    case 'otp':
      return 'رمز التحقق (OTP)';
    case 'quick_login':
      return 'دخول سريع محفوظ';
    case 'auto_login':
      return 'دخول تلقائي';
    case 'session_restore':
      return 'استعادة جلسة نشطة';
    case 'register':
      return 'تسجيل حساب جديد';
    case 'face_id':
      return 'بصمة الوجه (Face ID)';
    case 'public_viewer':
      return 'مشاهدة عامة (زائر)';
    default:
      return method || 'غير مسجل';
  }
}

export function getActivityEventArabicLabel(eventType?: string | null): string {
  switch (eventType) {
    case 'login':
      return 'تسجيل دخول';
    case 'section_visit':
      return 'زيارة قسم';
    case 'session_restore':
      return 'فتح التطبيق';
    case 'register':
      return 'تسجيل جديد';
    case 'viewer_visit':
      return 'مشاهدة التطبيق (زائر)';
    case 'viewer_section':
      return 'تصفح قسم (زائر)';
    default:
      return 'نشاط';
  }
}

export function formatKuwaitDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return '—';
  try {
    return new Date(parsed).toLocaleString('ar-KW', {
      timeZone: 'Asia/Kuwait',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(parsed).toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function formatRelativeActivityArabic(iso?: string | null): string {
  if (!iso) return 'لم يسجل نشاط بعد';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return 'لم يسجل نشاط بعد';
  const diffMs = Date.now() - parsed;
  if (diffMs < 60_000) return 'نشط الآن';
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 60) return `منذ ${diffMins} دقيقة`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `منذ ${diffHours} ساعة`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'منذ يوم واحد';
  if (diffDays <= 7) return `منذ ${diffDays} أيام`;
  return new Date(parsed).toLocaleDateString('ar-KW', {
    timeZone: 'Asia/Kuwait',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function escapeHtml(str: string | undefined | null): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeCsvCell(value: string | number | undefined | null, preserveDigits = false): string {
  const raw = value === undefined || value === null ? '' : String(value);
  // Prevent CSV spreadsheet formula injection
  const safe = /^[=+\-@]/.test(raw) && !preserveDigits ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  if (preserveDigits && raw.trim()) {
    return `="${escaped}"`;
  }
  return `"${escaped}"`;
}

export function exportUsersAnalyticsToExcelCsv(
  entries: AppUserRecentEntry[],
  stats: AppUserStatsSummary,
  filterNote?: string
): void {
  const headers = [
    'م',
    'الاسم الكامل',
    'الرقم المدني',
    'رقم الهاتف',
    'البريد الإلكتروني',
    'المسمى الوظيفي',
    'الإدارة',
    'مقر العمل / المدرسة',
    'المنطقة التعليمية',
    'الدور الوظيفي',
    'الربط بـ Google',
    'بصمة الوجه',
    'تاريخ الانضمام',
    'عدد مرات الدخول',
    'آخر تسجيل دخول',
    'آخر نشاط',
    'وسيلة آخر دخول',
    'آخر قسم مستخدم',
    'أكثر الأقسام استخداماً',
    'الجهاز والمتصفح',
  ];

  const rows = entries.map((u, idx) => {
    const roleLabel =
      u.role === 'admin'
        ? 'مدير النظام'
        : u.isAuthorizedByAdmin
        ? 'مفوض بالصلاحيات'
        : 'موظف';

    const topSecText =
      u.topSections && u.topSections.length > 0
        ? u.topSections
            .map((s) => `${getSectionArabicLabel(s.section)} (${s.count})`)
            .join(' · ')
        : '—';

    return [
      escapeCsvCell(idx + 1),
      escapeCsvCell(u.name),
      escapeCsvCell(u.civilId || '—', Boolean(u.civilId)),
      escapeCsvCell(u.phone || '—', Boolean(u.phone)),
      escapeCsvCell(u.email || '—'),
      escapeCsvCell(u.jobTitle || 'موظف'),
      escapeCsvCell(u.department || 'غير محدد'),
      escapeCsvCell(u.workplace || '—'),
      escapeCsvCell(u.zone || '—'),
      escapeCsvCell(roleLabel),
      escapeCsvCell(u.hasGoogleLinked ? 'مرتبط' : 'غير مرتبط'),
      escapeCsvCell(u.hasFaceIdEnabled ? 'مفعلة' : 'غير مفعلة'),
      escapeCsvCell(u.joinDate || '—'),
      escapeCsvCell(u.loginCount ?? 0),
      escapeCsvCell(formatKuwaitDateTime(u.lastLoginAt)),
      escapeCsvCell(formatKuwaitDateTime(u.lastActiveAt)),
      escapeCsvCell(getLoginMethodArabicLabel(u.lastLoginMethod)),
      escapeCsvCell(getSectionArabicLabel(u.lastSection)),
      escapeCsvCell(topSecText),
      escapeCsvCell(u.lastDeviceSummary || '—'),
    ].join(',');
  });

  const summaryHeader = [
    escapeCsvCell('تقرير سجل مستخدمي التطبيق والنشاط — نظام إنجاز (العاصمة)'),
    escapeCsvCell(`تاريخ التصدير: ${formatKuwaitDateTime(new Date().toISOString())}`),
    escapeCsvCell(`إجمالي المسجلين: ${stats.totalUsers}`),
    escapeCsvCell(`نشط اليوم: ${stats.activeTodayCount ?? 0}`),
    escapeCsvCell(`إجمالي الجلسات: ${stats.totalLoginSessions ?? 0}`),
    ...(filterNote ? [escapeCsvCell(`التصفية: ${filterNote}`)] : []),
  ].join(',');

  const csvContent = '\uFEFF' + [summaryHeader, headers.map((h) => escapeCsvCell(h)).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const datePart = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `سجل_مستخدمي_التطبيق_والنشاط_${datePart}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildUsersAnalyticsPdfHtml({
  entries,
  stats,
  adminName,
  filterNote,
}: {
  entries: AppUserRecentEntry[];
  stats: AppUserStatsSummary;
  adminName?: string;
  filterNote?: string;
}): string {
  const reportDate = new Date().toLocaleString('ar-KW', {
    timeZone: 'Asia/Kuwait',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const rowsHtml = entries
    .map((u, idx) => {
      const roleText =
        u.role === 'admin'
          ? 'مدير النظام'
          : u.isAuthorizedByAdmin
          ? 'مفوض بالصلاحيات'
          : 'موظف';

      const topSecs =
        u.topSections && u.topSections.length > 0
          ? u.topSections
              .slice(0, 2)
              .map((s) => `${getSectionArabicLabel(s.section)} (${s.count})`)
              .join(' · ')
          : u.lastSection
          ? getSectionArabicLabel(u.lastSection)
          : '—';

      const authSummary = [
        u.hasGoogleLinked ? 'Google' : null,
        u.hasFaceIdEnabled ? 'Face ID' : null,
      ]
        .filter(Boolean)
        .join(' · ');

      return `
        <tr>
          <td style="text-align: center; font-weight: 700; font-variant-numeric: tabular-nums;">${idx + 1}</td>
          <td style="text-align: right;">
            <div style="font-weight: 700; color: #0f172a;">${escapeHtml(u.name)}</div>
            <div style="font-size: 8.5px; color: #475569;">${escapeHtml(u.jobTitle || 'موظف')}</div>
          </td>
          <td style="text-align: center; font-family: monospace; font-size: 9.5px; font-variant-numeric: tabular-nums;">
            <div>${escapeHtml(u.civilId || '—')}</div>
            <div style="color: #475569; direction: ltr;">${escapeHtml(u.phone || '—')}</div>
          </td>
          <td style="text-align: right; font-size: 9px;">
            <div style="font-weight: 600;">${escapeHtml(u.workplace || u.department || 'غير محدد')}</div>
            <div style="color: #64748b;">${escapeHtml(u.department || '')}</div>
          </td>
          <td style="text-align: center; font-size: 9px;">
            <div style="font-weight: 700;">${escapeHtml(roleText)}</div>
            <div style="color: #64748b;">${escapeHtml(authSummary || 'PIN')}</div>
          </td>
          <td style="text-align: center; font-family: monospace; font-weight: 800; font-size: 10.5px; color: #047857; font-variant-numeric: tabular-nums;">
            ${u.loginCount ?? 0}
          </td>
          <td style="text-align: right; font-size: 8.5px; font-variant-numeric: tabular-nums;">
            <div style="font-weight: 700; color: #0f172a;">${escapeHtml(formatKuwaitDateTime(u.lastActiveAt))}</div>
            <div style="color: #64748b;">${escapeHtml(getLoginMethodArabicLabel(u.lastLoginMethod))}</div>
          </td>
          <td style="text-align: right; font-size: 8.5px; color: #334155;">
            ${escapeHtml(topSecs)}
          </td>
        </tr>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <title>كشف مستخدمي التطبيق والنشاط</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 8mm;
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
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      direction: rtl;
      font-size: 10px;
      line-height: 1.4;
      padding: 12px;
    }
    .header {
      border-bottom: 2px solid #047857;
      padding-bottom: 10px;
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
    }
    .title {
      font-size: 16px;
      font-weight: 900;
      color: #0f172a;
    }
    .subtitle {
      font-size: 10px;
      color: #475569;
      margin-top: 2px;
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 12px;
    }
    .kpi {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 10px;
      background: #f8fafc;
    }
    .kpi-label {
      font-size: 9px;
      color: #475569;
      font-weight: 700;
    }
    .kpi-value {
      font-size: 15px;
      font-weight: 900;
      color: #047857;
      font-family: monospace;
      font-variant-numeric: tabular-nums;
      margin-top: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 5px 6px;
      vertical-align: middle;
    }
    th {
      background: #0f172a;
      color: #ffffff;
      font-weight: 700;
      font-size: 9.5px;
      white-space: nowrap;
    }
    tr:nth-child(even) td {
      background: #f8fafc;
    }
    .footer {
      margin-top: 10px;
      display: flex;
      justify-content: space-between;
      font-size: 9px;
      color: #64748b;
      border-top: 1px solid #e2e8f0;
      padding-top: 6px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">كشف سجل مستخدمي التطبيق والنشاط التفصيلي</div>
      <div class="subtitle">العاصمة · منظومة متابعة الإنجاز والدوام${filterNote ? ` · التصفية: ${escapeHtml(filterNote)}` : ''}</div>
    </div>
    <div style="text-align: left; font-size: 9.5px; color: #334155;">
      <div><strong>تاريخ الإصدار:</strong> ${escapeHtml(reportDate)}</div>
      ${adminName ? `<div><strong>المستخرج بواسطة:</strong> ${escapeHtml(adminName)}</div>` : ''}
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">إجمالي المستخدمين</div>
      <div class="kpi-value">${stats.totalUsers}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">النشطون اليوم / خلال أسبوع</div>
      <div class="kpi-value">${stats.activeTodayCount ?? 0} / ${stats.activeLast7DaysCount ?? 0}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">إجمالي مرات الدخول المسجلة</div>
      <div class="kpi-value">${stats.totalLoginSessions ?? 0}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">عدد السجلات في الكشف</div>
      <div class="kpi-value">${entries.length}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 28px;">م</th>
        <th>الاسم والمسمى الوظيفي</th>
        <th>الرقم المدني والهاتف</th>
        <th>الإدارة / مقر العمل</th>
        <th>الدور والتوثيق</th>
        <th style="width: 55px;">الدخول</th>
        <th>آخر نشاط ووسيلة الدخول</th>
        <th>أكثر الأقسام استخداماً</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="8" style="text-align: center; padding: 16px;">لا توجد سجلات مطابقة.</td></tr>'}
    </tbody>
  </table>

  <div class="footer">
    <span>تقرير إداري خاص بصلاحية مدير النظام والمفوضين فقط</span>
    <span>إجمالي السجلات المعروضة: ${entries.length}</span>
  </div>
</body>
</html>`;
}

export async function downloadUsersAnalyticsPdf(options: {
  entries: AppUserRecentEntry[];
  stats: AppUserStatsSummary;
  adminName?: string;
  filterNote?: string;
}): Promise<boolean> {
  const htmlContent = buildUsersAnalyticsPdfHtml(options);
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.top = '-99999px';
  container.style.left = '0';
  container.style.width = '1122px'; // A4 Landscape at 96 DPI
  container.style.backgroundColor = '#ffffff';
  container.style.zIndex = '-99999';
  container.innerHTML = htmlContent;
  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidthMm = 297;
    const pageHeightMm = 210;
    const marginMm = 8;
    const contentWidthMm = pageWidthMm - marginMm * 2;
    const contentHeightMm = pageHeightMm - marginMm * 2;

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

      const pageImgData = pageCanvas.toDataURL('image/jpeg', 0.94);
      const drawnHeightMm = sliceHeightPx / pxPerMm;

      if (pageIndex > 0) {
        pdf.addPage();
      }
      pdf.addImage(pageImgData, 'JPEG', marginMm, marginMm, contentWidthMm, drawnHeightMm);

      offsetY += sliceHeightPx;
      pageIndex += 1;
    }

    const datePart = new Date().toISOString().slice(0, 10);
    pdf.save(`كشف_مستخدمي_التطبيق_والنشاط_${datePart}.pdf`);
    return true;
  } catch (err) {
    console.error('Users analytics PDF generation failed:', err);
    printUsersAnalyticsReport(options);
    return false;
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}

export function printUsersAnalyticsReport(options: {
  entries: AppUserRecentEntry[];
  stats: AppUserStatsSummary;
  adminName?: string;
  filterNote?: string;
}): void {
  const htmlContent = buildUsersAnalyticsPdfHtml(options);
  try {
    let iframe = document.getElementById('users-analytics-print-iframe') as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement('iframe');
      iframe.id = 'users-analytics-print-iframe';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.zIndex = '-9999';
      document.body.appendChild(iframe);
    }
    const doc = iframe.contentWindow?.document;
    if (doc && iframe.contentWindow) {
      doc.open();
      doc.write(htmlContent);
      doc.close();
      setTimeout(() => {
        iframe?.contentWindow?.focus();
        iframe?.contentWindow?.print();
      }, 300);
    }
  } catch (err) {
    console.error('Users analytics print failed:', err);
  }
}
