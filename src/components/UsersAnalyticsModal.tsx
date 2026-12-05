/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Users,
  Crown,
  ShieldCheck,
  Building,
  X,
  RefreshCw,
  Search,
  UserCheck,
  Fingerprint,
  Mail,
  RotateCcw,
  FileSpreadsheet,
  FileText,
  Printer,
  Clock,
  Activity,
  BarChart3,
  Phone,
  Smartphone,
  ArrowUpDown,
  Eye,
  Globe,
} from 'lucide-react';
import type { AppUserAdminAnalytics, AppUserRecentEntry, AppViewerEntry } from '../types.ts';
import {
  downloadUsersAnalyticsPdf,
  exportUsersAnalyticsToExcelCsv,
  formatKuwaitDateTime,
  formatRelativeActivityArabic,
  getActivityEventArabicLabel,
  getLoginMethodArabicLabel,
  getSectionArabicLabel,
  printUsersAnalyticsReport,
} from '../utils/usersAnalyticsExportHelper.ts';

interface UsersAnalyticsModalProps {
  analytics: AppUserAdminAnalytics;
  adminName?: string;
  isLoading?: boolean;
  onRefresh: () => void;
  onOpenUserSwitcher?: () => void;
  onClose: () => void;
}

type RoleFilter = 'all' | 'admin' | 'authorized' | 'employee';
type ActivityFilter = 'all' | 'today' | 'week' | 'none';
type SortField = 'lastActive' | 'loginCount' | 'newest' | 'name';
type ActiveViewTab = 'users' | 'viewers' | 'timeline';
type ViewerTypeFilter = 'all' | 'online' | 'guest' | 'registered';
type BreakdownMode = 'departments' | 'sections';

function getKuwaitTodayKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kuwait',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export const UsersAnalyticsModal: React.FC<UsersAnalyticsModalProps> = ({
  analytics,
  adminName,
  isLoading = false,
  onRefresh,
  onOpenUserSwitcher,
  onClose,
}) => {
  const [activeViewTab, setActiveViewTab] = useState<ActiveViewTab>('users');
  const [breakdownMode, setBreakdownMode] = useState<BreakdownMode>('departments');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [selectedUserForTimeline, setSelectedUserForTimeline] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('lastActive');
  const [viewerTypeFilter, setViewerTypeFilter] = useState<ViewerTypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  const { stats, recentUsers, recentActivities = [], viewerSummary, viewers = [] } = analytics;
  const todayKey = useMemo(() => getKuwaitTodayKey(), []);
  const sevenDaysAgoMs = useMemo(() => Date.now() - 7 * 24 * 60 * 60 * 1000, []);

  const matchesActivityFilter = (entry: AppUserRecentEntry, filter: ActivityFilter): boolean => {
    if (filter === 'all') return true;
    const activeIso = entry.lastActiveAt || entry.lastLoginAt;
    if (filter === 'none') {
      return !activeIso && (entry.loginCount ?? 0) === 0;
    }
    if (!activeIso) return false;
    const ms = Date.parse(activeIso);
    if (!Number.isFinite(ms)) return false;
    if (filter === 'today') {
      try {
        const entryDay = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Kuwait',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date(ms));
        return entryDay === todayKey;
      } catch {
        return new Date(ms).toISOString().slice(0, 10) === todayKey;
      }
    }
    if (filter === 'week') {
      return ms >= sevenDaysAgoMs;
    }
    return true;
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = recentUsers.filter((entry) => {
      if (roleFilter === 'admin' && entry.role !== 'admin') return false;
      if (roleFilter === 'authorized' && !entry.isAuthorizedByAdmin) return false;
      if (roleFilter === 'employee' && (entry.role === 'admin' || entry.isAuthorizedByAdmin)) {
        return false;
      }
      if (!matchesActivityFilter(entry, activityFilter)) return false;
      if (departmentFilter !== 'all' && (entry.department || 'غير محدد') !== departmentFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          entry.name,
          entry.civilId || '',
          entry.phone || '',
          entry.email || '',
          entry.jobTitle,
          entry.department,
          entry.workplace || '',
          entry.zone || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortField === 'loginCount') {
        const diff = (b.loginCount ?? 0) - (a.loginCount ?? 0);
        if (diff !== 0) return diff;
      } else if (sortField === 'name') {
        return a.name.localeCompare(b.name, 'ar');
      } else if (sortField === 'newest') {
        const aCreate = Date.parse(a.createdAtIso || a.joinDate) || 0;
        const bCreate = Date.parse(b.createdAtIso || b.joinDate) || 0;
        if (bCreate !== aCreate) return bCreate - aCreate;
      }
      const aActive = Date.parse(a.lastActiveAt || a.lastLoginAt || a.createdAtIso || a.joinDate) || 0;
      const bActive = Date.parse(b.lastActiveAt || b.lastLoginAt || b.createdAtIso || b.joinDate) || 0;
      return bActive - aActive;
    });
  }, [recentUsers, roleFilter, activityFilter, departmentFilter, searchQuery, sortField, todayKey, sevenDaysAgoMs]);

  const filteredViewers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return viewers.filter((v) => {
      if (viewerTypeFilter === 'online' && !v.isOnlineNow) return false;
      if (viewerTypeFilter === 'guest' && v.viewerType !== 'guest') return false;
      if (viewerTypeFilter === 'registered' && v.viewerType !== 'registered') return false;
      if (q) {
        const hay = [
          v.label,
          v.civilId || '',
          v.deviceSummary || '',
          getSectionArabicLabel(v.lastSection),
          ...v.visitedSections.map((s) => getSectionArabicLabel(s.section)),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [viewers, viewerTypeFilter, searchQuery]);

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recentActivities.filter((act) => {
      if (selectedUserForTimeline && act.appUserId !== selectedUserForTimeline.id) {
        return false;
      }
      if (eventTypeFilter !== 'all' && act.eventType !== eventTypeFilter) {
        return false;
      }
      if (q) {
        const hay = [
          act.userName,
          act.civilId || '',
          getSectionArabicLabel(act.section),
          getLoginMethodArabicLabel(act.loginMethod),
          act.deviceSummary || '',
          act.details || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [recentActivities, selectedUserForTimeline, eventTypeFilter, searchQuery]);

  const roleBreakdown = useMemo(() => {
    const total = Math.max(stats.totalUsers, 1);
    const standardEmployees = Math.max(
      0,
      stats.totalUsers - stats.adminCount - stats.authorizedCount
    );
    const items: Array<{
      key: Exclude<RoleFilter, 'all'>;
      label: string;
      count: number;
      barClass: string;
      textClass: string;
    }> = [
      {
        key: 'admin',
        label: 'مديرو النظام',
        count: stats.adminCount,
        barClass: 'bg-amber-500',
        textClass: 'text-amber-700 dark:text-amber-400',
      },
      {
        key: 'authorized',
        label: 'المفوضون بالصلاحيات',
        count: stats.authorizedCount,
        barClass: 'bg-cyan-600',
        textClass: 'text-cyan-700 dark:text-cyan-400',
      },
      {
        key: 'employee',
        label: 'الموظفون المسجلون',
        count: standardEmployees > 0 ? standardEmployees : stats.employeeCount,
        barClass: 'bg-emerald-600',
        textClass: 'text-emerald-700 dark:text-emerald-400',
      },
    ];
    return items.map((item) => ({
      ...item,
      percentage: Math.round((item.count / total) * 100),
    }));
  }, [stats]);

  const topSectionGlobal = stats.topAppSections?.[0];

  const hasActiveFilter =
    roleFilter !== 'all' ||
    activityFilter !== 'all' ||
    departmentFilter !== 'all' ||
    viewerTypeFilter !== 'all' ||
    searchQuery.trim().length > 0 ||
    selectedUserForTimeline !== null ||
    eventTypeFilter !== 'all';

  const resetFilters = () => {
    setRoleFilter('all');
    setActivityFilter('all');
    setDepartmentFilter('all');
    setViewerTypeFilter('all');
    setSelectedUserForTimeline(null);
    setEventTypeFilter('all');
    setSearchQuery('');
  };

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (roleFilter !== 'all') {
      parts.push(
        roleFilter === 'admin'
          ? 'مديرو النظام'
          : roleFilter === 'authorized'
          ? 'المفوضون'
          : 'الموظفون'
      );
    }
    if (activityFilter !== 'all') {
      parts.push(
        activityFilter === 'today'
          ? 'نشط اليوم'
          : activityFilter === 'week'
          ? 'نشط خلال 7 أيام'
          : 'بدون نشاط مسجل'
      );
    }
    if (departmentFilter !== 'all') parts.push(departmentFilter);
    if (searchQuery.trim()) parts.push(`بحث: ${searchQuery.trim()}`);
    return parts.length > 0 ? parts.join(' · ') : undefined;
  }, [roleFilter, activityFilter, departmentFilter, searchQuery]);

  const formattedUpdatedTime = useMemo(() => {
    try {
      return new Date(stats.updatedAt).toLocaleTimeString('ar-KW', {
        timeZone: 'Asia/Kuwait',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  }, [stats.updatedAt]);

  const handleExportExcel = () => {
    exportUsersAnalyticsToExcelCsv(filteredUsers, stats, activeFilterSummary);
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      await downloadUsersAnalyticsPdf({
        entries: filteredUsers,
        stats,
        adminName,
        filterNote: activeFilterSummary,
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = () => {
    printUsersAnalyticsReport({
      entries: filteredUsers,
      stats,
      adminName,
      filterNote: activeFilterSummary,
    });
  };

  const handleInspectUserTimeline = (entry: AppUserRecentEntry) => {
    setSelectedUserForTimeline({ id: entry.id, name: entry.name });
    setActiveViewTab('timeline');
  };

  const handleInspectViewerTimeline = (viewer: AppViewerEntry) => {
    setSelectedUserForTimeline({ id: viewer.visitorId, name: viewer.label });
    setActiveViewTab('timeline');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden my-auto max-h-[94vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/95 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                مركز متابعة المشاهدين والمسجلين في التطبيق
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  صلاحيات مدير النظام الكاملة
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  المصدر:{' '}
                  {stats.source === 'database' ? 'قاعدة البيانات السحابية' : 'البيانات المحلية'}
                </span>
                {formattedUpdatedTime && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">آخر تحديث {formattedUpdatedTime}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredUsers.length === 0}
              className="px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              title="تنزيل سجل المستخدمين والنشاط بصيغة Excel عربية"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>تصدير Excel</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={isExportingPdf || filteredUsers.length === 0}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              title="حفظ كشف رسمي بصيغة PDF"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>{isExportingPdf ? 'جارٍ التجهيز...' : 'تصدير PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              disabled={filteredUsers.length === 0}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              title="طباعة الكشف"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة</span>
            </button>

            {onOpenUserSwitcher && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUserSwitcher();
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Users className="w-3.5 h-3.5" />
                <span>إدارة المستخدمين</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
          {/* Top 4 KPI Cards (Registered + Viewers/Visitors + Activity + Top Section) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-bold">إجمالي المسجلين</span>
                <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="mt-2 text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
                {stats.totalUsers}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {stats.adminCount} مدير · {stats.authorizedCount} مفوض · {stats.employeeCount} موظف
              </p>
            </div>

            <button
              type="button"
              onClick={() => setActiveViewTab('viewers')}
              className="p-3.5 rounded-xl bg-emerald-50/65 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 text-right hover:border-emerald-400 transition-colors cursor-pointer"
              title="اضغط لعرض قائمة المشاهدين والزوار بالتفصيل"
            >
              <div className="flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
                <span className="font-bold">المشاهدون والزوار</span>
                <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
                  {viewers.length}
                </span>
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                  ({viewerSummary?.onlineNowCount ?? 0} متصل الآن)
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                {viewerSummary?.guestViewersCount ?? 0} زائر · {viewerSummary?.totalPageViews ?? (stats.totalSectionVisits ?? 0)} مشاهدة
              </p>
            </button>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-bold">مرات الدخول والزيارات</span>
                <Clock className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              </div>
              <div className="mt-2 text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
                {stats.totalLoginSessions ?? 0}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                نشط اليوم: {stats.activeTodayCount ?? 0} · {stats.totalSectionVisits ?? 0} زيارة قسم
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-bold">أكثر قسم مشاهدة</span>
                <BarChart3 className="w-4 h-4 text-amber-500" />
              </div>
              <div className="mt-2 text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate">
                {topSectionGlobal ? getSectionArabicLabel(topSectionGlobal.section) : 'لا توجد بيانات'}
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Google: {stats.googleLinkedCount} · Face ID: {stats.faceIdEnabledCount}
              </p>
            </div>
          </div>

          {/* Breakdown Grid: Role & Activity + Department / Top Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Role & Recency Filter Panel */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>التوزيع حسب الدور والنشاط</span>
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  اضغط للتصفية
                </span>
              </div>

              <div className="space-y-2">
                {roleBreakdown.map((item) => {
                  const isSelected = roleFilter === item.key;
                  const pct =
                    stats.totalUsers > 0 ? Math.round((item.count / stats.totalUsers) * 100) : 0;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setRoleFilter(isSelected ? 'all' : item.key)}
                      className={`w-full text-right p-2.5 rounded-xl border transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className={`font-bold ${item.textClass}`}>{item.label}</span>
                        <span className="font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                          {item.count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.barClass} transition-all`}
                          style={{ width: `${Math.min(100, Math.max(pct, item.count > 0 ? 4 : 0))}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Activity Recency Segmented Control */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl flex-wrap">
                  {(
                    [
                      { key: 'all', label: 'الكل' },
                      { key: 'today', label: 'نشط اليوم' },
                      { key: 'week', label: 'آخر 7 أيام' },
                      { key: 'none', label: 'بدون نشاط مسجل' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setActivityFilter(opt.key)}
                      className={`flex-1 px-2.5 py-1.5 text-[11px] font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        activityFilter === opt.key
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Department vs Top App Sections Toggle Panel */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setBreakdownMode('departments')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                      breakdownMode === 'departments'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Building className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>حسب الإدارة / الجهة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBreakdownMode('sections')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                      breakdownMode === 'sections'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>أكثر الأقسام استخداماً</span>
                  </button>
                </div>

                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {breakdownMode === 'departments'
                    ? `${stats.byDepartment.length} جهات`
                    : `${stats.topAppSections?.length || 0} أقسام`}
                </span>
              </div>

              {breakdownMode === 'departments' ? (
                stats.byDepartment.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                    لا توجد بيانات إدارات مصنفة بعد.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pl-1">
                    {stats.byDepartment.map((dept) => {
                      const isSelected = departmentFilter === dept.department;
                      return (
                        <button
                          key={dept.department}
                          type="button"
                          onClick={() =>
                            setDepartmentFilter(isSelected ? 'all' : dept.department)
                          }
                          className={`w-full text-right p-2 rounded-xl border transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-950/40'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs mb-1">
                            <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                              {dept.department}
                            </span>
                            <span className="font-mono tabular-nums font-bold text-slate-600 dark:text-slate-300 shrink-0">
                              {dept.count} ({dept.percentage}%)
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-cyan-600 transition-all"
                              style={{
                                width: `${Math.min(100, Math.max(dept.percentage, dept.count > 0 ? 4 : 0))}%`,
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )
              ) : !stats.topAppSections || stats.topAppSections.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  سيظهر ترتيب الأقسام الأكثر استخداماً تلقائياً مع تنقل المستخدمين في التطبيق.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pl-1">
                  {stats.topAppSections.map((sec) => (
                    <div
                      key={sec.section}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {getSectionArabicLabel(sec.section)}
                        </span>
                        <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                          {sec.visits} زيارة ({sec.percentage}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{
                            width: `${Math.min(100, Math.max(sec.percentage, sec.visits > 0 ? 5 : 0))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Main Section Switcher + Search + Sort Toolbar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl flex-wrap">
                  <button
                    type="button"
                    onClick={() => setActiveViewTab('users')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                      activeViewTab === 'users'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>المسجلون في التطبيق</span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      ({filteredUsers.length})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveViewTab('viewers')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                      activeViewTab === 'viewers'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>المشاهدون والزوار</span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      ({filteredViewers.length})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveViewTab('timeline')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                      activeViewTab === 'timeline'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>سجل الحركات والزيارات</span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      ({filteredActivities.length})
                    </span>
                  </button>
                </div>

                {selectedUserForTimeline && activeViewTab === 'timeline' && (
                  <button
                    type="button"
                    onClick={() => setSelectedUserForTimeline(null)}
                    className="text-xs font-bold text-cyan-700 dark:text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>الحساب / المشاهد: {selectedUserForTimeline.name}</span>
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>إعادة ضبط التصفية</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                {activeViewTab === 'users' ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={sortField}
                      onChange={(e) => setSortField(e.target.value as SortField)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
                      aria-label="ترتيب المستخدمين"
                    >
                      <option value="lastActive">الأحدث نشاطاً</option>
                      <option value="loginCount">الأكثر استخداماً</option>
                      <option value="newest">الأحدث تسجيلاً</option>
                      <option value="name">الاسم أبجدياً</option>
                    </select>
                  </div>
                ) : activeViewTab === 'viewers' ? (
                  <select
                    value={viewerTypeFilter}
                    onChange={(e) => setViewerTypeFilter(e.target.value as ViewerTypeFilter)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer shrink-0"
                    aria-label="تصفية المشاهدين"
                  >
                    <option value="all">جميع المشاهدين ({viewers.length})</option>
                    <option value="online">المتصلون الآن ({viewerSummary?.onlineNowCount ?? 0})</option>
                    <option value="guest">الزوار بدون حساب ({viewerSummary?.guestViewersCount ?? 0})</option>
                    <option value="registered">المسجلون النشطون</option>
                  </select>
                ) : (
                  <select
                    value={eventTypeFilter}
                    onChange={(e) => setEventTypeFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer shrink-0"
                    aria-label="نوع النشاط"
                  >
                    <option value="all">جميع الحركات</option>
                    <option value="viewer_visit">مشاهدات التطبيق (زوار)</option>
                    <option value="viewer_section">تصفح الأقسام (زوار)</option>
                    <option value="login">عمليات تسجيل الدخول</option>
                    <option value="session_restore">فتح التطبيق (مسجلين)</option>
                    <option value="section_visit">زيارات الأقسام (مسجلين)</option>
                    <option value="register">تسجيل حساب جديد</option>
                  </select>
                )}

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث بالاسم أو الرقم المدني أو الجهاز..."
                    className="w-full pr-8 pl-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            {activeViewTab === 'users' ? (
              filteredUsers.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                  <p>لا توجد نتائج مطابقة لعوامل التصفية الحالية.</p>
                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      عرض جميع المستخدمين
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">المستخدم</th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">الرقم المدني والهاتف</th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">المسمى والإدارة</th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">الدور والتوثيق</th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap text-center">مرات الدخول</th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">آخر نشاط ووسيلة الدخول</th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">أكثر الأقسام استخداماً</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredUsers.map((entry) => {
                        const lastActiveIso = entry.lastActiveAt || entry.lastLoginAt;
                        const topSecsText =
                          entry.topSections && entry.topSections.length > 0
                            ? entry.topSections
                                .map((s) => `${getSectionArabicLabel(s.section)} (${s.count})`)
                                .join(' · ')
                            : entry.lastSection
                            ? getSectionArabicLabel(entry.lastSection)
                            : '—';

                        return (
                          <tr
                            key={entry.id}
                            onClick={() => handleInspectUserTimeline(entry)}
                            className="hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                            title="اضغط لعرض سجل حركات وزيارات هذا المستخدم"
                          >
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={`w-7 h-7 rounded-lg ${entry.avatarColor || 'bg-emerald-600'} text-white font-bold text-xs flex items-center justify-center shrink-0`}
                                >
                                  {entry.name.trim().charAt(0) || 'م'}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 dark:text-white">
                                    {entry.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                                    {entry.email || `انضم ${entry.joinDate || '—'}`}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap font-mono tabular-nums">
                              <div className="text-slate-800 dark:text-slate-200 font-semibold">
                                {entry.civilId || '—'}
                              </div>
                              <div
                                className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1"
                                dir="ltr"
                              >
                                <Phone className="w-3 h-3 shrink-0" />
                                <span>{entry.phone || '—'}</span>
                              </div>
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[190px]">
                                {entry.jobTitle || 'موظف'}
                              </div>
                              <div
                                className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[190px]"
                                title={entry.workplace || entry.department}
                              >
                                {entry.workplace || entry.department}
                              </div>
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="space-y-0.5">
                                <div>
                                  {entry.role === 'admin' ? (
                                    <span className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                                      <Crown className="w-3 h-3" />
                                      <span>مدير النظام</span>
                                    </span>
                                  ) : entry.isAuthorizedByAdmin ? (
                                    <span className="font-bold text-cyan-700 dark:text-cyan-400">
                                      مفوض بالصلاحيات
                                    </span>
                                  ) : (
                                    <span className="font-medium text-slate-600 dark:text-slate-400">
                                      موظف
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                  <span
                                    className={
                                      entry.hasGoogleLinked
                                        ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                        : 'opacity-45'
                                    }
                                    title={entry.hasGoogleLinked ? 'مرتبط بـ Google' : 'بدون Google'}
                                  >
                                    <Mail className="w-3 h-3 inline ml-0.5" />
                                    Google
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={
                                      entry.hasFaceIdEnabled
                                        ? 'text-cyan-600 dark:text-cyan-400 font-semibold'
                                        : 'opacity-45'
                                    }
                                    title={entry.hasFaceIdEnabled ? 'Face ID مفعل' : 'Face ID غير مفعل'}
                                  >
                                    <Fingerprint className="w-3 h-3 inline ml-0.5" />
                                    Face ID
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap text-center">
                              <div className="font-mono tabular-nums font-black text-sm text-emerald-700 dark:text-emerald-400">
                                {entry.loginCount ?? 0}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                {entry.joinDate ? `منذ ${entry.joinDate}` : 'جلسة'}
                              </div>
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="font-bold text-slate-800 dark:text-slate-200">
                                {formatRelativeActivityArabic(lastActiveIso)}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                {lastActiveIso ? formatKuwaitDateTime(lastActiveIso) : '—'}
                              </div>
                              {entry.lastLoginMethod && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  عبر: {getLoginMethodArabicLabel(entry.lastLoginMethod)}
                                </div>
                              )}
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="text-slate-700 dark:text-slate-300 font-medium max-w-[200px] truncate" title={topSecsText}>
                                {topSecsText}
                              </div>
                              {entry.lastDeviceSummary && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate max-w-[200px]">
                                  <Smartphone className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{entry.lastDeviceSummary}</span>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : activeViewTab === 'viewers' ? (
              filteredViewers.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                  <p>لا توجد مشاهدات أو زيارات مسجلة مطابقة لعوامل التصفية الحالية.</p>
                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      عرض جميع المشاهدين
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">المشاهد / الحساب</th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">الحالة</th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap text-center">المشاهدات</th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">آخر قسم والأقسام المتصفحة</th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">الجهاز والمتصفح</th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">آخر ظهور وأول زيارة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredViewers.map((viewer) => {
                        const sectionsLabel =
                          viewer.visitedSections.length > 0
                            ? viewer.visitedSections
                                .map((s) => `${getSectionArabicLabel(s.section)} (${s.count})`)
                                .join(' · ')
                            : getSectionArabicLabel(viewer.lastSection);
                        return (
                          <tr
                            key={viewer.visitorId}
                            onClick={() => handleInspectViewerTimeline(viewer)}
                            className="hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                            title="اضغط لعرض سجل مشاهدات وتنقلات هذا الزائر"
                          >
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={`w-7 h-7 rounded-lg text-white font-bold text-xs flex items-center justify-center shrink-0 ${
                                    viewer.viewerType === 'guest'
                                      ? 'bg-slate-700 dark:bg-slate-600'
                                      : viewer.role === 'admin'
                                      ? 'bg-amber-600'
                                      : 'bg-emerald-600'
                                  }`}
                                >
                                  {viewer.viewerType === 'guest' ? (
                                    <Globe className="w-3.5 h-3.5" />
                                  ) : (
                                    viewer.label.trim().charAt(0) || 'م'
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 dark:text-white">
                                    {viewer.label}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {viewer.viewerType === 'guest'
                                      ? 'مشاهد بدون حساب'
                                      : viewer.civilId
                                      ? `مسجل · ${viewer.civilId}`
                                      : 'مستخدم مسجل'}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap">
                              {viewer.isOnlineNow ? (
                                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
                                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                  <span>متصل الآن</span>
                                </span>
                              ) : (
                                <span className="font-semibold text-slate-500 dark:text-slate-400">
                                  {formatRelativeActivityArabic(viewer.lastSeenAt)}
                                </span>
                              )}
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap text-center">
                              <span className="font-mono tabular-nums font-black text-sm text-emerald-700 dark:text-emerald-400">
                                {viewer.totalViews}
                              </span>
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-800 dark:text-slate-200">
                                {getSectionArabicLabel(viewer.lastSection)}
                              </div>
                              <div
                                className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[230px]"
                                title={sectionsLabel}
                              >
                                {sectionsLabel}
                              </div>
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1 truncate max-w-[210px]">
                                <Smartphone className="w-3 h-3 shrink-0 text-slate-400" />
                                <span className="truncate">{viewer.deviceSummary || 'متصفح ويب'}</span>
                              </div>
                            </td>

                            <td className="py-2.5 px-3 whitespace-nowrap font-mono tabular-nums">
                              <div className="text-slate-800 dark:text-slate-200 font-semibold">
                                {formatKuwaitDateTime(viewer.lastSeenAt)}
                              </div>
                              <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                                أول زيارة: {formatKuwaitDateTime(viewer.firstSeenAt)}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : filteredActivities.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <p>لا توجد حركات أو زيارات مسجلة مطابقة لعوامل البحث الحالية.</p>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    عرض جميع الحركات
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-right border-collapse text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3.5 font-bold whitespace-nowrap">التوقيت</th>
                      <th className="py-2.5 px-3.5 font-bold whitespace-nowrap">المستخدم</th>
                      <th className="py-2.5 px-3.5 font-bold whitespace-nowrap">نوع الحركة</th>
                      <th className="py-2.5 px-3.5 font-bold whitespace-nowrap">القسم / الوسيلة</th>
                      <th className="py-2.5 px-3.5 font-bold whitespace-nowrap">الجهاز والتفاصيل</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredActivities.map((act) => (
                      <tr
                        key={act.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-3.5 whitespace-nowrap font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {formatRelativeActivityArabic(act.occurredAt)}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatKuwaitDateTime(act.occurredAt)}
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {act.userName}
                          </div>
                          {act.civilId && (
                            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {act.civilId}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap font-bold">
                          <span
                            className={
                              act.eventType === 'login' || act.eventType === 'register'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : act.eventType === 'session_restore'
                                ? 'text-cyan-700 dark:text-cyan-400'
                                : 'text-slate-700 dark:text-slate-300'
                            }
                          >
                            {getActivityEventArabicLabel(act.eventType)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {act.section && <span>{getSectionArabicLabel(act.section)}</span>}
                          {act.section && act.loginMethod && <span className="mx-1.5 text-slate-400">·</span>}
                          {act.loginMethod && (
                            <span className="text-slate-500 dark:text-slate-400">
                              {getLoginMethodArabicLabel(act.loginMethod)}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-500 dark:text-slate-400">
                          <div className="truncate max-w-[260px]" title={act.details || act.deviceSummary}>
                            {act.deviceSummary || act.details || '—'}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
