/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { CheckCircle2, Clock, Moon } from 'lucide-react';
import {
  KINDERGARTEN_STAGE_WORK_SYSTEMS,
  StageWorkMode,
} from '../utils/flexibleWorkHours.ts';

interface KindergartenStageSystemsComparisonProps {
  activeMode: StageWorkMode;
  onSelectMode: (mode: StageWorkMode) => void;
}

const SYSTEM_ORDER: StageWorkMode[] = ['regular', 'flexible'];

export const KindergartenStageSystemsComparison: React.FC<
  KindergartenStageSystemsComparisonProps
> = ({ activeMode, onSelectMode }) => {
  return (
    <div
      className="px-4 py-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
      aria-label="مقارنة الدوام العادي والدوام المرن لمرحلة رياض الأطفال"
    >
      {/* Quiet Section Heading */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
            أنظمة دوام مرحلة رياض الأطفال المعتمدة (النظم المتكاملة)
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            مقارنة مباشرة بين الدوام العادي (3094) والدوام المرن (3454) · انقر على أي بطاقة لتطبيق نظامها على الحاسبة
          </p>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
          النشط الآن: نظام {KINDERGARTEN_STAGE_WORK_SYSTEMS[activeMode].systemCode} (
          {KINDERGARTEN_STAGE_WORK_SYSTEMS[activeMode].shortLabelAr})
        </span>
      </div>

      {/* Side-by-Side 2-Column Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
        {SYSTEM_ORDER.map((mode) => {
          const sys = KINDERGARTEN_STAGE_WORK_SYSTEMS[mode];
          const isActive = activeMode === mode;

          return (
            <button
              key={mode}
              type="button"
              onClick={() => onSelectMode(mode)}
              aria-pressed={isActive}
              className={`text-right w-full rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 ${
                isActive
                  ? 'border-emerald-500 dark:border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="space-y-3 w-full">
                {/* Card Header */}
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-800">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {sys.shortLabelAr}
                      </span>
                      <span className="text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                        نظام {sys.systemCode}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                      {sys.statusAr} · من تاريخ {sys.effectiveFromAr}
                    </p>
                  </div>

                  <span
                    className={`text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isActive && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                    <span>{isActive ? 'المطبّق حالياً' : 'تطبيق النظام'}</span>
                  </span>
                </div>

                {/* Kindergarten Schedule Metrics Grid */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      وقت الحضور (الأساسي)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white text-sm">
                      {sys.start12Ar}
                    </span>
                    <span className="block text-[10.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {mode === 'regular'
                        ? `حد السماح: ${sys.arrivalGraceLimit12Ar}`
                        : `نطاق مرن: ${sys.start12Ar} – ${sys.flexibleStartMax12Ar}`}
                    </span>
                  </div>

                  <div>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      وقت الانصراف (الأساسي)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 text-sm">
                      {sys.end12Ar}
                    </span>
                    <span className="block text-[10.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {mode === 'regular'
                        ? `ثابت · ${sys.durationLabelAr}`
                        : `حتى ${sys.flexibleEndMax12Ar} · ${sys.durationLabelAr}`}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      سماحية الحضور
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                      ذكور {sys.arrivalGraceMaleMinutes}.0 د · إناث {sys.arrivalGraceFemaleMinutes}.0 د
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      سماحية الانصراف
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                      ذكور {sys.departureGraceMaleMinutes}.0 د · إناث {sys.departureGraceFemaleMinutes}.0 د
                    </span>
                  </div>
                </div>
              </div>

              {/* Footer Rule Line */}
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                <span className="leading-snug">{sys.summaryRuleAr}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface KindergartenStageRamadanReferenceTableProps {
  compact?: boolean;
}

/**
 * Textual & tabular Ramadan reference table for Kindergarten Stage systems (3094 & 3454)
 * Rendered strictly below schedule/reference tables without embedded images.
 */
export const KindergartenStageRamadanReferenceTable: React.FC<
  KindergartenStageRamadanReferenceTableProps
> = ({ compact = false }) => {
  const regular = KINDERGARTEN_STAGE_WORK_SYSTEMS.regular;
  const flexible = KINDERGARTEN_STAGE_WORK_SYSTEMS.flexible;

  return (
    <div
      className={
        compact
          ? 'mt-4 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900'
          : 'px-4 py-3.5 sm:px-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30'
      }
      aria-label="مرجع دوام رمضان لمرحلة رياض الأطفال"
    >
      <div
        className={
          compact
            ? 'px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2'
            : 'mb-2.5 flex flex-wrap items-center justify-between gap-2'
        }
      >
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
          <Moon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>مرجع دوام رمضان — مرحلة رياض الأطفال (للاطلاع)</span>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          نظاما 3094 و 3454 · العاصمة
        </span>
      </div>

      <div
        className={
          compact
            ? 'overflow-x-auto'
            : 'border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto bg-white dark:bg-slate-900'
        }
      >
        <table className="w-full text-right text-xs border-collapse">
          <thead className="bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-3 font-semibold whitespace-nowrap">نظام الدوام</th>
              <th className="py-2.5 px-3 font-semibold whitespace-nowrap">وقت الحضور</th>
              <th className="py-2.5 px-3 font-semibold whitespace-nowrap">وقت الانصراف</th>
              <th className="py-2.5 px-3 font-semibold whitespace-nowrap">المدة</th>
              <th className="py-2.5 px-3 font-semibold whitespace-nowrap">سماحية الحضور (ذ / أ)</th>
              <th className="py-2.5 px-3 font-semibold whitespace-nowrap">سماحية الانصراف (ذ / أ)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {[regular, flexible].map((sys) => (
              <tr
                key={sys.systemCode}
                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <td className="py-2.5 px-3 whitespace-nowrap">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {sys.shortLabelAr}
                  </span>
                  <span className="mr-1.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    ({sys.systemCode})
                  </span>
                </td>
                <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                  {sys.ramadan.start12Ar}
                </td>
                <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
                  {sys.ramadan.end12Ar}
                </td>
                <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  {sys.ramadan.durationLabelAr}
                </td>
                <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  {sys.ramadan.arrivalGraceMaleMinutes}.0 د / {sys.ramadan.arrivalGraceFemaleMinutes}.0 د
                  {sys.ramadan.arrivalGraceMaleMinutes > 0 && (
                    <span className="mr-1.5 font-sans text-[11px] text-slate-500 dark:text-slate-400">
                      (حتى {sys.ramadan.arrivalGraceLimit12Ar})
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  {sys.ramadan.departureGraceMaleMinutes}.0 د / {sys.ramadan.departureGraceFemaleMinutes}.0 د
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
