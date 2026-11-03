/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { UserProfile, KuwaitPrayerTimeItem } from '../types.ts';
import { Moon, Sun, Smartphone, Monitor, UserCheck, ShieldCheck, LogOut, Crown, Briefcase, Pencil, Palette } from 'lucide-react';
import { isUserAdmin } from '../utils/storage.ts';

interface HeaderProps {
  activeUser: UserProfile;
  nextPrayer: KuwaitPrayerTimeItem;
  timeToNext: string;
  isDark: boolean;
  onToggleTheme: () => void;
  isDeviceFrame: boolean;
  onToggleDeviceFrame: () => void;
  onOpenUserSwitcher: () => void;
  onOpenBackup: () => void;
  onLogout: () => void;
  onNavigateServices?: () => void;
  activeTab?: string;
  onOpenEditProfile?: () => void;
  onOpenThemeCustomizer?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeUser,
  nextPrayer,
  timeToNext,
  isDark,
  onToggleTheme,
  isDeviceFrame,
  onToggleDeviceFrame,
  onOpenUserSwitcher,
  onOpenBackup,
  onLogout,
  onNavigateServices,
  activeTab,
  onOpenEditProfile,
  onOpenThemeCustomizer,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl theme-brand-gradient flex items-center justify-center text-white shadow-sm font-bold text-lg">
            إ
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                إنجـــاز
              </h1>
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                الكويت
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
              نظام مهام وإنجازات الموظف ونشرات القرارات
            </p>
          </div>
        </div>

        {/* Zone 2: Prayer Quick Ticker (Unboxed subtle metadata) */}
        <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-semibold text-slate-900 dark:text-white">أذان {nextPrayer.nameAr}:</span>
          <span className="font-mono tabular-nums">{nextPrayer.timeStr}</span>
          <span className="text-slate-400">·</span>
          <span className="text-emerald-600 dark:text-emerald-400 font-medium">متبقي {timeToNext}</span>
        </div>

        {/* Zone 3: Active User & Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Switch User Button with Admin Badge */}
          <button
            onClick={onOpenUserSwitcher}
            type="button"
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-xs ${
              isUserAdmin(activeUser)
                ? 'bg-amber-50/80 hover:bg-amber-100/90 dark:bg-amber-950/30 dark:hover:bg-amber-950/50 border-amber-300 dark:border-amber-700/60 text-slate-800 dark:text-slate-100 shadow-sm'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
            }`}
            title={isUserAdmin(activeUser) ? 'أحمد ناجي الحبيشي (مدير النظام - صلاحيات كاملة)' : 'تبديل الموظف أو تعديل الملف'}
          >
            <div className={`relative w-6 h-6 rounded-lg ${activeUser.avatarColor} text-white flex items-center justify-center font-bold text-xs shrink-0`}>
              {activeUser.name.charAt(0)}
              {isUserAdmin(activeUser) && (
                <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center text-[8px] font-black shadow-xs">
                  ★
                </span>
              )}
            </div>
            <div className="text-right hidden sm:block max-w-[140px]">
              <div className="flex items-center gap-1.5">
                <p className="font-bold truncate text-[11px] leading-tight text-slate-900 dark:text-slate-100">
                  {activeUser.name}
                </p>
                {isUserAdmin(activeUser) ? (
                  <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded text-[9px] font-black bg-amber-500 text-slate-950 leading-tight">
                    <Crown className="w-2.5 h-2.5" />
                    مدير
                  </span>
                ) : (
                  <span className="inline-flex items-center px-1 py-0.2 rounded text-[9px] font-medium bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 leading-tight">
                    موظف
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {activeUser.jobTitle}
              </p>
            </div>
            <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {/* Edit Active Profile: Name & Civil ID shortcut */}
          {onOpenEditProfile && (
            <button
              onClick={onOpenEditProfile}
              type="button"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 hover:border-emerald-300 dark:hover:border-emerald-700/60 transition-all cursor-pointer text-xs font-bold"
              title="تعديل اسم المستخدم والرقم المدني"
              aria-label="تعديل اسم المستخدم والرقم المدني"
            >
              <Pencil className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">تعديل</span>
            </button>
          )}

          {/* Services Margin Quick Shortcut */}
          {onNavigateServices && (
            <button
              onClick={onNavigateServices}
              type="button"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-xs font-bold ${
                activeTab === 'services'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
              }`}
              title="خانة الخدمات الإلكترونية والإدارية"
              aria-label="الخدمات"
            >
              <Briefcase className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>خدمات</span>
            </button>
          )}

          {/* Theme & Style Customizer (أكثر من شكل احترافي) */}
          {onOpenThemeCustomizer && (
            <button
              onClick={onOpenThemeCustomizer}
              type="button"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer text-xs font-bold shadow-2xs"
              title="تخصيص مظهر وشكل التطبيق (أشكال وأنماط احترافية)"
              aria-label="مظهر التطبيق الاحترافي"
            >
              <Palette className="w-3.5 h-3.5 theme-brand-text" />
              <span className="hidden sm:inline">المظهر</span>
            </button>
          )}

          {/* Toggle Device Frame (Mobile Phone Mockup vs Fluid Desktop) */}
          <button
            onClick={onToggleDeviceFrame}
            type="button"
            className="hidden lg:flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            title={isDeviceFrame ? 'عرض بالشاشة الكاملة' : 'معاينة وضع شاشة الهاتف (iPhone/Android)'}
            aria-label="تبديل وضع الهاتف"
          >
            {isDeviceFrame ? <Monitor className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
          </button>

          {/* Backup / Export */}
          <button
            onClick={onOpenBackup}
            type="button"
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            title="حفظ واسترجاع البيانات (ذاكرة المستخدم)"
            aria-label="الذاكرة والنسخ الاحتياطي"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </button>

          {/* Dark / Light Mode */}
          <button
            onClick={onToggleTheme}
            type="button"
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            title={isDark ? 'التحويل للوضع النهاري' : 'التحويل للوضع الليلي'}
            aria-label="الوضع الليلي"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>

          {/* Logout Button */}
          <button
            onClick={onLogout}
            type="button"
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors cursor-pointer"
            title="تسجيل الخروج والعودة لبوابة الدخول"
            aria-label="تسجيل الخروج"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
