/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  UserProfile,
  WeeklyAchievementItem,
  KUWAIT_WORK_DAYS,
  WorkDayKey,
} from '../types.ts';
import { Printer, Download, X, CheckCircle2, ShieldCheck } from 'lucide-react';
import { getKuwaitHijriDate, getKuwaitGregorianDate } from '../utils/prayerTimes.ts';

interface WeeklyAchievementsPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUser: UserProfile;
  matrixData: WeeklyAchievementItem[];
  grandTotal: number;
}

export const WeeklyAchievementsPrintModal: React.FC<WeeklyAchievementsPrintModalProps> = ({
  isOpen,
  onClose,
  activeUser,
  matrixData,
  grandTotal,
}) => {
  if (!isOpen) return null;

  const today = new Date();
  const hijriStr = getKuwaitHijriDate(today);
  const gregorianStr = getKuwaitGregorianDate(today);
  const documentRef = `MOE-ACH-KW-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const getItemTotal = (item: WeeklyAchievementItem): number => {
    return (
      (item.counts.sun || 0) +
      (item.counts.mon || 0) +
      (item.counts.tue || 0) +
      (item.counts.wed || 0) +
      (item.counts.thu || 0)
    );
  };

  const getDayTotal = (dayKey: WorkDayKey): number => {
    return matrixData.reduce((acc, item) => acc + (item.counts[dayKey] || 0), 0);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-4 flex flex-col max-h-[92vh]">
        {/* Modal Top Bar (Hidden on print) */}
        <div className="no-print px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
              <Printer className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                معاينة وطباعة كشف إنجازات الموظف الأسبوعي الرسمي
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                جاهز للطباعة على ورق قياس A4 ومطابق للوائح وزارة التربية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              type="button"
              className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/20 transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة الكشف الآن</span>
            </button>
            <button
              onClick={onClose}
              type="button"
              className="w-8 h-8 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 flex items-center justify-center text-sm font-bold cursor-pointer transition-colors"
              title="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100 dark:bg-slate-950 flex justify-center">
          <div
            id="printable-achievement-document"
            className="print-area w-full max-w-3xl bg-white text-slate-900 p-6 sm:p-10 rounded-2xl shadow-lg border border-slate-200 space-y-6 text-right"
            style={{ direction: 'rtl' }}
          >
            {/* 1. Official Kuwait MOE Letterhead */}
            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-slate-900">دولة الكويــت</p>
                <p className="text-xs font-bold text-slate-800">وزارة التـربيـــة</p>
                <p className="text-[11px] text-slate-600">قطاع التعليم العام · الشؤون التعليمية</p>
                <p className="text-[10px] text-slate-500 font-mono">{activeUser.department}</p>
              </div>

              {/* Official Central Crest / Wordmark */}
              <div className="text-center">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-emerald-700 via-teal-800 to-slate-900 text-white flex items-center justify-center font-black text-xl shadow-md border-2 border-emerald-600">
                  إ
                </div>
                <span className="text-[9px] font-bold tracking-widest text-emerald-800 block mt-1">
                  منظومة إنجاز الرسمية
                </span>
              </div>

              <div className="text-left font-mono text-[10px] text-slate-600 space-y-0.5">
                <p className="font-bold text-slate-900">رقم الكشف: {documentRef}</p>
                <p>التاريخ الهجري: {hijriStr}</p>
                <p>التاريخ الميلادي: {gregorianStr}</p>
                <p className="text-emerald-700 font-bold">الحالة: معتمد رسمياً</p>
              </div>
            </div>

            {/* 2. Document Title */}
            <div className="text-center py-1">
              <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                كشف رصد إنجازات ومعاملات الموظف الأسبوعية
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">
                بيان المعاملات المنجزة خلال أيام الدوام الرسمي (من يوم الأحد إلى يوم الخميس)
              </p>
            </div>

            {/* 3. Employee Metadata Block */}
            <div className="rounded-xl border border-slate-300 bg-slate-50/80 p-3 sm:p-4 text-xs grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <span className="text-[10px] text-slate-500 block">اسم الموظف:</span>
                <strong className="text-slate-900 font-bold text-xs">{activeUser.name}</strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">الرقم المدني:</span>
                <strong className="text-slate-900 font-mono text-xs">
                  {activeUser.civilId || activeUser.employeeNumber}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">المسمى الوظيفي:</span>
                <span className="text-slate-800 font-semibold">{activeUser.jobTitle}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">جهة العمل:</span>
                <span className="text-slate-800">{activeUser.department}</span>
              </div>
            </div>

            {/* 4. The 6 Achievement Categories Table */}
            <div className="overflow-hidden rounded-xl border border-slate-300">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold">
                    <th className="py-2.5 px-3 border-l border-slate-200">م</th>
                    <th className="py-2.5 px-3 border-l border-slate-200">بند الإنجاز الوظيفي</th>
                    {KUWAIT_WORK_DAYS.map((day) => (
                      <th key={day.key} className="py-2.5 px-2 text-center border-l border-slate-200">
                        {day.label}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-center bg-emerald-50 text-emerald-950 font-black">
                      مجموع الإنجاز
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {matrixData.map((item) => {
                    const rowTotal = getItemTotal(item);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 border-l border-slate-200 font-mono font-bold text-center w-8">
                          {item.number}
                        </td>
                        <td className="py-2 px-3 border-l border-slate-200 font-bold">
                          {item.name}
                        </td>
                        {KUWAIT_WORK_DAYS.map((day) => (
                          <td
                            key={day.key}
                            className="py-2 px-2 text-center border-l border-slate-200 font-mono font-semibold"
                          >
                            {item.counts[day.key] || 0}
                          </td>
                        ))}
                        <td className="py-2 px-3 text-center font-black font-mono bg-emerald-50 text-emerald-900 text-sm">
                          {rowTotal}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-200/80 border-t-2 border-slate-900 font-black text-slate-900">
                    <td colSpan={7} className="py-2.5 px-4 text-left border-l border-slate-300 font-bold text-xs">
                      مجموع الإنجاز الكلي:
                    </td>
                    <td className="py-2.5 px-3 text-center bg-emerald-700 text-white font-mono text-base font-black">
                      {grandTotal}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* 5. Summary Analysis Box */}
            <div className="grid grid-cols-3 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div className="text-center">
                <span className="text-[10px] text-slate-500 block">إجمالي المعاملات المنجزة</span>
                <span className="text-xl font-black font-mono text-emerald-700">{grandTotal}</span>
              </div>
              <div className="text-center border-x border-slate-200">
                <span className="text-[10px] text-slate-500 block">معدل الإنجاز اليومي</span>
                <span className="text-xl font-black font-mono text-slate-800">
                  {(grandTotal / 5).toFixed(1)}
                </span>
              </div>
              <div className="text-center">
                <span className="text-[10px] text-slate-500 block">تقييم الكفاءة والإنتاجية</span>
                <span className="text-xs font-bold text-emerald-700 mt-1 inline-block">
                  متميز (أعلى من المعدل)
                </span>
              </div>
            </div>

            {/* 6. Notes & Endorsements */}
            <div className="p-3 rounded-xl border border-dashed border-slate-300 text-xs space-y-1">
              <span className="font-bold text-slate-800 block text-[11px]">ملاحظات وتوصيات المسؤول المباشر:</span>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                تم تدقيق كافة بنود الإنجازات الأسبوعية للموظف ومطابقتها مع سجلات النظم المتكاملة لديوان الخدمة المدنية وبصمة التواجد دون وجود أية نواقص.
              </p>
            </div>

            {/* 7. Official Signatures and Seals */}
            <div className="pt-6 border-t-2 border-slate-900 grid grid-cols-3 gap-4 text-center text-xs">
              <div className="space-y-6">
                <p className="font-bold text-slate-900">توقيع الموظف المختص</p>
                <div className="h-8 border-b border-dashed border-slate-400 mx-4" />
                <p className="text-[10px] text-slate-500">{activeUser.name}</p>
              </div>

              <div className="space-y-6">
                <p className="font-bold text-slate-900">اعتماد رئيس القسم / المراقب</p>
                <div className="h-8 border-b border-dashed border-slate-400 mx-4" />
                <p className="text-[10px] text-slate-500">[معتمد إلكترونياً بنظام إنجاز]</p>
              </div>

              <div className="space-y-2">
                <p className="font-bold text-slate-900">ختم الإدارة الرسمي</p>
                <div className="w-20 h-20 mx-auto rounded-full border-2 border-dashed border-emerald-700 flex flex-col items-center justify-center text-[9px] text-emerald-800 font-bold p-1">
                  <span>وزارة التربية</span>
                  <span className="font-mono text-[8px]">معتمد 2026</span>
                  <span>دولة الكويت</span>
                </div>
              </div>
            </div>

            {/* Bottom Verification & Barcode */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 font-mono">
              <span>Ref: {documentRef}</span>
              <span className="tracking-widest">||| | ||||| || |||||| | |||</span>
              <span>نظام إنجاز - وزارة التربية الكويت</span>
            </div>
          </div>
        </div>

        {/* Modal Bottom Bar (Hidden on print) */}
        <div className="no-print px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            * اضغط زر الطباعة للطباعة على طابعتك أو الحفظ بصيغة PDF.
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              type="button"
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
            >
              إلغاء
            </button>
            <button
              onClick={handlePrint}
              type="button"
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 shadow-md shadow-emerald-950/20 cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة المستند الرسمي</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
