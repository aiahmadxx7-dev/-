/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Circular } from '../types.ts';
import {
  X,
  Printer,
  Download,
  Share2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  FileText,
  Building2,
  Calendar,
  Tag,
  Star,
  CheckCircle2,
  Copy,
  Check,
  Eye,
  Maximize2,
  Sparkles,
  Smartphone,
  ShieldCheck,
  FileCheck,
  ChevronRight,
  ChevronLeft,
  BookOpen,
  Clock,
} from 'lucide-react';
import { FlexibleWorkHoursTable } from './FlexibleWorkHoursTable.tsx';
import { AllStagesSchoolTimetable } from './AllStagesSchoolTimetable.tsx';
import { ProfessionalImageViewer } from './ProfessionalImageViewer.tsx';

interface CircularPdfModalProps {
  circular: Circular | null;
  onClose: () => void;
}

export const CircularPdfModal: React.FC<CircularPdfModalProps> = ({
  circular,
  onClose,
}) => {
  const isStagesFlexibleCircular = Boolean(
    circular && circular.id === 'circ_stages_flexible_work'
  );
  const isAdminFlexibleCircular = Boolean(
    circular &&
      !isStagesFlexibleCircular &&
      (circular.id === 'circ_flexible_hours_55' ||
        circular.decreeNumber?.includes('55') ||
        circular.title?.includes('الدوام المرن'))
  );
  const isFlexibleCircular = isStagesFlexibleCircular || isAdminFlexibleCircular;

  const [activeTab, setActiveTab] = useState<
    'officialPdf' | 'scannedImage' | 'scheduleTable' | 'mobileReader'
  >(isFlexibleCircular ? 'scheduleTable' : 'officialPdf');
  const [zoom, setZoom] = useState<number>(100);
  const [fontSize, setFontSize] = useState<number>(14);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);
  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);
  const [focusFontSize, setFocusFontSize] = useState<number>(20);
  const [focusTheme, setFocusTheme] = useState<'light' | 'sepia' | 'dark'>('light');

  const documentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (circular) {
      setActiveTab(isFlexibleCircular ? 'scheduleTable' : 'officialPdf');
      setIsFocusMode(false);
      setZoom(100);
    }
  }, [circular?.id, isFlexibleCircular]);

  // Clean up any print-specific body classes on unmount
  useEffect(() => {
    return () => {
      document.body.classList.remove('document-print-active');
    };
  }, []);

  if (!circular) return null;

  const fileName = circular.fileName || `${circular.decreeNumber.replace(/[\s/\\:]+/g, '_')}.pdf`;
  const fileSize = circular.fileSize || '1.4 MB';
  const signatory = circular.signatoryTitle || 'وزير التربية والتعليم العالي';

  const defaultArticles = circular.decisionArticles && circular.decisionArticles.length > 0
    ? circular.decisionArticles
    : [
        `مادة (1): يُعمل بالأحكام والضوابط الواردة في هذا القرار بشأن ${circular.title}.`,
        `مادة (2): يُلزم كافة المسؤولين ورؤساء الأقسام ومدراء المدارس بمتابعة تطبيق هذه التعليمات والالتزام التام ببنودها.`,
        `مادة (3): يتاح الاطلاع على هذه النشرة الرسمية لجميع العاملين والمنتسبين عبر منظومة إنجاز الرسمية.`,
        `مادة (4): يُلغى كل ما يتعارض مع أحكام هذا القرار من قرارات أو تعاميم سابقة، ويُعمل به من تاريخ صدوره.`,
      ];

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 15, 160));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 15, 75));
  const handleResetZoom = () => setZoom(100);

  /**
   * Unified Native Print & Save-to-PDF Handler (iPhone AirPrint, Android Print, PC/Mac)
   */
  const handlePrint = () => {
    setZoom(100);
    document.body.classList.add('document-print-active');

    const cleanup = () => {
      document.body.classList.remove('document-print-active');
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('afterprint', cleanup, { once: true });
    }

    setTimeout(cleanup, 2500);

    setTimeout(() => {
      window.focus();
      try {
        window.print();
      } catch (err) {
        console.warn('Native window.print error, triggering fallback', err);
        cleanup();
      }
    }, 150);
  };

  /**
   * Mobile Share Handler for iPhone & Android
   */
  const handleShare = async () => {
    const text = `📄 ${circular.decreeNumber}\n` +
      `عنوان الوثيقة: ${circular.title}\n` +
      `الجهة المصدرة: ${circular.issuer}\n` +
      `تاريخ الصدور: ${circular.issueDate}\n` +
      `التصنيف: ${circular.category}\n` +
      `----------------------------------------\n` +
      `ملخص الوثيقة:\n${circular.summary}\n\n` +
      `معتمد عبر منظومة إنجاز - العاصمة`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: circular.title,
          text,
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          handleCopyText();
        }
      }
    } else {
      handleCopyText();
    }
  };

  /**
   * Copy Text Details to Clipboard
   */
  const handleCopyText = () => {
    const text = `${circular.decreeNumber}\n${circular.title}\n${circular.issuer} · ${circular.issueDate}\n\n${circular.summary}\n\n${defaultArticles.join('\n\n')}`;
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setShareSuccess('تم نسخ نص القرار كاملاً للحافظة بنجاح!');
    setTimeout(() => {
      setIsCopied(false);
      setShareSuccess(null);
    }, 3000);
  };

  /**
   * Standalone Offline Self-Rendering HTML/PDF Document Download
   */
  const handleExportStandalonePdf = () => {
    setIsExporting(true);
    try {
      const standaloneHtml = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>${circular.decreeNumber} — ${circular.title}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Tajawal:wght@400;500;700;800;900&family=JetBrains+Mono:wght@500;700;800&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      background: #f1f5f9;
      color: #0f172a;
      font-family: 'Cairo', 'Tajawal', sans-serif;
      direction: rtl;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page-container {
      max-width: 210mm;
      min-height: 297mm;
      margin: 20px auto;
      background: #ffffff;
      padding: 18mm 20mm;
      border-radius: 12px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.1);
      position: relative;
      border: 1px solid #e2e8f0;
    }
    .header-table {
      width: 100%;
      border-bottom: 2.5px solid #065f46;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }
    .title-banner {
      background: linear-gradient(135deg, #064e3b 0%, #065f46 100%);
      color: #ffffff;
      padding: 14px 18px;
      border-radius: 10px;
      text-align: center;
      margin: 18px 0;
    }
    .title-banner h1 {
      font-size: 17px;
      font-weight: 800;
      margin-bottom: 4px;
    }
    .title-banner .decree-no {
      font-family: 'JetBrains Mono', monospace;
      font-size: 13px;
      color: #6ee7b7;
      font-weight: 700;
    }
    .summary-card {
      background: #f8fafc;
      border-right: 4px solid #10b981;
      padding: 12px 16px;
      border-radius: 8px;
      font-size: 13.5px;
      line-height: 1.8;
      color: #334155;
      margin-bottom: 22px;
    }
    .articles-section {
      margin: 20px 0;
    }
    .article-item {
      padding: 10px 14px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      margin-bottom: 10px;
      font-size: 13px;
      line-height: 1.8;
      color: #1e293b;
    }
    .footer-signatures {
      margin-top: 40px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding-top: 20px;
      border-top: 1.5px dashed #cbd5e1;
    }
    .signature-block {
      text-align: center;
    }
    .stamp-box {
      width: 110px;
      height: 110px;
      border: 2px dashed #059669;
      border-radius: 50%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #059669;
      font-size: 10px;
      font-weight: 800;
      line-height: 1.3;
      transform: rotate(-6deg);
    }
    .action-bar {
      position: sticky;
      top: 0;
      background: #0f172a;
      padding: 12px;
      text-align: center;
      z-index: 100;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    }
    .action-btn {
      background: #10b981;
      color: #ffffff;
      border: none;
      padding: 10px 24px;
      border-radius: 8px;
      font-family: inherit;
      font-weight: 700;
      font-size: 14px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    @media print {
      body { background: #ffffff !important; }
      .action-bar { display: none !important; }
      .page-container {
        margin: 0 !important;
        padding: 12mm 15mm !important;
        box-shadow: none !important;
        border: none !important;
        width: 100% !important;
        min-height: auto !important;
      }
      @page {
        size: A4 portrait;
        margin: 10mm;
      }
    }
  </style>
</head>
<body>
  <div class="action-bar">
    <button class="action-btn" onclick="window.print()">
      🖨️ طباعة أو حفظ كـ PDF (iPhone / Android / PC)
    </button>
  </div>

  <div class="page-container">
    <table class="header-table">
      <tr>
        <td style="text-align: right; width: 35%; vertical-align: top;">
          <div style="font-size: 14px; font-weight: 900; color: #064e3b;">العاصمة</div>
          <div style="font-size: 13px; font-weight: 800; color: #0f172a;">منظومة إنجاز</div>
          <div style="font-size: 11px; color: #64748b; margin-top: 2px;">${circular.issuer}</div>
        </td>
        <td style="text-align: center; width: 30%; vertical-align: middle;">
          <img src="/assets/aistudio/______________50906eb8.jpeg" alt="شعار العاصمة" style="width: 68px; height: 68px; object-fit: contain; border-radius: 12px;" />
        </td>
        <td style="text-align: left; width: 35%; vertical-align: top;">
          <div style="font-size: 11px; font-family: 'JetBrains Mono', monospace; font-weight: 700; color: #064e3b;">التاريخ: ${circular.issueDate}</div>
          <div style="font-size: 11px; font-family: 'JetBrains Mono', monospace; color: #64748b;">التصنيف: ${circular.category}</div>
          <div style="font-size: 10px; color: #10b981; font-weight: 700; margin-top: 2px;">نظام إنجاز المعتمد ✓</div>
        </td>
      </tr>
    </table>

    <div class="title-banner">
      <div class="decree-no">${circular.decreeNumber}</div>
      <h1>${circular.title}</h1>
    </div>

    <div style="font-size: 13px; font-weight: 800; color: #064e3b; margin-bottom: 8px;">
      الموضوع: نصوص وتفاصيل التعميم الرسمي
    </div>

    <div class="summary-card">
      ${circular.summary}
    </div>

    <div class="articles-section">
      <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin-bottom: 10px;">
        مواد وبنود القرار الإداري:
      </div>
      ${defaultArticles.map((art) => `<div class="article-item">${art}</div>`).join('')}
    </div>

    <div class="footer-signatures">
      <div class="signature-block">
        <div style="font-size: 11px; color: #64748b; margin-bottom: 4px;">الاعتماد الإداري</div>
        <div style="font-size: 13px; font-weight: 800; color: #0f172a;">${signatory}</div>
        <div style="font-size: 11px; color: #059669; font-weight: 700; margin-top: 6px;">معتمد إلكترونياً بنظام إنجاز</div>
      </div>

      <div class="stamp-box">
        <span>العاصمة</span>
        <span style="font-size: 12px; margin: 2px 0;">منظومة إنجاز</span>
        <span>الختم الرسمي</span>
        <span style="font-size: 8px; font-family: 'JetBrains Mono', monospace; margin-top: 2px;">VERIFIED</span>
      </div>

      <div class="signature-block" style="text-align: left;">
        <div style="font-size: 11px; color: #64748b;">رمز التحقق الرقمي</div>
        <div style="font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700; color: #065f46; margin-top: 2px;">KW-MOE-${circular.id.toUpperCase()}</div>
        <div style="font-size: 10px; color: #94a3b8; margin-top: 4px;">متاح لاطلاع كافة الموظفين</div>
      </div>
    </div>

    <div style="margin-top: 25px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; align-items: center;">
      <span>جميع الحقوق محفوظة © 2024 - 2026 العاصمة</span>
      <span>منظومة إنجاز الإدارية · قانون حقوق المؤلف (75/2019)</span>
    </div>
  </div>
</body>
</html>`;

      const blob = new Blob([standaloneHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${circular.decreeNumber.replace(/[\s/\\:]+/g, '_')}_A4_PDF.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setShareSuccess('تم تنزيل ملف النشرة بصيغة قابلة للطباعة والحفظ كـ PDF بنجاح!');
      setTimeout(() => setShareSuccess(null), 3500);
    } catch (err) {
      console.error('Export error', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-between animate-in fade-in duration-200">
      {/* ================= Printable Document (Only shown during window.print) ================= */}
      <div id="printable-circular-document" className="hidden print:block print:w-full print:bg-white text-slate-900 p-8 font-sans">
        <div className="border-b-2 border-emerald-800 pb-4 mb-6 flex justify-between items-center">
          <div>
            <div className="text-base font-black text-emerald-900">العاصمة</div>
            <div className="text-sm font-black text-slate-900">منظومة إنجاز</div>
            <div className="text-xs text-slate-600">{circular.issuer}</div>
          </div>
          <div className="text-center">
            <img
              src="/assets/aistudio/______________50906eb8.jpeg"
              alt="شعار العاصمة"
              className="w-16 h-16 object-contain rounded-xl mx-auto"
            />
          </div>
          <div className="text-left font-mono text-xs">
            <div className="font-bold text-emerald-800">التاريخ: {circular.issueDate}</div>
            <div className="text-slate-500">التصنيف: {circular.category}</div>
            <div className="text-[10px] text-emerald-700 font-bold">منظومة إنجاز الرسمية 🇰🇼</div>
          </div>
        </div>

        <div className="bg-emerald-900 text-white p-4 rounded-xl text-center my-4">
          <div className="font-mono text-sm text-emerald-300 font-bold">{circular.decreeNumber}</div>
          <h1 className="text-lg font-black mt-1">{circular.title}</h1>
        </div>

        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 my-4 text-sm leading-relaxed">
          <div className="font-bold text-emerald-900 mb-1">الموضوع وموجز القرار:</div>
          <div>{circular.summary}</div>
        </div>

        <div className="space-y-2 my-4">
          <div className="font-bold text-sm text-slate-900">مواد وبنود القرار:</div>
          {defaultArticles.map((art, idx) => (
            <div key={idx} className="p-3 bg-white border border-slate-200 rounded-lg text-xs leading-relaxed">
              {art}
            </div>
          ))}
        </div>

        <div className="mt-12 pt-6 border-t border-dashed border-slate-300 flex justify-between items-end text-xs">
          <div className="text-center">
            <div className="text-slate-500 mb-1">الاعتماد الإداري</div>
            <div className="font-black text-sm">{signatory}</div>
            <div className="text-emerald-700 font-bold mt-1">معتمد إلكترونياً بنظام إنجاز</div>
          </div>
          <div className="w-24 h-24 rounded-full border-2 border-dashed border-emerald-600 flex flex-col items-center justify-center text-[9px] font-bold text-emerald-700 transform -rotate-6">
            <span>العاصمة</span>
            <span className="font-black text-xs my-0.5">منظومة إنجاز</span>
            <span>الختم الرسمي</span>
          </div>
          <div className="text-left font-mono">
            <div className="text-slate-500 text-[10px]">كود الوثيقة:</div>
            <div className="font-bold text-emerald-800">KW-MOE-{circular.id.toUpperCase()}</div>
            <div className="text-[9px] text-slate-400 mt-1">متاح لكافة منتسبي الوزارة</div>
          </div>
        </div>

        {/* Document Copyright Notice */}
        <div className="mt-8 pt-3 border-t border-slate-200 flex justify-between items-center text-[10px] text-slate-500">
          <span>العاصمة | جميع الحقوق محفوظة © 2024 - 2026</span>
          <span className="font-mono">منظومة إنجاز الإدارية والتعليمية · قانون حقوق المؤلف (75/2019)</span>
        </div>
      </div>

      {/* ================= Top Bar Controls ================= */}
      <div className="p-3 sm:p-4 flex items-center justify-between text-white border-b border-white/10 bg-slate-950/80 backdrop-blur-md shrink-0 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-red-600/90 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm border border-red-400/40">
            PDF
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono font-bold text-emerald-400">
                {circular.decreeNumber}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.2 rounded bg-white/10 text-slate-300">
                {fileSize}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <Smartphone className="w-2.5 h-2.5" />
                <span>متوافق مع آيفون وأندرويد</span>
              </span>
            </div>
            <h3 className="text-xs sm:text-sm font-bold text-white truncate max-w-xs sm:max-w-md md:max-w-xl">
              {circular.title}
            </h3>
          </div>
        </div>

        {/* View Mode Tabs (Official A4 PDF / Scanned Image / Mobile Easy Reader) */}
        <div className="hidden md:flex items-center gap-1 bg-white/10 p-1 rounded-xl border border-white/15 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('officialPdf')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'officialPdf'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>وثيقة PDF الرسمية</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('scannedImage')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'scannedImage'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>الصورة الأصلية</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mobileReader')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'mobileReader'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>قارئ الهاتف السريع</span>
          </button>
          {isFlexibleCircular && (
            <button
              type="button"
              onClick={() => setActiveTab('scheduleTable')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'scheduleTable'
                  ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                  : 'text-amber-300 hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {isStagesFlexibleCircular
                  ? 'الجدول التفاعلي للمراحل ⏱️'
                  : 'جدول الدوام والحاسبة ⏱️'}
              </span>
            </button>
          )}
        </div>

        {/* Actions Button Group */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Focus Mode Button for enhanced readability */}
          <button
            type="button"
            onClick={() => setIsFocusMode(!isFocusMode)}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all ${
              isFocusMode
                ? 'bg-amber-400 text-slate-950 shadow-md ring-2 ring-amber-300 font-black'
                : 'bg-white/10 hover:bg-emerald-600 text-white'
            }`}
            title="نمط التركيز: تكبير حجم الخط وإخفاء العناصر غير الضرورية لسهولة القراءة"
          >
            <BookOpen className="w-4 h-4 text-amber-300 group-hover:text-white" />
            <span>{isFocusMode ? 'إنهاء نمط التركيز' : 'نمط التركيز 📖'}</span>
          </button>

          {/* Unified Cross-Platform Print/Save-to-PDF button */}
          <button
            type="button"
            onClick={handlePrint}
            className="px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-950/30 cursor-pointer active:scale-95 transition-all"
            title="طباعة أو حفظ الوثيقة بصيغة PDF على جهازك (آيفون وأندرويد والكمبيوتر)"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">طباعة / حفظ PDF</span>
          </button>

          {/* Standalone Export Button */}
          <button
            type="button"
            onClick={handleExportStandalonePdf}
            disabled={isExporting}
            className="p-2 sm:px-3 sm:py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="تنزيل نسخة PDF مستقلة A4"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">تنزيل A4</span>
          </button>

          {/* Mobile Share Button */}
          <button
            type="button"
            onClick={handleShare}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="مشاركة النشرة مع الزملاء عبر الهاتف"
            aria-label="مشاركة النشرة"
          >
            <Share2 className="w-4 h-4" />
          </button>

          {/* Close Modal Button */}
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-rose-600 text-white transition-colors cursor-pointer"
            title="إغلاق"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile Tab Switcher (Visible on mobile screens) */}
      <div className="md:hidden flex items-center justify-around bg-slate-900 border-b border-white/10 p-1.5 text-xs font-bold text-white">
        <button
          type="button"
          onClick={() => setActiveTab('officialPdf')}
          className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors ${
            activeTab === 'officialPdf' ? 'bg-emerald-600 text-white' : 'text-slate-400'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>وثيقة PDF</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('mobileReader')}
          className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors ${
            activeTab === 'mobileReader' ? 'bg-emerald-600 text-white' : 'text-slate-400'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>قراءة سريعة</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('scannedImage')}
          className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors ${
            activeTab === 'scannedImage' ? 'bg-emerald-600 text-white' : 'text-slate-400'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>الصورة</span>
        </button>
        {isFlexibleCircular && (
          <button
            type="button"
            onClick={() => setActiveTab('scheduleTable')}
            className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors ${
              activeTab === 'scheduleTable' ? 'bg-amber-400 text-slate-950 font-black' : 'text-amber-300'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>جدول الدوام</span>
          </button>
        )}
      </div>

      {/* Floating Success Feedback Toast */}
      {shareSuccess && (
        <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-bold flex items-center justify-between shadow-lg animate-fade-in z-40">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{shareSuccess}</span>
          </div>
          <button onClick={() => setShareSuccess(null)} className="text-white/80 hover:text-white cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* ================= Center Canvas ================= */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-3 sm:p-5 relative">
        {isFocusMode ? (
          /* Focus Mode Reading Canvas: Enlarged text, zero distracting elements, customizable themes */
          <div
            className={`w-full max-w-3xl rounded-3xl p-6 sm:p-10 shadow-2xl border transition-all my-auto select-text ${
              focusTheme === 'sepia'
                ? 'bg-[#fbf7ed] text-[#3e3428] border-[#e2d5bd]'
                : focusTheme === 'dark'
                ? 'bg-slate-900 text-slate-100 border-slate-800'
                : 'bg-white text-slate-900 border-slate-200'
            }`}
          >
            {/* Focus Mode Control Bar */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b ${
                focusTheme === 'sepia'
                  ? 'border-[#e8ddc7]'
                  : focusTheme === 'dark'
                  ? 'border-slate-800'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-black text-sm">نمط التركيز والقراءة المريحة</h3>
                  <p className="text-[11px] opacity-70">
                    تم إخفاء الزخارف والأختام لتكبير الخط وتركيز القراءة بوضوح تام
                  </p>
                </div>
              </div>

              {/* Controls: Font Size & Theme & Exit */}
              <div className="flex items-center gap-2 flex-wrap">
                {/* Font Size Adjusters */}
                <div
                  className={`flex items-center gap-1 px-2 py-1 rounded-xl border ${
                    focusTheme === 'sepia'
                      ? 'bg-[#f4ebd6] border-[#dfd2b5]'
                      : focusTheme === 'dark'
                      ? 'bg-slate-800 border-slate-700'
                      : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setFocusFontSize((prev) => Math.max(16, prev - 2))}
                    className="w-7 h-7 rounded-lg font-black hover:opacity-80 flex items-center justify-center text-xs cursor-pointer active:scale-95 transition-all"
                    title="تصغير حجم الخط"
                  >
                    A-
                  </button>
                  <span className="font-mono text-xs font-bold px-1.5 min-w-[38px] text-center">
                    {focusFontSize}px
                  </span>
                  <button
                    type="button"
                    onClick={() => setFocusFontSize((prev) => Math.min(34, prev + 2))}
                    className="w-7 h-7 rounded-lg font-black hover:opacity-80 flex items-center justify-center text-xs cursor-pointer active:scale-95 transition-all"
                    title="تكبير حجم الخط"
                  >
                    A+
                  </button>
                </div>

                {/* Theme Palette */}
                <div
                  className={`flex items-center gap-1 p-1 rounded-xl border ${
                    focusTheme === 'sepia'
                      ? 'bg-[#f4ebd6] border-[#dfd2b5]'
                      : focusTheme === 'dark'
                      ? 'bg-slate-800 border-slate-700'
                      : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setFocusTheme('light')}
                    className={`px-2 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                      focusTheme === 'light'
                        ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-300'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    title="مظهر أبيض ناصع"
                  >
                    ☀️ ناصع
                  </button>
                  <button
                    type="button"
                    onClick={() => setFocusTheme('sepia')}
                    className={`px-2 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                      focusTheme === 'sepia'
                        ? 'bg-[#eadebe] text-[#3e3428] shadow-xs ring-1 ring-[#cbb792]'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    title="مظهر ورقي دافئ للعين"
                  >
                    📜 دافئ
                  </button>
                  <button
                    type="button"
                    onClick={() => setFocusTheme('dark')}
                    className={`px-2 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                      focusTheme === 'dark'
                        ? 'bg-slate-950 text-white shadow-xs ring-1 ring-slate-700'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    title="مظهر ليلي مريح"
                  >
                    🌙 ليلي
                  </button>
                </div>

                {/* Exit Focus Mode */}
                <button
                  type="button"
                  onClick={() => setIsFocusMode(false)}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center gap-1 cursor-pointer transition-all"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>الخروج</span>
                </button>
              </div>
            </div>

            {/* Document Header Metadata */}
            <div className="space-y-3 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold opacity-75">
                <span className="font-mono bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                  {circular.decreeNumber}
                </span>
                <span>تاريخ الصدور: {circular.issueDate}</span>
                <span>الجهة: {circular.issuer}</span>
              </div>

              <h1
                className="font-black leading-snug tracking-tight"
                style={{ fontSize: `${Math.round(focusFontSize * 1.35)}px` }}
              >
                {circular.title}
              </h1>
            </div>

            {/* Executive Summary */}
            <div
              className={`p-5 rounded-2xl mb-6 border transition-all ${
                focusTheme === 'sepia'
                  ? 'bg-[#f4ebd6]/70 border-[#dfd2b5]'
                  : focusTheme === 'dark'
                  ? 'bg-slate-800/60 border-slate-700'
                  : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              }`}
            >
              <div className="font-black text-xs uppercase tracking-wider mb-2 opacity-80 flex items-center gap-1.5">
                <FileCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>الملخص والهدف المباشر من النشرة:</span>
              </div>
              <p
                className="leading-relaxed font-medium"
                style={{ fontSize: `${focusFontSize}px` }}
              >
                {circular.summary}
              </p>
            </div>

            {/* Decision Articles without distracting elements */}
            <div className="space-y-4 mb-8">
              <div className="text-xs font-black opacity-70 tracking-wider">
                بنود ومواد القرار الرسمي:
              </div>
              {defaultArticles.map((art, idx) => (
                <div
                  key={idx}
                  className={`p-5 rounded-2xl border transition-all ${
                    focusTheme === 'sepia'
                      ? 'bg-white/60 border-[#e8ddc7]'
                      : focusTheme === 'dark'
                      ? 'bg-slate-800/40 border-slate-800'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <p
                    className="leading-loose"
                    style={{ fontSize: `${focusFontSize}px` }}
                  >
                    {art}
                  </p>
                </div>
              ))}
            </div>

            {/* Interactive Flexible Timetable in Focus Mode */}
            {isFlexibleCircular && (
              <div className="mb-8">
                {isStagesFlexibleCircular ? (
                  <AllStagesSchoolTimetable
                    defaultStage="compare"
                    onOpenOriginalFlexibleImage={() => {
                      setIsFocusMode(false);
                      setActiveTab('scannedImage');
                    }}
                  />
                ) : (
                  <FlexibleWorkHoursTable
                    onOpenOriginalImage={() => {
                      setIsFocusMode(false);
                      setActiveTab('scannedImage');
                    }}
                  />
                )}
              </div>
            )}

            {/* Quick Actions at Bottom of Focus Mode */}
            <div
              className={`pt-5 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${
                focusTheme === 'sepia'
                  ? 'border-[#e8ddc7]'
                  : focusTheme === 'dark'
                  ? 'border-slate-800'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyText}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                >
                  {isCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{isCopied ? 'تم نسخ النص بالكامل' : 'نسخ نص التعميم'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/10 hover:bg-white/20 font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-emerald-500" />
                  <span>مشاركة</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsFocusMode(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <span>العودة للوثيقة الرسمية</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Mode 1: Official Ministerial A4 PDF Document Canvas */}
            {activeTab === 'officialPdf' && (
          <div
            ref={documentRef}
            className="w-full max-w-[210mm] bg-white text-slate-900 rounded-2xl shadow-2xl p-6 sm:p-10 my-auto border border-slate-200 transition-all select-text"
            style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
          >
            {/* Header with Official Emblem and Letterhead */}
            <div className="border-b-2 border-emerald-800 pb-4 mb-5 flex items-center justify-between gap-3">
              <div className="text-right">
                <div className="text-sm sm:text-base font-black text-emerald-950">العاصمة</div>
                <div className="text-xs sm:text-sm font-black text-slate-900">منظومة إنجاز</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{circular.issuer}</div>
              </div>

              <div className="text-center">
                <img
                  src="/assets/aistudio/______________50906eb8.jpeg"
                  alt="شعار العاصمة"
                  className="w-14 h-14 sm:w-16 sm:h-16 object-contain rounded-xl mx-auto shadow-xs border border-amber-400/40"
                />
              </div>

              <div className="text-left font-mono text-[11px] sm:text-xs">
                <div className="font-bold text-emerald-800">التاريخ: {circular.issueDate}</div>
                <div className="text-slate-500">التصنيف: {circular.category}</div>
                <div className="text-[10px] text-emerald-600 font-bold mt-0.5">منظومة إنجاز 🇰🇼</div>
              </div>
            </div>

            {/* Title & Decree Banner */}
            <div className="p-3.5 sm:p-4 rounded-xl bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white text-center shadow-sm space-y-1">
              <div className="font-mono text-xs sm:text-sm text-emerald-300 font-black">
                {circular.decreeNumber}
              </div>
              <h2 className="text-sm sm:text-base font-black leading-snug">
                {circular.title}
              </h2>
            </div>

            {/* Official Summary Box */}
            <div className="mt-4 p-3.5 sm:p-4 rounded-xl bg-slate-50 border-r-4 border-emerald-600 text-xs sm:text-sm text-slate-700 leading-relaxed">
              <div className="font-black text-emerald-900 mb-1 flex items-center gap-1.5">
                <FileCheck className="w-4 h-4 text-emerald-600" />
                <span>موجز النشرة الوزارية:</span>
              </div>
              <p>{circular.summary}</p>
            </div>

            {/* Formal Articles & Regulations */}
            <div className="mt-4 space-y-2">
              <div className="font-bold text-xs sm:text-sm text-slate-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>بنود ومواد القرار التنفيذي:</span>
              </div>
              {defaultArticles.map((article, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-white border border-slate-200 rounded-xl text-xs sm:text-[13px] text-slate-800 leading-relaxed shadow-2xs"
                >
                  {article}
                </div>
              ))}
            </div>

            {/* Quick Action to Interactive Flexible Timetable */}
            {isFlexibleCircular && (
              <div className="mt-4 p-4 rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100/50 border border-amber-300 text-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 font-black flex items-center justify-center shrink-0 shadow-xs">
                    <Clock className="w-5 h-5" />
                  </span>
                  <div>
                    <div className="font-black text-xs text-amber-950">
                      {isStagesFlexibleCircular
                        ? 'جدول توقيت الدوام المرن للمراحل التعليمية الأربع'
                        : 'جدول توضيح الحضور والانصراف المعتمد (الدوام المرن)'}
                    </div>
                    <div className="text-[11px] text-amber-900/80">
                      {isStagesFlexibleCircular
                        ? 'بطاقات المراحل الأربع وحاسبة الحضور والانصراف وبصمة التواجد (+2:01 · 60 دقيقة)'
                        : 'حاسبة ذكية ومباشرة لحساب موعد انصراف الإناث والذكور وفق النشرة الرسمية'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('scheduleTable')}
                  className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 transition-all self-start sm:self-auto"
                >
                  <Clock className="w-3.5 h-3.5 text-amber-300" />
                  <span>فتح جدول الدوام والحاسبة ⏱️</span>
                </button>
              </div>
            )}

            {/* Tags Bar */}
            {circular.tags.length > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5 flex-wrap text-[10px] text-emerald-800">
                <Tag className="w-3.5 h-3.5 text-emerald-600" />
                <span className="font-bold">الكلمات الدالة:</span>
                {circular.tags.map((tag) => (
                  <span key={tag} className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200">
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Official Signatures & Seal Box */}
            <div className="mt-6 pt-5 border-t border-dashed border-slate-300 flex items-end justify-between gap-3 flex-wrap">
              <div className="text-center sm:text-right">
                <div className="text-[11px] text-slate-400">الاعتماد الرسمي والتوجيه</div>
                <div className="text-xs sm:text-sm font-black text-slate-900 mt-0.5">{signatory}</div>
                <div className="text-[10px] text-emerald-700 font-bold mt-1 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>معتمد وموثق عبر منظومة إنجاز الرسمية</span>
                </div>
              </div>

              {/* Ministerial Circular Verification Stamp */}
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-dashed border-emerald-600 flex flex-col items-center justify-center text-[10px] text-emerald-800 font-black shadow-xs bg-emerald-50/40 transform -rotate-3 mx-auto sm:mx-0">
                <span className="text-[9px]">العاصمة</span>
                <span className="text-xs text-emerald-950 font-black my-0.5">منظومة إنجاز</span>
                <span className="text-[9px]">الختم المعتمد</span>
                <span className="text-[8px] font-mono mt-0.5 text-emerald-600">VERIFIED ✓</span>
              </div>

              <div className="text-left font-mono">
                <div className="text-[10px] text-slate-400">رمز توثيق الوثيقة:</div>
                <div className="text-xs font-bold text-emerald-800">KW-MOE-{circular.id.toUpperCase()}</div>
                <div className="text-[9px] text-slate-400 mt-0.5">متاحة لاطلاع وتصفح الجميع</div>
              </div>
            </div>
          </div>
        )}

        {/* Mode 2: Original Scanned Image Canvas - Professional High-Precision Viewer */}
        {activeTab === 'scannedImage' && (
          <div className="w-full max-w-5xl my-auto">
            <ProfessionalImageViewer
              imageUrl={circular.imageUrl || '/assets/aistudio/images_17960ecd.jpeg'}
              title={circular.title}
              decreeNumber={circular.decreeNumber}
              issuer={circular.issuer}
              issueDate={circular.issueDate}
              isStandaloneModal={false}
            />
          </div>
        )}

        {/* Mode 3: Interactive All-Stages School & Flexible Work Hours Timetable */}
        {activeTab === 'scheduleTable' && (
          <div className="w-full max-w-5xl my-auto">
            <AllStagesSchoolTimetable
              defaultStage={isStagesFlexibleCircular ? 'compare' : 'flexible'}
              onOpenOriginalFlexibleImage={() => setActiveTab('scannedImage')}
            />
          </div>
        )}

        {/* Mode 3: Mobile Easy Reader (قراءة مريحة بدون تصغير على شاشات الهواتف) */}
        {activeTab === 'mobileReader' && (
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-7 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white space-y-4 my-auto">
            {/* Top controls: font size adjust */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
              <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <Smartphone className="w-4 h-4" />
                <span>وضع القراءة المخصص لشاشات الهاتف</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setFontSize((f) => Math.max(12, f - 1))}
                  className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 font-bold hover:bg-slate-200"
                  title="تصغير الخط"
                >
                  A-
                </button>
                <span className="font-mono text-xs px-1 text-slate-400">{fontSize}px</span>
                <button
                  type="button"
                  onClick={() => setFontSize((f) => Math.min(22, f + 1))}
                  className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 font-bold hover:bg-slate-200"
                  title="تكبير الخط"
                >
                  A+
                </button>
              </div>
            </div>

            <div>
              <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 block">
                {circular.decreeNumber}
              </span>
              <h2 className="text-base sm:text-lg font-black leading-snug mt-1">
                {circular.title}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-2">
                <span>{circular.issuer}</span>
                <span>·</span>
                <span className="font-mono">{circular.issueDate}</span>
              </div>
            </div>

            <div
              className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-slate-800 dark:text-slate-200 leading-relaxed"
              style={{ fontSize: `${fontSize}px` }}
            >
              <div className="font-black text-emerald-900 dark:text-emerald-300 text-xs mb-1">
                الملخص التنفيذي:
              </div>
              <p>{circular.summary}</p>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-xs text-slate-500">نصوص المواد الرسمية:</div>
              {defaultArticles.map((art, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 leading-relaxed"
                  style={{ fontSize: `${fontSize - 1}px` }}
                >
                  {art}
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={handleCopyText}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{isCopied ? 'تم النسخ بنجاح' : 'نسخ نص النشرة'}</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-emerald-600" />
                <span>حفظ كـ PDF</span>
              </button>
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {/* ================= Bottom Bar Controls (For PDF and Reader views) ================= */}
      {activeTab !== 'scannedImage' && (
        <div className="p-3 sm:p-4 bg-slate-950/90 text-white border-t border-white/10 shrink-0">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            {/* Zoom controls for A4 view */}
            <div className="flex items-center gap-1.5 justify-center sm:justify-start">
              <span className="text-[11px] text-slate-400 font-medium">التحكم بالحجم:</span>
              <button
                type="button"
                onClick={handleZoomOut}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                title="تصغير"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-xs px-1 text-emerald-400 min-w-[40px] text-center">
                {zoom}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                title="تكبير"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleResetZoom}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors cursor-pointer text-[10px]"
                title="إعادة ضبط 100%"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-center sm:justify-end gap-2 flex-wrap">
              <span className="text-[11px] text-slate-400 hidden md:inline">
                جاهز للطباعة بحجم A4 أو الحفظ كملف PDF على آيفون وأندرويد
              </span>
              <button
                type="button"
                onClick={handlePrint}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة / حفظ PDF في الهاتف</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
