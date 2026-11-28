/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Circular, CircularCategory } from '../types.ts';
import { X, Upload, Camera, FileText, Star, Image as ImageIcon, Crown, Lock } from 'lucide-react';

interface CircularModalProps {
  isOpen: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onSave: (circular: Omit<Circular, 'id' | 'createdAt'>) => void;
}

export const CircularModal: React.FC<CircularModalProps> = ({
  isOpen,
  isAdmin = true,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [decreeNumber, setDecreeNumber] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [category, setCategory] = useState<CircularCategory>('قرارات وزارية');
  const [summary, setSummary] = useState('');
  const [tagsStr, setTagsStr] = useState('');
  const [isImportant, setIsImportant] = useState(false);
  const [imageUrl, setImageUrl] = useState<string>('/kuwait_official_circular_1793636433802.jpg');
  const [imagePreview, setImagePreview] = useState<string>('/kuwait_official_circular_1793636433802.jpg');
  const [fileType, setFileType] = useState<'image' | 'pdf'>('image');
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<string>('');
  const [articlesStr, setArticlesStr] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const sizeStr = file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.round(file.size / 1024)} KB`;

      setFileName(file.name);
      setFileSize(sizeStr);

      if (isPdf) {
        setFileType('pdf');
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          setImageUrl(result);
          setImagePreview('/moe-injaz-official-logo.jpeg');
        };
        reader.readAsDataURL(file);
      } else {
        setFileType('image');
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          setImageUrl(result);
          setImagePreview(result);
        };
        reader.readAsDataURL(file);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !decreeNumber.trim() || !issuer.trim()) return;

    const tags = tagsStr
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const decisionArticles = articlesStr
      .split('\n')
      .map((a) => a.trim())
      .filter(Boolean);

    onSave({
      decreeNumber: decreeNumber.trim(),
      title: title.trim(),
      issuer: issuer.trim(),
      issueDate,
      category,
      imageUrl: imageUrl || '/kuwait_official_circular_1793636433802.jpg',
      summary: summary.trim() || title.trim(),
      tags: tags.length > 0 ? tags : ['قرار رسمي', 'الكويت', 'PDF'],
      isImportant,
      fileType,
      fileName: fileName || `${decreeNumber.replace(/[\s/\\:]+/g, '_')}.pdf`,
      fileSize: fileSize || '1.2 MB',
      decisionArticles: decisionArticles.length > 0 ? decisionArticles : undefined,
    });

    onClose();
    setTitle('');
    setDecreeNumber('');
    setIssuer('');
    setSummary('');
    setTagsStr('');
    setArticlesStr('');
    setFileName('');
  };

  const categories: CircularCategory[] = [
    'قرارات وزارية',
    'لوائح وإجازات',
    'شؤون إدارية',
    'نشرات دورية',
    'تعاميم مالية',
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  إضافة قرار أو نشرة إدارية جديدة
                </h3>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 flex items-center gap-1 shadow-xs">
                  <Crown className="w-3 h-3 fill-current" />
                  مدير النظام فقط
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                أرفق صورة الوثيقة وسجل بيانات القرار لحفظها في الأرشيف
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

        {!isAdmin ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 mx-auto flex items-center justify-center">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                صلاحية خاصة بمدير النظام
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
                عذراً، إضافة ونشر القرارات الوزارية محصورة بمدير النظام فقط. يمكنك الاطلاع وتصفح وقراءة كافة القرارات والتعاميم المتاحة لجميع الموظفين.
              </p>
            </div>
            <button
              onClick={onClose}
              type="button"
              className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              العودة لتصفح القرارات
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-4 sm:p-5 max-h-[75vh] overflow-y-auto space-y-3.5">
          {/* Photo / PDF Upload Area */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              ملف النشرة أو صورة الوثيقة (صيغة PDF أو صورة ممسوحة ضوئياً) *
            </label>
            <div className="flex items-center gap-3">
              <div className="w-24 h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden relative shrink-0 flex items-center justify-center p-1">
                {fileType === 'pdf' ? (
                  <div className="text-center p-2">
                    <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center font-bold text-xs mx-auto shadow-xs">
                      PDF
                    </div>
                    <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 block truncate max-w-[80px] mt-1">
                      {fileName || 'ملف PDF'}
                    </span>
                    <span className="text-[9px] font-mono text-emerald-600 block">
                      {fileSize || 'جاهز'}
                    </span>
                  </div>
                ) : (
                  <img
                    src={imagePreview}
                    alt="معاينة القرار"
                    className="w-full h-full object-cover rounded-xl"
                  />
                )}
              </div>

              <div className="flex-1 space-y-2">
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>اختيار ملف PDF أو التقاط صورة بالهاتف</span>
                </button>
                <p className="text-[10px] text-slate-400 leading-tight">
                  يدعم ملفات PDF وصور المستندات. يتم حفظ النشرة بصيغة متوافقة للقراءة على الآيفون والأندرويد.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                رقم القرار أو التعميم *
              </label>
              <input
                type="text"
                required
                value={decreeNumber}
                onChange={(e) => setDecreeNumber(e.target.value)}
                placeholder="مثال: قرار وزاري رقم 41 / 2026"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                الجهة المصدرة *
              </label>
              <input
                type="text"
                required
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                placeholder="ديوان الخدمة المدنية / وزارة المالية"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              موضوع وعنوان القرار *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: بشأن تحديد ضوابط صرف المكافآت التشجيعية وفرق العمل"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                تصنيف النشرة
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CircularCategory)}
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
                تاريخ الصدور
              </label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              ملخص بنود القرار وأهم ما ورد فيه
            </label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="شرح موجز لأهم النقاط التنفيذية الواردة بالقرار..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              الكلمات المفتاحية (مفصولة بفاصلة)
            </label>
            <input
              type="text"
              value={tagsStr}
              onChange={(e) => setTagsStr(e.target.value)}
              placeholder="مثال: مكافآت, ديوان الخدمة, فرق عمل"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isImportant"
              checked={isImportant}
              onChange={(e) => setIsImportant(e.target.checked)}
              className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
            />
            <label htmlFor="isImportant" className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
              تمييز هذا القرار كـ "قرار هام وعاجل" في الصفحة الأولى
            </label>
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
              حفظ ونشر القرار
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
};
