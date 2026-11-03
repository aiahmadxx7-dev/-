/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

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
  Lock,
  Crown,
} from 'lucide-react';

interface CircularsViewProps {
  circulars: Circular[];
  isAdmin?: boolean;
  onOpenCircularModal: () => void;
  onSelectCircular: (circular: Circular) => void;
  onDeleteCircular: (id: string) => void;
}

export const CircularsView: React.FC<CircularsViewProps> = ({
  circulars,
  isAdmin = false,
  onOpenCircularModal,
  onSelectCircular,
  onDeleteCircular,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [importantOnly, setImportantOnly] = useState(false);

  const categories: CircularCategory[] = [
    'قرارات وزارية',
    'لوائح وإجازات',
    'شؤون إدارية',
    'نشرات دورية',
    'تعاميم مالية',
  ];

  const filteredCirculars = useMemo(() => {
    return circulars.filter((c) => {
      const matchesSearch =
        c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.decreeNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.issuer.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesCategory = selectedCategory === 'all' || c.category === selectedCategory;
      const matchesImportant = !importantOnly || c.isImportant;

      return matchesSearch && matchesCategory && matchesImportant;
    });
  }, [circulars, searchQuery, selectedCategory, importantOnly]);

  return (
    <div className="space-y-4 pb-24">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              القرارات والنشرات والتعاميم الرسمية
            </h2>
            {isAdmin && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 flex items-center gap-1 shadow-xs">
                <Crown className="w-3 h-3" />
                تحرير المدير
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            أرشيف القرارات الوزارية والإدارية مع صور الوثائق الأصلية
          </p>
        </div>
        {isAdmin ? (
          <button
            onClick={onOpenCircularModal}
            type="button"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            إضافة قرار / نشرة
          </button>
        ) : (
          <span
            className="text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-1.5"
            title="إضافة وتعديل القرارات الوزارية محصورة بمدير النظام (أحمد ناجي الحبيشي)"
          >
            <Lock className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">إدارة النشرات لمدير النظام</span>
            <span className="sm:hidden">استعراض فقط</span>
          </span>
        )}
      </div>

      {/* Search and Filters */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="البحث برقم القرار، العنوان، أو الجهة المصدرة..."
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

        {/* Categories & Starred filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer font-medium ${
              selectedCategory === 'all' && !importantOnly
                ? 'bg-slate-900 text-white dark:bg-slate-700 shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
            }`}
          >
            كل القرارات ({circulars.length})
          </button>

          <button
            onClick={() => setImportantOnly(!importantOnly)}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer font-medium flex items-center gap-1 ${
              importantOnly
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${importantOnly ? 'fill-current' : 'text-amber-500'}`} />
            القرارات الهامة
          </button>

          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setSelectedCategory(cat);
                setImportantOnly(false);
              }}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer font-medium ${
                selectedCategory === cat && !importantOnly
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Circulars with Photos */}
      {filteredCirculars.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <FileText className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            لا توجد نشرات أو قرارات مطابقة
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            يمكنك إضافة صورة أي قرار أو تعميم ورقي بالتقاط صورة بكاميرا الهاتف أو رفعه من جهازك.
          </p>
          <button
            onClick={onOpenCircularModal}
            className="text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
          >
            + إضافة وثيقة أو قرار جديد
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCirculars.map((circ) => (
            <div
              key={circ.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm hover:shadow-md hover:border-emerald-500/40 transition-all flex flex-col group"
            >
              {/* Image Preview Container */}
              <div
                onClick={() => onSelectCircular(circ)}
                className="relative h-48 bg-slate-100 dark:bg-slate-800 overflow-hidden cursor-pointer"
              >
                <img
                  src={circ.imageUrl}
                  alt={circ.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 opacity-90" />

                {/* Top Badges */}
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/60 text-white backdrop-blur-md border border-white/10">
                    {circ.category}
                  </span>
                  {circ.isImportant && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500 text-white flex items-center gap-1 shadow-sm">
                      <Star className="w-3 h-3 fill-current" />
                      هام
                    </span>
                  )}
                </div>

                {/* Zoom overlay trigger */}
                <button
                  type="button"
                  className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/60 hover:bg-black/80 text-white text-[11px] font-medium backdrop-blur-md flex items-center gap-1 transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  تكبير الصورة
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

                {/* Tags and Meta */}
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

                  {circ.tags.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap text-[10px] text-slate-500">
                      <Tag className="w-3 h-3 text-slate-400 shrink-0" />
                      {circ.tags.map((tag) => (
                        <span
                          key={tag}
                          className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-600 dark:text-slate-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
