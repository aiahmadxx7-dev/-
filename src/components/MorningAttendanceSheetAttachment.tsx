/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ImagePlus,
  ZoomIn,
  Upload,
  Trash2,
  Loader2,
  CheckCircle2,
  ScanText,
  Check,
  Pencil,
  AlertTriangle,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  MorningSheetScope,
  MorningSheetAttachment,
  MorningSheetReadResult,
  compressAttendanceSheetImage,
  getTodayMorningSheetAttachment,
  saveTodayMorningSheetAttachment,
  removeTodayMorningSheetAttachment,
  readMorningCheckInFromSheetImage,
  MORNING_SHEET_UPDATED_EVENT,
} from '../utils/attendanceSheetPhoto.ts';
import {
  syncTodayCheckInSheetAttachment,
  syncTodayTeacherCheckInSheetAttachment,
} from '../utils/storage.ts';
import { formatTimeHHMM12Ar } from '../utils/flexibleWorkHours.ts';
import { ProfessionalImageViewer } from './ProfessionalImageViewer.tsx';

export interface MorningReadSchedulePreview {
  time12Ar: string;
  presenceLabel: string;
  presenceIsExempt?: boolean;
  departureLabel: string;
  statusLabel?: string;
  statusTone?: 'emerald' | 'amber';
}

interface MorningAttendanceSheetAttachmentProps {
  scope: MorningSheetScope;
  userId: string;
  userName: string;
  contextLabel: string;
  recordImageUrl?: string;
  recordImageName?: string;
  recordAttachedAt?: string;
  computeSchedulePreview?: (time24: string) => MorningReadSchedulePreview;
  onApplyCheckInTime?: (
    time24: string,
    meta?: { dateDetected?: string; sourceLabel?: string }
  ) => void;
  onEditExtractedTime?: (time24?: string) => void;
  onFeedback?: (message: string, tone: 'success' | 'warning') => void;
  onAttachmentChange?: (attachment: MorningSheetAttachment | null) => void;
}

function formatAttachedTimeAr(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('ar-KW', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

export const MorningAttendanceSheetAttachment: React.FC<
  MorningAttendanceSheetAttachmentProps
> = ({
  scope,
  userId,
  userName,
  contextLabel,
  recordImageUrl,
  recordImageName,
  recordAttachedAt,
  computeSchedulePreview,
  onApplyCheckInTime,
  onEditExtractedTime,
  onFeedback,
  onAttachmentChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const readAbortRef = useRef<AbortController | null>(null);

  const [attachment, setAttachment] = useState<MorningSheetAttachment | null>(() =>
    getTodayMorningSheetAttachment(scope, userId)
  );
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isViewerOpen, setIsViewerOpen] = useState<boolean>(false);

  // Automatic Morning Check-In Reading State
  const [isReading, setIsReading] = useState<boolean>(false);
  const [readResult, setReadResult] = useState<MorningSheetReadResult | null>(null);
  const [selectedCandidateTime24, setSelectedCandidateTime24] = useState<string>('');
  const [selectedCandidateDate, setSelectedCandidateDate] = useState<string>('');
  const [readError, setReadError] = useState<string | null>(null);
  const [isPreviewDismissed, setIsPreviewDismissed] = useState<boolean>(false);

  // Sync with storage across user/scope changes or external updates
  useEffect(() => {
    const load = () => {
      const stored = getTodayMorningSheetAttachment(scope, userId);
      setAttachment(stored);
    };
    load();

    if (typeof window === 'undefined') return;
    window.addEventListener(MORNING_SHEET_UPDATED_EVENT, load);
    return () => window.removeEventListener(MORNING_SHEET_UPDATED_EVENT, load);
  }, [scope, userId]);

  // Abort any in-flight reading request on unmount
  useEffect(() => {
    return () => {
      readAbortRef.current?.abort();
    };
  }, []);

  const effectiveImageUrl = attachment?.imageUrl || recordImageUrl || '';
  const effectiveFileName =
    attachment?.fileName || recordImageName || 'صورة كشف الحضور الصباحي';
  const effectiveAttachedAt = attachment?.attachedAt || recordAttachedAt;
  const attachedTimeLabel = formatAttachedTimeAr(effectiveAttachedAt);

  const syncRecordAttachment = (
    next: { imageUrl: string; fileName: string; attachedAt: string } | null
  ) => {
    if (scope === 'hq') {
      syncTodayCheckInSheetAttachment(userId, next);
    } else {
      syncTodayTeacherCheckInSheetAttachment(userId, next);
    }
  };

  const runAutoReadImage = async (imageDataUrl: string, fileName: string) => {
    if (!imageDataUrl) return;
    readAbortRef.current?.abort();
    const controller = new AbortController();
    readAbortRef.current = controller;

    setIsReading(true);
    setReadError(null);
    setReadResult(null);
    setSelectedCandidateTime24('');
    setSelectedCandidateDate('');
    setIsPreviewDismissed(false);

    try {
      const result = await readMorningCheckInFromSheetImage({
        imageDataUrl,
        fileName,
        employeeName: userName,
        scope,
        stageLabel: contextLabel,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      setReadResult(result);
      if (result.found && result.checkInTime24) {
        setSelectedCandidateTime24(result.checkInTime24);
        setSelectedCandidateDate(result.dateDetected || '');
      } else {
        setReadError(
          result.note ||
            'لم يتم العثور على وقت حضور صباحي واضح في الصورة. يمكنك اختيار صورة أوضح أو إدخال الوقت يدوياً.'
        );
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      const msg =
        err instanceof Error
          ? err.message
          : 'تعذر قراءة صورة كشف الحضور حالياً. يرجى المحاولة مجدداً.';
      setReadError(msg);
    } finally {
      if (!controller.signal.aborted) {
        setIsReading(false);
      }
    }
  };

  const handleSelectedFile = async (file: File | null | undefined) => {
    if (!file) return;
    setIsProcessing(true);
    try {
      const compressed = await compressAttendanceSheetImage(file);
      const res = saveTodayMorningSheetAttachment(scope, userId, compressed);
      if (!res.ok || !res.attachment) {
        onFeedback?.(
          res.error || 'تعذر حفظ صورة كشف الحضور في مساحة التخزين المحلية.',
          'warning'
        );
        return;
      }

      setAttachment(res.attachment);
      syncRecordAttachment({
        imageUrl: res.attachment.imageUrl,
        fileName: res.attachment.fileName,
        attachedAt: res.attachment.attachedAt,
      });
      onAttachmentChange?.(res.attachment);
      onFeedback?.(
        'تم إرفاق صورة كشف الحضور ✓ — جاري قراءة وقت الحضور الصباحي تلقائياً...',
        'success'
      );

      // Immediately auto-read morning check-in time from the attached photo
      void runAutoReadImage(res.attachment.imageUrl, res.attachment.fileName);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'تعذر قراءة الصورة المختارة؛ يرجى المحاولة مرة أخرى.';
      onFeedback?.(msg, 'warning');
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemove = () => {
    readAbortRef.current?.abort();
    setIsReading(false);
    setReadResult(null);
    setReadError(null);
    setSelectedCandidateTime24('');
    setSelectedCandidateDate('');
    setIsPreviewDismissed(false);

    removeTodayMorningSheetAttachment(scope, userId);
    syncRecordAttachment(null);
    setAttachment(null);
    setIsViewerOpen(false);
    onAttachmentChange?.(null);
    onFeedback?.('تم إزالة صورة كشف الحضور الصباحي.', 'warning');
  };

  const handleOpenPicker = () => {
    if (isProcessing) return;
    fileInputRef.current?.click();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      void handleSelectedFile(file);
    }
  };

  const activeTime24 = selectedCandidateTime24 || readResult?.checkInTime24 || '';

  const schedulePreview = useMemo<MorningReadSchedulePreview | null>(() => {
    if (!activeTime24) return null;
    if (computeSchedulePreview) {
      return computeSchedulePreview(activeTime24);
    }
    return {
      time12Ar: formatTimeHHMM12Ar(activeTime24),
      presenceLabel: 'يُحسب تلقائياً',
      departureLabel: 'يُحسب تلقائياً',
    };
  }, [activeTime24, computeSchedulePreview]);

  const handleConfirmExtractedTime = () => {
    if (!activeTime24) return;
    onApplyCheckInTime?.(activeTime24, {
      dateDetected: selectedCandidateDate || readResult?.dateDetected,
      sourceLabel: readResult?.sourceLabel,
    });
    setIsPreviewDismissed(true);
  };

  const handleEditInCard = () => {
    onEditExtractedTime?.(activeTime24 || undefined);
    setIsPreviewDismissed(true);
  };

  const todayDateAr = new Date().toLocaleDateString('ar-KW', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const showReadBanner =
    Boolean(effectiveImageUrl) &&
    !isPreviewDismissed &&
    (isReading || Boolean(readError) || Boolean(readResult?.found && activeTime24));

  return (
    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        aria-label="اختيار صورة كشف الحضور الصباحي"
        onChange={(e) => void handleSelectedFile(e.target.files?.[0])}
        className="hidden"
      />

      {effectiveImageUrl ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-xl border p-2 transition-colors ${
            isDragging
              ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30'
              : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-950/40'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsViewerOpen(true)}
              title="تكبير ومعاينة صورة كشف الحضور"
              aria-label="تكبير ومعاينة صورة كشف الحضور"
              className="relative w-14 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white shrink-0 group cursor-zoom-in"
            >
              <img
                src={effectiveImageUrl}
                alt="صورة كشف الحضور الصباحي المرفقة"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
              />
              <span className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/35 transition-colors flex items-center justify-center">
                <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
              </span>
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">صورة كشف الحضور مرفقة</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {effectiveFileName}
              </div>
              {attachedTimeLabel && (
                <div className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  أُرفقت {attachedTimeLabel}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void runAutoReadImage(effectiveImageUrl, effectiveFileName)}
                disabled={isReading || isProcessing}
                title="قراءة وقت الحضور من الصورة"
                aria-label="قراءة وقت الحضور من الصورة"
                className="min-h-[30px] w-7 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                {isReading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ScanText className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsViewerOpen(true)}
                title="معاينة وتكبير"
                aria-label="معاينة وتكبير صورة كشف الحضور"
                className="min-h-[30px] w-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleOpenPicker}
                disabled={isProcessing}
                title="تغيير الصورة"
                aria-label="تغيير صورة كشف الحضور"
                className="min-h-[30px] w-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleRemove}
                title="إزالة المرفق"
                aria-label="إزالة صورة كشف الحضور"
                className="min-h-[30px] w-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-rose-300 dark:hover:border-rose-800 hover:text-rose-600 dark:hover:text-rose-400 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleOpenPicker}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          disabled={isProcessing}
          className={`w-full min-h-[42px] px-3 py-2 rounded-xl border border-dashed text-right flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
            isDragging
              ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
              : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 hover:bg-slate-100/70 dark:bg-slate-950/30 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {isProcessing ? (
              <Loader2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-spin shrink-0" />
            ) : (
              <ImagePlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">
                {isProcessing
                  ? 'جاري تجهيز وحفظ الصورة...'
                  : 'إرفاق وقراءة صورة كشف الحضور'}
              </div>
            </div>
          </div>
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            قراءة تلقائية
          </span>
        </button>
      )}

      {/* Automatic Morning Check-In Reading & 1-Click Confirmation Panel */}
      {showReadBanner && (
        <div
          role="status"
          className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
            isReading
              ? 'border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70'
              : readError
              ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/25'
              : 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/20'
          }`}
        >
          {isReading ? (
            <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200">
              <Loader2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-spin shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold">جاري قراءة وقت الحضور الصباحي من الصورة...</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  يتم استخراج وقت الدخول وحساب التواجد والانصراف تلقائياً
                </div>
              </div>
            </div>
          ) : readError ? (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                    {readError}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPreviewDismissed(true)}
                  aria-label="إغلاق التنبيه"
                  className="p-1 rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-200/40 dark:hover:bg-amber-900/40 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void runAutoReadImage(effectiveImageUrl, effectiveFileName)}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3 shrink-0" />
                  <span>إعادة القراءة</span>
                </button>
                {onEditExtractedTime && (
                  <button
                    type="button"
                    onClick={handleEditInCard}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="w-3 h-3 shrink-0" />
                    <span>إدخال يدوي</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            schedulePreview && (
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                      <ScanText className="w-3.5 h-3.5 shrink-0" />
                      <span>تمت قراءة الحضور من الكشف</span>
                    </div>
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-1">
                      <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {schedulePreview.time12Ar}
                      </span>
                      {(readResult?.sourceLabel || selectedCandidateDate) && (
                        <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                          {[readResult?.sourceLabel, selectedCandidateDate]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPreviewDismissed(true)}
                    title="إخفاء المعاينة"
                    aria-label="إخفاء معاينة القراءة"
                    className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Multi-day candidate selector when sheet contains several rows */}
                {readResult && readResult.candidates.length > 1 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      أيام متعددة في الكشف — اختر الصف المطلوب:
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {readResult.candidates.map((cand, idx) => {
                        const isSelected =
                          cand.time24 === activeTime24 &&
                          (cand.date || '') === (selectedCandidateDate || '');
                        return (
                          <button
                            key={`${cand.date}_${cand.time24}_${idx}`}
                            type="button"
                            onClick={() => {
                              setSelectedCandidateTime24(cand.time24);
                              setSelectedCandidateDate(cand.date || '');
                            }}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'border-emerald-500 bg-emerald-600 text-white'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            {cand.label ? `${cand.label} · ` : ''}
                            {formatTimeHHMM12Ar(cand.time24)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Auto-calculated Presence & Departure Preview */}
                <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-900/60 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="min-w-0">
                    <span className="text-slate-500 dark:text-slate-400 block">
                      بصمة التواجد (+2:01)
                    </span>
                    <span
                      className={`font-mono tabular-nums font-bold block truncate ${
                        schedulePreview.presenceIsExempt
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {schedulePreview.presenceLabel}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-slate-500 dark:text-slate-400 block">
                      الانصراف الرسمي
                    </span>
                    <span className="font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 block truncate">
                      {schedulePreview.departureLabel}
                    </span>
                  </div>
                </div>

                {(schedulePreview.statusLabel || readResult?.confidence === 'low') && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    {schedulePreview.statusLabel && (
                      <span
                        className={
                          schedulePreview.statusTone === 'amber'
                            ? 'font-semibold text-amber-700 dark:text-amber-400'
                            : 'font-semibold text-emerald-700 dark:text-emerald-400'
                        }
                      >
                        {schedulePreview.statusLabel}
                      </span>
                    )}
                    {readResult?.confidence === 'low' && (
                      <span className="block text-amber-700 dark:text-amber-400 mt-0.5">
                        وضوح الصورة متوسط — يُفضّل مراجعة الوقت قبل الاعتماد.
                      </span>
                    )}
                  </div>
                )}

                {/* 1-Click Confirm + Edit Actions */}
                <div className="flex items-center gap-1.5 pt-0.5">
                  {onApplyCheckInTime && (
                    <button
                      type="button"
                      onClick={handleConfirmExtractedTime}
                      className="flex-1 min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>اعتماد الحضور ({schedulePreview.time12Ar})</span>
                    </button>
                  )}
                  {onEditExtractedTime && (
                    <button
                      type="button"
                      onClick={handleEditInCard}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5 shrink-0" />
                      <span>تعديل</span>
                    </button>
                  )}
                </div>
              </div>
            )
          )}
        </div>
      )}

      {isViewerOpen && effectiveImageUrl && (
        <ProfessionalImageViewer
          imageUrl={effectiveImageUrl}
          title={`مرفق صورة كشف الحضور الصباحي — ${contextLabel}`}
          decreeNumber={todayDateAr}
          issuer={userName}
          issueDate={attachedTimeLabel ? `وقت الإرفاق: ${attachedTimeLabel}` : todayDateAr}
          isStandaloneModal={true}
          onClose={() => setIsViewerOpen(false)}
        />
      )}
    </div>
  );
};
