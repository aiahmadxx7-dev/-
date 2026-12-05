/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useCallback, Suspense } from 'react';
import {
  UserProfile,
  Task,
  Achievement,
  Circular,
  AppNotification,
  PresenceAttendanceRecord,
  WorkPunchType,
  AppUserStatsSummary,
  AppUserAdminAnalytics,
} from '../types.ts';
import { TabType } from './Navigation.tsx';
import {
  CheckCircle2,
  Circle,
  Clock,
  Award,
  FileText,
  Plus,
  ChevronLeft,
  ChevronRight,
  Shield,
  Users,
  Lock,
  GraduationCap,
  Bell,
  Fingerprint,
  ExternalLink,
  Image,
  BarChart3,
  RefreshCw,
  Link as LinkIcon,
  Copy,
  Check,
  QrCode,
  Download,
  MessageCircle,
  ListTodo,
} from 'lucide-react';

import {
  getKuwaitHijriDate,
  getKuwaitGregorianDate,
} from '../utils/kuwaitDates.ts';
import {
  isUserAdmin,
  isUserDelegated,
} from '../utils/storage.ts';
import {
  fetchPublicUsersStats,
  fetchAdminUsersAnalytics,
  computeLocalUserAnalytics,
} from '../lib/cloudSync.ts';
import { NotificationsTicker } from './NotificationsTicker.tsx';
import { DepartmentOfficialHeaderCard } from './DepartmentOfficialHeaderCard.tsx';
import { WelcomeHero } from './WelcomeHero.tsx';
import { AfternoonWeatherCard } from './AfternoonWeatherCard.tsx';
import { useKuwaitWeather } from '../hooks/useKuwaitWeather.ts';
import { useLanguage, translateDomainTerm } from '../i18n/LanguageContext.tsx';
import {
  AppDeepLinkTarget,
  QuickShareLinkType,
  buildQuickShareWebLink,
  buildQuickWhatsAppShareMessage,
  buildWhatsAppShareHref,
  downloadBrandedQrPng,
  downloadWrappedLinkCoverPng,
  useOfficialWebUrl,
} from '../utils/appLinks.ts';
import { APP_RELEASE_TAG } from '../utils/appVersion.ts';

const ImageLightboxModal = React.lazy(() =>
  import('./ImageLightboxModal.tsx').then((m) => ({ default: m.ImageLightboxModal }))
);
const UsersAnalyticsModal = React.lazy(() =>
  import('./UsersAnalyticsModal.tsx').then((m) => ({ default: m.UsersAnalyticsModal }))
);

interface HomeViewProps {
  activeUser: UserProfile;
  tasks: Task[];
  achievements: Achievement[];
  circulars: Circular[];
  onNavigate: (tab: TabType) => void;
  onOpenTaskModal: () => void;
  onOpenCircularModal: () => void;
  onToggleTaskStatus?: (taskId: string) => void;
  onSelectCircular: (circular: Circular) => void;
  onOpenCertificate: () => void;
  users?: UserProfile[];
  onOpenUserSwitcher?: () => void;
  notifications?: AppNotification[];
  onOpenNotifications?: () => void;
  onMarkNotificationAsRead?: (id: string) => void;
  onOpenPresenceModal?: (
    punchType?: WorkPunchType,
    initialTab?: 'verify' | 'manual' | 'calculator' | 'settings'
  ) => void;
  todayPresenceRecord?: PresenceAttendanceRecord | null;
  todayPunches?: {
    checkIn: PresenceAttendanceRecord | null;
    presence: PresenceAttendanceRecord | null;
    checkOut: PresenceAttendanceRecord | null;
  };
  shiftGender?: 'female' | 'male';
  onLogout?: () => void;
  onOpenAiSupport?: () => void;
  onOpenSchoolsDirectory?: () => void;
  onOpenSchoolsDbModal?: () => void;
  onOpenManualCheckIn?: () => void;
  onOpenShareLink?: (target?: AppDeepLinkTarget, mode?: 'quick' | 'custom') => void;
  onUpdateApp?: () => void;
  isUpdatingApp?: boolean;
}

type HomeFeedTab = 'circulars' | 'notifications' | 'tasks';
type HomeCircularFilter = 'all' | 'bulletins' | 'decrees' | 'admin' | 'important';
type HomeNotifFilter = 'all' | 'unread' | 'circulars' | 'tasks';

export const HomeView: React.FC<HomeViewProps> = ({
  activeUser,
  tasks,
  achievements,
  circulars,
  onNavigate,
  onOpenTaskModal,
  onOpenCircularModal,
  onToggleTaskStatus,
  onSelectCircular,
  onOpenCertificate,
  users = [],
  onOpenUserSwitcher,
  notifications = [],
  onOpenNotifications,
  onMarkNotificationAsRead,
  onOpenPresenceModal,
  onLogout,
  onOpenAiSupport,
  onOpenSchoolsDbModal,
  onOpenShareLink,
  onUpdateApp,
  isUpdatingApp = false,
}) => {
  const { lang, isEn, t } = useLanguage();
  const DirectionalChevron = isEn ? ChevronRight : ChevronLeft;
  const officialWebUrl = useOfficialWebUrl();

  const {
    weather,
    loading: weatherLoading,
    error: weatherError,
    unit: weatherUnit,
    toggleUnit: toggleWeatherUnit,
    selectedAreaId,
    selectArea,
    refresh: refreshWeather,
    useMyLocation,
    isLocating,
  } = useKuwaitWeather();

  const [showUsersAnalyticsModal, setShowUsersAnalyticsModal] = useState<boolean>(false);
  const [publicUserStats, setPublicUserStats] = useState<AppUserStatsSummary | null>(null);
  const [adminUserAnalytics, setAdminUserAnalytics] = useState<AppUserAdminAnalytics | null>(null);
  const [isLoadingUserStats, setIsLoadingUserStats] = useState<boolean>(false);
  const [homeQuickLinkType, setHomeQuickLinkType] = useState<QuickShareLinkType>('home');
  const [copiedAppShareUrl, setCopiedAppShareUrl] = useState<boolean>(false);
  const [downloadedHomeQr, setDownloadedHomeQr] = useState<boolean>(false);

  const [activeFeedTab, setActiveFeedTab] = useState<HomeFeedTab>('circulars');
  const [homeNotifFilter, setHomeNotifFilter] = useState<HomeNotifFilter>('all');
  const [homeCircularFilter, setHomeCircularFilter] = useState<HomeCircularFilter>('all');
  const [lightboxCircular, setLightboxCircular] = useState<Circular | null>(null);

  const activeHomeQuickUrl = useMemo(
    () =>
      buildQuickShareWebLink({
        baseUrl: officialWebUrl,
        linkType: homeQuickLinkType,
      }),
    [officialWebUrl, homeQuickLinkType]
  );

  const userIsAdmin = isUserAdmin(activeUser);
  const canViewUserAnalytics = userIsAdmin || isUserDelegated(activeUser);

  const refreshUserStats = useCallback(async () => {
    setIsLoadingUserStats(true);
    try {
      const [pubStats, admAnalytics] = await Promise.all([
        fetchPublicUsersStats(),
        canViewUserAnalytics
          ? fetchAdminUsersAnalytics({
              civilId: activeUser.civilId,
              pin: activeUser.pin,
            })
          : Promise.resolve(null),
      ]);
      if (pubStats) setPublicUserStats(pubStats);
      if (admAnalytics) setAdminUserAnalytics(admAnalytics);
    } finally {
      setIsLoadingUserStats(false);
    }
  }, [canViewUserAnalytics, activeUser.civilId, activeUser.pin]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshUserStats();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [refreshUserStats, users.length]);

  const fallbackLocalAnalytics = useMemo(
    () => computeLocalUserAnalytics(users, publicUserStats),
    [users, publicUserStats]
  );

  const effectiveTotalUsers = Math.max(
    publicUserStats?.totalUsers ?? 0,
    adminUserAnalytics?.stats.totalUsers ?? 0,
    fallbackLocalAnalytics.stats.totalUsers,
    1
  );

  const resolvedAdminAnalytics = useMemo<AppUserAdminAnalytics | null>(() => {
    if (!canViewUserAnalytics) return null;
    return adminUserAnalytics || fallbackLocalAnalytics;
  }, [canViewUserAnalytics, adminUserAnalytics, fallbackLocalAnalytics]);

  const today = new Date();
  const hijriDate = getKuwaitHijriDate(today, lang);
  const gregorianDate = getKuwaitGregorianDate(today, lang);

  // Statistics
  const pendingTasks = useMemo(() => tasks.filter((item) => item.status !== 'completed'), [tasks]);
  const completedTasksCount = tasks.length - pendingTasks.length;
  const completionRate =
    tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;
  const unreadNotifsCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const displayedHomeNotifications = useMemo(() => {
    return notifications
      .filter((n) => {
        if (homeNotifFilter === 'unread') return !n.isRead;
        if (homeNotifFilter === 'circulars') return n.type === 'circular';
        if (homeNotifFilter === 'tasks')
          return n.type === 'task' || n.type === 'teacherTask' || n.type === 'presence';
        return true;
      })
      .slice(0, 6);
  }, [notifications, homeNotifFilter]);

  const circularCounts = useMemo(() => {
    let bulletins = 0;
    let decrees = 0;
    let admin = 0;
    let important = 0;
    for (const c of circulars) {
      if (
        c.category === 'نشرات دورية' ||
        c.decreeNumber.includes('نشرة') ||
        c.title.includes('نشرة')
      ) {
        bulletins++;
      }
      if (c.category === 'قرارات وزارية' || c.decreeNumber.includes('قرار')) {
        decrees++;
      }
      if (
        c.category === 'شؤون إدارية' ||
        c.category === 'لوائح وإجازات' ||
        c.category === 'تعاميم مالية'
      ) {
        admin++;
      }
      if (c.isImportant) {
        important++;
      }
    }
    return { bulletins, decrees, admin, important };
  }, [circulars]);

  const displayedCirculars = useMemo(() => {
    const filtered = circulars.filter((c) => {
      if (homeCircularFilter === 'bulletins') {
        return (
          c.category === 'نشرات دورية' ||
          c.decreeNumber.includes('نشرة') ||
          c.title.includes('نشرة')
        );
      }
      if (homeCircularFilter === 'decrees') {
        return c.category === 'قرارات وزارية' || c.decreeNumber.includes('قرار');
      }
      if (homeCircularFilter === 'admin') {
        return (
          c.category === 'شؤون إدارية' ||
          c.category === 'لوائح وإجازات' ||
          c.category === 'تعاميم مالية'
        );
      }
      if (homeCircularFilter === 'important') {
        return c.isImportant;
      }
      return true;
    });
    return filtered.slice(0, 6);
  }, [circulars, homeCircularFilter]);

  return (
    <div className="space-y-4 sm:space-y-5 pb-12">
      {/* Moving Notifications Ticker */}
      <NotificationsTicker
        notifications={notifications}
        onOpenNotifications={onOpenNotifications || (() => {})}
        onMarkAsRead={onMarkNotificationAsRead}
        onNavigateTab={(tab) => onNavigate(tab as TabType)}
        onOpenPresenceModal={onOpenPresenceModal}
      />

      {/* Official Department Identity Card */}
      <DepartmentOfficialHeaderCard onNavigate={onNavigate} />

      {/* Responsive Time-of-Day Welcome Hero with Inline Weather */}
      <WelcomeHero
        activeUser={activeUser}
        gregorianDate={gregorianDate}
        hijriDate={hijriDate}
        userIsAdmin={userIsAdmin}
        weather={weather}
        weatherUnit={weatherUnit}
        onLogout={onLogout}
        onOpenTaskModal={onOpenTaskModal}
        onOpenPresenceModal={onOpenPresenceModal}
        onOpenCertificate={onOpenCertificate}
        onOpenSchoolsDbModal={onOpenSchoolsDbModal}
        onOpenAiSupport={onOpenAiSupport}
      />

      {/* Dedicated Midday / Afternoon Weather & Temperature Card */}
      <AfternoonWeatherCard
        weather={weather}
        loading={weatherLoading}
        error={weatherError}
        unit={weatherUnit}
        onToggleUnit={toggleWeatherUnit}
        selectedAreaId={selectedAreaId}
        onSelectArea={selectArea}
        onRefresh={refreshWeather}
        onUseMyLocation={useMyLocation}
        isLocating={isLocating}
      />

      {/* Clean 4-Card KPI Summary Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="text-start p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{t('المهام المعلقة', 'Pending Tasks')}</span>
            <Clock className="w-4 h-4 text-amber-500 shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-2">
            <span className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
              {pendingTasks.length}
            </span>
            <span className="text-[11px] font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {completionRate}% {t('إنجاز', 'done')}
            </span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-emerald-600 h-full rounded-full transition-all duration-300"
              style={{ width: `${completionRate}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('achievements')}
          className="text-start p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{t('سجل الإنجازات', 'Achievements Log')}</span>
            <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-2">
            {achievements.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {t('إنجازات مهنية موثقة', 'Verified career records')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('circulars')}
          className="text-start p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{t('النشرات والقرارات', 'Circulars & Decrees')}</span>
            <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
              {circulars.length}
            </span>
            {circularCounts.important > 0 && (
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {circularCounts.important} {t('هام', 'urgent')}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {t('أرشيف الوثائق المعتمدة', 'Official documents archive')}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenNotifications}
          className="text-start p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{t('الإشعارات والتنبيهات', 'Notifications & Alerts')}</span>
            <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
              {notifications.length}
            </span>
            {unreadNotifsCount > 0 && (
              <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {unreadNotifsCount} {t('جديد', 'new')}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-between">
            <span>
              {unreadNotifsCount > 0
                ? t('بانتظار الاطلاع', 'Awaiting review')
                : t('جميعها مقروءة', 'All caught up')}
            </span>
            <DirectionalChevron className="w-3.5 h-3.5 text-slate-400" />
          </p>
        </button>
      </section>

      {/* Unified Tabbed Workspace: Circulars / Notifications / Pending Tasks */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {/* Top Segmented Tabs Header */}
        <div className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-x-auto max-w-full no-scrollbar text-xs">
            <button
              type="button"
              onClick={() => setActiveFeedTab('circulars')}
              className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeFeedTab === 'circulars'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t('أحدث النشرات', 'Latest Circulars')}</span>
              <span className="font-mono tabular-nums text-[10px] text-slate-600 dark:text-slate-300">
                ({circulars.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveFeedTab('notifications')}
              className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeFeedTab === 'notifications'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Bell className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t('الإشعارات', 'Notifications')}</span>
              <span
                className={`font-mono tabular-nums text-[10px] ${
                  unreadNotifsCount > 0
                    ? 'text-rose-600 dark:text-rose-400 font-bold'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                (
                {unreadNotifsCount > 0
                  ? `${unreadNotifsCount} ${t('جديد', 'new')}`
                  : notifications.length}
                )
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveFeedTab('tasks')}
              className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeFeedTab === 'tasks'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ListTodo className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t('المهام الجارية', 'Active Tasks')}</span>
              <span className="font-mono tabular-nums text-[10px] text-slate-600 dark:text-slate-300">
                ({pendingTasks.length})
              </span>
            </button>
          </div>

          {/* Contextual Tab Action */}
          <div className="flex items-center gap-2 shrink-0">
            {activeFeedTab === 'circulars' && (
              <>
                {userIsAdmin && (
                  <button
                    onClick={onOpenCircularModal}
                    type="button"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('إضافة نشرة', 'Add Circular')}</span>
                  </button>
                )}
                <button
                  onClick={() => onNavigate('circulars')}
                  type="button"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{t('الأرشيف الكامل', 'Full Archive')}</span>
                  <DirectionalChevron className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {activeFeedTab === 'notifications' && onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>
                  {t('مركز الإشعارات', 'Alerts Center')} ({notifications.length})
                </span>
                <DirectionalChevron className="w-3.5 h-3.5" />
              </button>
            )}

            {activeFeedTab === 'tasks' && (
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>
                  {t('جميع المهام', 'All Tasks')} ({tasks.length})
                </span>
                <DirectionalChevron className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Tab Body */}
        <div className="p-4 space-y-4">
          {/* TAB 1: Latest Circulars */}
          {activeFeedTab === 'circulars' && (
            <>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {(
                  [
                    { id: 'all', label: t('الكل', 'All'), count: circulars.length },
                    { id: 'important', label: t('هام وعاجل', 'Important'), count: circularCounts.important },
                    { id: 'bulletins', label: t('نشرات دورية', 'Bulletins'), count: circularCounts.bulletins },
                    { id: 'decrees', label: t('قرارات وزارية', 'Decrees'), count: circularCounts.decrees },
                    { id: 'admin', label: t('لوائح وإدارية', 'Regulations'), count: circularCounts.admin },
                  ] as Array<{ id: HomeCircularFilter; label: string; count: number }>
                ).map((item) => {
                  const isActive = homeCircularFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setHomeCircularFilter(item.id)}
                      className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                        isActive
                          ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item.label}{' '}
                      <span className="font-mono tabular-nums text-[10px] opacity-80">
                        ({item.count})
                      </span>
                    </button>
                  );
                })}
              </div>

              {displayedCirculars.length === 0 ? (
                <div className="py-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <FileText className="w-7 h-7 text-slate-400 mx-auto" />
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {circulars.length === 0
                      ? t('أرشيف النشرات فارغ حالياً', 'The circulars archive is currently empty')
                      : t('لا توجد نشرات ضمن هذا التصنيف', 'No circulars match this category')}
                  </p>
                  <button
                    onClick={() => onNavigate('circulars')}
                    type="button"
                    className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                  >
                    <span>{t('فتح أرشيف النشرات', 'Open Circulars Archive')}</span>
                    <DirectionalChevron className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {displayedCirculars.map((circ) => (
                    <article
                      key={circ.id}
                      onClick={() => onSelectCircular(circ)}
                      className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-emerald-500/50 transition-colors cursor-pointer overflow-hidden flex flex-col"
                    >
                      <div className="relative h-36 bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <img
                          src={
                            circ.imageUrl ||
                            (circ.title.includes('الدوام المرن')
                              ? '/assets/aistudio/images_17960ecd.jpeg'
                              : '/assets/optimized/circular-default.webp')
                          }
                          alt={circ.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = circ.title.includes('الدوام المرن')
                              ? '/assets/aistudio/images_17960ecd.jpeg'
                              : '/assets/optimized/header-logo-128.webp';
                          }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxCircular(circ);
                          }}
                          className="absolute bottom-2 start-2 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-950/80 hover:bg-slate-950 text-white backdrop-blur-xs flex items-center gap-1 border border-white/15 transition-colors cursor-pointer"
                          title={t('معاينة الصورة', 'Preview image')}
                        >
                          <Image className="w-3 h-3 text-emerald-300" />
                          <span>{t('معاينة', 'Preview')}</span>
                        </button>
                      </div>

                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                              {circ.decreeNumber}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{translateDomainTerm(circ.category, isEn)}</span>
                            {circ.isImportant && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-bold text-amber-600 dark:text-amber-400">
                                  {t('هام', 'Important')}
                                </span>
                              </>
                            )}
                          </div>

                          <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                            {circ.title}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {circ.summary}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {circ.issueDate}
                          </span>
                          <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                            <FileText className="w-3 h-3" />
                            <span>{t('قراءة PDF', 'Read PDF')}</span>
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {/* TAB 2: Notifications Feed */}
          {activeFeedTab === 'notifications' && (
            <>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {(
                  [
                    { id: 'all', label: `${t('الكل', 'All')} (${notifications.length})` },
                    { id: 'unread', label: `${t('غير المقروءة', 'Unread')} (${unreadNotifsCount})` },
                    { id: 'circulars', label: t('نشرات وقرارات', 'Circulars') },
                    { id: 'tasks', label: t('المهام والبصمة', 'Tasks & Attendance') },
                  ] as Array<{ id: HomeNotifFilter; label: string }>
                ).map((item) => {
                  const isActive = homeNotifFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setHomeNotifFilter(item.id)}
                      className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                        isActive
                          ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {displayedHomeNotifications.length === 0 ? (
                  <div className="col-span-full py-8 text-center text-slate-500 dark:text-slate-400 text-xs bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800">
                    {t('لا توجد إشعارات مطابقة في هذا التصنيف', 'No matching notifications in this category')}
                  </div>
                ) : (
                  displayedHomeNotifications.map((notif) => {
                    const isUnread = !notif.isRead;
                    return (
                      <div
                        key={notif.id}
                        onClick={() => {
                          if (onMarkNotificationAsRead) {
                            onMarkNotificationAsRead(notif.id);
                          }
                          if (notif.type === 'presence' && onOpenPresenceModal) {
                            onOpenPresenceModal();
                          } else if (notif.linkTab) {
                            onNavigate(
                              (notif.linkTab === 'teacherAttendance'
                                ? 'home'
                                : notif.linkTab) as TabType
                            );
                          } else if (onOpenNotifications) {
                            onOpenNotifications();
                          }
                        }}
                        className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 group ${
                          isUnread
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-400'
                            : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="w-9 h-9 rounded-lg overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                          {notif.type === 'circular' ? (
                            <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          ) : notif.type === 'presence' ? (
                            <Fingerprint className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          ) : notif.type === 'teacherTask' ? (
                            <GraduationCap className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                          ) : (
                            <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                              {notif.type === 'circular'
                                ? t('نشرة رسمية', 'Official Circular')
                                : notif.type === 'presence'
                                ? t('بصمة', 'Attendance')
                                : notif.type === 'teacherTask'
                                ? t('شؤون معلمين', 'Teacher Affairs')
                                : t('مهمة', 'Task')}
                              {isUnread ? ` · ${t('جديد', 'New')}` : ''}
                            </span>
                            <span className="font-mono tabular-nums text-[10px] text-slate-600 dark:text-slate-300">
                              {notif.timestamp}
                            </span>
                          </div>
                          <h4
                            className={`text-xs mt-0.5 line-clamp-1 ${
                              isUnread
                                ? 'font-bold text-slate-950 dark:text-white'
                                : 'font-semibold text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {notif.title}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                            {notif.message}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {/* TAB 3: Quick Pending Tasks */}
          {activeFeedTab === 'tasks' && (
            <div className="space-y-2.5">
              {pendingTasks.length === 0 ? (
                <div className="py-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {t('جميع مهامك الحالية مكتملة بنجاح', 'All current tasks are completed')}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenTaskModal}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    {t('إضافة مهمة جديدة', 'Add New Task')}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {pendingTasks.slice(0, 6).map((task) => (
                    <div
                      key={task.id}
                      className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {onToggleTaskStatus ? (
                          <button
                            type="button"
                            onClick={() => onToggleTaskStatus(task.id)}
                            className="mt-0.5 text-slate-400 hover:text-emerald-600 transition-colors cursor-pointer shrink-0"
                            title={t('تحديد كمكتملة', 'Mark as completed')}
                          >
                            <Circle className="w-4 h-4" />
                          </button>
                        ) : (
                          <Clock className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                            {task.title}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                            {task.dueDate || t('بدون موعد محدد', 'No due date')}
                            {task.priority === 'high' ? ` · ${t('أولوية عالية', 'High priority')}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('tasks')}
                        className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0 cursor-pointer"
                      >
                        {t('فتح', 'Open')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Compact 2-Column Utility Row: Share Link + Users & Account */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Quick App Share Link & QR */}
        <div className="lg:col-span-7 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <LinkIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  {t('مشاركة رابط التطبيق السريع', 'Quick App Share Link')}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {t('الإصدار', 'Version')} {APP_RELEASE_TAG} ·{' '}
                  {t('رابط ويب وتثبيت مباشر', 'Web & direct install link')}
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold self-start sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => setHomeQuickLinkType('home')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  homeQuickLinkType === 'home'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t('الرئيسية', 'Home')}
              </button>
              <button
                type="button"
                onClick={() => setHomeQuickLinkType('install')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  homeQuickLinkType === 'install'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t('تثبيت مباشر', 'Direct Install')}
              </button>
            </div>
          </div>

          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center">
            <span className="font-mono tabular-nums text-[11px] text-slate-700 dark:text-slate-300 truncate dir-ltr text-left w-full select-all">
              {activeHomeQuickUrl}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                  void navigator.clipboard.writeText(activeHomeQuickUrl).then(() => {
                    setCopiedAppShareUrl(true);
                    setTimeout(() => setCopiedAppShareUrl(false), 2000);
                  });
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedAppShareUrl ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedAppShareUrl
                  ? t('تم النسخ', 'Copied')
                  : t('نسخ الرابط', 'Copy Link')}
              </span>
            </button>

            <a
              href={activeHomeQuickUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t('فتح', 'Open')}</span>
            </a>

            <button
              type="button"
              onClick={() => {
                void downloadWrappedLinkCoverPng({
                  url: activeHomeQuickUrl,
                  title:
                    homeQuickLinkType === 'install'
                      ? 'تثبيت تطبيق إنجـــاز على الشاشة الرئيسية'
                      : 'إنجـــاز | بوابة المهام والدوام والخدمات',
                  subtitle:
                    'بصمة الدوام المرن، الاستئذانات، الرزنامة الدراسية، والنشرات الرسمية بالعاصمة',
                  fileSlug: homeQuickLinkType,
                }).then(() => {
                  setDownloadedHomeQr(true);
                  setTimeout(() => setDownloadedHomeQr(false), 2200);
                });
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              title={t('تحميل بطاقة تغليف الرابط مع رمز QR', 'Download share cover card with QR')}
            >
              {downloadedHomeQr ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>
                {downloadedHomeQr
                  ? t('تم حفظ الغلاف', 'Saved')
                  : t('بطاقة التغليف', 'Share Card')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                void downloadBrandedQrPng({
                  url: activeHomeQuickUrl,
                  target: 'home',
                  customTitle:
                    homeQuickLinkType === 'install'
                      ? 'رابط التثبيت المباشر على الجهاز'
                      : 'رابط الشاشة الرئيسية للتطبيق',
                  fileSlug: homeQuickLinkType,
                }).then(() => {
                  setDownloadedHomeQr(true);
                  setTimeout(() => setDownloadedHomeQr(false), 2200);
                });
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 text-slate-500" />
              <span>QR</span>
            </button>

            <a
              href={buildWhatsAppShareHref(
                buildQuickWhatsAppShareMessage({
                  linkType: homeQuickLinkType,
                  url: activeHomeQuickUrl,
                })
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t('واتساب', 'WhatsApp')}</span>
            </a>

            {onOpenShareLink && (
              <button
                type="button"
                onClick={() => onOpenShareLink('home', 'quick')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 text-slate-500" />
                <span>{t('المزيد', 'More')}</span>
              </button>
            )}

            {onUpdateApp && (
              <button
                type="button"
                disabled={isUpdatingApp}
                onClick={onUpdateApp}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                title={t('فحص النسخة الأحدث وتحديث التطبيق', 'Check latest release & refresh app')}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isUpdatingApp ? 'animate-spin' : ''}`} />
                <span>
                  {isUpdatingApp ? t('تحديث...', 'Updating...') : t('تحديث', 'Update')}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Registered Users Counter + Account Isolation Summary */}
        <div className="lg:col-span-5 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {t('مستخدمو التطبيق', 'Platform Users')}
                  </h3>
                  <span className="font-mono tabular-nums text-base font-black text-emerald-700 dark:text-emerald-400">
                    {effectiveTotalUsers}
                  </span>
                </div>
                {canViewUserAnalytics && resolvedAdminAnalytics ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {resolvedAdminAnalytics.stats.adminCount} {t('مدير', 'Admin')} ·{' '}
                    {resolvedAdminAnalytics.stats.authorizedCount} {t('مفوض', 'Delegated')} ·{' '}
                    {resolvedAdminAnalytics.stats.employeeCount} {t('موظف', 'Staff')}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>
                      {t('الإحصائيات التفصيلية لمدير النظام فقط', 'Detailed analytics for System Admin only')}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void refreshUserStats()}
              disabled={isLoadingUserStats}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer disabled:opacity-60"
              title={t('تحديث العداد', 'Refresh count')}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingUserStats ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {canViewUserAnalytics && resolvedAdminAnalytics && (
              <button
                type="button"
                onClick={() => {
                  setShowUsersAnalyticsModal(true);
                  void refreshUserStats();
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>
                  {t('المشاهدون والمسجلون', 'Viewers & Users')}
                  {typeof resolvedAdminAnalytics.viewerSummary?.onlineNowCount === 'number' &&
                  resolvedAdminAnalytics.viewerSummary.onlineNowCount > 0
                    ? ` (${resolvedAdminAnalytics.viewerSummary.onlineNowCount})`
                    : ''}
                </span>
              </button>
            )}

            {userIsAdmin && onOpenUserSwitcher && (
              <button
                onClick={onOpenUserSwitcher}
                type="button"
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{t('إدارة الحسابات', 'Manage Accounts')}</span>
              </button>
            )}
          </div>

          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5 truncate">
              <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">
                {t('ذاكرة آمنة:', 'Private workspace:')}{' '}
                <strong className="text-slate-700 dark:text-slate-200">{activeUser.name}</strong>
              </span>
            </span>
            <span className="font-mono tabular-nums shrink-0">
              {activeUser.civilId || activeUser.employeeNumber}
            </span>
          </div>
        </div>
      </section>

      {/* High-Resolution Illustrated Circular Image Lightbox Modal */}
      {lightboxCircular && (
        <Suspense fallback={null}>
          <ImageLightboxModal
            circular={lightboxCircular}
            onClose={() => setLightboxCircular(null)}
          />
        </Suspense>
      )}

      {/* Admin & Delegated Admin App Users Analytics Dashboard Modal */}
      {canViewUserAnalytics && showUsersAnalyticsModal && resolvedAdminAnalytics && (
        <Suspense fallback={null}>
          <UsersAnalyticsModal
            analytics={resolvedAdminAnalytics}
            adminName={activeUser.name}
            isLoading={isLoadingUserStats}
            onRefresh={() => void refreshUserStats()}
            onOpenUserSwitcher={userIsAdmin ? onOpenUserSwitcher : undefined}
            onClose={() => setShowUsersAnalyticsModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
