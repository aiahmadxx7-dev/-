/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, ZoomIn, ZoomOut, Clock, ImageOff } from 'lucide-react';
import {
  STAGE_FLEXIBLE_CIRCULAR_IMAGE_URL,
  STAGE_FLEXIBLE_GRACE_CONFIGS,
} from '../utils/flexibleWorkHours.ts';
import { SchoolStageType } from '../types.ts';

interface StageFlexibleCircularModalProps {
  onClose: () => void;
  highlightedStage?: SchoolStageType;
}

const MODAL_STAGE_ORDER: SchoolStageType[] = ['رياض أطفال', 'ابتدائي', 'متوسط', 'ثانوي'];

export const StageFlexibleCircularModal: React.FC<StageFlexibleCircularModalProps> = ({
  onClose,
  highlightedStage,
}) => {
  const [zoomed, setZoomed] = useState<boolean>(false);
  const [imgError, setImgError] = useState<boolean>(false);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stage-circular-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <Clock className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h3 id="stage-circular-modal-title" className="text-sm font-bold truncate">
                تعميم الدوام المرن لجميع المراحل التعليمية الأربع
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                فترات السماح لبداية ونهاية الدوام المعتمدة · العاصمة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!imgError && (
              <button
                type="button"
                onClick={() => setZoomed((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                <span>{zoomed ? 'تصغير' : 'تكبير الصورة'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المعاينة"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Official Infographic Image */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-auto flex items-center justify-center p-2">
            {!imgError ? (
              <img
                src={STAGE_FLEXIBLE_CIRCULAR_IMAGE_URL}
                alt="تعميم الدوام المرن لجميع المراحل التعليمية الأربع: رياض الأطفال والابتدائي والمتوسط والثانوي"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className={`rounded-lg object-contain transition-transform duration-200 ${
                  zoomed ? 'w-full max-w-none scale-110 origin-top' : 'max-h-[430px] w-auto'
                }`}
              />
            ) : (
              <div className="py-10 px-6 text-center space-y-2 text-slate-500 dark:text-slate-400">
                <ImageOff className="w-8 h-8 mx-auto text-slate-400" />
                <p className="text-xs font-bold">تعذر عرض الصورة — البيانات الرقمية متوفرة في الجدول أدناه</p>
              </div>
            )}
          </div>

          {/* Exact Tabular Summary Extracted From Circular */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="py-2.5 px-3 whitespace-nowrap">المرحلة التعليمية</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">فترة السماح لبداية الدوام</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">فترة السماح لنهاية الدوام</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">بصمة التواجد (+2:01)</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">مدة البقاء الفعلية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {MODAL_STAGE_ORDER.map((stg) => {
                  const cfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stg];
                  const isHighlighted = highlightedStage === stg;
                  return (
                    <tr
                      key={stg}
                      className={
                        isHighlighted
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }
                    >
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {cfg.shortTitle}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        من {cfg.graceStartMin12Ar} إلى {cfg.graceStartMax12Ar}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                        من {cfg.graceEndMin12Ar} إلى {cfg.graceEndMax12Ar}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {cfg.presenceSpanAr}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {cfg.workDurationLabelAr}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
