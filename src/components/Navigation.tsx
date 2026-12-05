/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  CheckSquare,
  Award,
  FileText,
  LayoutDashboard,
  Briefcase,
  Bot,
  Fingerprint,
  GraduationCap,
  CalendarClock,
  CalendarRange,
  CalendarDays,
  MessageSquarePlus,
  FolderArchive,
  BookOpenCheck,
  Pin,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext.tsx';
import {
  WorkspacePreferences,
  WORKSPACE_PREFS_UPDATED_EVENT,
  getWorkspacePreferences,
  saveWorkspacePreferences,
} from '../utils/workspacePreferences.ts';

export type TabType =
  | 'home'
  | 'attendance'
  | 'teacherAttendance'
  | 'lessonPrep'
  | 'overtime'
  | 'leaves'
  | 'calendar'
  | 'tasks'
  | 'achievements'
  | 'archive'
  | 'aiAssistant'
  | 'services'
  | 'circulars'
  | 'suggestions';

interface NavigationProps {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  onPrefetchTab?: (tab: TabType) => void;
  pendingTasksCount: number;
  pendingSuggestionsCount?: number;
  isCompactFrame?: boolean;
  userId?: string;
  userJobTitle?: string;
}

interface NavTabItem {
  id: TabType;
  label: string;
  mobileLabel: string;
  icon: React.ElementType;
  badge?: number;
}

export const Navigation: React.FC<NavigationProps> = React.memo(({
  activeTab,
  onChangeTab,
  onPrefetchTab,
  pendingTasksCount,
  pendingSuggestionsCount = 0,
  isCompactFrame = false,
  userId = 'default',
  userJobTitle,
}) => {
  const { isEn, t } = useLanguage();
  const [prefs, setPrefs] = useState<WorkspacePreferences>(() =>
    getWorkspacePreferences(userId, userJobTitle)
  );

  useEffect(() => {
    setPrefs(getWorkspacePreferences(userId, userJobTitle));
  }, [userId, userJobTitle]);

  useEffect(() => {
    const onUpdated = () => {
      setPrefs(getWorkspacePreferences(userId, userJobTitle));
    };
    window.addEventListener(WORKSPACE_PREFS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(WORKSPACE_PREFS_UPDATED_EVENT, onUpdated);
  }, [userId, userJobTitle]);

  const togglePinTab = (tabId: TabType, e: React.MouseEvent) => {
    e.stopPropagation();
    setPrefs((prev) => {
      const exists = prev.pinnedTabs.includes(tabId);
      const pinnedTabs = exists
        ? prev.pinnedTabs.filter((id) => id !== tabId)
        : [tabId, ...prev.pinnedTabs].slice(0, 6);
      return saveWorkspacePreferences(userId, { ...prev, pinnedTabs });
    });
  };

  const primaryTabs: NavTabItem[] = [
    {
      id: 'home',
      label: t('الرئيسية', 'Home'),
      mobileLabel: t('الرئيسية', 'Home'),
      icon: LayoutDashboard,
    },
    {
      id: 'attendance',
      label: t('البصمة والدوام', 'Attendance & Shifts'),
      mobileLabel: t('البصمة', 'Shifts'),
      icon: Fingerprint,
    },
    {
      id: 'teacherAttendance',
      label: t('بصمة المعلمين', 'Teachers Attendance'),
      mobileLabel: t('المعلمين', 'Teachers'),
      icon: GraduationCap,
    },
    {
      id: 'lessonPrep',
      label: t('تحضير الدروس الذكي', 'Smart Lesson Prep'),
      mobileLabel: t('التحضير', 'Lessons'),
      icon: BookOpenCheck,
    },
    {
      id: 'overtime',
      label: t('الأعمال الإضافية', 'Overtime Days'),
      mobileLabel: t('الإضافي', 'Overtime'),
      icon: CalendarClock,
    },
    {
      id: 'leaves',
      label: t('دليل الإجازات', 'Leaves Guide'),
      mobileLabel: t('الإجازات', 'Leaves'),
      icon: CalendarRange,
    },
    {
      id: 'calendar',
      label: t('الرزنامة الدراسية', 'Academic Calendar'),
      mobileLabel: t('الرزنامة', 'Calendar'),
      icon: CalendarDays,
    },
  ];

  const workspaceTabs: NavTabItem[] = [
    {
      id: 'tasks',
      label: t('المهام اليومية', 'Daily Tasks'),
      mobileLabel: t('المهام', 'Tasks'),
      icon: CheckSquare,
      badge: pendingTasksCount > 0 ? pendingTasksCount : undefined,
    },
    {
      id: 'aiAssistant',
      label: t('المساعد الذكي', 'AI Assistant'),
      mobileLabel: t('المساعد', 'AI'),
      icon: Bot,
    },
    {
      id: 'achievements',
      label: t('سجل إنجازاتي', 'Achievements'),
      mobileLabel: t('إنجازاتي', 'Awards'),
      icon: Award,
    },
    {
      id: 'archive',
      label: t('أرشيف المستندات', 'Document Archive'),
      mobileLabel: t('أرشيفي', 'Archive'),
      icon: FolderArchive,
    },
    {
      id: 'services',
      label: t('الخدمات الإدارية', 'Admin Services'),
      mobileLabel: t('خدمات', 'Services'),
      icon: Briefcase,
    },
    {
      id: 'circulars',
      label: t('النشرات والقرارات', 'Circulars & Decrees'),
      mobileLabel: t('النشرات', 'Circulars'),
      icon: FileText,
    },
    {
      id: 'suggestions',
      label: t('الاقتراحات والاستفسارات', 'Suggestions & Help'),
      mobileLabel: t('الاقتراحات', 'Feedback'),
      icon: MessageSquarePlus,
      badge: pendingSuggestionsCount > 0 ? pendingSuggestionsCount : undefined,
    },
  ];

  const allTabsMap = new Map<TabType, NavTabItem>(
    [...primaryTabs, ...workspaceTabs].map((item) => [item.id, item])
  );

  const pinnedItems: NavTabItem[] = prefs.pinnedTabs
    .map((id) => allTabsMap.get(id))
    .filter((item): item is NavTabItem => Boolean(item));
  const pinnedIdSet = new Set(pinnedItems.map((i) => i.id));

  const visiblePrimaryTabs = primaryTabs.filter((tab) => !pinnedIdSet.has(tab.id));

  const visibleWorkspaceTabs = workspaceTabs.filter((tab) => !pinnedIdSet.has(tab.id));

  const forceCompact = isCompactFrame;

  const renderTabButton = (tab: NavTabItem) => {
    const Icon = tab.icon;
    const isActive = activeTab === tab.id;
    const isPinned = pinnedIdSet.has(tab.id);

    return (
      <div key={tab.id} className="group/nav relative">
        <button
          onClick={() => onChangeTab(tab.id)}
          onPointerDown={() => onPrefetchTab?.(tab.id)}
          onMouseEnter={() => onPrefetchTab?.(tab.id)}
          onFocus={() => onPrefetchTab?.(tab.id)}
          onTouchStart={() => onPrefetchTab?.(tab.id)}
          type="button"
          title={tab.label}
          className={`w-full relative flex flex-col items-center justify-center rounded-xl transition-colors duration-150 cursor-pointer min-h-[48px] md:min-h-[42px] py-1.5 px-1 ${
            forceCompact
              ? ''
              : 'md:flex-row md:justify-start md:gap-2.5 md:ps-3 md:pe-7 md:py-2 md:text-start'
          } ${
            isActive
              ? 'theme-brand-bg-light theme-brand-text app-design-sidebar-active font-bold'
              : 'app-design-sidebar-btn font-medium'
          }`}
          aria-current={isActive ? 'page' : undefined}
        >
          {/* Start-side active hairline indicator (RTL right / LTR left) */}
          {isActive && (
            <span
              aria-hidden="true"
              className={`absolute start-0 top-2 bottom-2 w-[3px] theme-brand-btn ${
                isEn ? 'rounded-r-full' : 'rounded-l-full'
              }`}
            />
          )}

          <div className="relative flex items-center justify-center shrink-0 w-7 h-7 md:w-8 md:h-8">
            <Icon className={`w-[19px] h-[19px] ${isActive ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
            {tab.badge !== undefined && (
              <span
                className={`absolute -top-0.5 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold font-mono tabular-nums flex items-center justify-center ${
                  forceCompact ? '' : 'md:hidden'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </div>

          {/* Compact label */}
          <span
            className={`text-[10px] leading-tight mt-0.5 text-center whitespace-nowrap truncate max-w-full ${
              forceCompact ? 'block' : 'md:hidden'
            }`}
          >
            {tab.mobileLabel}
          </span>

          {/* Full label */}
          {!forceCompact && (
            <span className="hidden md:inline flex-1 text-[13px] tracking-tight truncate">
              {tab.label}
            </span>
          )}

          {/* Desktop count badge */}
          {!forceCompact && tab.badge !== undefined && (
            <span className="hidden md:inline-flex min-w-[20px] h-5 px-1.5 rounded-md bg-rose-600 text-white text-[10px] font-bold font-mono tabular-nums items-center justify-center shrink-0">
              {tab.badge}
            </span>
          )}
        </button>

        {/* Desktop Pin / Unpin Favorite button */}
        {!forceCompact && tab.id !== 'home' && (
          <button
            type="button"
            onClick={(e) => togglePinTab(tab.id, e)}
            title={
              isPinned
                ? t('إزالة من المفضلة المثبتة', 'Unpin section')
                : t('تثبيت في أعلى القائمة', 'Pin to top')
            }
            aria-label={
              isPinned
                ? t('إزالة من المفضلة المثبتة', 'Unpin section')
                : t('تثبيت في أعلى القائمة', 'Pin to top')
            }
            className={`hidden md:flex items-center justify-center w-6 h-6 rounded-md absolute end-1.5 top-1/2 -translate-y-1/2 transition-opacity cursor-pointer ${
              isPinned
                ? 'opacity-90 text-amber-600 dark:text-amber-400 hover:bg-amber-500/15'
                : 'opacity-0 group-hover/nav:opacity-70 hover:!opacity-100 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Pin className={`w-3 h-3 ${isPinned ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>
    );
  };

  return (
    <aside
      className={`sticky top-[60px] sm:top-[64px] z-20 shrink-0 self-start h-[calc(100dvh-60px)] sm:h-[calc(100dvh-64px)] app-design-sidebar border-e transition-colors duration-200 flex flex-col ${
        forceCompact ? 'w-[66px] sm:w-[72px]' : 'w-[66px] sm:w-[72px] md:w-56 lg:w-60'
      }`}
      aria-label={t('القائمة الجانبية', 'Sidebar Navigation')}
    >
      {/* Grouped Navigation Icons List */}
      <nav
        className="flex-1 overflow-y-auto no-scrollbar py-2.5 px-1.5 md:px-2.5 space-y-3 pb-safe"
        role="navigation"
        aria-label={t('شريط التنقل الرئيسي', 'Main Navigation')}
      >
        {/* Pinned Favorite Sections */}
        {pinnedItems.length > 0 && (
          <div className="space-y-0.5 pb-2 border-b border-black/5 dark:border-white/5">
            {!forceCompact && (
              <p className="hidden md:flex items-center gap-1.5 px-3 pb-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                <Pin className="w-3 h-3 fill-current" />
                <span>{t('أقسامي المثبتة', 'Pinned Sections')}</span>
              </p>
            )}
            {pinnedItems.map(renderTabButton)}
          </div>
        )}

        <div className="space-y-0.5">
          {!forceCompact && (
            <p className="hidden md:block px-3 pb-1 text-[11px] font-semibold app-design-sidebar-muted">
              {t('الدوام والبصمة', 'Attendance & Schedule')}
            </p>
          )}
          {visiblePrimaryTabs.map(renderTabButton)}
        </div>

        <div className="border-t border-black/5 dark:border-white/5 pt-2.5 space-y-0.5">
          {!forceCompact && (
            <p className="hidden md:block px-3 pb-1 text-[11px] font-semibold app-design-sidebar-muted">
              {t('الإنتاجية والمراجع', 'Productivity & Resources')}
            </p>
          )}
          {visibleWorkspaceTabs.map(renderTabButton)}
        </div>
      </nav>
    </aside>
  );
});

Navigation.displayName = 'Navigation';
