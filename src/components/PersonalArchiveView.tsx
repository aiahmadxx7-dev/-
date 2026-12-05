/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  FolderArchive,
  Image as ImageIcon,
  Loader2,
  LogIn,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  PersonalDocument,
  PersonalDocumentCategory,
  UserProfile,
} from '../types.ts';
import { isPublicGuestUser } from '../utils/storage.ts';
import {
  deleteCloudPersonalDocument,
  fetchCloudPersonalDocuments,
  uploadCloudPersonalDocument,
} from '../lib/cloudSync.ts';

interface PersonalArchiveViewProps {
  activeUser: UserProfile;
  onOpenLogin?: () => void;
}

const ARCHIVE_CATEGORIES: PersonalDocumentCategory[] = [
  'دورات تدريبية',
  'قرارات وترقيات',
  'تقارير الكفاءة',
  'مرفقات الإجازات',
  'كتب رسمية',
  'مستندات أخرى',
];

const LOCAL_DOCS_KEY_PREFIX = 'injaz_personal_docs_v1_';

function loadLocalDocs(userId: string): PersonalDocument[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_DOCS_KEY_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalDocs(userId: string, docs: PersonalDocument[]): void {
  try {
    localStorage.setItem(`${LOCAL_DOCS_KEY_PREFIX}${userId}`, JSON.stringify(docs.slice(0, 40)));
  } catch {
    // Ignore quota errors on large local files
  }
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 ك.ب';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} م.ب`;
}

function isSafeDataUrl(url: string, mimeType: string): boolean {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  if (!allowed.includes(mimeType)) return false;
  return url.startsWith(`data:${mimeType};base64,`);
}

async function readAndCompressFile(
  file: File
): Promise<{ dataUrl: string; mimeType: string; sizeBytes: number }> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
  const mime = (file.type || '').toLowerCase();
  if (!allowed.includes(mime)) {
    throw new Error('الصيغ المدعومة هي: PDF أو JPG أو PNG أو WebP فقط.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('حجم الملف يتجاوز الحد الأقصى المسموح (5 ميجابايت).');
  }

  // Compress large raster images cleanly for faster upload & lower storage footprint
  if (mime.startsWith('image/') && file.size > 450 * 1024) {
    try {
      const bitmapUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
        reader.readAsDataURL(file);
      });

      const compressed = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const scale = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas unavailable'));
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => reject(new Error('Image decode failed'));
        img.src = bitmapUrl;
      });

      const base64Body = compressed.slice('data:image/jpeg;base64,'.length);
      return {
        dataUrl: compressed,
        mimeType: 'image/jpeg',
        sizeBytes: Math.floor((base64Body.length * 3) / 4),
      };
    } catch {
      // Fall back to direct file read below
    }
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة الملف المختار.'));
    reader.readAsDataURL(file);
  });

  return {
    dataUrl: rawDataUrl,
    mimeType: mime,
    sizeBytes: file.size,
  };
}

export const PersonalArchiveView: React.FC<PersonalArchiveViewProps> = ({
  activeUser,
  onOpenLogin,
}) => {
  const isGuest = isPublicGuestUser(activeUser);
  const currentYear = new Date().getFullYear();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [documents, setDocuments] = useState<PersonalDocument[]>(() =>
    loadLocalDocs(activeUser.id)
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | PersonalDocumentCategory>('all');
  const [selectedYear, setSelectedYear] = useState<'all' | string>('all');

  // Upload form
  const [showUploadPanel, setShowUploadPanel] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<PersonalDocumentCategory>('دورات تدريبية');
  const [docYear, setDocYear] = useState<number>(currentYear);
  const [docDate, setDocDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [docIssuer, setDocIssuer] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [pendingFile, setPendingFile] = useState<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    dataUrl: string;
  } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Preview & Delete
  const [previewDoc, setPreviewDoc] = useState<PersonalDocument | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadDocuments = useCallback(
    async (silent = false) => {
      if (isGuest) {
        setDocuments(loadLocalDocs(activeUser.id));
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      if (!silent) setIsLoading(true);
      else setIsRefreshing(true);

      const res = await fetchCloudPersonalDocuments();
      if (res.ok && Array.isArray(res.documents)) {
        setDocuments(res.documents);
        saveLocalDocs(activeUser.id, res.documents);
      } else {
        setDocuments(loadLocalDocs(activeUser.id));
      }

      setIsLoading(false);
      setIsRefreshing(false);
    },
    [activeUser.id, isGuest]
  );

  useEffect(() => {
    void loadDocuments(true);
  }, [loadDocuments]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await readAndCompressFile(file);
      setPendingFile({
        fileName: file.name,
        mimeType: processed.mimeType,
        sizeBytes: processed.sizeBytes,
        dataUrl: processed.dataUrl,
      });
      if (!docTitle.trim()) {
        setDocTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 120));
      }
    } catch (err: any) {
      setFormError(err?.message || 'تعذر تجهيز الملف المختار.');
      setPendingFile(null);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    const cleanTitle = docTitle.trim();
    if (cleanTitle.length < 2) {
      setFormError('يرجى إدخال عنوان واضح للمستند.');
      return;
    }
    if (!pendingFile) {
      setFormError('يرجى إرفاق ملف PDF أو صورة للمستند.');
      return;
    }

    setIsUploading(true);

    if (isGuest) {
      const localDoc: PersonalDocument = {
        id: `doc_local_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        userId: activeUser.id,
        title: cleanTitle,
        category: docCategory,
        year: docYear,
        docDate,
        issuer: docIssuer.trim() || undefined,
        notes: docNotes.trim() || undefined,
        fileName: pendingFile.fileName,
        mimeType: pendingFile.mimeType,
        fileSize: pendingFile.sizeBytes,
        fileDataUrl: pendingFile.dataUrl,
        createdAt: new Date().toISOString(),
      };
      const next = [localDoc, ...documents];
      setDocuments(next);
      saveLocalDocs(activeUser.id, next);
      setIsUploading(false);
      setDocTitle('');
      setDocIssuer('');
      setDocNotes('');
      setPendingFile(null);
      setShowUploadPanel(false);
      setStatusMessage('تم حفظ المستند في أرشيفك المحلي على هذا الجهاز.');
      return;
    }

    const res = await uploadCloudPersonalDocument({
      title: cleanTitle,
      category: docCategory,
      year: docYear,
      docDate,
      issuer: docIssuer.trim() || undefined,
      notes: docNotes.trim() || undefined,
      fileName: pendingFile.fileName,
      mimeType: pendingFile.mimeType,
      fileDataUrl: pendingFile.dataUrl,
    });
    setIsUploading(false);

    if (!res.ok || !res.document) {
      setFormError(res.error || 'تعذر حفظ المستند حالياً، يرجى المحاولة مجدداً.');
      return;
    }

    const next = [res.document, ...documents.filter((d) => d.id !== res.document!.id)];
    setDocuments(next);
    saveLocalDocs(activeUser.id, next);
    setDocTitle('');
    setDocIssuer('');
    setDocNotes('');
    setPendingFile(null);
    setShowUploadPanel(false);
    setStatusMessage('تم حفظ المستند في أرشيفك الشخصي السحابي بنجاح.');
  };

  const handleConfirmDelete = async (docId: string) => {
    setDeletingId(docId);
    setFormError(null);

    if (!isGuest && !docId.startsWith('doc_local_')) {
      const res = await deleteCloudPersonalDocument(docId);
      if (!res.ok) {
        setDeletingId(null);
        setFormError(res.error || 'تعذر حذف المستند حالياً.');
        return;
      }
    }

    const next = documents.filter((d) => d.id !== docId);
    setDocuments(next);
    saveLocalDocs(activeUser.id, next);
    setDeletingId(null);
    setConfirmDeleteId(null);
    if (previewDoc?.id === docId) setPreviewDoc(null);
  };

  const handleDownload = (doc: PersonalDocument) => {
    if (!isSafeDataUrl(doc.fileDataUrl, doc.mimeType)) return;
    const link = document.createElement('a');
    link.href = doc.fileDataUrl;
    link.download = doc.fileName || `${doc.title}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([currentYear, currentYear - 1, currentYear - 2]);
    documents.forEach((d) => {
      if (d.year) yearSet.add(d.year);
    });
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [documents, currentYear]);

  const stats = useMemo(() => {
    let totalBytes = 0;
    let thisYearCount = 0;
    let coursesCount = 0;
    for (const d of documents) {
      totalBytes += d.fileSize || 0;
      if (d.year === currentYear) thisYearCount += 1;
      if (d.category === 'دورات تدريبية') coursesCount += 1;
    }
    return {
      total: documents.length,
      thisYearCount,
      coursesCount,
      totalBytes,
    };
  }, [documents, currentYear]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((d) => {
      if (selectedCategory !== 'all' && d.category !== selectedCategory) return false;
      if (selectedYear !== 'all' && String(d.year) !== selectedYear) return false;
      if (q) {
        const haystack = [d.title, d.category, d.issuer || '', d.notes || '', d.fileName, String(d.year)]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [documents, searchQuery, selectedCategory, selectedYear]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <FolderArchive className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              أرشيف المستندات والمرفقات
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            مساحتك الخاصة لحفظ شهادات الدورات، قرارات الترقية، تقارير الكفاءة، ومرفقات الإجازات مع بحث وتصنيف حسب السنة.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isGuest ? (
            <button
              type="button"
              onClick={() => void loadDocuments(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          ) : (
            onOpenLogin && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>تسجيل الدخول للمزامنة</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => {
              setShowUploadPanel((prev) => !prev);
              setFormError(null);
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {showUploadPanel ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showUploadPanel ? 'إغلاق النموذج' : 'إضافة مستند'}</span>
          </button>
        </div>
      </div>

      {/* Unboxed Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 dark:divide-slate-800 overflow-hidden">
        <div className="px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">إجمالي المستندات</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.total}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">مستندات {currentYear}</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {stats.thisYearCount}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">شهادات الدورات</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
            {stats.coursesCount}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">المساحة المستخدمة</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatFileSize(stats.totalBytes)}
          </div>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-bold hover:underline cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Upload Form Panel */}
      {showUploadPanel && (
        <form
          onSubmit={handleUploadSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              رفع مستند أو مرفق جديد
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {isGuest ? 'حفظ محلي على جهازك' : 'أرشيف خاص مشفر بحسابك'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="archive-doc-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                عنوان المستند
              </label>
              <input
                id="archive-doc-title"
                type="text"
                maxLength={200}
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="مثال: شهادة دورة القيادة الإدارية أو تقرير الكفاءة السنوي"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="archive-doc-category"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  التصنيف
                </label>
                <select
                  id="archive-doc-category"
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as PersonalDocumentCategory)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                >
                  {ARCHIVE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="archive-doc-year"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  السنة
                </label>
                <input
                  id="archive-doc-year"
                  type="number"
                  min={1990}
                  max={currentYear + 2}
                  value={docYear}
                  onChange={(e) => setDocYear(Number(e.target.value) || currentYear)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="archive-doc-issuer"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                الجهة المصدرة (اختياري)
              </label>
              <input
                id="archive-doc-issuer"
                type="text"
                maxLength={150}
                value={docIssuer}
                onChange={(e) => setDocIssuer(e.target.value)}
                placeholder="مثال: الشؤون الإدارية · العاصمة"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="archive-doc-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                تاريخ المستند
              </label>
              <input
                id="archive-doc-date"
                type="date"
                value={docDate}
                onChange={(e) => {
                  setDocDate(e.target.value);
                  const y = Number(e.target.value.slice(0, 4));
                  if (Number.isInteger(y) && y >= 1990) setDocYear(y);
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
          </div>

          {/* File Picker */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              الملف المرفق (PDF أو JPG / PNG / WebP · بحد أقصى 5 م.ب)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50">
              <div className="text-xs text-slate-600 dark:text-slate-300 min-w-0">
                {pendingFile ? (
                  <div className="space-y-0.5">
                    <p className="font-bold text-slate-900 dark:text-white truncate">
                      {pendingFile.fileName}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {pendingFile.mimeType === 'application/pdf' ? 'ملف PDF' : 'صورة'} ·{' '}
                      {formatFileSize(pendingFile.sizeBytes)}
                    </p>
                  </div>
                ) : (
                  <span>اختر ملف PDF أو صورة مستند من جهازك لحفظه في الأرشيف</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{pendingFile ? 'تغيير الملف' : 'اختيار ملف'}</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="archive-doc-notes"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              ملاحظات إضافية (اختياري)
            </label>
            <textarea
              id="archive-doc-notes"
              rows={2}
              maxLength={1200}
              value={docNotes}
              onChange={(e) => setDocNotes(e.target.value)}
              placeholder="رقم القرار أو أي تفاصيل تساعدك في البحث لاحقاً..."
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-none"
            />
          </div>

          {formError && (
            <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs font-medium text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUploadPanel(false)}
              className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isUploading}
              className="inline-flex items-center gap-1.5 h-9 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {isUploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>{isUploading ? 'جاري الحفظ...' : 'حفظ في الأرشيف'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters + Document List */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بعنوان المستند أو الجهة أو الملاحظات..."
                className="w-full h-9 pr-9 pl-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>

            <select
              aria-label="تصفية حسب السنة"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold font-mono tabular-nums text-slate-700 dark:text-slate-200"
            >
              <option value="all">كل السنوات</option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  سنة {yr}
                </option>
              ))}
            </select>
          </div>

          {/* Interactive Category Filter Bar */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`h-7 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              الكل
            </button>
            {ARCHIVE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`h-7 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Loading / Empty / Rows */}
        {isLoading ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-4 flex items-center justify-between gap-4 animate-pulse">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-1/3 rounded bg-slate-100 dark:bg-slate-800/70" />
                </div>
                <div className="h-8 w-24 rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <div className="w-11 h-11 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
              <FolderArchive className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {documents.length === 0
                  ? 'أرشيفك الشخصي فارغ حالياً'
                  : 'لا توجد مستندات مطابقة للبحث'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                {documents.length === 0
                  ? 'ارفع أول شهادة دورة أو قرار ترقية أو تقرير كفاءة للرجوع إليه بسرعة في أي وقت.'
                  : 'جرّب تعديل كلمات البحث أو اختيار سنة أو تصنيف آخر.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (documents.length === 0) {
                  setShowUploadPanel(true);
                } else {
                  setSearchQuery('');
                  setSelectedCategory('all');
                  setSelectedYear('all');
                }
              }}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {documents.length === 0 ? (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة أول مستند</span>
                </>
              ) : (
                <span>إعادة تعيين التصفية</span>
              )}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredDocs.map((doc) => {
              const isPdf = doc.mimeType === 'application/pdf';
              return (
                <article
                  key={doc.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 mt-0.5">
                      {isPdf ? (
                        <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug truncate">
                        {doc.title}
                      </h4>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {doc.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{doc.year}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{doc.docDate}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatFileSize(doc.fileSize)}</span>
                        {doc.issuer && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{doc.issuer}</span>
                          </>
                        )}
                      </div>
                      {doc.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
                          {doc.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>معاينة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(doc)}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تنزيل</span>
                    </button>

                    {confirmDeleteId === doc.id ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingId === doc.id}
                          onClick={() => void handleConfirmDelete(doc.id)}
                          className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                        >
                          {deletingId === doc.id ? 'جاري...' : 'تأكيد'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(doc.id)}
                        aria-label="حذف المستند"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Safe Document Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`معاينة ${previewDoc.title}`}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {previewDoc.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {previewDoc.category} · {previewDoc.docDate} · {formatFileSize(previewDoc.fileSize)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownload(previewDoc)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تنزيل</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="إغلاق المعاينة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
              {isSafeDataUrl(previewDoc.fileDataUrl, previewDoc.mimeType) ? (
                previewDoc.mimeType === 'application/pdf' ? (
                  <iframe
                    title={previewDoc.title}
                    src={previewDoc.fileDataUrl}
                    className="w-full h-[65vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
                  />
                ) : (
                  <img
                    src={previewDoc.fileDataUrl}
                    alt={previewDoc.title}
                    referrerPolicy="no-referrer"
                    className="max-w-full max-h-[65vh] object-contain rounded-lg border border-slate-200 dark:border-slate-800"
                  />
                )
              ) : (
                <p className="text-xs text-rose-600 dark:text-rose-400">
                  تعذر عرض معاينة هذا الملف، يمكنك تنزيله مباشرة.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
