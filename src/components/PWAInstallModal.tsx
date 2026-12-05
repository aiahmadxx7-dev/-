/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Smartphone,
  Share2,
  CheckCircle2,
  WifiOff,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { APP_RELEASE_TAG } from '../utils/appVersion.ts';
import { useOfficialWebUrl } from '../utils/appLinks.ts';
import { performFullAppUpdate } from '../utils/appUpdate.ts';
import { isGoogleSessionActive, syncGoogleSessionWithDb } from '../lib/cloudSync.ts';
import {
  getAiChatSessions,
  getPresenceLogs,
  getSupportTickets,
  getTasks,
  getTeacherTasks,
  getUsers,
  hydrateFromCloudSnapshot,
} from '../utils/storage.ts';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ isOpen, onClose }) => {
  const officialWebUrl = useOfficialWebUrl();
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    install,
  } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<'android' | 'ios'>(
    isIOS ? 'ios' : 'android'
  );
  const [copied, setCopied] = useState(false);
  const [copiedWrapped, setCopiedWrapped] = useState(false);
  const [installStatus, setInstallStatus] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateNote, setUpdateNote] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (isIOS) setActiveTab('ios');
    else setActiveTab('android');
  }, [isOpen, isIOS, isAndroid]);

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    if (isInstallable) {
      const success = await install();
      if (success) {
        setInstallStatus('تم تثبيت التطبيق بنجاح على جهازك!');
        setTimeout(() => {
          onClose();
        }, 1500);
      }
    } else {
      setActiveTab(isIOS ? 'ios' : 'android');
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(officialWebUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const handleCopyWrappedMessage = () => {
    const wrappedText = `تطبيق منظومة إنجاز | العاصمة\nمتابعة البصمة والدوام المرن والإجازات وأرشيف المستندات:\n${officialWebUrl}`;
    navigator.clipboard.writeText(wrappedText).then(() => {
      setCopiedWrapped(true);
      setTimeout(() => setCopiedWrapped(false), 2500);
    });
  };

  const handleFullUpdate = async () => {
    if (isUpdating) return;
    setIsUpdating(true);
    setUpdateNote('جاري فحص الإصدار ومسح الكاش...');
    try {
      const result = await performFullAppUpdate({
        onSyncCloud: async () => {
          if (isGoogleSessionActive()) {
            const res = await syncGoogleSessionWithDb({
              localUsers: getUsers(),
              localPresence: getPresenceLogs(),
              localTasks: getTasks(),
              localTeacherTasks: getTeacherTasks(),
              localAiSessions: getAiChatSessions(),
              localSupportTickets: getSupportTickets(),
            });
            if (res.snapshot) {
              hydrateFromCloudSnapshot(res.snapshot);
            }
          }
        },
        forceReloadOnSuccess: true,
      });
      setUpdateNote(result.message);
      if (result.shouldReload) {
        setTimeout(() => {
          window.location.reload();
        }, 850);
      } else {
        setIsUpdating(false);
      }
    } catch {
      setUpdateNote('تم تحديث الجلسة، جاري إعادة التحميل...');
      setTimeout(() => {
        window.location.reload();
      }, 600);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-4 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-emerald-600 via-teal-700 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 p-0.5 shrink-0 shadow-md">
              <img src="/assets/aistudio/______________50906eb8.jpeg" alt="شعار العاصمة - إنجاز" className="w-11 h-11 rounded-[14px] object-cover" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">
                تثبيت تطبيق إنجـــاز على الهاتف
              </h3>
              <p className="text-xs text-emerald-100 mt-0.5 tabular-nums">
                إضافة المنظومة إلى الشاشة الرئيسية للهاتف للوصول السريع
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

          {/* Primary Quick Install Button */}
          {!isInstalled && (
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-teal-500/10 to-transparent border-2 border-emerald-500/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-right">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    إضافة سريعة إلى الشاشة الرئيسية
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isInstallable
                    ? 'متصفح هاتفك جاهز الآن لتثبيت المنظومة وإضافة أيقونتها إلى الشاشة الرئيسية.'
                    : 'يمكنك تثبيت المنظومة كأيقونة تطبيق رسمية على شاشة هاتفك باتباع الخطوات أدناه.'}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>{isInstallable ? 'تثبيت التطبيق الآن' : 'عرض خطوات التثبيت'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Live App Icon Preview Card */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-3.5 shadow-xs">
            <div className="p-1 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 shadow-md shrink-0">
              <img
                src="/pwa-192x192.png"
                alt="أيقونة تطبيق إنجاز الرسمية"
                className="w-13 h-13 sm:w-14 sm:h-14 rounded-[14px] object-cover"
              />
            </div>
            <div>
              <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                أيقونة الشاشة الرئيسية · iOS و Android
              </p>
              <h5 className="text-xs font-black text-slate-900 dark:text-white mt-0.5">
                شعار وأيقونة تطبيق العاصمة (إنجاز)
              </h5>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                هذه الأيقونة المعتمدة ستظهر تلقائياً على شاشة هاتفك عند الإضافة.
              </p>
            </div>
          </div>

          {/* Device Tabs Navigation (Mobile only: Android & iOS) */}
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
            </div>

            {/* Tab 1: Android Guide */}
            {activeTab === 'android' && (
              <div className="mt-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3 animate-in fade-in">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-700/80">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-emerald-600" />
                      تغليف وتثبيت التطبيق المستقل على أندرويد (WebAPK)
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      يُثبّت كتطبيق مستقل بالكامل بدون شريط المتصفح مع دعم تنبيهات البصمة.
                    </p>
                  </div>
                  <a
                    href="/api/app-wrapper/twa-manifest.json"
                    download="twa-manifest.json"
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>حزمة APK/TWA</span>
                  </a>
                </div>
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

            {/* Tab 2: iOS Guide + Direct .mobileconfig Standalone Wrapper */}
            {activeTab === 'ios' && (
              <div className="mt-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3.5 animate-in fade-in">
                {/* Direct iOS Standalone WebClip Wrapper Profile */}
                <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      تغليف مباشر للآيفون والآيباد (ملف تطبيق مستقل)
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      بعد التنزيل افتح <strong>الإعدادات ← تم تنزيل ملف التعريف ← تثبيت</strong> لتظهر أيقونة «إنجاز» بشاشة كاملة بدون شريط Safari.
                    </p>
                  </div>
                  <a
                    href="/api/app-wrapper/ios.mobileconfig"
                    download="injaz-app.mobileconfig"
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>تنزيل ملف الآيفون</span>
                  </a>
                </div>

                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-blue-600" />
                  أو التثبيت اليدوي السريع عبر Safari:
                </h4>
                <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-2 list-decimal list-inside pr-1 leading-relaxed">
                  <li>
                    افتح الرابط المعتمد مباشرة في متصفح <strong>Safari</strong> الرسمي (وليس داخل متصفح واتساب الداخلي).
                  </li>
                  <li>
                    اضغط على زر <strong>المشاركة (Share ⎋)</strong> في أسفل شاشة الآيفون.
                  </li>
                  <li>
                    مرر للأسفل واضغط على <strong>«إضافة إلى الصفحة الرئيسية» (Add to Home Screen ⊞)</strong>.
                  </li>
                  <li>
                    اضغط على <strong>«إضافة» (Add)</strong> ليعمل بشاشة كاملة بدون شريط المتصفح وبسرعة أعلى.
                  </li>
                </ol>

                {/* iOS Safari Security Cookie Tip */}
                <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 space-y-1">
                  <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
                    تنبيه لمستخدمي آيفون عند ظهور رسالة «security cookie / Action required»:
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300/90 leading-relaxed">
                    افتح الرابط مباشرة في <strong>Safari</strong> واضغط <strong>Close and continue</strong>، وإذا تكررت الرسالة افتح <strong>الإعدادات ← Safari</strong> وتأكد من إيقاف <strong>حظر كل ملفات تعريف الارتباط</strong> و<strong>منع التتبع عبر المواقع</strong> ثم أعد فتح الرابط.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Direct App Update & Service Worker Sync Card */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-slate-50 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-slate-800 border border-emerald-200 dark:border-emerald-800 space-y-2 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <RefreshCw className={`w-4 h-4 ${isUpdating ? 'animate-spin' : ''}`} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    تحديث التطبيق الفوري ومسح الكاش
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                    الإصدار المعتمد: <span className="font-mono font-bold">{APP_RELEASE_TAG}</span> · العاصمة
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => void handleFullUpdate()}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 transition-all whitespace-nowrap shrink-0 disabled:opacity-65"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
                <span>{isUpdating ? 'جاري التحديث...' : 'تحديث الآن'}</span>
              </button>
            </div>
            {updateNote && (
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 pt-1 border-t border-emerald-200/70 dark:border-emerald-800/70">
                {updateNote}
              </p>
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
                حساب مستقل ومحمي لكل موظف وفق معايير العاصمة.
              </p>
            </div>
          </div>

          {/* Share App Link Box (Official Web URL) */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Share2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200 truncate dir-ltr text-left">
                {officialWebUrl}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyWrappedMessage}
                className="px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedWrapped ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" />
                )}
                <span>{copiedWrapped ? 'تم نسخ التغليف' : 'نسخ رابط مغلّف'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'تم النسخ' : 'نسخ الرابط'}</span>
              </button>
              <a
                href={officialWebUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap"
                title="فتح رابط الويب الرسمي في نافذة جديدة"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>فتح كويب</span>
              </a>
            </div>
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
