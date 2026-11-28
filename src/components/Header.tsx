/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { UserProfile } from '../types.ts';
import { Moon, Sun, Smartphone, Monitor, UserCheck, ShieldCheck, LogOut, Crown, Pencil, Palette, Download, Globe, Fingerprint, RefreshCw, Lock, Bell, Scale, Bot, Sparkles, Building } from 'lucide-react';

import { isUserAdmin } from '../utils/storage.ts';
import { MinistryOfEducationLogo } from './MinistryOfEducationLogo.tsx';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface HeaderProps {
  activeUser: UserProfile;
  isDark: boolean;
  onToggleTheme: () => void;
  isDeviceFrame: boolean;
  onToggleDeviceFrame: () => void;
  onOpenUserSwitcher: () => void;
  onOpenBackup: () => void;
  onLogout?: () => void;
  activeTab?: string;
  onOpenEditProfile?: () => void;
  onOpenThemeCustomizer?: () => void;
  onOpenInstall?: () => void;
  onOpenShareLink?: () => void;
  onOpenAppIcon?: () => void;
  onRefreshApp?: () => void;
  isUpdatingApp?: boolean;
  usersCount?: number;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
  onOpenCopyright?: () => void;
  onOpenAiSupport?: () => void;
  onOpenSchoolsDbModal?: () => void;
}


export const Header: React.FC<HeaderProps> = ({
  activeUser,
  isDark,
  onToggleTheme,
  isDeviceFrame,
  onToggleDeviceFrame,
  onOpenUserSwitcher,
  onOpenBackup,
  onLogout,
  activeTab,
  onOpenEditProfile,
  onOpenThemeCustomizer,
  onOpenInstall,
  onOpenShareLink,
  onOpenAppIcon,
  onRefreshApp,
  isUpdatingApp = false,
  usersCount,
  onOpenNotifications,
  unreadNotificationsCount = 0,
  onOpenCopyright,
  onOpenAiSupport,
  onOpenSchoolsDbModal,
}) => {
  const { isInstalled, isDesktop } = usePWAInstall();

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark with Ministry of Education Emblem */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenAppIcon}
            className="p-0.5 rounded-xl bg-gradient-to-br from-amber-400 via-amber-300 to-amber-600 shadow-sm shrink-0 hover:scale-105 active:scale-95 transition-all cursor-pointer group"
            title="انقر لمعاينة وتحميل أيقونة وشعار إنجاز"
          >
            <img
              src="/assets/aistudio/______________50906eb8.jpeg"
              alt="شعار وأيقونة تطبيق إنجاز"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] object-cover"
            />
          </button>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white leading-tight">
                إنجـــاز
              </h1>
            </div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hidden sm:block">
              نظام متابعة مهام وإنجازات الموظف والمدارس
            </p>
          </div>
        </div>

        {/* Zone 3: Active User & Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Smart Executive Assistant Shortcut */}
          {onOpenAiSupport && (
            <button
              onClick={onOpenAiSupport}
              type="button"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border transition-colors cursor-pointer text-xs font-bold whitespace-nowrap shrink-0 ${
                activeTab === 'aiAssistant'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/80 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
              }`}
              title="قسم المساعد الذكي التنفيذي — مرتبط بالبصمة والمهام والمزامنة السحابية"
              aria-label="قسم المساعد الذكي"
            >
              <Bot className={`w-4 h-4 ${activeTab === 'aiAssistant' ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'}`} />
              <span className="hidden md:inline">المساعد الذكي</span>
            </button>
          )}

          {/* Notifications Center Bell with Pulsing Badge */}
          {onOpenNotifications && (
            <button
              onClick={onOpenNotifications}
              type="button"
              className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all cursor-pointer text-xs font-bold shadow-2xs group"
              title={`مركز الإشعارات والتنبيهات${unreadNotificationsCount > 0 ? ` (${unreadNotificationsCount} غير مقروء)` : ''}`}
              aria-label="مركز الإشعارات"
            >
              <div className="relative">
                <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[9.5px] font-black flex items-center justify-center shadow-xs animate-pulse">
                    {unreadNotificationsCount}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline">الإشعارات</span>
            </button>
          )}



          {/* Schools Database Numbers Quick Button */}
          {onOpenSchoolsDbModal && (
            <button
              onClick={onOpenSchoolsDbModal}
              type="button"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50/70 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 transition-all cursor-pointer text-xs font-bold shadow-2xs group"
              title="ملف أرقام القواعد المدرسية الرسمية (DB_No) مع بحث فوري"
              aria-label="أرقام القواعد المدرسية"
            >
              <Building className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform" />
              <span className="hidden md:inline">أرقام القواعد</span>
              <span className="text-[10px] bg-emerald-600 text-white font-mono px-1 py-0.2 rounded font-black">
                DB
              </span>
            </button>
          )}

          {/* Registered Users Count Quick Button (إجمالي المسجلين بالتطبيق - فقط لمدير النظام) */}

          {usersCount !== undefined && isUserAdmin(activeUser) && (
            <button
              onClick={onOpenUserSwitcher}
              type="button"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50/90 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 transition-all cursor-pointer text-xs font-bold shadow-2xs group"
              title="انقر لمعرفة وعرض جميع المستخدمين المسجلين في التطبيق وأسمائهم وصلاحياتهم (خاص بمدير النظام)"
              aria-label="المسجلون في التطبيق"
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform" />
              <span className="hidden sm:inline">المسجلون:</span>
              <span className="font-mono bg-emerald-600 text-white px-1.5 py-0.2 rounded-md text-[11px] font-black">
                {usersCount}
              </span>
            </button>
          )}

          {/* Switch User Button with Admin Badge (الموظف العادي يفتح تعديل ملفه فقط) */}
          <button
            onClick={isUserAdmin(activeUser) ? onOpenUserSwitcher : onOpenEditProfile}
            type="button"
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-xs ${
              isUserAdmin(activeUser)
                ? 'bg-amber-50/80 hover:bg-amber-100/90 dark:bg-amber-950/30 dark:hover:bg-amber-950/50 border-amber-300 dark:border-amber-700/60 text-slate-800 dark:text-slate-100 shadow-sm'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
            }`}
            title={isUserAdmin(activeUser) ? 'مدير النظام (إدارة المستخدمين والصلاحيات)' : 'تعديل الملف الشخصي'}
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
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-black bg-amber-500 text-slate-950 leading-tight">
                    <Crown className="w-2.5 h-2.5" />
                    مدير النظام
                  </span>
                ) : activeUser.isAuthorizedByAdmin ? (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 leading-tight">
                    <ShieldCheck className="w-2.5 h-2.5 text-emerald-600" />
                    مفوض
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-medium bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 leading-tight">
                    <Lock className="w-2.5 h-2.5 text-amber-500" />
                    غير مفوض
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {activeUser.jobTitle}
                </p>
              </div>
            </div>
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

          {/* Save & Install App (Mobile PWA only) */}
          {onOpenInstall && !isInstalled && !isDesktop && (
            <button
              onClick={onOpenInstall}
              type="button"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 transition-colors cursor-pointer text-xs font-bold shadow-2xs whitespace-nowrap shrink-0"
              title="حفظ وتثبيت التطبيق على هاتفك"
              aria-label="حفظ التطبيق"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">حفظ التطبيق</span>
            </button>
          )}

          {/* Update / Refresh App to latest version */}
          {onRefreshApp && (
            <button
              onClick={onRefreshApp}
              disabled={isUpdatingApp}
              type="button"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-teal-300 dark:border-teal-700/60 bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/40 dark:hover:bg-teal-950/70 text-teal-800 dark:text-teal-300 transition-colors cursor-pointer text-xs font-bold shadow-2xs group whitespace-nowrap shrink-0 disabled:opacity-65"
              title="فحص التحديث ومسح الكاش ومزامنة التطبيق إلى أحدث نسخة"
              aria-label="تحديث التطبيق"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-teal-600 dark:text-teal-400 transition-transform duration-500 ${
                  isUpdatingApp ? 'animate-spin' : 'group-hover:rotate-180'
                }`}
              />
              <span className="hidden sm:inline">
                {isUpdatingApp ? 'جاري التحديث...' : 'تحديث التطبيق'}
              </span>
            </button>
          )}

          {/* Share Official Web Link */}
          {onOpenShareLink && (
            <button
              onClick={onOpenShareLink}
              type="button"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/80 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-950/70 text-blue-800 dark:text-blue-300 transition-colors cursor-pointer text-xs font-bold shadow-2xs whitespace-nowrap shrink-0"
              title="عرض ونسخ رابط التطبيق ويب الرسمي والمشاركة عبر واتساب"
              aria-label="رابط الويب الرسمي للتطبيق"
            >
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span className="hidden sm:inline">رابط الويب</span>
            </button>
          )}

          {/* Official Copyright & Legal Documentation Button */}
          {onOpenCopyright && (
            <button
              onClick={onOpenCopyright}
              type="button"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer text-xs font-bold shadow-2xs group"
              title="عرض وثيقة حفظ حقوق الملكية الفكرية ورخصة الاستخدام الرسمية"
              aria-label="حقوق المنظومة"
            >
              <Scale className="w-3.5 h-3.5 text-amber-500 group-hover:scale-110 transition-transform" />
              <span className="hidden xl:inline">حقوق التطبيق 📜</span>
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

          {/* Logout Button (shown only when auth gate is enabled) */}
          {onLogout && (
            <button
              onClick={onLogout}
              type="button"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-900/70 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 transition-all cursor-pointer text-xs font-black shadow-2xs group"
              title="تسجيل الخروج من الحساب والعودة لبوابة الدخول"
              aria-label="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4 text-rose-600 dark:text-rose-400 group-hover:scale-110 transition-transform" />
              <span className="hidden sm:inline font-bold">تسجيل الخروج</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
