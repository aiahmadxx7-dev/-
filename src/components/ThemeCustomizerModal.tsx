/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ThemeId,
  ColorSchemeMode,
  LayoutMode,
  CardStyle,
  DesignCategory,
  DESIGN_SHOWCASE_ORDER,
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
  Sun,
  Moon,
  SunMoon,
  CheckCircle2,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext.tsx';
import { DesignPreviewMockup } from './DesignPreviewMockup.tsx';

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
  colorScheme?: ColorSchemeMode;
  systemPrefersDark?: boolean;
  onSelectColorScheme?: (mode: ColorSchemeMode) => void;
  onToggleTheme: () => void;
  onApplyFullDesign?: (themeId: ThemeId, includeColorScheme?: boolean) => void;
}

type StudioTab = 'gallery' | 'finetune';
type GalleryFilter = 'all' | DesignCategory;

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
  colorScheme = 'system',
  systemPrefersDark = false,
  onSelectColorScheme,
  onToggleTheme,
  onApplyFullDesign,
}) => {
  const { isEn, dir, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<StudioTab>('gallery');
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('all');
  const [previewDarkMode, setPreviewDarkMode] = useState<boolean>(isDark);
  const [applyRecommendedLighting, setApplyRecommendedLighting] = useState<boolean>(true);

  if (!isOpen) return null;

  const currentTheme = THEME_CONFIGS[activeThemeId] || THEME_CONFIGS['kuwait-emerald'];

  const allShowcaseDesigns = DESIGN_SHOWCASE_ORDER.map((id) => THEME_CONFIGS[id]);
  const visibleDesigns =
    galleryFilter === 'all'
      ? allShowcaseDesigns
      : allShowcaseDesigns.filter((d) => d.category === galleryFilter);

  const handleApplyDesignPreset = (themeId: ThemeId) => {
    if (onApplyFullDesign) {
      onApplyFullDesign(themeId, applyRecommendedLighting);
      return;
    }
    const conf = THEME_CONFIGS[themeId];
    onSelectTheme(themeId);
    if (conf) {
      onSelectCardStyle(conf.recommendedCardStyle);
      if (applyRecommendedLighting && onSelectColorScheme) {
        onSelectColorScheme(conf.recommendedColorScheme);
      }
    }
  };

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-5xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Studio Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ background: currentTheme.cssVars['--theme-gradient'] }}
            >
              <Palette className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="theme-modal-title"
                className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight truncate"
              >
                {t('معرض تصاميم التطبيق الاحترافية', 'App Design Studio')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {t(
                  'قارن بين 6 تصاميم متكاملة وطبّق أي تصميم بضغطة واحدة مع معاينة فورية',
                  'Compare 6 complete architectural designs and apply any look live with one click'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Segmented Mode Switcher: Gallery vs Fine-Tune */}
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setActiveTab('gallery')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'gallery'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 theme-brand-text" />
                <span>{t('معرض التصاميم (6)', 'Design Gallery (6)')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('finetune')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'finetune'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t('تخصيص دقيق', 'Fine-Tune')}</span>
              </button>
            </div>

            <button
              onClick={onClose}
              type="button"
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label={t('إغلاق', 'Close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {activeTab === 'gallery' ? (
            <>
              {/* Gallery Filter Bar + Mockup Preview Mode Switch */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'all', label: t('جميع التصاميم (6)', 'All Designs (6)') },
                      { id: 'executive', label: t('إداري وتنفيذي', 'Executive') },
                      { id: 'modern', label: t('عصري وبلوري', 'Modern & Glass') },
                      { id: 'editorial', label: t('تحريري وهادئ', 'Editorial & Calm') },
                    ] as { id: GalleryFilter; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setGalleryFilter(item.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        galleryFilter === item.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  {/* Option to sync recommended lighting mode */}
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={applyRecommendedLighting}
                      onChange={(e) => setApplyRecommendedLighting(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-600 accent-emerald-600 w-3.5 h-3.5 cursor-pointer"
                    />
                    <span>{t('تطبيق إضاءة التصميم المقترحة', 'Sync design lighting mode')}</span>
                  </label>

                  {/* Preview Mockups in Light or Dark */}
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setPreviewDarkMode(false)}
                      className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                        !previewDarkMode
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Sun className="w-3 h-3 text-amber-500" />
                      <span>{t('معاينة نهاري', 'Light')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDarkMode(true)}
                      className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                        previewDarkMode
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Moon className="w-3 h-3 text-indigo-400" />
                      <span>{t('معاينة داكن', 'Dark')}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 6-Card Architectural Design Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleDesigns.map((conf) => {
                  const isSelected = activeThemeId === conf.id;
                  const mockupIsDark =
                    conf.id === 'midnight-gold' && applyRecommendedLighting
                      ? true
                      : previewDarkMode;

                  return (
                    <article
                      key={conf.id}
                      onClick={() => handleApplyDesignPreset(conf.id)}
                      className={`group rounded-2xl border p-3.5 text-start transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                        isSelected
                          ? 'border-slate-900 dark:border-white bg-slate-50/90 dark:bg-slate-800/70 ring-2 ring-slate-900/10 dark:ring-white/15'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Miniature Live UI Preview */}
                        <div className="relative">
                          <DesignPreviewMockup
                            config={conf}
                            previewDark={mockupIsDark}
                            isRtl={!isEn}
                          />
                          {isSelected && (
                            <span
                              className="absolute top-2 end-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold text-white shadow-sm"
                              style={{ backgroundColor: conf.previewColors.primary }}
                            >
                              <Check className="w-3 h-3 stroke-[3]" />
                              <span>{t('مُطبّق الآن', 'Active')}</span>
                            </span>
                          )}
                        </div>

                        {/* Clean Unboxed Typographic Metadata */}
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {isEn ? conf.badgeEn : conf.badgeAr}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">
                              {isEn ? conf.styleNoteEn : conf.styleNoteAr}
                            </span>
                          </div>

                          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">
                            {isEn ? conf.nameEn : conf.nameAr}
                          </h3>

                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                            {isEn ? conf.taglineEn : conf.taglineAr}
                          </p>
                        </div>
                      </div>

                      {/* Palette Swatches + Action Row */}
                      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5" aria-label={t('ألوان التصميم', 'Color swatches')}>
                          {[
                            conf.previewColors.primary,
                            conf.previewColors.secondary,
                            conf.previewColors.accent,
                            conf.previewColors.sidebarLight,
                          ].map((hex, i) => (
                            <span
                              key={i}
                              className="w-4 h-4 rounded-md border border-black/15 dark:border-white/15 shrink-0"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleApplyDesignPreset(conf.id);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {isSelected
                            ? t('مفعّل حالياً', 'Applied')
                            : t('تطبيق التصميم', 'Apply Design')}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          ) : (
            /* Fine-Tune Tab: Lighting, Card Surface, Layout Width & Extra Accent */
            <div className="space-y-6">
              {/* Section 1: Color Scheme Mode */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <SunMoon className="w-4 h-4 theme-brand-text" />
                    <span>{t('وضع الإضاءة (نهاري / داكن / تلقائي)', 'Lighting Mode (Light / Dark / System)')}</span>
                  </h3>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {t('نظام الجهاز:', 'Device OS:')}{' '}
                    {systemPrefersDark ? t('داكن', 'Dark') : t('نهاري', 'Light')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        mode: 'system' as ColorSchemeMode,
                        icon: SunMoon,
                        title: t('تلقائي حسب النظام', 'Match System'),
                        desc: t(
                          'يتحول تلقائياً بين النهاري والداكن تبعاً لإعدادات جهازك.',
                          'Automatically follows your operating system appearance.'
                        ),
                      },
                      {
                        mode: 'light' as ColorSchemeMode,
                        icon: Sun,
                        title: t('الوضع النهاري', 'Light Mode'),
                        desc: t(
                          'خلفيات ناصعة وتباين قراءة عالٍ للعمل النهاري المكتبي.',
                          'Bright crisp surfaces with high daytime readability.'
                        ),
                      },
                      {
                        mode: 'dark' as ColorSchemeMode,
                        icon: Moon,
                        title: t('الوضع الداكن', 'Dark Mode'),
                        desc: t(
                          'ألوان داكنة مريحة للعين مع تباين معتمد لجميع العناصر.',
                          'Low-glare dark workspace with verified AA contrast.'
                        ),
                      },
                    ]
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = colorScheme === item.mode;
                    return (
                      <button
                        key={item.mode}
                        type="button"
                        onClick={() =>
                          onSelectColorScheme ? onSelectColorScheme(item.mode) : onToggleTheme()
                        }
                        className={`p-3.5 rounded-xl border text-start transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                          active
                            ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800/80'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <Icon className="w-4 h-4 theme-brand-text" />
                          {active && <CheckCircle2 className="w-4 h-4 theme-brand-text" />}
                        </div>
                        <div>
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                            {item.title}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Card Surface Architecture */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 theme-brand-text" />
                    <span>{t('هندسة البطاقات والأسطح', 'Card Surface Architecture')}</span>
                  </h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('ينعكس فوراً على جميع الأقسام', 'Applies instantly workspace-wide')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {(
                    [
                      {
                        id: 'modern-clean' as CardStyle,
                        title: t('كلاسيكي مصقول', 'Modern Hairline'),
                        desc: t(
                          'حدود دقيقة وظلال هادئة تعزز التركيز والقراءة.',
                          'Crisp 1px borders and balanced 16px corners.'
                        ),
                      },
                      {
                        id: 'glass-frost' as CardStyle,
                        title: t('زجاجي بلوري', 'Frosted Glass'),
                        desc: t(
                          'سطوح شفافة بتأثير ضبابي ناعم يمنح عمقاً حديثاً.',
                          'Translucent surfaces with smooth backdrop blur.'
                        ),
                      },
                      {
                        id: 'executive-sharp' as CardStyle,
                        title: t('تنفيذي هندسي', 'Executive Sharp'),
                        desc: t(
                          'زوايا هندسية مدمجة (10px) لإظهار البيانات بدقة.',
                          'Tighter 10px corners for high-density data.'
                        ),
                      },
                      {
                        id: 'soft-organic' as CardStyle,
                        title: t('ناعم عضوي', 'Soft Organic'),
                        desc: t(
                          'حواف مستديرة مريحة (24px) لإحساس هادئ وسلس.',
                          'Generous 24px corners for a relaxed visual flow.'
                        ),
                      },
                    ]
                  ).map((styleItem) => {
                    const active = cardStyle === styleItem.id;
                    return (
                      <button
                        key={styleItem.id}
                        type="button"
                        onClick={() => onSelectCardStyle(styleItem.id)}
                        className={`p-3.5 rounded-xl border text-start transition-all cursor-pointer ${
                          active
                            ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800/80'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 bg-white dark:bg-slate-900/40'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {styleItem.title}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 theme-brand-text stroke-[3]" />}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {styleItem.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Viewport Display Mode */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Layout className="w-4 h-4 theme-brand-text" />
                    <span>{t('مقاس عرض الشاشة', 'Viewport Display Mode')}</span>
                  </h3>
                  {layoutMode !== 'desktop-pro' && (
                    <button
                      type="button"
                      onClick={() => onSelectLayoutMode('desktop-pro')}
                      className="text-xs font-bold theme-brand-text hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {t('إرجاع للوضع الطبيعي', 'Reset to Desktop')}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        id: 'desktop-pro' as LayoutMode,
                        icon: Monitor,
                        title: t('الوضع الطبيعي الكامل', 'Full Responsive'),
                        desc: t(
                          'عرض كامل متكيّف تلقائياً مع الكمبيوتر والآيباد والهاتف.',
                          'Full-width fluid layout adapting naturally to any screen.'
                        ),
                      },
                      {
                        id: 'tablet-compact' as LayoutMode,
                        icon: Tablet,
                        title: t('وضعية الآيباد', 'Tablet Frame'),
                        desc: t(
                          'عرض وسطي مريح بقياس التابلت على الشاشات العريضة.',
                          'Centered tablet-proportioned canvas on large displays.'
                        ),
                      },
                      {
                        id: 'mobile-frame' as LayoutMode,
                        icon: Smartphone,
                        title: t('معاينة الهاتف', 'Mobile Preview'),
                        desc: t(
                          'معاينة بقياس الهاتف على الكمبيوتر مع زر للعودة السريعة.',
                          'Compact phone frame preview on desktop monitors.'
                        ),
                      },
                    ]
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = layoutMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectLayoutMode(item.id)}
                        className={`p-3.5 rounded-xl border text-start transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                          active
                            ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800/80'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 bg-white dark:bg-slate-900/40'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <Icon className="w-4 h-4 theme-brand-text" />
                          {active && <CheckCircle2 className="w-4 h-4 theme-brand-text" />}
                        </div>
                        <div>
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                            {item.title}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Studio Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: currentTheme.previewColors.primary }}
            />
            <span className="truncate">
              {t('التصميم المفعّل:', 'Active design:')}{' '}
              <strong className="text-slate-900 dark:text-white">
                {isEn ? currentTheme.nameEn : currentTheme.nameAr}
              </strong>
            </span>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="px-5 py-2 rounded-xl text-white font-bold text-xs transition-opacity hover:opacity-95 cursor-pointer whitespace-nowrap shrink-0"
            style={{ backgroundColor: currentTheme.cssVars['--theme-primary'] }}
          >
            {t('اعتماد وإغلاق', 'Done')}
          </button>
        </div>
      </div>
    </div>
  );
};
