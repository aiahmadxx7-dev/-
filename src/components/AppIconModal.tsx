/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import {
  X,
  Download,
  Share2,
  Check,
  Sparkles,
  Smartphone,
  Layers,
  Palette,
  ExternalLink,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { MinistryOfEducationLogo, MoeIconTheme } from './MinistryOfEducationLogo.tsx';

interface AppIconModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AppIconModal: React.FC<AppIconModalProps> = ({ isOpen, onClose }) => {
  const [selectedTheme, setSelectedTheme] = useState<MoeIconTheme>('emerald');
  const [downloadFormat, setDownloadFormat] = useState<'png' | 'svg'>('png');
  const [downloadResolution, setDownloadResolution] = useState<512 | 1024>(1024);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const themes: { id: MoeIconTheme; name: string; desc: string; bgClass: string; badgeClass: string }[] = [
    {
      id: 'emerald',
      name: 'الزمردي الرسمي',
      desc: 'الهوية الرسمية للعاصمة',
      bgClass: 'from-emerald-900 to-teal-950',
      badgeClass: 'bg-emerald-600 text-white',
    },
    {
      id: 'navy',
      name: 'الكحلي الدبلوماسي',
      desc: 'الأزرق البحري الكويتي الفاخر',
      bgClass: 'from-blue-900 to-slate-950',
      badgeClass: 'bg-blue-600 text-white',
    },
    {
      id: 'pearl',
      name: 'اللؤلؤي الملكي',
      desc: 'خلفية بيضاء نقية مع الذهب',
      bgClass: 'from-slate-100 to-slate-200 text-slate-900',
      badgeClass: 'bg-amber-500 text-slate-950',
    },
    {
      id: 'obsidian',
      name: 'الأسود والذهب',
      desc: 'نسخة المساء الفاخرة',
      bgClass: 'from-zinc-900 to-black',
      badgeClass: 'bg-amber-400 text-zinc-950',
    },
  ];

  const [iconMode, setIconMode] = useState<'official' | 'vector'>('official');

  // Direct download of the uploaded official 3D image
  const handleDownloadOfficial = () => {
    const link = document.createElement('a');
    link.href = '/assets/aistudio/______________50906eb8.jpeg';
    link.download = 'alasima-injaz-official-icon.jpeg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Client-side instant HD PNG / SVG export using Canvas
  const handleDownload = () => {
    setIsExporting(true);

    try {
      const svgEl = previewRef.current?.querySelector('svg');
      if (!svgEl) {
        setIsExporting(false);
        return;
      }

      const svgData = new XMLSerializer().serializeToString(svgEl);

      if (downloadFormat === 'svg') {
        const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
        const svgUrl = URL.createObjectURL(svgBlob);
        const link = document.createElement('a');
        link.href = svgUrl;
        link.download = `alasima-injaz-app-icon-${selectedTheme}.svg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(svgUrl);
        setIsExporting(false);
        return;
      }

      // High-res PNG export
      const canvas = document.createElement('canvas');
      canvas.width = downloadResolution;
      canvas.height = downloadResolution;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        setIsExporting(false);
        return;
      }

      const img = new Image();
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `alasima-injaz-app-icon-${downloadResolution}x${downloadResolution}-${selectedTheme}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        setIsExporting(false);
      };

      img.onerror = () => {
        const link = document.createElement('a');
        link.href = '/assets/aistudio/______________50906eb8.jpeg';
        link.download = 'alasima-injaz-app-icon.jpeg';
        link.click();
        setIsExporting(false);
      };

      img.src = url;
    } catch {
      setIsExporting(false);
    }
  };

  const handleCopyShareLink = () => {
    navigator.clipboard.writeText(window.location.origin);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header Bar */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/70">
          <div className="flex items-center gap-2.5">
            <div className="p-1 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 shrink-0 shadow-sm">
              <img
                src="/assets/aistudio/______________50906eb8.jpeg"
                alt="شعار العاصمة"
                className="w-8 h-8 rounded-[9px] object-cover"
              />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white leading-tight">
                أيقونة وشعار تطبيق العاصمة
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                الشعار الرسمي والهوية المعتمدة لتطبيق إنجـــاز الوظيفي
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Main Mode Toggle: Official 3D Icon vs Vector Themes */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
            <button
              type="button"
              onClick={() => setIconMode('official')}
              className={`py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                iconMode === 'official'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200/60 dark:border-slate-700/60'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>الأيقونة الرسمية المعتمدة (3D)</span>
            </button>
            <button
              type="button"
              onClick={() => setIconMode('vector')}
              className={`py-2 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                iconMode === 'vector'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200/60 dark:border-slate-700/60'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-emerald-500" />
              <span>الأنماط المتجهية (Vector)</span>
            </button>
          </div>

          {/* Section 1: Official 3D Badge View */}
          {iconMode === 'official' ? (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-center gap-6 p-6 rounded-3xl bg-radial from-slate-100 via-slate-100 to-slate-200 dark:from-slate-800 dark:via-slate-900 dark:to-slate-950 border border-slate-200/80 dark:border-slate-700/60 shadow-inner">
                {/* 3D App Icon Badge */}
                <div className="relative shrink-0 flex items-center justify-center drop-shadow-2xl group hover:scale-105 transition-transform">
                  <div className="p-1 rounded-[38px] bg-gradient-to-br from-amber-300 via-amber-400 to-amber-700 shadow-2xl shadow-emerald-950/40">
                    <img
                      src="/assets/aistudio/______________50906eb8.jpeg"
                      alt="أيقونة وشعار العاصمة - تطبيق إنجاز"
                      className="w-48 h-48 sm:w-52 sm:h-52 rounded-[34px] object-cover shadow-inner"
                    />
                  </div>
                  <span className="absolute -bottom-2.5 px-3 py-0.5 rounded-full bg-slate-950/90 text-amber-300 text-[10px] font-bold border border-amber-400/40 backdrop-blur-sm shadow-md">
                    الأيقونة الرسمية المعتمدة 🇰🇼
                  </span>
                </div>

                {/* Description & Official Heraldry Elements */}
                <div className="space-y-3 text-right">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/90 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>الهوية المعتمدة · العاصمة</span>
                  </div>

                  <h4 className="text-lg font-black text-slate-900 dark:text-white">
                    تطبيق إنجـــاز الوظيفي للموظفين والمعلمين
                  </h4>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                    الأيقونة الرسمية ثلاثية الأبعاد المصممة بإطار ذهبي مذهب مع خلفية هندسية إسلامية زمردية كويتية، وتتضمن:
                  </p>

                  {/* Badges of key features */}
                  <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                    <div className="flex items-center gap-1.5 bg-white/80 dark:bg-slate-800/80 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold">
                      <span className="text-amber-500">🦅</span>
                      <span>صقر قريش الذهبي</span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-white/80 dark:bg-slate-800/80 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold">
                      <span className="text-blue-500">⛵</span>
                      <span>سفينة البوم الشراعي الكويتي</span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-white/80 dark:bg-slate-800/80 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold">
                      <span className="text-emerald-500">📖</span>
                      <span>كتاب العلم والتربية</span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-white/80 dark:bg-slate-800/80 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold">
                      <span className="text-rose-500">🇰🇼</span>
                      <span>درع وعلم العاصمة</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Direct Download of Official Icon */}
              <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="space-y-0.5 text-right">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>تحميل الأيقونة الرسمية بحجمها الكامل</span>
                  </div>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    صورة أصلية عالية الوضوح بدقة كاملة للاستخدام في النشر والمراسلات والتقارير
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadOfficial}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/20 transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>تحميل الأيقونة الرسمية (HD)</span>
                </button>
              </div>
            </div>
          ) : (
            /* Section 2: Vector Themes View */
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-center gap-6 p-6 rounded-3xl bg-radial from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-950 border border-slate-200/80 dark:border-slate-700/60 shadow-inner">
                {/* Vector Icon */}
                <div
                  ref={previewRef}
                  className="relative shrink-0 flex items-center justify-center drop-shadow-2xl group hover:scale-105 transition-transform"
                >
                  <MinistryOfEducationLogo
                    size="hero"
                    variant="app-icon"
                    theme={selectedTheme}
                  />
                  <span className="absolute -bottom-2 px-3 py-0.5 rounded-full bg-slate-900/90 text-amber-400 text-[10px] font-bold border border-amber-400/30 backdrop-blur-sm">
                    معاينة المتجه
                  </span>
                </div>

                <div className="space-y-3 text-right">
                  <h4 className="text-lg font-black text-slate-900 dark:text-white">
                    التصميم المتجهي القابل للتكبير
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                    نسخة متجهية نقية (Vector SVG) تحتفظ بحدتها وجودتها عند أي مقاس طباعة أو شاشات عملاقة، مع 4 ألوان هويات مختارة.
                  </p>
                </div>
              </div>

              {/* Theme Selector */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Palette className="w-4 h-4 text-emerald-600" />
                  اختر نمط ولون الأيقونة:
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {themes.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTheme(t.id)}
                      className={`p-3 rounded-2xl border text-right transition-all cursor-pointer relative ${
                        selectedTheme === t.id
                          ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                      }`}
                    >
                      {selectedTheme === t.id && (
                        <span className="absolute top-2 left-2 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={`w-3.5 h-3.5 rounded-full bg-gradient-to-br ${t.bgClass} border border-white/20 shadow-xs`} />
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {t.name}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                        {t.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Download & Export Options */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setDownloadFormat('png')}
                        className={`px-3 py-1 rounded-lg transition-all ${
                          downloadFormat === 'png'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                        }`}
                      >
                        صورة PNG فائقة الدقة
                      </button>
                      <button
                        type="button"
                        onClick={() => setDownloadFormat('svg')}
                        className={`px-3 py-1 rounded-lg transition-all ${
                          downloadFormat === 'svg'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                        }`}
                      >
                        متجه SVG
                      </button>
                    </div>

                    {downloadFormat === 'png' && (
                      <div className="flex items-center gap-1 p-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono">
                        <button
                          type="button"
                          onClick={() => setDownloadResolution(512)}
                          className={`px-2.5 py-1 rounded-lg transition-all ${
                            downloadResolution === 512
                              ? 'bg-slate-800 text-white dark:bg-slate-700'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          512×512
                        </button>
                        <button
                          type="button"
                          onClick={() => setDownloadResolution(1024)}
                          className={`px-2.5 py-1 rounded-lg transition-all ${
                            downloadResolution === 1024
                              ? 'bg-slate-800 text-white dark:bg-slate-700'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          1024×1024 (HD)
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={isExporting}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/20 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {isExporting ? 'جاري تصدير الصورة...' : `تحميل صورة الأيقونة (${downloadFormat.toUpperCase()})`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* How to Add as Mobile App Icon (PWA Guide) */}
          <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 space-y-2.5">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-xs">
              <Smartphone className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>كيفية تثبيت هذه الأيقونة على الشاشة الرئيسية لهاتفك الذكي:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700 dark:text-slate-300">
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-amber-100 dark:border-amber-900/40 space-y-1">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1">
                  <span>📱 أجهزة iPhone (متصفح Safari):</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  اضغط على زر المشاركة <Share2 className="w-3 h-3 inline mx-0.5 text-blue-500" /> أسفل الشاشة، ثم اختر <strong>«إضافة إلى الصفحة الرئيسية» (Add to Home Screen)</strong> لتظهر أيقونة العاصمة فوراً.
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-amber-100 dark:border-amber-900/40 space-y-1">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1">
                  <span>🤖 أجهزة Android (متصفح Chrome):</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  اضغط على القائمة الثلاثية النقاط (⋮) أعلى المتصفح، ثم اختر <strong>«تثبيت التطبيق» (Install App)</strong> أو «إضافة إلى الشاشة الرئيسية».
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 flex items-center justify-between">
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-emerald-600 transition-colors cursor-pointer"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
            <span>{copiedLink ? 'تم نسخ رابط التطبيق بنجاح' : 'نسخ رابط التطبيق للموظفين'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
