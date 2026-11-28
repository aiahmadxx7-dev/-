/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Lock,
  Database,
  Trash2,
  Mail,
  ExternalLink,
  Copy,
  Check,
  Info,
} from 'lucide-react';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ isOpen, onClose }) => {
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!isOpen) return null;

  const privacyUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/privacy` : '/privacy';

  const handleCopyPrivacyUrl = async () => {
    try {
      await navigator.clipboard.writeText(privacyUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // Fallback ignored if clipboard is restricted
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col text-right"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-l from-emerald-600/10 via-white to-white dark:from-emerald-500/10 dark:via-slate-900 dark:to-slate-900 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                سياسة الخصوصية وحماية البيانات
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                منظومة إنجاز — العاصمة · معتمدة لمتجري Google Play و Apple App Store
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Public Store URL Bar */}
        <div className="px-5 py-3 bg-emerald-50/80 dark:bg-emerald-950/30 border-b border-emerald-200/70 dark:border-emerald-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              رابط صفحة سياسة الخصوصية العام (للصقه في Google Play و App Store):
            </p>
            <p className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate" dir="ltr">
              {privacyUrl}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyPrivacyUrl}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUrl ? 'تم النسخ' : 'نسخ الرابط'}</span>
            </button>
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>فتح الصفحة</span>
            </a>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
            <p className="text-xs sm:text-sm">
              <strong>توضيح مهم:</strong> تطبيق <strong>منظومة إنجاز — العاصمة</strong> (تطوير
              أحمد الحبيشي) هو أداة تنظيمية وإنتاجية مستقلة لمساعدة الموظفين والمعلمين على متابعة
              ساعات الدوام المرن والعادي وحساب الإجازات والمهام اليومية، ولا يمثل أي جهة حكومية
              رسمية.
            </p>
          </div>

          <section className="space-y-1.5">
            <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>1. البيانات التي يتم جمعها</span>
            </h3>
            <ul className="list-disc pr-5 space-y-1 text-xs sm:text-sm">
              <li>
                <strong>بيانات الحساب:</strong> الاسم والبريد الإلكتروني (عند الدخول عبر Google)
                وبيانات القسم أو المسمى الوظيفي التي يدخلها المستخدم اختيارياً.
              </li>
              <li>
                <strong>السجلات التشغيلية:</strong> أوقات الحضور والانصراف، المهام اليومية،
                الإنجازات، وحسابات الإجازات التي يسجلها المستخدم بنفسه.
              </li>
              <li>
                <strong>أذونات اختيارية:</strong> الإشعارات المحلية للتنبيه بمواعيد الدوام،
                والميكروفون عند تفعيل المساعد الصوتي فقط، ويمكن إيقافها في أي وقت.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>2. الحماية والتخزين وعدم بيع البيانات</span>
            </h3>
            <p className="text-xs sm:text-sm">
              تُشفر جميع البيانات أثناء النقل عبر HTTPS/TLS وتُحفظ بشكل آمن عبر Google Firebase
              والتخزين المحلي لجهازك. لا نبيع أو نؤجر أو نشارك بياناتك الشخصية مع أي جهات
              إعلانية أو أطراف ثالثة.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>3. حذف الحساب والبيانات</span>
            </h3>
            <p className="text-xs sm:text-sm">
              يمكنك حذف حسابك وجميع بياناتك السحابية والمحلية فوراً من داخل التطبيق عبر{' '}
              <strong>الملف الشخصي ← حذف الحساب والبيانات نهائياً</strong>، أو عبر مراسلتنا على
              البريد الإلكتروني التالي (خلال 7 أيام عمل كحد أقصى):
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono">
              <Mail className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <a
                href="mailto:aiahmadxx7@gmail.com"
                className="text-emerald-700 dark:text-emerald-400 font-bold hover:underline"
              >
                aiahmadxx7@gmail.com
              </a>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/60 shrink-0">
          <span className="text-[11px] text-slate-500">آخر تحديث: نوفمبر 2026</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
