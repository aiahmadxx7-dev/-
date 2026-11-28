/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ShieldCheck, Scale, Award, ExternalLink, Sparkles } from 'lucide-react';
import { APP_RELEASE_TAG } from '../utils/appVersion.ts';

interface AppFooterProps {
  onOpenCopyright: () => void;
  onOpenPrivacy?: () => void;
  className?: string;
}

export const AppFooter: React.FC<AppFooterProps> = ({
  onOpenCopyright,
  onOpenPrivacy,
  className = '',
}) => {
  return (
    <footer
      className={`mt-auto border-t border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md text-slate-600 dark:text-slate-400 py-3.5 px-4 text-xs transition-colors ${className}`}
    >
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-2.5 text-center md:text-right">
        {/* Left: Ministry & Copyright Notice */}
        <div className="flex items-center gap-2 flex-wrap justify-center md:justify-start">
          <div className="w-5 h-5 rounded-md bg-emerald-600/10 dark:bg-emerald-400/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <span className="font-bold text-slate-800 dark:text-slate-200">
            جميع الحقوق محفوظة © 2024 - 2026
          </span>
          <span className="hidden sm:inline text-slate-400">·</span>
          <span className="font-medium text-slate-700 dark:text-slate-300">
            العاصمة
          </span>
          <span className="hidden sm:inline text-slate-400">|</span>
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
            منظومة إنجـــاز المعتمدة
          </span>
          <span className="hidden sm:inline text-slate-400">·</span>
          <span className="font-bold text-slate-800 dark:text-slate-200">
            تم عمل التطبيق من قبل احمد الحبيشي
          </span>
        </div>

        {/* Right: Privacy, Copyright Details Button & Legal Badge */}
        <div className="flex items-center gap-2 flex-wrap justify-center md:justify-end text-[11px]">
          <span className="hidden lg:inline-flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500 font-mono">
            قانون حقوق المؤلف (75/2019)
          </span>

          {onOpenPrivacy ? (
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-bold transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
              title="عرض سياسة الخصوصية وحماية البيانات"
            >
              <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>سياسة الخصوصية</span>
            </button>
          ) : (
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-bold transition-all flex items-center gap-1 shadow-2xs"
            >
              <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>سياسة الخصوصية</span>
            </a>
          )}

          <button
            type="button"
            onClick={onOpenCopyright}
            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/60 font-bold transition-all cursor-pointer flex items-center gap-1 shadow-2xs hover:scale-105 active:scale-95"
            title="عرض وثيقة حفظ حقوق الملكية الفكرية والترخيص الرسمي"
          >
            <Scale className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            <span>وثيقة حفظ الحقوق والملكية 📜</span>
          </button>

          <span className="font-mono tabular-nums text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-500 border border-slate-200 dark:border-slate-700">
            {APP_RELEASE_TAG}
          </span>
        </div>
      </div>
    </footer>
  );
};
