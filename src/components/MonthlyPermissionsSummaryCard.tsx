/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import {
  CalendarClock,
  AlertTriangle,
  Plus,
  Pencil,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  X,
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
  if (rounded === 1) return '1 ساعة';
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
  subtitle = 'رصيد الاستئذان الشهري وفق لوائح ديوان الخدمة المدنية',
  isFormOpen = false,
  onToggleAddPermission,
  onEditRecord,
  onDeleteRecord,
}) => {
  const monthLabelAr = useMemo(() => formatArabicMonthLabel(monthKey), [monthKey]);

  const hoursPercent = useMemo(() => {
    if (maxHours <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((usedHours / maxHours) * 100)));
  }, [usedHours, maxHours]);

  const safeMaxCount = Math.max(1, maxCount || 4);
  const safeUsedHours = Math.round(usedHours * 100) / 100;
  const safeRemainingHours = Math.max(0, Math.round(remainingHours * 100) / 100);

  const thresholdState = useMemo<'normal' | 'warning' | 'limit'>(() => {
    if (usedCount >= safeMaxCount || safeUsedHours >= maxHours) {
      return 'limit';
    }
    if (usedCount >= safeMaxCount - 1 || safeUsedHours >= maxHours * 0.75) {
      return 'warning';
    }
    return 'normal';
  }, [usedCount, safeMaxCount, safeUsedHours, maxHours]);

  const statusMeta = useMemo(() => {
    if (thresholdState === 'limit') {
      const exceeded = usedCount > safeMaxCount || safeUsedHours > maxHours;
      return {
        label: exceeded ? 'تجاوز السقف الشهري' : 'استُنفد الرصيد الشهري',
        textClass: 'text-rose-600 dark:text-rose-400',
        barClass: 'bg-rose-500 dark:bg-rose-500',
        alertMessage: exceeded
          ? `تم تجاوز السقف الشهري المعتمد (${usedCount}/${safeMaxCount} مرات · ${safeUsedHours}/${maxHours} ساعة) — أي استئذان إضافي قد يُحتسب تأخيراً أو انصرافاً جزئياً.`
          : `بلغت الحد الأقصى المسموح به للاستئذان هذا الشهر (${usedCount} من ${safeMaxCount} مرات · ${safeUsedHours} من ${maxHours} ساعة).`,
      };
    }
    if (thresholdState === 'warning') {
      return {
        label: 'قارب الحد الشهري',
        textClass: 'text-amber-700 dark:text-amber-400',
        barClass: 'bg-amber-500 dark:bg-amber-500',
        alertMessage: `تنبيه رصيد: المتبقي لك هذا الشهر ${formatTimesCountAr(
          remainingCount
        )} و ${safeRemainingHours} ساعة من أصل ${safeMaxCount} مرات / ${maxHours} ساعة.`,
      };
    }
    return {
      label: 'رصيد متاح',
      textClass: 'text-emerald-700 dark:text-emerald-400',
      barClass: 'bg-emerald-500 dark:bg-emerald-500',
      alertMessage: '',
    };
  }, [thresholdState, usedCount, safeMaxCount, safeUsedHours, maxHours, remainingCount, safeRemainingHours]);

  return (
    <section
      aria-label="عدد استئذانات الموظف خلال الشهر"
      className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
    >
      {/* Header Row */}
      <div className="px-4 py-3.5 sm:px-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 mt-0.5">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                عدد استئذانات الموظف خلال الشهر
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                · {monthLabelAr}
              </span>
              <span className={`text-xs font-semibold ${statusMeta.textClass}`}>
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
          className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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

      {/* 2-Column Monthly Allowance Meters (Times / 4 & Hours / 12) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 dark:divide-slate-800">
        {/* Count Meter (Out of 4 Times) */}
        <div className="p-4 sm:px-6 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              عدد المرات المستخدمة
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {remainingCount > 0 ? (
                <>
                  المتبقي:{' '}
                  <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {formatTimesCountAr(remainingCount)}
                  </strong>
                </>
              ) : (
                <strong className="text-rose-600 dark:text-rose-400">لا توجد مرات متبقية</strong>
              )}
            </span>
          </div>

          <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              {usedCount}
            </span>
            <span className="text-sm font-semibold text-slate-400 dark:text-slate-500">
              / {safeMaxCount}
            </span>
            <span className="font-sans text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
              مرات شهرياً
            </span>
          </div>

          {/* 4-Slot Visual Meter */}
          <div
            className="grid gap-1.5 pt-0.5"
            style={{ gridTemplateColumns: `repeat(${safeMaxCount}, minmax(0, 1fr))` }}
            aria-label={`استهلاك ${usedCount} من ${safeMaxCount} مرات`}
          >
            {Array.from({ length: safeMaxCount }).map((_, idx) => {
              const isFilled = idx < usedCount;
              return (
                <div
                  key={idx}
                  className={`h-2 rounded-full transition-colors ${
                    isFilled ? statusMeta.barClass : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Hours Meter (Out of 12 Hours) */}
        <div className="p-4 sm:px-6 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              مجموع ساعات الاستئذان
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {safeRemainingHours > 0 ? (
                <>
                  المتبقي:{' '}
                  <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {safeRemainingHours} س
                  </strong>
                </>
              ) : (
                <strong className="text-rose-600 dark:text-rose-400">استُنفدت الساعات</strong>
              )}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
              <span className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                {safeUsedHours}
              </span>
              <span className="text-sm font-semibold text-slate-400 dark:text-slate-500">
                / {maxHours}
              </span>
              <span className="font-sans text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
                ساعة شهرياً
              </span>
            </div>
            <span className={`text-xs font-mono tabular-nums font-bold ${statusMeta.textClass}`}>
              {hoursPercent}%
            </span>
          </div>

          {/* Smooth Progress Bar */}
          <div
            className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
            aria-label={`استهلاك ${safeUsedHours} من ${maxHours} ساعة`}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${statusMeta.barClass}`}
              style={{ width: `${hoursPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Smart Threshold Caution / Limit Alert Strip */}
      {statusMeta.alertMessage && (
        <div
          role="alert"
          className={`px-4 py-2.5 sm:px-6 border-t text-xs font-medium flex items-center gap-2 ${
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

      {/* Current Month's Permissions Log */}
      <div className="border-t border-slate-200 dark:border-slate-800">
        <div className="px-4 py-2.5 sm:px-6 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-slate-700 dark:text-slate-300">
            سجل استئذانات {monthLabelAr}{' '}
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              ({records.length})
            </span>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            الحد الأقصى للاستئذان الواحد: 3 ساعات يومياً
          </span>
        </div>

        {records.length === 0 ? (
          <div className="px-4 py-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                لم يُسجّل أي استئذان خلال {monthLabelAr} — كامل الرصيد متاح ({safeMaxCount} مرات ·{' '}
                {maxHours} ساعة).
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleAddPermission}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              تسجيل استئذان الآن
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {records.map((rec, index) => (
              <li
                key={rec.id}
                className="px-4 py-3 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono tabular-nums text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                    {String(records.length - index).padStart(2, '0')}
                  </span>

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-bold text-slate-900 dark:text-white font-mono tabular-nums">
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
                      <span className="text-slate-400 dark:text-slate-600">·</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100">
                        {formatTimeHHMM12Ar(rec.startTime24)} – {formatTimeHHMM12Ar(rec.endTime24)}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                        ({formatHoursAr(rec.durationHours)})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {rec.reason && <span className="truncate max-w-md">{rec.reason}</span>}
                      {rec.isPresenceExempt && (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                          <ShieldCheck className="w-3 h-3 shrink-0" />
                          <span>معفي من بصمة التواجد</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  {onEditRecord && (
                    <button
                      type="button"
                      onClick={() => onEditRecord(rec.id)}
                      title="تعديل الاستئذان"
                      aria-label={`تعديل استئذان ${rec.dateFormatted}`}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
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
                    className="min-h-[30px] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-rose-300 dark:hover:border-rose-800 hover:text-rose-600 dark:hover:text-rose-400 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
