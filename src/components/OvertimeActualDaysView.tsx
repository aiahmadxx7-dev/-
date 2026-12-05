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
  Loader2,
  Plus,
  ClipboardPaste,
  RotateCcw,
  X,
  Check,
  Search,
  Pencil,
  CalendarPlus,
} from 'lucide-react';
import type { UserProfile } from '../types.ts';
import {
  AttendanceSheetMeta,
  ExtractedAttendanceDay,
  getArabicWeekdayFromDate,
  mergeExtractedAttendanceDays,
  normalizeSheetDateKey,
  parseAttendanceSheetCsvOrText,
  prepareFileForSheetUpload,
} from '../utils/attendanceSheetActualDays.ts';
import {
  EvaluatedOvertimeDay,
  buildOvertimeWhatsAppReport,
  clearOvertimeSession,
  computeOvertimeActualDaysSummary,
  downloadOvertimeAuditCsv,
  downloadOvertimeAuditPdf,
  evaluateOvertimeDay,
  loadSavedOvertimeSession,
  sanitizeManualPunchTime,
  saveOvertimeSession,
} from '../utils/overtimeActualDays.ts';
import { buildWhatsAppShareHref } from '../utils/appLinks.ts';

interface OvertimeActualDaysViewProps {
  activeUser?: UserProfile | null;
}

type IntakeMode = 'upload' | 'paste' | 'manual';
type TableFilter = 'all' | 'regular' | 'friday' | 'excluded';

const EMPTY_META: AttendanceSheetMeta = {
  employeeName: '',
  civilId: '',
  periodLabel: '',
  sourceDepartment: '',
  sheetSummaryNotes: '',
  sourceNames: [],
  analyzedAt: '',
};

export const OvertimeActualDaysView: React.FC<OvertimeActualDaysViewProps> = ({
  activeUser,
}) => {
  const initialSession = useMemo(
    () => loadSavedOvertimeSession(activeUser?.id),
    [activeUser?.id]
  );

  const [intakeMode, setIntakeMode] = useState<IntakeMode>('upload');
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

  // Manual row addition state
  const [manualDate, setManualDate] = useState('');
  const [manualCheckIn, setManualCheckIn] = useState('14:00');
  const [manualCheckOut, setManualCheckOut] = useState('18:00');
  const [manualNotes, setManualNotes] = useState('');

  // Table filter & inline edit state
  const [tableFilter, setTableFilter] = useState<TableFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editCheckIn, setEditCheckIn] = useState('');
  const [editCheckOut, setEditCheckOut] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Status & Export state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeStatusText, setAnalyzeStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync user switch cleanly
  useEffect(() => {
    const loaded = loadSavedOvertimeSession(activeUser?.id);
    setMeta(loaded?.meta || EMPTY_META);
    setDays(loaded?.days || []);
    setEditingRowId(null);
    setErrorMsg(null);
    setNoticeMsg(null);
  }, [activeUser?.id]);

  // Persist overtime session automatically (strictly isolated from official sheet session)
  useEffect(() => {
    if (days.length === 0 && !meta.analyzedAt) return;
    saveOvertimeSession(activeUser?.id, { meta, days });
  }, [activeUser?.id, meta, days]);

  const summary = useMemo(() => computeOvertimeActualDaysSummary(days), [days]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summary.evaluatedDays.filter((row) => {
      if (tableFilter === 'regular' && row.bucket !== 'regular') return false;
      if (tableFilter === 'friday' && row.bucket !== 'friday') return false;
      if (tableFilter === 'excluded' && row.bucket !== 'excluded') return false;

      if (!q) return true;
      const haystack = `${row.date} ${row.dayNameAr} ${row.checkIn} ${row.checkOut} ${row.verdictLabelAr} ${row.notes} ${row.statusText}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [summary.evaluatedDays, tableFilter, searchQuery]);

  const whatsappHref = useMemo(() => {
    const text = buildOvertimeWhatsAppReport({
      userName: activeUser?.name,
      meta,
      summary,
    });
    return buildWhatsAppShareHref(text);
  }, [activeUser?.name, meta, summary]);

  const handleAddFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    const incoming = Array.from(fileList);
    setQueuedFiles((prev) => [...prev, ...incoming].slice(0, 8));
  };

  const handleRemoveQueuedFile = (index: number) => {
    setQueuedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAnalyzeQueuedFiles = async () => {
    if (queuedFiles.length === 0) {
      setErrorMsg('يرجى اختيار ملف أو صورة لكشف الأعمال الإضافية أولاً.');
      return;
    }

    setErrorMsg(null);
    setNoticeMsg(null);
    setIsAnalyzing(true);

    try {
      const csvOrTxtFiles: File[] = [];
      const visualOrPdfFiles: File[] = [];

      for (const file of queuedFiles) {
        const lowerName = file.name.toLowerCase();
        if (
          lowerName.endsWith('.csv') ||
          lowerName.endsWith('.txt') ||
          lowerName.endsWith('.tsv') ||
          file.type.startsWith('text/')
        ) {
          csvOrTxtFiles.push(file);
        } else {
          visualOrPdfFiles.push(file);
        }
      }

      let collectedDays: ExtractedAttendanceDay[] = [];
      let nextMeta: AttendanceSheetMeta = {
        ...meta,
        employeeName: meta.employeeName || activeUser?.name || '',
        civilId: meta.civilId || activeUser?.civilId || '',
        sourceDepartment: meta.sourceDepartment || activeUser?.department || '',
      };
      const processedNames: string[] = [];

      // 1. Instant local parsing for CSV / TXT files
      for (const txtFile of csvOrTxtFiles) {
        setAnalyzeStatusText(`جاري قراءة الملف النصي: ${txtFile.name}`);
        const text = await txtFile.text();
        const parsed = parseAttendanceSheetCsvOrText(text);
        if (parsed.days.length > 0) {
          collectedDays = mergeExtractedAttendanceDays(collectedDays, parsed.days, false);
          if (parsed.periodLabel && !nextMeta.periodLabel) {
            nextMeta.periodLabel = parsed.periodLabel;
          }
          processedNames.push(txtFile.name);
        }
      }

      // 2. Multimodal Gemini parsing on server with mode: 'overtime'
      if (visualOrPdfFiles.length > 0) {
        setAnalyzeStatusText(
          `جاري قراءة كشف الأعمال الإضافية (${visualOrPdfFiles.length} ملف) مع رصد أيام الجمعة والسبت...`
        );
        const preparedFiles = await Promise.all(
          visualOrPdfFiles.map((f) => prepareFileForSheetUpload(f))
        );

        const res = await fetch('/api/attendance-sheet/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            files: preparedFiles,
            employeeName: activeUser?.name || '',
            stageHint: 'الأعمال الإضافية',
            mode: 'overtime',
          }),
        });

        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          throw new Error(
            data?.error ||
              'تعذر تحليل كشف الأعمال الإضافية. يرجى التأكد من وضوح الصورة أو استخدام ملف CSV / لصق النص.'
          );
        }

        if (Array.isArray(data.days) && data.days.length > 0) {
          collectedDays = mergeExtractedAttendanceDays(collectedDays, data.days, false);
        }
        nextMeta = {
          employeeName: data.employeeName || nextMeta.employeeName || activeUser?.name || '',
          civilId: data.civilId || nextMeta.civilId || activeUser?.civilId || '',
          periodLabel: data.periodLabel || nextMeta.periodLabel || '',
          sourceDepartment:
            data.sourceDepartment || nextMeta.sourceDepartment || activeUser?.department || '',
          sheetSummaryNotes: data.sheetSummaryNotes || nextMeta.sheetSummaryNotes || '',
          sourceNames: Array.from(
            new Set([
              ...(mergeWithExisting ? meta.sourceNames : []),
              ...processedNames,
              ...visualOrPdfFiles.map((f) => f.name),
            ])
          ),
          analyzedAt: new Date().toISOString(),
        };
      } else {
        nextMeta = {
          ...nextMeta,
          sourceNames: Array.from(
            new Set([...(mergeWithExisting ? meta.sourceNames : []), ...processedNames])
          ),
          analyzedAt: new Date().toISOString(),
        };
      }

      if (collectedDays.length === 0) {
        throw new Error(
          'لم يتم العثور على صفوف حضور وانصراف واضحة في الملفات المرفقة. يرجى التأكد من وضوح التواريخ وأوقات البصمة.'
        );
      }

      const merged = mergeExtractedAttendanceDays(days, collectedDays, !mergeWithExisting);
      const nextPeriod =
        nextMeta.periodLabel ||
        (merged.length > 1
          ? `من ${merged[0].date} إلى ${merged[merged.length - 1].date}`
          : merged[0]?.date || '');

      setDays(merged);
      setMeta({ ...nextMeta, periodLabel: nextPeriod });
      setQueuedFiles([]);

      const computed = computeOvertimeActualDaysSummary(merged);
      setNoticeMsg(
        `تمت قراءة ${collectedDays.length} يوماً بنجاح — الأيام العادية: ${computed.regularOvertimeDays} · خانة يوم الجمعة المستقلة: ${computed.fridayOvertimeDays}.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'حدث خطأ أثناء قراءة كشف الأعمال الإضافية.');
    } finally {
      setIsAnalyzing(false);
      setAnalyzeStatusText('');
    }
  };

  const handleParsePastedText = () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!pastedText.trim()) {
      setErrorMsg('يرجى لصق نص أو جدول كشف الأعمال الإضافية أولاً.');
      return;
    }

    const parsed = parseAttendanceSheetCsvOrText(pastedText);
    if (parsed.days.length === 0) {
      setErrorMsg(
        'لم يتم التعرف على تواريخ بصمات في النص الملصق. تأكد من احتواء كل سطر على تاريخ (مثل 2026-03-06) ووقتي الحضور والانصراف.'
      );
      return;
    }

    const merged = mergeExtractedAttendanceDays(days, parsed.days, !mergeWithExisting);
    const nextPeriod =
      parsed.periodLabel ||
      (merged.length > 1
        ? `من ${merged[0].date} إلى ${merged[merged.length - 1].date}`
        : merged[0]?.date || '');

    setDays(merged);
    setMeta((prev) => ({
      ...prev,
      employeeName: prev.employeeName || activeUser?.name || '',
      civilId: prev.civilId || activeUser?.civilId || '',
      sourceDepartment: prev.sourceDepartment || activeUser?.department || '',
      periodLabel: nextPeriod,
      sourceNames: Array.from(
        new Set([...(mergeWithExisting ? prev.sourceNames : []), 'لصق نص مباشر'])
      ),
      analyzedAt: new Date().toISOString(),
    }));
    setPastedText('');

    const computed = computeOvertimeActualDaysSummary(merged);
    setNoticeMsg(
      `تم استخراج ${parsed.days.length} يوماً — الأيام العادية: ${computed.regularOvertimeDays} · خانة يوم الجمعة: ${computed.fridayOvertimeDays}.`
    );
  };

  const handleAddManualDay = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);

    const normDate = normalizeSheetDateKey(manualDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(normDate)) {
      setErrorMsg('يرجى اختيار تاريخ صحيح لإضافة يوم العمل الإضافي.');
      return;
    }

    const cleanIn = sanitizeManualPunchTime(manualCheckIn);
    const cleanOut = sanitizeManualPunchTime(manualCheckOut);
    const weekday = getArabicWeekdayFromDate(normDate);

    const newRow: ExtractedAttendanceDay = {
      id: `manual_ot_${Date.now()}_${normDate}`,
      date: normDate,
      dayNameAr: weekday,
      checkIn: cleanIn,
      presenceTime: '',
      checkOut: cleanOut,
      category: cleanIn && cleanOut ? 'actual_work' : 'incomplete_punch',
      statusText: 'إدخال يدوي (أعمال إضافية)',
      lateMinutes: 0,
      earlyLeaveMinutes: 0,
      notes: manualNotes.trim(),
    };

    const merged = mergeExtractedAttendanceDays(days, [newRow], false);
    const nextPeriod =
      merged.length > 1
        ? `من ${merged[0].date} إلى ${merged[merged.length - 1].date}`
        : merged[0]?.date || '';

    setDays(merged);
    setMeta((prev) => ({
      ...prev,
      employeeName: prev.employeeName || activeUser?.name || '',
      civilId: prev.civilId || activeUser?.civilId || '',
      sourceDepartment: prev.sourceDepartment || activeUser?.department || '',
      periodLabel: nextPeriod,
      analyzedAt: new Date().toISOString(),
    }));
    setManualDate('');
    setManualNotes('');

    const evaluatedNew = evaluateOvertimeDay(newRow);
    setNoticeMsg(
      evaluatedNew.verdict === 'counted_friday'
        ? `تمت إضافة يوم الجمعة (${normDate} · المدة ${evaluatedNew.durationLabelAr}) إلى خانة يوم الجمعة المستقلة.`
        : evaluatedNew.verdict === 'counted_regular'
        ? `تمت إضافة يوم ${weekday} (${normDate} · المدة ${evaluatedNew.durationLabelAr}) إلى خانة الأيام العادية.`
        : evaluatedNew.verdict === 'excluded_under_two_hours'
        ? `تم تسجيل التاريخ (${normDate}) في المستبعدات لأن المدة بين البصمتين (${evaluatedNew.durationLabelAr}) أقل من ساعتين.`
        : `تم تسجيل التاريخ (${normDate}) في المستبعدات لعدم اكتمال بصمتي الحضور والانصراف.`
    );
  };

  const handleStartEditRow = (row: EvaluatedOvertimeDay) => {
    setEditingRowId(row.id);
    setEditCheckIn(row.checkIn || '');
    setEditCheckOut(row.checkOut || '');
    setEditNotes(row.notes || '');
  };

  const handleSaveEditRow = (rowId: string) => {
    const cleanIn = sanitizeManualPunchTime(editCheckIn);
    const cleanOut = sanitizeManualPunchTime(editCheckOut);
    setDays((prev) =>
      prev.map((d) =>
        d.id === rowId
          ? {
              ...d,
              checkIn: cleanIn,
              checkOut: cleanOut,
              notes: editNotes.trim(),
              category: cleanIn && cleanOut ? 'actual_work' : 'incomplete_punch',
            }
          : d
      )
    );
    setEditingRowId(null);
    setNoticeMsg('تم تحديث أوقات البصمة وإعادة احتساب الأيام العادية وخانة الجمعة تلقائياً.');
  };

  const handleDeleteRow = (rowId: string) => {
    setDays((prev) => prev.filter((d) => d.id !== rowId));
    if (editingRowId === rowId) setEditingRowId(null);
  };

  const handleClearSession = () => {
    clearOvertimeSession(activeUser?.id);
    setDays([]);
    setMeta(EMPTY_META);
    setQueuedFiles([]);
    setPastedText('');
    setEditingRowId(null);
    setSearchQuery('');
    setTableFilter('all');
    setErrorMsg(null);
    setNoticeMsg('تم مسح جلسة كشف الأعمال الإضافية بنجاح.');
  };

  const handleExportPdf = async () => {
    if (days.length === 0) return;
    setIsExportingPdf(true);
    setErrorMsg(null);
    try {
      await downloadOvertimeAuditPdf({ meta, summary, activeUser });
    } catch {
      setErrorMsg('تعذر تصدير ملف PDF حالياً. يمكنك استخدام تصدير CSV أو المحاولة مرة أخرى.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6 pb-8" dir="rtl">
      {/* Page Header — Clean Executive Hierarchy, Single-Elevation Surface */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              قسم مستقل لتدقيق التكليف الإضافي
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              شرط ساعتين فأكثر من بصمة لبصمة
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              الجمعة بخانة مستقلة
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
              حساب الأيام الفعلية للأعمال الإضافية
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              اقرأ كشف الحضور والانصراف للأعمال الإضافية لفرز الأيام المكتملة تلقائياً: يُحتسب اليوم فقط
              عند وجود بصمتي حضور وانصراف بمدة <strong>ساعتين فأكثر من بصمة لبصمة</strong>، وفي حال كانت
              المدة أقل من ساعتين لا تُحتسب البصمة. تُحسب أيام الأحد إلى الخميس والسبت ضمن الأيام العادية،
              ويُفصل يوم الجمعة في خانة مستقلة تماماً.
            </p>
          </div>

          {days.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                <span>تصدير PDF رسمي</span>
              </button>

              <button
                type="button"
                onClick={() => downloadOvertimeAuditCsv({ meta, summary, activeUser })}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>تصدير Excel CSV</span>
              </button>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>مشاركة واتساب</span>
              </a>

              <button
                type="button"
                onClick={handleClearSession}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>مسح الكشف</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Primary Focal Anchor: Two Completely Independent Result Boxes (Regular vs Dedicated Friday) */}
      <section aria-label="نتائج حساب الأيام الفعلية للأعمال الإضافية">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
          {/* Box 1: Regular Overtime Days (Sun–Thu + Saturday) */}
          <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  الخانة الأولى · الأيام العادية
                </p>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                  الأيام الفعلية العادية (الأحد – الخميس + السبت)
                </h2>
              </div>
              <CheckCircle2
                className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            </div>

            <div className="flex items-baseline gap-2.5 py-2 border-y border-slate-100 dark:border-slate-800">
              <span className="text-4xl sm:text-5xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 tracking-tight">
                {summary.regularOvertimeDays}
              </span>
              <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                يوماً فعلياً عادياً
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>تشمل الأحد–الخميس والسبت ببصمتي حضور وانصراف (ساعتين فأكثر من بصمة لبصمة)</span>
              {summary.saturdayIncludedInRegularDays > 0 && (
                <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                  منها {summary.saturdayIncludedInRegularDays} يوم سبت
                </span>
              )}
            </div>
          </div>

          {/* Box 2: Completely Independent Friday Box */}
          <div className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-800/70 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-400">
                  الخانة الخاصة · يوم الجمعة مستقل تماماً
                </p>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                  خانة يوم الجمعة المستقلة
                </h2>
              </div>
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0">
                مستقلة عن العادي
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 py-2 border-y border-amber-200/70 dark:border-amber-900/50">
              <span className="text-4xl sm:text-5xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 tracking-tight">
                {summary.fridayOvertimeDays}
              </span>
              <span className="text-sm font-semibold text-amber-900/80 dark:text-amber-300/90">
                يوم جمعة مستقل
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900/80 dark:text-amber-300/80">
              <span>تُحتسب أيام الجمعة المكتملة (ساعتين فأكثر من بصمة لبصمة) وحدها ولا تُضاف للعادي</span>
            </div>
          </div>
        </div>

        {/* Quiet Unboxed Audit Strip */}
        <div className="mt-3 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              إجمالي الصفوف المقروءة:{' '}
              <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {summary.totalRows}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              مستبعد (أقل من ساعتين):{' '}
              <strong className="font-mono tabular-nums text-rose-700 dark:text-rose-400">
                {summary.excludedUnderTwoHoursDays}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              مستبعد (بصمة واحدة ناقصة):{' '}
              <strong className="font-mono tabular-nums text-rose-700 dark:text-rose-400">
                {summary.excludedIncompletePunchDays}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              مستبعد (بدون بصمة):{' '}
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {summary.excludedNoPunchDays}
              </strong>
            </span>
          </div>

          {(meta.periodLabel || meta.employeeName) && (
            <div className="flex flex-wrap items-center gap-x-2 text-slate-500 dark:text-slate-400">
              {meta.employeeName && <span>{meta.employeeName}</span>}
              {meta.employeeName && meta.periodLabel && <span aria-hidden="true">·</span>}
              {meta.periodLabel && <span className="font-mono tabular-nums">{meta.periodLabel}</span>}
            </div>
          )}
        </div>
      </section>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 p-4 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 text-sm"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-600 dark:text-rose-400 hover:opacity-75 p-0.5 cursor-pointer"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {noticeMsg && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 text-sm"
        >
          <div className="flex items-start gap-2.5">
            <Check className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{noticeMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            className="text-emerald-700 dark:text-emerald-400 hover:opacity-75 p-0.5 cursor-pointer"
            aria-label="إغلاق الإشعار"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Intake Workspace: Upload / Paste / Manual Entry */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              قراءة كشف الحضور والانصراف للأعمال الإضافية
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ارفع صور أو PDF أو CSV للكشف، أو الصق جدول الحضور مباشرة، أو أضف يوماً يدوياً.
            </p>
          </div>

          {/* Interactive Segmented Mode Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setIntakeMode('upload')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                intakeMode === 'upload'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>رفع كشف</span>
            </button>
            <button
              type="button"
              onClick={() => setIntakeMode('paste')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                intakeMode === 'paste'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>لصق نص</span>
            </button>
            <button
              type="button"
              onClick={() => setIntakeMode('manual')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                intakeMode === 'manual'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>إضافة يوم</span>
            </button>
          </div>
        </div>

        {intakeMode === 'upload' && (
          <div className="space-y-4">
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
              className={`border border-dashed rounded-xl p-6 sm:p-8 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/20'
                  : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-slate-50/70 dark:bg-slate-950/40'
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
              <Upload className="w-7 h-7 mx-auto text-slate-500 dark:text-slate-400 mb-2.5" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                اسحب كشف الأعمال الإضافية هنا أو انقر لاختيار الملفات
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                يدعم صور الكشف (JPG / PNG)، ملفات PDF متعددة الصفحات، وملفات CSV / TXT (حتى 8 ملفات)
              </p>
            </div>

            {queuedFiles.length > 0 && (
              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span className="font-semibold">
                    الملفات الجاهزة للقراءة ({queuedFiles.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setQueuedFiles([])}
                    className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    إزالة الكل
                  </button>
                </div>

                <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {queuedFiles.map((file, idx) => (
                    <li
                      key={`${file.name}_${idx}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs bg-white dark:bg-slate-900"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {file.name}
                        </span>
                        <span className="text-slate-400 font-mono tabular-nums shrink-0">
                          {(file.size / 1024).toFixed(0)} KB
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveQueuedFile(idx)}
                        className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 p-1 cursor-pointer"
                        aria-label={`إزالة ${file.name}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mergeWithExisting}
                  onChange={(e) => setMergeWithExisting(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500"
                />
                <span>دمج الكشف الجديد مع الأيام المقروءة سابقاً (مع منع تكرار نفس التاريخ)</span>
              </label>

              <button
                type="button"
                onClick={handleAnalyzeQueuedFiles}
                disabled={isAnalyzing || queuedFiles.length === 0}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold theme-brand-btn text-white disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{analyzeStatusText || 'جاري قراءة الكشف...'}</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>قراءة وحساب الأيام الإضافية</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {intakeMode === 'paste' && (
          <div className="space-y-3">
            <textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              rows={5}
              placeholder={`مثال للصق نص أو جدول كشف الأعمال الإضافية:\n2026-03-05  14:00  18:00\n2026-03-06  14:00  18:00\n2026-03-07  10:00  14:00`}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-3 text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              dir="ltr"
            />
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mergeWithExisting}
                  onChange={(e) => setMergeWithExisting(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500"
                />
                <span>دمج مع الجدول الحالي دون استبداله</span>
              </label>

              <button
                type="button"
                onClick={handleParsePastedText}
                disabled={!pastedText.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold theme-brand-btn text-white disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ClipboardPaste className="w-4 h-4" />
                <span>قراءة النص وفرز الجمعة فوراً</span>
              </button>
            </div>
          </div>
        )}

        {intakeMode === 'manual' && (
          <form onSubmit={handleAddManualDay} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  التاريخ
                </label>
                <input
                  type="date"
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  وقت الحضور
                </label>
                <input
                  type="time"
                  value={manualCheckIn}
                  onChange={(e) => setManualCheckIn(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  وقت الانصراف
                </label>
                <input
                  type="time"
                  value={manualCheckOut}
                  onChange={(e) => setManualCheckOut(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  ملاحظة (اختياري)
                </label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="مثل: لجنة أو كنترول"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                يُحتسب اليوم فقط إذا كانت المدة بين الحضور والانصراف ساعتين فأكثر؛ وإن كان يوم جمعة يُضاف تلقائياً لخانة الجمعة المستقلة.
              </p>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold theme-brand-btn text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة اليوم للجدول</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Audit & Verification Table (Dedicated Regular vs Friday Columns) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              جدول تدقيق أيام الأعمال الإضافية
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              مراجعة تفصيلية لكل يوم مع عمود مستقل لخانة يوم الجمعة وإمكانية تصحيح أي وقت بصمة مباشرة.
            </p>
          </div>

          {days.length > 0 && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {/* Filter Segmented Control */}
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-x-auto">
                {(
                  [
                    { id: 'all', label: `الكل (${summary.totalRows})` },
                    { id: 'regular', label: `الأيام العادية (${summary.regularOvertimeDays})` },
                    { id: 'friday', label: `الجمعة فقط (${summary.fridayOvertimeDays})` },
                    { id: 'excluded', label: `المستبعدة (${summary.totalExcludedDays})` },
                  ] as Array<{ id: TableFilter; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTableFilter(item.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tableFilter === item.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Search Input */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث بالتاريخ أو اليوم..."
                  className="w-full sm:w-44 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pr-8 pl-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            </div>
          )}
        </div>

        {days.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2.5">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              لم يتم تحميل كشف أعمال إضافية بعد
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              ارفع صورة أو ملف PDF أو CSV لكشف الحضور والانصراف بالأعلى، أو الصق بيانات الكشف،
              ليظهر هنا جدول التدقيق مقسماً بين خانة الأيام العادية وخانة يوم الجمعة المستقلة.
            </p>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            لا توجد صفوف مطابقة للتصفية أو البحث الحالي.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">التاريخ</th>
                  <th className="py-3 px-4 whitespace-nowrap">اليوم</th>
                  <th className="py-3 px-4 whitespace-nowrap">الحضور</th>
                  <th className="py-3 px-4 whitespace-nowrap">الانصراف</th>
                  <th className="py-3 px-4 whitespace-nowrap text-center">المدة</th>
                  <th className="py-3 px-4 whitespace-nowrap text-center">الأيام العادية</th>
                  <th className="py-3 px-4 whitespace-nowrap text-center text-amber-800 dark:text-amber-400">
                    خانة يوم الجمعة
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">نتيجة التدقيق</th>
                  <th className="py-3 px-4 whitespace-nowrap text-left">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
                {filteredRows.map((row) => {
                  const isEditing = editingRowId === row.id;
                  const rowTint =
                    row.verdict === 'counted_friday'
                      ? 'bg-amber-50/40 dark:bg-amber-950/15'
                      : row.bucket === 'excluded'
                      ? 'bg-slate-50/60 dark:bg-slate-950/30'
                      : 'bg-white dark:bg-slate-900';

                  return (
                    <tr
                      key={row.id}
                      className={`${rowTint} hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors`}
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {row.date}
                      </td>
                      <td
                        className={`py-3 px-4 whitespace-nowrap font-semibold ${
                          row.isFriday
                            ? 'text-amber-800 dark:text-amber-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {row.dayNameAr || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editCheckIn}
                            onChange={(e) => setEditCheckIn(e.target.value)}
                            placeholder="14:00"
                            dir="ltr"
                            className="w-20 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-mono text-slate-900 dark:text-slate-100"
                          />
                        ) : (
                          <span
                            className={
                              row.hasCheckIn
                                ? 'text-slate-900 dark:text-slate-100'
                                : 'text-rose-600 dark:text-rose-400'
                            }
                          >
                            {row.checkIn || '—'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editCheckOut}
                            onChange={(e) => setEditCheckOut(e.target.value)}
                            placeholder="18:00"
                            dir="ltr"
                            className="w-20 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-mono text-slate-900 dark:text-slate-100"
                          />
                        ) : (
                          <span
                            className={
                              row.hasCheckOut
                                ? 'text-slate-900 dark:text-slate-100'
                                : 'text-rose-600 dark:text-rose-400'
                            }
                          >
                            {row.checkOut || '—'}
                          </span>
                        )}
                      </td>

                      {/* Elapsed Duration from Check-in to Check-out */}
                      <td className="py-3 px-4 text-center whitespace-nowrap font-mono tabular-nums text-xs">
                        {row.durationMinutes !== null ? (
                          <span
                            className={
                              row.meetsMinTwoHours
                                ? 'font-bold text-emerald-700 dark:text-emerald-400'
                                : 'font-bold text-rose-600 dark:text-rose-400'
                            }
                            title={
                              row.meetsMinTwoHours
                                ? 'استوفى شرط ساعتين فأكثر من بصمة لبصمة'
                                : 'أقل من ساعتين — لا تُحتسب البصمة'
                            }
                          >
                            {row.durationLabelAr}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        )}
                      </td>

                      {/* Dedicated Regular Overtime Column */}
                      <td className="py-3 px-4 text-center whitespace-nowrap font-mono tabular-nums">
                        {row.verdict === 'counted_regular' ? (
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            {row.regularColumnMark}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        )}
                      </td>

                      {/* Dedicated Independent Friday Column */}
                      <td className="py-3 px-4 text-center whitespace-nowrap font-mono tabular-nums">
                        {row.verdict === 'counted_friday' ? (
                          <span className="font-bold text-amber-800 dark:text-amber-400">
                            {row.fridayColumnMark}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 min-w-[200px]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="ملاحظات..."
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                          />
                        ) : (
                          <div>
                            <span
                              className={
                                row.verdict === 'counted_friday'
                                  ? 'text-amber-800 dark:text-amber-300 font-medium'
                                  : row.verdict === 'counted_regular'
                                  ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                  : 'text-rose-700 dark:text-rose-400'
                              }
                            >
                              {row.verdictLabelAr}
                            </span>
                            {row.notes && (
                              <span className="text-slate-500 dark:text-slate-400 mr-1.5">
                                · {row.notes}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-left">
                        <div className="inline-flex items-center gap-1">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSaveEditRow(row.id)}
                                className="p-1.5 rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                                aria-label="حفظ التعديل"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingRowId(null)}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                aria-label="إلغاء التعديل"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStartEditRow(row)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                aria-label={`تعديل صف ${row.date}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRow(row.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                aria-label={`حذف صف ${row.date}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
