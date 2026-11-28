/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ShieldCheck,
  X,
  FileText,
  Printer,
  Copy,
  Check,
  Building2,
  Scale,
  Lock,
  Sparkles,
  Award,
  Globe,
  Share2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { MinistryOfEducationLogo } from './MinistryOfEducationLogo.tsx';
import { APP_RELEASE_TAG } from '../utils/appVersion.ts';

interface CopyrightModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CopyrightModal: React.FC<CopyrightModalProps> = ({ isOpen, onClose }) => {
  const [isCopied, setIsCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'rights' | 'license' | 'privacy'>('rights');

  if (!isOpen) return null;

  const copyrightNoticeText = `وثيقة حفظ حقوق الملكية الفكرية ورخصة الاستخدام الرسمية
منظومة إنجاز الإدارية والتعليمية - العاصمة
--------------------------------------------------
رقم التوثيق والاعتماد: KW-MOE-CR-2026-INJAZ-8492
تاريخ الإصدار والاعتماد: 2024 - 2026م
الجهة المالكة لكافة الحقوق: العاصمة
إعداد وتطوير: تم عمل التطبيق من قبل احمد الحبيشي
الحماية القانونية: مسجلة ومحمية بموجب القانون الكويتي رقم (75) لسنة 2019 بشأن حقوق المؤلف والحقوق المجاورة، واللوائح الإدارية والتنظيمية لديوان الخدمة المدنية.

جميع حقوق الطبع والنشر والتطوير البرمجي والتصميم وقواعد البيانات محفوظة © 2024 - 2026 العاصمة.`;

  const handleCopyNotice = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(copyrightNoticeText);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    }
  };

  const handlePrintCertificate = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Top Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-emerald-50 via-teal-50 to-slate-50 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-md shadow-emerald-950/20 shrink-0">
              <Scale className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  وثيقة حفظ حقوق الملكية الفكرية والتطبيق
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700">
                  معتمد رسمياً 🇰🇼
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                العاصمة | رخصة التشغيل والحماية القانونية
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer transition-colors"
            title="إغلاق"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 p-2 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700/60 text-xs font-bold text-slate-600 dark:text-slate-300">
          <button
            type="button"
            onClick={() => setActiveTab('rights')}
            className={`flex-1 py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'rights'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs font-black'
                : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>بيان حفظ الحقوق</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('license')}
            className={`flex-1 py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'license'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs font-black'
                : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Scale className="w-4 h-4 text-emerald-600" />
            <span>رخصة الاستخدام الحكومي</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            className={`flex-1 py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'privacy'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs font-black'
                : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Lock className="w-4 h-4 text-emerald-600" />
            <span>سرية وأمان البيانات</span>
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-right flex-1">
          {/* Official Emblem & Registration Card */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1 flex items-center justify-center shadow-xs">
                <img
                  src="/assets/aistudio/______________50906eb8.jpeg"
                  alt="شعار إنجاز"
                  className="w-full h-full object-cover rounded-xl"
                />
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  منظومة إنجـــاز الإدارية والتعليمية
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  نظام إدارة المهام، الدوام المرن، والقرارات الرسمية · تم عمل التطبيق من قبل احمد الحبيشي
                </p>
                <div className="flex items-center gap-2 mt-1 text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                  <span>رمز التوثيق: KW-MOE-CR-2026-INJAZ-8492</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end text-left sm:text-right shrink-0">
              <span className="text-[10px] text-slate-400 font-bold">جهة الإصدار والاعتماد:</span>
              <span className="text-xs font-black text-slate-900 dark:text-white">
                العاصمة
              </span>
              <span className="text-[10px] text-slate-500 font-mono tabular-nums">
                الإصدار: {APP_RELEASE_TAG} · 2026
              </span>
            </div>
          </div>

          {/* TAB 1: Rights Statement */}
          {activeTab === 'rights' && (
            <div className="space-y-3.5">
              <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                <div className="flex items-center gap-2 font-black text-xs text-emerald-900 dark:text-emerald-200">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <span>إشعار حفظ حقوق الملكية الفكرية الرسمي:</span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                  كافة حقوق الطبع والنشر، والتطوير البرمجي، والتصاميم، والعلامات، والشفرات المصدرية، وقواعد البيانات الخاصة بتطبيق ومنظومة <strong>«إنجـــاز»</strong> محفوظة بالكامل لصالح <strong>العاصمة © 2024 - 2026</strong>.
                </p>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1">
                  <h5 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>المادة 1: سند الحماية القانونية</span>
                  </h5>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    يتمتع هذا التطبيق ومحتواه الرقمي بالحماية القانونية الكاملة بموجب <strong>القانون الكويتي رقم (75) لسنة 2019</strong> بشأن حقوق المؤلف والحقوق المجاورة، والاتفاقيات الدولية المنضمة إليها العاصمة لحماية الملكية الفكرية وبراءات البرمجيات.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1">
                  <h5 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>المادة 2: حظر النسخ وإعادة النشر</span>
                  </h5>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    يُحظر منعاً باتاً نسخ، أو تعديل، أو إعادة هندسة أو بيع أو تأجير أي جزء من هذا التطبيق أو تصاميمه أو رموزه البرمجية، أو استخدامه لأغراض تجارية دون الحصول على موافقة خطية صريحة ومسبقة من العاصمة.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1">
                  <h5 className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>المادة 3: الهوية والشعارات المعتمدة</span>
                  </h5>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    اسم «إنجاز» وشعار العاصمة والختم الرقمي المستخدم بالوثائق هي علامات رسمية محمية يُعاقب القانون على تزويرها أو تقليدها أو استخدامها خارج المنظومة.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Government Usage License */}
          {activeTab === 'license' && (
            <div className="space-y-3 text-xs leading-relaxed">
              <div className="p-3.5 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
                <h5 className="font-black text-blue-900 dark:text-blue-200 mb-1 flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-blue-600" />
                  <span>نطاق الترخيص الإداري للمنظومة</span>
                </h5>
                <p className="text-slate-700 dark:text-slate-200">
                  تم ترخيص هذه المنظومة للاستخدام الإداري والمهني لكافة منتسبي العاصمة:
                </p>
              </div>

              <ul className="space-y-2 text-slate-700 dark:text-slate-300 pr-4 list-disc marker:text-emerald-600">
                <li>
                  <strong>العاملون بديوان عام الوزارة</strong>: لمتابعة القرارات والنشرات الوزارية وتطبيق جداول الدوام المرن المعتمدة.
                </li>
                <li>
                  <strong>المناطق التعليمية الست</strong>: (العاصمة، حولي، الفروانية، الأحمدي، مبارك الكبير، الجهراء) لتنسيق ومتابعة الخطط الإدارية والميدانية.
                </li>
                <li>
                  <strong>الهيئات التعليمية والإدارية بالمدارس</strong>: لتنظيم المهام المدرسية، النصاب الأسبوعي، وإثبات الحضور والحصص.
                </li>
                <li>
                  <strong>الاستخدام الفردي المصرح به</strong>: يلتزم كل مستخدم بالحفاظ على سرية حسابه ورقم المرور الخاص به وعدم تمكين غير المصرح لهم من النفاذ للنظام.
                </li>
              </ul>
            </div>
          )}

          {/* TAB 3: Data Privacy & Security */}
          {activeTab === 'privacy' && (
            <div className="space-y-3 text-xs leading-relaxed">
              <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center gap-2 font-black text-slate-900 dark:text-white">
                  <Lock className="w-4 h-4 text-emerald-600" />
                  <span>سياسة الخصوصية وأمن وسرية المعلومات</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  تلتزم منظومة إنجاز بأعلى معايير حماية البيانات وسرية السجلات الوظيفية وفق توجيهات ديوان الخدمة المدنية وقوانين المعاملات الإلكترونية الكويتية:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <h6 className="font-bold text-slate-900 dark:text-white mb-1">
                    🔒 تشفير البيانات المحلي
                  </h6>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    تُحفظ سجلات الحضور والمهام والأرقام المدنية بصيغ مشفرة داخل المتصفح وجهاز المستخدم بأمان تام.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <h6 className="font-bold text-slate-900 dark:text-white mb-1">
                    🛡️ سرية سجلات البصمة
                  </h6>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    لا يتم مشاركة بصمة الحضور أو الانصراف أو مواقيت الدوام المرن مع أي جهات خارجية غير مصرح بها.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <h6 className="font-bold text-slate-900 dark:text-white mb-1">
                    📑 سلامة الوثائق المعتمدة
                  </h6>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    كافة التعاميم والنشرات الوزارية المحفوظة هي وثائق رسمية صادرة ومصدقة بختم العاصمة.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <h6 className="font-bold text-slate-900 dark:text-white mb-1">
                    💾 النسخ الاحتياطي المستقل
                  </h6>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    يحق للمستخدم تصدير واسترجاع نسخة احتياطية مشفرة لملفه المهني في أي وقت دون وسيط.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Bottom Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>توثيق رسمي مسجل © 2024 - 2026 العاصمة</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleCopyNotice}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="نسخ نص بيان حقوق التطبيق للحافظة"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{isCopied ? 'تم النسخ!' : 'نسخ بيان الحقوق'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintCertificate}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white text-xs font-black flex items-center gap-1.5 shadow-md shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer"
              title="طباعة وثيقة حفظ الحقوق الرسمية"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة الوثيقة 🖨️</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
