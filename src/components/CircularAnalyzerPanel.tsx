/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Sparkles,
  Upload,
  FileText,
  X,
  Loader2,
  AlertCircle,
  Check,
  Plus,
  CalendarClock,
  ListChecks,
  Copy,
  Printer,
  ShieldAlert,
  Bookmark,
  BookmarkCheck,
  Trash2,
  Mail,
  RotateCcw,
  FileCheck2,
  ClipboardPaste,
  Search,
  Archive,
  ArrowRight,
  Edit3,
} from 'lucide-react';
import { Circular, Priority, Task, TaskCategory, UserProfile } from '../types.ts';
import { escapeHtml } from '../utils/printAndPdfHelper.ts';
import { getKuwaitGregorianDate, getKuwaitHijriDate } from '../utils/kuwaitDates.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';

interface CircularAnalyzerPanelProps {
  activeUser?: UserProfile;
  initialCircular?: Circular | null;
  onClearInitialCircular?: () => void;
  onSaveTask?: (taskData: Omit<Task, 'id' | 'createdAt'> | Task) => void;
}

interface CircularDeadline {
  date: string;
  label: string;
  note: string;
}

interface CircularAction {
  taskTitle: string;
  details: string;
  responsibleParty: string;
  priority: string;
  dueDate: string;
  category: string;
}

interface CircularAnalysisResult {
  documentTitle: string;
  referenceNumber: string;
  issueDate: string;
  issuingAuthority: string;
  targetAudience: string;
  urgencyLevel: 'urgent' | 'important' | 'informational' | string;
  urgencyLabel: string;
  executiveSummary: string;
  keyPoints: string[];
  deadlines: CircularDeadline[];
  requiredActions: CircularAction[];
  complianceRisks: string[];
  suggestedReply: string;
}

interface SavedAnalysisRecord {
  id: string;
  savedAt: string;
  analysis: CircularAnalysisResult;
}

type IntakeMode = 'file' | 'text';
type PanelView = 'analyzer' | 'history';
type ResultTab = 'all' | 'summary' | 'actions' | 'reply';

const VALID_CATEGORIES: TaskCategory[] = [
  'مراسلات',
  'تقارير',
  'اجتماعات',
  'مشاريع',
  'متابعة',
  'المدارس',
  'أخرى',
];

const SAMPLE_CIRCULARS = [
  {
    label: 'تعميم حصر بيانات عاجل',
    text: 'تعميم إداري رقم (42/2026) — الموضوع: حصر وتحديث بيانات الكادر الوظيفي وجداول الحصص\nالسادة رؤساء الأقسام والموظفون المحترمون،\nيُرجى التكرم بمراجعة وتحديث بيانات العاملين بالقسم وإرسال الكشف المعتمد بصيغة إلكترونية وورقية في موعد أقصاه يوم الخميس الموافق 2026-12-10 الساعة 12:00 ظهراً، مع إرفاق صورة اعتماد جدول الإشراف الأسبوعي. كما يُرجى عقد اجتماع تنسيقي داخلي قبل يوم الثلاثاء 2026-12-08 لتدقيق الملاحظات وتفادي أي تأخير في الصرف أو الاعتماد الإداري.',
  },
  {
    label: 'نشرة تنظيم الاختبارات والتصحيح',
    text: 'نشرة تنظيمية رقم (18/2026) — الموضوع: ضوابط تسليم نماذج الاختبارات وتشكيل لجان التصحيح\nتُوجه جميع الأقسام العلمية بضرورة تسليم نماذج الاختبارات النهائية مرفقة بنماذج الإجابة وتوزيع الدرجات إلى الإدارة في موعد لا يتجاوز يوم الاثنين 2026-12-14، والالتزام بالسرية التامة أثناء الطباعة، وتشكيل لجان التصحيح والمراجعة المزدوجة على أن تُسلّم الكشوف النهائية خلال 48 ساعة من نهاية كل اختبار.',
  },
] as const;

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function normalizePriority(p: string | undefined): Priority {
  if (p === 'high' || p === 'medium' || p === 'low') return p;
  return 'medium';
}

function normalizeCategory(c: string | undefined): TaskCategory {
  if (c && VALID_CATEGORIES.includes(c as TaskCategory)) return c as TaskCategory;
  return 'مراسلات';
}

function getStorageKey(userId?: string): string {
  return `injaz_circular_analyses_v1_${userId || 'guest'}`;
}

async function prepareUploadedFile(file: File): Promise<{
  name: string;
  base64: string;
  mimeType: string;
  previewUrl?: string;
  sizeLabel: string;
}> {
  const sizeKb = Math.max(1, Math.round(file.size / 1024));
  const sizeLabel = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;

  if (file.type === 'application/pdf') {
    if (file.size > 5.5 * 1024 * 1024) {
      throw new Error('حجم ملف PDF يتجاوز 5.5 ميجابايت. يرجى اختيار ملف أصغر.');
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('تعذر قراءة ملف PDF.'));
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const commaIdx = dataUrl.indexOf(',');
        const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        resolve({
          name: file.name || 'document.pdf',
          base64,
          mimeType: 'application/pdf',
          sizeLabel,
        });
      };
      reader.readAsDataURL(file);
    });
  }

  if (file.type.startsWith('image/')) {
    if (file.size > 12 * 1024 * 1024) {
      throw new Error('حجم الصورة كبير جداً (الحد الأقصى 12 ميجابايت).');
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const img = new Image();
        img.onerror = () => reject(new Error('ملف الصورة غير صالح.'));
        img.onload = () => {
          const maxDim = 1650;
          let width = img.width;
          let height = img.height;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('تعذر معالجة الصورة في المتصفح.'));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressedUrl = canvas.toDataURL('image/jpeg', 0.85);
          const commaIdx = compressedUrl.indexOf(',');
          const base64 = commaIdx >= 0 ? compressedUrl.slice(commaIdx + 1) : compressedUrl;
          resolve({
            name: file.name || 'صورة-تعميم.jpg',
            base64,
            mimeType: 'image/jpeg',
            previewUrl: compressedUrl,
            sizeLabel,
          });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  throw new Error('الصيغة غير مدعومة. يرجى رفع صورة (JPG / PNG / WebP) أو ملف PDF فقط.');
}

export const CircularAnalyzerPanel: React.FC<CircularAnalyzerPanelProps> = ({
  activeUser,
  initialCircular,
  onClearInitialCircular,
  onSaveTask,
}) => {
  const { dir, t } = useLanguage();
  const [panelView, setPanelView] = useState<PanelView>('analyzer');
  const [intakeMode, setIntakeMode] = useState<IntakeMode>('file');
  const [isDragging, setIsDragging] = useState(false);

  const [rawText, setRawText] = useState('');
  const [documentHint, setDocumentHint] = useState('');
  const [attachedFile, setAttachedFile] = useState<{
    name: string;
    base64: string;
    mimeType: string;
    previewUrl?: string;
    sizeLabel: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<CircularAnalysisResult | null>(null);
  const [resultTab, setResultTab] = useState<ResultTab>('all');
  const [isEditingReply, setIsEditingReply] = useState(false);
  const [isSavedCurrent, setIsSavedCurrent] = useState(false);
  const [addedTaskIndices, setAddedTaskIndices] = useState<number[]>([]);

  // Saved history
  const [savedHistory, setSavedHistory] = useState<SavedAnalysisRecord[]>([]);
  const [historySearch, setHistorySearch] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2500);
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem(getStorageKey(activeUser?.id));
      setSavedHistory(stored ? JSON.parse(stored) : []);
    } catch {
      setSavedHistory([]);
    }
  }, [activeUser?.id]);

  // Smooth step progression during analysis
  useEffect(() => {
    if (!isAnalyzing) {
      setAnalysisStep(0);
      return;
    }
    setAnalysisStep(1);
    const t1 = window.setTimeout(() => setAnalysisStep(2), 1800);
    const t2 = window.setTimeout(() => setAnalysisStep(3), 4200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [isAnalyzing]);

  // Pre-fill when launched from an existing circular card
  useEffect(() => {
    if (!initialCircular) return;
    setPanelView('analyzer');
    setIntakeMode('text');
    setAnalysis(null);
    setDocumentHint(`${initialCircular.title} — رقم ${initialCircular.decreeNumber}`);
    const composed = [
      `العنوان: ${initialCircular.title}`,
      `رقم القرار / التعميم: ${initialCircular.decreeNumber}`,
      `تاريخ الإصدار: ${initialCircular.issueDate}`,
      `الجهة: ${initialCircular.issuer}`,
      `التصنيف: ${initialCircular.category}`,
      initialCircular.summary ? `\nالنص / الملخص:\n${initialCircular.summary}` : '',
      initialCircular.tags?.length ? `\nالوسوم: ${initialCircular.tags.join('، ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    setRawText(composed);
    setAttachedFile(null);
    setErrorMessage(null);
  }, [initialCircular]);

  const persistHistory = (next: SavedAnalysisRecord[]) => {
    setSavedHistory(next);
    try {
      localStorage.setItem(getStorageKey(activeUser?.id), JSON.stringify(next));
    } catch {
      // Ignore quota errors safely
    }
  };

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return savedHistory;
    return savedHistory.filter(
      (item) =>
        item.analysis.documentTitle.toLowerCase().includes(q) ||
        item.analysis.referenceNumber.toLowerCase().includes(q) ||
        item.analysis.executiveSummary.toLowerCase().includes(q)
    );
  }, [savedHistory, historySearch]);

  const processFile = async (file: File) => {
    setErrorMessage(null);
    try {
      const prepared = await prepareUploadedFile(file);
      setAttachedFile(prepared);
      setIntakeMode('file');
      showToast('تم تجهيز الملف — اضغط «تحليل الوثيقة الآن»');
    } catch (err: any) {
      setErrorMessage(err?.message || 'تعذر قراءة الملف المرفق.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.type.startsWith('image/') || item.type === 'application/pdf') {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          await processFile(file);
          return;
        }
      }
    }
  };

  const handleResetToNew = () => {
    setRawText('');
    setDocumentHint('');
    setAttachedFile(null);
    setAnalysis(null);
    setIsSavedCurrent(false);
    setAddedTaskIndices([]);
    setIsEditingReply(false);
    setErrorMessage(null);
    setResultTab('all');
    onClearInitialCircular?.();
  };

  const handleAnalyze = async () => {
    setErrorMessage(null);
    const hasFile = Boolean(attachedFile);
    const hasText = rawText.trim().length > 0;
    if (!hasFile && !hasText) {
      setErrorMessage('يرجى رفع صورة أو ملف PDF للتعميم، أو التبديل إلى تبويب لصق النص.');
      return;
    }

    setIsAnalyzing(true);
    setAddedTaskIndices([]);
    setIsSavedCurrent(false);
    setIsEditingReply(false);

    try {
      const response = await fetch('/api/ai/analyze-circular', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: rawText.trim(),
          documentHint: documentHint.trim(),
          userRole: activeUser?.jobTitle || '',
          todayDate: getTodayIso(),
          fileBase64: attachedFile?.base64 || undefined,
          fileMimeType: attachedFile?.mimeType || undefined,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.success || !data?.analysis) {
        throw new Error(data?.error || 'تعذر تحليل التعميم حالياً. يرجى المحاولة مجدداً.');
      }

      setAnalysis(data.analysis as CircularAnalysisResult);
      setResultTab('all');
    } catch (err: any) {
      setErrorMessage(err?.message || 'حدث خطأ أثناء الاتصال بمحرك تحليل التعميمات.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAddSingleAction = (idx: number) => {
    if (!analysis || !onSaveTask || !activeUser || addedTaskIndices.includes(idx)) return;
    const act = analysis.requiredActions[idx];
    if (!act) return;
    onSaveTask({
      userId: activeUser.id,
      title: act.taskTitle,
      description: `${act.details}${
        act.responsibleParty ? ` — المسؤول: ${act.responsibleParty}` : ''
      } (تعميم: ${analysis.documentTitle}${
        analysis.referenceNumber && analysis.referenceNumber !== 'غير محدد'
          ? ` — رقم ${analysis.referenceNumber}`
          : ''
      })`,
      category: normalizeCategory(act.category),
      priority: normalizePriority(act.priority),
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(act.dueDate) ? act.dueDate : getTodayIso(),
      status: 'in_progress',
      subtasks: [],
    });
    setAddedTaskIndices((prev) => [...prev, idx]);
    showToast('تمت إضافة الإجراء إلى مهامك اليومية');
  };

  const handleAddAllActions = () => {
    if (!analysis || !onSaveTask || !activeUser) return;
    let count = 0;
    const next = [...addedTaskIndices];
    analysis.requiredActions.forEach((act, idx) => {
      if (next.includes(idx)) return;
      onSaveTask({
        userId: activeUser.id,
        title: act.taskTitle,
        description: `${act.details}${
          act.responsibleParty ? ` — المسؤول: ${act.responsibleParty}` : ''
        } (تعميم: ${analysis.documentTitle})`,
        category: normalizeCategory(act.category),
        priority: normalizePriority(act.priority),
        dueDate: /^\d{4}-\d{2}-\d{2}$/.test(act.dueDate) ? act.dueDate : getTodayIso(),
        status: 'in_progress',
        subtasks: [],
      });
      next.push(idx);
      count += 1;
    });
    setAddedTaskIndices(next);
    if (count > 0) showToast(`تمت إضافة ${count} إجراءات إلى مهامك اليومية`);
  };

  const handleSaveToHistory = () => {
    if (!analysis) return;
    const rec: SavedAnalysisRecord = {
      id: `circ_ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      savedAt: new Date().toISOString(),
      analysis,
    };
    persistHistory([rec, ...savedHistory].slice(0, 30));
    setIsSavedCurrent(true);
    showToast('تم حفظ بطاقة التحليل في السجل');
  };

  const copyText = async (text: string, notice: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    showToast(notice);
  };

  const handleCopyFullSummary = (target: CircularAnalysisResult) => {
    const lines = [
      `ملخص تحليل الوثيقة: ${target.documentTitle}`,
      `المرجع: ${target.referenceNumber} | التاريخ: ${target.issueDate} | الأهمية: ${target.urgencyLabel}`,
      '────────────────────────────────────',
      'الزبدة التنفيذية:',
      target.executiveSummary,
      '',
      'أهم النقاط:',
      ...target.keyPoints.map((p, i) => `${i + 1}. ${p}`),
      '',
      ...(target.deadlines.length
        ? [
            'المواعيد النهائية:',
            ...target.deadlines.map((d) => `- [${d.date}] ${d.label}: ${d.note}`),
            '',
          ]
        : []),
      ...(target.requiredActions.length
        ? [
            'الإجراءات المطلوبة:',
            ...target.requiredActions.map(
              (a, i) => `${i + 1}. ${a.taskTitle} (استحقاق: ${a.dueDate}) — ${a.details}`
            ),
            '',
          ]
        : []),
      ...(target.suggestedReply ? ['الرد المقترح:', target.suggestedReply] : []),
    ];
    void copyText(lines.join('\n'), 'تم نسخ ملخص التعميم كاملاً');
  };

  const handlePrintAnalysis = (target: CircularAnalysisResult) => {
    const gregorian = getKuwaitGregorianDate();
    const hijri = getKuwaitHijriDate();
    const existing = document.getElementById('circular-analysis-print-frame');
    if (existing) existing.remove();
    const iframe = document.createElement('iframe');
    iframe.id = 'circular-analysis-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>تحليل التعميم — ${escapeHtml(target.documentTitle)}</title>
<style>
  @page { size: A4 portrait; margin: 15mm; }
  body { font-family: "Tajawal", "Cairo", "Segoe UI", Tahoma, sans-serif; color: #0f172a; font-size: 12px; line-height: 1.7; margin: 0; }
  .head { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
  .head h1 { margin: 0 0 3px; font-size: 17px; }
  .head .meta { font-size: 11px; color: #475569; text-align: left; }
  .grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; margin-bottom: 14px; }
  .grid4 span { display: block; font-size: 9.5px; color: #64748b; }
  .grid4 strong { font-size: 11px; }
  .summary { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 9px 12px; margin-bottom: 12px; }
  h2 { font-size: 13px; color: #065f46; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin: 13px 0 7px; }
  ul { margin: 4px 0 10px; padding-right: 18px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11.5px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; }
  th { background: #f1f5f9; }
  .reply { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 9px 12px; white-space: pre-line; }
</style>
</head>
<body>
  <div class="head">
    <div>
      <h1>بطاقة تحليل وتلخيص وثيقة رسمية</h1>
      <div style="font-size:12px;color:#334155;font-weight:700;">${escapeHtml(target.documentTitle)}</div>
    </div>
    <div class="meta">
      <div>التاريخ الميلادي: ${escapeHtml(gregorian)}</div>
      <div>التاريخ الهجري: ${escapeHtml(hijri)}</div>
      <div>مستوى الأهمية: ${escapeHtml(target.urgencyLabel)}</div>
    </div>
  </div>
  <div class="grid4">
    <div><span>رقم المرجع</span><strong>${escapeHtml(target.referenceNumber)}</strong></div>
    <div><span>تاريخ الإصدار</span><strong>${escapeHtml(target.issueDate)}</strong></div>
    <div><span>الجهة المُصدِرة</span><strong>${escapeHtml(target.issuingAuthority)}</strong></div>
    <div><span>الفئة المخاطبة</span><strong>${escapeHtml(target.targetAudience)}</strong></div>
  </div>
  <div class="summary"><strong>الزبدة التنفيذية:</strong> ${escapeHtml(target.executiveSummary)}</div>
  <h2>أهم النقاط التنفيذية</h2>
  <ul>${target.keyPoints.map((p) => `<li>${escapeHtml(p)}</li>`).join('') || '<li>—</li>'}</ul>
  ${
    target.deadlines.length
      ? `<h2>المواعيد النهائية والتواريخ الحرجة</h2>
         <table><thead><tr><th>التاريخ</th><th>الالتزام / الموعد</th><th>ملاحظات</th></tr></thead>
         <tbody>${target.deadlines
           .map(
             (d) =>
               `<tr><td>${escapeHtml(d.date)}</td><td><strong>${escapeHtml(
                 d.label
               )}</strong></td><td>${escapeHtml(d.note)}</td></tr>`
           )
           .join('')}</tbody></table>`
      : ''
  }
  ${
    target.requiredActions.length
      ? `<h2>الإجراءات المطلوبة للتنفيذ</h2>
         <table><thead><tr><th>#</th><th>الإجراء المطلوب</th><th>المسؤول</th><th>الاستحقاق</th></tr></thead>
         <tbody>${target.requiredActions
           .map(
             (a, i) =>
               `<tr><td>${i + 1}</td><td><strong>${escapeHtml(a.taskTitle)}</strong><br/>${escapeHtml(
                 a.details
               )}</td><td>${escapeHtml(a.responsibleParty)}</td><td>${escapeHtml(
                 a.dueDate
               )}</td></tr>`
           )
           .join('')}</tbody></table>`
      : ''
  }
  ${
    target.complianceRisks.length
      ? `<h2>تنبيهات الالتزام والملاحظات الهامة</h2><ul>${target.complianceRisks
          .map((r) => `<li>${escapeHtml(r)}</li>`)
          .join('')}</ul>`
      : ''
  }
  ${
    target.suggestedReply
      ? `<h2>صياغة الرد / إقرار الاستلام المقترح</h2><div class="reply">${escapeHtml(
          target.suggestedReply
        )}</div>`
      : ''
  }
</body>
</html>`);
    doc.close();
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => iframe.remove(), 1500);
      }
    }, 280);
  };

  const urgencyBadgeClasses = (level: string) => {
    if (level === 'urgent') {
      return 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
    }
    if (level === 'important') {
      return 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    }
    return 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800';
  };

  const readyToAnalyze = Boolean(attachedFile) || rawText.trim().length > 0;

  return (
    <div className="space-y-4" dir={dir} onPaste={handlePaste}>
      {/* Compact Workspace Top Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setPanelView('analyzer')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                panelView === 'analyzer'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('تحليل وثيقة', 'Analyze Document')}</span>
            </button>
            <button
              type="button"
              onClick={() => setPanelView('history')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                panelView === 'history'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{t('سجل التحليلات', 'Analysis History')}</span>
              <span className="px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10.5px] font-bold tabular-nums">
                {savedHistory.length}
              </span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {toastMsg && (
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{toastMsg}</span>
            </span>
          )}
          {panelView === 'analyzer' && analysis && (
            <button
              type="button"
              onClick={handleResetToNew}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>تحليل وثيقة أخرى</span>
            </button>
          )}
        </div>
      </div>

      {/* ─── VIEW 1: SAVED HISTORY ──────────────────────────────────────── */}
      {panelView === 'history' ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              سجل التعميمات والكتب المحللة ({savedHistory.length})
            </h3>
            {savedHistory.length > 0 && (
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="ابحث بالعنوان أو رقم المرجع..."
                  className="w-full pr-8 pl-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Archive className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {savedHistory.length === 0
                  ? 'لا توجد تحليلات محفوظة بعد'
                  : 'لم يتم العثور على نتائج مطابقة'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                بعد تحليل أي تعميم أو كتاب، اضغط «حفظ» للرجوع إليه وطباعته في أي وقت.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredHistory.map((item) => (
                <article
                  key={item.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${urgencyBadgeClasses(
                          item.analysis.urgencyLevel
                        )}`}
                      >
                        {item.analysis.urgencyLabel}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {item.analysis.referenceNumber}
                      </span>
                    </div>
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                      {item.analysis.documentTitle}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {item.analysis.executiveSummary}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 border-t border-slate-200/80 dark:border-slate-700/70">
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {item.savedAt.slice(0, 10)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAnalysis(item.analysis);
                          setIsSavedCurrent(true);
                          setAddedTaskIndices([]);
                          setPanelView('analyzer');
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        فتح البطاقة
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrintAnalysis(item.analysis)}
                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                        title="طباعة A4"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          persistHistory(savedHistory.filter((x) => x.id !== item.id))
                        }
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : !analysis ? (
        /* ─── VIEW 2A: STREAMLINED SINGLE-FOCUS DOCUMENT INTAKE ─────────── */
        <section className="max-w-3xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5">
          {/* Calm Header */}
          <div className="text-center space-y-1.5">
            <h2 className="text-base sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              ارفع التعميم أو الصقه — واحصل على الزبدة والمهام في ثوانٍ
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
              قراءة ذكية للصور وملفات PDF والنصوص مع استخراج تلقائي للمواعيد النهائية والإجراءات المطلوبة وصياغة الرد الرسمي.
            </p>
          </div>

          {/* 2-Mode Clean Segmented Switch */}
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setIntakeMode('file')}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 cursor-pointer ${
                  intakeMode === 'file'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>صورة أو ملف PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setIntakeMode('text')}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 cursor-pointer ${
                  intakeMode === 'text'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ClipboardPaste className="w-4 h-4" />
                <span>لصق نص التعميم</span>
              </button>
            </div>
          </div>

          {/* Preloaded Circular Indicator */}
          {initialCircular && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-emerald-800 dark:text-emerald-300 truncate">
                تم تحميل التعميم من الأرشيف: {initialCircular.title}
              </span>
              <button
                type="button"
                onClick={handleResetToNew}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-white shrink-0 font-bold"
              >
                تغيير
              </button>
            </div>
          )}

          {/* Mode A: Drag-Drop / Paste Image or PDF */}
          {intakeMode === 'file' ? (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              {attachedFile ? (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-emerald-300 dark:border-emerald-800 flex items-center gap-4">
                  {attachedFile.previewUrl ? (
                    <img
                      src={attachedFile.previewUrl}
                      alt="الوثيقة المرفقة"
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <FileCheck2 className="w-8 h-8" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {attachedFile.name}
                    </div>
                    <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                      {attachedFile.mimeType === 'application/pdf' ? 'ملف PDF جاهز للتحليل' : 'صورة جاهزة للتحليل'} •{' '}
                      {attachedFile.sizeLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachedFile(null)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    aria-label="إزالة الملف"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                  }}
                  className={`py-10 px-6 rounded-2xl border-2 border-dashed text-center space-y-2.5 transition-colors cursor-pointer ${
                    isDragging
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-slate-300 dark:border-slate-700 hover:border-emerald-500 bg-slate-50/60 dark:bg-slate-800/30'
                  }`}
                >
                  <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    اسحب صورة التعميم أو ملف PDF هنا — أو اضغط للاختيار
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    يمكنك أيضاً لصق لقطة شاشة مباشرة بالضغط على <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[11px]">Ctrl+V</kbd> • الصيغ: JPG · PNG · WebP · PDF
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Mode B: Distraction-Free Text Paste */
            <div className="space-y-3">
              <textarea
                rows={7}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="الصق نص التعميم أو الكتاب الرسمي أو البريد الإداري هنا..."
                className="w-full px-4 py-3 rounded-2xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 leading-relaxed"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    تجربة سريعة:
                  </span>
                  {SAMPLE_CIRCULARS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => {
                        setRawText(s.text);
                        setDocumentHint(s.label);
                        setAttachedFile(null);
                        setErrorMessage(null);
                      }}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                {rawText.trim() && (
                  <button
                    type="button"
                    onClick={() => setRawText('')}
                    className="text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>مسح النص</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Error Notice */}
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2 leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Calm 3-Step Analysis Progress */}
          {isAnalyzing && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري تحليل الوثيقة الرسمية...</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px] font-bold">
                {[
                  { step: 1, label: '1. قراءة البيانات والنص' },
                  { step: 2, label: '2. استخراج المواعيد والمهام' },
                  { step: 3, label: '3. صياغة الملخص والرد' },
                ].map((s) => (
                  <div
                    key={s.step}
                    className={`px-2.5 py-1.5 rounded-lg border text-center transition-colors ${
                      analysisStep >= s.step
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'
                    }`}
                  >
                    {s.label}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Primary Action Button */}
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={isAnalyzing || !readyToAnalyze}
            className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-sm font-extrabold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري التحليل...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>تحليل الوثيقة الآن واستخراج المهام</span>
              </>
            )}
          </button>

          {/* Subtle 3-Capability Strip */}
          <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
            {[
              { label: 'ملخص تنفيذي في 3 نقاط', icon: FileText },
              { label: 'التقاط المواعيد الحرجة', icon: CalendarClock },
              { label: 'إضافة فورية لقائمة مهامك', icon: ListChecks },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex flex-col sm:flex-row items-center justify-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400"
                >
                  <Icon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        /* ─── VIEW 2B: FULL-WIDTH EXECUTIVE BRIEFING CARD ────────────────── */
        <div className="space-y-4">
          {/* Executive Identity & Action Header */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-xs font-extrabold px-2.5 py-0.5 rounded-md border ${urgencyBadgeClasses(
                      analysis.urgencyLevel
                    )}`}
                  >
                    {analysis.urgencyLabel}
                  </span>
                  {analysis.referenceNumber && analysis.referenceNumber !== 'غير محدد' && (
                    <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      مرجع: {analysis.referenceNumber}
                    </span>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug">
                  {analysis.documentTitle}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSaveToHistory}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {isSavedCurrent ? (
                    <BookmarkCheck className="w-3.5 h-3.5" />
                  ) : (
                    <Bookmark className="w-3.5 h-3.5" />
                  )}
                  <span>{isSavedCurrent ? 'محفوظ بالسجل' : 'حفظ بالسجل'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyFullSummary(analysis)}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ الملخص</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintAnalysis(analysis)}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white hover:opacity-90 text-white dark:text-slate-900 flex items-center gap-1.5 transition-opacity cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة A4</span>
                </button>
              </div>
            </div>

            {/* Clean 4-Cell Metadata Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                { label: 'رقم المرجع', value: analysis.referenceNumber },
                { label: 'تاريخ الإصدار', value: analysis.issueDate },
                { label: 'الجهة المُصدِرة', value: analysis.issuingAuthority },
                { label: 'الفئة المخاطبة', value: analysis.targetAudience },
              ].map((m) => (
                <div
                  key={m.label}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800"
                >
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {m.label}
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 truncate">
                    {m.value || 'غير محدد'}
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Section Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              {(
                [
                  { id: 'all', label: 'البطاقة الكاملة' },
                  { id: 'summary', label: 'الزبدة والنقاط' },
                  {
                    id: 'actions',
                    label: `المواعيد والمهام (${analysis.requiredActions.length})`,
                  },
                  { id: 'reply', label: 'الرد الرسمي والتنبيهات' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setResultTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    resultTab === t.id
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </section>

          {/* 1. Executive Summary & Key Takeaways */}
          {(resultTab === 'all' || resultTab === 'summary') && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900 space-y-1">
                <div className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                  الزبدة التنفيذية للتعميم
                </div>
                <p className="text-sm sm:text-[15px] text-slate-900 dark:text-slate-100 leading-relaxed font-medium">
                  {analysis.executiveSummary}
                </p>
              </div>

              {analysis.keyPoints.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    أهم النقاط المباشرة
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {analysis.keyPoints.map((pt, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 flex items-start gap-2.5"
                      >
                        <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                          {pt}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 2. Deadlines & Actionable Tasks */}
          {(resultTab === 'all' || resultTab === 'actions') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Deadlines (4 cols) */}
              <section className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>المواعيد النهائية ({analysis.deadlines.length})</span>
                </h3>
                {analysis.deadlines.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                    لم ترد مواعيد نهائية محددة في هذه الوثيقة.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {analysis.deadlines.map((d, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1"
                      >
                        <div className="text-xs font-extrabold text-rose-700 dark:text-rose-400 tabular-nums">
                          {d.date}
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                          {d.label}
                        </div>
                        {d.note && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                            {d.note}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Required Actions (8 cols) */}
              <section className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <ListChecks className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>الإجراءات المطلوبة ({analysis.requiredActions.length})</span>
                  </h3>
                  {onSaveTask && activeUser && analysis.requiredActions.length > 0 && (
                    <button
                      type="button"
                      onClick={handleAddAllActions}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
                    >
                      اعتماد الكل وإضافتها لمهامي
                    </button>
                  )}
                </div>

                {analysis.requiredActions.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                    هذه الوثيقة للعلم والاطلاع ولا تتطلب إجراءات تنفيذية محددة.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {analysis.requiredActions.map((act, idx) => {
                      const added = addedTaskIndices.includes(idx);
                      return (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                              {act.taskTitle}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                              {act.details}
                            </p>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-2.5">
                              <span>المسؤول: {act.responsibleParty || 'المعني'}</span>
                              <span className="tabular-nums">• الاستحقاق: {act.dueDate}</span>
                              <span>• {act.category}</span>
                            </div>
                          </div>

                          {onSaveTask && activeUser && (
                            <button
                              type="button"
                              disabled={added}
                              onClick={() => handleAddSingleAction(idx)}
                              className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
                                added
                                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90'
                              }`}
                            >
                              {added ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Plus className="w-3.5 h-3.5" />
                              )}
                              <span>{added ? 'أُضيفت لمهامك' : 'إضافة لمهامي'}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 3. Compliance Risks & Editable Suggested Reply */}
          {(resultTab === 'all' || resultTab === 'reply') && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2.5">
                <h3 className="text-sm font-extrabold text-amber-700 dark:text-amber-400 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>تنبيهات الالتزام والملاحظات الإدارية</span>
                </h3>
                {analysis.complianceRisks.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    لا توجد مخاطر أو محاذير إضافية مذكورة في الوثيقة.
                  </p>
                ) : (
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 list-disc pr-5 leading-relaxed">
                    {analysis.complianceRisks.map((r, idx) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Mail className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>إقرار الاستلام / الرد الرسمي المقترح</span>
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsEditingReply((prev) => !prev)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{isEditingReply ? 'تم' : 'تعديل'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(analysis.suggestedReply, 'تم نسخ الرد الرسمي')}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>نسخ الرد</span>
                    </button>
                  </div>
                </div>

                {isEditingReply ? (
                  <textarea
                    rows={5}
                    value={analysis.suggestedReply}
                    onChange={(e) =>
                      setAnalysis({ ...analysis, suggestedReply: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-emerald-400 text-slate-900 dark:text-white leading-relaxed"
                  />
                ) : (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                    {analysis.suggestedReply || '—'}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
