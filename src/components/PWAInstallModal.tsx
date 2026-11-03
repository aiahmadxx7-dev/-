/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  Download,
  Smartphone,
  Monitor,
  Share2,
  PlusSquare,
  CheckCircle2,
  WifiOff,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, isDesktop, install } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<'auto' | 'android' | 'ios' | 'desktop'>(
    isIOS ? 'ios' : isAndroid ? 'android' : 'auto'
  );
  const [copied, setCopied] = useState(false);
  const [installStatus, setInstallStatus] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    if (isInstallable) {
      const success = await install();
      if (success) {
        setInstallStatus('تم تثبيت التطبيق بنجاح!');
        setTimeout(() => {
          onClose();
        }, 1500);
      }
    } else {
      // Guide user to appropriate tab
      if (isIOS) setActiveTab('ios');
      else if (isAndroid) setActiveTab('android');
      else setActiveTab('desktop');
    }
  };

  const handleCopyLink = () => {
    const url = window.location.origin;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-4 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-emerald-600 via-teal-700 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md p-1 border border-white/20 flex items-center justify-center shrink-0 shadow-md">
              <img src="/icon.svg" alt="إنجاز" className="w-10 h-10 object-contain drop-shadow" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-white">
                  تنزيل وتثبيت تطبيق إنجـــاز
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950">
                  PWA رسمي
                </span>
              </div>
              <p className="text-xs text-emerald-100 mt-0.5">
                تثبيت المنظومة على الشاشة الرئيسية للعمل بدون إنترنت وبسرعة فائقة
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Status Message */}
          {installStatus && (
            <div className="p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-bold flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{installStatus}</span>
            </div>
          )}

          {/* Already Installed Notice */}
          {isInstalled && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  التطبيق مثبت بالفعل على جهازك!
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  أنت تستخدم التطبيق في الوضع المستقل (Standalone PWA) بكامل ميزاته.
                </p>
              </div>
            </div>
          )}

          {/* Primary Quick Download / Install Button */}
          {!isInstalled && (
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-teal-500/10 to-transparent border-2 border-emerald-500/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-right">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    تثبيت مباشر بنقرة واحدة
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {isInstallable
                    ? 'متصفحك يدعم التثبيت المباشر الفوري الآن على سطح المكتب أو شاشة الهاتف.'
                    : 'يمكنك تثبيت المنظومة كأيقونة تطبيق رسمية على الهاتف أو الحاسوب باتباع الخطوات أدناه.'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleInstallClick}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>{isInstallable ? 'تثبيت التطبيق الآن' : 'عرض خطوات التثبيت'}</span>
              </button>
            </div>
          )}

          {/* Device Tabs Navigation */}
          <div>
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setActiveTab('android')}
                className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'android'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>أندرويد (Android)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('ios')}
                className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'ios'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>آيفون وآيباد (iOS)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('desktop')}
                className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'desktop'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>الكمبيوتر (PC / Mac)</span>
              </button>
            </div>

            {/* Tab 1: Android Guide */}
            {activeTab === 'android' && (
              <div className="mt-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3 animate-in fade-in">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-emerald-600" />
                  خطوات التثبيت على أجهزة سامسونج وأندرويد (Chrome / Samsung Internet):
                </h4>
                <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-2 list-decimal list-inside pr-1 leading-relaxed">
                  <li>
                    اضغط على زر <strong>القائمة (الثلاث نقاط ⋮)</strong> في أعلى أو أسفل المتصفح.
                  </li>
                  <li>
                    اختر خيار <strong>«تثبيت التطبيق» (Install App)</strong> أو <strong>«إضافة إلى الشاشة الرئيسية»</strong>.
                  </li>
                  <li>
                    اضغط <strong>«تثبيت»</strong> في النافذة المنبثقة للتأكيد.
                  </li>
                  <li>
                    ستظهر أيقونة تطبيق <strong>«إنجـــاز»</strong> على شاشة هاتفك الرئيسية كأي تطبيق رسمي.
                  </li>
                </ol>
              </div>
            )}

            {/* Tab 2: iOS Guide */}
            {activeTab === 'ios' && (
              <div className="mt-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3 animate-in fade-in">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-blue-600" />
                  خطوات التثبيت على آيفون وآيباد (متصفح Safari):
                </h4>
                <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-2.5 list-decimal list-inside pr-1 leading-relaxed">
                  <li>
                    افتح الرابط في متصفح <strong>Safari</strong> الرسمي.
                  </li>
                  <li>
                    اضغط على زر <strong>المشاركة (Share ⎋)</strong> في أسفل شاشة الآيفون.
                  </li>
                  <li>
                    مرر للأسفل واضغط على <strong>«إضافة إلى الصفحة الرئيسية» (Add to Home Screen ⊞)</strong>.
                  </li>
                  <li>
                    اضغط على <strong>«إضافة» (Add)</strong> في الزاوية العلوية اليسرى.
                  </li>
                  <li>
                    سيتم تثبيت أيقونة التطبيق على شاشة الآيفون ليعمل كشاشة كاملة بدون شريط المتصفح.
                  </li>
                </ol>
              </div>
            )}

            {/* Tab 3: Desktop Guide */}
            {activeTab === 'desktop' && (
              <div className="mt-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3 animate-in fade-in">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-emerald-600" />
                  خطوات التثبيت على الكمبيوتر (Windows / Mac عبر Chrome أو Edge):
                </h4>
                <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-2 list-decimal list-inside pr-1 leading-relaxed">
                  <li>
                    اضغط على <strong>أيقونة التثبيت (⤓)</strong> الظاهرة في أقصى يسار شريط العنوان (URL bar).
                  </li>
                  <li>
                    أو اضغط على زر القائمة (⋮) ثم اختر <strong>«تثبيت إنجاز»</strong>.
                  </li>
                  <li>
                    سيعمل البرنامج في نافذة مستقلة وسريعة كأي برنامج مثبت في قائمة ابدأ (Start) أو Dock.
                  </li>
                </ol>
              </div>
            )}
          </div>

          {/* Benefits Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
            <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-center space-y-1">
              <WifiOff className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <h5 className="text-xs font-bold text-slate-900 dark:text-white">يعمل بدون إنترنت</h5>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                إمكانية مراجعة المهام والإنجازات في أي وقت دون اتصال.
              </p>
            </div>

            <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-center space-y-1">
              <Sparkles className="w-5 h-5 text-amber-500 mx-auto" />
              <h5 className="text-xs font-bold text-slate-900 dark:text-white">سرعة استجابة فائقة</h5>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                تحميل فوري وحفظ مباشر للبيانات في ذاكرة الجهاز.
              </p>
            </div>

            <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-center space-y-1">
              <ShieldCheck className="w-5 h-5 text-teal-600 dark:text-teal-400 mx-auto" />
              <h5 className="text-xs font-bold text-slate-900 dark:text-white">أمان وخصوصية تامة</h5>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                حساب مستقل ومحمي لكل موظف وفق معايير دولة الكويت.
              </p>
            </div>
          </div>

          {/* Share App Link Box */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Share2 className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
                {window.location.origin}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ الرابط'}</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            إغلاق
          </button>
          {isInstallable && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/20 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>تثبيت التطبيق الآن</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
