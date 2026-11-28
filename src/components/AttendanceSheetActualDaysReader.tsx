/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  FileText,
  FileSpreadsheet,
  FileDown,
  Share2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Plus,
  ClipboardPaste,
  Database,
  ArrowUpRight,
  RotateCcw,
  X,
  Check,
  CalendarOff,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  ExcellentWorkCategoryId,
  SchoolStageType,
  UserProfile,
} from '../types.ts';
import {
  ACTUAL_DAYS_TARGET_RULES,
  ActualDaysTargetRule,
  AttendanceSheetMeta,
  CustomHolidayEntry,
  ExtractedAttendanceDay,
  buildActualDaysWhatsAppReport,
  buildDaysFromSavedAppPunches,
  clearSheetSession,
  computeActualDaysSummary,
  downloadActualDaysAuditCsv,
  downloadActualDaysAuditPdf,
  formatMinutesCompactAr,
  loadSavedSheetSession,
  mergeExtractedAttendanceDays,
  normalizeSheetDateKey,
  parseAttendanceSheetCsvOrText,
  prepareFileForSheetUpload,
  saveSheetSession,
} from '../utils/attendanceSheetActualDays.ts';
import {
  getPresenceLogs,
  getTeacherStagePermissions,
  getTeacherStagePunches,
} from '../utils/storage.ts';
import { buildWhatsAppShareHref } from '../utils/appLinks.ts';

export interface AppliedSheetToCalculatorPayload {
  totalWorkDays: number;
  sickLeaveDays: number;
  unexcusedAbsenceDays: number;
  specialLeaveDays: number;
  categoryId?: ExcellentWorkCategoryId;
  netActualDays: number;
}

interface AttendanceSheetActualDaysReaderProps {
  activeUser?: UserProfile | null;
  selectedStage?: SchoolStageType;
  defaultTargetRuleId?: ActualDaysTargetRule['id'];
  onApplyToCalculator?: (payload: AppliedSheetToCalculatorPayload) => void;
}

type InputMode = 'upload' | 'paste' | 'app_records';

function mapStageToTargetRule(stage?: SchoolStageType): ActualDaysTargetRule['id'] {
  if (stage === 'رياض أطفال') return 'kindergarten';
  if (stage === 'ثانوي') return 'secondary';
  if (stage === 'ابتدائي' || stage === 'متوسط') return 'primary_intermediate';
  return 'primary_intermediate';
}

const EMPTY_META: AttendanceSheetMeta = {
  employeeName: '',
  civilId: '',
  periodLabel: '',
  sourceDepartment: '',
  sheetSummaryNotes: '',
  sourceNames: [],
  analyzedAt: '',
};

export const AttendanceSheetActualDaysReader: React.FC<
  AttendanceSheetActualDaysReaderProps
> = ({ activeUser, selectedStage, defaultTargetRuleId, onApplyToCalculator }) => {
  const initialSession = useMemo(
    () => loadSavedSheetSession(activeUser?.id),
    [activeUser?.id]
  );

  const [inputMode, setInputMode] = useState<InputMode>('upload');
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [mergeWithExisting, setMergeWithExisting] = useState(true);

  const [meta, setMeta] = useState<AttendanceSheetMeta>(
    () => initialSession?.meta || EMPTY_META
  );
  const [days, setDays] = useState<ExtractedAttendanceDay[]>(
    () => initialSession?.days || []
  );
  const [customHolidays, setCustomHolidays] = useState<CustomHolidayEntry[]>(
    () => initialSession?.customHolidays || []
  );
  const [targetRuleId, setTargetRuleId] = useState<ActualDaysTargetRule['id']>(
    () =>
      initialSession?.targetRuleId ||
      defaultTargetRuleId ||
      mapStageToTargetRule(selectedStage)
  );
  const [countMissionsWithoutPunchAsActual, setCountMissionsWithoutPunchAsActual] =
    useState<boolean>(() => initialSession?.countMissionsWithoutPunchAsActual ?? false);
  const [deductPartialAbsenceEquivalent, setDeductPartialAbsenceEquivalent] =
    useState<boolean>(() => initialSession?.deductPartialAbsenceEquivalent ?? false);

  // Custom Official Holidays Drawer State
  const [isHolidaysDrawerOpen, setIsHolidaysDrawerOpen] = useState(false);
  const [holidayStartDate, setHolidayStartDate] = useState('');
  const [holidayEndDate, setHolidayEndDate] = useState('');
  const [holidayLabel, setHolidayLabel] = useState('');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeStatusText, setAnalyzeStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Persist user session & custom holidays automatically
  useEffect(() => {
    if (days.length === 0 && customHolidays.length === 0 && !meta.analyzedAt) return;
    saveSheetSession(activeUser?.id, {
      meta,
      days,
      customHolidays,
      targetRuleId,
      countMissionsWithoutPunchAsActual,
      deductPartialAbsenceEquivalent,
    });
  }, [
    activeUser?.id,
    meta,
    days,
    customHolidays,
    targetRuleId,
    countMissionsWithoutPunchAsActual,
    deductPartialAbsenceEquivalent,
  ]);

  const activeRule = useMemo(
    () =>
      ACTUAL_DAYS_TARGET_RULES.find((r) => r.id === targetRuleId) ||
      ACTUAL_DAYS_TARGET_RULES[1],
    [targetRuleId]
  );

  const summary = useMemo(
    () =>
      computeActualDaysSummary(days, {
        customHolidays,
        countMissionsWithoutPunchAsActual,
        deductPartialAbsenceEquivalent,
      }),
    [
      days,
      customHolidays,
      countMissionsWithoutPunchAsActual,
      deductPartialAbsenceEquivalent,
    ]
  );

  const eligibility = useMemo(() => {
    const diff = Math.round((summary.netActualDays - activeRule.requiredDays) * 100) / 100;
    const pct = Math.min(
      100,
      Math.max(0, Math.round((summary.netActualDays / activeRule.requiredDays) * 100))
    );
    if (diff < 0) {
      return {
        diff,
        pct,
        status: 'below' as const,
        label: 'دون النصاب المطلوب',
        detail: `ينقصك ${Math.abs(diff)} يوماً فعلياً لبلوغ نصاب ${activeRule.shortLabel} (${activeRule.requiredDays} يوماً).`,
      };
    }
    if (diff < 5) {
      return {
        diff,
        pct,
        status: 'borderline' as const,
        label: 'مستحق بهامش ضيق',
        detail: `أيامك الفعلية (${summary.netActualDays}) تحقق نصاب ${activeRule.shortLabel} بفارق +${diff} يوماً فقط.`,
      };
    }
    return {
      diff,
      pct,
      status: 'eligible' as const,
      label: 'مستحق وفق الكشف المقروء',
      detail: `أيامك الفعلية (${summary.netActualDays}) تتجاوز نصاب ${activeRule.shortLabel} (${activeRule.requiredDays} يوماً) بفائض +${diff} يوماً.`,
    };
  }, [summary.netActualDays, activeRule]);

  const whatsappHref = useMemo(() => {
    const text = buildActualDaysWhatsAppReport({
      userName: activeUser?.name,
      meta,
      summary,
      rule: activeRule,
    });
    return buildWhatsAppShareHref(text);
  }, [activeUser?.name, meta, summary, activeRule]);

  const handleAddFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    const incoming = Array.from(fileList);
    setQueuedFiles((prev) => [...prev, ...incoming].slice(0, 8));
  };

  const handleRemoveQueuedFile = (index: number) => {
    setQueuedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddCustomHoliday = () => {
    const startKey = normalizeSheetDateKey(holidayStartDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startKey)) {
      setErrorMsg('يرجى تحديد تاريخ بداية العطلة الرسمية بشكل صحيح.');
      return;
    }
    const rawEnd = normalizeSheetDateKey(holidayEndDate || startKey);
    const endKey = /^\d{4}-\d{2}-\d{2}$/.test(rawEnd) && rawEnd >= startKey ? rawEnd : startKey;
    const entry: CustomHolidayEntry = {
      id: `custom_hol_${Date.now()}`,
      startDate: startKey,
      endDate: endKey,
      label: holidayLabel.trim() || 'عطلة رسمية مخصصة',
    };
    setCustomHolidays((prev) => [...prev, entry]);
    setHolidayStartDate('');
    setHolidayEndDate('');
    setHolidayLabel('');
    setErrorMsg(null);
    setNoticeMsg(
      `تمت إضافة "${entry.label}" (${
        entry.startDate === entry.endDate
          ? entry.startDate
          : `${entry.startDate} إلى ${entry.endDate}`
      }) واستبعادها تلقائياً من الحسبة.`
    );
  };

  const handleDeleteCustomHoliday = (id: string) => {
    setCustomHolidays((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAnalyzeQueuedFiles = async () => {
    if (queuedFiles.length === 0) {
      setErrorMsg('يرجى اختيار صورة أو ملف PDF أو CSV لكشف الحضور والانصراف أولاً.');
      return;
    }

    setErrorMsg(null);
    setNoticeMsg(null);
    setIsAnalyzing(true);

    try {
      const textFiles = queuedFiles.filter(
        (f) =>
          f.name.toLowerCase().endsWith('.csv') ||
          f.name.toLowerCase().endsWith('.txt') ||
          f.name.toLowerCase().endsWith('.tsv') ||
          f.type === 'text/csv' ||
          f.type === 'text/plain'
      );
      const mediaFiles = queuedFiles.filter((f) => !textFiles.includes(f));

      let newlyExtracted: ExtractedAttendanceDay[] = [];
      let nextMeta: AttendanceSheetMeta = {
        ...meta,
        sourceNames: Array.from(
          new Set([
            ...(mergeWithExisting ? meta.sourceNames : []),
            ...queuedFiles.map((f) => f.name),
          ])
        ),
        analyzedAt: new Date().toISOString(),
      };

      if (textFiles.length > 0) {
        setAnalyzeStatusText('جاري قراءة ملفات CSV / النصية...');
        for (const tf of textFiles) {
          const content = await tf.text();
          const parsed = parseAttendanceSheetCsvOrText(content);
          newlyExtracted = mergeExtractedAttendanceDays(newlyExtracted, parsed.days);
          if (parsed.periodLabel && !nextMeta.periodLabel) {
            nextMeta.periodLabel = parsed.periodLabel;
          }
        }
      }

      if (mediaFiles.length > 0) {
        setAnalyzeStatusText(
          `جاري قراءة وتحقق ${mediaFiles.length} ${
            mediaFiles.length === 1 ? 'ملف كشف' : 'ملفات كشف'
          } (الأحد–الخميس · حضور + انصراف)...`
        );

        const prepared = await Promise.all(
          mediaFiles.map((f) => prepareFileForSheetUpload(f))
        );

        const response = await fetch('/api/attendance-sheet/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            files: prepared,
            employeeName: activeUser?.name || '',
            stageHint: selectedStage || activeRule.shortLabel,
          }),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            data?.error ||
              'تعذر قراءة الكشف المرفق. يرجى التأكد من وضوح الملف والمحاولة مجدداً.'
          );
        }

        const apiDays: ExtractedAttendanceDay[] = Array.isArray(data?.days) ? data.days : [];
        newlyExtracted = mergeExtractedAttendanceDays(newlyExtracted, apiDays);
        nextMeta = {
          employeeName: data?.employeeName || nextMeta.employeeName || activeUser?.name || '',
          civilId: data?.civilId || nextMeta.civilId || activeUser?.civilId || '',
          periodLabel: data?.periodLabel || nextMeta.periodLabel,
          sourceDepartment: data?.sourceDepartment || nextMeta.sourceDepartment,
          sheetSummaryNotes: data?.sheetSummaryNotes || nextMeta.sheetSummaryNotes,
          sourceNames: nextMeta.sourceNames,
          analyzedAt: new Date().toISOString(),
        };
      }

      if (newlyExtracted.length === 0) {
        setErrorMsg(
          'لم يُعثر على صفوف تواريخ حضور وانصراف واضحة داخل الملف المرفق. تأكد من وضوح الصورة أو وجود عمود التاريخ والوقت.'
        );
        return;
      }

      const merged = mergeExtractedAttendanceDays(days, newlyExtracted, !mergeWithExisting);
      if (!nextMeta.periodLabel && merged.length > 0) {
        nextMeta.periodLabel =
          merged.length === 1
            ? merged[0].date
            : `من ${merged[0].date} إلى ${merged[merged.length - 1].date}`;
      }

      setDays(merged);
      setMeta(nextMeta);
      setQueuedFiles([]);
      setNoticeMsg(
        `تمت قراءة ${newlyExtracted.length} يوماً من الكشف وتطبيق فلتر (الأحد–الخميس · حضور + انصراف · استبعاد العطل الرسمية) بنجاح.`
      );
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'حدث خطأ أثناء قراءة كشف الحضور والانصراف. يرجى المحاولة مجدداً.'
      );
    } finally {
      setIsAnalyzing(false);
      setAnalyzeStatusText('');
    }
  };

  const handleAnalyzePastedText = async (useSmartServer = false) => {
    const trimmed = pastedText.trim();
    if (!trimmed) {
      setErrorMsg('يرجى لصق نص أو جدول كشف الحضور والانصراف أولاً.');
      return;
    }

    setErrorMsg(null);
    setNoticeMsg(null);

    if (!useSmartServer) {
      const parsed = parseAttendanceSheetCsvOrText(trimmed);
      if (parsed.days.length > 0) {
        const merged = mergeExtractedAttendanceDays(days, parsed.days, !mergeWithExisting);
        setDays(merged);
        setMeta({
          ...meta,
          employeeName: meta.employeeName || activeUser?.name || '',
          civilId: meta.civilId || activeUser?.civilId || '',
          periodLabel:
            merged.length > 1
              ? `من ${merged[0].date} إلى ${merged[merged.length - 1].date}`
              : parsed.periodLabel,
          sourceNames: Array.from(
            new Set([...(mergeWithExisting ? meta.sourceNames : []), 'نص كشف ملصق'])
          ),
          analyzedAt: new Date().toISOString(),
        });
        setPastedText('');
        setNoticeMsg(`تم تحليل النص واستخراج ${parsed.days.length} يوماً وتطبيق شروط الاحتساب الصارمة.`);
        return;
      }
    }

    setIsAnalyzing(true);
    setAnalyzeStatusText('جاري تحليل نص الكشف وتطبيق شروط الأيام الفعلية...');
    try {
      const response = await fetch('/api/attendance-sheet/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: trimmed,
          employeeName: activeUser?.name || '',
          stageHint: selectedStage || activeRule.shortLabel,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || 'تعذر تحليل النص الملصق.');
      }
      const apiDays: ExtractedAttendanceDay[] = Array.isArray(data?.days) ? data.days : [];
      if (apiDays.length === 0) {
        setErrorMsg('لم يُعثر على أيام حضور وانصراف صالحة في النص الملصق.');
        return;
      }
      const merged = mergeExtractedAttendanceDays(days, apiDays, !mergeWithExisting);
      setDays(merged);
      setMeta({
        employeeName: data?.employeeName || meta.employeeName || activeUser?.name || '',
        civilId: data?.civilId || meta.civilId || activeUser?.civilId || '',
        periodLabel:
          data?.periodLabel ||
          (merged.length > 1 ? `من ${merged[0].date} إلى ${merged[merged.length - 1].date}` : ''),
        sourceDepartment: data?.sourceDepartment || meta.sourceDepartment,
        sheetSummaryNotes: data?.sheetSummaryNotes || meta.sheetSummaryNotes,
        sourceNames: Array.from(
          new Set([...(mergeWithExisting ? meta.sourceNames : []), 'نص كشف ملصق'])
        ),
        analyzedAt: new Date().toISOString(),
      });
      setPastedText('');
      setNoticeMsg(`تم استخراج ${apiDays.length} يوماً وتطبيق فلتر الأيام الفعلية بنجاح.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحليل النص حالياً.');
    } finally {
      setIsAnalyzing(false);
      setAnalyzeStatusText('');
    }
  };

  const handleImportFromAppRecords = () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    const teacherPunches = activeUser ? getTeacherStagePunches(activeUser.id) : [];
    const teacherPermissions = activeUser ? getTeacherStagePermissions(activeUser.id) : [];
    const ministryPunches = getPresenceLogs(activeUser?.id);

    const imported = buildDaysFromSavedAppPunches({
      teacherPunches,
      teacherPermissions,
      ministryPunches,
    });

    if (imported.days.length === 0) {
      setErrorMsg(
        'لا توجد سجلات بصمة محفوظة داخل التطبيق بعد لهذا المستخدم. يمكنك رفع صورة أو ملف PDF لكشف الحضور والانصراف.'
      );
      return;
    }

    const merged = mergeExtractedAttendanceDays(days, imported.days, !mergeWithExisting);
    setDays(merged);
    setMeta({
      ...meta,
      employeeName: meta.employeeName || activeUser?.name || '',
      civilId: meta.civilId || activeUser?.civilId || '',
      periodLabel:
        merged.length > 1
          ? `من ${merged[0].date} إلى ${merged[merged.length - 1].date}`
          : imported.periodLabel,
      sourceNames: Array.from(
        new Set([...(mergeWithExisting ? meta.sourceNames : []), 'سجل بصمات التطبيق'])
      ),
      analyzedAt: new Date().toISOString(),
    });
    setNoticeMsg(`تم استيراد ${imported.days.length} يوماً من سجل التطبيق وتطبيق قاعدة البصمتين.`);
  };

  const handleClearAll = () => {
    setDays([]);
    setMeta(EMPTY_META);
    setQueuedFiles([]);
    setErrorMsg(null);
    setNoticeMsg(null);
    clearSheetSession(activeUser?.id);
  };

  const handleDownloadPdf = async () => {
    if (days.length === 0) return;
    setIsExportingPdf(true);
    try {
      await downloadActualDaysAuditPdf({
        meta,
        summary,
        rule: activeRule,
        activeUser,
      });
      setNoticeMsg('تم تنزيل تقرير الأيام الفعلية الرسمي (PDF) بنجاح.');
    } catch {
      setErrorMsg('تعذر توليد ملف PDF حالياً، يمكنك التصدير بصيغة Excel (CSV).');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleApplyToExcellentCalculator = () => {
    if (!onApplyToCalculator) return;
    const adjustedSick = summary.sickLeaveDays;
    const adjustedAbsence = summary.unexcusedAbsenceDays;
    const adjustedSpecial = summary.annualOrSpecialLeaveDays + summary.excludedSinglePunchDays;
    const totalFromSheet = Math.max(
      100,
      Math.min(
        260,
        summary.totalWorkableDaysInSheet >= 100
          ? summary.totalWorkableDaysInSheet
          : Math.round(summary.countedActualDays + adjustedSick + adjustedAbsence + adjustedSpecial)
      )
    );

    onApplyToCalculator({
      totalWorkDays: totalFromSheet,
      sickLeaveDays: adjustedSick,
      unexcusedAbsenceDays: adjustedAbsence,
      specialLeaveDays: adjustedSpecial,
      categoryId: activeRule.excellentCategoryId,
      netActualDays: summary.netActualDays,
    });
    setNoticeMsg('تم ترحيل صافي الأيام الفعلية إلى حاسبة الأعمال الممتازة بنجاح.');
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* ==================== Source Ingestion & Strict Rules Panel ==================== */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              <span>الأحد – الخميس فقط</span>
              <span aria-hidden="true">·</span>
              <span>حضور + انصراف مكتملان</span>
              <span aria-hidden="true">·</span>
              <span>استبعاد تلقائي للعطل الرسمية والبصمة الناقصة</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              حاسبة الأيام الفعلية بقراءة كشف الحضور والانصراف
            </h3>
          </div>

          {/* 3-Mode Input Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0 self-start md:self-center">
            <button
              type="button"
              onClick={() => setInputMode('upload')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === 'upload'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>رفع كشف</span>
            </button>
            <button
              type="button"
              onClick={() => setInputMode('paste')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === 'paste'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
              <span>لصق نص</span>
            </button>
            <button
              type="button"
              onClick={() => setInputMode('app_records')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === 'app_records'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>سجل التطبيق</span>
            </button>
          </div>
        </div>

        {/* Mode 1: Upload Images / PDF / CSV */}
        {inputMode === 'upload' && (
          <div className="space-y-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleAddFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`rounded-xl border border-dashed p-5 sm:p-6 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:border-emerald-500/70'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.csv,.txt,.tsv"
                onChange={(e) => {
                  handleAddFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <Upload className="w-7 h-7 mx-auto text-emerald-600 dark:text-emerald-400 mb-2" />
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                اسحب كشف الحضور والانصراف هنا أو انقر لاختيار الملفات
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                يدعم صور الكشف (JPG / PNG)، ملفات PDF متعددة الصفحات، وملفات CSV (حتى 8 ملفات).
              </p>
            </div>

            {queuedFiles.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {queuedFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white dark:bg-slate-900 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {file.name}
                      </span>
                      <span className="text-slate-400 font-mono tabular-nums shrink-0">
                        ({(file.size / 1024).toFixed(0)} KB)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveQueuedFile(idx)}
                      aria-label="إزالة الملف"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mergeWithExisting}
                  onChange={(e) => setMergeWithExisting(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                <span>دمج الكشف الجديد مع الأشهر المقروءة سابقاً دون تكرار التواريخ</span>
              </label>

              <button
                type="button"
                disabled={isAnalyzing || queuedFiles.length === 0}
                onClick={() => void handleAnalyzeQueuedFiles()}
                className="min-h-[42px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>{analyzeStatusText || 'جاري قراءة الكشف...'}</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>قراءة الكشف وحساب الأيام الفعلية</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Mode 2: Paste Table Text */}
        {inputMode === 'paste' && (
          <div className="space-y-3">
            <textarea
              rows={5}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={`الصق جدول أو أسطر كشف الحضور والانصراف هنا، مثال:\n2026-02-22  07:10  13:15  حاضر\n2026-02-25  —      —      العيد الوطني\n2026-02-24  07:15  —      حضور فقط`}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mergeWithExisting}
                  onChange={(e) => setMergeWithExisting(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                <span>دمج مع الأيام المقروءة سابقاً</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isAnalyzing || !pastedText.trim()}
                  onClick={() => void handleAnalyzePastedText(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>حساب فوري من النص</span>
                </button>
                <button
                  type="button"
                  disabled={isAnalyzing || !pastedText.trim()}
                  onClick={() => void handleAnalyzePastedText(true)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isAnalyzing ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <FileText className="w-4 h-4 shrink-0" />
                  )}
                  <span>تحليل متقدم للنص</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mode 3: Import Directly From App Saved Punches */}
        {inputMode === 'app_records' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
            <div className="space-y-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                احتساب الأيام الفعلية من سجل بصماتك المحفوظة بالتطبيق
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                يحتسب فقط أيام الأحد إلى الخميس التي تحتوي بصمتي الحضور والانصراف معاً، ويستبعد
                تلقائياً الجمعة والسبت والعطل الرسمية والبصمة الناقصة.
              </p>
            </div>
            <button
              type="button"
              onClick={handleImportFromAppRecords}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-4 h-4 shrink-0" />
              <span>استيراد سجل التطبيق</span>
            </button>
          </div>
        )}

        {/* Collapsible Kuwait Official Holidays & Custom Holiday Dates Bar */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <CalendarOff className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>
                تقويم العطل الرسمية للعاصمة (2024–2027) مفعّل تلقائياً
                {customHolidays.length > 0
                  ? ` · عطل مخصصة مضافة: ${customHolidays.length}`
                  : ''}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsHolidaysDrawerOpen((prev) => !prev)}
              className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>تخصيص عطل رسمية إضافية</span>
              {isHolidaysDrawerOpen ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>
          </div>

          {isHolidaysDrawerOpen && (
            <div className="space-y-3 pt-1">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                أضف أي يوم أو فترة عطلة رسمية إضافية (مثل عطلة الربيع أو يوم راحة بقرار مجلس
                الوزراء) ليُستبعد تلقائياً من الأيام الفعلية ولا يُحسب غياباً.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="date"
                  value={holidayStartDate}
                  onChange={(e) => setHolidayStartDate(e.target.value)}
                  aria-label="تاريخ بداية العطلة"
                  className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                />
                <input
                  type="date"
                  value={holidayEndDate}
                  onChange={(e) => setHolidayEndDate(e.target.value)}
                  aria-label="تاريخ نهاية العطلة (اختياري)"
                  className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={holidayLabel}
                  onChange={(e) => setHolidayLabel(e.target.value)}
                  placeholder="اسم العطلة (مثال: عطلة الربيع)"
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={handleAddCustomHoliday}
                  className="h-9 px-3 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>إضافة عطلة</span>
                </button>
              </div>

              {customHolidays.length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {customHolidays.map((h) => (
                    <div
                      key={h.id}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs bg-slate-50/60 dark:bg-slate-800/40"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {h.label}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {h.startDate === h.endDate
                            ? h.startDate
                            : `${h.startDate} → ${h.endDate}`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomHoliday(h.id)}
                        aria-label="حذف العطلة المخصصة"
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Feedback Notices & Errors */}
        {errorMsg && (
          <div
            role="alert"
            className="px-4 py-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/40 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="إغلاق التنبيه"
              className="p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {noticeMsg && !errorMsg && (
          <div
            role="status"
            className="px-4 py-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{noticeMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setNoticeMsg(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* ==================== Loading Skeleton While Reading Sheet ==================== */}
      {isAnalyzing && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2.5 text-sm font-bold text-slate-900 dark:text-white">
            <Loader2 className="w-4 h-4 text-emerald-600 animate-spin shrink-0" />
            <span>{analyzeStatusText || 'جاري تدقيق كشف الحضور والانصراف...'}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        </section>
      )}

      {/* ==================== Concise Executive Numeric Summary & Official Exports ==================== */}
      {days.length > 0 && !isAnalyzing && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5">
          {/* Focal Anchor: Net Actual Working Days + Direct Export Strip */}
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>{meta.employeeName || activeUser?.name || 'سجل الموظف'}</span>
                {meta.periodLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{meta.periodLabel}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  إجمالي السطور المقروءة: {summary.totalRows} يوماً
                </span>
              </div>

              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-4xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {summary.netActualDays}
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  يوماً فعلياً معتمداً
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  / نصاب {activeRule.shortLabel} ({activeRule.requiredDays} يوماً)
                </span>
              </div>

              <div
                className={`flex items-center gap-1.5 text-xs font-bold ${
                  eligibility.status === 'eligible'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : eligibility.status === 'borderline'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {eligibility.status === 'eligible' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : eligibility.status === 'borderline' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {eligibility.label} — {eligibility.detail}
                </span>
              </div>
            </div>

            {/* Direct Exports & Action Strip */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onApplyToCalculator && (
                <button
                  type="button"
                  onClick={handleApplyToExcellentCalculator}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4 shrink-0" />
                  <span>تطبيق على حاسبة الأعمال الممتازة</span>
                </button>
              )}

              <button
                type="button"
                disabled={isExportingPdf}
                onClick={() => void handleDownloadPdf()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <FileDown className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>تقرير PDF رسمي</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadActualDaysAuditCsv({
                    meta,
                    summary,
                    rule: activeRule,
                    activeUser,
                  })
                }
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                <span>Excel (CSV)</span>
              </button>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>واتساب</span>
              </a>

              <button
                type="button"
                onClick={handleClearAll}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>مسح</span>
              </button>
            </div>
          </div>

          {/* Stage / CSC Target Threshold Selector + Progress Bar */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                معيار النصاب الفعلي للمقارنة:
              </span>
              <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200">
                نسبة التغطية: {eligibility.pct}% · الالتزام: {summary.attendanceCompliancePct}%
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {ACTUAL_DAYS_TARGET_RULES.map((rule) => {
                const active = rule.id === targetRuleId;
                return (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => setTargetRuleId(rule.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{rule.shortLabel}</span>{' '}
                    <span className="font-mono tabular-nums opacity-75">
                      ({rule.requiredDays})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  eligibility.status === 'eligible'
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : eligibility.status === 'borderline'
                    ? 'bg-amber-500'
                    : 'bg-rose-600 dark:bg-rose-500'
                }`}
                style={{ width: `${eligibility.pct}%` }}
              />
            </div>
          </div>

          {/* 4-Column Unboxed Hairline KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 pt-4">
            <div className="py-2 sm:py-0 sm:px-4 first:pr-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                أيام الدوام الفعلية المحتسبة
              </div>
              <div className="text-xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {summary.countedActualDays}{' '}
                <span className="text-xs font-sans font-semibold">يوماً</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                الأحد – الخميس · حضور + انصراف
              </div>
            </div>

            <div className="py-2 sm:py-0 sm:px-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                الأيام المستبعدة تلقائياً
              </div>
              <div className="text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {summary.totalExcludedNonWorkingDays}{' '}
                <span className="text-xs font-sans font-semibold">يوماً</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                جمعة/سبت {summary.excludedWeekendDays} · رسمية{' '}
                {summary.excludedOfficialHolidayDays} · ناقصة {summary.excludedSinglePunchDays}
              </div>
            </div>

            <div className="py-2 sm:py-0 sm:px-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">الإجازات والغياب</div>
              <div
                className={`text-xl font-black font-mono tabular-nums mt-1 ${
                  summary.sickLeaveDays +
                    summary.unexcusedAbsenceDays +
                    summary.annualOrSpecialLeaveDays >
                  0
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {summary.sickLeaveDays +
                  summary.unexcusedAbsenceDays +
                  summary.annualOrSpecialLeaveDays}{' '}
                <span className="text-xs font-sans font-semibold">يوماً</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                مرضية {summary.sickLeaveDays} · غياب {summary.unexcusedAbsenceDays} · أخرى{' '}
                {summary.annualOrSpecialLeaveDays}
              </div>
            </div>

            <div className="py-2 sm:py-0 sm:px-4 last:pl-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                التأخير والتغيب الجزئي
              </div>
              <div className="text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {formatMinutesCompactAr(summary.totalPartialAbsenceMinutes)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                المعادل: {summary.partialAbsenceEquivalentDays} يوم (كل 7 س = يوم)
              </div>
            </div>
          </div>

          {/* Clean Unboxed Exclusion Verification Line */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            <span className="font-sans font-bold text-slate-800 dark:text-slate-200">
              تفصيل الاستبعاد الصارم:
            </span>
            <span>جمعة وسبت: {summary.excludedWeekendDays}</span>
            <span aria-hidden="true">·</span>
            <span>
              عطل رسمية (الكويت + الكشف + المخصصة): {summary.excludedOfficialHolidayDays}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-rose-700 dark:text-rose-400 font-semibold">
              بصمة ناقصة (مستبعدة نهائياً): {summary.excludedSinglePunchDays}
            </span>
          </div>

          {/* Optional Policy Controls */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={deductPartialAbsenceEquivalent}
                onChange={(e) => setDeductPartialAbsenceEquivalent(e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-600"
              />
              <span>خصم معادل أيام التغيب الجزئي ({summary.partialAbsenceEquivalentDays} يوم)</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={countMissionsWithoutPunchAsActual}
                onChange={(e) => setCountMissionsWithoutPunchAsActual(e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-600"
              />
              <span>احتساب المهام الرسمية والدورات (بدون بصمة) ضمن الأيام الفعلية</span>
            </label>
          </div>

          {meta.sheetSummaryNotes && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
              <strong className="text-slate-800 dark:text-slate-200">
                ملخص مطبوع في الكشف الأصلي:{' '}
              </strong>
              <span>{meta.sheetSummaryNotes}</span>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
