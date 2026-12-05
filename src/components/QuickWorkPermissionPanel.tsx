/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Clock,
  Trash2,
  X,
} from 'lucide-react';
import {
  WorkPermissionDurationHours,
  WorkPermissionRecord,
  WorkPermissionType,
} from '../types.ts';
import {
  deleteWorkPermission,
  getMonthlyWorkPermissionStats,
  saveWorkPermission,
} from '../utils/storage.ts';
import {
  calculateFlexibleDeparture,
  evaluateWorkPermissionPresenceExemption,
  formatTimeHHMM12Ar,
} from '../utils/flexibleWorkHours.ts';

interface QuickWorkPermissionPanelProps {
  userId: string;
  userName?: string;
  shiftGender?: 'female' | 'male';
  arrivalTime24?: string | null;
  existingPermission: WorkPermissionRecord | null;
  variant?: 'adaptive' | 'dark';
  onSaved?: (record: WorkPermissionRecord) => void;
  onDeleted?: () => void;
  onClose?: () => void;
}

const PERMISSION_TYPES: Array<{ value: WorkPermissionType; label: string }> = [
  { value: 'morning', label: 'بداية الدوام' },
  { value: 'midday', label: 'أثناء الدوام' },
  { value: 'evening', label: 'نهاية الدوام' },
];

const MORNING_STARTS: Array<{ value: '07:00' | '07:30' | '08:00'; label: string }> = [
  { value: '07:00', label: '07:00 ص' },
  { value: '07:30', label: '07:30 ص' },
  { value: '08:00', label: '08:00 ص' },
];

const DURATIONS: Array<{ value: WorkPermissionDurationHours; label: string }> = [
  { value: 1, label: 'ساعة' },
  { value: 2, label: 'ساعتان' },
  { value: 3, label: '3 ساعات' },
];

const MIDDAY_STARTS = ['08:30', '09:00', '09:30', '10:00', '10:30', '11:00'];

function parseHHMMToMin(hhmm: string): number {
  const [h, m] = (hhmm || '07:00').split(':').map((n) => parseInt(n, 10));
  return (Number.isNaN(h) ? 7 : h) * 60 + (Number.isNaN(m) ? 0 : m);
}

function formatMinToHHMM(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMin));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const QuickWorkPermissionPanel: React.FC<QuickWorkPermissionPanelProps> = ({
  userId,
  userName = 'الموظف',
  shiftGender = 'female',
  arrivalTime24,
  existingPermission,
  variant = 'adaptive',
  onSaved,
  onDeleted,
  onClose,
}) => {
  const isDarkSurface = variant === 'dark';

  const [permType, setPermType] = useState<WorkPermissionType>(
    () => existingPermission?.type || 'morning'
  );
  const [morningStart, setMorningStart] = useState<string>(() =>
    existingPermission?.type === 'morning' ? existingPermission.startTime24 : '07:00'
  );
  const [middayStart, setMiddayStart] = useState<string>(() =>
    existingPermission?.type === 'midday' ? existingPermission.startTime24 : '09:00'
  );
  const [durationHours, setDurationHours] = useState<WorkPermissionDurationHours>(
    () => existingPermission?.durationHours || 3
  );
  const [useCustomEnd, setUseCustomEnd] = useState<boolean>(false);
  const [customEndTime, setCustomEndTime] = useState<string>(() =>
    existingPermission?.endTime24 || '10:00'
  );
  const [reason, setReason] = useState<string>(() => existingPermission?.reason || 'ظرف شخصي');
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!existingPermission) return;
    setPermType(existingPermission.type);
    if (existingPermission.type === 'morning') {
      setMorningStart(existingPermission.startTime24);
    } else if (existingPermission.type === 'midday') {
      setMiddayStart(existingPermission.startTime24);
    }
    setDurationHours(existingPermission.durationHours);
    setCustomEndTime(existingPermission.endTime24);
    setReason(existingPermission.reason || 'ظرف شخصي');
  }, [existingPermission]);

  const effectiveArrivalForCalc = arrivalTime24 || '07:00';

  const computedPreview = useMemo(() => {
    let start24 = '07:00';
    let end24 = '10:00';

    if (permType === 'morning') {
      start24 = /^\d{2}:\d{2}$/.test(morningStart) ? morningStart : '07:00';
      end24 =
        useCustomEnd && /^\d{2}:\d{2}$/.test(customEndTime)
          ? customEndTime
          : formatMinToHHMM(parseHHMMToMin(start24) + durationHours * 60);
    } else if (permType === 'midday') {
      start24 = /^\d{2}:\d{2}$/.test(middayStart) ? middayStart : '09:00';
      end24 =
        useCustomEnd && /^\d{2}:\d{2}$/.test(customEndTime)
          ? customEndTime
          : formatMinToHHMM(parseHHMMToMin(start24) + durationHours * 60);
    } else {
      const anchorDep = calculateFlexibleDeparture(effectiveArrivalForCalc, shiftGender);
      end24 = anchorDep.departureTime24;
      const startMin = Math.max(9 * 60, parseHHMMToMin(end24) - durationHours * 60);
      start24 = formatMinToHHMM(startMin);
    }

    const validation = evaluateWorkPermissionPresenceExemption({
      type: permType,
      startTime24: start24,
      endTime24: end24,
      arrivalTime24: permType === 'morning' ? arrivalTime24 : effectiveArrivalForCalc,
    });

    const computedDurationHours = Math.min(
      3,
      Math.max(1, Math.ceil((validation.durationMinutes || durationHours * 60) / 60))
    ) as WorkPermissionDurationHours;

    let departureHint = '';
    if (validation.isValidRange) {
      if (permType === 'morning') {
        const dep = calculateFlexibleDeparture(end24, shiftGender, {
          hasMorningPermission: true,
          permissionStart: start24,
          permissionEnd: end24,
        });
        departureHint = `موعد الانصراف: ${dep.departureTime12}`;
      } else if (permType === 'evening') {
        departureHint = `الانصراف المبكر: ${formatTimeHHMM12Ar(start24)}`;
      } else {
        const dep = calculateFlexibleDeparture(effectiveArrivalForCalc, shiftGender);
        departureHint = `موعد الانصراف كما هو: ${dep.departureTime12}`;
      }
    }

    return {
      start24: validation.startTime24,
      end24: validation.endTime24,
      start12: formatTimeHHMM12Ar(validation.startTime24),
      end12: formatTimeHHMM12Ar(validation.endTime24),
      durationHours: computedDurationHours,
      validation,
      departureHint,
    };
  }, [
    permType,
    morningStart,
    middayStart,
    durationHours,
    useCustomEnd,
    customEndTime,
    arrivalTime24,
    effectiveArrivalForCalc,
    shiftGender,
  ]);

  const monthlyStats = useMemo(() => getMonthlyWorkPermissionStats(userId), [userId, existingPermission]);

  const handleSave = () => {
    setFeedback(null);
    if (!computedPreview.validation.isValidRange) {
      setFeedback({ kind: 'error', text: computedPreview.validation.reasonAr });
      return;
    }

    const res = saveWorkPermission({
      userId,
      userName,
      type: permType,
      startTime24: computedPreview.start24,
      endTime24: computedPreview.end24,
      durationHours: computedPreview.durationHours,
      reason: reason.trim() || 'ظرف شخصي',
      isPresenceExempt: computedPreview.validation.isExemptFromPresence,
      presenceWindowRange24: computedPreview.validation.presenceWindowRange24,
      presenceExemptionReason: computedPreview.validation.reasonAr,
    });

    if (!res.ok) {
      setFeedback({ kind: 'error', text: res.error });
      return;
    }

    setFeedback({
      kind: 'success',
      text: computedPreview.validation.isExemptFromPresence
        ? 'تم اعتماد الإذن — غير ملزوم ببصمة التواجد اليوم ✓'
        : `تم اعتماد الإذن — ملزوم ببصمة التواجد (${computedPreview.validation.presenceWindowRange12Ar})`,
    });
    onSaved?.(res.record);
  };

  const handleDelete = () => {
    if (!existingPermission) return;
    deleteWorkPermission(existingPermission.id);
    setFeedback(null);
    onDeleted?.();
  };

  const containerCls = isDarkSurface
    ? 'rounded-xl bg-slate-950/90 border border-slate-700/80 p-3.5 space-y-3 text-slate-100'
    : 'bg-slate-50/80 dark:bg-slate-800/35 border-t border-slate-200/80 dark:border-slate-800 px-4 sm:px-5 py-4 space-y-3.5';

  const segBgCls = isDarkSurface
    ? 'bg-slate-900 border border-slate-800'
    : 'bg-slate-200/70 dark:bg-slate-800';

  const segActiveCls = isDarkSurface
    ? 'bg-emerald-600 text-white'
    : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs';

  const segIdleCls = isDarkSurface
    ? 'text-slate-300 hover:text-white'
    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white';

  const chipActiveCls = 'bg-emerald-600 text-white border-emerald-600';
  const chipIdleCls = isDarkSurface
    ? 'bg-slate-900 text-slate-200 border-slate-700 hover:border-emerald-500/60'
    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-500/60';

  const isExempt = computedPreview.validation.isExemptFromPresence;

  return (
    <div className={containerCls}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h4
            className={`text-xs sm:text-sm font-extrabold ${
              isDarkSurface ? 'text-white' : 'text-slate-900 dark:text-white'
            }`}
          >
            إضافة / فحص إذن البصمة لليوم
          </h4>
          <p
            className={`text-[11px] font-mono tabular-nums ${
              isDarkSurface ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            المتبقي شهرياً: {monthlyStats.remainingHours} س · {monthlyStats.remainingCount} من{' '}
            {monthlyStats.maxCount} مرات
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة الإذن"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDarkSurface
                ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700/60'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Type Segmented Selector */}
      <div className={`grid grid-cols-3 gap-1 p-1 rounded-xl ${segBgCls}`}>
        {PERMISSION_TYPES.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => {
              setPermType(item.value);
              setUseCustomEnd(false);
              setFeedback(null);
            }}
            className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              permType === item.value ? segActiveCls : segIdleCls
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Time & Duration Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Start time (Morning / Midday) */}
        {permType !== 'evening' ? (
          <div className="space-y-1.5">
            <span
              className={`block text-[11px] font-bold ${
                isDarkSurface ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {permType === 'morning'
                ? 'فترة الإذن المرن (07:00 · 07:30 · 08:00)'
                : 'وقت بداية الاستئذان'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {permType === 'morning'
                ? MORNING_STARTS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setMorningStart(opt.value);
                        setUseCustomEnd(false);
                      }}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-mono tabular-nums font-bold transition-colors cursor-pointer ${
                        morningStart === opt.value ? chipActiveCls : chipIdleCls
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))
                : MIDDAY_STARTS.map((hhmm) => (
                    <button
                      key={hhmm}
                      type="button"
                      onClick={() => {
                        setMiddayStart(hhmm);
                        setUseCustomEnd(false);
                      }}
                      className={`min-h-[34px] px-2 py-1 rounded-lg border text-xs font-mono tabular-nums font-bold transition-colors cursor-pointer ${
                        middayStart === hhmm ? chipActiveCls : chipIdleCls
                      }`}
                    >
                      {formatTimeHHMM12Ar(hhmm)}
                    </button>
                  ))}
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <span
              className={`block text-[11px] font-bold ${
                isDarkSurface ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              فترة استئذان نهاية الدوام
            </span>
            <div
              className={`min-h-[34px] px-3 py-1.5 rounded-lg border text-xs font-mono tabular-nums font-bold flex items-center justify-between ${
                isDarkSurface
                  ? 'bg-slate-900 border-slate-700 text-slate-100'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
              }`}
            >
              <span>
                {computedPreview.start12} – {computedPreview.end12}
              </span>
              <span className="font-sans text-[11px] font-medium text-slate-500 dark:text-slate-400">
                تلقائي
              </span>
            </div>
          </div>
        )}

        {/* Duration / Custom End */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[11px] font-bold ${
                isDarkSurface ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              مدة الاستئذان
            </span>
            {permType !== 'evening' && (
              <button
                type="button"
                onClick={() => {
                  setUseCustomEnd((prev) => {
                    const next = !prev;
                    if (next) setCustomEndTime(computedPreview.end24);
                    return next;
                  });
                }}
                className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {useCustomEnd ? 'استخدام المدة السريعة' : 'تحديد وقت النهاية يدوياً'}
              </button>
            )}
          </div>

          {useCustomEnd && permType !== 'evening' ? (
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={customEndTime}
                onChange={(e) => setCustomEndTime(e.target.value)}
                aria-label="وقت نهاية الاستئذان"
                className={`min-h-[34px] flex-1 px-2.5 py-1 rounded-lg border text-xs font-mono tabular-nums font-bold ${
                  isDarkSurface
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white'
                }`}
              />
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {computedPreview.start12} – {computedPreview.end12}
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {DURATIONS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setDurationHours(d.value)}
                  className={`min-h-[34px] px-2 py-1 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    durationHours === d.value ? chipActiveCls : chipIdleCls
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Instant Verdict: Required vs Exempt from Presence Fingerprint */}
      <div
        className={`rounded-xl border px-3.5 py-3 space-y-1.5 ${
          !computedPreview.validation.isValidRange
            ? isDarkSurface
              ? 'bg-rose-950/50 border-rose-500/40 text-rose-200'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200'
            : isExempt
            ? isDarkSurface
              ? 'bg-emerald-950/55 border-emerald-500/50 text-emerald-100'
              : 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-100'
            : isDarkSurface
            ? 'bg-amber-950/55 border-amber-500/50 text-amber-100'
            : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-100'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-extrabold text-xs sm:text-sm">
            {!computedPreview.validation.isValidRange ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : isExempt ? (
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <span>
              {!computedPreview.validation.isValidRange
                ? 'وقت الإذن غير صحيح'
                : isExempt
                ? 'غير ملزوم ببصمة التواجد (معفي)'
                : 'ملزوم ببصمة التواجد'}
            </span>
          </div>

          <span className="text-[11px] font-mono tabular-nums font-bold opacity-90">
            {computedPreview.start12} – {computedPreview.end12}
          </span>
        </div>

        <p className="text-[11.5px] leading-relaxed opacity-90">
          {computedPreview.validation.reasonAr}
        </p>

        {computedPreview.validation.isValidRange && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums opacity-85 pt-0.5">
            <span>نافذة التواجد: {computedPreview.validation.presenceWindowRange12Ar}</span>
            {computedPreview.departureHint && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-sans font-semibold">{computedPreview.departureHint}</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Feedback */}
      {feedback && (
        <div
          className={`text-xs font-bold flex items-center gap-1.5 ${
            feedback.kind === 'error'
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-emerald-700 dark:text-emerald-400'
          }`}
        >
          {feedback.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            {existingPermission ? 'تحديث إذن اليوم' : 'اعتماد إذن اليوم'}
          </button>

          {existingPermission && (
            <button
              type="button"
              onClick={handleDelete}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isDarkSurface
                  ? 'border-rose-500/40 text-rose-300 hover:bg-rose-950/60'
                  : 'border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>إلغاء الإذن</span>
            </button>
          )}
        </div>

        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="سبب الإذن (اختياري)"
          aria-label="سبب الإذن"
          className={`min-h-[36px] flex-1 min-w-[140px] max-w-[220px] px-3 py-1 rounded-xl border text-xs ${
            isDarkSurface
              ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400'
          }`}
        />
      </div>
    </div>
  );
};
