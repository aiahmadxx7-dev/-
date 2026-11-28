import React, { useState, useMemo } from 'react';
import { Circular, CircularCategory } from '../types.ts';
import {
  FileText,
  Plus,
  Search,
  Maximize2,
  Calendar,
  Building2,
  Tag,
  Star,
  Trash2,
  Image as ImageIcon,
  CheckCircle2,
  Crown,
  Eye,
  RotateCcw,
  Clock,
  Briefcase,
  Fingerprint,
  AlertTriangle,
  X,
} from 'lucide-react';
import { matchesArabicQuery } from '../utils/storage.ts';
import { ProfessionalImageViewer } from './ProfessionalImageViewer.tsx';

interface CircularsViewProps {
  circulars: Circular[];
  isAdmin?: boolean;
  onOpenCircularModal: () => void;
  onSelectCircular: (circular: Circular) => void;
  onDeleteCircular: (id: string) => void;
  onClearAllCirculars?: () => void;
  onRestoreDefaultCirculars?: () => void;
}

export const CircularsView: React.FC<CircularsViewProps> = ({
  circulars,
  isAdmin = false,
  onOpenCircularModal,
  onSelectCircular,
  onDeleteCircular,
  onClearAllCirculars,
  onRestoreDefaultCirculars,
}) => {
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

  const filteredCirculars = useMemo(() => {
    return circulars.filter((c) => {
      const q = searchQuery.trim();
      const matchesSearch = !q || (
        matchesArabicQuery(c.title, q) ||
        matchesArabicQuery(c.decreeNumber, q) ||
        matchesArabicQuery(c.issuer, q) ||
        matchesArabicQuery(c.summary, q) ||
        c.tags.some((tag) => matchesArabicQuery(tag, q))
      );

      const matchesCategory = selectedCategory === 'all' || c.category === selectedCategory;
      const matchesImportant = !importantOnly || c.isImportant;

      return matchesSearch && matchesCategory && matchesImportant;
    });
  }, [circulars, searchQuery, selectedCategory, importantOnly]);

  return (
    <div className="space-y-4 pb-24">
      {/* Official Access Policy Banner: Unconditional visibility for ALL users */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-slate-50 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-slate-900 border border-emerald-300 dark:border-emerald-700/80 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                أرشيف النشرات والقرارات والتعاميم الوزارية
              </span>
              <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/80 text-emerald-800 dark:text-emerald-200 px-2.5 py-0.5 rounded-full font-black border border-emerald-300 dark:border-emerald-700 flex items-center gap-1 shadow-2xs">
                <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>متاح لجميع المستخدمين والكوادر بلا استثناء ({circulars.length} نشرة وقرار)</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
              يحق لكافة الموظفين والمعلمين والإداريين البحث في الأرشيف وقراءة وتكبير وتحميل صور الوثائق الرسمية معتمدة من العاصمة.
            </p>
          </div>
        </div>

        {isAdmin ? (
          <span className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-1.5 shrink-0 shadow-xs">
            <Crown className="w-3.5 h-3.5 fill-current" />
            <span>صلاحية النشر والإشراف مفعلة (مدير النظام)</span>
          </span>
        ) : (
          <span className="px-3 py-1.5 rounded-xl bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-900 dark:text-emerald-200 text-xs font-bold flex items-center gap-1.5 shrink-0 border border-emerald-200 dark:border-emerald-800">
            <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>الاطلاع وتصفح النشرات متاح لحسابك ✓</span>
          </span>
        )}
      </div>

      {/* Top Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              النشرات والقرارات والتعاميم الرسمية
            </h2>
            {isAdmin && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 flex items-center gap-1 shadow-xs">
                <Crown className="w-3 h-3" />
                تحرير المدير
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            نشرات دورية وقرارات وزارية متاحة لاطلاع كافة المستخدمين مع صور الوثائق الأصلية
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {circulars.length > 0 && onClearAllCirculars && (
            <button
              onClick={() => setIsConfirmClearOpen(true)}
              type="button"
              className="px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shadow-2xs"
              title="إلغاء وتفريغ كافة النشرات والتعاميم من المنظومة"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>إلغاء جميع النشرات</span>
            </button>
          )}

          {circulars.length === 0 && onRestoreDefaultCirculars && (
            <button
              onClick={onRestoreDefaultCirculars}
              type="button"
              className="px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shadow-2xs"
              title="استعادة النشرات والقرارات الوزارية المعتمدة"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة النشرات المعتمدة</span>
            </button>
          )}

          {isAdmin ? (
            <button
              onClick={onOpenCircularModal}
              type="button"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إضافة نشرة / قرار
            </button>
          ) : (
            <div
              className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5"
              title="الاطلاع وتصفح النشرات متاح لجميع المستخدمين. إضافة ونشر وثائق جديدة محصورة بمدير النظام."
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>الاطلاع متاح لجميع المستخدمين ✓</span>
            </div>
          )}
        </div>
      </div>

      {/* Search and Filters */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="البحث برقم النشرة، القرار، العنوان، أو الجهة المصدرة..."
            className="w-full pr-9 pl-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute left-3 top-2.5 text-xs text-slate-400 hover:text-slate-600"
            >
              مسح
            </button>
          )}
        </div>

        {/* Categories & Starred filter with real-time counters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setImportantOnly(false);
            }}
            className={`px-3 py-1.5 rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer font-bold ${
              selectedCategory === 'all' && !importantOnly
                ? 'bg-slate-900 text-white dark:bg-slate-700 shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
            }`}
          >
            جميع النشرات والقرارات ({circulars.length})
          </button>

          <button
            type="button"
            onClick={() => setImportantOnly(!importantOnly)}
            className={`px-3 py-1.5 rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer font-bold flex items-center gap-1 ${
              importantOnly
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${importantOnly ? 'fill-current' : 'text-amber-500'}`} />
            <span>القرارات الهامة ({circulars.filter((c) => c.isImportant).length})</span>
          </button>

          {categories.map((cat) => {
            const count = circulars.filter((c) => c.category === cat).length;
            const isCatActive = selectedCategory === cat && !importantOnly;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setImportantOnly(false);
                }}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer font-bold ${
                  isCatActive
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid of Circulars with Photos */}
      {filteredCirculars.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-10 space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-inner border border-emerald-200 dark:border-emerald-800">
            <FileText className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              {circulars.length === 0
                ? 'تم إلغاء وتفريغ كافة النشرات والتعاميم الإدارية'
                : 'لا توجد نشرات مطابقة لبحثك الحالي'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 leading-relaxed">
              {circulars.length === 0
                ? 'أرشيف النشرات والقرارات الوزارية فارغ حالياً. يمكنك إضافة نشرة أو قرار رسمي جديد، أو استعادة النشرات الوزارية المعتمدة بنقرة واحدة في أي وقت.'
                : `جميع النشرات والقرارات الوزارية (${circulars.length} وثيقة معتمدة) متاحة لكافة المستخدمين. انقر أدناه لإلغاء الفلتر وعرض جميع النشرات فوراً.`}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 flex-wrap pt-2">
            {circulars.length === 0 ? (
              <>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onOpenCircularModal}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة نشرة / قرار جديد</span>
                  </button>
                )}
                {onRestoreDefaultCirculars && (
                  <button
                    type="button"
                    onClick={onRestoreDefaultCirculars}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 shadow-xs active:scale-95 transition-all cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 text-emerald-600" />
                    <span>استعادة النشرات الوزارية المعتمدة</span>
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
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/20 transition-all cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>عرض جميع النشرات والقرارات ({circulars.length})</span>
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
              <div
                key={circ.id}
                className="rounded-2xl bg-white dark:bg-slate-900 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col group border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40"
              >
                {/* Image Preview Container */}
                <div
                  onClick={() => setViewingImageCircular(circ)}
                  className="relative h-48 bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer group"
                  title="انقر لتكبير الصورة الأصلية المعتمدة"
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
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = fallbackImage;
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 opacity-90" />

                  {/* Top Badges */}
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 flex-wrap max-w-[85%]">
                    {isStagesFlexible ? (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-400 text-slate-950 flex items-center gap-1 shadow-sm">
                        <span>⏱️</span>
                        <span>المراحل الأربع · الدوام المرن</span>
                      </span>
                    ) : isAdminFlexible ? (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 flex items-center gap-1 shadow-sm">
                        <span>⏱️</span>
                        <span>الدوام المرن وت/و/55</span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/60 text-white backdrop-blur-md border border-white/10">
                        {circ.category}
                      </span>
                    )}
                    {circ.isImportant && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white flex items-center gap-1 shadow-sm">
                        <Star className="w-3 h-3 fill-current" />
                        هام
                      </span>
                    )}
                  </div>

                  <div className="absolute top-2.5 left-2.5">
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-red-600/90 text-white backdrop-blur-md flex items-center gap-1 shadow-sm border border-white/20">
                      <span>PDF رسمي</span>
                    </span>
                  </div>

                  {/* Quick Professional Image Zoom Badge */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setViewingImageCircular(circ);
                    }}
                    className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/80 hover:bg-black text-white text-[11px] font-bold backdrop-blur-md flex items-center gap-1 transition-all border border-white/20 shadow-md hover:scale-105 active:scale-95 z-10"
                    title="تكبير الصورة الأصلية المعتمدة بطريقة احترافية"
                  >
                    <Eye className="w-3.5 h-3.5 text-amber-300" />
                    <span>تكبير الصورة 🔍</span>
                  </button>

                  {/* PDF Reader trigger */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectCircular(circ);
                    }}
                    className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-emerald-700/80 hover:bg-emerald-700 text-white text-[11px] font-bold backdrop-blur-md flex items-center gap-1 transition-colors border border-white/10"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{isAnyFlexible ? 'الجدول ⏱️' : 'PDF'}</span>
                  </button>
                </div>

              {/* Content Body */}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-emerald-700 dark:text-emerald-400 font-bold text-[11px]">
                      {circ.decreeNumber}
                    </span>
                    {isAdmin && (
                      <button
                        onClick={() => onDeleteCircular(circ.id)}
                        type="button"
                        className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                        title="حذف هذا القرار (صلاحية مدير النظام)"
                        aria-label="حذف القرار"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <h3
                    onClick={() => onSelectCircular(circ)}
                    className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug cursor-pointer hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                  >
                    {circ.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {circ.summary}
                  </p>
                </div>

                {/* Tags, Meta and Action Button */}
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1 truncate max-w-[140px]">
                      <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                      {circ.issuer}
                    </span>
                    <span className="flex items-center gap-1 font-mono tabular-nums shrink-0">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {circ.issueDate}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setViewingImageCircular(circ)}
                      className="py-2 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer shadow-2xs"
                      title="تكبير وتدقيق الصورة الأصلية المعتمدة"
                    >
                      <Eye className="w-3.5 h-3.5 text-amber-300" />
                      <span>تكبير الأصل 🔍</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectCircular(circ)}
                      className="py-2 px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-emerald-200 dark:border-emerald-800 shadow-2xs"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="truncate">
                        {isAnyFlexible
                          ? 'الجدول والحاسبة ⏱️'
                          : 'عرض PDF'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal for Clearing All Circulars */}
      {isConfirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5 text-right">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 dark:text-white">
                    تأكيد إلغاء جميع النشرات
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    إفراغ أرشيف النشرات والقرارات الوزارية
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsConfirmClearOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              هل أنت متأكد من رغبتك في إلغاء وتفريغ أرشيف النشرات بالكامل؟
              سيتم حذف كافة الوثائق والقرارات الحالية فوراً ({circulars.length} نشرة)، مع إمكانية استعادتها أو إضافة نشرات جديدة لاحقاً.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmClearOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer transition-colors"
              >
                تراجع وإلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onClearAllCirculars) {
                    onClearAllCirculars();
                  }
                  setIsConfirmClearOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-rose-900/20 cursor-pointer transition-all active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>نعم، إلغاء جميع النشرات فوراً</span>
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
