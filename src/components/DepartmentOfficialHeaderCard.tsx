/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Fingerprint,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  X,
  Download,
  Maximize2,
} from 'lucide-react';
import { TabType } from './Navigation.tsx';
import { useLanguage } from '../i18n/LanguageContext.tsx';

export const DEPARTMENT_OFFICIAL_LOGO_URL =
  '/assets/aistudio/73d18081-621d-4027-b121-0dd3be0a3df2_abc19a75.webp';

interface DepartmentOfficialHeaderCardProps {
  onNavigate: (tab: TabType) => void;
}

export const DepartmentOfficialHeaderCard: React.FC<DepartmentOfficialHeaderCardProps> = ({
  onNavigate,
}) => {
  const { isEn, t } = useLanguage();
  const [isLogoPreviewOpen, setIsLogoPreviewOpen] = useState(false);
  const DirectionalChevron = isEn ? ChevronRight : ChevronLeft;

  return (
    <>
      <section
        aria-label={t(
          'الترويسة الرسمية لقسم الإجازات والدوام بمنطقة العاصمة التعليمية',
          'Leaves & Attendance Department — Al-Asimah Educational District'
        )}
        className="relative rounded-2xl pro-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        {/* Subtle full-width theme-synced top hairline accent bar */}
        <div className="h-1 w-full theme-brand-gradient" aria-hidden="true" />

        <div className="p-4 sm:p-5 md:px-6 md:py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          {/* Institutional Identity with Official Department Emblem */}
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setIsLogoPreviewOpen(true)}
              className="group relative w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-2xl bg-[#0c1f30] border border-slate-200/90 dark:border-slate-700/80 ring-1 ring-emerald-500/20 shadow-md overflow-hidden shrink-0 cursor-pointer transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
              title={t('معاينة وتحميل شعار قسم الإجازات والدوام', 'Preview & download department logo')}
              aria-label={t('شعار قسم الإجازات والدوام — اضغط للمعاينة الكاملة', 'Leaves & Attendance Department logo — click to preview')}
            >
              <img
                src={DEPARTMENT_OFFICIAL_LOGO_URL}
                alt={t('شعار قسم الإجازات والدوام — منطقة العاصمة التعليمية', 'Leaves & Attendance Department Logo')}
                className="w-full h-full object-cover scale-[1.78] translate-y-[19%] -translate-x-[5%] pointer-events-none select-none"
                loading="eager"
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/25 transition-colors flex items-end justify-end p-1.5"
              >
                <span className="w-5 h-5 rounded-md bg-slate-950/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Maximize2 className="w-3 h-3" />
                </span>
              </span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>{t('العاصمة', 'Al-Asimah')}</span>
                <span aria-hidden="true">·</span>
                <span>{t('منظومة إنجاز', 'Injaz Platform')}</span>
              </div>

              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug mt-0.5 text-balance">
                {t('قسم الإجازات والدوام', 'Leaves & Attendance Department')}
              </h1>

              <p className="text-sm sm:text-base font-bold theme-brand-text mt-0.5 truncate">
                {t('منطقة العاصمة التعليمية', 'Al-Asimah Educational District')}
              </p>
            </div>
          </div>

          {/* Direct Department Shortcuts */}
          <div className="grid grid-cols-3 sm:flex sm:items-center gap-2 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="min-h-[44px] sm:min-h-[42px] px-3 sm:px-4 py-2.5 rounded-xl theme-brand-btn text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400 dark:focus-visible:ring-offset-slate-900"
            >
              <Fingerprint className="w-4 h-4 shrink-0" />
              <span>{t('البصمة والدوام', 'Attendance')}</span>
              <DirectionalChevron className="w-3.5 h-3.5 opacity-80 hidden sm:inline shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('leaves')}
              className="min-h-[44px] sm:min-h-[42px] px-3 sm:px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400 dark:focus-visible:ring-offset-slate-900"
            >
              <CalendarDays className="w-4 h-4 theme-brand-text shrink-0" />
              <span>{t('الإجازات', 'Leaves')}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="min-h-[44px] sm:min-h-[42px] px-3 sm:px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400 dark:focus-visible:ring-offset-slate-900"
            >
              <CalendarDays className="w-4 h-4 theme-brand-text shrink-0" />
              <span>{t('الرزنامة', 'Calendar')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Full High-Resolution Official Logo Preview Modal */}
      {isLogoPreviewOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setIsLogoPreviewOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t('الشعار الرسمي لقسم الإجازات والدوام', 'Official Leaves & Attendance Department Logo')}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {t('شعار قسم الإجازات والدوام', 'Leaves & Attendance Dept. Logo')}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {t('منطقة العاصمة التعليمية · منظومة إنجاز', 'Al-Asimah Educational District · Injaz')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsLogoPreviewOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                aria-label={t('إغلاق', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-[#0c1f30] flex items-center justify-center">
              <img
                src={DEPARTMENT_OFFICIAL_LOGO_URL}
                alt={t('الشعار الرسمي الكامل لقسم الإجازات والدوام', 'Full Official Leaves & Attendance Department Logo')}
                className="w-full max-w-[300px] aspect-square object-contain rounded-2xl"
              />
            </div>

            <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <a
                href={DEPARTMENT_OFFICIAL_LOGO_URL}
                download="leaves-attendance-department-logo.webp"
                className="flex-1 flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl theme-brand-btn text-xs font-bold transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{t('تحميل الشعار', 'Download Logo')}</span>
              </a>
              <button
                type="button"
                onClick={() => setIsLogoPreviewOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                {t('إغلاق', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
