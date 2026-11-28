/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { UserProfile, Task, Achievement, Circular, AppNotification, NotificationType, PresenceAttendanceRecord, WorkPunchType, AppUserStatsSummary, AppUserAdminAnalytics } from '../types.ts';
import { TabType } from './Navigation.tsx';
import {
  CheckCircle2,
  Clock,
  Award,
  FileText,
  Plus,
  ChevronLeft,
  Calendar,
  Sparkles,
  Shield,
  Crown,
  Briefcase,
  Users,
  Lock,
  GraduationCap,
  Bell,
  CheckCheck,
  Fingerprint,
  AlertCircle,
  ExternalLink,
  Image,
  LogOut,
  Bot,
  Building,
  Search,
  BarChart3,
  RefreshCw,
  Link as LinkIcon,
  Copy,
  Check,
  QrCode,
  Download,
  MessageCircle,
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
import { ImageLightboxModal } from './ImageLightboxModal.tsx';
import { UsersAnalyticsModal } from './UsersAnalyticsModal.tsx';
import {
  AppDeepLinkTarget,
  QuickShareLinkType,
  buildQuickShareWebLink,
  buildQuickWhatsAppShareMessage,
  buildWhatsAppShareHref,
  downloadBrandedQrPng,
  useOfficialWebUrl,
} from '../utils/appLinks.ts';
import { APP_RELEASE_TAG } from '../utils/appVersion.ts';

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
  todayPunches,
  shiftGender = 'female',
  onLogout,
  onOpenAiSupport,
  onOpenSchoolsDirectory,
  onOpenSchoolsDbModal,
  onOpenShareLink,
  onUpdateApp,
  isUpdatingApp = false,
}) => {
  const officialWebUrl = useOfficialWebUrl();
  const [showUsersAnalyticsModal, setShowUsersAnalyticsModal] = useState<boolean>(false);
  const [publicUserStats, setPublicUserStats] = useState<AppUserStatsSummary | null>(null);
  const [adminUserAnalytics, setAdminUserAnalytics] = useState<AppUserAdminAnalytics | null>(null);
  const [isLoadingUserStats, setIsLoadingUserStats] = useState<boolean>(false);
  const [homeQuickLinkType, setHomeQuickLinkType] = useState<QuickShareLinkType>('home');
  const [copiedAppShareUrl, setCopiedAppShareUrl] = useState<boolean>(false);
  const [downloadedHomeQr, setDownloadedHomeQr] = useState<boolean>(false);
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
      if (pubStats) {
        setPublicUserStats(pubStats);
      }
      if (admAnalytics) {
        setAdminUserAnalytics(admAnalytics);
      }
    } finally {
      setIsLoadingUserStats(false);
    }
  }, [canViewUserAnalytics, activeUser.civilId, activeUser.pin]);

  useEffect(() => {
    void refreshUserStats();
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
    if (
      adminUserAnalytics &&
      adminUserAnalytics.stats.totalUsers >= fallbackLocalAnalytics.stats.totalUsers
    ) {
      return adminUserAnalytics;
    }
    return fallbackLocalAnalytics;
  }, [canViewUserAnalytics, adminUserAnalytics, fallbackLocalAnalytics]);

  const today = new Date();
  const hijriDate = getKuwaitHijriDate(today);
  const gregorianDate = getKuwaitGregorianDate(today);

  // Statistics
  const pendingTasks = tasks.filter((t) => t.status !== 'completed');
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const completionRate =
    tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0;
  const unreadNotifsCount = notifications.filter((n) => !n.isRead).length;

  // Home Notifications Section Filter
  const [homeNotifFilter, setHomeNotifFilter] = useState<'all' | 'unread' | 'circulars' | 'tasks'>('all');

  const displayedHomeNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (homeNotifFilter === 'unread') return !n.isRead;
      if (homeNotifFilter === 'circulars') return n.type === 'circular';
      if (homeNotifFilter === 'tasks') return n.type === 'task' || n.type === 'teacherTask' || n.type === 'presence';
      return true;
    }).slice(0, 4);
  }, [notifications, homeNotifFilter]);

  // Circulars state in Home View: Lightbox image modal & filters
  const [lightboxCircular, setLightboxCircular] = useState<Circular | null>(null);
  const [homeCircularFilter, setHomeCircularFilter] = useState<'all' | 'bulletins' | 'decrees' | 'admin' | 'important'>('all');

  const importantCirculars = useMemo(() => {
    return circulars.filter((c) => c.isImportant);
  }, [circulars]);

  const bulletinsCount = useMemo(() => {
    return circulars.filter(
      (c) =>
        c.category === 'نشرات دورية' ||
        c.decreeNumber.includes('نشرة') ||
        c.title.includes('نشرة')
    ).length;
  }, [circulars]);

  const decreesCount = useMemo(() => {
    return circulars.filter((c) => c.category === 'قرارات وزارية' || c.decreeNumber.includes('قرار')).length;
  }, [circulars]);

  const adminCount = useMemo(() => {
    return circulars.filter(
      (c) => c.category === 'شؤون إدارية' || c.category === 'لوائح وإجازات' || c.category === 'تعاميم مالية'
    ).length;
  }, [circulars]);

  const displayedCirculars = useMemo(() => {
    if (homeCircularFilter === 'bulletins') {
      return circulars.filter(
        (c) =>
          c.category === 'نشرات دورية' ||
          c.decreeNumber.includes('نشرة') ||
          c.title.includes('نشرة')
      );
    }
    if (homeCircularFilter === 'decrees') {
      return circulars.filter((c) => c.category === 'قرارات وزارية' || c.decreeNumber.includes('قرار'));
    }
    if (homeCircularFilter === 'admin') {
      return circulars.filter(
        (c) => c.category === 'شؤون إدارية' || c.category === 'لوائح وإجازات' || c.category === 'تعاميم مالية'
      );
    }
    if (homeCircularFilter === 'important') {
      return circulars.filter((c) => c.isImportant);
    }
    return circulars;
  }, [circulars, homeCircularFilter]);

  return (
    <div className="space-y-4 pb-24">
      {/* Animated Moving Notifications Ticker (شريط إشعارات وتنبيهات متحرك) */}
      <NotificationsTicker
        notifications={notifications}
        onOpenNotifications={onOpenNotifications || (() => {})}
        onMarkAsRead={onMarkNotificationAsRead}
        onNavigateTab={(tab) => onNavigate(tab as TabType)}
        onOpenPresenceModal={onOpenPresenceModal}
      />

      {/* Official Department Identity Header Card (قسم الإجازات والدوام · منطقة العاصمة التعليمية) */}
      <DepartmentOfficialHeaderCard onNavigate={onNavigate} />

      {/* Hero Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 text-white shadow-xl">
        <img
          src="/kuwait_workplace_banner_1793636435056.jpg"
          alt="مكتب العمل الحديث في الكويت"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
          referrerPolicy="no-referrer"
        />
        <div className="relative p-5 sm:p-6 z-10 space-y-3">
          <div className="flex items-center justify-between text-xs text-emerald-300 font-medium">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              {gregorianDate}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-slate-300">{hijriDate}</span>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                طاب يومك، {activeUser.name}
              </h2>
              {isUserAdmin(activeUser) ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-xs shadow-md">
                  <Crown className="w-3.5 h-3.5" />
                  مدير النظام (Admin)
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/20 text-white font-medium text-xs backdrop-blur-xs">
                  حساب موظف
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl line-clamp-1">
              {activeUser.jobTitle} · {activeUser.department}
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-2">
            <button
              onClick={onOpenTaskModal}
              type="button"
              className="px-4 py-2 rounded-xl theme-brand-btn font-medium text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إضافة مهمة جديدة
            </button>
            <button
              onClick={onOpenCertificate}
              type="button"
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs flex items-center gap-1.5 backdrop-blur-sm border border-white/20 active:scale-95 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              شهادة الإنجاز والتميز
            </button>
            {onOpenAiSupport && (
              <button
                onClick={onOpenAiSupport}
                type="button"
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="فتح قسم المساعد الذكي التنفيذي المرتبط بالبصمة والمهام"
              >
                <Bot className="w-4 h-4 text-slate-950" />
                <span>قسم المساعد الذكي</span>
              </button>
            )}
            {onOpenSchoolsDbModal && (
              <button
                onClick={onOpenSchoolsDbModal}
                type="button"
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                title="استعراض والبحث في أرقام القواعد المدرسية الرسمية (DB_No)"
              >
                <Building className="w-4 h-4 text-slate-950" />
                <span>أرقام القواعد المدرسية (DB_No)</span>
              </button>
            )}
            {onLogout && (

              <button
                onClick={onLogout}
                type="button"
                className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-bold text-xs flex items-center gap-1.5 backdrop-blur-sm border border-rose-500/40 shadow-sm active:scale-95 transition-all cursor-pointer mr-auto"
                title="تسجيل الخروج من الحساب"
              >
                <LogOut className="w-4 h-4 text-rose-300" />
                <span>تسجيل الخروج</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Official School Database Numbers Banner & Quick Search Launcher */}
      {onOpenSchoolsDbModal && (
        <section className="rounded-2xl pro-card bg-gradient-to-r from-emerald-600 via-teal-700 to-emerald-800 text-white p-4 sm:p-5 shadow-lg relative overflow-hidden">
          <div className="absolute top-0 left-0 w-64 h-64 bg-white/5 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 shadow-sm border border-white/30">
                <Building className="w-6 h-6 text-white" />
              </span>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    ملف أرقام القواعد المدرسية الرسمية (DB_No)
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold text-emerald-100 border border-white/20">
                    ملف معتمد · العاصمة
                  </span>
                </div>
                <p className="text-xs text-emerald-100 mt-1 max-w-xl">
                  استعراض مباشر لجميع المدارس الحكومية، رياض الأطفال، والتعليم الديني بالعاصمة مع إمكانية البحث الفوري باسم المدرسة أو رقم القاعدة ونسخ الرقم بنقرة واحدة.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenSchoolsDbModal}
                className="px-4 py-2.5 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 text-xs sm:text-sm font-black flex items-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <Search className="w-4 h-4 text-emerald-700" />
                <span>بحث سريع في أرقام القواعد</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Overview Metrics Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div
          onClick={() => onNavigate('tasks')}
          className="p-4 rounded-2xl pro-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>المهام المعلقة</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-2 tabular-nums">
            {pendingTasks.length}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">من أصل {tasks.length} مهمة</p>
        </div>

        <div
          onClick={() => onNavigate('tasks')}
          className="p-4 rounded-2xl pro-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>نسبة الإنجاز</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold font-mono theme-brand-text mt-2 tabular-nums">
            {completionRate}%
          </p>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="theme-brand-btn h-full rounded-full transition-all duration-500"
              style={{ width: `${completionRate}%` }}
            />
          </div>
        </div>

        <div
          onClick={() => onNavigate('achievements')}
          className="p-4 rounded-2xl pro-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>سجل الإنجازات</span>
            <Award className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-2 tabular-nums">
            {achievements.length}
          </p>
          <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-0.5 font-medium">
            إنجازات موثقة
          </p>
        </div>

        <div
          onClick={() => onNavigate('circulars')}
          className="p-4 rounded-2xl pro-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer hover:border-blue-400 dark:hover:border-blue-600 transition-all group"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span className="font-bold text-slate-800 dark:text-slate-200">نشرات وقرارات</span>
            <FileText className="w-4 h-4 text-blue-500 group-hover:scale-110 transition-transform" />
          </div>
          <div className="flex items-end justify-between mt-2">
            <div>
              <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                {circulars.length}
              </p>
              <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-0.5 font-bold">
                نشرات مصورة 📄
              </p>
            </div>
            {/* Visual thumbnail stack of latest circular images */}
            {circulars.length > 0 && (
              <div className="flex items-center -space-x-2 space-x-reverse mb-1">
                {circulars.slice(0, 3).map((c) => (
                  <img
                    key={c.id}
                    src={c.imageUrl || '/kuwait_official_circular_1793636433802.jpg'}
                    alt=""
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/moe-injaz-official-logo.jpeg';
                    }}
                    className="w-7 h-7 rounded-lg object-cover border-2 border-white dark:border-slate-800 shadow-xs"
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 5th Card: Notifications / الإشعارات والتنبيهات */}
        <div
          onClick={onOpenNotifications}
          className="p-4 rounded-2xl pro-card bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700/60 shadow-xs cursor-pointer hover:border-emerald-500 dark:hover:border-emerald-400 transition-all group col-span-2 sm:col-span-1"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span className="font-bold text-slate-900 dark:text-white">الإشعارات</span>
            <div className="relative">
              <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform" />
              {unreadNotifsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              )}
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
              {notifications.length}
            </p>
            {unreadNotifsCount > 0 && (
              <span className="text-[10px] font-black px-1.5 py-0.2 rounded-md bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 shadow-2xs">
                {unreadNotifsCount} جديد
              </span>
            )}
          </div>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5 font-bold flex items-center justify-between">
            <span>تنبيهات فورية</span>
            <ChevronLeft className="w-3.5 h-3.5 group-hover:translate-x-[-2px] transition-transform" />
          </p>
        </div>
      </section>

      {/* Dedicated Notifications Feed in Home View (مركز الإشعارات والتنبيهات الوزارية) */}
      <section className="rounded-2xl pro-card bg-white dark:bg-slate-900 p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3.5 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center font-bold shadow-md shadow-emerald-950/20 shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  مركز الإشعارات والتنبيهات الإدارية
                </h3>
                {unreadNotifsCount > 0 ? (
                  <span className="text-[10px] bg-rose-500 text-white font-bold px-2 py-0.5 rounded-full shadow-2xs animate-pulse">
                    {unreadNotifsCount} غير مقروء
                  </span>
                ) : (
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full">
                    مكتمل ✓
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                تنبيهات البصمة، النشرات الصادرة، تكليفات المعلم، والمواعيد الرسمية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                className="px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
              >
                <span>عرض الكل ({notifications.length})</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <button
            type="button"
            onClick={() => setHomeNotifFilter('all')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
              homeNotifFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-700 shadow-2xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            جميع التنبيهات ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setHomeNotifFilter('unread')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1 ${
              homeNotifFilter === 'unread'
                ? 'bg-rose-600 text-white shadow-2xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <span>غير المقروءة</span>
            {unreadNotifsCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-rose-500" />
            )}
            <span>({unreadNotifsCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setHomeNotifFilter('circulars')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
              homeNotifFilter === 'circulars'
                ? 'bg-amber-600 text-white shadow-2xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            نشرات وقرارات
          </button>
          <button
            type="button"
            onClick={() => setHomeNotifFilter('tasks')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
              homeNotifFilter === 'tasks'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            المهام والبصمة
          </button>
        </div>

        {/* Notifications Feed Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          {displayedHomeNotifications.length === 0 ? (
            <div className="col-span-full py-6 text-center text-slate-500 dark:text-slate-400 text-xs">
              لا توجد إشعارات مطابقة في هذا الفلتر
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
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-start gap-2.5 relative group ${
                    isUnread
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 hover:border-emerald-500 shadow-2xs'
                      : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl overflow-hidden bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 shadow-2xs">
                    {notif.type === 'circular' ? (
                      (() => {
                        const matched = circulars.find((c) => c.title === notif.title || notif.title.includes(c.decreeNumber));
                        const imgSrc = matched?.imageUrl || '/kuwait_official_circular_1793636433802.jpg';
                        return (
                          <img
                            src={imgSrc}
                            alt="نشرة"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = '/moe-injaz-official-logo.jpeg';
                            }}
                          />
                        );
                      })()
                    ) : notif.type === 'presence' ? (
                      <Fingerprint className="w-4 h-4 text-emerald-500" />
                    ) : notif.type === 'teacherTask' ? (
                      <GraduationCap className="w-4 h-4 text-indigo-500" />
                    ) : (
                      <Bell className="w-4 h-4 text-teal-500" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {notif.type === 'circular'
                            ? 'نشرة'
                            : notif.type === 'presence'
                            ? 'بصمة'
                            : notif.type === 'teacherTask'
                            ? 'معلم'
                            : 'مهمة'}
                        </span>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                        )}
                      </div>
                      <span className="text-[9.5px] font-mono text-slate-400">
                        {notif.timestamp}
                      </span>
                    </div>

                    <h4 className={`text-xs mt-1 leading-snug line-clamp-1 ${
                      isUnread ? 'font-black text-slate-950 dark:text-white' : 'font-bold text-slate-800 dark:text-slate-200'
                    }`}>
                      {notif.title}
                    </h4>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {notif.message}
                    </p>

                    <div className="mt-1.5 flex items-center justify-between text-[10px] font-bold text-emerald-700 dark:text-emerald-400 group-hover:underline">
                      <span>عرض التفاصيل</span>
                      <ChevronLeft className="w-3 h-3 group-hover:translate-x-[-2px] transition-transform" />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Registered Users Counter Card (العدد الإجمالي للجميع + لوحة التفاصيل لمدير النظام فقط) */}
      <section className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  عدد مستخدمي التطبيق
                </h3>
                <span className="font-mono tabular-nums text-base sm:text-lg font-black text-emerald-700 dark:text-emerald-400">
                  {effectiveTotalUsers}{' '}
                  <span className="font-sans text-xs font-bold text-slate-600 dark:text-slate-300">
                    {effectiveTotalUsers === 1
                      ? 'مستخدم مسجل'
                      : effectiveTotalUsers === 2
                      ? 'مستخدمان مسجلان'
                      : 'مستخدمين مسجلين'}
                  </span>
                </span>
              </div>

              {canViewUserAnalytics && resolvedAdminAnalytics ? (
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 flex items-center gap-2 flex-wrap font-mono tabular-nums">
                  <span>{resolvedAdminAnalytics.stats.adminCount} مدير</span>
                  <span>·</span>
                  <span>{resolvedAdminAnalytics.stats.authorizedCount} مفوض</span>
                  <span>·</span>
                  <span>{resolvedAdminAnalytics.stats.employeeCount} موظف</span>
                  <span>·</span>
                  <span>نشط اليوم {resolvedAdminAnalytics.stats.activeTodayCount ?? 0}</span>
                  <span>·</span>
                  <span>{resolvedAdminAnalytics.stats.totalLoginSessions ?? 0} دخول</span>
                </p>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>التفاصيل الإدارية وسجل المستخدمين متاح لمدير النظام والمفوضين فقط.</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => void refreshUserStats()}
              disabled={isLoadingUserStats}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              title="تحديث عداد المستخدمين من قاعدة البيانات"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingUserStats ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>

            {canViewUserAnalytics && resolvedAdminAnalytics && (
              <button
                type="button"
                onClick={() => {
                  setShowUsersAnalyticsModal(true);
                  void refreshUserStats();
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="عرض سجل مستخدمي التطبيق والنشاط وتصدير التقارير"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>عرض سجل المستخدمين والنشاط</span>
              </button>
            )}

            {userIsAdmin && onOpenUserSwitcher && (
              <button
                onClick={onOpenUserSwitcher}
                type="button"
                className="px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="إدارة حسابات المستخدمين وتبديل الحساب أو إسناد الصلاحيات"
              >
                <Users className="w-3.5 h-3.5" />
                <span>إدارة المستخدمين</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Quick App Share Link (Home Screen & Direct Install), QR & Instant Update Card */}
      <section className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <LinkIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 font-semibold flex-wrap">
                <span>رابط الويب الرسمي السريع</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{APP_RELEASE_TAG}</span>
                <span aria-hidden="true">·</span>
                <span>الشاشة الرئيسية والتثبيت</span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5">
                إنشاء ومشاركة رابط التطبيق ويب (الرئيسية والتثبيت المباشر)
              </h3>
            </div>
          </div>

          {/* 1-Click Quick Type Selector: Home vs Direct Install */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => setHomeQuickLinkType('home')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                homeQuickLinkType === 'home'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              رابط الشاشة الرئيسية
            </button>
            <button
              type="button"
              onClick={() => setHomeQuickLinkType('install')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                homeQuickLinkType === 'install'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              رابط التثبيت المباشر
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
          <div className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center">
            <span className="font-mono tabular-nums text-xs text-slate-700 dark:text-slate-200 truncate dir-ltr text-left w-full select-all">
              {activeHomeQuickUrl}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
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
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedAppShareUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedAppShareUrl ? 'تم نسخ الرابط' : 'نسخ الرابط السريع'}</span>
            </button>

            <a
              href={activeHomeQuickUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              title="فتح رابط التطبيق ويب الرسمي في نافذة متصفح جديدة"
            >
              <ExternalLink className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>فتح كويب</span>
            </a>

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
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {downloadedHomeQr ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{downloadedHomeQr ? 'تم حفظ QR' : 'تحميل QR (PNG)'}</span>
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
              className="px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>واتساب</span>
            </a>

            {onOpenShareLink && (
              <button
                type="button"
                onClick={() => onOpenShareLink('home', 'quick')}
                className="px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/35 hover:border-blue-500 text-blue-800 dark:text-blue-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>نافذة الرابط و QR</span>
              </button>
            )}

            {onUpdateApp && (
              <button
                type="button"
                disabled={isUpdatingApp}
                onClick={onUpdateApp}
                className="px-3 py-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/50 text-teal-800 dark:text-teal-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-65"
                title="فحص النسخة الأحدث ومسح الكاش وتحديث التطبيق"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isUpdatingApp ? 'animate-spin' : ''}`} />
                <span>{isUpdatingApp ? 'جاري التحديث...' : 'تحديث التطبيق'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {homeQuickLinkType === 'install'
              ? 'عند فتح رابط التثبيت المباشر تظهر نافذة إضافة التطبيق للشاشة الرئيسية على الهاتف تلقائياً.'
              : 'الرابط الرسمي المباشر لفتح الشاشة الرئيسية لبوابة إنجاز عبر المتصفح.'}
          </span>

          {onOpenShareLink && (
            <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex-wrap shrink-0">
              <span className="text-slate-500 dark:text-slate-400 font-normal">روابط الأقسام:</span>
              <button
                type="button"
                onClick={() => onOpenShareLink('excellentWorkDays')}
                className="hover:underline cursor-pointer whitespace-nowrap"
              >
                الأيام الفعلية
              </button>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <button
                type="button"
                onClick={() => onOpenShareLink('aiAssistant')}
                className="hover:underline cursor-pointer whitespace-nowrap"
              >
                المساعد الذكي
              </button>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <button
                type="button"
                onClick={() => onOpenShareLink('circulars')}
                className="hover:underline cursor-pointer whitespace-nowrap"
              >
                النشرات
              </button>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <button
                type="button"
                onClick={() => onOpenShareLink('achievements')}
                className="hover:underline cursor-pointer whitespace-nowrap"
              >
                الإنجازات
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Official Circulars / Bulletins (متاحة لاطلاع وتصفح كافة المستخدمين) */}
      <section className="rounded-2xl pro-card bg-white dark:bg-slate-900 p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>النشرات والقرارات والتعاميم الرسمية</span>
              </h3>
              <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 px-2.5 py-0.5 rounded-full font-bold border border-emerald-300 dark:border-emerald-800 shadow-2xs flex items-center gap-1">
                <span>✓</span>
                <span>متاحة لجميع المستخدمين ({circulars.length})</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              النشرات والتعاميم والقرارات الصادرة متاحة للاطلاع والقراءة والتحميل لكافة الكوادر التعليمية والإدارية
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isUserAdmin(activeUser) && (
              <button
                onClick={onOpenCircularModal}
                type="button"
                className="text-xs px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1 shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة نشرة</span>
              </button>
            )}

            <button
              onClick={() => onNavigate('circulars')}
              type="button"
              className="text-xs px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 font-bold flex items-center gap-1 transition-all cursor-pointer border border-slate-200 dark:border-slate-700"
            >
              <span>أرشيف النشرات الكامل ({circulars.length})</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Filter Toggle Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <button
            type="button"
            onClick={() => setHomeCircularFilter('all')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer shrink-0 ${
              homeCircularFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-700 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            جميع النشرات والقرارات ({circulars.length})
          </button>
          <button
            type="button"
            onClick={() => setHomeCircularFilter('bulletins')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer shrink-0 ${
              homeCircularFilter === 'bulletins'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            نشرات دورية ({bulletinsCount})
          </button>
          <button
            type="button"
            onClick={() => setHomeCircularFilter('decrees')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer shrink-0 ${
              homeCircularFilter === 'decrees'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            قرارات وزارية ({decreesCount})
          </button>
          <button
            type="button"
            onClick={() => setHomeCircularFilter('admin')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer shrink-0 ${
              homeCircularFilter === 'admin'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            لوائح وإدارية ({adminCount})
          </button>
          <button
            type="button"
            onClick={() => setHomeCircularFilter('important')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1 ${
              homeCircularFilter === 'important'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <span>★</span>
            <span>هام وعاجل ({importantCirculars.length})</span>
          </button>
        </div>

        {/* Circulars Grid - Open to All Users */}
        {displayedCirculars.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
            <FileText className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {circulars.length === 0
                ? 'تم إلغاء وتفريغ كافة النشرات والتعاميم الإدارية.'
                : 'لا توجد نشرات في هذا التصنيف حالياً.'}
            </p>
            <p className="text-[11px] text-slate-500">
              {circulars.length === 0
                ? 'الأرشيف فارغ حالياً. يمكنك إضافة نشرة جديدة أو استعادة النشرات من صفحة النشرات.'
                : 'انقر أدناه لإلغاء التصفية وعرض كافة النشرات.'}
            </p>
            <button
              onClick={() => onNavigate('circulars')}
              className="mt-1 inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
            >
              <span>الانتقال إلى أرشيف النشرات</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Featured Illustrated Circular Spotlight (نشرة مميزة ومصورة في صدارة القائمة الرئيسية) */}
            {displayedCirculars[0] && (
              <div
                onClick={() => onSelectCircular(displayedCirculars[0])}
                className="rounded-3xl border border-emerald-400/70 dark:border-emerald-600/60 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/80 dark:from-emerald-950/40 dark:via-slate-900 dark:to-teal-950/30 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col md:flex-row items-center gap-4 group"
              >
                {/* Illustrated Document Photo Frame */}
                <div className="relative w-full md:w-64 h-52 sm:h-60 md:h-48 rounded-2xl overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 shadow-md bg-slate-950">
                  <img
                    src={displayedCirculars[0].imageUrl || (displayedCirculars[0].title.includes('الدوام المرن') ? '/assets/aistudio/images_17960ecd.jpeg' : '/kuwait_official_circular_1793636433802.jpg')}
                    alt={displayedCirculars[0].title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = displayedCirculars[0].title.includes('الدوام المرن')
                        ? '/assets/aistudio/images_17960ecd.jpeg'
                        : '/moe-injaz-official-logo.jpeg';
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
                  <span className="absolute top-2.5 right-2.5 text-[9px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white shadow-xs">
                    {displayedCirculars[0].category}
                  </span>
                  <span className="absolute top-2.5 left-2.5 text-[9px] font-black px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 shadow-xs">
                    ★ نشرة مصورة معتمدة
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxCircular(displayedCirculars[0]);
                    }}
                    className="absolute bottom-2.5 right-2.5 text-[10.5px] font-bold px-3 py-1.5 rounded-xl bg-black/80 hover:bg-black text-white backdrop-blur-md flex items-center gap-1.5 border border-white/20 transition-all cursor-pointer shadow-md hover:scale-105 active:scale-95"
                  >
                    <Image className="w-3.5 h-3.5 text-cyan-400" />
                    <span>معاينة وتكبير الصورة 🔍</span>
                  </button>
                </div>

                {/* Info and Actions */}
                <div className="flex-1 min-w-0 space-y-2 text-right w-full">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span className="text-[10px] font-mono font-black text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/80 px-2 py-0.5 rounded-md border border-emerald-300 dark:border-emerald-700">
                      {displayedCirculars[0].decreeNumber}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                      {displayedCirculars[0].issueDate}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      · {displayedCirculars[0].issuer}
                    </span>
                  </div>

                  <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {displayedCirculars[0].title}
                  </h4>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {displayedCirculars[0].summary}
                  </p>

                  <div className="pt-1.5 flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLightboxCircular(displayedCirculars[0]);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                    >
                      <Image className="w-3.5 h-3.5 text-cyan-400" />
                      <span>معاينة الصورة الأصلية 🖼️</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCircular(displayedCirculars[0]);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>قراءة وتحميل مستند PDF 📄</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Circulars Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
              {displayedCirculars.map((circ) => (
                <div
                  key={circ.id}
                  onClick={() => onSelectCircular(circ)}
                  className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer flex flex-col shadow-xs"
                >
                  {/* Taller, crystal clear document image container */}
                  <div className="relative h-48 sm:h-52 bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <img
                      src={circ.imageUrl || (circ.title.includes('الدوام المرن') ? '/assets/aistudio/images_17960ecd.jpeg' : '/kuwait_official_circular_1793636433802.jpg')}
                      alt={circ.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = circ.title.includes('الدوام المرن')
                          ? '/assets/aistudio/images_17960ecd.jpeg'
                          : '/moe-injaz-official-logo.jpeg';
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
                    
                    <span className="absolute top-2.5 right-2.5 text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/70 text-white backdrop-blur-sm border border-white/10">
                      {circ.category}
                    </span>

                    {circ.isImportant ? (
                      <span className="absolute top-2.5 left-2.5 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 shadow-md flex items-center gap-1">
                        <span>★</span>
                        <span>هام وعاجل</span>
                      </span>
                    ) : (
                      <span className="absolute top-2.5 left-2.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600/90 text-white backdrop-blur-sm">
                        نشرة معتمدة ✓
                      </span>
                    )}

                    {/* Direct image zoom button on the card image */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLightboxCircular(circ);
                      }}
                      className="absolute bottom-2.5 right-2.5 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-black/80 hover:bg-black text-white backdrop-blur-md flex items-center gap-1 border border-white/20 transition-all cursor-pointer shadow-md group-hover:scale-105 active:scale-95"
                      title="معاينة وتكبير صورة النشرة"
                    >
                      <Image className="w-3 h-3 text-cyan-400" />
                      <span>معاينة الصورة 🔍</span>
                    </button>

                    <span className="absolute bottom-2.5 left-2.5 text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/70 text-emerald-300 backdrop-blur-sm flex items-center gap-1 border border-white/10">
                      <FileText className="w-3 h-3 text-emerald-400" />
                      <span>PDF معتمد</span>
                    </span>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-emerald-700 dark:text-emerald-400 font-black font-mono">
                          {circ.decreeNumber}
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 font-bold text-[9px] border border-red-200 dark:border-red-900">
                          PDF
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-2 mt-1 leading-snug">
                        {circ.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1.5 leading-relaxed">
                        {circ.summary}
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center justify-between text-[10px] text-slate-400 mb-2">
                        <span className="truncate max-w-[130px] font-medium">{circ.issuer}</span>
                        <span className="font-mono tabular-nums">{circ.issueDate}</span>
                      </div>

                      {/* Dual Action Buttons: View Image 🖼️ & Read PDF 📄 */}
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxCircular(circ);
                          }}
                          className="text-[10.5px] font-bold text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 py-1.5 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors flex items-center justify-center gap-1 cursor-pointer border border-slate-200 dark:border-slate-700"
                        >
                          <Image className="w-3.5 h-3.5 text-cyan-500" />
                          <span>عرض الصورة 🖼️</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectCircular(circ);
                          }}
                          className="text-[10.5px] font-bold text-emerald-800 dark:text-emerald-300 py-1.5 px-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 transition-colors flex items-center justify-center gap-1 cursor-pointer border border-emerald-200 dark:border-emerald-800"
                        >
                          <FileText className="w-3.5 h-3.5 text-emerald-600" />
                          <span>قراءة PDF 📄</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Memory & Multi-user isolation banner */}
      <section className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-emerald-600 shrink-0" />
          <div>
            <p className="font-bold flex items-center gap-1.5 flex-wrap">
              <span>ذاكرة البيانات: {activeUser.name}</span>
              {isUserAdmin(activeUser) ? (
                <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 shadow-xs">
                  مدير النظام
                </span>
              ) : (
                <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300">
                  موظف
                </span>
              )}
              <span>·</span>
              <span className="font-mono text-emerald-800 dark:text-emerald-300">الرقم المدني: {activeUser.civilId || activeUser.employeeNumber}</span>
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
              جميع مهامك وإنجازاتك محفوظة بشكل خاص ودائم في جهازك وتتزامن مع ملفك.
            </p>
          </div>
        </div>
        <button
          onClick={() => onNavigate('tasks')}
          type="button"
          className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium text-xs hover:bg-emerald-500 transition-colors cursor-pointer"
        >
          ابدأ يومك
        </button>
      </section>

      {/* High-Resolution Illustrated Circular Image Lightbox Modal */}
      {lightboxCircular && (
        <ImageLightboxModal
          circular={lightboxCircular}
          onClose={() => setLightboxCircular(null)}
        />
      )}

      {/* Admin & Delegated Admin App Users Analytics Dashboard Modal */}
      {canViewUserAnalytics && showUsersAnalyticsModal && resolvedAdminAnalytics && (
        <UsersAnalyticsModal
          analytics={resolvedAdminAnalytics}
          adminName={activeUser.name}
          isLoading={isLoadingUserStats}
          onRefresh={() => void refreshUserStats()}
          onOpenUserSwitcher={userIsAdmin ? onOpenUserSwitcher : undefined}
          onClose={() => setShowUsersAnalyticsModal(false)}
        />
      )}
    </div>
  );
};
