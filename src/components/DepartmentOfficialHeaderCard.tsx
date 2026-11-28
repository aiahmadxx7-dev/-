/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Landmark, Fingerprint, CalendarDays, ChevronLeft } from 'lucide-react';
import { TabType } from './Navigation.tsx';

interface DepartmentOfficialHeaderCardProps {
  onNavigate: (tab: TabType) => void;
}

export const DepartmentOfficialHeaderCard: React.FC<DepartmentOfficialHeaderCardProps> = ({
  onNavigate,
}) => {
  return (
    <section
      aria-label="الترويسة الرسمية لقسم الإجازات والدوام بمنطقة العاصمة التعليمية"
      className="relative rounded-2xl pro-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
    >
      {/* Subtle full-width theme-synced top hairline accent bar */}
      <div className="h-1 w-full theme-brand-gradient" aria-hidden="true" />

      <div className="p-4 sm:p-5 md:px-6 md:py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Right Zone: Official Institutional Identity */}
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl theme-brand-gradient text-white flex items-center justify-center shrink-0 shadow-xs"
            aria-hidden="true"
          >
            <Landmark className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>العاصمة</span>
              <span aria-hidden="true">·</span>
              <span>منظومة إنجاز</span>
            </div>

            <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug mt-0.5 text-balance">
              قسم الإجازات والدوام
            </h1>

            <p className="text-sm sm:text-base font-bold theme-brand-text mt-0.5 truncate">
              منطقة العاصمة التعليمية
            </p>
          </div>
        </div>

        {/* Left Zone: Direct Department Shortcuts (Attendance & Leaves) */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="min-h-[44px] sm:min-h-[42px] px-4 py-2.5 rounded-xl theme-brand-btn text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400 dark:focus-visible:ring-offset-slate-900"
          >
            <Fingerprint className="w-4 h-4 shrink-0" />
            <span>البصمة والدوام</span>
            <ChevronLeft className="w-3.5 h-3.5 opacity-80 hidden sm:inline shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('leaves')}
            className="min-h-[44px] sm:min-h-[42px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400 dark:focus-visible:ring-offset-slate-900"
          >
            <CalendarDays className="w-4 h-4 theme-brand-text shrink-0" />
            <span>الإجازات</span>
            <ChevronLeft className="w-3.5 h-3.5 text-slate-400 hidden sm:inline shrink-0" />
          </button>
        </div>
      </div>
    </section>
  );
};
