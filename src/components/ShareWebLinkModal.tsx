/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Link,
  Copy,
  Check,
  ExternalLink,
  Share2,
  Globe,
  QrCode,
  MessageCircle,
  Download,
  ShieldCheck,
  Compass,
  RefreshCw,
  Pencil,
  RotateCcw,
  AlertCircle,
  Home,
  DownloadCloud,
  MonitorDown,
  Smartphone,
  Image as ImageIcon,
} from 'lucide-react';
import { SchoolStageType, UserProfile } from '../types.ts';
import {
  APP_DEEP_LINK_DESTINATIONS,
  APP_DEV_URL,
  AppDeepLinkTarget,
  QuickShareLinkType,
  buildAppDeepLink,
  buildQuickShareWebLink,
  buildQuickWhatsAppShareMessage,
  buildPackagedWhatsAppMessage,
  buildWhatsAppInviteMessage,
  buildWhatsAppShareHref,
  downloadBrandedQrPng,
  downloadWrappedLinkCoverPng,
  downloadDirectDesktopShortcut,
  generateQrDataUrl,
  isCustomOfficialWebUrlActive,
  isRedirectWrapperUrl,
  normalizeValidWebUrl,
  persistOfficialWebUrlOnServer,
  resetOfficialWebUrlOnServer,
  useOfficialWebUrl,
} from '../utils/appLinks.ts';
import { APP_OFFICIAL_WEB_URL, APP_RELEASE_TAG } from '../utils/appVersion.ts';
import { STAGE_ORDER } from './AllStagesSchoolTimetable.tsx';

interface ShareWebLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'quick' | 'custom';
  initialTarget?: AppDeepLinkTarget;
  initialStage?: SchoolStageType;
  onUpdateApp?: () => void;
  onOpenInstallModal?: () => void;
  isUpdatingApp?: boolean;
  canManageOfficialWebUrl?: boolean;
  activeUser?: UserProfile | null;
}

export const ShareWebLinkModal: React.FC<ShareWebLinkModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'quick',
  initialTarget = 'home',
  initialStage = 'متوسط',
  onUpdateApp,
  onOpenInstallModal,
  isUpdatingApp = false,
  canManageOfficialWebUrl = false,
  activeUser = null,
}) => {
  const officialWebUrl = useOfficialWebUrl();
  const [linkMode, setLinkMode] = useState<'quick' | 'custom'>(initialMode);
  const [quickLinkType, setQuickLinkType] = useState<QuickShareLinkType>('home');
  const [selectedEnv, setSelectedEnv] = useState<'shared' | 'dev'>('shared');
  const [selectedTarget, setSelectedTarget] = useState<AppDeepLinkTarget>(initialTarget);
  const [selectedStage, setSelectedStage] = useState<SchoolStageType>(initialStage);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isDownloadingQr, setIsDownloadingQr] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);
  const [downloadedNotice, setDownloadedNotice] = useState<boolean>(false);
  const [isEditingOfficialUrl, setIsEditingOfficialUrl] = useState<boolean>(false);
  const [officialUrlDraft, setOfficialUrlDraft] = useState<string>(officialWebUrl);
  const [isSavingOfficialUrl, setIsSavingOfficialUrl] = useState<boolean>(false);
  const [urlFeedback, setUrlFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [showUnwrapTool, setShowUnwrapTool] = useState<boolean>(false);
  const [wrappedInput, setWrappedInput] = useState<string>('');
  const [copiedCleanedUrl, setCopiedCleanedUrl] = useState<boolean>(false);
  const [generatedLinkCode, setGeneratedLinkCode] = useState<string>('');
  const [coverTitle, setCoverTitle] = useState<string>('إنجـــاز | بوابة المهام والدوام والخدمات');
  const [coverSubtitle, setCoverSubtitle] = useState<string>(
    'بصمة الدوام المرن، الاستئذانات، الرزنامة الدراسية، والنشرات الرسمية بالعاصمة'
  );
  const [isEditingCoverText, setIsEditingCoverText] = useState<boolean>(false);
  const [isDownloadingCover, setIsDownloadingCover] = useState<boolean>(false);
  const [downloadedCoverNotice, setDownloadedCoverNotice] = useState<boolean>(false);
  const [copiedPackagedMessage, setCopiedPackagedMessage] = useState<boolean>(false);

  const cleanedCustomInputUrl = useMemo(() => {
    if (!wrappedInput.trim()) return '';
    return normalizeValidWebUrl(wrappedInput) || '';
  }, [wrappedInput]);

  useEffect(() => {
    if (isOpen) {
      setLinkMode(initialMode);
      setQuickLinkType('home');
      setSelectedTarget(initialTarget);
      if (initialStage) {
        setSelectedStage(initialStage);
      }
      setOfficialUrlDraft(officialWebUrl);
      setIsEditingOfficialUrl(false);
      setUrlFeedback(null);
      setShowUnwrapTool(false);
      setWrappedInput('');
      setCopiedCleanedUrl(false);
      setGeneratedLinkCode('');
    }
  }, [isOpen, initialMode, initialTarget, initialStage, officialWebUrl]);

  const activeDest = useMemo(
    () =>
      APP_DEEP_LINK_DESTINATIONS.find((item) => item.id === selectedTarget) ||
      APP_DEEP_LINK_DESTINATIONS[0],
    [selectedTarget]
  );

  const baseUrl = selectedEnv === 'shared' ? officialWebUrl : APP_DEV_URL;
  const hasCustomOfficialUrl = isCustomOfficialWebUrlActive() || officialWebUrl !== APP_OFFICIAL_WEB_URL;

  const handleSaveOfficialUrl = async () => {
    if (!canManageOfficialWebUrl || isSavingOfficialUrl) return;
    setUrlFeedback(null);
    setIsSavingOfficialUrl(true);
    const hadRedirectWrapper = isRedirectWrapperUrl(officialUrlDraft);
    try {
      const result = await persistOfficialWebUrlOnServer(officialUrlDraft, {
        civilId: activeUser?.civilId,
        pin: activeUser?.pin,
      });
      if (!result.ok) {
        setUrlFeedback({
          type: 'error',
          text: result.error || 'يرجى إدخال رابط ويب صحيح يبدأ بـ https:// أو http://.',
        });
        return;
      }
      setOfficialUrlDraft(result.officialWebUrl);
      setSelectedEnv('shared');
      setIsEditingOfficialUrl(false);
      setUrlFeedback({
        type: 'success',
        text: hadRedirectWrapper
          ? 'تمت إزالة تحويل جوجل (Redirect Notice) تلقائياً وحفظ الرابط المباشر النظيف وتعميمه فوراً.'
          : 'تم تحديث رابط التطبيق ويب الرسمي وتعميمه تلقائياً على جميع الروابط ورمز QR وواتساب والتثبيت.',
      });
    } finally {
      setIsSavingOfficialUrl(false);
    }
  };

  const handleResetDefaultOfficialUrl = async () => {
    if (!canManageOfficialWebUrl || isSavingOfficialUrl) return;
    setUrlFeedback(null);
    setIsSavingOfficialUrl(true);
    try {
      const result = await resetOfficialWebUrlOnServer({
        civilId: activeUser?.civilId,
        pin: activeUser?.pin,
      });
      setOfficialUrlDraft(result.officialWebUrl);
      setSelectedEnv('shared');
      setIsEditingOfficialUrl(false);
      setUrlFeedback({
        type: 'success',
        text: 'تمت استعادة رابط التطبيق ويب الافتراضي بنجاح وتعميمه عبر المنظومة.',
      });
    } finally {
      setIsSavingOfficialUrl(false);
    }
  };

  const baseDirectDisplayUrl = useMemo(() => {
    if (!generatedLinkCode) return officialWebUrl;
    try {
      const parsed = new URL(officialWebUrl);
      parsed.searchParams.set('v', APP_RELEASE_TAG.replace(/^v/i, ''));
      parsed.searchParams.set('ref', generatedLinkCode);
      return parsed.toString();
    } catch {
      return `${officialWebUrl}?v=${APP_RELEASE_TAG.replace(/^v/i, '')}&ref=${generatedLinkCode}`;
    }
  }, [officialWebUrl, generatedLinkCode]);

  const handleGenerateNewLink = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(6);
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    setGeneratedLinkCode(code);
    setCopiedUrl(false);
    setUrlFeedback({
      type: 'success',
      text: `تم إنشاء رابط مشاركة جديد ومحدث (${code}) وتحديث رمز QR ودعوة الواتساب فوراً.`,
    });
  };

  const activeDeepLink = useMemo(() => {
    const rawLink =
      linkMode === 'quick'
        ? buildQuickShareWebLink({
            baseUrl,
            linkType: quickLinkType,
          })
        : buildAppDeepLink({
            baseUrl,
            target: selectedTarget,
            stage: activeDest.supportsStage ? selectedStage : undefined,
          });
    if (!generatedLinkCode) return rawLink;
    try {
      const parsed = new URL(rawLink);
      parsed.searchParams.set('v', APP_RELEASE_TAG.replace(/^v/i, ''));
      parsed.searchParams.set('ref', generatedLinkCode);
      return parsed.toString();
    } catch {
      return rawLink;
    }
  }, [linkMode, baseUrl, quickLinkType, selectedTarget, activeDest.supportsStage, selectedStage, generatedLinkCode]);

  const activeLinkTitle =
    linkMode === 'quick'
      ? quickLinkType === 'install'
        ? 'رابط التثبيت السريع على الهاتف والشاشة الرئيسية'
        : 'رابط الشاشة الرئيسية المباشر'
      : activeDest.label;

  const activeLinkDescription =
    linkMode === 'quick'
      ? quickLinkType === 'install'
        ? 'يفتح نافذة إضافة التطبيق للشاشة الرئيسية تلقائياً عند فتحه عبر متصفح الهاتف.'
        : 'الرابط السريع المباشر لفتح الشاشة الرئيسية وبوابة إنجاز الوظيفي عبر متصفح الويب.'
      : activeDest.description;

  const whatsappInviteText = useMemo(() => {
    if (linkMode === 'quick') {
      return buildQuickWhatsAppShareMessage({
        linkType: quickLinkType,
        url: activeDeepLink,
      });
    }
    return buildWhatsAppInviteMessage({
      target: selectedTarget,
      url: activeDeepLink,
      stage: activeDest.supportsStage ? selectedStage : undefined,
    });
  }, [linkMode, quickLinkType, selectedTarget, activeDeepLink, activeDest.supportsStage, selectedStage]);

  const whatsappShareHref = useMemo(
    () => buildWhatsAppShareHref(whatsappInviteText),
    [whatsappInviteText]
  );

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void generateQrDataUrl(activeDeepLink)
      .then((dataUrl) => {
        if (!cancelled) {
          setQrDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl('');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeDeepLink]);

  if (!isOpen) return null;

  const handleCopyUrl = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(activeDeepLink).then(() => {
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2200);
      });
    }
  };

  const handleCopyInvite = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(whatsappInviteText).then(() => {
        setCopiedInvite(true);
        setTimeout(() => setCopiedInvite(false), 2200);
      });
    }
  };

  const handleDownloadQrPng = async () => {
    setIsDownloadingQr(true);
    try {
      await downloadBrandedQrPng({
        url: activeDeepLink,
        target: linkMode === 'quick' ? 'home' : selectedTarget,
        stage: linkMode === 'custom' && activeDest.supportsStage ? selectedStage : undefined,
        customTitle:
          linkMode === 'quick'
            ? quickLinkType === 'install'
              ? 'رابط التثبيت المباشر على الجهاز'
              : 'رابط الشاشة الرئيسية للتطبيق'
            : undefined,
        fileSlug: linkMode === 'quick' ? quickLinkType : undefined,
      });
      setDownloadedNotice(true);
      setTimeout(() => setDownloadedNotice(false), 2500);
    } finally {
      setIsDownloadingQr(false);
    }
  };

  const packagedWhatsAppMessage = buildPackagedWhatsAppMessage({
    title: coverTitle,
    subtitle: coverSubtitle,
    url: activeDeepLink,
  });

  const handleDownloadWrappedCover = async () => {
    setIsDownloadingCover(true);
    try {
      await downloadWrappedLinkCoverPng({
        url: activeDeepLink,
        title: coverTitle,
        subtitle: coverSubtitle,
        fileSlug: linkMode === 'quick' ? quickLinkType : selectedTarget,
      });
      setDownloadedCoverNotice(true);
      setTimeout(() => setDownloadedCoverNotice(false), 2600);
    } finally {
      setIsDownloadingCover(false);
    }
  };

  const handleCopyPackagedLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(packagedWhatsAppMessage).then(() => {
        setCopiedPackagedMessage(true);
        setTimeout(() => setCopiedPackagedMessage(false), 2200);
      });
    }
  };

  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!supportsNativeShare) return;
    try {
      await navigator.share({
        title:
          linkMode === 'quick'
            ? quickLinkType === 'install'
              ? 'تطبيق إنجـــاز الوظيفي · رابط التثبيت'
              : 'تطبيق إنجـــاز الوظيفي · الشاشة الرئيسية'
            : `تطبيق إنجـــاز الوظيفي · ${activeDest.shortLabel}`,
        text: whatsappInviteText,
        url: activeDeepLink,
      });
    } catch {
      // User dismissed native share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-link-title"
    >
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-900 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <Link className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium flex-wrap">
                <span>روابط الوصول المباشر</span>
                <span aria-hidden="true">·</span>
                <span>رمز QR قابل للتحميل</span>
                <span aria-hidden="true">·</span>
                <span>دعوة واتساب منسقة</span>
              </div>
              <h2 id="share-link-title" className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
                مشاركة رابط تطبيق إنجـــاز الوظيفي
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Direct Unwrapped App Link Creator & Anti-Redirect-Notice Card */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>الرابط المباشر للتطبيق (بدون تغليف وبدون Redirect Notice)</span>
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                هذا هو الرابط المباشر الصافي الجاهز للإرسال لأي صديق، ويفتح التطبيق فوراً دون المرور عبر{' '}
                <span dir="ltr" className="font-mono font-bold text-slate-800 dark:text-slate-100">
                  google.com/url
                </span>
                . لمستخدمي الآيفون: يُفضّل فتحه مباشرة في متصفح <strong>Safari</strong> (وليس داخل واتساب) لتفادي رسالة حظر الكوكيز.
              </p>
            </div>

            {/* Pure Direct URL Bar */}
            <div className="flex items-center gap-2 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700">
              <input
                type="text"
                readOnly
                dir="ltr"
                value={baseDirectDisplayUrl}
                aria-label="الرابط المباشر الصافي للتطبيق"
                className="flex-1 bg-transparent text-xs font-mono font-bold tabular-nums text-emerald-800 dark:text-emerald-300 px-2 py-1 outline-none select-all truncate text-left"
              />
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    void navigator.clipboard.writeText(baseDirectDisplayUrl).then(() => {
                      setCopiedUrl(true);
                      setTimeout(() => setCopiedUrl(false), 2200);
                    });
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'تم النسخ' : 'نسخ الرابط المباشر'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleGenerateNewLink}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إنشاء رابط جديد</span>
              </button>

              <a
                href={buildWhatsAppShareHref(baseDirectDisplayUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>إرسال الرابط المباشر بالواتساب</span>
              </a>

              {onOpenInstallModal && (
                <button
                  type="button"
                  onClick={onOpenInstallModal}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>تثبيت أيقونة مباشرة</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => downloadDirectDesktopShortcut(baseDirectDisplayUrl)}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <MonitorDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>اختصار سطح المكتب</span>
              </button>

              <button
                type="button"
                onClick={() => setShowUnwrapTool((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Link className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{showUnwrapTool ? 'إخفاء أداة التنظيف' : 'تنظيف رابط مغلّف'}</span>
              </button>
            </div>

            {/* Optional Paste-to-Unwrap Cleaner for any google.com/url link */}
            {showUnwrapTool && (
              <div className="pt-2 border-t border-emerald-200/80 dark:border-emerald-800/60 space-y-2">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                  الصق أي رابط مغلّف (مثل google.com/url?...) لاستخراج الرابط المباشر الصافي فوراً:
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={wrappedInput}
                  onChange={(e) => {
                    setWrappedInput(e.target.value);
                    setCopiedCleanedUrl(false);
                  }}
                  placeholder="https://www.google.com/url?sa=E&q=https%3A%2F%2F..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-100 text-left focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                {cleanedCustomInputUrl && (
                  <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700">
                    <span
                      dir="ltr"
                      className="flex-1 text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 truncate text-left"
                    >
                      {cleanedCustomInputUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard) {
                          void navigator.clipboard.writeText(cleanedCustomInputUrl).then(() => {
                            setCopiedCleanedUrl(true);
                            setTimeout(() => setCopiedCleanedUrl(false), 2200);
                          });
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {copiedCleanedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCleanedUrl ? 'تم النسخ' : 'نسخ النظيف'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Branded Link Packaging & Rich Social Cover Preview Card (تغليف الرابط) */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>تغليف الرابط وبطاقة الغلاف للمشاركة (WhatsApp · Telegram · QR)</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  يظهر الرابط تلقائياً بغلاف رسمي عند إرساله، كما يمكنك تحميل بطاقة التغليف كصورة مع رمز QR
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingCoverText((prev) => !prev)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-3 h-3" />
                <span>{isEditingCoverText ? 'إخفاء التخصيص' : 'تخصيص نص الغلاف'}</span>
              </button>
            </div>

            <div className="p-4 space-y-3.5">
              {/* Live Executive Link Cover Preview */}
              <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-900 text-white">
                <img
                  src="/app-share-cover.jpg"
                  alt="غلاف رابط تطبيق إنجاز"
                  className="absolute inset-0 w-full h-full object-cover opacity-55"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-l from-slate-950/90 via-slate-900/75 to-slate-950/60"
                />

                <div className="relative z-10 p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                      <img
                        src="/pwa-192x192.png"
                        alt="أيقونة إنجاز"
                        className="w-10 h-10 rounded-xl border border-white/20 object-cover shrink-0 bg-emerald-700"
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-emerald-300 font-mono tabular-nums">
                          إنجـــاز · العاصمة · {APP_RELEASE_TAG}
                        </p>
                        <p className="text-[10.5px] text-slate-300 truncate">
                          بطاقة رابط التطبيق المغلّف رسمياً
                        </p>
                      </div>
                    </div>

                    <h3 className="text-sm sm:text-base font-black text-white leading-snug">
                      {coverTitle}
                    </h3>
                    <p className="text-[11px] text-slate-200/90 leading-relaxed line-clamp-2">
                      {coverSubtitle}
                    </p>
                    <p
                      dir="ltr"
                      className="text-[10.5px] font-mono text-emerald-300 truncate text-left pt-0.5"
                    >
                      {activeDeepLink.replace(/^https?:\/\//, '')}
                    </p>
                  </div>

                  {/* Mini Embedded QR Preview */}
                  <div className="self-center sm:self-auto bg-white p-2 rounded-xl border border-white/20 w-24 h-24 flex items-center justify-center shrink-0">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="رمز QR داخل الغلاف"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <QrCode className="w-8 h-8 text-slate-300" />
                    )}
                  </div>
                </div>
              </div>

              {/* Optional Cover Title & Subtitle Editor */}
              {isEditingCoverText && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      عنوان التغليف:
                    </label>
                    <input
                      type="text"
                      value={coverTitle}
                      onChange={(e) => setCoverTitle(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      وصف التغليف المختصر:
                    </label>
                    <input
                      type="text"
                      value={coverSubtitle}
                      onChange={(e) => setCoverSubtitle(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              {/* Branded Cover Export & Share Actions */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={isDownloadingCover}
                  onClick={() => void handleDownloadWrappedCover()}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {downloadedCoverNotice ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {downloadedCoverNotice
                      ? 'تم حفظ بطاقة التغليف!'
                      : isDownloadingCover
                      ? 'جاري تجهيز البطاقة...'
                      : 'تحميل بطاقة التغليف (PNG)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyPackagedLink}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedPackagedMessage ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>{copiedPackagedMessage ? 'تم نسخ الرابط المغلّف' : 'نسخ الرابط مع التغليف'}</span>
                </button>

                <a
                  href={buildWhatsAppShareHref(packagedWhatsAppMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>مشاركة مع التغليف بالواتساب</span>
                </a>
              </div>
            </div>
          </div>

          {/* Admin-Only Official Web Link Editor & Reset Controls */}
          {canManageOfficialWebUrl && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>تحديث رابط التطبيق ويب الرسمي (مدير النظام فقط)</span>
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                    {hasCustomOfficialUrl
                      ? 'يعمل النظام حالياً برابط مخصص محدث · يسري على المشاركة وواتساب ورمز QR والتثبيت.'
                      : 'يعمل النظام حالياً بالرابط الافتراضي · يمكنك تعديله وحفظه ليُعمّم فوراً.'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setOfficialUrlDraft(officialWebUrl);
                      setUrlFeedback(null);
                      setIsEditingOfficialUrl((prev) => !prev);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Pencil className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEditingOfficialUrl ? 'إخفاء التعديل' : 'تعديل رابط الويب'}</span>
                  </button>

                  {hasCustomOfficialUrl && (
                    <button
                      type="button"
                      disabled={isSavingOfficialUrl}
                      onClick={() => void handleResetDefaultOfficialUrl()}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>استعادة الافتراضي</span>
                    </button>
                  )}
                </div>
              </div>

              {isEditingOfficialUrl && (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="url"
                      value={officialUrlDraft}
                      onChange={(e) => setOfficialUrlDraft(e.target.value)}
                      placeholder={APP_OFFICIAL_WEB_URL}
                      dir="ltr"
                      aria-label="رابط التطبيق ويب الرسمي المحدث"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums text-slate-900 dark:text-white text-left focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof window !== 'undefined' && window.location?.origin) {
                            setOfficialUrlDraft(window.location.origin.replace(/\/+$/, ''));
                          }
                        }}
                        className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                        title="التقاط عنوان المتصفح الحالي"
                      >
                        الرابط الحالي
                      </button>
                      <button
                        type="button"
                        disabled={isSavingOfficialUrl}
                        onClick={() => void handleSaveOfficialUrl()}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>{isSavingOfficialUrl ? 'جاري الحفظ...' : 'حفظ وتعميم'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {urlFeedback && (
                <p
                  className={`text-[11px] font-bold flex items-center gap-1.5 ${
                    urlFeedback.type === 'error'
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {urlFeedback.type === 'error' ? (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{urlFeedback.text}</span>
                </p>
              )}
            </div>
          )}

          {/* Mode Switcher: Quick Share (Home & Install only) vs Custom Section Deep-Link */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
            <button
              type="button"
              onClick={() => setLinkMode('quick')}
              className={`px-3 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                linkMode === 'quick'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Link className="w-3.5 h-3.5 shrink-0" />
              <span>رابط سريع (الرئيسية والتثبيت)</span>
            </button>
            <button
              type="button"
              onClick={() => setLinkMode('custom')}
              className={`px-3 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                linkMode === 'custom'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>تخصيص رابط قسم</span>
            </button>
          </div>

          {/* 1. Domain Toggle (Shared Production vs Dev Preview) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>نطاق الرابط المطلوب:</span>
            </span>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
              <button
                type="button"
                onClick={() => setSelectedEnv('shared')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  selectedEnv === 'shared'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                المعتمد للموظفين
              </button>
              <button
                type="button"
                onClick={() => setSelectedEnv('dev')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  selectedEnv === 'dev'
                    ? 'bg-slate-900 dark:bg-slate-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                رابط المعاينة والتطوير
              </button>
            </div>
          </div>

          {/* 2. Quick Mode Selector (Home vs Direct Install) OR Custom Destination Picker */}
          {linkMode === 'quick' ? (
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                اختر نوع الرابط السريع لإنشائه ومشاركته:
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setQuickLinkType('home')}
                  className={`p-3 rounded-xl border text-right transition-colors cursor-pointer flex items-start gap-2.5 ${
                    quickLinkType === 'home'
                      ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-500 text-slate-900 dark:text-white'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      quickLinkType === 'home'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    <Home className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      الشاشة الرئيسية المباشرة
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      دخول فوري لبوابة إنجاز عبر المتصفح دون معاملات إضافية
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setQuickLinkType('install')}
                  className={`p-3 rounded-xl border text-right transition-colors cursor-pointer flex items-start gap-2.5 ${
                    quickLinkType === 'install'
                      ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-500 text-slate-900 dark:text-white'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      quickLinkType === 'install'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    <DownloadCloud className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      رابط التثبيت للشاشة الرئيسية
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      يفتح نافذة إضافة الأيقونة للشاشة الرئيسية على الهاتف تلقائياً
                    </p>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>اختر الوجهة المباشرة للرابط:</span>
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeDest.shortLabel}
                  {activeDest.supportsStage ? ` · ${selectedStage}` : ''}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {APP_DEEP_LINK_DESTINATIONS.map((dest) => {
                  const isSelected = selectedTarget === dest.id;
                  return (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => setSelectedTarget(dest.id)}
                      className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap truncate ${
                        isSelected
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500'
                      }`}
                    >
                      {dest.shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Optional 4-stage refinement when destination supports stages */}
              {activeDest.supportsStage && (
                <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 ml-1">
                    تخصيص المرحلة:
                  </span>
                  {STAGE_ORDER.map((stg) => {
                    const isSelected = selectedStage === stg;
                    return (
                      <button
                        key={stg}
                        type="button"
                        onClick={() => setSelectedStage(stg)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        {stg === 'رياض أطفال' ? 'رياض الأطفال' : stg}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. Live Deep-Link URL Box + Quick Copy & Open */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-900 dark:text-white">
                {activeLinkTitle}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {selectedEnv === 'shared' ? 'معتمد للمشاركة' : 'معاينة التطوير'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {activeLinkDescription}
            </p>

            <div className="flex items-center gap-2 p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <input
                type="text"
                readOnly
                value={activeDeepLink}
                aria-label="الرابط المباشر للتطبيق"
                className="flex-1 bg-transparent text-xs font-mono tabular-nums text-slate-800 dark:text-slate-200 px-2 py-1 outline-none select-all truncate dir-ltr text-left"
              />
              <button
                type="button"
                onClick={handleCopyUrl}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  copiedUrl
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 4. Local QR Code Preview & PNG Export + WhatsApp Invitation Card */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-stretch">
            {/* QR Box (5 cols) */}
            <div className="sm:col-span-5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-between text-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <QrCode className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>رمز الاستجابة السريعة (QR)</span>
              </div>

              <div className="w-36 h-36 bg-white p-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`رمز QR لـ ${activeDest.label}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <QrCode className="w-10 h-10 text-slate-300" />
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleDownloadQrPng()}
                disabled={isDownloadingQr}
                className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {downloadedNotice ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>تم حفظ صورة PNG</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل صورة QR (PNG)</span>
                  </>
                )}
              </button>
            </div>

            {/* WhatsApp Invite Box (7 cols) */}
            <div className="sm:col-span-7 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>نص دعوة واتساب المنسق</span>
                  </span>
                  <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                    جاهز للإرسال الفوري
                  </span>
                </div>

                <textarea
                  readOnly
                  rows={5}
                  value={whatsappInviteText}
                  aria-label="نص رسالة الدعوة المنسقة للواتساب"
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed resize-none outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>تم نسخ الدعوة</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-emerald-600" />
                      <span>نسخ رسالة الدعوة</span>
                    </>
                  )}
                </button>

                <a
                  href={whatsappShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>إرسال عبر واتساب</span>
                </a>
              </div>
            </div>
          </div>

          {/* 5. Secondary Quick Actions Row */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-1 text-xs">
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-[11px]">
                يدعم فتح الوجهة مباشرة فور الدخول وإضافة التطبيق للشاشة الرئيسية (PWA)
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {supportsNativeShare && (
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-500 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>مشاركة النظام</span>
                </button>
              )}

              <a
                href={activeDeepLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-500 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>فتح الرابط</span>
              </a>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <span>العاصمة</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-slate-300">
              {APP_RELEASE_TAG}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onUpdateApp && (
              <button
                onClick={onUpdateApp}
                disabled={isUpdatingApp}
                type="button"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap disabled:opacity-65"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isUpdatingApp ? 'animate-spin' : ''}`} />
                <span>{isUpdatingApp ? 'جاري التحديث...' : 'تحديث التطبيق'}</span>
              </button>
            )}
            <button
              onClick={onClose}
              type="button"
              className="px-4 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer transition-colors whitespace-nowrap"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
