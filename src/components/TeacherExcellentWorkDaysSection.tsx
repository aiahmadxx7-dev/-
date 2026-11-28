/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Image as ImageIcon,
  RotateCcw,
  Copy,
  Check,
  Printer,
  Share2,
  Minus,
  Plus,
  Link2,
} from 'lucide-react';
import type {
  ExcellentWorkCalculatorState,
  ExcellentWorkCategoryId,
  SchoolStageType,
  UserProfile,
} from '../types.ts';
import {
  EXCELLENT_WORK_CATEGORIES,
  EXCELLENT_WORK_REFERENCE_IMAGE_URL,
  WORK_DAYS_PRESETS,
  buildExcellentWorkWhatsAppSummary,
  calculateExcellentWorkEligibility,
  mapSchoolStageToExcellentCategory,
} from '../utils/excellentWorkDays.ts';
import {
  getExcellentWorkCalculatorState,
  getTotalPartialAbsenceSummary,
  saveExcellentWorkCalculatorState,
} from '../utils/storage.ts';
import { buildWhatsAppShareHref } from '../utils/appLinks.ts';
import { ProfessionalImageViewer } from './ProfessionalImageViewer.tsx';
import {
  AttendanceSheetActualDaysReader,
  AppliedSheetToCalculatorPayload,
} from './AttendanceSheetActualDaysReader.tsx';
import { FileSearch } from 'lucide-react';

interface TeacherExcellentWorkDaysSectionProps {
  activeUser?: UserProfile | null;
  selectedStage?: SchoolStageType;
}

const ACCENT_STYLES: Record<
  'emerald' | 'blue' | 'amber' | 'violet',
  {
    activeBorder: string;
    activeBg: string;
    numberBox: string;
    subtleText: string;
  }
> = {
  emerald: {
    activeBorder: 'border-emerald-600 dark:border-emerald-500',
    activeBg: 'bg-emerald-50/70 dark:bg-emerald-950/30',
    numberBox: 'bg-emerald-600 text-white',
    subtleText: 'text-emerald-700 dark:text-emerald-400',
  },
  blue: {
    activeBorder: 'border-blue-600 dark:border-blue-500',
    activeBg: 'bg-blue-50/70 dark:bg-blue-950/30',
    numberBox: 'bg-blue-600 text-white',
    subtleText: 'text-blue-700 dark:text-blue-400',
  },
  amber: {
    activeBorder: 'border-amber-600 dark:border-amber-500',
    activeBg: 'bg-amber-50/70 dark:bg-amber-950/30',
    numberBox: 'bg-amber-600 text-white',
    subtleText: 'text-amber-700 dark:text-amber-400',
  },
  violet: {
    activeBorder: 'border-violet-600 dark:border-violet-500',
    activeBg: 'bg-violet-50/70 dark:bg-violet-950/30',
    numberBox: 'bg-violet-600 text-white',
    subtleText: 'text-violet-700 dark:text-violet-400',
  },
};

export const TeacherExcellentWorkDaysSection: React.FC<
  TeacherExcellentWorkDaysSectionProps
> = ({ activeUser, selectedStage }) => {
  const [calcState, setCalcState] = useState<ExcellentWorkCalculatorState>(() =>
    getExcellentWorkCalculatorState()
  );
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [activeToolTab, setActiveToolTab] = useState<'sheet_reader' | 'manual_calc'>('sheet_reader');
  const [appliedSheetBanner, setAppliedSheetBanner] = useState<string | null>(null);

  // Sync stage shortcut cleanly only when an explicit stage is picked by parent filter
  useEffect(() => {
    if (!selectedStage) return;
    const mapped = mapSchoolStageToExcellentCategory(selectedStage);
    setCalcState((prev) => {
      if (prev.categoryId === mapped) return prev;
      return { ...prev, categoryId: mapped };
    });
  }, [selectedStage]);

  // Persist user changes to localStorage immediately
  useEffect(() => {
    saveExcellentWorkCalculatorState(calcState);
  }, [calcState]);

  const partialAbsenceSummary = useMemo(
    () => getTotalPartialAbsenceSummary(activeUser?.id),
    [activeUser?.id]
  );

  const result = useMemo(
    () =>
      calculateExcellentWorkEligibility({
        ...calcState,
        partialAbsenceEquivalentDays: partialAbsenceSummary.equivalentDays,
      }),
    [calcState, partialAbsenceSummary.equivalentDays]
  );

  const whatsappHref = useMemo(() => {
    const summary = buildExcellentWorkWhatsAppSummary(result, activeUser?.name);
    return buildWhatsAppShareHref(summary);
  }, [result, activeUser?.name]);

  const handleSelectCategory = (categoryId: ExcellentWorkCategoryId) => {
    setCalcState((prev) => ({
      ...prev,
      categoryId,
    }));
  };

  const updateNumericField = (
    field: 'totalWorkDays' | 'sickLeaveDays' | 'unexcusedAbsenceDays' | 'specialLeaveDays',
    value: number,
    min = 0,
    max = 260
  ) => {
    const safeVal = Number.isFinite(value)
      ? Math.max(min, Math.min(max, Math.round(value)))
      : min;
    setCalcState((prev) => ({
      ...prev,
      [field]: safeVal,
    }));
  };

  const handleReset = () => {
    setCalcState((prev) => ({
      categoryId: prev.categoryId,
      totalWorkDays: 175,
      sickLeaveDays: 0,
      unexcusedAbsenceDays: 0,
      specialLeaveDays: 0,
      includePartialAbsenceDays: false,
    }));
  };

  const handleCopySummary = async () => {
    const text = buildExcellentWorkWhatsAppSummary(result, activeUser?.name);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      // Fallback ignored safely
    }
  };

  const handleApplySheetResults = (payload: AppliedSheetToCalculatorPayload) => {
    setCalcState((prev) => ({
      ...prev,
      categoryId: payload.categoryId || prev.categoryId,
      totalWorkDays: payload.totalWorkDays,
      sickLeaveDays: payload.sickLeaveDays,
      unexcusedAbsenceDays: payload.unexcusedAbsenceDays,
      specialLeaveDays: payload.specialLeaveDays,
    }));
    setAppliedSheetBanner(
      `تم اعتماد نتائج كشف الحضور والانصراف (${payload.netActualDays} يوماً فعلياً · مرضية: ${payload.sickLeaveDays} · غياب: ${payload.unexcusedAbsenceDays}) داخل الحاسبة.`
    );
    setActiveToolTab('manual_calc');
  };

  const statusTone =
    result.status === 'eligible'
      ? {
          container:
            'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/30',
          heading: 'text-emerald-800 dark:text-emerald-300',
          bar: 'bg-emerald-600 dark:bg-emerald-500',
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />,
        }
      : result.status === 'borderline'
      ? {
          container:
            'border-amber-200 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/30',
          heading: 'text-amber-800 dark:text-amber-300',
          bar: 'bg-amber-500',
          icon: <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />,
        }
      : {
          container:
            'border-rose-200 dark:border-rose-800/80 bg-rose-50/70 dark:bg-rose-950/30',
          heading: 'text-rose-800 dark:text-rose-300',
          bar: 'bg-rose-600 dark:bg-rose-500',
          icon: <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />,
        };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header & Primary Action Toolbar */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium flex-wrap">
                <span>العاصمة</span>
                <span aria-hidden="true">·</span>
                <span>ضوابط مكافأة الأعمال الممتازة</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                عدد الأيام الفعلية للأعمال الممتازة للمعلمين والموجهين
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                الجدول الرسمي لعدد الأيام الفعلية المطلوبة في كل مرحلة تعليمية مع حاسبة فورية لخصم الغياب والإجازات والتحقق من الاستحقاق.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => setIsReferenceOpen(true)}
              className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>معاينة النشرة المرجعية</span>
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>مشاركة واتساب</span>
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>طباعة</span>
            </button>
          </div>
        </div>
      </section>

      {/* Segmented Switcher: Attendance Sheet Reader vs Manual Excellent Work Days Calculator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setActiveToolTab('sheet_reader')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeToolTab === 'sheet_reader'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileSearch className="w-4 h-4 shrink-0" />
            <span>قراءة كشف الحضور والانصراف</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveToolTab('manual_calc')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeToolTab === 'manual_calc'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Award className="w-4 h-4 shrink-0" />
            <span>الحاسبة اليدوية والجدول المعتمد</span>
          </button>
        </div>

        {appliedSheetBanner && activeToolTab === 'manual_calc' && (
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{appliedSheetBanner}</span>
          </div>
        )}
      </div>

      {activeToolTab === 'sheet_reader' && (
        <AttendanceSheetActualDaysReader
          activeUser={activeUser}
          selectedStage={selectedStage}
          onApplyToCalculator={handleApplySheetResults}
        />
      )}

      {activeToolTab === 'manual_calc' && (
        <>
          {/* Official Approved Days Strip (4 Clickable Category Cards) */}
          <section aria-label="الجدول المعتمد للأيام الفعلية">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {EXCELLENT_WORK_CATEGORIES.map((cat) => {
            const isSelected = calcState.categoryId === cat.id;
            const theme = ACCENT_STYLES[cat.accentKey];
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat.id)}
                className={`text-right rounded-2xl border p-4 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                  isSelected
                    ? `${theme.activeBorder} ${theme.activeBg}`
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span>{cat.shortTitle}</span>
                    {isSelected && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className={theme.subtleText}>محدد بالحاسبة</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {cat.officialLabel}
                  </p>
                </div>

                <div
                  className={`w-16 h-16 rounded-xl flex flex-col items-center justify-center shrink-0 ${theme.numberBox}`}
                >
                  <span className="text-xl font-black font-mono tabular-nums leading-none">
                    {cat.requiredDays}
                  </span>
                  <span className="text-[10px] font-semibold opacity-90 mt-1">يوماً</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main 2-Column Split: Calculator Inputs + Live Eligibility Result */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Right Column: Interactive Calculator Inputs */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  حاسبة الأيام الفعلية وخصم الغياب
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  اختر فئتك وأدخل إجمالي أيام الدوام والإجازات المؤثرة لاحتساب صافي الاستحقاق فوراً.
                </p>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط</span>
              </button>
            </div>

            {/* Category Selector Segmented Bar */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                1. الفئة الوظيفية أو المرحلة التعليمية
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {EXCELLENT_WORK_CATEGORIES.map((cat) => {
                  const active = calcState.categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectCategory(cat.id)}
                      className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span className="truncate">{cat.shortTitle}</span>
                      <span className="font-mono tabular-nums text-[11px] opacity-75">
                        ({cat.requiredDays})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Total Academic Work Days + Quick Presets */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <label
                    htmlFor="excellent-total-workdays"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    2. إجمالي أيام الدوام الرسمية في العام الدراسي
                  </label>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    متوسط أيام الدوام السنوية قبل خصم الغياب والإجازات
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateNumericField('totalWorkDays', calcState.totalWorkDays - 1, 100, 260)
                    }
                    className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                    aria-label="إنقاص إجمالي أيام الدوام"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    id="excellent-total-workdays"
                    type="number"
                    min={100}
                    max={260}
                    value={calcState.totalWorkDays}
                    onChange={(e) =>
                      updateNumericField('totalWorkDays', Number(e.target.value), 100, 260)
                    }
                    className="w-20 h-10 text-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateNumericField('totalWorkDays', calcState.totalWorkDays + 1, 100, 260)
                    }
                    className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                    aria-label="زيادة إجمالي أيام الدوام"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  قيم سريعة:
                </span>
                {WORK_DAYS_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updateNumericField('totalWorkDays', preset, 100, 260)}
                    className={`h-8 px-3 rounded-lg text-xs font-mono tabular-nums font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      calcState.totalWorkDays === preset
                        ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {preset} يوماً
                  </button>
                ))}
              </div>
            </div>

            {/* Deductions Grid */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                3. الأيام المخصومة (المرضية، الغياب، والإجازات المؤثرة)
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Sick Leave */}
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
                  <label
                    htmlFor="excellent-sick-days"
                    className="block text-xs font-bold text-slate-800 dark:text-slate-200"
                  >
                    الإجازات المرضية
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateNumericField('sickLeaveDays', calcState.sickLeaveDays - 1)
                      }
                      className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="إنقاص الإجازات المرضية"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      id="excellent-sick-days"
                      type="number"
                      min={0}
                      max={260}
                      value={calcState.sickLeaveDays}
                      onChange={(e) =>
                        updateNumericField('sickLeaveDays', Number(e.target.value))
                      }
                      className="w-full h-9 text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateNumericField('sickLeaveDays', calcState.sickLeaveDays + 1)
                      }
                      className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="زيادة الإجازات المرضية"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Unexcused / General Absence */}
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
                  <label
                    htmlFor="excellent-absence-days"
                    className="block text-xs font-bold text-slate-800 dark:text-slate-200"
                  >
                    الغياب / الانقطاع
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateNumericField(
                          'unexcusedAbsenceDays',
                          calcState.unexcusedAbsenceDays - 1
                        )
                      }
                      className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="إنقاص أيام الغياب"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      id="excellent-absence-days"
                      type="number"
                      min={0}
                      max={260}
                      value={calcState.unexcusedAbsenceDays}
                      onChange={(e) =>
                        updateNumericField('unexcusedAbsenceDays', Number(e.target.value))
                      }
                      className="w-full h-9 text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateNumericField(
                          'unexcusedAbsenceDays',
                          calcState.unexcusedAbsenceDays + 1
                        )
                      }
                      className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="زيادة أيام الغياب"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Special / Companion / Maternity Leave */}
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
                  <label
                    htmlFor="excellent-special-days"
                    className="block text-xs font-bold text-slate-800 dark:text-slate-200"
                  >
                    إجازات خاصة / مرافقة
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateNumericField('specialLeaveDays', calcState.specialLeaveDays - 1)
                      }
                      className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="إنقاص الإجازات الخاصة"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      id="excellent-special-days"
                      type="number"
                      min={0}
                      max={260}
                      value={calcState.specialLeaveDays}
                      onChange={(e) =>
                        updateNumericField('specialLeaveDays', Number(e.target.value))
                      }
                      className="w-full h-9 text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateNumericField('specialLeaveDays', calcState.specialLeaveDays + 1)
                      }
                      className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="زيادة الإجازات الخاصة"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Optional Partial Absence Auto-Sync Row */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Link2 className="w-4 h-4 text-sky-600 dark:text-sky-400 mt-0.5 shrink-0" />
              <div className="text-xs">
                <p className="font-bold text-slate-800 dark:text-slate-200">
                  ربط سجل التغيب الجزئي التراكمي المسجل بالتطبيق
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                  {partialAbsenceSummary.recordCount > 0
                    ? `السجلات المحفوظة: ${partialAbsenceSummary.recordCount} · المكافئ: ${partialAbsenceSummary.equivalentDays} يوماً (${partialAbsenceSummary.totalMinutes} د)`
                    : 'لا توجد سجلات تغيب جزئي مضافة حالياً (0 يوم)'}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={partialAbsenceSummary.equivalentDays <= 0}
              onClick={() =>
                setCalcState((prev) => ({
                  ...prev,
                  includePartialAbsenceDays: !prev.includePartialAbsenceDays,
                }))
              }
              className={`h-9 px-3.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${
                calcState.includePartialAbsenceDays
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {calcState.includePartialAbsenceDays
                ? 'تم احتساب التغيب الجزئي'
                : 'إدراج التغيب الجزئي'}
            </button>
          </div>
        </div>

        {/* Left Column: Live Eligibility Result Panel */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            {/* Explicit Semantic Status Summary */}
            <div className={`p-4 rounded-xl border ${statusTone.container} space-y-2`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {statusTone.icon}
                  <span className={`text-sm font-black ${statusTone.heading}`}>
                    {result.statusLabel}
                  </span>
                </div>
                <span className="text-xs font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200">
                  {result.coveragePercent}%
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {result.statusDescription}
              </p>
            </div>

            {/* Primary Net Days Metric */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 block">
                    صافي الأيام الفعلية المحققة
                  </span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl sm:text-4xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
                      {result.netActualDays}
                    </span>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      / {result.requiredDays} يوماً مطلوباً
                    </span>
                  </div>
                </div>

                <div className="text-left">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    الفارق عن الحد
                  </span>
                  <span
                    className={`text-lg font-black font-mono tabular-nums ${
                      result.differenceFromRequired >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {result.differenceFromRequired >= 0
                      ? `+${result.differenceFromRequired}`
                      : result.differenceFromRequired}
                  </span>
                </div>
              </div>

              {/* Linear Progress Indicator */}
              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${statusTone.bar}`}
                  style={{ width: `${result.coveragePercent}%` }}
                />
              </div>
            </div>

            {/* Clean Breakdown Ledger Table */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  <tr>
                    <td className="py-2 text-slate-500 dark:text-slate-400">
                      الفئة المختارة
                    </td>
                    <td className="py-2 text-left font-bold text-slate-900 dark:text-white">
                      {result.category.shortTitle}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 text-slate-500 dark:text-slate-400">
                      إجمالي أيام الدوام السنوية
                    </td>
                    <td className="py-2 text-left font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {result.totalWorkDays} يوماً
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 text-slate-500 dark:text-slate-400">
                      إجمالي الخصومات (مرضية + غياب + إجازات)
                    </td>
                    <td className="py-2 text-left font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                      -{result.totalDeductedDays} يوماً
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 font-bold text-slate-800 dark:text-slate-200">
                      الحد الأدنى للأعمال الممتازة
                    </td>
                    <td className="py-2 text-left font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {result.requiredDays} يوماً
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Bottom Copy & Share Strip */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySummary}
              className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedSummary ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>تم نسخ النتيجة</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>نسخ ملخص الحسبة</span>
                </>
              )}
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 h-10 px-3 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Share2 className="w-4 h-4" />
              <span>إرسال النتيجة واتساب</span>
            </a>
          </div>
        </div>
      </section>

      {/* Cross-Stage Official Comparison Table */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 sm:px-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              جدول مقارنة الأيام الفعلية المعتمدة لجميع الفئات
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              مقارنة فورية لصافي أيامك الحالية ({result.netActualDays} يوماً) أمام ضوابط كل مرحلة.
            </p>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            انقر على أي صف لاعتماد فئته بالحاسبة
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-bold">الفئة / المرحلة</th>
                <th className="py-3 px-4 font-bold">النصاب الفعلي المطلوب</th>
                <th className="py-3 px-4 font-bold">أيامك المحسوبة</th>
                <th className="py-3 px-4 font-bold">الفارق</th>
                <th className="py-3 px-4 font-bold">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {result.comparisonRows.map(({ category: cat, difference, isEligible }) => {
                const isSelected = calcState.categoryId === cat.id;
                return (
                  <tr
                    key={cat.id}
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {cat.officialLabel}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {cat.scopeDescription}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums font-black text-slate-900 dark:text-white whitespace-nowrap">
                      {cat.requiredDays} يوماً
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {result.netActualDays} يوماً
                    </td>
                    <td
                      className={`py-3 px-4 font-mono tabular-nums font-bold whitespace-nowrap ${
                        difference >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {difference >= 0 ? `+${difference}` : difference} يوماً
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          isEligible
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isEligible ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{isEligible ? 'مستحق' : 'دون المطلوب'}</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
        </>
      )}

      {/* Reference Image Modal */}
      {isReferenceOpen && (
        <ProfessionalImageViewer
          imageUrl={EXCELLENT_WORK_REFERENCE_IMAGE_URL}
          title="عدد الأيام الفعلية للأعمال الممتازة (رياض الأطفال · الابتدائي والمتوسط · الثانوي · الموجهون الفنيون)"
          decreeNumber="معلم نت · العاصمة"
          issuer="ضوابط الأعمال الممتازة - العاصمة"
          issueDate="مرجع رسمي معتمد"
          isStandaloneModal={true}
          onClose={() => setIsReferenceOpen(false)}
        />
      )}
    </div>
  );
};
