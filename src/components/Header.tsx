/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { UserProfile } from '../types.ts';
import {
  Moon,
  Sun,
  SunMoon,
  Smartphone,
  Monitor,
  UserCheck,
  ShieldCheck,
  LogOut,
  LogIn,
  Crown,
  Pencil,
  Palette,
  Download,
  Globe,
  RefreshCw,
  Bell,
  Scale,
  Bot,
  Building,
  Eye,
  Search,
  FileBarChart2,
  Languages,
  LayoutGrid,
  ChevronDown,
  SlidersHorizontal,
} from 'lucide-react';

import { isUserAdmin, isPublicGuestUser } from '../utils/storage.ts';
import { ColorSchemeMode } from '../utils/theme.ts';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';

interface HeaderProps {
  activeUser: UserProfile;
  isDark: boolean;
  colorScheme?: ColorSchemeMode;
  onToggleTheme: () => void;
  isDeviceFrame: boolean;
  onToggleDeviceFrame: () => void;
  onOpenUserSwitcher: () => void;
  onOpenBackup: () => void;
  onLogout?: () => void;
  onOpenLogin?: () => void;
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
  onOpenUsersAnalytics?: () => void;
  onlineViewersCount?: number;
  onOpenGlobalSearch?: () => void;
  onOpenMonthlyReport?: () => void;
  onOpenOnboarding?: () => void;
}

const TAB_TITLES: Record<string, { ar: string; en: string }> = {
  home: { ar: 'الرئيسية', en: 'Home' },
  attendance: { ar: 'البصمة والدوام', en: 'Attendance & Shifts' },
  teacherAttendance: { ar: 'بصمة المعلمين', en: 'Teachers Attendance' },
  lessonPrep: { ar: 'تحضير الدروس الذكي', en: 'Smart Lesson Prep' },
  overtime: { ar: 'الأعمال الإضافية', en: 'Overtime Days' },
  leaves: { ar: 'دليل الإجازات', en: 'Leaves Guide' },
  calendar: { ar: 'الرزنامة والتقويم الدراسي', en: 'Academic Calendar' },
  tasks: { ar: 'المهام اليومية', en: 'Daily Tasks' },
  achievements: { ar: 'سجل الإنجازات', en: 'Achievements Log' },
  archive: { ar: 'أرشيف المستندات', en: 'Document Archive' },
  aiAssistant: { ar: 'المساعد الذكي', en: 'AI Assistant' },
  services: { ar: 'الخدمات الإدارية', en: 'Admin Services' },
  circulars: { ar: 'النشرات والقرارات', en: 'Circulars & Decrees' },
  suggestions: { ar: 'الاقتراحات والاستفسارات', en: 'Suggestions & Inquiries' },
};

export const Header: React.FC<HeaderProps> = ({
  activeUser,
  isDark,
  colorScheme = 'system',
  onToggleTheme,
  isDeviceFrame,
  onToggleDeviceFrame,
  onOpenUserSwitcher,
  onOpenBackup,
  onLogout,
  onOpenLogin,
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
  onOpenUsersAnalytics,
  onlineViewersCount = 0,
  onOpenGlobalSearch,
  onOpenMonthlyReport,
  onOpenOnboarding,
}) => {
  const { isEn, toggleLang, t } = useLanguage();
  const { isInstalled } = usePWAInstall();
  const [openMenu, setOpenMenu] = useState<'none' | 'tools' | 'account'>('none');
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const isGuestVisitor = isPublicGuestUser(activeUser);
  const adminUser = isUserAdmin(activeUser);
  const tabEntry = (activeTab && TAB_TITLES[activeTab]) || TAB_TITLES.home;
  const currentTabTitle = isEn ? tabEntry.en : tabEntry.ar;

  // Close popovers on outside click or Escape key
  useEffect(() => {
    if (openMenu === 'none') return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target as Node)) {
        setOpenMenu('none');
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu('none');
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const roleLabel = adminUser
    ? t('مدير النظام', 'System Admin')
    : isGuestVisitor
    ? t('زائر عام', 'Guest')
    : activeUser.isAuthorizedByAdmin
    ? t('مفوض إداري', 'Delegated')
    : t('موظف', 'Staff');

  const shortRoleLabel = adminUser
    ? t('مدير', 'Admin')
    : isGuestVisitor
    ? t('عام', 'Guest')
    : activeUser.isAuthorizedByAdmin
    ? t('مفوض', 'Delegated')
    : t('موظف', 'Staff');

  const iconBtnClass =
    'flex items-center justify-center w-9 h-9 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/90 dark:hover:bg-slate-800/90 transition-colors cursor-pointer shrink-0';

  const menuItemClass =
    'w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer text-start';

  const runAndClose = (fn?: () => void) => {
    setOpenMenu('none');
    fn?.();
  };

  return (
    <header className="sticky top-0 z-30 h-[60px] sm:h-[64px] app-design-header border-b pt-safe transition-colors">
      <div className="max-w-[1440px] h-full mx-auto px-3 sm:px-5 lg:px-7 flex items-center justify-between gap-3 sm:gap-5">
        {/* Zone 1: Brand Wordmark + Contextual Section */}
        <div className="flex items-center gap-2.5 shrink-0 min-w-0">
          <button
            type="button"
            onClick={onOpenAppIcon}
            className="w-9 h-9 rounded-xl overflow-hidden border border-slate-200/90 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0 hover:opacity-90 active:scale-95 transition-all cursor-pointer"
            title={t('معاينة وتحميل شعار التطبيق', 'Preview & download app logo')}
            aria-label={t('شعار تطبيق إنجاز', 'Injaz app logo')}
          >
            <img
              src="/assets/optimized/header-logo-128.webp"
              alt={t('شعار تطبيق إنجاز', 'Injaz app logo')}
              width={36}
              height={36}
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-base sm:text-[17px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-none whitespace-nowrap">
              {t('إنجـــاز', 'Injaz')}
            </h1>
            <span
              aria-hidden="true"
              className="hidden sm:inline-block h-4 w-px bg-slate-200 dark:bg-slate-700 shrink-0"
            />
            <span className="hidden sm:inline text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap truncate max-w-[170px] lg:max-w-[220px]">
              {currentTabTitle}
            </span>
          </div>
        </div>

        {/* Zone 2: Centered Quick Search Bar (Desktop & Tablet) */}
        {onOpenGlobalSearch && (
          <div className="hidden md:flex flex-1 justify-center max-w-md mx-auto min-w-0">
            <button
              onClick={onOpenGlobalSearch}
              type="button"
              className="w-full flex items-center justify-between gap-3 h-9 px-3.5 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/90 hover:bg-slate-100/90 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer text-xs"
              title={t('بحث شامل سريع في جميع الأقسام واللوائح (Ctrl+K)', 'Quick global search (Ctrl+K)')}
              aria-label={t('بحث شامل سريع', 'Global search')}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Search className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                <span className="truncate font-medium">
                  {t('بحث شامل في المهام والنشرات واللوائح...', 'Search tasks, circulars, records...')}
                </span>
              </span>
              <kbd className="px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[10px] font-semibold text-slate-400 shrink-0">
                ⌘K
              </kbd>
            </button>
          </div>
        )}

        {/* Zone 3: Essential Controls + Organized Tools Menu + Primary Action + Account */}
        <div ref={menuContainerRef} className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Mobile Search Trigger */}
          {onOpenGlobalSearch && (
            <button
              onClick={onOpenGlobalSearch}
              type="button"
              className={`md:hidden ${iconBtnClass}`}
              title={t('بحث شامل سريع', 'Quick search')}
              aria-label={t('بحث شامل سريع', 'Quick search')}
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {/* Notifications Bell */}
          {onOpenNotifications && (
            <button
              onClick={onOpenNotifications}
              type="button"
              className={`relative ${iconBtnClass}`}
              title={
                unreadNotificationsCount > 0
                  ? t(
                      `مركز الإشعارات (${unreadNotificationsCount} غير مقروء)`,
                      `Notifications (${unreadNotificationsCount} unread)`
                    )
                  : t('مركز الإشعارات', 'Notifications')
              }
              aria-label={t('مركز الإشعارات', 'Notifications')}
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1 end-1 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold font-mono tabular-nums flex items-center justify-center leading-none">
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </span>
              )}
            </button>
          )}

          {/* Language Switcher (AR / EN) */}
          <button
            onClick={toggleLang}
            type="button"
            className="flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white/80 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-100 transition-colors cursor-pointer text-xs font-extrabold whitespace-nowrap shrink-0"
            title={isEn ? 'التبديل إلى اللغة العربية' : 'Switch to English'}
            aria-label={isEn ? 'Switch language to Arabic' : 'Switch language to English'}
          >
            <Languages className="w-3.5 h-3.5 theme-brand-text shrink-0" />
            <span>{isEn ? 'عربي' : 'EN'}</span>
          </button>

          {/* Light / Dark / Auto Toggle */}
          <button
            onClick={onToggleTheme}
            type="button"
            className={iconBtnClass}
            title={
              colorScheme === 'system'
                ? t(
                    `الوضع التلقائي حسب النظام (${isDark ? 'داكن' : 'نهاري'})`,
                    `System Theme (${isDark ? 'Dark' : 'Light'})`
                  )
                : colorScheme === 'dark'
                ? t('الوضع الداكن — اضغط للتبديل', 'Dark Mode — Click to switch')
                : t('الوضع النهاري — اضغط للتبديل', 'Light Mode — Click to switch')
            }
            aria-label={t('تبديل الإضاءة', 'Toggle color scheme')}
          >
            {colorScheme === 'system' ? (
              <SunMoon className="w-4 h-4 theme-brand-text" />
            ) : isDark ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          {/* Organized Workspace & System Tools Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((prev) => (prev === 'tools' ? 'none' : 'tools'))}
              className={`flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl border transition-colors cursor-pointer text-xs font-bold whitespace-nowrap shrink-0 ${
                openMenu === 'tools'
                  ? 'border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'border-slate-200/90 dark:border-slate-700/80 bg-white/80 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
              title={t('الأدوات السريعة وإعدادات التطبيق', 'Quick tools & app settings')}
              aria-expanded={openMenu === 'tools'}
              aria-haspopup="menu"
            >
              <LayoutGrid className="w-3.5 h-3.5 theme-brand-text shrink-0" />
              <span className="hidden lg:inline">{t('الأدوات', 'Tools')}</span>
              {adminUser && onlineViewersCount > 0 && (
                <span className="hidden sm:inline font-mono tabular-nums text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                  {onlineViewersCount}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                  openMenu === 'tools' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openMenu === 'tools' && (
              <div
                role="menu"
                className="absolute end-0 mt-2 w-72 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-2 space-y-2 z-50"
              >
                {/* Admin Analytics Highlight Row (Admin Only) */}
                {adminUser && onOpenUsersAnalytics && (
                  <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenUsersAnalytics)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 hover:bg-amber-100/80 dark:hover:bg-amber-900/50 transition-colors cursor-pointer text-start"
                    >
                      <span className="flex items-center gap-2 text-xs font-extrabold">
                        <Crown className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>{t('المشاهدون والمسجلون', 'Viewers & Users')}</span>
                      </span>
                      <span className="flex items-center gap-1.5 font-mono tabular-nums text-[11px] font-bold">
                        {usersCount !== undefined && <span>{usersCount}</span>}
                        {onlineViewersCount > 0 && (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            · {onlineViewersCount} {t('متصل', 'live')}
                          </span>
                        )}
                      </span>
                    </button>
                  </div>
                )}

                {/* Workspace Tools Section */}
                <div className="space-y-0.5">
                  <p className="px-3 pt-1 pb-1 text-[10.5px] font-bold text-slate-400 dark:text-slate-500">
                    {t('أدوات العمل السريعة', 'Workspace Tools')}
                  </p>

                  {onOpenMonthlyReport && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenMonthlyReport)}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2.5">
                        <FileBarChart2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{t('التقرير الشهري الشامل', 'Monthly Executive Report')}</span>
                      </span>
                    </button>
                  )}

                  {onOpenAiSupport && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenAiSupport)}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2.5">
                        <Bot className="w-4 h-4 theme-brand-text shrink-0" />
                        <span>{t('المساعد الذكي التنفيذي', 'Executive AI Assistant')}</span>
                      </span>
                    </button>
                  )}

                  {onOpenSchoolsDbModal && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenSchoolsDbModal)}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2.5">
                        <Building className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span>{t('أرقام القواعد المدرسية', 'School Database Codes')}</span>
                      </span>
                    </button>
                  )}

                  {adminUser && usersCount !== undefined && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenUserSwitcher)}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2.5">
                        <UserCheck className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span>{t('إدارة المستخدمين المسجلين', 'Manage Registered Users')}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        {usersCount}
                      </span>
                    </button>
                  )}
                </div>

                {/* System & Display Controls Section */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-0.5">
                  <p className="px-3 pb-1 text-[10.5px] font-bold text-slate-400 dark:text-slate-500">
                    {t('التطبيق والمظهر', 'App & Preferences')}
                  </p>

                  {onOpenOnboarding && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenOnboarding)}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2.5">
                        <SlidersHorizontal className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{t('الإعداد السريع (3 خطوات)', 'Quick Setup (3 Steps)')}</span>
                      </span>
                    </button>
                  )}

                  {onOpenThemeCustomizer && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenThemeCustomizer)}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2.5">
                        <Palette className="w-4 h-4 theme-brand-text shrink-0" />
                        <span>{t('تخصيص المظهر والألوان', 'Appearance & Themes')}</span>
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => runAndClose(onOpenBackup)}
                    className={menuItemClass}
                  >
                    <span className="flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>{t('النسخ الاحتياطي والذاكرة', 'Backup & Storage')}</span>
                    </span>
                  </button>

                  {onRefreshApp && (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isUpdatingApp}
                      onClick={() => runAndClose(onRefreshApp)}
                      className={`${menuItemClass} disabled:opacity-60`}
                    >
                      <span className="flex items-center gap-2.5">
                        <RefreshCw
                          className={`w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 ${
                            isUpdatingApp ? 'animate-spin' : ''
                          }`}
                        />
                        <span>
                          {isUpdatingApp
                            ? t('جاري فحص التحديثات...', 'Checking for updates...')
                            : t('تحديث التطبيق لأحدث نسخة', 'Check for Updates')}
                        </span>
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => runAndClose(onToggleDeviceFrame)}
                    className={`hidden lg:flex ${menuItemClass}`}
                  >
                    <span className="flex items-center gap-2.5">
                      {isDeviceFrame ? (
                        <Monitor className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Smartphone className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                      )}
                      <span>
                        {isDeviceFrame
                          ? t('العودة للوضع الطبيعي', 'Return to Desktop View')
                          : t('معاينة وضعية الهاتف', 'Mobile Frame Preview')}
                      </span>
                    </span>
                  </button>

                  {onOpenInstall && !isInstalled && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenInstall)}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2.5">
                        <Download className="w-4 h-4 theme-brand-text shrink-0" />
                        <span>{t('تثبيت التطبيق على الجهاز', 'Install App on Device')}</span>
                      </span>
                    </button>
                  )}

                  {onOpenCopyright && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenCopyright)}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2.5">
                        <Scale className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span>{t('حقوق الملكية الفكرية', 'Intellectual Property')}</span>
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Single Primary Accent Action: Direct Share Link */}
          {onOpenShareLink && (
            <button
              onClick={onOpenShareLink}
              type="button"
              className="hidden sm:flex items-center gap-1.5 h-9 px-3.5 rounded-xl theme-brand-btn text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              title={t('نسخ ومشاركة الرابط المباشر للتطبيق', 'Copy & share direct app link')}
              aria-label={t('رابط مباشر للتطبيق', 'Share Link')}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>{t('رابط مباشر', 'Share Link')}</span>
            </button>
          )}

          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-5 w-px bg-slate-200 dark:bg-slate-800 shrink-0"
          />

          {/* Account Menu Trigger & Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((prev) => (prev === 'account' ? 'none' : 'account'))}
              className={`flex items-center gap-2 h-9 px-2 rounded-xl border transition-colors cursor-pointer text-xs whitespace-nowrap shrink-0 ${
                openMenu === 'account'
                  ? 'border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-800'
                  : 'border-slate-200/90 dark:border-slate-700/80 bg-white/90 hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800'
              }`}
              aria-expanded={openMenu === 'account'}
              aria-haspopup="menu"
              title={activeUser.name}
            >
              <div
                className={`w-6 h-6 rounded-lg ${activeUser.avatarColor} text-white flex items-center justify-center font-bold text-[11px] shrink-0`}
              >
                {activeUser.name.charAt(0)}
              </div>
              <div className="text-start hidden xl:flex items-center gap-1.5 max-w-[155px]">
                <span className="font-bold truncate text-xs text-slate-900 dark:text-slate-100">
                  {activeUser.name}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {shortRoleLabel}
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 shrink-0 ${
                  openMenu === 'account' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openMenu === 'account' && (
              <div
                role="menu"
                className="absolute end-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-2 space-y-1.5 z-50"
              >
                {/* User Identity Summary */}
                <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-0.5">
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {activeUser.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {roleLabel}
                    {activeUser.civilId || activeUser.employeeNumber ? (
                      <span className="font-mono tabular-nums">
                        {' '}
                        · {activeUser.civilId || activeUser.employeeNumber}
                      </span>
                    ) : null}
                  </p>
                </div>

                {/* Account Actions */}
                <div className="space-y-0.5 pt-0.5">
                  {onOpenEditProfile && !isGuestVisitor && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenEditProfile)}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2.5">
                        <Pencil className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span>{t('تعديل الملف الشخصي', 'Edit Profile')}</span>
                      </span>
                    </button>
                  )}

                  {adminUser && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenUserSwitcher)}
                      className={menuItemClass}
                    >
                      <span className="flex items-center gap-2.5">
                        <Eye className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span>{t('تبديل وإدارة الحسابات', 'Switch & Manage Accounts')}</span>
                      </span>
                    </button>
                  )}

                  {onOpenShareLink && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenShareLink)}
                      className={`sm:hidden ${menuItemClass}`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Globe className="w-4 h-4 theme-brand-text shrink-0" />
                        <span>{t('رابط مباشر للتطبيق', 'Share Direct Link')}</span>
                      </span>
                    </button>
                  )}
                </div>

                {/* Sign In / Sign Out Footer */}
                <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800">
                  {isGuestVisitor ? (
                    onOpenLogin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => runAndClose(onOpenLogin)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold theme-brand-text hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <LogIn className="w-4 h-4 shrink-0" />
                        <span>{t('تسجيل الدخول لحفظ البيانات', 'Sign In to Sync Data')}</span>
                      </button>
                    )
                  ) : (
                    onLogout && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => runAndClose(onLogout)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 shrink-0" />
                        <span>{t('تسجيل الخروج', 'Sign Out')}</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
