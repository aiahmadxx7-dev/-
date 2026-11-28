/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  Printer,
  Share2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  SchoolStageType,
  TeacherQuotaItem,
  TeacherTask,
  UserProfile,
} from '../types.ts';
import {
  ALL_STAGES_TIMETABLES,
  STAGE_ORDER,
} from './AllStagesSchoolTimetable.tsx';
import {
  STAGE_FLEXIBLE_GRACE_CONFIGS,
  STAGE_PRESENCE_CONFIGS,
} from '../utils/flexibleWorkHours.ts';
import {
  TeacherComprehensivePdfOptions,
  computeTeacherReportMetrics,
  downloadTeacherComprehensivePdf,
  triggerTeacherReportAirPrint,
} from '../utils/teacherReportPdfHelper.ts';

interface TeacherComprehensivePrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUser?: UserProfile | null;
  filteredTeachers: TeacherQuotaItem[];
  allTeachers: TeacherQuotaItem[];
  filteredTasks: TeacherTask[];
  allTasks: TeacherTask[];
  defaultStage: SchoolStageType;
  hasActiveFilters: boolean;
  filterSummaryLabel?: string;
}

export const TeacherComprehensivePrintModal: React.FC<
  TeacherComprehensivePrintModalProps
> = ({
  isOpen,
  onClose,
  activeUser,
  filteredTeachers,
  allTeachers,
  filteredTasks,
  allTasks,
  defaultStage,
  hasActiveFilters,
  filterSummaryLabel,
}) => {
  const [zoom, setZoom] = useState<number>(100);
  const [scopeMode, setScopeMode] = useState<'filtered' | 'all'>(
    hasActiveFilters ? 'filtered' : 'all'
  );
  const [selectedStage, setSelectedStage] = useState<SchoolStageType>(defaultStage);
  const [includeQuotas, setIncludeQuotas] = useState<boolean>(true);
  const [includeTimetables, setIncludeTimetables] = useState<boolean>(true);
  const [includeTasks, setIncludeTasks] = useState<boolean>(true);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedStage(defaultStage);
      setScopeMode(hasActiveFilters ? 'filtered' : 'all');
    }
  }, [isOpen, defaultStage, hasActiveFilters]);

  const displayedTeachers = scopeMode === 'filtered' ? filteredTeachers : allTeachers;
  const displayedTasks = scopeMode === 'filtered' ? filteredTasks : allTasks;

  const metrics = useMemo(
    () => computeTeacherReportMetrics(displayedTeachers, displayedTasks),
    [displayedTeachers, displayedTasks]
  );

  if (!isOpen) return null;

  const userName = activeUser?.name || 'عضو الهيئة التعليمية';
  const userCivilId = activeUser?.civilId || '294010100000';
  const userJobTitle = activeUser?.jobTitle || activeUser?.title || 'معلم / رئيس قسم';
  const userZone = activeUser?.zone || 'منطقة العاصمة التعليمية';
  const userWorkplace =
    activeUser?.workplace ||
    displayedTeachers[0]?.schoolName ||
    allTeachers[0]?.schoolName ||
    activeUser?.department ||
    'العاصمة — مدرسة التعليم العام';

  const currentDate = new Date().toLocaleDateString('ar-KW', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const docRefNumber = `MOE-TCH-${userCivilId.slice(-4)}-${new Date().getFullYear()}`;
  const stageMeta = ALL_STAGES_TIMETABLES[selectedStage];

  const reportOptions: TeacherComprehensivePdfOptions = {
    activeUser,
    teachers: displayedTeachers,
    tasks: displayedTasks,
    selectedStage,
    scopeMode,
    filterSummaryLabel,
    includeQuotas,
    includeTimetables,
    includeTasks,
  };

  const handleToggleSection = (
    setter: React.Dispatch<React.SetStateAction<boolean>>,
    currentVal: boolean
  ) => {
    const activeCount =
      Number(includeQuotas) + Number(includeTimetables) + Number(includeTasks);
    if (currentVal && activeCount <= 1) {
      setFeedbackMessage('يجب إبقاء قسم واحد على الأقل مفعّلاً داخل الكشف');
      setTimeout(() => setFeedbackMessage(null), 2500);
      return;
    }
    setter(!currentVal);
  };

  const handleAirPrint = () => {
    setFeedbackMessage('جارٍ تجهيز مستند A4 وإرساله للطباعة...');
    triggerTeacherReportAirPrint(reportOptions);
    setTimeout(() => setFeedbackMessage(null), 3000);
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    await downloadTeacherComprehensivePdf(reportOptions, (msg) =>
      setFeedbackMessage(msg)
    );
    setIsExportingPdf(false);
    setTimeout(() => setFeedbackMessage(null), 4000);
  };

  const handleShare = async () => {
    const summaryText =
      `كشف منظومة مهام المعلم والنصاب وتواقيت الدوام (${userName})\n` +
      `الجهة: ${userWorkplace} · ${userZone}\n` +
      `المعلمين: ${metrics.totalTeachers} | الحصص المسندة: ${metrics.totalAssigned}/${metrics.totalQuota} | الاحتياط: ${metrics.totalReserve}\n` +
      `المهام المكتملة: ${metrics.completedTasks}/${metrics.totalTasks} (${metrics.taskCompletionPct}%)\n` +
      `جدول المرحلة المختارة: ${stageMeta.shortTitle} (${stageMeta.startLabel} – ${stageMeta.endLabel})\n` +
      `معتمد عبر منظومة إنجاز — العاصمة`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `كشف مهام المعلم والنصاب — ${userName}`,
          text: summaryText,
        });
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(summaryText);
      setFeedbackMessage('تم نسخ ملخص الكشف للحافظة بنجاح');
      setTimeout(() => setFeedbackMessage(null), 3000);
    } catch {
      setFeedbackMessage('تعذر النسخ التلقائي للحافظة');
      setTimeout(() => setFeedbackMessage(null), 3000);
    }
  };

  const getPeriodTypeLabelAr = (
    type: 'assembly' | 'class' | 'break' | 'prayer' | 'activity' | 'dismissal'
  ): string => {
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
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex flex-col items-center justify-center p-2 sm:p-4 overflow-y-auto animate-fade-in">
      <div className="w-full max-w-5xl max-h-[96vh] flex flex-col bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-5 py-3 bg-slate-950 border-b border-slate-800 shrink-0 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
              <Printer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-white text-sm truncate">
                معاينة وطباعة الكشف الشامل (A4 & PDF)
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                أنصبة المعلمين · تواقيت الدوام المدرسي · كشف المهام التربوية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleAirPrint}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-white text-slate-950 font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="طباعة فورية بمقاس A4 عبر AirPrint أو الطابعة"
            >
              <Printer className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>طباعة A4 / AirPrint</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
              title="تنزيل الكشف الشامل كملف PDF متعدد الصفحات"
            >
              {isExportingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Download className="w-4 h-4 shrink-0" />
              )}
              <span>{isExportingPdf ? 'جارٍ التجهيز...' : 'تحميل PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
              title="نسخ ومشاركة ملخص الكشف"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <div className="hidden sm:flex items-center bg-slate-800 rounded-xl p-0.5 border border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(70, z - 10))}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
                title="تصغير المعاينة"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-[11px] font-mono tabular-nums font-bold text-slate-200">
                {zoom}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(130, z + 10))}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
                title="تكبير المعاينة"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
              title="إغلاق المعاينة"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Report Customization Toolbar */}
        <div className="px-4 sm:px-5 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2.5 text-xs shrink-0">
          {/* Section Toggles */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 ml-1">محتوى الكشف:</span>
            <button
              type="button"
              onClick={() => handleToggleSection(setIncludeQuotas, includeQuotas)}
              className={`px-2.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                includeQuotas
                  ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              أنصبة المعلمين ({displayedTeachers.length})
            </button>
            <button
              type="button"
              onClick={() => handleToggleSection(setIncludeTimetables, includeTimetables)}
              className={`px-2.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                includeTimetables
                  ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              تواقيت الدوام والحصص
            </button>
            <button
              type="button"
              onClick={() => handleToggleSection(setIncludeTasks, includeTasks)}
              className={`px-2.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                includeTasks
                  ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              كشف المهام ({displayedTasks.length})
            </button>
          </div>

          {/* Scope & Stage Selector */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700">
              <button
                type="button"
                onClick={() => setScopeMode('filtered')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  scopeMode === 'filtered'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                حسب الفلتر الحالي
              </button>
              <button
                type="button"
                onClick={() => setScopeMode('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  scopeMode === 'all'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                جميع السجلات
              </button>
            </div>

            <select
              value={selectedStage}
              onChange={(e) => setSelectedStage(e.target.value as SchoolStageType)}
              aria-label="المرحلة التعليمية لجدول الحصص"
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200 focus:outline-none cursor-pointer"
            >
              {STAGE_ORDER.map((stg) => (
                <option key={stg} value={stg}>
                  جدول: {stg === 'رياض أطفال' ? 'رياض الأطفال' : stg}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedbackMessage && (
          <div className="px-4 py-2 bg-emerald-950/90 border-b border-emerald-800 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
        )}

        {/* Scrollable A4 Paper Preview */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-950/60 flex justify-center items-start">
          <div
            style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
            className="w-full max-w-[210mm] bg-white text-slate-900 rounded-lg shadow-2xl p-5 sm:p-7 border border-slate-300 transition-transform duration-150"
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b-2 border-emerald-800 pb-3 mb-3 gap-3">
              <div className="text-right">
                <div className="text-sm font-black text-emerald-900">العاصمة</div>
                <div className="text-xs font-bold text-slate-950">منظومة إنجاز</div>
                <div className="text-[11px] text-slate-600 mt-0.5">{userZone}</div>
                <div className="text-[10px] text-slate-500">{userWorkplace}</div>
              </div>

              <div className="text-center flex flex-col items-center shrink-0">
                <div className="w-12 h-12 rounded-xl bg-slate-950 border-2 border-amber-500 p-0.5 overflow-hidden mb-1">
                  <img
                    src="/moe-injaz-official-logo.jpeg"
                    alt="شعار منظومة إنجاز"
                    className="w-full h-full object-contain rounded-lg"
                  />
                </div>
                <span className="text-[9px] font-bold text-emerald-800">
                  منظومة إنجاز المعتمدة
                </span>
              </div>

              <div className="text-left">
                <div className="text-[10.5px] font-bold text-emerald-900">
                  التاريخ: {currentDate}
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-700 mt-0.5">
                  المرجع: {docRefNumber}
                </div>
                <div className="text-[10px] text-slate-500">العام: 2026 / 2027 م</div>
                <span className="inline-block px-2 py-0.5 mt-1 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold border border-emerald-300">
                  كشف رسمي شامل A4
                </span>
              </div>
            </div>

            {/* Banner */}
            <div className="bg-emerald-800 text-white rounded-lg p-2.5 text-center mb-3 border border-emerald-900">
              <h2 className="text-sm sm:text-base font-black">
                الكشف الشامل لمنظومة مهام المعلم والنصاب وتواقيت الدوام المدرسي
              </h2>
              <p className="text-[10px] text-emerald-100 mt-0.5">
                توثيق رسمي لأنصبة الحصص الأسبوعية، جداول الدوام المرن للمراحل الأربع، وسجل المهام التربوية
              </p>
            </div>

            {/* Metadata Box */}
            <div className="bg-slate-50 border border-slate-300 rounded-lg p-2.5 mb-3 text-[11px]">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div>
                  <span className="text-slate-500 font-bold">مُعدّ الكشف: </span>
                  <span className="font-extrabold text-slate-900">{userName}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold">الرقم المدني: </span>
                  <span className="font-extrabold text-slate-900 font-mono tabular-nums">
                    {userCivilId}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold">المسمى الوظيفي: </span>
                  <span className="font-extrabold text-slate-900">{userJobTitle}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold">المدرسة / الجهة: </span>
                  <span className="font-extrabold text-slate-900">{userWorkplace}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold">المرحلة المختارة: </span>
                  <span className="font-extrabold text-slate-900">{stageMeta.shortTitle}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold">نطاق التقرير: </span>
                  <span className="font-bold text-emerald-700">
                    {scopeMode === 'filtered' && filterSummaryLabel
                      ? filterSummaryLabel
                      : 'جميع السجلات المعتمدة'}
                  </span>
                </div>
              </div>
            </div>

            {/* 4 KPI Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
              <div className="p-2 rounded bg-slate-50 border border-slate-200 text-center">
                <div className="text-[9.5px] text-slate-500 font-bold">إجمالي المعلمين</div>
                <div className="text-sm font-black font-mono tabular-nums text-emerald-700">
                  {metrics.totalTeachers}
                </div>
              </div>
              <div className="p-2 rounded bg-slate-50 border border-slate-200 text-center">
                <div className="text-[9.5px] text-slate-500 font-bold">
                  الحصص المسندة / النصاب
                </div>
                <div className="text-sm font-black font-mono tabular-nums text-emerald-700">
                  {metrics.totalAssigned} / {metrics.totalQuota} ({metrics.quotaCoveragePct}%)
                </div>
              </div>
              <div className="p-2 rounded bg-slate-50 border border-slate-200 text-center">
                <div className="text-[9.5px] text-slate-500 font-bold">حصص الاحتياط</div>
                <div className="text-sm font-black font-mono tabular-nums text-amber-700">
                  {metrics.totalReserve}
                </div>
              </div>
              <div className="p-2 rounded bg-slate-50 border border-slate-200 text-center">
                <div className="text-[9.5px] text-slate-500 font-bold">
                  إنجاز المهام التربوية
                </div>
                <div className="text-sm font-black font-mono tabular-nums text-emerald-700">
                  {metrics.completedTasks} / {metrics.totalTasks} ({metrics.taskCompletionPct}%)
                </div>
              </div>
            </div>

            {/* SECTION 1: Teacher Quotas */}
            {includeQuotas && (
              <div className="mb-4">
                <div className="bg-slate-900 text-white px-3 py-1.5 rounded text-[11px] font-bold flex items-center justify-between mb-1.5">
                  <span>أولاً: كشف أنصبة المعلمين والأعباء التدريسية الأسبوعية</span>
                  <span className="font-mono tabular-nums text-[10px]">
                    العدد: {metrics.totalTeachers}
                  </span>
                </div>

                {displayedTeachers.length === 0 ? (
                  <div className="p-4 rounded border border-slate-300 bg-slate-50 text-center space-y-2">
                    <p className="text-xs font-bold text-slate-700">
                      لا توجد سجلات معلمين مطابقة لنطاق التصفية الحالي.
                    </p>
                    {scopeMode === 'filtered' && allTeachers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setScopeMode('all')}
                        className="px-3 py-1 rounded bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        تبديل إلى عرض جميع المعلمين ({allTeachers.length})
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse text-[10px] border border-slate-400">
                      <thead>
                        <tr className="bg-slate-800 text-white font-bold text-center">
                          <th className="py-1.5 px-1.5 border border-slate-500 w-7">م</th>
                          <th className="py-1.5 px-2 border border-slate-500 text-right">
                            اسم المعلم / المدني
                          </th>
                          <th className="py-1.5 px-2 border border-slate-500 text-right">
                            المادة والقسم
                          </th>
                          <th className="py-1.5 px-2 border border-slate-500 text-right">
                            المرحلة والمدرسة
                          </th>
                          <th className="py-1.5 px-1.5 border border-slate-500 w-11">النصاب</th>
                          <th className="py-1.5 px-1.5 border border-slate-500 w-11">الفعلي</th>
                          <th className="py-1.5 px-1.5 border border-slate-500 w-12">الاحتياط</th>
                          <th className="py-1.5 px-1.5 border border-slate-500 bg-emerald-900 w-12">
                            الإجمالي
                          </th>
                          <th className="py-1.5 px-1.5 border border-slate-500 w-18">
                            التغطية / الحضور
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayedTeachers.map((t, idx) => {
                          const pct =
                            t.weeklyQuota > 0
                              ? Math.round((t.actualClassesAssigned / t.weeklyQuota) * 100)
                              : 0;
                          const totalLoad = t.actualClassesAssigned + t.reserveClassesCount;
                          return (
                            <tr key={t.id} className="border-b border-slate-300 even:bg-slate-50">
                              <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono font-bold">
                                {idx + 1}
                              </td>
                              <td className="py-1.5 px-2 border border-slate-300">
                                <div className="font-bold text-slate-900">{t.name}</div>
                                <div className="text-[9px] font-mono tabular-nums text-slate-500">
                                  {t.civilId}
                                </div>
                              </td>
                              <td className="py-1.5 px-2 border border-slate-300">
                                <div className="font-bold">{t.subject}</div>
                                <div className="text-[9px] text-slate-500">{t.department}</div>
                              </td>
                              <td className="py-1.5 px-2 border border-slate-300">
                                <div className="font-bold">
                                  {t.stage === 'رياض أطفال' ? 'رياض الأطفال' : t.stage}
                                </div>
                                <div className="text-[9px] text-slate-500">{t.schoolName}</div>
                              </td>
                              <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums font-bold">
                                {t.weeklyQuota}
                              </td>
                              <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums font-bold text-emerald-700">
                                {t.actualClassesAssigned}
                              </td>
                              <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums font-bold text-amber-700">
                                {t.reserveClassesCount}
                              </td>
                              <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums font-black bg-emerald-50 text-emerald-800">
                                {totalLoad}
                              </td>
                              <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums font-bold">
                                {pct}% · {t.attendanceRate ?? 100}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-200 font-black">
                          <td colSpan={4} className="py-1.5 px-2 border border-slate-400 text-right">
                            المجموع الكلي للأنصبة والأعباء التدريسية:
                          </td>
                          <td className="py-1.5 px-1.5 border border-slate-400 text-center font-mono tabular-nums">
                            {metrics.totalQuota}
                          </td>
                          <td className="py-1.5 px-1.5 border border-slate-400 text-center font-mono tabular-nums text-emerald-800">
                            {metrics.totalAssigned}
                          </td>
                          <td className="py-1.5 px-1.5 border border-slate-400 text-center font-mono tabular-nums text-amber-800">
                            {metrics.totalReserve}
                          </td>
                          <td className="py-1.5 px-1.5 border border-slate-400 text-center font-mono tabular-nums bg-emerald-100 text-emerald-900">
                            {metrics.totalAssigned + metrics.totalReserve}
                          </td>
                          <td className="py-1.5 px-1.5 border border-slate-400 text-center font-mono tabular-nums">
                            {metrics.quotaCoveragePct}% · {metrics.avgAttendanceRate}%
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* SECTION 2: 4-Stage Timetables & Detailed Schedule */}
            {includeTimetables && (
              <div className="mb-4 space-y-2.5">
                <div className="bg-slate-900 text-white px-3 py-1.5 rounded text-[11px] font-bold flex items-center justify-between">
                  <span>ثانياً: تواقيت الدوام المدرسي والدوام المرن للمراحل الأربع</span>
                  <span className="text-[10px]">{stageMeta.shortTitle}</span>
                </div>

                <div className="text-[10px] font-extrabold text-emerald-900">
                  1. مقارنة الدوام الرسمي وسماح الدوام المرن للمراحل الأربع
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-[10px] border border-slate-400">
                    <thead>
                      <tr className="bg-slate-800 text-white font-bold text-center">
                        <th className="py-1.5 px-2 border border-slate-500 text-right">
                          المرحلة التعليمية
                        </th>
                        <th className="py-1.5 px-2 border border-slate-500">الدوام الرسمي</th>
                        <th className="py-1.5 px-2 border border-slate-500">سماح البداية المرن</th>
                        <th className="py-1.5 px-2 border border-slate-500">سماح النهاية المرن</th>
                        <th className="py-1.5 px-2 border border-slate-500">مدة الدوام</th>
                      </tr>
                    </thead>
                    <tbody>
                      {STAGE_ORDER.map((stg) => {
                        const meta = ALL_STAGES_TIMETABLES[stg];
                        const grace = STAGE_FLEXIBLE_GRACE_CONFIGS[stg];
                        const pCfg = STAGE_PRESENCE_CONFIGS[stg];
                        const isSelected = stg === selectedStage;
                        return (
                          <tr
                            key={stg}
                            className={`border-b border-slate-300 ${
                              isSelected ? 'bg-emerald-50/90' : 'even:bg-slate-50'
                            }`}
                          >
                            <td className="py-1.5 px-2 border border-slate-300 font-bold">
                              {meta.shortTitle}
                              {isSelected ? ' (المختارة)' : ''}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 text-center font-mono tabular-nums font-bold">
                              {pCfg.officialStart12Ar} – {pCfg.officialEnd12Ar}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 text-center font-mono tabular-nums font-bold">
                              {grace.graceStartBandAr}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 text-center font-mono tabular-nums font-bold">
                              {grace.graceEndBandAr}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 text-center font-bold">
                              {grace.workDurationLabelAr}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="text-[10px] font-extrabold text-emerald-900 pt-1">
                  2. جدول الحصص والفرص التفصيلي — {stageMeta.title} ({stageMeta.periodsCountLabel})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-[10px] border border-slate-400">
                    <thead>
                      <tr className="bg-slate-800 text-white font-bold text-center">
                        <th className="py-1.5 px-1.5 border border-slate-500 w-7">م</th>
                        <th className="py-1.5 px-2 border border-slate-500 text-right w-1/4">
                          الحصة / الفترة
                        </th>
                        <th className="py-1.5 px-2 border border-slate-500 w-16">من</th>
                        <th className="py-1.5 px-2 border border-slate-500 w-16">إلى</th>
                        <th className="py-1.5 px-1.5 border border-slate-500 w-12">المدة</th>
                        <th className="py-1.5 px-2 border border-slate-500 text-right">
                          الوصف والتنظيم الزمني
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {stageMeta.schedule.map((period, idx) => {
                        const isBreak = period.type === 'break' || period.type === 'prayer';
                        return (
                          <tr
                            key={period.id}
                            className={`border-b border-slate-300 ${
                              isBreak ? 'bg-amber-50/80' : 'even:bg-slate-50'
                            }`}
                          >
                            <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums font-bold">
                              {idx + 1}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 font-bold text-slate-900">
                              {period.periodName}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 text-center font-mono tabular-nums font-bold">
                              {period.startTime}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 text-center font-mono tabular-nums font-bold">
                              {period.endTime}
                            </td>
                            <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums font-bold">
                              {period.durationMinutes} د
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 text-slate-700">
                              <strong className="text-emerald-800">
                                {getPeriodTypeLabelAr(period.type)}:{' '}
                              </strong>
                              {period.description}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* SECTION 3: Teacher Tasks */}
            {includeTasks && (
              <div className="mb-4">
                <div className="bg-slate-900 text-white px-3 py-1.5 rounded text-[11px] font-bold flex items-center justify-between mb-1.5">
                  <span>ثالثاً: كشف مهام المعلم والأنشطة والخطط التربوية</span>
                  <span className="font-mono tabular-nums text-[10px]">
                    المكتمل: {metrics.completedTasks} من {metrics.totalTasks}
                  </span>
                </div>

                {displayedTasks.length === 0 ? (
                  <div className="p-4 rounded border border-slate-300 bg-slate-50 text-center space-y-2">
                    <p className="text-xs font-bold text-slate-700">
                      لا توجد مهام تدريسية مطابقة لنطاق التصفية الحالي.
                    </p>
                    {scopeMode === 'filtered' && allTasks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setScopeMode('all')}
                        className="px-3 py-1 rounded bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        تبديل إلى عرض جميع المهام ({allTasks.length})
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse text-[10px] border border-slate-400">
                      <thead>
                        <tr className="bg-slate-800 text-white font-bold text-center">
                          <th className="py-1.5 px-1.5 border border-slate-500 w-7">م</th>
                          <th className="py-1.5 px-2 border border-slate-500 text-right">
                            عنوان المهمة والوصف
                          </th>
                          <th className="py-1.5 px-2 border border-slate-500 text-right w-28">
                            التصنيف
                          </th>
                          <th className="py-1.5 px-2 border border-slate-500 text-right w-32">
                            المادة / الصف / الموقع
                          </th>
                          <th className="py-1.5 px-1.5 border border-slate-500 w-14">الأولوية</th>
                          <th className="py-1.5 px-1.5 border border-slate-500 w-20">الاستحقاق</th>
                          <th className="py-1.5 px-1.5 border border-slate-500 w-20">الحالة</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayedTasks.map((task, idx) => {
                          const isCompleted = task.status === 'completed';
                          const subDone = task.subtasks.filter((s) => s.completed).length;
                          const subTotal = task.subtasks.length;
                          const metaLine = [
                            task.subject,
                            task.gradeLevel,
                            task.period,
                            task.dutyLocation,
                          ]
                            .filter(Boolean)
                            .join(' · ');

                          return (
                            <tr
                              key={task.id}
                              className="border-b border-slate-300 even:bg-slate-50"
                            >
                              <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums font-bold">
                                {idx + 1}
                              </td>
                              <td className="py-1.5 px-2 border border-slate-300">
                                <div className="font-bold text-slate-900">{task.title}</div>
                                {task.description && (
                                  <div className="text-[9px] text-slate-500 mt-0.5">
                                    {task.description}
                                  </div>
                                )}
                              </td>
                              <td className="py-1.5 px-2 border border-slate-300 font-bold">
                                {task.category}
                              </td>
                              <td className="py-1.5 px-2 border border-slate-300 text-slate-700">
                                {metaLine || 'عام — المدرسة'}
                              </td>
                              <td
                                className={`py-1.5 px-1.5 border border-slate-300 text-center font-bold ${
                                  task.priority === 'high'
                                    ? 'text-rose-700'
                                    : task.priority === 'medium'
                                    ? 'text-amber-700'
                                    : 'text-slate-700'
                                }`}
                              >
                                {task.priority === 'high'
                                  ? 'عاجلة'
                                  : task.priority === 'medium'
                                  ? 'متوسطة'
                                  : 'عادية'}
                              </td>
                              <td className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums font-bold">
                                {task.dueDate}
                              </td>
                              <td
                                className={`py-1.5 px-1.5 border border-slate-300 text-center font-bold ${
                                  isCompleted
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                <div>{isCompleted ? 'مكتملة ✓' : 'قيد التنفيذ'}</div>
                                {subTotal > 0 && (
                                  <div className="text-[8.5px] font-mono tabular-nums text-slate-600">
                                    ({subDone}/{subTotal})
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Official Signatures & Stamp */}
            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-dashed border-slate-400 mt-3">
              <div className="text-center">
                <div className="font-bold text-xs text-slate-900">المعلم / المعدّ</div>
                <div className="text-[9.5px] text-slate-500">المقر بصحة البيانات والأنصبة</div>
                <div className="font-extrabold text-xs text-slate-900 mt-4">{userName}</div>
                <div className="text-[8.5px] text-emerald-700 mt-1 font-bold">
                  ✓ موقع إلكترونياً
                </div>
              </div>

              <div className="flex flex-col items-center justify-center">
                <div className="w-18 h-18 rounded-full border-2 border-dashed border-emerald-600 flex flex-col items-center justify-center text-emerald-700 -rotate-6">
                  <span className="text-[8px] font-black">العاصمة</span>
                  <span className="text-[9px] font-bold">منظومة إنجاز</span>
                  <span className="text-[7.5px]">الختم المعتمد</span>
                  <span className="text-[6.5px] font-mono">VERIFIED</span>
                </div>
              </div>

              <div className="text-center">
                <div className="font-bold text-xs text-slate-900">
                  رئيس القسم / مدير المدرسة
                </div>
                <div className="text-[9.5px] text-slate-500">يعتمد بعد التدقيق والمطابقة</div>
                <div className="font-extrabold text-xs text-slate-900 mt-4">
                  مدير المدرسة / الموجه الفني
                </div>
                <div className="text-[8.5px] text-emerald-700 mt-1 font-bold">
                  ✓ جاهز للاعتماد الإداري
                </div>
              </div>
            </div>

            {/* Digital Verification Footer */}
            <div className="flex items-center justify-between text-[8.5px] text-slate-500 pt-2 border-t border-slate-200 mt-3">
              <span>منظومة إنجاز الرسمية — العاصمة</span>
              <span className="font-mono tabular-nums">KW-INJAZ-TCH-{userCivilId}</span>
              <span>مستند رسمي بمقاس A4</span>
            </div>
          </div>
        </div>

        {/* Bottom Action Strip */}
        <div className="px-4 sm:px-5 py-2.5 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 shrink-0">
          <span>
            متوافق مع طباعة A4 و AirPrint و iOS و Android وتصدير PDF متعدد الصفحات.
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleAirPrint}
              className="text-emerald-400 hover:text-emerald-300 font-bold underline cursor-pointer whitespace-nowrap"
            >
              طباعة فورية A4
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="text-emerald-400 hover:text-emerald-300 font-bold underline cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              حفظ كملف PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
