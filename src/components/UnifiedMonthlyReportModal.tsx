/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  FileBarChart2,
  X,
  Download,
  Printer,
  Fingerprint,
  Clock,
  CheckSquare,
  Award,
  MessageSquareText,
  Calendar,
} from 'lucide-react';
import { Achievement, Task, UserProfile } from '../types.ts';
import {
  getMonthlyWorkPermissionStats,
  getPresenceLogs,
  getSupportTickets,
  isPublicGuestUser,
} from '../utils/storage.ts';

interface UnifiedMonthlyReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUser: UserProfile;
  tasks: Task[];
  achievements: Achievement[];
}

const getCurrentMonthKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const extractMonthKey = (raw?: string): string => {
  if (!raw) return '';
  const trimmed = raw.trim();
  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
  }
  return '';
};

const formatArabicMonthLabel = (monthKey: string): string => {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  return date.toLocaleDateString('ar-KW', { month: 'long', year: 'numeric' });
};

const sanitizeCsvCell = (value: string | number | undefined | null): string => {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
};

const PUNCH_LABELS: Record<string, string> = {
  check_in: 'تسجيل دخول',
  presence: 'إثبات تواجد',
  check_out: 'تسجيل خروج',
};

const PERMISSION_TYPE_LABELS: Record<string, string> = {
  morning: 'استئذان صباحي',
  midday: 'استئذان منتصف الدوام',
  evening: 'استئذان نهاية الدوام',
};

export const UnifiedMonthlyReportModal: React.FC<UnifiedMonthlyReportModalProps> = ({
  isOpen,
  onClose,
  activeUser,
  tasks,
  achievements,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const reportData = useMemo(() => {
    const [yearNum, monthNum] = selectedMonth.split('-').map(Number);
    const referenceDate =
      yearNum && monthNum ? new Date(yearNum, monthNum - 1, 15) : new Date();

    const allPresence = getPresenceLogs(activeUser.id);
    const monthPresence = allPresence.filter(
      (rec) =>
        extractMonthKey(rec.timestamp) === selectedMonth ||
        extractMonthKey(rec.dateFormatted) === selectedMonth
    );

    const uniqueAttendanceDays = new Set(
      monthPresence.map((rec) => rec.dateFormatted || rec.timestamp.slice(0, 10))
    ).size;

    const checkInsCount = monthPresence.filter(
      (rec) => (rec.punchType || 'presence') === 'check_in'
    ).length;
    const presenceChecksCount = monthPresence.filter(
      (rec) => (rec.punchType || 'presence') === 'presence'
    ).length;
    const checkOutsCount = monthPresence.filter(
      (rec) => rec.punchType === 'check_out'
    ).length;

    const permissionsStats = getMonthlyWorkPermissionStats(activeUser.id, referenceDate);

    const monthTasks = tasks.filter(
      (t) =>
        extractMonthKey(t.dueDate) === selectedMonth ||
        extractMonthKey(t.createdAt) === selectedMonth
    );
    const completedTasksCount = monthTasks.filter((t) => t.status === 'completed').length;
    const taskCompletionPct =
      monthTasks.length > 0 ? Math.round((completedTasksCount / monthTasks.length) * 100) : 0;

    const monthAchievements = achievements.filter(
      (a) =>
        extractMonthKey(a.date) === selectedMonth ||
        extractMonthKey(a.createdAt) === selectedMonth
    );

    const monthTickets = isPublicGuestUser(activeUser)
      ? []
      : getSupportTickets(activeUser.id).filter(
          (t) =>
            t.id !== 'ticket_demo_1' &&
            extractMonthKey(t.createdAt) === selectedMonth
        );

    return {
      monthLabel: formatArabicMonthLabel(selectedMonth),
      monthPresence,
      uniqueAttendanceDays,
      checkInsCount,
      presenceChecksCount,
      checkOutsCount,
      permissionsStats,
      monthTasks,
      completedTasksCount,
      taskCompletionPct,
      monthAchievements,
      monthTickets,
    };
  }, [activeUser, selectedMonth, tasks, achievements]);

  if (!isOpen) return null;

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push(
      [
        'منظومة إنجاز — التقرير الشهري الشامل',
        activeUser.name,
        activeUser.department || '',
        reportData.monthLabel,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
    lines.push('');

    // Summary block
    lines.push(['البند', 'القيمة', 'التفاصيل'].map(sanitizeCsvCell).join(','));
    lines.push(
      [
        'أيام الحضور المسجلة',
        reportData.uniqueAttendanceDays,
        `دخول: ${reportData.checkInsCount} | تواجد: ${reportData.presenceChecksCount} | خروج: ${reportData.checkOutsCount}`,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
    lines.push(
      [
        'الاستئذانات الشهرية',
        `${reportData.permissionsStats.usedHours} / ${reportData.permissionsStats.maxHours} ساعة`,
        `عدد المرات: ${reportData.permissionsStats.usedCount} من ${reportData.permissionsStats.maxCount}`,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
    lines.push(
      [
        'المهام الشهرية',
        `${reportData.completedTasksCount} / ${reportData.monthTasks.length}`,
        `نسبة الإنجاز: ${reportData.taskCompletionPct}%`,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
    lines.push(
      [
        'الإنجازات الموثقة',
        reportData.monthAchievements.length,
        'سجل الإنجازات المهنية',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
    lines.push(
      [
        'الاقتراحات والاستفسارات',
        reportData.monthTickets.length,
        'الطلبات المرفوعة خلال الشهر',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
    lines.push('');

    // Attendance details
    if (reportData.monthPresence.length > 0) {
      lines.push(['سجل البصمات', 'التاريخ', 'الوقت', 'نوع البصمة', 'رمز التحقق'].map(sanitizeCsvCell).join(','));
      for (const rec of reportData.monthPresence) {
        lines.push(
          [
            'بصمة',
            rec.dateFormatted,
            rec.timeFormatted,
            PUNCH_LABELS[rec.punchType || 'presence'] || 'إثبات تواجد',
            rec.verificationCode,
          ]
            .map(sanitizeCsvCell)
            .join(',')
        );
      }
      lines.push('');
    }

    // Tasks details
    if (reportData.monthTasks.length > 0) {
      lines.push(['المهام', 'العنوان', 'التصنيف', 'تاريخ الاستحقاق', 'الحالة'].map(sanitizeCsvCell).join(','));
      for (const t of reportData.monthTasks) {
        lines.push(
          [
            'مهمة',
            t.title,
            t.category,
            t.dueDate,
            t.status === 'completed' ? 'مكتملة' : 'قيد المتابعة',
          ]
            .map(sanitizeCsvCell)
            .join(',')
        );
      }
      lines.push('');
    }

    // Achievements details
    if (reportData.monthAchievements.length > 0) {
      lines.push(['الإنجازات', 'العنوان', 'التصنيف', 'التاريخ', 'الوصف'].map(sanitizeCsvCell).join(','));
      for (const ach of reportData.monthAchievements) {
        lines.push(
          ['إنجاز', ach.title, ach.category, ach.date, ach.description]
            .map(sanitizeCsvCell)
            .join(',')
        );
      }
    }

    const csvContent = `\uFEFF${lines.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `enjaz-monthly-report-${selectedMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportStatus('تم تصدير ملف Excel (CSV) بالترميز العربي بنجاح.');
    window.setTimeout(() => setExportStatus(null), 3500);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto print:static print:bg-white print:p-0"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="التقرير الشهري الشامل"
    >
      <div
        className="w-full max-w-5xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col print:max-h-none print:shadow-none print:border-0 print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3 shrink-0 print:bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <FileBarChart2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                التقرير الشهري الشامل — {reportData.monthLabel}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {activeUser.name}
                {activeUser.department ? ` · ${activeUser.department}` : ''}
                {activeUser.jobTitle ? ` · ${activeUser.jobTitle}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap print:hidden">
            <label className="flex items-center gap-1.5 h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  if (e.target.value) setSelectedMonth(e.target.value);
                }}
                aria-label="اختيار الشهر"
                className="bg-transparent font-mono tabular-nums text-xs focus:outline-none cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>تصدير Excel (CSV)</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl theme-brand-btn text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>طباعة / PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0"
              aria-label="إغلاق التقرير"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status Feedback */}
        {exportStatus && (
          <div className="px-5 py-2 bg-emerald-50 dark:bg-emerald-950/50 border-b border-emerald-200 dark:border-emerald-900 text-xs font-bold text-emerald-800 dark:text-emerald-200 print:hidden">
            {exportStatus}
          </div>
        )}

        {/* Report Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* 5 KPI Summary Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>أيام البصمة</span>
                <Fingerprint className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="mt-2 text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                {reportData.uniqueAttendanceDays}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {reportData.monthPresence.length} بصمة مسجلة
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>الاستئذانات</span>
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="mt-2 text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                {reportData.permissionsStats.usedHours}
                <span className="text-xs font-semibold text-slate-400 mr-1">
                  / {reportData.permissionsStats.maxHours} س
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                المتبقي {reportData.permissionsStats.remainingHours} ساعة · {reportData.permissionsStats.usedCount} مرات
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>إنجاز المهام</span>
                <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="mt-2 text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                {reportData.taskCompletionPct}%
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {reportData.completedTasksCount} مكتملة من {reportData.monthTasks.length}
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>الإنجازات</span>
                <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="mt-2 text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                {reportData.monthAchievements.length}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                إنجازات موثقة للشهر
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 col-span-2 md:col-span-1">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>الاقتراحات</span>
                <MessageSquareText className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              </div>
              <div className="mt-2 text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                {reportData.monthTickets.length}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                استفسارات ومقترحات
              </p>
            </div>
          </div>

          {/* Section 1: Attendance Punches Table */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                1. سجل البصمات والحضور والانصراف
              </h4>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                دخول ({reportData.checkInsCount}) · تواجد ({reportData.presenceChecksCount}) · خروج ({reportData.checkOutsCount})
              </span>
            </div>
            {reportData.monthPresence.length === 0 ? (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                لا توجد بصمات مسجلة خلال شهر {reportData.monthLabel}.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-3.5 py-2.5 font-bold">التاريخ</th>
                      <th className="px-3.5 py-2.5 font-bold">الوقت</th>
                      <th className="px-3.5 py-2.5 font-bold">نوع البصمة</th>
                      <th className="px-3.5 py-2.5 font-bold">رمز التحقق</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {reportData.monthPresence.slice(0, 40).map((rec) => (
                      <tr key={rec.id} className="bg-white dark:bg-slate-900">
                        <td className="px-3.5 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {rec.dateFormatted}
                        </td>
                        <td className="px-3.5 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {rec.timeFormatted}
                        </td>
                        <td className="px-3.5 py-2 font-semibold text-slate-900 dark:text-white">
                          {PUNCH_LABELS[rec.punchType || 'presence'] || 'إثبات تواجد'}
                        </td>
                        <td className="px-3.5 py-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {rec.verificationCode}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Section 2: Tasks & Achievements Split */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="space-y-2.5">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                2. المهام الشهرية ({reportData.monthTasks.length})
              </h4>
              {reportData.monthTasks.length === 0 ? (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  لا توجد مهام مجدولة في هذا الشهر.
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {reportData.monthTasks.map((task) => (
                    <div
                      key={task.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {task.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {task.dueDate} · {task.category}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap shrink-0 ${
                          task.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {task.status === 'completed' ? 'مكتملة' : 'قيد المتابعة'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-2.5">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                3. الإنجازات الموثقة ({reportData.monthAchievements.length})
              </h4>
              {reportData.monthAchievements.length === 0 ? (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  لا توجد إنجازات مضافة في هذا الشهر.
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {reportData.monthAchievements.map((ach) => (
                    <div key={ach.id} className="px-3.5 py-2.5 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {ach.title}
                        </p>
                        <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                          {ach.date}
                        </span>
                      </div>
                      {ach.description && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {ach.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Section 4: Work Permissions & Suggestions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="space-y-2.5">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                4. تفاصيل الاستئذانات الشهرية ({reportData.permissionsStats.records.length})
              </h4>
              {reportData.permissionsStats.records.length === 0 ? (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  لم يتم تسجيل أي استئذان خلال هذا الشهر.
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {reportData.permissionsStats.records.map((perm) => (
                    <div
                      key={perm.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {PERMISSION_TYPE_LABELS[perm.type] || 'استئذان رسمي'}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {perm.dateKey} · {perm.startTime24} - {perm.endTime24}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300 shrink-0">
                        {perm.durationHours} ساعة
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-2.5">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                5. الاقتراحات والاستفسارات ({reportData.monthTickets.length})
              </h4>
              {reportData.monthTickets.length === 0 ? (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  لا توجد اقتراحات أو استفسارات مسجلة في هذا الشهر.
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {reportData.monthTickets.map((ticket) => (
                    <div
                      key={ticket.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {ticket.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {ticket.category}
                        </p>
                      </div>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
                        {ticket.status === 'closed'
                          ? 'مغلق'
                          : ticket.status === 'answered'
                          ? 'تم الرد'
                          : ticket.status === 'resolved_by_ai'
                          ? 'رد آلي'
                          : ticket.status === 'in_progress'
                          ? 'قيد المعالجة'
                          : 'قيد المراجعة'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
