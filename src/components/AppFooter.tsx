/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ShieldCheck, Scale, LifeBuoy } from 'lucide-react';
import { APP_RELEASE_TAG } from '../utils/appVersion.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';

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
  const { t } = useLanguage();

  return (
    <footer
      className={`mt-auto border-t border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 py-4 px-4 sm:px-6 text-xs transition-colors ${className}`}
    >
      <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-center md:text-start">
        {/* Institutional Copyright & Attribution */}
        <div className="flex items-center gap-2 flex-wrap justify-center md:justify-start leading-relaxed">
          <ShieldCheck className="w-4 h-4 theme-brand-text shrink-0" />
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {t('جميع الحقوق محفوظة © 2024 - 2026', 'All Rights Reserved © 2024 - 2026')}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span>{t('العاصمة', 'Al-Asimah')}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {t('منظومة إنجـــاز', 'Injaz Platform')}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span>{t('إعداد وتطوير: أحمد الحبيشي', 'Developed by: Ahmad Al-Hubaishi')}</span>
        </div>

        {/* Quiet Legal Actions & Release Tag */}
        <div className="flex items-center gap-3 flex-wrap justify-center md:justify-end text-xs">
          {onOpenPrivacy ? (
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              title={t('عرض سياسة الخصوصية وحماية البيانات', 'View Privacy Policy & Data Protection')}
            >
              <ShieldCheck className="w-3.5 h-3.5 theme-brand-text" />
              <span>{t('سياسة الخصوصية', 'Privacy Policy')}</span>
            </button>
          ) : (
            <a
              href="/privacy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 theme-brand-text" />
              <span>{t('سياسة الخصوصية', 'Privacy Policy')}</span>
            </a>
          )}

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>

          <a
            href="/support.html"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap"
            title={t('مركز الدعم الفني والمساعدة', 'Technical Support & Help Center')}
          >
            <LifeBuoy className="w-3.5 h-3.5 theme-brand-text" />
            <span>{t('الدعم الفني', 'Support')}</span>
          </a>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>

          <button
            type="button"
            onClick={onOpenCopyright}
            className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            title={t('عرض وثيقة حفظ حقوق الملكية الفكرية', 'View Intellectual Property Rights Document')}
          >
            <Scale className="w-3.5 h-3.5 theme-brand-text" />
            <span>{t('وثيقة حفظ الحقوق', 'Copyright Notice')}</span>
          </button>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>

          <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500">
            {APP_RELEASE_TAG}
          </span>
        </div>
      </div>
    </footer>
  );
};
