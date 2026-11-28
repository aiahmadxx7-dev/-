/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { UserProfile } from '../types.ts';
import { X, Printer, Download, Award, ShieldCheck, Sparkles } from 'lucide-react';
import { getKuwaitGregorianDate, getKuwaitHijriDate } from '../utils/kuwaitDates.ts';
import { MinistryOfEducationLogo } from './MinistryOfEducationLogo.tsx';

interface CertificateViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUser: UserProfile;
}

export const CertificateViewModal: React.FC<CertificateViewModalProps> = ({
  isOpen,
  onClose,
  activeUser,
}) => {
  if (!isOpen) return null;

  const today = new Date();
  const gregorianStr = getKuwaitGregorianDate(today);
  const hijriStr = getKuwaitHijriDate(today);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Controls */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              شهادة التميز والتقدير الوظيفي الرقمية
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 hover:bg-slate-100 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              طباعة الشهادة
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Certificate Display Paper Canvas */}
        <div className="p-6 bg-slate-100 dark:bg-slate-950 flex justify-center overflow-auto max-h-[75vh]">
          <div className="relative w-full max-w-xl aspect-[4/3] rounded-2xl overflow-hidden shadow-2xl border-4 border-amber-500/40 bg-amber-50 text-slate-900 flex flex-col justify-between p-6 sm:p-8 select-none">
            {/* Background Image Texture */}
            <img
              src="/employee_achievement_cert_1793636435186.jpg"
              alt="إطار شهادة التقدير والتفوق"
              className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none"
              referrerPolicy="no-referrer"
            />

            {/* Certificate Header with Ministry Emblem */}
            <div className="relative text-center space-y-1">
              <div className="flex justify-center mb-1">
                <div className="p-0.5 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 shadow-md">
                  <img
                    src="/assets/aistudio/______________50906eb8.jpeg"
                    alt="شعار العاصمة - إنجاز"
                    className="w-12 h-12 rounded-[14px] object-cover block"
                  />
                </div>
              </div>
              <p className="text-[11px] tracking-widest text-amber-900 font-bold uppercase">
                العاصمة
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-amber-950 font-serif pt-0.5">
                شهادة شكر وتقدير
              </h2>
              <p className="text-[11px] text-amber-800 font-medium">
                تمنح هذه الشهادة المعتمدة تقديراً للجهود الاستثنائية والإنجاز المتميز إلى
              </p>
            </div>

            {/* Recipient Box */}
            <div className="relative text-center my-auto py-2">
              <div className="inline-block px-6 py-2 rounded-xl bg-white/70 backdrop-blur-sm border border-amber-300 shadow-sm">
                <p className="text-xl sm:text-2xl font-black text-slate-900 font-serif tracking-wide">
                  {activeUser.name}
                </p>
                <p className="text-xs text-amber-900 font-medium mt-1">
                  {activeUser.jobTitle}
                </p>
                <p className="text-[11px] text-slate-500">
                  {activeUser.department} · الرقم المدني: {activeUser.civilId || activeUser.employeeNumber}
                </p>
              </div>

              <p className="text-xs text-slate-700 max-w-md mx-auto mt-3 leading-relaxed">
                تقديراً لإخلاصه في أداء مهام العمل اليومية وتحقيقه إنجازات نوعية ساهمت في سرعة إنجاز المعاملات ورفع مؤشرات الأداء الوظيفي في العاصمة.
              </p>
            </div>

            {/* Signatures & Seal Footer */}
            <div className="relative flex items-end justify-between pt-4 border-t border-amber-900/20 text-xs">
              <div className="text-right">
                <p className="text-[10px] text-slate-500">التاريخ:</p>
                <p className="font-mono font-bold text-slate-800 text-[11px]">{gregorianStr}</p>
                <p className="text-[10px] text-slate-500">{hijriStr}</p>
              </div>

              {/* Official Gold Seal Badge */}
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-amber-600 via-yellow-500 to-amber-700 flex items-center justify-center text-white shadow-md border-2 border-white">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <span className="text-[9px] font-bold text-amber-900 mt-0.5">معتمد رسمياً</span>
              </div>

              <div className="text-left">
                <p className="text-[10px] text-slate-500">الاعتماد والتوقيع:</p>
                <p className="font-bold text-slate-800 text-xs">لجنة تقييم الكفاءة والتميز</p>
                <p className="text-[10px] text-slate-500">قطاع الشؤون الإدارية</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
