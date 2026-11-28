/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { SchoolStageType, UserProfile } from '../types.ts';
import { STAGE_FLEXIBLE_GRACE_CONFIGS, formatTimeHHMM12Ar } from '../utils/flexibleWorkHours.ts';
import {
  TeacherMonthlyComplianceReport,
  downloadTeacherMonthlyAttendanceCsv,
  downloadTeacherMonthlyAttendancePdf,
  formatMinutesAsHoursMinsAr,
  shiftMonthKey,
} from '../utils/teacherStageAttendanceReport.ts';
import {
  X,
  FileDown,
  FileSpreadsheet,
  Printer,
  ChevronRight,
  ChevronLeft,
  Check,
  Loader2,
  FileText,
} from 'lucide-react';

interface TeacherMonthlySheetModalProps {
  activeUser: UserProfile;
  stage: SchoolStageType;
  monthKey: string;
  onChangeMonthKey: (nextMonthKey: string) => void;
  report: TeacherMonthlyComplianceReport;
  onClose: () => void;
}

function getPermissionLabelAr(type: 'morning' | 'midday' | 'evening'): string {
  if (type === 'morning') return 'بداية الدوام';
  if (type === 'midday') return 'أثناء الدوام';
  return 'نهاية الدوام';
}

export const TeacherMonthlySheetModal: React.FC<TeacherMonthlySheetModalProps> = ({
  activeUser,
  stage,
  monthKey,
  onChangeMonthKey,
  report,
  onClose,
}) => {
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const graceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stage];

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    setExportNotice(null);
    try {
      await downloadTeacherMonthlyAttendancePdf({ activeUser, stage, report });
      setExportNotice('تم تنزيل ملف PDF الرسمي لكشف الدوام الشهري بنجاح.');
    } catch {
      setExportNotice('تعذر توليد ملف PDF حالياً، يمكنك استخدام خيار الطباعة أو التصدير CSV.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadCsv = () => {
    downloadTeacherMonthlyAttendanceCsv({ activeUser, stage, report });
    setExportNotice('تم تنزيل ملف Excel (CSV) لكشف الشهر بنجاح.');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 overflow-y-auto print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="teacher-monthly-sheet-title"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="w-full max-w-5xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden my-auto shadow-2xl print:shadow-none print:border-none print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Controls (hidden when printing) */}
        <div className="px-4 sm:px-6 py-4 bg-slate-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 print:hidden">
          <div className="min-w-0">
            <h2
              id="teacher-monthly-sheet-title"
              className="text-sm sm:text-base font-bold truncate"
            >
              كشف الدوام المرن الشهري الرسمي للمعلمين
            </h2>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {graceCfg.shortTitle} · {report.monthLabelAr} · {activeUser.name}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Month Navigator */}
            <div className="flex items-center gap-1 bg-slate-800 rounded-xl p-1">
              <button
                type="button"
                onClick={() => onChangeMonthKey(shiftMonthKey(monthKey, -1))}
                aria-label="الشهر السابق"
                className="min-h-[34px] w-8 rounded-lg hover:bg-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <input
                type="month"
                value={monthKey}
                onChange={(e) => e.target.value && onChangeMonthKey(e.target.value)}
                aria-label="اختيار الشهر"
                className="bg-transparent text-xs font-mono tabular-nums font-bold text-white px-2 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onChangeMonthKey(shiftMonthKey(monthKey, 1))}
                aria-label="الشهر التالي"
                className="min-h-[34px] w-8 rounded-lg hover:bg-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={isExportingPdf}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>{isExportingPdf ? 'جاري التوليد...' : 'تنزيل PDF رسمي'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel (CSV)</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المعاينة"
              className="min-h-[38px] w-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {exportNotice && (
          <div className="px-5 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-900 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2 print:hidden">
            <Check className="w-4 h-4 shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}

        {/* Official Sheet Preview Body */}
        <div className="p-4 sm:p-6 max-h-[80vh] overflow-y-auto space-y-5 bg-white dark:bg-slate-900 print:max-h-none print:overflow-visible print:p-0">
          {/* Official Header Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                العاصمة · الدوام المرن للمعلمين
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                كشف الحضور والانصراف والتغيب الجزئي — {report.monthLabelAr}
              </h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                <span>
                  المعلم: <strong className="text-slate-900 dark:text-white">{activeUser.name}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  المدني:{' '}
                  <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {activeUser.civilId || '—'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  المرحلة:{' '}
                  <strong className="text-slate-900 dark:text-white">{graceCfg.shortTitle}</strong>
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 sm:text-left">
              <div>
                السماح الصباحي:{' '}
                <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {graceCfg.graceStartBandAr}
                </strong>
              </div>
              <div>
                الانصراف المرن:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                  {graceCfg.graceEndBandAr}
                </strong>
              </div>
              <div>
                مدة البقاء:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                  {graceCfg.workDurationLabelAr}
                </strong>
              </div>
            </div>
          </div>

          {/* 4-Column Summary Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">أيام الدوام المسجلة</div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {report.totalLoggedDays} يوم
              </div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold font-mono tabular-nums">
                نسبة الالتزام {report.complianceRatePct}%
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">التأخير الصباحي</div>
              <div
                className={`text-xl font-bold font-mono tabular-nums ${
                  report.totalMorningLateMinutes > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {report.totalMorningLateMinutes} د
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                بعد خصم الاستئذان الصباحي
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">الانصراف المبكر</div>
              <div
                className={`text-xl font-bold font-mono tabular-nums ${
                  report.totalEarlyDepartureMinutes > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {report.totalEarlyDepartureMinutes} د
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                بعد خصم استئذان النهاية
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">إجمالي التغيب الجزئي</div>
              <div
                className={`text-xl font-bold font-mono tabular-nums ${
                  report.totalPartialAbsenceMinutes > 0
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {formatMinutesAsHoursMinsAr(report.totalPartialAbsenceMinutes)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                استئذانات الشهر: {report.totalPermissionCount} ({report.totalPermissionHours} س)
              </div>
            </div>
          </div>

          {/* Day-by-Day Official Table */}
          {report.days.length === 0 ? (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl py-12 px-6 text-center space-y-2">
              <FileText className="w-8 h-8 mx-auto text-slate-400" />
              <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                لا توجد سجلات دوام خلال شهر {report.monthLabelAr}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                فور تسجيل بصمة الحضور أو التواجد أو الانصراف أو الاستئذان في تبويب بصمة المعلمين،
                سيظهر السجل اليومي تلقائياً هنا جاهزاً للتصدير والطباعة.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-right text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">التاريخ</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">المرحلة</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">الحضور</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">التواجد</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">الانصراف</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">الاستئذان</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap text-center">تأخير</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap text-center">مبكر</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {report.days.map((row) => (
                    <tr
                      key={row.dateKey}
                      className={
                        row.totalPartialAbsenceMinutes > 30
                          ? 'bg-rose-50/50 dark:bg-rose-950/20'
                          : row.totalPartialAbsenceMinutes > 0
                          ? 'bg-amber-50/50 dark:bg-amber-950/20'
                          : 'bg-white dark:bg-slate-900'
                      }
                    >
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {row.dateFormattedAr}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {row.stageTitleAr}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {row.checkIn ? row.checkIn.time12Ar : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                        {row.isPresenceExempt ? (
                          <span className="font-sans font-semibold text-emerald-700 dark:text-emerald-400">
                            معفي تلقائياً ✓
                          </span>
                        ) : row.presence ? (
                          <span className="text-slate-700 dark:text-slate-300">
                            {row.presence.time12Ar}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {row.checkOut ? row.checkOut.time12Ar : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {row.permission
                          ? `${getPermissionLabelAr(row.permission.type)} (${formatTimeHHMM12Ar(
                              row.permission.startTime24
                            )} – ${formatTimeHHMM12Ar(row.permission.endTime24)})`
                          : '—'}
                      </td>
                      <td
                        className={`py-2.5 px-3 font-mono tabular-nums text-center font-bold whitespace-nowrap ${
                          row.morningLateMinutes > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {row.morningLateMinutes} د
                      </td>
                      <td
                        className={`py-2.5 px-3 font-mono tabular-nums text-center font-bold whitespace-nowrap ${
                          row.earlyDepartureMinutes > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {row.earlyDepartureMinutes} د
                      </td>
                      <td
                        className={`py-2.5 px-3 font-semibold whitespace-nowrap ${
                          row.totalPartialAbsenceMinutes > 30
                            ? 'text-rose-600 dark:text-rose-400'
                            : row.totalPartialAbsenceMinutes > 0
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {row.statusLabelAr}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Official Signature Footer */}
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-center text-xs text-slate-600 dark:text-slate-400">
            <div>
              <div className="font-bold text-slate-900 dark:text-white">توقيع المعلم</div>
              <div className="mt-5 pt-2 border-t border-dashed border-slate-300 dark:border-slate-700">
                {activeUser.name}
              </div>
            </div>
            <div>
              <div className="font-bold text-slate-900 dark:text-white">رئيس القسم</div>
              <div className="mt-5 pt-2 border-t border-dashed border-slate-300 dark:border-slate-700">
                الاسم والتوقيع
              </div>
            </div>
            <div>
              <div className="font-bold text-slate-900 dark:text-white">مدير / مديرة المدرسة</div>
              <div className="mt-5 pt-2 border-t border-dashed border-slate-300 dark:border-slate-700">
                الاعتماد والختم الرسمي
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
