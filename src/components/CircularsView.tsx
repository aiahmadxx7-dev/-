/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Circular, CircularCategory, Task, UserProfile } from '../types.ts';
import {
  FileText,
  Plus,
  Search,
  Calendar,
  Building2,
  Star,
  Trash2,
  Eye,
  RotateCcw,
  AlertTriangle,
  X,
  Sparkles,
} from 'lucide-react';
import { matchesArabicQuery } from '../utils/storage.ts';
import { ProfessionalImageViewer } from './ProfessionalImageViewer.tsx';
import { CircularAnalyzerPanel } from './CircularAnalyzerPanel.tsx';
import { useLanguage, translateDomainTerm } from '../i18n/LanguageContext.tsx';

interface CircularsViewProps {
  circulars: Circular[];
  activeUser?: UserProfile;
  isAdmin?: boolean;
  onOpenCircularModal: () => void;
  onSelectCircular: (circular: Circular) => void;
  onDeleteCircular: (id: string) => void;
  onClearAllCirculars?: () => void;
  onRestoreDefaultCirculars?: () => void;
  onSaveTask?: (taskData: Omit<Task, 'id' | 'createdAt'> | Task) => void;
}

export const CircularsView: React.FC<CircularsViewProps> = ({
  circulars,
  activeUser,
  isAdmin = false,
  onOpenCircularModal,
  onSelectCircular,
  onDeleteCircular,
  onClearAllCirculars,
  onRestoreDefaultCirculars,
  onSaveTask,
}) => {
  const { isEn, t } = useLanguage();
  const [viewMode, setViewMode] = useState<'archive' | 'analyzer'>('archive');
  const [circularToAnalyze, setCircularToAnalyze] = useState<Circular | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [importantOnly, setImportantOnly] = useState(false);
  const [isConfirmClearOpen, setIsConfirmClearOpen] = useState(false);
  const [viewingImageCircular, setViewingImageCircular] = useState<Circular | null>(null);

  const categories: CircularCategory[] = [
    'قرارات وزارية',
    'لوائح وإجازات',
    'شؤون إدارية',
    'نشرات دورية',
    'تعاميم مالية',
  ];

  const importantCount = useMemo(
    () => circulars.filter((c) => c.isImportant).length,
    [circulars]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of circulars) {
      counts[c.category] = (counts[c.category] || 0) + 1;
    }
    return counts;
  }, [circulars]);

  const filteredCirculars = useMemo(() => {
    const q = searchQuery.trim();
    return circulars.filter((c) => {
      const matchesSearch =
        !q ||
        matchesArabicQuery(c.title, q) ||
        matchesArabicQuery(c.decreeNumber, q) ||
        matchesArabicQuery(c.issuer, q) ||
        matchesArabicQuery(c.summary, q) ||
        c.tags.some((tag) => matchesArabicQuery(tag, q));

      const matchesCategory = selectedCategory === 'all' || c.category === selectedCategory;
      const matchesImportant = !importantOnly || c.isImportant;

      return matchesSearch && matchesCategory && matchesImportant;
    });
  }, [circulars, searchQuery, selectedCategory, importantOnly]);

  return (
    <div className="space-y-4 pb-20">
      {/* Unified Executive Header + Mode Switcher + Search & Category Filter */}
      <section className="rounded-2xl bg-slate-900 text-white border border-slate-800 p-4 sm:p-5 space-y-4">
        {/* Row 1: Full-Width Title & Compact Admin Utilities */}
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3.5">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-emerald-400">
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>{t('أرشيف الوثائق الرسمية', 'Official Documents Archive')}</span>
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-slate-300 tabular-nums">
                {t(`متاح لجميع المستخدمين (${circulars.length})`, `Available to all users (${circulars.length})`)}
              </span>
              {isAdmin && (
                <>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="text-amber-300">
                    {t('صلاحية النشر والإدارة', 'Publishing & Admin Access')}
                  </span>
                </>
              )}
            </div>

            <h2 className="text-lg sm:text-xl font-black tracking-tight text-white leading-snug">
              {t('النشرات والقرارات والتعاميم الرسمية', 'Official Circulars, Bulletins & Decrees')}
            </h2>

            <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed max-w-3xl">
              {viewMode === 'analyzer'
                ? t(
                    'ارفع صورة أو ملف PDF أو الصق نص أي تعميم رسمي لتلخيصه واستخراج المواعيد النهائية والإجراءات المطلوبة فوراً.',
                    'Upload an image or PDF or paste any circular text to instantly summarize key obligations, deadlines, and required actions.'
                  )
                : t(
                    'تصفح وابحث في النشرات الدورية والقرارات واللوائح الإدارية مع معاينة الوثائق الأصلية وقراءة ملفات PDF وتحليلها ذكياً.',
                    'Browse and search periodic bulletins, official decrees, and regulations with original document previews, PDF viewing, and smart AI analysis.'
                  )}
            </p>
          </div>

          {viewMode === 'archive' && (
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {isAdmin && (
                <button
                  onClick={onOpenCircularModal}
                  type="button"
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t('إضافة نشرة / قرار', 'Add Circular')}</span>
                </button>
              )}

              {circulars.length === 0 && onRestoreDefaultCirculars && (
                <button
                  onClick={onRestoreDefaultCirculars}
                  type="button"
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  title={t('استعادة النشرات والقرارات المعتمدة', 'Restore official circulars')}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('استعادة المعتمدة', 'Restore Official')}</span>
                </button>
              )}

              {circulars.length > 0 && onClearAllCirculars && (
                <button
                  onClick={() => setIsConfirmClearOpen(true)}
                  type="button"
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/60 text-slate-300 hover:text-rose-200 border border-slate-700 hover:border-rose-700/60 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  title={t('إلغاء وتفريغ كافة النشرات والتعاميم من المنظومة', 'Clear all circulars from archive')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('تفريغ الأرشيف', 'Clear Archive')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Row 2: Dedicated Mode Switcher + Search Bar */}
        <div className="pt-3.5 border-t border-slate-800/90 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-950/80 border border-slate-800 self-start shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('archive')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                viewMode === 'archive'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>{t('أرشيف النشرات', 'Circulars Archive')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('analyzer')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                viewMode === 'analyzer'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-emerald-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{t('محلّل التعميمات الذكي', 'AI Circular Analyzer')}</span>
            </button>
          </div>

          {viewMode === 'archive' && (
            <div className="relative flex-1 min-w-0">
              <Search
                className={`w-4 h-4 absolute top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none ${
                  isEn ? 'left-3.5' : 'right-3.5'
                }`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(
                  'البحث برقم النشرة، القرار، العنوان، أو الجهة المصدرة...',
                  'Search by circular number, decree, title, or issuer...'
                )}
                className={`w-full py-2.5 rounded-xl border border-slate-700/90 bg-slate-950/60 text-white placeholder:text-slate-400 text-xs focus:outline-none focus:border-emerald-500 transition-colors ${
                  isEn ? 'pl-10 pr-14' : 'pr-10 pl-14'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className={`absolute top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer ${
                    isEn ? 'right-3' : 'left-3'
                  }`}
                >
                  {t('مسح', 'Clear')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Row 3: Clean Wrapping Category Filter Bar (Archive Mode Only) */}
        {viewMode === 'archive' && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setImportantOnly(false);
              }}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer font-semibold border ${
                selectedCategory === 'all' && !importantOnly
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {t('الكل', 'All')}{' '}
              <span className="font-mono tabular-nums text-[10px] opacity-80">
                ({circulars.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setImportantOnly(!importantOnly)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer font-semibold flex items-center gap-1 border ${
                importantOnly
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${importantOnly ? 'fill-current' : 'text-amber-400'}`} />
              <span>{t('الهامة', 'Important')}</span>
              <span className="font-mono tabular-nums text-[10px] opacity-80">
                ({importantCount})
              </span>
            </button>

            {categories.map((cat) => {
              const count = categoryCounts[cat] || 0;
              const isCatActive = selectedCategory === cat && !importantOnly;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setImportantOnly(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer font-semibold border ${
                    isCatActive
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {translateDomainTerm(cat, isEn)}{' '}
                  <span className="font-mono tabular-nums text-[10px] opacity-80">({count})</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {viewMode === 'analyzer' ? (
        <CircularAnalyzerPanel
          activeUser={activeUser}
          initialCircular={circularToAnalyze}
          onClearInitialCircular={() => setCircularToAnalyze(null)}
          onSaveTask={onSaveTask}
        />
      ) : (
        <>
          {/* Results Count Strip */}
          {circulars.length > 0 && (
            <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="tabular-nums">
                {t('عرض', 'Showing')}{' '}
                <strong className="text-slate-900 dark:text-white">{filteredCirculars.length}</strong>{' '}
                {t('من أصل', 'of')}{' '}
                <strong className="text-slate-900 dark:text-white">{circulars.length}</strong>{' '}
                {t('وثيقة', 'documents')}
              </span>
              {(searchQuery || selectedCategory !== 'all' || importantOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                    setImportantOnly(false);
                  }}
                  className="text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                >
                  {t('إعادة ضبط الفلتر', 'Reset Filter')}
                </button>
              )}
            </div>
          )}

          {/* Grid of Circulars */}
          {filteredCirculars.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <FileText className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {circulars.length === 0
                    ? t('أرشيف النشرات والتعاميم فارغ حالياً', 'The circulars archive is currently empty')
                    : t('لا توجد نشرات مطابقة لبحثك الحالي', 'No circulars match your current search')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  {circulars.length === 0
                    ? t(
                        'يمكنك إضافة نشرة أو قرار جديد، أو استعادة النشرات المعتمدة بنقرة واحدة.',
                        'Add a new circular or restore the official circulars archive with one click.'
                      )
                    : t(
                        'جرّب تعديل كلمات البحث أو إعادة ضبط التصنيف لعرض جميع الوثائق المتاحة.',
                        'Try adjusting your search keywords or resetting the category filter.'
                      )}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
                {circulars.length === 0 ? (
                  <>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={onOpenCircularModal}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{t('إضافة نشرة / قرار جديد', 'Add New Circular')}</span>
                      </button>
                    )}
                    {onRestoreDefaultCirculars && (
                      <button
                        type="button"
                        onClick={onRestoreDefaultCirculars}
                        className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{t('استعادة النشرات المعتمدة', 'Restore Official Circulars')}</span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('all');
                      setImportantOnly(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {t('عرض جميع النشرات', 'Show All Circulars')} ({circulars.length})
                    </span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCirculars.map((circ) => {
                const isStagesFlexible = circ.id === 'circ_stages_flexible_work';
                const isAdminFlexible =
                  !isStagesFlexible &&
                  (circ.id === 'circ_flexible_hours_55' ||
                    circ.decreeNumber.includes('55') ||
                    circ.title.includes('الدوام المرن'));
                const isAnyFlexible = isStagesFlexible || isAdminFlexible;
                const fallbackImage = isStagesFlexible
                  ? '/assets/aistudio/WhatsApp_Image_2026-11-13_at_9.06.18_PM_93b79ad9.jpeg'
                  : isAdminFlexible
                  ? '/assets/aistudio/images_17960ecd.jpeg'
                  : '/moe-injaz-official-logo.jpeg';

                return (
                  <article
                    key={circ.id}
                    className="rounded-2xl bg-white dark:bg-slate-900 overflow-hidden transition-colors flex flex-col group border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50"
                  >
                    <div
                      onClick={() => setViewingImageCircular(circ)}
                      className="relative h-40 bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer"
                      title={t('انقر لتكبير الصورة الأصلية المعتمدة', 'Click to inspect original document image')}
                    >
                      <img
                        src={
                          circ.imageUrl ||
                          (isStagesFlexible
                            ? '/assets/aistudio/WhatsApp_Image_2026-11-13_at_9.06.18_PM_93b79ad9.jpeg'
                            : isAdminFlexible
                            ? '/assets/aistudio/images_17960ecd.jpeg'
                            : '/kuwait_official_circular_1793636433802.jpg')
                        }
                        alt={circ.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = fallbackImage;
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                      <span className="absolute bottom-2.5 start-2.5 px-2.5 py-1 rounded-lg bg-slate-950/75 text-white text-[11px] font-semibold backdrop-blur-xs flex items-center gap-1 border border-white/15">
                        <Eye className="w-3 h-3 text-emerald-300" />
                        <span>{t('معاينة الصورة', 'Preview Image')}</span>
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 flex-wrap text-slate-500 dark:text-slate-400 min-w-0">
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                              {circ.decreeNumber}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">
                              {isStagesFlexible
                                ? t('الدوام المرن للمراحل', 'School Flexible Hours')
                                : isAdminFlexible
                                ? t('تعميم الدوام المرن', 'Flexible Hours Circular')
                                : translateDomainTerm(circ.category, isEn)}
                            </span>
                            {circ.isImportant && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-bold text-amber-600 dark:text-amber-400">
                                  {t('هام', 'Important')}
                                </span>
                              </>
                            )}
                          </div>

                          {isAdmin && (
                            <button
                              onClick={() => onDeleteCircular(circ.id)}
                              type="button"
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                              title={t('حذف هذا القرار', 'Delete circular')}
                              aria-label={t('حذف القرار', 'Delete circular')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <h3
                          onClick={() => onSelectCircular(circ)}
                          className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug cursor-pointer hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
                        >
                          {circ.title}
                        </h3>

                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          {circ.summary}
                        </p>
                      </div>

                      <div className="space-y-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1 truncate">
                            <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">{circ.issuer}</span>
                          </span>
                          <span className="flex items-center gap-1 font-mono tabular-nums shrink-0">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            <span>{circ.issueDate}</span>
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingImageCircular(circ)}
                            className="py-2 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            title={t('تكبير وتدقيق الصورة الأصلية المعتمدة', 'Inspect original image')}
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                            <span className="truncate">{t('الأصل', 'Original')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setCircularToAnalyze(circ);
                              setViewMode('analyzer');
                            }}
                            className="py-2 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            title={t(
                              'تلخيص التعميم واستخراج المهام والمواعيد بالذكاء الاصطناعي',
                              'Summarize circular & extract deadlines with AI'
                            )}
                          >
                            <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="truncate">{t('تحليل ذكي', 'AI Analyze')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectCircular(circ)}
                            className="py-2 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {isAnyFlexible ? t('الحاسبة', 'Calculator') : 'PDF'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Confirmation Modal for Clearing All Circulars */}
      {isConfirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-xl border border-slate-200 dark:border-slate-800 space-y-4 text-start">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    {t('تأكيد تفريغ أرشيف النشرات', 'Confirm Clearing Archive')}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {t('إزالة الوثائق والقرارات الحالية', 'Remove current circulars and decrees')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsConfirmClearOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
                aria-label={t('إغلاق', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t(
                `هل أنت متأكد من تفريغ أرشيف النشرات بالكامل (${circulars.length} وثيقة)؟ يمكنك استعادة النشرات المعتمدة أو إضافة نشرات جديدة لاحقاً في أي وقت.`,
                `Are you sure you want to clear all ${circulars.length} archived circulars? You can restore official circulars or add new ones anytime.`
              )}
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsConfirmClearOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer transition-colors"
              >
                {t('تراجع', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onClearAllCirculars) {
                    onClearAllCirculars();
                  }
                  setIsConfirmClearOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('تأكيد التفريغ', 'Confirm Clear')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Professional Certified Document Image Viewer Lightbox Modal */}
      {viewingImageCircular && (
        <ProfessionalImageViewer
          imageUrl={
            viewingImageCircular.imageUrl ||
            (viewingImageCircular.title.includes('الدوام المرن')
              ? '/assets/aistudio/images_17960ecd.jpeg'
              : '/kuwait_official_circular_1793636433802.jpg')
          }
          title={viewingImageCircular.title}
          decreeNumber={viewingImageCircular.decreeNumber}
          issuer={viewingImageCircular.issuer}
          issueDate={viewingImageCircular.issueDate}
          onClose={() => setViewingImageCircular(null)}
          isStandaloneModal={true}
        />
      )}
    </div>
  );
};
