/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ThemeId,
  LayoutMode,
  CardStyle,
  THEME_CONFIGS,
} from '../utils/theme.ts';
import {
  X,
  Palette,
  Layout,
  Layers,
  Check,
  Monitor,
  Tablet,
  Smartphone,
  Sparkles,
  Shield,
  Eye,
  CheckCircle2,
} from 'lucide-react';

interface ThemeCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeThemeId: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  layoutMode: LayoutMode;
  onSelectLayoutMode: (mode: LayoutMode) => void;
  cardStyle: CardStyle;
  onSelectCardStyle: (style: CardStyle) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const ThemeCustomizerModal: React.FC<ThemeCustomizerModalProps> = ({
  isOpen,
  onClose,
  activeThemeId,
  onSelectTheme,
  layoutMode,
  onSelectLayoutMode,
  cardStyle,
  onSelectCardStyle,
  isDark,
  onToggleTheme,
}) => {
  if (!isOpen) return null;

  const currentTheme = THEME_CONFIGS[activeThemeId] || THEME_CONFIGS['kuwait-emerald'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-modal-title"
    >
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md"
              style={{ background: currentTheme.cssVars['--theme-gradient'] }}
            >
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="theme-modal-title"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"
              >
                <span>مظهر التطبيق الاحترافي</span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  تخصيص متقدم
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                اختر الهوية البصرية وشكل العرض وطراز البطاقات المناسب لبيئة عملك
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
          {/* Section 1: Visual Color Identities */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>1. أنماط الهوية البصرية والألوان (5 أشكال احترافية)</span>
              </label>
              <span className="text-[11px] text-slate-400">تطبيق فوري</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(Object.keys(THEME_CONFIGS) as ThemeId[]).map((themeKey) => {
                const conf = THEME_CONFIGS[themeKey];
                const isSelected = activeThemeId === themeKey;

                return (
                  <div
                    key={themeKey}
                    onClick={() => onSelectTheme(themeKey)}
                    className={`relative p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-slate-900 dark:border-white ring-2 ring-emerald-500/20 shadow-md bg-slate-50 dark:bg-slate-800/80'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40 hover:bg-slate-50/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {conf.badgeAr}
                        </span>
                        {isSelected && (
                          <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            مفعل
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: conf.previewColors.primary }}
                        />
                        {conf.nameAr}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                        {conf.taglineAr}
                      </p>
                    </div>

                    {/* Color Swatches Palette */}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-5 h-5 rounded-md shadow-xs border border-black/10"
                          style={{ backgroundColor: conf.previewColors.primary }}
                          title="اللون الرئيسي"
                        />
                        <span
                          className="w-5 h-5 rounded-md shadow-xs border border-black/10"
                          style={{ backgroundColor: conf.previewColors.secondary }}
                          title="اللون الثانوي"
                        />
                        <span
                          className="w-5 h-5 rounded-md shadow-xs border border-black/10"
                          style={{ backgroundColor: conf.previewColors.accent }}
                          title="لون التمييز"
                        />
                        <span
                          className="w-5 h-5 rounded-md shadow-xs border border-black/10"
                          style={{ backgroundColor: conf.previewColors.bg }}
                          title="خلفية الهوية"
                        />
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">
                        {conf.previewColors.primary}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Layout Presentation Modes */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                <Layout className="w-3.5 h-3.5 text-blue-500" />
                <span>2. شكل وأسلوب عرض الشاشة</span>
              </label>
              <span className="text-[11px] text-slate-400">يناسب جميع الشاشات</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Option 1: Desktop Pro */}
              <button
                type="button"
                onClick={() => onSelectLayoutMode('desktop-pro')}
                className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between ${
                  layoutMode === 'desktop-pro'
                    ? 'border-slate-900 dark:border-white ring-2 ring-blue-500/20 shadow-md bg-slate-50 dark:bg-slate-800/80'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-2">
                  <Monitor className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  {layoutMode === 'desktop-pro' && (
                    <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  )}
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    لوحة تحكم تنفيذية
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    عرض مكتبي واسع (1200px) يستغل مساحة الشاشة بالكامل للكمبيوتر والتابلت.
                  </p>
                </div>
              </button>

              {/* Option 2: Balanced Workspace */}
              <button
                type="button"
                onClick={() => onSelectLayoutMode('tablet-compact')}
                className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between ${
                  layoutMode === 'tablet-compact'
                    ? 'border-slate-900 dark:border-white ring-2 ring-emerald-500/20 shadow-md bg-slate-50 dark:bg-slate-800/80'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-2">
                  <Tablet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  {layoutMode === 'tablet-compact' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    العرض المتوازن المريح
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    عرض مركزي أنيق (860px) مريح للعين أثناء متابعة المهام والقرارات.
                  </p>
                </div>
              </button>

              {/* Option 3: Mobile Mockup Frame */}
              <button
                type="button"
                onClick={() => onSelectLayoutMode('mobile-frame')}
                className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between ${
                  layoutMode === 'mobile-frame'
                    ? 'border-slate-900 dark:border-white ring-2 ring-indigo-500/20 shadow-md bg-slate-50 dark:bg-slate-800/80'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-2">
                  <Smartphone className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  {layoutMode === 'mobile-frame' && (
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  )}
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    محاكي الهاتف الذكي
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    إطار الهاتف (iPhone/Android) لتجربة تطبيق الجوال والجزيرة التفاعلية.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Section 3: Card Surface Styling */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-teal-600" />
                <span>3. أسلوب البطاقات والأسطح</span>
              </label>
              <span className="text-[11px] text-slate-400">تأثيرات بصرية</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Modern Clean */}
              <button
                type="button"
                onClick={() => onSelectCardStyle('modern-clean')}
                className={`p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                  cardStyle === 'modern-clean'
                    ? 'border-slate-900 dark:border-white ring-2 ring-slate-400/20 bg-slate-50 dark:bg-slate-800/70'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-white dark:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    كلاسيكي مصقول
                  </span>
                  {cardStyle === 'modern-clean' && (
                    <Check className="w-3.5 h-3.5 text-slate-900 dark:text-white stroke-[3]" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  حدود دقيقة وظلال هادئة ناعمة تعزز التركيز وسرعة القراءة.
                </p>
              </button>

              {/* Glass Frost */}
              <button
                type="button"
                onClick={() => onSelectCardStyle('glass-frost')}
                className={`p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                  cardStyle === 'glass-frost'
                    ? 'border-slate-900 dark:border-white ring-2 ring-slate-400/20 bg-slate-50 dark:bg-slate-800/70'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-white dark:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    زجاجي بلوري (Glass)
                  </span>
                  {cardStyle === 'glass-frost' && (
                    <Check className="w-3.5 h-3.5 text-slate-900 dark:text-white stroke-[3]" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  تأثير الزجاج الشفاف وتدرجات ناعمة تعكس فخامة التطبيقات الحديثة.
                </p>
              </button>

              {/* Executive Sharp */}
              <button
                type="button"
                onClick={() => onSelectCardStyle('executive-sharp')}
                className={`p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                  cardStyle === 'executive-sharp'
                    ? 'border-slate-900 dark:border-white ring-2 ring-slate-400/20 bg-slate-50 dark:bg-slate-800/70'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 bg-white dark:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    تنفيذي دقيق عالي التباين
                  </span>
                  {cardStyle === 'executive-sharp' && (
                    <Check className="w-3.5 h-3.5 text-slate-900 dark:text-white stroke-[3]" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  حدود أوضح وزوايا هندسية مدمجة لإظهار البيانات بدقة فائقة.
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleTheme}
              type="button"
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <span>{isDark ? '☀️ التبديل للوضع النهاري' : '🌙 التبديل للوضع الليلي'}</span>
            </button>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="px-5 py-2 rounded-xl text-white font-bold text-xs shadow-md transition-all cursor-pointer active:scale-95"
            style={{ backgroundColor: currentTheme.cssVars['--theme-primary'] }}
          >
            تطبيق وحفظ التفضيلات
          </button>
        </div>
      </div>
    </div>
  );
};
