/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  AlertTriangle,
  Plus,
  Pencil,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  X,
  Clock,
} from 'lucide-react';
import { WorkPermissionType } from '../types.ts';
import { formatTimeHHMM12Ar } from '../utils/flexibleWorkHours.ts';

export interface MonthlyPermissionRowItem {
  id: string;
  dateFormatted: string;
  type: WorkPermissionType;
  startTime24: string;
  endTime24: string;
  durationHours: number;
  reason?: string;
  isPresenceExempt?: boolean;
  isToday?: boolean;
}

interface MonthlyPermissionsSummaryCardProps {
  monthKey: string;
  usedCount: number;
  remainingCount: number;
  maxCount: number;
  usedHours: number;
  remainingHours: number;
  maxHours: number;
  records: MonthlyPermissionRowItem[];
  subtitle?: string;
  isFormOpen?: boolean;
  onToggleAddPermission: () => void;
  onEditRecord?: (id: string) => void;
  onDeleteRecord: (id: string) => void;
}

type PermissionFilter = 'all' | WorkPermissionType;

function formatArabicMonthLabel(monthKey: string): string {
  const m = (monthKey || '').match(/^(\d{4})-(\d{1,2})$/);
  if (!m) {
    return new Date().toLocaleDateString('ar-KW', { month: 'long', year: 'numeric' });
  }
  const year = parseInt(m[1], 10);
  const monthIdx = parseInt(m[2], 10) - 1;
  const d = new Date(year, monthIdx, 1);
  if (Number.isNaN(d.getTime())) return monthKey;
  return d.toLocaleDateString('ar-KW', { month: 'long', year: 'numeric' });
}

function getPermissionTypeAr(type: WorkPermissionType): string {
  if (type === 'morning') return 'بداية الدوام';
  if (type === 'midday') return 'أثناء الدوام';
  return 'نهاية الدوام';
}

function formatHoursAr(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  if (rounded === 0) return '0 س';
  if (rounded === 1) return 'ساعة واحدة';
  if (rounded === 2) return 'ساعتان';
  if (rounded === 3) return '3 ساعات';
  return `${rounded} س`;
}

function formatTimesCountAr(count: number): string {
  if (count === 0) return '0 مرات';
  if (count === 1) return 'مرة واحدة';
  if (count === 2) return 'مرتان';
  return `${count} مرات`;
}

export const MonthlyPermissionsSummaryCard: React.FC<MonthlyPermissionsSummaryCardProps> = ({
  monthKey,
  usedCount,
  remainingCount,
  maxCount,
  usedHours,
  remainingHours,
  maxHours,
  records,
  subtitle = 'رصيد الاستئذان الشهري المعتمد وفق لوائح الخدمة المدنية',
  isFormOpen = false,
  onToggleAddPermission,
  onEditRecord,
  onDeleteRecord,
}) => {
  const [typeFilter, setTypeFilter] = useState<PermissionFilter>('all');

  const monthLabelAr = useMemo(() => formatArabicMonthLabel(monthKey), [monthKey]);

  const safeMaxCount = Math.max(1, maxCount || 4);
  const safeMaxHours = Math.max(1, maxHours || 12);
  const safeUsedHours = Math.round(usedHours * 100) / 100;
  const safeRemainingHours = Math.max(0, Math.round(remainingHours * 100) / 100);
  const safeRemainingCount = Math.max(0, remainingCount);

  const hoursPercent = useMemo(() => {
    return Math.min(100, Math.max(0, Math.round((safeUsedHours / safeMaxHours) * 100)));
  }, [safeUsedHours, safeMaxHours]);

  const countPercent = useMemo(() => {
    return Math.min(100, Math.max(0, Math.round((usedCount / safeMaxCount) * 100)));
  }, [usedCount, safeMaxCount]);

  const thresholdState = useMemo<'normal' | 'warning' | 'limit'>(() => {
    if (usedCount >= safeMaxCount || safeUsedHours >= safeMaxHours) {
      return 'limit';
    }
    if (usedCount >= safeMaxCount - 1 || safeUsedHours >= safeMaxHours * 0.75) {
      return 'warning';
    }
    return 'normal';
  }, [usedCount, safeMaxCount, safeUsedHours, safeMaxHours]);

  const statusMeta = useMemo(() => {
    if (thresholdState === 'limit') {
      const exceeded = usedCount > safeMaxCount || safeUsedHours > safeMaxHours;
      return {
        label: exceeded ? 'تجاوز السقف الشهري' : 'استُنفد الرصيد الشهري',
        textClass: 'text-rose-700 dark:text-rose-400',
        barClass: 'bg-rose-600 dark:bg-rose-500',
        topStripeClass: 'bg-rose-600 dark:bg-rose-500',
        slotActiveClass:
          'border-rose-300 dark:border-rose-800/80 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300',
        alertMessage: exceeded
          ? `تم تجاوز السقف الشهري المعتمد (${usedCount}/${safeMaxCount} مرات · ${safeUsedHours}/${safeMaxHours} ساعة) — أي استئذان إضافي قد يُحتسب تأخيراً أو انصرافاً جزئياً.`
          : `بلغت الحد الأقصى المسموح به للاستئذان هذا الشهر (${usedCount} من ${safeMaxCount} مرات · ${safeUsedHours} من ${safeMaxHours} ساعة).`,
      };
    }
    if (thresholdState === 'warning') {
      return {
        label: 'قارب الحد الشهري',
        textClass: 'text-amber-700 dark:text-amber-400',
        barClass: 'bg-amber-500 dark:bg-amber-500',
        topStripeClass: 'bg-amber-500 dark:bg-amber-500',
        slotActiveClass:
          'border-amber-300 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300',
        alertMessage: `تنبيه رصيد: المتبقي لك هذا الشهر ${formatTimesCountAr(
          safeRemainingCount
        )} و ${safeRemainingHours} ساعة من أصل ${safeMaxCount} مرات / ${safeMaxHours} ساعة.`,
      };
    }
    return {
      label: 'رصيد متاح',
      textClass: 'text-emerald-700 dark:text-emerald-400',
      barClass: 'bg-emerald-600 dark:bg-emerald-500',
      topStripeClass: 'bg-emerald-600 dark:bg-emerald-500',
      slotActiveClass:
        'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300',
      alertMessage: '',
    };
  }, [
    thresholdState,
    usedCount,
    safeMaxCount,
    safeUsedHours,
    safeMaxHours,
    safeRemainingCount,
    safeRemainingHours,
  ]);

  const breakdownByType = useMemo(() => {
    const counts: Record<WorkPermissionType, number> = {
      morning: 0,
      midday: 0,
      evening: 0,
    };
    for (const r of records) {
      counts[r.type] = (counts[r.type] || 0) + 1;
    }
    return counts;
  }, [records]);

  const filteredRecords = useMemo(() => {
    if (typeFilter === 'all') return records;
    return records.filter((r) => r.type === typeFilter);
  }, [records, typeFilter]);

  // Chronological oldest-first map so slot 01 corresponds to the 1st permission used in the month
  const chronologicalRecords = useMemo(() => [...records].reverse(), [records]);

  const hourTicks = useMemo(() => {
    const step = Math.max(1, Math.round(safeMaxHours / 4));
    return [0, step, step * 2, step * 3, safeMaxHours];
  }, [safeMaxHours]);

  return (
    <section
      aria-label="عدد استئذانات الموظف خلال الشهر"
      className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
    >
      {/* Subtle 3px Architectural Status Top Hairline */}
      <div className={`h-[3px] w-full ${statusMeta.topStripeClass}`} aria-hidden="true" />

      {/* Executive Header Row */}
      <div className="px-4 py-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 mt-0.5">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
                عدد استئذانات الموظف خلال الشهر
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                · {monthLabelAr}
              </span>
              <span className={`text-xs font-bold ${statusMeta.textClass}`}>
                · {statusMeta.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleAddPermission}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            isFormOpen
              ? 'border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700'
              : 'bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white'
          }`}
        >
          {isFormOpen ? (
            <>
              <X className="w-3.5 h-3.5 shrink-0" />
              <span>إغلاق النموذج</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>تسجيل استئذان</span>
            </>
          )}
        </button>
      </div>

      {/* 4-Column Executive KPI Strip (Tabular Numerals · Single-Level Hairline Dividers) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30">
        {/* KPI 1: Used Count */}
        <div className="p-4 sm:px-5 sm:py-4 border-b lg:border-b-0 border-l border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            المرات المستخدمة
          </div>
          <div className="mt-1.5 flex items-baseline gap-1 font-mono tabular-nums">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              {usedCount}
            </span>
            <span className="text-sm font-semibold text-slate-400 dark:text-slate-500">
              / {safeMaxCount}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            نسبة الاستهلاك {countPercent}%
          </div>
        </div>

        {/* KPI 2: Remaining Count */}
        <div className="p-4 sm:px-5 sm:py-4 border-b lg:border-b-0 lg:border-l border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            المرات المتبقية
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span
              className={`text-2xl sm:text-3xl font-bold tracking-tight ${
                safeRemainingCount === 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : safeRemainingCount === 1
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {safeRemainingCount}
            </span>
            <span className="font-sans text-xs font-medium text-slate-500 dark:text-slate-400">
              {safeRemainingCount === 1 ? 'مرة' : 'مرات'}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {safeRemainingCount > 0 ? 'متاحة خلال الشهر الحالي' : 'تم بلوغ الحد الشهري'}
          </div>
        </div>

        {/* KPI 3: Used Hours */}
        <div className="p-4 sm:px-5 sm:py-4 border-l border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            الساعات المستهلكة
          </div>
          <div className="mt-1.5 flex items-baseline gap-1 font-mono tabular-nums">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              {safeUsedHours}
            </span>
            <span className="text-sm font-semibold text-slate-400 dark:text-slate-500">
              / {safeMaxHours}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {hoursPercent}% من الرصيد الشهري
          </div>
        </div>

        {/* KPI 4: Remaining Hours */}
        <div className="p-4 sm:px-5 sm:py-4">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            الساعات المتبقية
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span
              className={`text-2xl sm:text-3xl font-bold tracking-tight ${
                safeRemainingHours === 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : safeRemainingHours <= 3
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {safeRemainingHours}
            </span>
            <span className="font-sans text-xs font-medium text-slate-500 dark:text-slate-400">
              ساعة
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            بحد أقصى 3 ساعات بالمرة
          </div>
        </div>
      </div>

      {/* 2-Column Visual Quota Meters (Numbered Monthly Slots + Precision Hours Scale) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-slate-800">
        {/* Left/Start Meter: 4 Numbered Monthly Permission Slots */}
        <div className="p-4 sm:px-6 sm:py-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              مؤشر مرات الاستئذان الشهري
            </span>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {usedCount} مستخدم · {safeRemainingCount} متاح
            </span>
          </div>

          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${safeMaxCount}, minmax(0, 1fr))` }}
            aria-label={`استهلاك ${usedCount} من ${safeMaxCount} مرات`}
          >
            {Array.from({ length: safeMaxCount }).map((_, idx) => {
              const slotRecord = chronologicalRecords[idx];
              const isFilled = idx < usedCount;
              return (
                <div
                  key={idx}
                  className={`rounded-xl border px-2.5 py-2 transition-colors ${
                    isFilled
                      ? statusMeta.slotActiveClass
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-400 dark:text-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-mono tabular-nums font-bold">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[10px] font-semibold truncate">
                      {isFilled
                        ? slotRecord
                          ? `${slotRecord.durationHours} س`
                          : 'مستخدم'
                        : 'متاح'}
                    </span>
                  </div>
                  <div
                    className={`mt-2 h-1.5 rounded-full ${
                      isFilled ? statusMeta.barClass : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Right/End Meter: Precision 12-Hour Scale + Type Breakdown */}
        <div className="p-4 sm:px-6 sm:py-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              مؤشر ساعات الرصيد الشهري
            </span>
            <span className={`text-xs font-mono tabular-nums font-bold ${statusMeta.textClass}`}>
              {safeUsedHours} / {safeMaxHours} س ({hoursPercent}%)
            </span>
          </div>

          {/* Precision Progress Track */}
          <div className="space-y-1.5">
            <div
              className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden border border-slate-200/70 dark:border-slate-700/60"
              aria-label={`استهلاك ${safeUsedHours} من ${safeMaxHours} ساعة`}
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${statusMeta.barClass}`}
                style={{ width: `${hoursPercent}%` }}
              />
            </div>

            {/* Scale Tick Labels */}
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
              {hourTicks.map((tick) => (
                <span key={tick}>{tick} س</span>
              ))}
            </div>
          </div>

          {/* Unboxed Inline Type Distribution Metadata */}
          <div className="pt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              بداية الدوام:{' '}
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {breakdownByType.morning}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span>
              أثناء الدوام:{' '}
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {breakdownByType.midday}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span>
              نهاية الدوام:{' '}
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {breakdownByType.evening}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Smart Threshold Caution / Limit Alert Strip */}
      {statusMeta.alertMessage && (
        <div
          role="alert"
          className={`px-4 py-3 sm:px-6 border-t text-xs font-medium flex items-center gap-2.5 ${
            thresholdState === 'limit'
              ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
              : 'border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
          }`}
        >
          <AlertTriangle
            className={`w-4 h-4 shrink-0 ${
              thresholdState === 'limit'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          />
          <span className="leading-relaxed">{statusMeta.alertMessage}</span>
        </div>
      )}

      {/* Current Month's Permissions Ledger */}
      <div className="border-t border-slate-200 dark:border-slate-800">
        {/* Ledger Header + Segmented Type Filter */}
        <div className="px-4 py-3 sm:px-6 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <span className="font-bold text-slate-800 dark:text-slate-200">
              سجل استئذانات {monthLabelAr}
            </span>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              ({records.length} من {safeMaxCount})
            </span>
          </div>

          {records.length >= 2 ? (
            <div
              className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/90 overflow-x-auto max-w-full"
              role="group"
              aria-label="تصفية حسب نوع الاستئذان"
            >
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'morning', label: 'بداية الدوام' },
                  { id: 'midday', label: 'أثناء الدوام' },
                  { id: 'evening', label: 'نهاية الدوام' },
                ] as Array<{ id: PermissionFilter; label: string }>
              ).map((tab) => {
                const isActive = typeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTypeFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              الحد الأقصى للاستئذان الواحد: 3 ساعات يومياً
            </span>
          )}
        </div>

        {/* Empty / Filtered-Empty / Ledger Rows */}
        {records.length === 0 ? (
          <div className="px-4 py-6 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                لم يُسجّل أي استئذان خلال {monthLabelAr} — كامل الرصيد متاح (
                <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {safeMaxCount} مرات · {safeMaxHours} ساعة
                </strong>
                ).
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleAddPermission}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-emerald-700 dark:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto shrink-0"
            >
              تسجيل أول استئذان
            </button>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="px-4 py-6 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>لا توجد استئذانات مسجلة ضمن التصنيف المختار في {monthLabelAr}.</span>
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              عرض جميع الاستئذانات ({records.length})
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {/* Desktop / Tablet Structured Data Table */}
            <table className="hidden md:table w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/40 dark:bg-slate-950/20">
                  <th className="py-2.5 pr-6 pl-3 w-12 font-mono">#</th>
                  <th className="py-2.5 px-3">التاريخ</th>
                  <th className="py-2.5 px-3">نوع الاستئذان</th>
                  <th className="py-2.5 px-3">الفترة الزمنية</th>
                  <th className="py-2.5 px-3">المدة</th>
                  <th className="py-2.5 px-3">السبب وحالة التواجد</th>
                  <th className="py-2.5 pl-6 pr-3 text-left w-32">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredRecords.map((rec) => {
                  const originalOrder =
                    records.length - records.findIndex((item) => item.id === rec.id);
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3 pr-6 pl-3 font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400">
                        {String(originalOrder).padStart(2, '0')}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          {rec.dateFormatted}
                        </span>
                        {rec.isToday && (
                          <span className="mr-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                            · اليوم
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-semibold text-slate-700 dark:text-slate-200">
                        {getPermissionTypeAr(rec.type)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100">
                        {formatTimeHHMM12Ar(rec.startTime24)} – {formatTimeHHMM12Ar(rec.endTime24)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {formatHoursAr(rec.durationHours)}
                      </td>
                      <td className="py-3 px-3 max-w-[260px]">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {rec.reason && <span className="truncate">{rec.reason}</span>}
                          {rec.reason && rec.isPresenceExempt && (
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                              ·
                            </span>
                          )}
                          {rec.isPresenceExempt && (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                              <span>معفي من التواجد</span>
                            </span>
                          )}
                          {!rec.reason && !rec.isPresenceExempt && (
                            <span className="text-slate-400 dark:text-slate-600">—</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pl-6 pr-3 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {onEditRecord && (
                            <button
                              type="button"
                              onClick={() => onEditRecord(rec.id)}
                              title="تعديل الاستئذان"
                              aria-label={`تعديل استئذان ${rec.dateFormatted}`}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Pencil className="w-3 h-3 shrink-0" />
                              <span>تعديل</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec.id)}
                            title="حذف الاستئذان"
                            aria-label={`حذف استئذان ${rec.dateFormatted}`}
                            className="min-h-[32px] w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-rose-300 dark:hover:border-rose-800 hover:text-rose-600 dark:hover:text-rose-400 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Mobile Clean Stacked Ledger Rows */}
            <ul className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredRecords.map((rec) => {
                const originalOrder =
                  records.length - records.findIndex((item) => item.id === rec.id);
                return (
                  <li
                    key={rec.id}
                    className="px-4 py-3.5 space-y-2 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono tabular-nums text-[11px] font-bold flex items-center justify-center shrink-0">
                          {String(originalOrder).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-1.5 text-xs">
                            <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                              {rec.dateFormatted}
                            </span>
                            {rec.isToday && (
                              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                · اليوم
                              </span>
                            )}
                            <span className="text-slate-400 dark:text-slate-600">·</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                              {getPermissionTypeAr(rec.type)}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>
                              {formatTimeHHMM12Ar(rec.startTime24)} –{' '}
                              {formatTimeHHMM12Ar(rec.endTime24)}
                            </span>
                            <span className="text-slate-400 dark:text-slate-600">·</span>
                            <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                              {formatHoursAr(rec.durationHours)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {onEditRecord && (
                          <button
                            type="button"
                            onClick={() => onEditRecord(rec.id)}
                            aria-label={`تعديل استئذان ${rec.dateFormatted}`}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3 shrink-0" />
                            <span>تعديل</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(rec.id)}
                          aria-label={`حذف استئذان ${rec.dateFormatted}`}
                          className="min-h-[34px] w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {(rec.reason || rec.isPresenceExempt) && (
                      <div className="pr-8 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.reason && <span>{rec.reason}</span>}
                        {rec.isPresenceExempt && (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                            <ShieldCheck className="w-3 h-3 shrink-0" />
                            <span>معفي من بصمة التواجد</span>
                          </span>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};
