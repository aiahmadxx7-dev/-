/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { UserProfile, WeeklyAchievementItem } from '../types.ts';
import {
  X,
  Printer,
  Download,
  Share2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  CheckCircle2,
  Loader2,
  FileText,
  Eraser,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  triggerAirPrintDocument,
  downloadAchievementPdf,
  prepareAchievementReportSummary,
  GeneratePdfOptions,
} from '../utils/printAndPdfHelper.ts';

interface AchievementMatrixPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUser: UserProfile;
  matrixData: WeeklyAchievementItem[];
  grandTotal: number;
  stageLabel?: string;
}

const MAX_NOTES_LENGTH = 500;

export const AchievementMatrixPrintModal: React.FC<AchievementMatrixPrintModalProps> = ({
  isOpen,
  onClose,
  activeUser,
  matrixData,
  grandTotal,
  stageLabel,
}) => {
  const [zoom, setZoom] = useState<number>(100);
  const [notes, setNotes] = useState<string>('');
  const [isNotesOpen, setIsNotesOpen] = useState<boolean>(true);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const printOptions: GeneratePdfOptions = useMemo(
    () => ({
      activeUser,
      matrixData,
      grandTotal,
      stageLabel,
      completedOnly: true,
      notes,
    }),
    [activeUser, matrixData, grandTotal, stageLabel, notes]
  );

  const report = useMemo(
    () => prepareAchievementReportSummary(printOptions),
    [printOptions]
  );

  if (!isOpen) return null;

  const handleAirPrint = () => {
    setFeedbackMessage('جارٍ تجهيز النسخة الرسمية للطباعة (A4)...');
    triggerAirPrintDocument(printOptions);
    setTimeout(() => setFeedbackMessage(null), 3200);
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    await downloadAchievementPdf(printOptions, (msg) => setFeedbackMessage(msg));
    setIsExportingPdf(false);
    setTimeout(() => setFeedbackMessage(null), 4000);
  };

  const handleShare = async () => {
    const notesBlock = report.notes ? `\nملاحظات: ${report.notes}` : '';
    const shareText =
      `تقرير ملخص بنود الإنجاز الأسبوعي\n` +
      `العاصمة — ${report.zoneLabel} — ${report.departmentHeaderLabel}\n` +
      `الاسم: ${activeUser.name}\n` +
      `القسم / المرحلة: ${report.stageDisplayLabel}\n` +
      `فترة التقرير: ${report.weekRangeLabel}\n` +
      `البنود المنجزة: ${report.completedItemsCount} من أصل ${report.totalApprovedItems}\n` +
      `إجمالي المعاملات المنجزة: ${report.computedGrandTotal} معاملة` +
      notesBlock;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `ملخص بنود الإنجاز الأسبوعي — ${activeUser.name}`,
          text: shareText,
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          await navigator.clipboard?.writeText(shareText);
          setFeedbackMessage('تم نسخ ملخص التقرير إلى الحافظة');
          setTimeout(() => setFeedbackMessage(null), 3000);
        }
      }
    } else {
      await navigator.clipboard?.writeText(shareText);
      setFeedbackMessage('تم نسخ ملخص التقرير إلى الحافظة');
      setTimeout(() => setFeedbackMessage(null), 3000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center justify-center p-2 sm:p-4 overflow-hidden animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-modal-title"
    >
      {/* Modal Shell */}
      <div className="w-full max-w-5xl max-h-[96vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Printer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3
                id="print-modal-title"
                className="font-bold text-slate-900 dark:text-white text-sm truncate"
              >
                معاينة الطباعة الرسمية — ملخص بنود الإنجاز الأسبوعي (A4)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                البنود المنجزة فقط:{' '}
                <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                  {report.completedItemsCount}
                </span>{' '}
                من أصل{' '}
                <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200">
                  {report.totalApprovedItems}
                </span>{' '}
                بنداً معتمداً
              </p>
            </div>
          </div>

          {/* Action Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleAirPrint}
              type="button"
              className="whitespace-nowrap shrink-0 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="طباعة مباشرة مقاس A4 عبر AirPrint أو الطابعة المحلية"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
              <span>طباعة مباشرة (A4)</span>
            </button>

            <button
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              type="button"
              className="whitespace-nowrap shrink-0 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              title="تصدير وحفظ التقرير الرسمي بصيغة PDF"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تصدير PDF'}</span>
            </button>

            <button
              onClick={handleShare}
              type="button"
              className="whitespace-nowrap shrink-0 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="مشاركة أو نسخ ملخص التقرير"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">مشاركة</span>
            </button>

            {/* Zoom Controls */}
            <div className="hidden sm:flex items-center border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-xl p-0.5">
              <button
                onClick={() => setZoom((z) => Math.max(70, z - 10))}
                type="button"
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                title="تصغير المعاينة"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setZoom(100)}
                type="button"
                className="px-2 text-[11px] font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200 hover:text-emerald-600 cursor-pointer"
                title="إعادة التكبير إلى 100%"
              >
                {zoom}%
              </button>
              <button
                onClick={() => setZoom((z) => Math.min(130, z + 10))}
                type="button"
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                title="تكبير المعاينة"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {zoom !== 100 && (
                <button
                  onClick={() => setZoom(100)}
                  type="button"
                  className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white border-r border-slate-200 dark:border-slate-700 cursor-pointer"
                  title="إعادة الضبط"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              onClick={onClose}
              type="button"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title="إغلاق المعاينة"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Editable Notes Bar */}
        <div className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsNotesOpen((prev) => !prev)}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>ملاحظات الموظف / التقرير (اختياري)</span>
              {notes.trim().length > 0 && (
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  — مفعّلة في الطباعة
                </span>
              )}
              {isNotesOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>

            <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                {notes.length} / {MAX_NOTES_LENGTH}
              </span>
              {notes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setNotes('')}
                  className="whitespace-nowrap shrink-0 text-rose-600 dark:text-rose-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Eraser className="w-3 h-3" />
                  <span>مسح</span>
                </button>
              )}
            </div>
          </div>

          {isNotesOpen && (
            <div className="mt-2">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value.slice(0, MAX_NOTES_LENGTH))}
                rows={2}
                placeholder="أضف أي توضيحات أو ملاحظات رسمية تود إظهارها أسفل جدول الإنجازات في النسخة المطبوعة وملف PDF..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-none leading-relaxed"
              />
            </div>
          )}
        </div>

        {/* Status Toast inside Modal */}
        {feedbackMessage && (
          <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/70 border-b border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
        )}

        {/* Scrollable A4 Paper Preview Workspace */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-200/75 dark:bg-slate-950/80 flex justify-center items-start">
          <div
            style={{
              transform: `scale(${zoom / 100})`,
              transformOrigin: 'top center',
            }}
            className="w-full max-w-[210mm] bg-white text-slate-900 rounded-md shadow-xl p-6 sm:p-8 border border-slate-300 transition-transform duration-150"
          >
            {/* Official Ministerial Header */}
            <div className="grid grid-cols-12 items-start gap-2 pb-2.5 border-b-2 border-emerald-900">
              {/* Right Column */}
              <div className="col-span-5 text-right leading-snug">
                <div className="text-[13px] font-black text-emerald-900">العاصمة</div>
                <div className="text-[12px] font-extrabold text-slate-950">منظومة إنجاز</div>
                <div className="text-[10.5px] font-bold text-slate-700 mt-0.5">
                  {report.zoneLabel}
                </div>
                <div className="text-[10.5px] font-extrabold text-emerald-700">
                  {report.departmentHeaderLabel}
                </div>
              </div>

              {/* Center Emblem */}
              <div className="col-span-2 flex flex-col items-center justify-center">
                <div className="w-12 h-12 rounded-lg bg-slate-950 border border-slate-300 p-0.5 overflow-hidden">
                  <img
                    src="/moe-injaz-official-logo.jpeg"
                    alt="شعار منظومة إنجاز"
                    className="w-full h-full object-contain rounded-md"
                  />
                </div>
                <span className="text-[8.5px] font-extrabold text-slate-600 mt-1 text-center">
                  منظومة إنجاز المعتمدة
                </span>
              </div>

              {/* Left Document Metadata */}
              <div className="col-span-5 text-left text-[9.5px] text-slate-700 space-y-0.5 leading-snug">
                <div>
                  <span className="font-extrabold text-slate-950">الرقم المرجعي: </span>
                  <span className="font-mono tabular-nums">{report.docRefNumber}</span>
                </div>
                <div>
                  <span className="font-extrabold text-slate-950">التاريخ الهجري: </span>
                  <span>{report.hijriDate}</span>
                </div>
                <div>
                  <span className="font-extrabold text-slate-950">التاريخ الميلادي: </span>
                  <span>{report.gregorianDate}</span>
                </div>
                <div>
                  <span className="font-extrabold text-slate-950">فترة التقرير: </span>
                  <span>{report.weekRangeLabel}</span>
                </div>
              </div>
            </div>
            <div className="h-[2px] bg-amber-600 mt-0.5 mb-3" />

            {/* Document Title Band */}
            <div className="bg-slate-50 border border-slate-300 border-t-2 border-t-emerald-900 rounded-md px-3 py-2 text-center mb-3">
              <h2 className="text-sm font-black text-slate-950">
                تقرير ملخص بنود الإنجاز الأسبوعي
              </h2>
              <p className="text-[10px] font-semibold text-slate-600 mt-0.5">
                كشف رسمي بالبنود المنجزة فعلياً فقط (
                <span className="font-mono tabular-nums font-bold text-emerald-800">
                  {report.completedItemsCount}
                </span>{' '}
                بنداً منجزاً من أصل{' '}
                <span className="font-mono tabular-nums font-bold">
                  {report.totalApprovedItems}
                </span>{' '}
                بنداً معتمداً — الأحد إلى الخميس)
              </p>
            </div>

            {/* Employee Metadata Table */}
            <div className="border border-slate-300 rounded-md overflow-hidden mb-3">
              <table className="w-full border-collapse text-[10px]">
                <tbody>
                  <tr>
                    <td className="bg-slate-50 text-slate-600 font-bold px-2.5 py-1.5 border border-slate-200 w-[16%] whitespace-nowrap">
                      اسم الموظف
                    </td>
                    <td className="bg-white text-slate-950 font-extrabold px-2.5 py-1.5 border border-slate-200 w-[34%]">
                      {activeUser.name}
                    </td>
                    <td className="bg-slate-50 text-slate-600 font-bold px-2.5 py-1.5 border border-slate-200 w-[16%] whitespace-nowrap">
                      الرقم المدني
                    </td>
                    <td className="bg-white text-slate-950 font-extrabold font-mono tabular-nums px-2.5 py-1.5 border border-slate-200 w-[34%]">
                      {report.civilIdLabel}
                    </td>
                  </tr>
                  <tr>
                    <td className="bg-slate-50 text-slate-600 font-bold px-2.5 py-1.5 border border-slate-200 whitespace-nowrap">
                      المسمى الوظيفي
                    </td>
                    <td className="bg-white text-slate-950 font-extrabold px-2.5 py-1.5 border border-slate-200">
                      {report.jobTitleLabel}
                    </td>
                    <td className="bg-slate-50 text-slate-600 font-bold px-2.5 py-1.5 border border-slate-200 whitespace-nowrap">
                      القسم / المرحلة
                    </td>
                    <td className="bg-white text-slate-950 font-extrabold px-2.5 py-1.5 border border-slate-200">
                      {report.stageDisplayLabel}
                    </td>
                  </tr>
                  <tr>
                    <td className="bg-slate-50 text-slate-600 font-bold px-2.5 py-1.5 border border-slate-200 whitespace-nowrap">
                      المنطقة التعليمية
                    </td>
                    <td className="bg-white text-slate-950 font-extrabold px-2.5 py-1.5 border border-slate-200">
                      {report.zoneLabel}
                    </td>
                    <td className="bg-slate-50 text-slate-600 font-bold px-2.5 py-1.5 border border-slate-200 whitespace-nowrap">
                      جهة العمل
                    </td>
                    <td className="bg-white text-slate-950 font-extrabold px-2.5 py-1.5 border border-slate-200">
                      {report.workplaceLabel}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* 4-Metric Executive KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
              <div className="border border-emerald-300 bg-emerald-50/70 rounded-md px-2.5 py-2 text-center">
                <div className="text-[9px] font-bold text-slate-600">إجمالي المعاملات المنجزة</div>
                <div className="text-sm font-black font-mono tabular-nums text-emerald-800 mt-0.5">
                  {report.computedGrandTotal}
                </div>
                <div className="text-[8.5px] font-semibold text-slate-500">معاملة خلال الأسبوع</div>
              </div>
              <div className="border border-slate-300 bg-white rounded-md px-2.5 py-2 text-center">
                <div className="text-[9px] font-bold text-slate-600">البنود المنجزة</div>
                <div className="text-sm font-black font-mono tabular-nums text-slate-950 mt-0.5">
                  {report.completedItemsCount} / {report.totalApprovedItems}
                </div>
                <div className="text-[8.5px] font-semibold text-slate-500">بنداً فعالاً (&gt; 0)</div>
              </div>
              <div className="border border-slate-300 bg-white rounded-md px-2.5 py-2 text-center">
                <div className="text-[9px] font-bold text-slate-600">المتوسط اليومي</div>
                <div className="text-sm font-black font-mono tabular-nums text-slate-950 mt-0.5">
                  {report.dailyAvg}
                </div>
                <div className="text-[8.5px] font-semibold text-slate-500">معاملة / يوم عمل</div>
              </div>
              <div className="border border-slate-300 bg-white rounded-md px-2.5 py-2 text-center">
                <div className="text-[9px] font-bold text-slate-600">أعلى بند إنجازاً</div>
                <div className="text-[10px] font-extrabold text-slate-950 mt-0.5 truncate" title={report.topCategoryName}>
                  {report.topCategoryName}
                </div>
                <div className="text-[8.5px] font-mono tabular-nums font-semibold text-slate-500">
                  {report.topCategoryCount > 0 ? `${report.topCategoryCount} معاملة` : '—'}
                </div>
              </div>
            </div>

            {/* Completed Items Table */}
            <div className="overflow-x-auto mb-3">
              <table className="w-full text-right border-collapse text-[10px] border border-slate-300">
                <thead>
                  <tr className="bg-slate-950 text-white font-extrabold text-center">
                    <th className="py-2 px-1 border border-slate-700 w-8">م</th>
                    <th className="py-2 px-2.5 border border-slate-700 text-right">
                      بند الإنجاز الوظيفي المعتمد
                    </th>
                    <th className="py-2 px-1 border border-slate-700 w-11">الأحد</th>
                    <th className="py-2 px-1 border border-slate-700 w-11">الإثنين</th>
                    <th className="py-2 px-1 border border-slate-700 w-11">الثلاثاء</th>
                    <th className="py-2 px-1 border border-slate-700 w-11">الأربعاء</th>
                    <th className="py-2 px-1 border border-slate-700 w-11">الخميس</th>
                    <th className="py-2 px-1.5 border border-slate-700 bg-emerald-900 w-15">
                      المجموع
                    </th>
                    <th className="py-2 px-1 border border-slate-700 w-12">النسبة</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.length > 0 ? (
                    report.rows.map((row) => (
                      <tr
                        key={row.item.id}
                        className="even:bg-slate-50 border-b border-slate-200"
                      >
                        <td className="py-1.5 px-1 border border-slate-300 text-center font-mono tabular-nums font-bold text-slate-600 bg-slate-100/70">
                          {row.displayIndex}
                        </td>
                        <td className="py-1.5 px-2.5 border border-slate-300">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-extrabold text-slate-950">{row.item.name}</span>
                            <span className="text-[8.5px] font-mono tabular-nums font-bold text-slate-500 whitespace-nowrap">
                              بند #{row.item.number}
                            </span>
                          </div>
                          {row.item.shortDesc && (
                            <div className="text-[8.5px] text-slate-500 mt-0.5">
                              {row.item.shortDesc}
                            </div>
                          )}
                        </td>
                        {(['sun', 'mon', 'tue', 'wed', 'thu'] as const).map((dayKey) => {
                          const val = row.item.counts[dayKey] || 0;
                          return (
                            <td
                              key={dayKey}
                              className={`py-1.5 px-1 border border-slate-300 text-center font-mono tabular-nums ${
                                val > 0 ? 'font-extrabold text-slate-950' : 'font-medium text-slate-400'
                              }`}
                            >
                              {val}
                            </td>
                          );
                        })}
                        <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums font-black text-emerald-800 bg-emerald-50 text-[11px]">
                          {row.rowTotal}
                        </td>
                        <td className="py-1.5 px-1 border border-slate-300 text-center font-mono tabular-nums font-bold text-slate-600">
                          {row.percentage}%
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-6 px-4 text-center text-slate-600 font-bold bg-slate-50 border border-slate-300"
                      >
                        لا توجد بنود منجزة (أكبر من صفر) مسجّلة خلال هذا الأسبوع حتى تاريخ إعداد التقرير.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-extrabold border-t-2 border-slate-600">
                    <td
                      colSpan={2}
                      className="py-1.5 px-2.5 border border-slate-300 text-right text-slate-950"
                    >
                      المجموع اليومي للمعاملات
                    </td>
                    <td className="py-1.5 px-1 border border-slate-300 text-center font-mono tabular-nums">
                      {report.dayTotals.sun}
                    </td>
                    <td className="py-1.5 px-1 border border-slate-300 text-center font-mono tabular-nums">
                      {report.dayTotals.mon}
                    </td>
                    <td className="py-1.5 px-1 border border-slate-300 text-center font-mono tabular-nums">
                      {report.dayTotals.tue}
                    </td>
                    <td className="py-1.5 px-1 border border-slate-300 text-center font-mono tabular-nums">
                      {report.dayTotals.wed}
                    </td>
                    <td className="py-1.5 px-1 border border-slate-300 text-center font-mono tabular-nums">
                      {report.dayTotals.thu}
                    </td>
                    <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums font-black text-emerald-900 bg-emerald-100 text-[11px]">
                      {report.computedGrandTotal}
                    </td>
                    <td className="py-1.5 px-1 border border-slate-300 text-center font-mono tabular-nums">
                      {report.computedGrandTotal > 0 ? '100%' : '0%'}
                    </td>
                  </tr>
                  <tr className="bg-slate-950 text-white font-black">
                    <td colSpan={7} className="py-2 px-3 border border-slate-800 text-right text-[10.5px]">
                      إجمالي الإنجاز الأسبوعي المعتمد ({report.completedItemsCount} بنداً منجزاً من أصل{' '}
                      {report.totalApprovedItems})
                    </td>
                    <td
                      colSpan={2}
                      className="py-2 px-2 border border-slate-800 text-center bg-emerald-800 text-white font-mono tabular-nums text-xs"
                    >
                      {report.computedGrandTotal} معاملة
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Live Conditional Employee / Report Notes Box */}
            {report.notes && (
              <div className="border border-slate-300 rounded-md overflow-hidden mb-3">
                <div className="bg-slate-50 border-b border-slate-200 px-3 py-1.5 text-[10px] font-extrabold text-slate-900">
                  ملاحظات الموظف / التقرير
                </div>
                <div className="px-3 py-2 text-[10px] text-slate-800 whitespace-pre-wrap break-words leading-relaxed bg-white">
                  {report.notes}
                </div>
              </div>
            )}

            {/* Formal Signatures & Stamp Footer */}
            <div className="grid grid-cols-3 gap-4 pt-3.5 mt-3 border-t border-slate-300">
              <div className="text-center">
                <div className="text-[10.5px] font-extrabold text-slate-950">توقيع الموظف</div>
                <div className="text-[9px] text-slate-500 mt-0.5">
                  المقرّ بصحة بيانات الإنجاز أعلاه
                </div>
                <div className="text-[10.5px] font-extrabold text-slate-900 mt-3">
                  {activeUser.name}
                </div>
                <div className="w-4/5 mx-auto border-b border-dashed border-slate-400 mt-5 mb-1.5" />
                <div className="text-[8.5px] text-slate-500 font-mono tabular-nums">
                  التوقيع والتاريخ: .... / .... / {new Date().getFullYear()}
                </div>
              </div>

              <div className="text-center">
                <div className="text-[10.5px] font-extrabold text-slate-950">اعتماد رئيس القسم</div>
                <div className="text-[9px] text-slate-500 mt-0.5">
                  {report.departmentHeaderLabel}
                </div>
                <div className="text-[10.5px] font-extrabold text-transparent select-none mt-3">
                  —
                </div>
                <div className="w-4/5 mx-auto border-b border-dashed border-slate-400 mt-5 mb-1.5" />
                <div className="text-[8.5px] text-slate-500">
                  الاسم والتوقيع: ......................
                </div>
              </div>

              <div className="text-center flex flex-col items-center">
                <div className="text-[10.5px] font-extrabold text-slate-950">الختم الرسمي</div>
                <div className="text-[9px] text-slate-500 mt-0.5">{report.zoneLabel}</div>
                <div className="w-20 h-20 rounded-full border border-dashed border-emerald-700 flex flex-col items-center justify-center text-emerald-800 text-[7.5px] font-extrabold leading-tight mt-2 px-1">
                  <span>العاصمة</span>
                  <span>منظومة إنجاز</span>
                  <span className="truncate max-w-full">{report.zoneLabel}</span>
                  <span>{report.departmentHeaderLabel}</span>
                </div>
              </div>
            </div>

            {/* Verification Footer */}
            <div className="flex items-center justify-between text-[8.5px] text-slate-500 pt-2 mt-3 border-t border-slate-200">
              <span>
                منظومة إنجاز — {report.departmentHeaderLabel} · {report.zoneLabel}
              </span>
              <span className="font-mono tabular-nums">{report.docRefNumber}</span>
              <span>نموذج طباعة وزاري رسمي A4</span>
            </div>
          </div>
        </div>

        {/* Bottom Footer Bar */}
        <div className="px-4 sm:px-5 py-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
          <span>
            التقرير مهيأ للطباعة الرسمية مقاس A4 ويدعم تعدد الصفحات التلقائي مع تكرار رأس الجدول.
          </span>
          <div className="flex items-center gap-3">
            <button
              onClick={handleAirPrint}
              type="button"
              className="whitespace-nowrap text-emerald-700 dark:text-emerald-400 hover:underline font-bold cursor-pointer"
            >
              طباعة مباشرة
            </button>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <button
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              type="button"
              className="whitespace-nowrap text-emerald-700 dark:text-emerald-400 hover:underline font-bold cursor-pointer disabled:opacity-50"
            >
              حفظ كملف PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
