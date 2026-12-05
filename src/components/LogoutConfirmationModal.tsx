/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { LogOut, X, ShieldAlert } from 'lucide-react';
import { UserProfile } from '../types.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';

interface LogoutConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmLogout: () => void;
  activeUser: UserProfile | null;
}

export const LogoutConfirmationModal: React.FC<LogoutConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirmLogout,
  activeUser,
}) => {
  const { t } = useLanguage();

  if (!isOpen || !activeUser) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-4 flex flex-col">
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-rose-50/80 dark:bg-rose-950/30 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rose-600 text-white flex items-center justify-center font-bold shadow-md shadow-rose-950/20 shrink-0">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                {t('تأكيد تسجيل الخروج', 'Confirm Sign Out')}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('نظام إنجاز العاصمة', 'Injaz Al-Asimah Platform')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer transition-colors"
            title={t('إلغاء', 'Cancel')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl ${activeUser.avatarColor || 'bg-emerald-600'} text-white flex items-center justify-center font-black text-sm shrink-0 shadow-sm`}
            >
              {activeUser.name.charAt(0)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {t('الحساب المسجل حالياً:', 'Currently signed in as:')}
              </p>
              <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                {activeUser.name}
              </h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                {activeUser.civilId || activeUser.employeeNumber} · {activeUser.jobTitle}
              </p>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5 leading-relaxed">
              <p className="font-bold">
                {t(
                  'هل أنت متأكد من رغبتك في تسجيل الخروج؟',
                  'Are you sure you want to sign out?'
                )}
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300 font-normal">
                {t(
                  'سيتم إنهاء جلستك النشطة والعودة إلى شاشة تسجيل الدخول. ستبقى كافة سجلات البصمة والمهام محفوظة بأمان في النظام.',
                  'Your active session will end and return to the sign-in screen. All attendance logs and tasks remain safely saved.'
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Actions Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors cursor-pointer"
          >
            {t('إلغاء والعودة', 'Cancel')}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirmLogout();
              onClose();
            }}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-700 hover:from-rose-500 hover:to-red-600 text-white font-black text-xs flex items-center gap-1.5 shadow-md shadow-rose-950/20 active:scale-95 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('تأكيد تسجيل الخروج', 'Confirm Sign Out')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
