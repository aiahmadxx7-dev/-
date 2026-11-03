/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Download, Upload, RefreshCw, ShieldCheck, Check, AlertTriangle, Lock, Crown } from 'lucide-react';
import { exportAllData, importAllData, resetToDefaults } from '../utils/storage.ts';

interface BackupModalProps {
  isOpen: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onDataChanged: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  isOpen,
  isAdmin = false,
  onClose,
  onDataChanged,
}) => {
  const [copied, setCopied] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  if (!isOpen) return null;

  const handleExportDownload = () => {
    const jsonStr = exportAllData();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `injaz_kuwait_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = () => {
    const jsonStr = exportAllData();
    navigator.clipboard.writeText(jsonStr);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        const success = importAllData(content);
        if (success) {
          setImportStatus('تم استيراد واسترجاع البيانات بنجاح!');
          onDataChanged();
          setTimeout(() => {
            setImportStatus(null);
            onClose();
          }, 1500);
        } else {
          setImportStatus('خطأ: الملف غير صالح أو تالف.');
        }
      };
      reader.readAsText(file);
    }
  };

  const handleReset = () => {
    if (window.confirm('هل تريد بالتأكيد استعادة البيانات الأولية الافتراضية؟')) {
      resetToDefaults();
      onDataChanged();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                ذاكرة التطبيق وحفظ البيانات
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                إدارة النسخ الاحتياطي ونقل البيانات بين الأجهزة
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
            <p className="font-bold">ذاكرة محلية دائمة لكل مستخدم:</p>
            <p className="text-[11px] leading-relaxed">
              يتم حفظ جميع مهام العمل، سجل الإنجازات، وملفات الموظفين محلياً في متصفحك حتى لا تفقد بياناتك عند إغلاق التطبيق.
            </p>
          </div>

          {importStatus && (
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200 text-xs font-bold text-center border border-blue-200">
              {importStatus}
            </div>
          )}

          <div className="space-y-2">
            <button
              onClick={handleExportDownload}
              type="button"
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-950/20 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              تنزيل ملف النسخة الاحتياطية (JSON)
            </button>

            <button
              onClick={handleCopyJson}
              type="button"
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Download className="w-4 h-4" />}
              {copied ? 'تم نسخ البيانات بنجاح!' : 'نسخ شفرة البيانات للحافظة'}
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              استعادة نسخة سابقة:
            </label>
            <label className="w-full py-2.5 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors">
              <Upload className="w-4 h-4 text-emerald-600" />
              اختيار ملف JSON للاستيراد
              <input
                type="file"
                accept=".json"
                onChange={handleFileImport}
                className="hidden"
              />
            </label>
          </div>

          {isAdmin ? (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              {!confirmingReset ? (
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setConfirmingReset(true)}
                    type="button"
                    className="text-xs text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    استعادة البيانات النموذجية الأولية
                  </button>

                  <button
                    onClick={onClose}
                    type="button"
                    className="px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
                  >
                    إغلاق
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 space-y-2 animate-in fade-in">
                  <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                    هل تؤكد رغبتك كمدير نظام في استعادة البيانات الافتراضية؟
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      تراجع
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetToDefaults();
                        onDataChanged();
                        setConfirmingReset(false);
                        onClose();
                      }}
                      className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                    >
                      تأكيد الاستعادة
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Lock className="w-3 h-3 text-amber-500" />
                استعادة الضبط مقتصرة على مدير النظام
              </span>
              <button
                onClick={onClose}
                type="button"
                className="px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
              >
                إغلاق
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
