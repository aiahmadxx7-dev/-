/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Achievement, AchievementCategory } from '../types.ts';
import { X, Award, Sparkles, TrendingUp } from 'lucide-react';

interface AchievementModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUserId: string;
  onSave: (achievement: Omit<Achievement, 'id' | 'createdAt'>) => void;
}

export const AchievementModal: React.FC<AchievementModalProps> = ({
  isOpen,
  onClose,
  activeUserId,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AchievementCategory>('إنجاز وظيفي');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [impact, setImpact] = useState('');
  const [description, setDescription] = useState('');
  const [metrics, setMetrics] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !impact.trim()) return;

    onSave({
      userId: activeUserId,
      title: title.trim(),
      category,
      date,
      impact: impact.trim(),
      description: description.trim() || title.trim(),
      metrics: metrics.trim() || undefined,
    });

    onClose();
    setTitle('');
    setImpact('');
    setDescription('');
    setMetrics('');
  };

  const categories: AchievementCategory[] = [
    'إنجاز وظيفي',
    'مشروع نوعي',
    'تكريم وشكر',
    'تطوير وتسريع',
    'شهادة مهنية',
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                توثيق إنجاز مهني جديد
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                سجل بصماتك ومبادراتك لحفظها في سجلك الوظيفي
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 max-h-[75vh] overflow-y-auto space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              عنوان الإنجاز أو المبادرة *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: اختصار زمن معالجة طلبات بدل التفرغ بنسبة 50%"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                تصنيف الإنجاز
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AchievementCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                تاريخ التحقيق
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono"
              />
            </div>
          </div>

          {category === 'إنجاز وظيفي' && (
            <div className="p-2.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 space-y-1.5">
              <span className="block text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                بند الإنجاز الوظيفي المعتمد:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'بصمة الحضور والانصراف',
                  'اعتماد التأخيرات والاستقطاعات',
                  'تغيب جزئي',
                  'التكاليف',
                  'تخفيف ساعات العمل',
                  'الاستئذانات',
                  'ربط المعلمين',
                  'نقل المعلمين',
                ].map((pillar) => (
                  <button
                    key={pillar}
                    type="button"
                    onClick={() => {
                      if (!title) {
                        setTitle(`إنجاز بند ${pillar}: `);
                      } else if (!title.includes(pillar)) {
                        setTitle(`[${pillar}] ${title}`);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                  >
                    + {pillar}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              الأثر والنتيجة المتحققة (Impact) *
            </label>
            <input
              type="text"
              required
              value={impact}
              onChange={(e) => setImpact(e.target.value)}
              placeholder="مثال: تسريع خدمة 450 مراجعاً أسبوعياً وتصفير الشكاوى"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              المؤشر أو الرقم المحقق (اختياري)
            </label>
            <input
              type="text"
              value={metrics}
              onChange={(e) => setMetrics(e.target.value)}
              placeholder="مثال: +40% كفاءة أو 1,200 ملف مؤرشف"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              تفاصيل إضافية عن آلية العمل والجهد المبذول
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="صف باختصار الخطوات التي قمت بها لتحقيق هذا التميز..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-950/20"
            >
              توثيق وحفظ الإنجاز
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
