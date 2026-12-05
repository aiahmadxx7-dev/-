/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { Header } from './components/Header.tsx';
import { Navigation, TabType } from './components/Navigation.tsx';
import { HomeView } from './components/HomeView.tsx';
import { TabErrorBoundary } from './components/ChunkErrorBoundary.tsx';
import { GlobalSmartwatchAlertMonitor } from './components/GlobalSmartwatchAlertMonitor.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { AppFooter } from './components/AppFooter.tsx';
import { useLanguage } from './i18n/LanguageContext.tsx';
import {
  lazyWithRetry,
  createPreloadableView,
  PreloadableViewHandle,
} from './utils/lazyWithRetry.ts';

const TeacherExcellentWorkDaysSection = lazyWithRetry(() =>
  import('./components/TeacherExcellentWorkDaysSection.tsx').then((m) => ({
    default: m.TeacherExcellentWorkDaysSection,
  }))
);
const LoginView = lazyWithRetry(() =>
  import('./components/LoginView.tsx').then((m) => ({ default: m.LoginView }))
);
const UserSwitcherModal = lazyWithRetry(() =>
  import('./components/UserSwitcherModal.tsx').then((m) => ({
    default: m.UserSwitcherModal,
  }))
);
const LogoutConfirmationModal = lazyWithRetry(() =>
  import('./components/LogoutConfirmationModal.tsx').then((m) => ({
    default: m.LogoutConfirmationModal,
  }))
);
const TaskModal = lazyWithRetry(() =>
  import('./components/TaskModal.tsx').then((m) => ({ default: m.TaskModal }))
);
const AchievementModal = lazyWithRetry(() =>
  import('./components/AchievementModal.tsx').then((m) => ({
    default: m.AchievementModal,
  }))
);
const CircularModal = lazyWithRetry(() =>
  import('./components/CircularModal.tsx').then((m) => ({
    default: m.CircularModal,
  }))
);
const CircularPdfModal = lazyWithRetry(() =>
  import('./components/CircularPdfModal.tsx').then((m) => ({
    default: m.CircularPdfModal,
  }))
);
const CertificateViewModal = lazyWithRetry(() =>
  import('./components/CertificateViewModal.tsx').then((m) => ({
    default: m.CertificateViewModal,
  }))
);
const BackupModal = lazyWithRetry(() =>
  import('./components/BackupModal.tsx').then((m) => ({
    default: m.BackupModal,
  }))
);
const SchoolsDirectoryModal = lazyWithRetry(() =>
  import('./components/SchoolsDirectoryModal.tsx').then((m) => ({
    default: m.SchoolsDirectoryModal,
  }))
);
const SchoolDatabaseNumbersModal = lazyWithRetry(() =>
  import('./components/SchoolDatabaseNumbersModal.tsx').then((m) => ({
    default: m.SchoolDatabaseNumbersModal,
  }))
);
const EditProfileModal = lazyWithRetry(() =>
  import('./components/EditProfileModal.tsx').then((m) => ({
    default: m.EditProfileModal,
  }))
);
const ThemeCustomizerModal = lazyWithRetry(() =>
  import('./components/ThemeCustomizerModal.tsx').then((m) => ({
    default: m.ThemeCustomizerModal,
  }))
);
const PWAInstallModal = lazyWithRetry(() =>
  import('./components/PWAInstallModal.tsx').then((m) => ({
    default: m.PWAInstallModal,
  }))
);
const ShareWebLinkModal = lazyWithRetry(() =>
  import('./components/ShareWebLinkModal.tsx').then((m) => ({
    default: m.ShareWebLinkModal,
  }))
);
const AppIconModal = lazyWithRetry(() =>
  import('./components/AppIconModal.tsx').then((m) => ({
    default: m.AppIconModal,
  }))
);
const NotificationsModal = lazyWithRetry(() =>
  import('./components/NotificationsModal.tsx').then((m) => ({
    default: m.NotificationsModal,
  }))
);
const UsersAnalyticsModal = lazyWithRetry(() =>
  import('./components/UsersAnalyticsModal.tsx').then((m) => ({
    default: m.UsersAnalyticsModal,
  }))
);
const PresenceBiometricModal = lazyWithRetry(() =>
  import('./components/PresenceBiometricModal.tsx').then((m) => ({
    default: m.PresenceBiometricModal,
  }))
);
const CopyrightModal = lazyWithRetry(() =>
  import('./components/CopyrightModal.tsx').then((m) => ({
    default: m.CopyrightModal,
  }))
);
const PrivacyPolicyModal = lazyWithRetry(() =>
  import('./components/PrivacyPolicyModal.tsx').then((m) => ({
    default: m.PrivacyPolicyModal,
  }))
);

const AttendanceSystemViewHandle = createPreloadableView(() =>
  import('./components/AttendanceSystemView.tsx').then((m) => ({
    default: m.AttendanceSystemView,
  }))
);
const TeacherAttendanceSystemViewHandle = createPreloadableView(() =>
  import('./components/TeacherAttendanceSystemView.tsx').then((m) => ({
    default: m.TeacherAttendanceSystemView,
  }))
);
const TeacherLessonPrepViewHandle = createPreloadableView(() =>
  import('./components/TeacherLessonPrepView.tsx').then((m) => ({
    default: m.TeacherLessonPrepView,
  }))
);
const OvertimeActualDaysViewHandle = createPreloadableView(() =>
  import('./components/OvertimeActualDaysView.tsx').then((m) => ({
    default: m.OvertimeActualDaysView,
  }))
);
const LeaveTypesGuideViewHandle = createPreloadableView(() =>
  import('./components/LeaveTypesGuideView.tsx').then((m) => ({
    default: m.LeaveTypesGuideView,
  }))
);
const OfficialCalendarViewHandle = createPreloadableView(() =>
  import('./components/OfficialCalendarView.tsx').then((m) => ({
    default: m.OfficialCalendarView,
  }))
);
const TasksViewHandle = createPreloadableView(() =>
  import('./components/TasksView.tsx').then((m) => ({ default: m.TasksView }))
);
const AchievementsViewHandle = createPreloadableView(() =>
  import('./components/AchievementsView.tsx').then((m) => ({
    default: m.AchievementsView,
  }))
);
const CircularsViewHandle = createPreloadableView(() =>
  import('./components/CircularsView.tsx').then((m) => ({
    default: m.CircularsView,
  }))
);
const AiAssistantViewHandle = createPreloadableView(() =>
  import('./components/AiAssistantView.tsx').then((m) => ({
    default: m.AiAssistantView,
  }))
);
const SuggestionsInquiriesViewHandle = createPreloadableView(() =>
  import('./components/SuggestionsInquiriesView.tsx').then((m) => ({
    default: m.SuggestionsInquiriesView,
  }))
);
const PersonalArchiveViewHandle = createPreloadableView(() =>
  import('./components/PersonalArchiveView.tsx').then((m) => ({
    default: m.PersonalArchiveView,
  }))
);
const ServicesViewHandle = createPreloadableView(() =>
  import('./components/ServicesView.tsx').then((m) => ({
    default: m.ServicesView,
  }))
);

const AttendanceSystemView = AttendanceSystemViewHandle.Component;
const TeacherAttendanceSystemView = TeacherAttendanceSystemViewHandle.Component;
const TeacherLessonPrepView = TeacherLessonPrepViewHandle.Component;
const OvertimeActualDaysView = OvertimeActualDaysViewHandle.Component;
const LeaveTypesGuideView = LeaveTypesGuideViewHandle.Component;
const OfficialCalendarView = OfficialCalendarViewHandle.Component;
const TasksView = TasksViewHandle.Component;
const AchievementsView = AchievementsViewHandle.Component;
const CircularsView = CircularsViewHandle.Component;
const AiAssistantView = AiAssistantViewHandle.Component;
const SuggestionsInquiriesView = SuggestionsInquiriesViewHandle.Component;
const PersonalArchiveView = PersonalArchiveViewHandle.Component;
const ServicesView = ServicesViewHandle.Component;

const TAB_VIEW_HANDLES: Partial<Record<TabType, PreloadableViewHandle<any>>> = {
  attendance: AttendanceSystemViewHandle,
  teacherAttendance: TeacherAttendanceSystemViewHandle,
  lessonPrep: TeacherLessonPrepViewHandle,
  overtime: OvertimeActualDaysViewHandle,
  leaves: LeaveTypesGuideViewHandle,
  calendar: OfficialCalendarViewHandle,
  tasks: TasksViewHandle,
  achievements: AchievementsViewHandle,
  circulars: CircularsViewHandle,
  aiAssistant: AiAssistantViewHandle,
  suggestions: SuggestionsInquiriesViewHandle,
  archive: PersonalArchiveViewHandle,
  services: ServicesViewHandle,
};

const DESKTOP_IDLE_PRELOAD_TABS: TabType[] = ['attendance', 'teacherAttendance'];

function preloadTabChunk(tab: TabType): void {
  const handle = TAB_VIEW_HANDLES[tab];
  if (!handle || handle.isLoaded()) return;
  void handle.preload();
}

/**
 * Keep-alive wrapper that freezes hidden tabs so switching between pages
 * NEVER re-renders inactive sibling views on the main thread.
 */
const KeepAliveTabPane = React.memo<{
  isActive: boolean;
  children: React.ReactNode;
}>(
  ({ isActive, children }) => (
    <div
      className={isActive ? 'block' : 'hidden'}
      aria-hidden={!isActive}
    >
      {children}
    </div>
  ),
  (prev, next) => {
    if (!prev.isActive && !next.isActive) return true;
    return false;
  }
);
KeepAliveTabPane.displayName = 'KeepAliveTabPane';
const GlobalSearchModal = lazyWithRetry(() =>
  import('./components/GlobalSearchModal.tsx').then((m) => ({
    default: m.GlobalSearchModal,
  }))
);
const UnifiedMonthlyReportModal = lazyWithRetry(() =>
  import('./components/UnifiedMonthlyReportModal.tsx').then((m) => ({
    default: m.UnifiedMonthlyReportModal,
  }))
);
const OnboardingWizardModal = lazyWithRetry(() =>
  import('./components/OnboardingWizardModal.tsx').then((m) => ({
    default: m.OnboardingWizardModal,
  }))
);
import { getWorkspacePreferences } from './utils/workspacePreferences.ts';
import {
  ThemeId,
  ColorSchemeMode,
  LayoutMode,
  CardStyle,
  THEME_CONFIGS,
  getSavedColorScheme,
  saveColorScheme,
  getSystemPrefersDark,
  resolveIsDark,
  getSavedTheme,
  saveTheme,
  getSavedLayoutMode,
  saveLayoutMode,
  getSavedCardStyle,
  saveCardStyle,
  applyThemeVariables,
} from './utils/theme.ts';

import {
  UserProfile,
  Task,
  TeacherTask,
  Achievement,
  Circular,
  SchoolItem,
  SchoolStageType,
  AppNotification,
  PresenceAttendanceRecord,
  WorkPunchType,
  AppLoginMethod,
  AppUserAdminAnalytics,
} from './types.ts';
import {
  getUsers,
  getActiveUser,
  setActiveUserId,
  PUBLIC_GUEST_PROFILE,
  ensureOpenPublicVisitorSession,
  isPublicGuestUser,
  addUserProfile,
  updateUserProfile,
  getIsLoggedIn,
  setIsLoggedIn,
  logoutUser,
  getTasks,
  addTask,
  updateTask,
  deleteTask,
  getTeacherTasks,
  getAchievements,
  addAchievement,
  deleteAchievement,
  getCirculars,
  addCircular,
  deleteCircular,
  clearAllCirculars,
  restoreDefaultCirculars,
  getSchools,
  getNotifications,
  addNotification,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  purgeAllUsersExceptAhmed,
  isUserAdmin,
  hasUserPermission,
  isUserDelegated,
  getTodayPresenceRecord,
  getTodayAllPunches,
  addPresenceRecord,
  saveLoginCredentials,
  hydrateFromCloudSnapshot,
  hydrateCloudCircularsList,
  hydrateCloudSchoolsList,
  hydrateCloudNotificationsList,
  getPresenceLogs,
  getAiChatSessions,
  getSupportTickets,
  NOTIFICATIONS_UPDATED_EVENT,
  PRESENCE_LOGS_UPDATED_EVENT,
  STAGE_REDUCED_PREFS_EVENT,
  getStageReducedHoursPrefs,
} from './utils/storage.ts';
import {
  subscribeToGoogleAuth,
  syncGoogleSessionWithDb,
  fetchCloudBootstrap,
  fetchCloudCirculars,
  fetchCloudSchools,
  fetchCloudNotifications,
  setActiveCloudSessionCredentials,
  signOutGoogleAccount,
  trackUserActivity,
  trackPublicViewerActivity,
  fetchAdminUsersAnalytics,
  computeLocalUserAnalytics,
  isGoogleSessionActive,
} from './lib/cloudSync.ts';
import {
  AppDeepLinkTarget,
  ParsedAppDeepLink,
  parseAppDeepLinkFromUrl,
  stripExternalTrackingParamsFromCurrentUrl,
} from './utils/appLinks.ts';
import {
  AutoUpdateNoticeState,
  performFullAppUpdate,
  reloadAppBypassingCache,
  startAutomaticAppUpdateMonitor,
} from './utils/appUpdate.ts';
import {
  APP_COPYRIGHT_ID,
  DomainIntegrityResult,
  installClientProjectProtection,
  verifyRuntimeDomainIntegrity,
} from './utils/appProtection.ts';
import { runSmartAutoBackupCycle } from './utils/backupMemory.ts';
import { RefreshCw, ShieldAlert, X } from 'lucide-react';

export default function App() {
  const { dir, t } = useLanguage();
  // Automatic OS-aware Color Scheme State ('system' | 'light' | 'dark')
  const [colorScheme, setColorScheme] = useState<ColorSchemeMode>(() => getSavedColorScheme());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => getSystemPrefersDark());
  const isDark = resolveIsDark(colorScheme, systemPrefersDark);

  // Professional Theme & Style States (أكثر من شكل احترافي)
  const [themeId, setThemeId] = useState<ThemeId>(() => getSavedTheme());
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => getSavedLayoutMode());
  const [cardStyle, setCardStyle] = useState<CardStyle>(() => getSavedCardStyle());
  const [isThemeCustomizerOpen, setIsThemeCustomizerOpen] = useState<boolean>(false);

  // Active Tab & Calculator Modal Deep Links (parsed once from URL query params if present)
  const [initialDeepLink] = useState<ParsedAppDeepLink>(() => parseAppDeepLinkFromUrl());
  const [activeTab, setActiveTab] = useState<TabType>(initialDeepLink.tab);
  const [visitedTabs, setVisitedTabs] = useState<Set<TabType>>(
    () => new Set<TabType>([initialDeepLink.tab])
  );
  const [isExcellentWorkDaysModalOpen, setIsExcellentWorkDaysModalOpen] = useState<boolean>(() =>
    Boolean(initialDeepLink.hasDeepLink && initialDeepLink.teacherSection === 'excellentDays')
  );
  const [shareLinkInitialTarget, setShareLinkInitialTarget] = useState<AppDeepLinkTarget>('home');
  const [shareLinkInitialMode, setShareLinkInitialMode] = useState<'quick' | 'custom'>('quick');

  // User, Session & Data State — Open public access by default (no mandatory login wall)
  const [isLoggedIn, setIsLoggedInState] = useState<boolean>(true);
  const [showLoginScreen, setShowLoginScreen] = useState<boolean>(false);
  const [users, setUsers] = useState<UserProfile[]>(() => getUsers());
  const [activeUser, setActiveUser] = useState<UserProfile>(() =>
    ensureOpenPublicVisitorSession()
  );
  const [tasks, setTasks] = useState<Task[]>([]);
  const [teacherTasks, setTeacherTasks] = useState<TeacherTask[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [circulars, setCirculars] = useState<Circular[]>([]);
  const [schools, setSchools] = useState<SchoolItem[]>([]);

  // Modals
  const [isUserSwitcherOpen, setIsUserSwitcherOpen] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | undefined>(undefined);
  const [isAchievementModalOpen, setIsAchievementModalOpen] = useState(false);
  const [isCircularModalOpen, setIsCircularModalOpen] = useState(false);
  const [selectedCircular, setSelectedCircular] = useState<Circular | null>(null);
  const [isCertificateOpen, setIsCertificateOpen] = useState(false);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [isSchoolsDirectoryOpen, setIsSchoolsDirectoryOpen] = useState(false);
  const [isSchoolsDbModalOpen, setIsSchoolsDbModalOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);

  const [isPWAInstallOpen, setIsPWAInstallOpen] = useState(false);
  const [isShareLinkOpen, setIsShareLinkOpen] = useState(false);
  const [isAppIconModalOpen, setIsAppIconModalOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [isMonthlyReportOpen, setIsMonthlyReportOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isCopyrightModalOpen, setIsCopyrightModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isAdminAnalyticsModalOpen, setIsAdminAnalyticsModalOpen] = useState(false);
  const [globalAdminAnalytics, setGlobalAdminAnalytics] = useState<AppUserAdminAnalytics | null>(null);
  const [isLoadingGlobalAnalytics, setIsLoadingGlobalAnalytics] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>(() => getNotifications());
  const [updateToastMsg, setUpdateToastMsg] = useState<string | null>(null);
  const [isUpdatingApp, setIsUpdatingApp] = useState<boolean>(false);
  const [autoUpdateNotice, setAutoUpdateNotice] = useState<AutoUpdateNoticeState | null>(null);
  const [unauthorizedCloneBlock, setUnauthorizedCloneBlock] =
    useState<DomainIntegrityResult | null>(null);

  // Official Workday Presence & Biometric Punches (تسجيل الدخول · تسجيل الخروج)
  const [isPresenceModalOpen, setIsPresenceModalOpen] = useState(false);
  const [targetPunchType, setTargetPunchType] = useState<WorkPunchType>('check_in');
  const [targetPresenceTab, setTargetPresenceTab] = useState<
    'verify' | 'manual' | 'calculator' | 'settings'
  >('verify');
  const [todayPresenceRecord, setTodayPresenceRecord] = useState<PresenceAttendanceRecord | null>(null);
  const [todayPunches, setTodayPunches] = useState<{
    checkIn: PresenceAttendanceRecord | null;
    presence: PresenceAttendanceRecord | null;
    checkOut: PresenceAttendanceRecord | null;
  }>({ checkIn: null, presence: null, checkOut: null });

  // Instant session-only gender & smart preview arrival state synced between Home card & Check-Out modal
  const [shiftGender, setShiftGender] = useState<'female' | 'male'>('female');
  const [previewArrivalTime, setPreviewArrivalTime] = useState<string>('07:15');
  const lastShiftUserIdRef = useRef<string | null>(null);

  const handleNavigateTab = useCallback((rawTab: TabType | string) => {
    const resolvedTab: TabType =
      rawTab === 'teacherTasks' || rawTab === 'secretary' ? 'home' : (rawTab as TabType);
    preloadTabChunk(resolvedTab);
    setActiveTab(resolvedTab);
    setVisitedTabs((prev) => {
      if (prev.has(resolvedTab)) return prev;
      const next = new Set(prev);
      next.add(resolvedTab);
      return next;
    });
    try {
      if (typeof window !== 'undefined' && window.scrollY > 0) {
        window.scrollTo(0, 0);
      }
    } catch {
      // Ignore scroll errors in restricted WebViews
    }
  }, []);

  // Reset keep-alive tab cache cleanly whenever the active user switches accounts
  const prevVisitedUserIdRef = useRef<string | null>(activeUser?.id || null);
  useEffect(() => {
    const uid = activeUser?.id || null;
    if (uid !== prevVisitedUserIdRef.current) {
      prevVisitedUserIdRef.current = uid;
      setVisitedTabs(new Set<TabType>([activeTab]));
    }
  }, [activeUser?.id, activeTab]);

  // Mobile-friendly chunk prefetching: never flood mobile/cellular connections with 14 chunks on boot.
  // Tabs already preload on touch/hover intent; on fast desktop only, gently warm the top 2 attendance tabs when idle.
  useEffect(() => {
    if (showLoginScreen || typeof window === 'undefined') return;
    const navConn = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    const isConstrainedNetwork =
      Boolean(navConn?.saveData) ||
      navConn?.effectiveType === 'slow-2g' ||
      navConn?.effectiveType === '2g' ||
      navConn?.effectiveType === '3g';
    const isMobileViewport =
      window.matchMedia?.('(max-width: 1024px)').matches ||
      window.matchMedia?.('(pointer: coarse)').matches;
    if (isConstrainedNetwork || isMobileViewport) return;

    let idleId: number | null = null;
    const timer = window.setTimeout(() => {
      const runPrefetch = () => {
        DESKTOP_IDLE_PRELOAD_TABS.forEach((tab) => preloadTabChunk(tab));
      };
      if (typeof (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback === 'function') {
        idleId = (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(runPrefetch, { timeout: 4000 });
      } else {
        runPrefetch();
      }
    }, 2200);

    return () => {
      window.clearTimeout(timer);
      if (
        idleId !== null &&
        typeof (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback === 'function'
      ) {
        (window as Window & { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(idleId);
      }
    };
  }, [showLoginScreen]);

  // Offer the 3-step Quick Workspace Setup once per user on first visit (never blocks login screen)
  const onboardingCheckedUserRef = useRef<string | null>(null);
  useEffect(() => {
    if (showLoginScreen || !activeUser?.id) return;
    if (onboardingCheckedUserRef.current === activeUser.id) return;
    onboardingCheckedUserRef.current = activeUser.id;
    const prefs = getWorkspacePreferences(activeUser.id, activeUser.jobTitle);
    if (!prefs.onboardingCompleted) {
      const timer = window.setTimeout(() => {
        setIsOnboardingOpen(true);
      }, 1200);
      return () => window.clearTimeout(timer);
    }
  }, [showLoginScreen, activeUser?.id, activeUser?.jobTitle]);

  useEffect(() => {
    const uid = activeUser?.id || null;
    if (uid && lastShiftUserIdRef.current !== uid) {
      lastShiftUserIdRef.current = uid;
      const isMale = activeUser?.gender === 'male' || activeUser?.gender === 'ذكر';
      setShiftGender(isMale ? 'male' : 'female');
    } else if (!uid) {
      lastShiftUserIdRef.current = null;
    }
  }, [activeUser]);

  const handleOpenPresenceModal = (
    punchType?: WorkPunchType,
    tab: 'verify' | 'manual' | 'calculator' | 'settings' = 'verify'
  ) => {
    const normalizedPunch: WorkPunchType =
      punchType === 'check_out'
        ? 'check_out'
        : punchType === 'presence'
        ? 'presence'
        : 'check_in';
    setTargetPunchType(normalizedPunch);
    setTargetPresenceTab(tab);
    setIsPresenceModalOpen(true);
  };

  // Clean stray external redirect/tracking params (e.g. ?sa=...&usg=...) from browser address bar on startup
  useEffect(() => {
    stripExternalTrackingParamsFromCurrentUrl();
  }, []);

  // Subscribe live to Operating System Dark Mode preference changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleOsThemeChange = (e: MediaQueryListEvent) => {
      setSystemPrefersDark(e.matches);
    };
    setSystemPrefersDark(mediaQuery.matches);
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleOsThemeChange);
      return () => mediaQuery.removeEventListener('change', handleOsThemeChange);
    }
    mediaQuery.addListener(handleOsThemeChange);
    return () => mediaQuery.removeListener(handleOsThemeChange);
  }, []);

  // Synchronize Dark Mode, color-scheme, and PWA theme-color on HTML tag
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    root.setAttribute('data-color-scheme', colorScheme);

    const activePrimary =
      (THEME_CONFIGS[themeId] || THEME_CONFIGS['kuwait-emerald']).cssVars['--theme-primary'];
    const targetThemeColor = isDark ? '#0f172a' : activePrimary;
    const metaTags = document.querySelectorAll('meta[name="theme-color"]');
    metaTags.forEach((meta) => {
      if (!meta.getAttribute('media')) {
        meta.setAttribute('content', targetThemeColor);
      }
    });
  }, [isDark, colorScheme, themeId]);

  const handleSelectColorScheme = useCallback((mode: ColorSchemeMode) => {
    setColorScheme(mode);
    saveColorScheme(mode);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setColorScheme((prev) => {
      const next: ColorSchemeMode =
        prev === 'system'
          ? systemPrefersDark
            ? 'light'
            : 'dark'
          : prev === 'light'
          ? 'dark'
          : 'system';
      saveColorScheme(next);
      return next;
    });
  }, [systemPrefersDark]);

  // Synchronize Professional Theme, Layout & Card Style attributes
  useEffect(() => {
    applyThemeVariables(themeId);
    document.documentElement.setAttribute('data-card-style', cardStyle);
    document.documentElement.setAttribute('data-layout-mode', layoutMode);
  }, [themeId, cardStyle, layoutMode]);

  const handleSelectTheme = (newTheme: ThemeId) => {
    setThemeId(newTheme);
    saveTheme(newTheme);
  };

  const handleSelectLayoutMode = (newMode: LayoutMode) => {
    setLayoutMode(newMode);
    saveLayoutMode(newMode);
  };

  const handleSelectCardStyle = (newStyle: CardStyle) => {
    setCardStyle(newStyle);
    saveCardStyle(newStyle);
  };

  const handleApplyFullDesign = (newTheme: ThemeId, includeColorScheme = true) => {
    const conf = THEME_CONFIGS[newTheme] || THEME_CONFIGS['kuwait-emerald'];
    handleSelectTheme(newTheme);
    handleSelectCardStyle(conf.recommendedCardStyle);
    if (includeColorScheme) {
      handleSelectColorScheme(conf.recommendedColorScheme);
    }
  };

  const isDeviceFrame = layoutMode !== 'desktop-pro';
  const handleToggleDeviceFrame = () => {
    const nextMode: LayoutMode = layoutMode === 'desktop-pro' ? 'mobile-frame' : 'desktop-pro';
    handleSelectLayoutMode(nextMode);
  };

  // Load and refresh persistent data
  const refreshData = useCallback(() => {
    const loadedUsers = getUsers();
    const currentActive = getActiveUser();
    setUsers(loadedUsers);
    setActiveUser(currentActive);

    if (currentActive) {
      setTasks(getTasks(currentActive.id));
      setAchievements(getAchievements(currentActive.id));
      setTeacherTasks(getTeacherTasks(currentActive.id));
      setTodayPresenceRecord(getTodayPresenceRecord(currentActive.id));
      setTodayPunches(getTodayAllPunches(currentActive.id));
    } else {
      setTeacherTasks(getTeacherTasks());
      setTodayPresenceRecord(null);
      setTodayPunches({ checkIn: null, presence: null, checkOut: null });
    }
    setCirculars(getCirculars());
    setSchools(getSchools());
    setNotifications(getNotifications());
  }, []);

  useEffect(() => {
    refreshData();

    // Defer non-blocking startup cloud hydration slightly so initial paint completes immediately
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      void Promise.all([fetchCloudCirculars(), fetchCloudSchools()]).then(
        ([cloudCirculars, cloudSchools]) => {
          if (cancelled) return;
          let mutated = false;
          if (cloudCirculars && cloudCirculars.length > 0) {
            hydrateCloudCircularsList(cloudCirculars);
            mutated = true;
          }
          if (cloudSchools && cloudSchools.length > 0) {
            hydrateCloudSchoolsList(cloudSchools);
            mutated = true;
          }
          if (mutated) {
            setCirculars(getCirculars());
            setSchools(getSchools());
          }
        }
      );
    }, 900);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [refreshData]);

  // Continuous automatic app update monitor for all users (deferred slightly after boot so mobile first paint stays fast)
  useEffect(() => {
    let stopMonitor: (() => void) | null = null;
    const timer = window.setTimeout(() => {
      stopMonitor = startAutomaticAppUpdateMonitor({
        onStateChange: (state) => {
          setAutoUpdateNotice(state.status === 'idle' ? null : state);
        },
      });
    }, 2500);
    return () => {
      window.clearTimeout(timer);
      stopMonitor?.();
    };
  }, []);

  // Production project protection & runtime domain integrity verification
  useEffect(() => {
    const cleanupProtection = installClientProjectProtection();
    let cancelled = false;
    void verifyRuntimeDomainIntegrity().then((result) => {
      if (!cancelled && !result.authorized) {
        setUnauthorizedCloneBlock(result);
      }
    });
    return () => {
      cancelled = true;
      cleanupProtection();
    };
  }, []);

  // Global Keyboard Shortcut: Ctrl+K / Cmd+K opens Global Fast Search
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (showLoginScreen || !isLoggedIn) return;
        e.preventDefault();
        setIsGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [showLoginScreen, isLoggedIn]);

  // Mutual Cloud SQL Notifications polling + optional native Browser Notification alerts
  const hasBaselineNotifSyncRef = useRef<boolean>(false);
  useEffect(() => {
    if (!isLoggedIn || showLoginScreen) return;
    hasBaselineNotifSyncRef.current = false;
    let cancelled = false;

    const syncNotificationsFromCloud = async () => {
      try {
        const cloudNotifs = await fetchCloudNotifications();
        if (cancelled || !cloudNotifs) return;
        const { merged, newlyArrived } = hydrateCloudNotificationsList(cloudNotifs);
        setNotifications(merged);

        if (
          hasBaselineNotifSyncRef.current &&
          newlyArrived.length > 0 &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          window.Notification.permission === 'granted'
        ) {
          for (const notif of newlyArrived.slice(0, 3)) {
            if (!notif.isRead) {
              try {
                new window.Notification(notif.title, {
                  body: notif.message,
                  icon: '/pwa-192x192.png',
                });
              } catch {
                // Ignore browser notification errors in restricted contexts
              }
            }
          }
        }
        hasBaselineNotifSyncRef.current = true;
      } catch {
        // Silent fallback when offline
      }
    };

    const initialTimer = window.setTimeout(() => {
      void syncNotificationsFromCloud();
    }, 1400);
    const intervalId = window.setInterval(() => {
      void syncNotificationsFromCloud();
    }, 45_000);
    const handleFocus = () => {
      void syncNotificationsFromCloud();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [isLoggedIn, showLoginScreen, activeUser?.id]);

  useEffect(() => {
    const handleNotifUpdate = () => setNotifications(getNotifications());
    const handleReducedPrefsUpdate = () => refreshData();
    const handlePresenceLogsUpdate = () => refreshData();
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleNotifUpdate);
    window.addEventListener(STAGE_REDUCED_PREFS_EVENT, handleReducedPrefsUpdate);
    window.addEventListener(PRESENCE_LOGS_UPDATED_EVENT, handlePresenceLogsUpdate);
    return () => {
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleNotifUpdate);
      window.removeEventListener(STAGE_REDUCED_PREFS_EVENT, handleReducedPrefsUpdate);
      window.removeEventListener(PRESENCE_LOGS_UPDATED_EVENT, handlePresenceLogsUpdate);
    };
  }, [refreshData]);

  // Open the App Install flow automatically only when opened via a dedicated ?install=1 link
  useEffect(() => {
    if (!initialDeepLink.openInstallModal) return;
    setIsPWAInstallOpen(true);
    try {
      const current = new URL(window.location.href);
      current.searchParams.delete('install');
      current.searchParams.delete('action');
      window.history.replaceState({}, '', current.toString());
    } catch {
      // Ignore history replace errors in restricted environments
    }
  }, [initialDeepLink.openInstallModal]);

  // Synchronize snapshot automatically when an active Google Auth session is present
  useEffect(() => {
    const unsubscribe = subscribeToGoogleAuth(async (identity) => {
      if (!identity) return;
      try {
        const res = await syncGoogleSessionWithDb({
          localUsers: getUsers(),
          localPresence: getPresenceLogs(),
          localTasks: getTasks(),
          localTeacherTasks: getTeacherTasks(),
          localAchievements: getAchievements(),
          localAiSessions: getAiChatSessions(),
          localSupportTickets: getSupportTickets(),
        });
        if (res.snapshot) {
          hydrateFromCloudSnapshot(res.snapshot);
          refreshData();
        }
      } catch {
        // Silent fallback if offline or unauthenticated
      }
    });
    return () => unsubscribe();
  }, [refreshData]);

  // Automatically restore latest employee/user snapshot on any device when opening an active session (Civil ID + PIN or Google)
  const bootRestoredUserIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isLoggedIn || !activeUser || isPublicGuestUser(activeUser)) {
      bootRestoredUserIdRef.current = null;
      return;
    }
    setActiveCloudSessionCredentials({
      appUserId: activeUser.id,
      civilId: activeUser.civilId,
      pin: activeUser.pin || undefined,
    });
    if (bootRestoredUserIdRef.current === activeUser.id) return;
    bootRestoredUserIdRef.current = activeUser.id;

    let cancelled = false;
    void fetchCloudBootstrap().then((snapshot) => {
      if (cancelled || !snapshot) return;
      hydrateFromCloudSnapshot(snapshot);
      refreshData();
    });
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, activeUser, refreshData]);

  // Smart Auto-Backup Memory cycle: periodically & on meaningful data updates (deduplicated via content hash)
  useEffect(() => {
    if (!isLoggedIn || !activeUser || isPublicGuestUser(activeUser)) return;

    const timer = window.setTimeout(() => {
      void runSmartAutoBackupCycle(activeUser, { forceIntervalBypass: true });
    }, 6000);

    const interval = window.setInterval(() => {
      void runSmartAutoBackupCycle(activeUser);
    }, 60000);

    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [isLoggedIn, activeUser, tasks, teacherTasks, achievements, todayPunches]);

  const trackedSessionUserRef = useRef<string | null>(null);
  const lastTrackedSectionRef = useRef<{ key: string; at: number } | null>(null);

  // Track session restore once per browser session when already logged in
  useEffect(() => {
    if (!isLoggedIn || !activeUser || isPublicGuestUser(activeUser)) return;
    if (trackedSessionUserRef.current === activeUser.id) return;
    trackedSessionUserRef.current = activeUser.id;
    const sessionKey = `masari_tracked_session_${activeUser.id}`;
    try {
      if (sessionStorage.getItem(sessionKey)) return;
      sessionStorage.setItem(sessionKey, String(Date.now()));
    } catch {
      // Proceed silently if sessionStorage unavailable
    }
    void trackUserActivity({
      appUserId: activeUser.id,
      userName: activeUser.name,
      civilId: activeUser.civilId,
      eventType: 'session_restore',
      section: activeTab,
      loginMethod: 'session_restore',
      details: 'فتح التطبيق واستعادة الجلسة النشطة',
    });
  }, [isLoggedIn, activeUser, activeTab]);

  // Track section transitions while logged in — AND track public/guest viewers (المشاهدين)
  // Deferred briefly so rapid tab navigation stays 100% instant and never competes for network/CPU
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const currentSection = showLoginScreen || !isLoggedIn ? 'login' : activeTab || 'home';
      const isGuestViewing = showLoginScreen || !isLoggedIn || !activeUser || isPublicGuestUser(activeUser);
      const key = isGuestViewing ? `guest:${currentSection}` : `${activeUser.id}:${currentSection}`;
      const now = Date.now();
      if (
        lastTrackedSectionRef.current &&
        lastTrackedSectionRef.current.key === key &&
        now - lastTrackedSectionRef.current.at < 20_000
      ) {
        return;
      }
      const isFirstGuestOpen = !lastTrackedSectionRef.current && isGuestViewing;
      lastTrackedSectionRef.current = { key, at: now };

      if (isGuestViewing) {
        void trackPublicViewerActivity({
          eventType: isFirstGuestOpen ? 'viewer_visit' : 'viewer_section',
          section: currentSection,
          details: isFirstGuestOpen
            ? 'مشاهدة وفتح التطبيق بدون تسجيل دخول'
            : `تصفح قسم ${currentSection} كزائر مشاهد`,
        });
        return;
      }

      void trackUserActivity({
        appUserId: activeUser.id,
        userName: activeUser.name,
        civilId: activeUser.civilId,
        eventType: 'section_visit',
        section: currentSection,
      });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [isLoggedIn, showLoginScreen, activeUser, activeTab]);

  const refreshGlobalAdminAnalytics = useCallback(async () => {
    if (!activeUser || !isUserAdmin(activeUser)) return;
    setIsLoadingGlobalAnalytics(true);
    try {
      const serverData = await fetchAdminUsersAnalytics({
        civilId: activeUser.civilId,
        pin: activeUser.pin,
      });
      if (serverData) {
        setGlobalAdminAnalytics(serverData);
      } else {
        setGlobalAdminAnalytics(computeLocalUserAnalytics(users));
      }
    } finally {
      setIsLoadingGlobalAnalytics(false);
    }
  }, [activeUser, users]);

  const handleOpenGlobalAdminAnalytics = useCallback(() => {
    if (!activeUser || !isUserAdmin(activeUser)) return;
    setGlobalAdminAnalytics((prev) => prev || computeLocalUserAnalytics(users));
    setIsAdminAnalyticsModalOpen(true);
    void refreshGlobalAdminAnalytics();
  }, [activeUser, users, refreshGlobalAdminAnalytics]);

  // Keep live registered/viewer counts synced in the top bar for the System Admin
  useEffect(() => {
    if (!isLoggedIn || showLoginScreen || !activeUser || !isUserAdmin(activeUser)) {
      return;
    }
    void refreshGlobalAdminAnalytics();
  }, [isLoggedIn, showLoginScreen, activeUser?.id, refreshGlobalAdminAnalytics]);

  // Handlers for Users & Auth
  const handleSelectUser = (userId: string) => {
    setActiveUserId(userId);
    refreshData();
  };

  const handleLoginSuccess = (
    user: UserProfile,
    loginMethod: AppLoginMethod = 'civil_pin',
    rememberSession: boolean = false
  ) => {
    setActiveUserId(user.id);
    setActiveCloudSessionCredentials({
      appUserId: user.id,
      civilId: user.civilId,
      pin: user.pin || undefined,
    });
    setIsLoggedIn(true, rememberSession);
    setIsLoggedInState(true);
    setShowLoginScreen(false);
    trackedSessionUserRef.current = user.id;
    try {
      sessionStorage.setItem(`masari_tracked_session_${user.id}`, String(Date.now()));
    } catch {
      // Ignore storage error
    }
    void trackUserActivity({
      appUserId: user.id,
      userName: user.name,
      civilId: user.civilId,
      eventType: 'login',
      section: activeTab,
      loginMethod,
      details: 'تسجيل دخول إلى التطبيق',
    });
    refreshData();
    if (loginMethod === 'otp' || loginMethod === 'face_id') {
      void fetchCloudBootstrap().then((snapshot) => {
        if (!snapshot) return;
        hydrateFromCloudSnapshot(snapshot);
        refreshData();
      });
    }
  };

  const handleContinueAsPublicVisitor = () => {
    setActiveUserId(PUBLIC_GUEST_PROFILE.id);
    setActiveUser(PUBLIC_GUEST_PROFILE);
    setIsLoggedInState(true);
    setShowLoginScreen(false);
    refreshData();
  };

  const handleLogout = () => {
    trackedSessionUserRef.current = null;
    bootRestoredUserIdRef.current = null;
    logoutUser();
    void signOutGoogleAccount();
    setActiveUserId(PUBLIC_GUEST_PROFILE.id);
    setActiveUser(PUBLIC_GUEST_PROFILE);
    setIsLoggedInState(true);
    setShowLoginScreen(false);
    refreshData();
  };

  const handleAddUser = (
    newUserData: Omit<UserProfile, 'id'> & { id?: string },
    options?: { linkCurrentGoogleAccount?: boolean; skipCloudPush?: boolean }
  ) => {
    const created = addUserProfile(newUserData, options);
    setActiveUserId(created.id);
    setActiveCloudSessionCredentials({
      appUserId: created.id,
      civilId: created.civilId,
      pin: created.pin || '1234',
    });
    saveLoginCredentials(created, created.pin || '1234', false);
    setIsLoggedIn(true, true);
    setIsLoggedInState(true);
    setShowLoginScreen(false);
    trackedSessionUserRef.current = created.id;
    void trackUserActivity({
      appUserId: created.id,
      userName: created.name,
      civilId: created.civilId,
      eventType: 'register',
      section: 'home',
      loginMethod: options?.linkCurrentGoogleAccount ? 'google' : 'register',
      details: 'تسجيل حساب موظف جديد والدخول للتطبيق',
    });
    refreshData();
  };

  const handlePurgeUsers = () => {
    purgeAllUsersExceptAhmed();
    refreshData();
  };

  const handleUpdateUser = (updatedUser: UserProfile) => {
    updateUserProfile(updatedUser);
    refreshData();
  };

  const handleUpdateApp = async () => {
    if (isUpdatingApp) return;
    setIsUpdatingApp(true);
    setUpdateToastMsg('جاري فحص الإصدار الأحدث وتفريغ الكاش ومزامنة البيانات...');
    try {
      const result = await performFullAppUpdate({
        onRefreshLocalData: refreshData,
        onSyncCloud: async () => {
          if (isGoogleSessionActive()) {
            const res = await syncGoogleSessionWithDb({
              localUsers: getUsers(),
              localPresence: getPresenceLogs(),
              localTasks: getTasks(),
              localTeacherTasks: getTeacherTasks(),
              localAchievements: getAchievements(),
              localAiSessions: getAiChatSessions(),
              localSupportTickets: getSupportTickets(),
            });
            if (res.snapshot) {
              hydrateFromCloudSnapshot(res.snapshot);
            }
            refreshData();
          } else {
            const snapshot = await fetchCloudBootstrap();
            if (snapshot) {
              hydrateFromCloudSnapshot(snapshot);
              refreshData();
            }
          }
        },
        forceReloadOnSuccess: true,
      });

      setUpdateToastMsg(result.message);
      if (result.shouldReload) {
        setTimeout(() => {
          reloadAppBypassingCache(result.version);
        }, 900);
      } else {
        setIsUpdatingApp(false);
        setTimeout(() => {
          setUpdateToastMsg(null);
        }, 4000);
      }
    } catch {
      setUpdateToastMsg('تم تحديث البيانات وتنشيط النظام، جاري إعادة التحميل...');
      setTimeout(() => {
        window.location.reload();
      }, 750);
    }
  };

  // Handlers for Tasks
  const handleSaveTask = (taskData: Omit<Task, 'id' | 'createdAt'> | Task) => {
    if ('id' in taskData) {
      updateTask(taskData as Task);
    } else {
      addTask(taskData);
    }
    if (activeUser) {
      setTasks(getTasks(activeUser.id));
    }
  };

  const handleToggleTaskStatus = (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    const newStatus = task.status === 'completed' ? 'in_progress' : 'completed';
    const updated: Task = {
      ...task,
      status: newStatus,
      completedAt: newStatus === 'completed' ? new Date().toISOString() : undefined,
    };
    updateTask(updated);
    if (activeUser) {
      setTasks(getTasks(activeUser.id));
    }
  };

  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    const updatedSubtasks = task.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, completed: !st.completed } : st
    );
    const updated: Task = { ...task, subtasks: updatedSubtasks };
    updateTask(updated);
    if (activeUser) {
      setTasks(getTasks(activeUser.id));
    }
  };

  const handleDeleteTask = (taskId: string) => {
    deleteTask(taskId);
    if (activeUser) {
      setTasks(getTasks(activeUser.id));
    }
  };

  // Handlers for Achievements
  const handleSaveAchievement = (achData: Omit<Achievement, 'id' | 'createdAt'>) => {
    addAchievement(achData);
    if (activeUser) {
      setAchievements(getAchievements(activeUser.id));
    }
  };

  const handleDeleteAchievement = (id: string) => {
    deleteAchievement(id);
    if (activeUser) {
      setAchievements(getAchievements(activeUser.id));
    }
  };

  // Handlers for Circulars with Admin Delegation Guard
  const handleSaveCircular = (circData: Omit<Circular, 'id' | 'createdAt'>) => {
    if (!isAdmin && !hasUserPermission(activeUser, 'canManageCirculars')) {
      setUpdateToastMsg('🔒 غير مصرح: يتطلب نشر أو تعديل التعاميم تفويضاً رسمياً من مدير النظام.');
      setTimeout(() => setUpdateToastMsg(null), 4000);
      return;
    }
    addCircular(circData);
    setCirculars(getCirculars());
  };

  const handleDeleteCircular = (id: string) => {
    if (!isAdmin && !hasUserPermission(activeUser, 'canManageCirculars')) {
      setUpdateToastMsg('🔒 غير مصرح: يتطلب حذف التعاميم تفويضاً رسمياً من مدير النظام.');
      setTimeout(() => setUpdateToastMsg(null), 4000);
      return;
    }
    deleteCircular(id);
    setCirculars(getCirculars());
  };

  const handleClearAllCirculars = () => {
    if (!isAdmin && !hasUserPermission(activeUser, 'canManageCirculars')) {
      setUpdateToastMsg('🔒 غير مصرح: يتطلب إلغاء وحذف النشرات تفويضاً رسمياً من مدير النظام.');
      setTimeout(() => setUpdateToastMsg(null), 4000);
      return;
    }
    clearAllCirculars();
    setCirculars([]);
    setUpdateToastMsg('تم إلغاء وحذف جميع النشرات والتعاميم بنجاح 🗑️');
    setTimeout(() => setUpdateToastMsg(null), 3500);
  };

  const handleRestoreDefaultCirculars = () => {
    const restored = restoreDefaultCirculars();
    setCirculars(restored);
    setUpdateToastMsg('تمت استعادة النشرات والقرارات الوزارية المعتمدة بنجاح 📋');
    setTimeout(() => setUpdateToastMsg(null), 3500);
  };

  const handleOpenBackup = () => {
    setIsBackupOpen(true);
  };

  const handleMarkNotificationAsRead = (id: string) => {
    const updated = markNotificationAsRead(id);
    setNotifications(updated);
  };

  const handleMarkAllNotificationsAsRead = () => {
    const updated = markAllNotificationsAsRead();
    setNotifications(updated);
  };

  const handleDeleteNotification = (id: string) => {
    const updated = deleteNotification(id);
    setNotifications(updated);
  };

  const handleSendCoffeeBreak = () => {
    addNotification({
      title: 'ارتاح واشرب القهوة العربية ☕',
      message:
        'استقطع دقائق هادئة من يوم عملك للاستمتاع بفنجان القهوة العربية وتجديد تركيزك ونشاطك، ثم واصل إنجازاتك بكل همة.',
      type: 'system',
      linkTab: 'home',
      priority: 'normal',
    });
    setNotifications(getNotifications());
    setUpdateToastMsg('☕ ارتاح واشرب القهوة العربية — تم إرسال التنبيه إلى مركز الإشعارات');
    setTimeout(() => setUpdateToastMsg(null), 4000);
  };

  if (!activeUser) {
    return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">جاري التحميل...</div>;
  }

  const pendingTasksCount = tasks.filter((t) => t.status !== 'completed').length;
  const pendingSuggestionsCount = isPublicGuestUser(activeUser)
    ? 0
    : getSupportTickets(activeUser.id).filter(
        (t) => t.id !== 'ticket_demo_1' && t.status === 'pending_review'
      ).length;
  const isAdmin = isUserAdmin(activeUser);
  const canAccessSchoolsDb =
    !isPublicGuestUser(activeUser) &&
    (isAdmin || hasUserPermission(activeUser, 'canAccessSchoolsDb'));
  const handleOpenSchoolsDbModal = canAccessSchoolsDb
    ? () => setIsSchoolsDbModalOpen(true)
    : undefined;
  const canManageCirculars = isAdmin || hasUserPermission(activeUser, 'canManageCirculars');
  const canManageSchools = isAdmin || hasUserPermission(activeUser, 'canManageSchools');
  const canExportBackup = isAdmin || hasUserPermission(activeUser, 'canExportBackup');

  if (unauthorizedCloneBlock && !unauthorizedCloneBlock.authorized) {
    const safeOfficialUrl = /^https?:\/\//i.test(unauthorizedCloneBlock.officialUrl)
      ? unauthorizedCloneBlock.officialUrl
      : 'https://ais-pre-grevaiqqtcpuqpcfgzppeh-556947663162.europe-west2.run.app';
    return (
      <div
        dir={dir}
        className="min-h-[100dvh] bg-slate-950 text-white flex items-center justify-center p-6"
      >
        <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-rose-500/40 shadow-2xl p-6 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black text-white">
              {t('نسخة غير مصرح بتشغيلها', 'Unauthorized Copy')}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {t(
                'هذا التطبيق محمي بحقوق الملكية الفكرية لمنظومة إنجاز، ولا يُسمح بنسخ المشروع أو تشغيله خارج النطاق الرسمي المعتمد.',
                'This application is protected under Injaz intellectual property rights and cannot be run outside its authorized domain.'
              )}
            </p>
          </div>
          <div className="text-[11px] font-mono text-slate-400 bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2">
            {APP_COPYRIGHT_ID}
          </div>
          <a
            href={safeOfficialUrl}
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm px-4 py-3 transition-colors"
          >
            {t('الانتقال إلى الرابط الرسمي المعتمد', 'Go to Authorized Link')}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-[100dvh] text-slate-900 dark:text-slate-100 transition-colors app-design-canvas ${
        layoutMode === 'mobile-frame' || layoutMode === 'tablet-compact'
          ? ''
          : ''
      }`}
    >
      {/* Adaptive full-width responsive wrapper (Phone, iPad, Computer) */}
      <div
        className={`mx-auto transition-all duration-200 ${
          layoutMode === 'mobile-frame'
            ? 'w-full lg:max-w-[430px] lg:my-5'
            : layoutMode === 'tablet-compact'
            ? 'w-full xl:max-w-[960px] xl:my-4 xl:px-3'
            : 'w-full'
        }`}
      >
        <div
          className={`${
            layoutMode === 'mobile-frame'
              ? 'min-h-[100dvh] flex flex-col relative app-design-canvas overflow-x-clip lg:rounded-[28px] lg:border-2 lg:border-slate-300 dark:lg:border-slate-700 lg:shadow-xl'
              : layoutMode === 'tablet-compact'
              ? 'min-h-[100dvh] flex flex-col relative app-design-canvas overflow-x-clip xl:rounded-2xl xl:border xl:border-slate-200 dark:xl:border-slate-800 xl:shadow-lg'
              : 'min-h-[100dvh] flex flex-col relative app-design-canvas overflow-x-clip'
          }`}
        >
          {/* Quick 1-Tap Return to Natural Full Screen when previewing Phone/iPad mode on Desktop */}
          {layoutMode !== 'desktop-pro' && (
            <div className="hidden lg:flex items-center justify-between gap-2 px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {layoutMode === 'mobile-frame'
                  ? t('معاينة وضعية الهاتف', 'Mobile Preview Mode')
                  : t('معاينة وضعية الآيباد', 'Tablet Preview Mode')}
              </span>
              <button
                type="button"
                onClick={() => handleSelectLayoutMode('desktop-pro')}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                {t('العودة للوضع الطبيعي', 'Return to Desktop View')}
              </button>
            </div>
          )}

          {showLoginScreen || !isLoggedIn ? (
            <Suspense
              fallback={
                <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400">
                  <div className="w-8 h-8 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                </div>
              }
            >
              <LoginView
                users={users}
                onLoginSuccess={handleLoginSuccess}
                onRegisterUser={handleAddUser}
                onCloudSnapshotSynced={refreshData}
                onOpenAppIcon={() => setIsAppIconModalOpen(true)}
                onOpenShareLink={() => {
                  setShareLinkInitialMode('quick');
                  setShareLinkInitialTarget('home');
                  setIsShareLinkOpen(true);
                }}
                onOpenCopyright={() => setIsCopyrightModalOpen(true)}
                onOpenPrivacy={() => setIsPrivacyModalOpen(true)}
                onUpdateApp={() => void handleUpdateApp()}
                isUpdatingApp={isUpdatingApp}
              />
            </Suspense>
          ) : (
            <>
              {/* Top Bar Header */}
              <Header
                activeUser={activeUser}
                isDark={isDark}
                colorScheme={colorScheme}
                onToggleTheme={handleToggleTheme}
                isDeviceFrame={isDeviceFrame}
                onToggleDeviceFrame={handleToggleDeviceFrame}
                onOpenUserSwitcher={() => setIsUserSwitcherOpen(true)}
                onOpenBackup={handleOpenBackup}
                activeTab={activeTab}
                onOpenEditProfile={() =>
                  isPublicGuestUser(activeUser)
                    ? setShowLoginScreen(true)
                    : setIsEditProfileOpen(true)
                }
                onOpenThemeCustomizer={() => setIsThemeCustomizerOpen(true)}
                onOpenInstall={() => setIsPWAInstallOpen(true)}
                onOpenShareLink={() => {
                  setShareLinkInitialMode('quick');
                  setShareLinkInitialTarget('home');
                  setIsShareLinkOpen(true);
                }}
                onOpenAppIcon={() => setIsAppIconModalOpen(true)}
                onRefreshApp={() => void handleUpdateApp()}
                isUpdatingApp={isUpdatingApp}
                usersCount={
                  isUserAdmin(activeUser)
                    ? globalAdminAnalytics?.stats.totalUsers ?? users.length
                    : undefined
                }
                onlineViewersCount={
                  isUserAdmin(activeUser)
                    ? globalAdminAnalytics?.viewerSummary?.onlineNowCount ?? 0
                    : 0
                }
                onOpenNotifications={() => setIsNotificationsOpen(true)}
                unreadNotificationsCount={notifications.filter((n) => !n.isRead).length}
                onOpenCopyright={() => setIsCopyrightModalOpen(true)}
                onOpenAiSupport={() => handleNavigateTab('aiAssistant')}
                onOpenSchoolsDbModal={handleOpenSchoolsDbModal}
                onOpenUsersAnalytics={
                  isUserAdmin(activeUser) ? handleOpenGlobalAdminAnalytics : undefined
                }
                onOpenGlobalSearch={() => setIsGlobalSearchOpen(true)}
                onOpenMonthlyReport={() => setIsMonthlyReportOpen(true)}
                onOpenOnboarding={() => setIsOnboardingOpen(true)}
                onOpenLogin={() => setShowLoginScreen(true)}
                onLogout={() => setIsLogoutConfirmOpen(true)}
              />

              {/* Update Success Toast Banner */}
              {updateToastMsg && (
                <div className="bg-slate-900 dark:bg-slate-900 border-b border-emerald-500/30 text-white z-20 animate-fade-in">
                  <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 text-xs font-semibold flex items-center justify-between gap-3">
                    <span className="truncate">{updateToastMsg}</span>
                    <button
                      type="button"
                      onClick={() => setUpdateToastMsg(null)}
                      aria-label={t('إغلاق الإشعار', 'Dismiss notice')}
                      className="text-slate-400 hover:text-white cursor-pointer text-xs px-1.5 py-0.5 rounded-md hover:bg-white/10 transition-colors shrink-0"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )}

              {/* Workspace Row: Right-Side Navigation Panel (RTL start) + Main Content */}
              <div className="w-full max-w-[1440px] mx-auto flex flex-1 items-start min-w-0">
                <Navigation
                  activeTab={activeTab}
                  onChangeTab={handleNavigateTab}
                  onPrefetchTab={preloadTabChunk}
                  pendingTasksCount={pendingTasksCount}
                  pendingSuggestionsCount={pendingSuggestionsCount}
                  isCompactFrame={layoutMode === 'mobile-frame'}
                  userId={activeUser.id}
                  userJobTitle={activeUser.jobTitle}
                />

                <div className="flex-1 min-w-0 flex flex-col">
                  {/* Main Scrollable View Area (Keep-Alive Cache for Instant Zero-Delay Tab Switching) */}
                  <main className="flex-1 px-3 pt-3.5 pb-6 sm:px-5 sm:pt-5 sm:pb-8 lg:px-7 lg:pt-6 lg:pb-10 overflow-x-clip">
                {visitedTabs.has('home') && (
                  <KeepAliveTabPane isActive={activeTab === 'home'}>
                    <HomeView
                      activeUser={activeUser}
                      tasks={tasks}
                      achievements={achievements}
                      circulars={circulars}
                      onNavigate={handleNavigateTab}
                      onOpenTaskModal={() => {
                        setTaskToEdit(undefined);
                        setIsTaskModalOpen(true);
                      }}
                      onOpenCircularModal={() => setIsCircularModalOpen(true)}
                      onToggleTaskStatus={handleToggleTaskStatus}
                      onSelectCircular={(circ) => setSelectedCircular(circ)}
                      onOpenCertificate={() => setIsCertificateOpen(true)}
                      users={
                        isUserAdmin(activeUser) || isUserDelegated(activeUser) ? users : []
                      }
                      onOpenUserSwitcher={isUserAdmin(activeUser) ? () => setIsUserSwitcherOpen(true) : undefined}
                      notifications={notifications}
                      onOpenNotifications={() => setIsNotificationsOpen(true)}
                      onMarkNotificationAsRead={handleMarkNotificationAsRead}
                      onOpenPresenceModal={handleOpenPresenceModal}
                      todayPresenceRecord={todayPresenceRecord}
                      todayPunches={todayPunches}
                      shiftGender={shiftGender}
                      onOpenAiSupport={() => handleNavigateTab('aiAssistant')}
                      onOpenSchoolsDbModal={handleOpenSchoolsDbModal}
                      onOpenManualCheckIn={() => handleOpenPresenceModal('check_in', 'manual')}
                      onOpenShareLink={(target, mode) => {
                        const nextTarget = target || 'home';
                        setShareLinkInitialTarget(nextTarget);
                        setShareLinkInitialMode(
                          mode || (nextTarget === 'home' ? 'quick' : 'custom')
                        );
                        setIsShareLinkOpen(true);
                      }}
                      onUpdateApp={() => void handleUpdateApp()}
                      isUpdatingApp={isUpdatingApp}
                      onLogout={isPublicGuestUser(activeUser) ? undefined : () => setIsLogoutConfirmOpen(true)}
                    />
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('attendance') && (
                  <KeepAliveTabPane isActive={activeTab === 'attendance'}>
                    <Suspense
                      fallback={
                        <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                          <span className="text-xs font-semibold">جاري الفتح...</span>
                        </div>
                      }
                    >
                      <AttendanceSystemView
                        activeUser={activeUser}
                        todayPunches={todayPunches}
                        shiftGender={shiftGender}
                        onChangeShiftGender={setShiftGender}
                        onDataMutated={refreshData}
                        isActive={activeTab === 'attendance'}
                      />
                    </Suspense>
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('teacherAttendance') && (
                  <KeepAliveTabPane isActive={activeTab === 'teacherAttendance'}>
                    <Suspense
                      fallback={
                        <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                          <span className="text-xs font-semibold">جاري الفتح...</span>
                        </div>
                      }
                    >
                      <TeacherAttendanceSystemView
                        activeUser={activeUser}
                        initialStage={
                          initialDeepLink.hasDeepLink &&
                          (initialDeepLink.teacherStage === 'رياض أطفال' ||
                            initialDeepLink.teacherStage === 'ابتدائي' ||
                            initialDeepLink.teacherStage === 'متوسط' ||
                            initialDeepLink.teacherStage === 'ثانوي')
                            ? (initialDeepLink.teacherStage as SchoolStageType)
                            : undefined
                        }
                        onDataMutated={refreshData}
                        isActive={activeTab === 'teacherAttendance'}
                      />
                    </Suspense>
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('overtime') && (
                  <KeepAliveTabPane isActive={activeTab === 'overtime'}>
                    <Suspense
                      fallback={
                        <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                          <span className="text-xs font-semibold">جاري الفتح...</span>
                        </div>
                      }
                    >
                      <OvertimeActualDaysView activeUser={activeUser} />
                    </Suspense>
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('leaves') && (
                  <KeepAliveTabPane isActive={activeTab === 'leaves'}>
                    <Suspense
                      fallback={
                        <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                          <span className="text-xs font-semibold">جاري الفتح...</span>
                        </div>
                      }
                    >
                      <LeaveTypesGuideView activeUser={activeUser} />
                    </Suspense>
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('calendar') && (
                  <KeepAliveTabPane isActive={activeTab === 'calendar'}>
                    <Suspense
                      fallback={
                        <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                          <span className="text-xs font-semibold">جاري الفتح...</span>
                        </div>
                      }
                    >
                      <OfficialCalendarView />
                    </Suspense>
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('tasks') && (
                  <KeepAliveTabPane isActive={activeTab === 'tasks'}>
                    <Suspense
                      fallback={
                        <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                          <span className="text-xs font-semibold">جاري الفتح...</span>
                        </div>
                      }
                    >
                      <TasksView
                        tasks={tasks}
                        userName={activeUser.name}
                        onOpenTaskModal={(task) => {
                          setTaskToEdit(task);
                          setIsTaskModalOpen(true);
                        }}
                        onToggleTaskStatus={handleToggleTaskStatus}
                        onToggleSubtask={handleToggleSubtask}
                        onDeleteTask={handleDeleteTask}
                        onOpenSchoolsDirectory={() => setIsSchoolsDirectoryOpen(true)}
                        onSelectCircular={(circ) => setSelectedCircular(circ)}
                        onOpenSchoolsDbModal={handleOpenSchoolsDbModal}
                      />
                    </Suspense>
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('achievements') && (
                  <KeepAliveTabPane isActive={activeTab === 'achievements'}>
                    <Suspense
                      fallback={
                        <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                          <span className="text-xs font-semibold">جاري الفتح...</span>
                        </div>
                      }
                    >
                      <AchievementsView
                        achievements={achievements}
                        tasks={tasks}
                        activeUser={activeUser}
                        onOpenAchievementModal={() => setIsAchievementModalOpen(true)}
                        onDeleteAchievement={handleDeleteAchievement}
                        onOpenCertificate={() => setIsCertificateOpen(true)}
                      />
                    </Suspense>
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('archive') && (
                  <KeepAliveTabPane isActive={activeTab === 'archive'}>
                    <Suspense
                      fallback={
                        <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                          <span className="text-xs font-semibold">جاري الفتح...</span>
                        </div>
                      }
                    >
                      <PersonalArchiveView
                        activeUser={activeUser}
                        onOpenLogin={() => setShowLoginScreen(true)}
                      />
                    </Suspense>
                  </KeepAliveTabPane>
                )}

                {(visitedTabs.has('services') || activeTab === 'services') && (
                  <KeepAliveTabPane isActive={activeTab === 'services'}>
                    <TabErrorBoundary
                      tabLabel="الخدمات الإدارية"
                      resetKey={`${activeUser?.id || 'guest'}-${activeTab}`}
                    >
                      <Suspense
                        fallback={
                          <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                            <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                            <span className="text-xs font-semibold">جاري الفتح...</span>
                          </div>
                        }
                      >
                        <ServicesView
                          activeUser={activeUser}
                          users={isUserAdmin(activeUser) ? users : []}
                          onOpenSchoolsDirectory={() => setIsSchoolsDirectoryOpen(true)}
                          onOpenCertificate={() => setIsCertificateOpen(true)}
                          onOpenBackup={handleOpenBackup}
                          onNavigateCirculars={() => handleNavigateTab('circulars')}
                          onNavigateTasks={() => handleNavigateTab('tasks')}
                          onNavigateExcellentWorkDays={() => setIsExcellentWorkDaysModalOpen(true)}
                          onOpenAppIcon={() => setIsAppIconModalOpen(true)}
                          onOpenUserSwitcher={isUserAdmin(activeUser) ? () => setIsUserSwitcherOpen(true) : undefined}
                          onOpenPresenceModal={handleOpenPresenceModal}
                          onOpenCopyright={() => setIsCopyrightModalOpen(true)}
                          onOpenAiSupport={() => handleNavigateTab('aiAssistant')}
                          onOpenSchoolsDbModal={handleOpenSchoolsDbModal}
                        />
                      </Suspense>
                    </TabErrorBoundary>
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('lessonPrep') && (
                  <KeepAliveTabPane isActive={activeTab === 'lessonPrep'}>
                    <TabErrorBoundary
                      tabLabel="تحضير الدروس الذكي"
                      resetKey={`${activeUser?.id || 'guest'}-lessonPrep`}
                    >
                      <Suspense
                        fallback={
                          <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                            <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                            <span className="text-xs font-semibold">جاري الفتح...</span>
                          </div>
                        }
                      >
                        <TeacherLessonPrepView activeUser={activeUser} />
                      </Suspense>
                    </TabErrorBoundary>
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('aiAssistant') && (
                  <KeepAliveTabPane isActive={activeTab === 'aiAssistant'}>
                    <Suspense
                      fallback={
                        <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                          <span className="text-xs font-semibold">جاري الفتح...</span>
                        </div>
                      }
                    >
                      <AiAssistantView
                        activeUser={activeUser}
                        tasks={tasks}
                        teacherTasks={teacherTasks}
                        todayPunches={todayPunches}
                        isCompactFrame={layoutMode === 'mobile-frame'}
                        onNavigateTab={handleNavigateTab}
                        onDataMutated={refreshData}
                      />
                    </Suspense>
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('circulars') && (
                  <KeepAliveTabPane isActive={activeTab === 'circulars'}>
                    <Suspense
                      fallback={
                        <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                          <span className="text-xs font-semibold">جاري الفتح...</span>
                        </div>
                      }
                    >
                      <CircularsView
                        circulars={circulars}
                        activeUser={activeUser}
                        isAdmin={canManageCirculars}
                        onOpenCircularModal={() => setIsCircularModalOpen(true)}
                        onSelectCircular={(circ) => setSelectedCircular(circ)}
                        onDeleteCircular={handleDeleteCircular}
                        onClearAllCirculars={handleClearAllCirculars}
                        onRestoreDefaultCirculars={handleRestoreDefaultCirculars}
                        onSaveTask={handleSaveTask}
                      />
                    </Suspense>
                  </KeepAliveTabPane>
                )}

                {visitedTabs.has('suggestions') && (
                  <KeepAliveTabPane isActive={activeTab === 'suggestions'}>
                    <Suspense
                      fallback={
                        <div className="w-full py-12 flex items-center justify-center gap-2.5 text-slate-500 dark:text-slate-400">
                          <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                          <span className="text-xs font-semibold">جاري الفتح...</span>
                        </div>
                      }
                    >
                      <SuggestionsInquiriesView
                        activeUser={activeUser}
                        onOpenLogin={() => setShowLoginScreen(true)}
                        onDataMutated={refreshData}
                      />
                    </Suspense>
                  </KeepAliveTabPane>
                )}
                  </main>

                  {/* Official Application Copyright & Legal Footer */}
                  <AppFooter
                    onOpenCopyright={() => setIsCopyrightModalOpen(true)}
                    onOpenPrivacy={() => setIsPrivacyModalOpen(true)}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Global Interactive Modals (Lazy-Loaded Strictly On Demand) */}
      <Suspense fallback={null}>
        {isUserSwitcherOpen && (
          <UserSwitcherModal
            isOpen={isUserSwitcherOpen}
            onClose={() => setIsUserSwitcherOpen(false)}
            users={users}
            activeUserId={activeUser.id}
            onSelectUser={handleSelectUser}
            onAddUser={handleAddUser}
            onUpdateUser={handleUpdateUser}
            onPurgeUsers={handlePurgeUsers}
            onRefreshUsers={refreshData}
            onLogout={() => {
              setIsUserSwitcherOpen(false);
              setIsLogoutConfirmOpen(true);
            }}
          />
        )}

        {isEditProfileOpen && (
          <EditProfileModal
            isOpen={isEditProfileOpen}
            onClose={() => setIsEditProfileOpen(false)}
            user={activeUser}
            onSave={handleUpdateUser}
            onAccountDeleted={() => {
              setIsEditProfileOpen(false);
              handleContinueAsPublicVisitor();
            }}
          />
        )}

        {isTaskModalOpen && (
          <TaskModal
            isOpen={isTaskModalOpen}
            onClose={() => {
              setIsTaskModalOpen(false);
              setTaskToEdit(undefined);
            }}
            activeUserId={activeUser.id}
            taskToEdit={taskToEdit}
            canAccessSchoolsDb={canAccessSchoolsDb}
            onSave={handleSaveTask}
          />
        )}

        {isAchievementModalOpen && (
          <AchievementModal
            isOpen={isAchievementModalOpen}
            onClose={() => setIsAchievementModalOpen(false)}
            activeUserId={activeUser.id}
            onSave={handleSaveAchievement}
          />
        )}

        {isCircularModalOpen && (
          <CircularModal
            isOpen={isCircularModalOpen}
            isAdmin={canManageCirculars}
            onClose={() => setIsCircularModalOpen(false)}
            onSave={handleSaveCircular}
          />
        )}

        {selectedCircular && (
          <CircularPdfModal
            circular={selectedCircular}
            onClose={() => setSelectedCircular(null)}
          />
        )}

        {isCertificateOpen && (
          <CertificateViewModal
            isOpen={isCertificateOpen}
            onClose={() => setIsCertificateOpen(false)}
            activeUser={activeUser}
          />
        )}

        {isBackupOpen && (
          <BackupModal
            isOpen={isBackupOpen}
            isAdmin={canExportBackup}
            activeUser={activeUser}
            onClose={() => setIsBackupOpen(false)}
            onDataChanged={refreshData}
          />
        )}

        {isSchoolsDirectoryOpen && (
          <SchoolsDirectoryModal
            isOpen={isSchoolsDirectoryOpen}
            isAdmin={canManageSchools}
            onClose={() => setIsSchoolsDirectoryOpen(false)}
            schools={schools}
            onSchoolsChanged={refreshData}
            onOpenSchoolsDbModal={handleOpenSchoolsDbModal}
            onSelectSchool={(schoolName, stage, district) => {
              setTaskToEdit(undefined);
              setIsTaskModalOpen(true);
            }}
          />
        )}

        {isSchoolsDbModalOpen && canAccessSchoolsDb && (
          <SchoolDatabaseNumbersModal
            isOpen={isSchoolsDbModalOpen && canAccessSchoolsDb}
            canAccess={canAccessSchoolsDb}
            onClose={() => setIsSchoolsDbModalOpen(false)}
            onSelectSchool={(sch) => {
              setTaskToEdit(undefined);
              setIsTaskModalOpen(true);
            }}
          />
        )}

        {isThemeCustomizerOpen && (
          <ThemeCustomizerModal
            isOpen={isThemeCustomizerOpen}
            onClose={() => setIsThemeCustomizerOpen(false)}
            activeThemeId={themeId}
            onSelectTheme={handleSelectTheme}
            layoutMode={layoutMode}
            onSelectLayoutMode={handleSelectLayoutMode}
            cardStyle={cardStyle}
            onSelectCardStyle={handleSelectCardStyle}
            isDark={isDark}
            colorScheme={colorScheme}
            systemPrefersDark={systemPrefersDark}
            onSelectColorScheme={handleSelectColorScheme}
            onToggleTheme={handleToggleTheme}
            onApplyFullDesign={handleApplyFullDesign}
          />
        )}

        {isPWAInstallOpen && (
          <PWAInstallModal
            isOpen={isPWAInstallOpen}
            onClose={() => setIsPWAInstallOpen(false)}
          />
        )}

        {isShareLinkOpen && (
          <ShareWebLinkModal
            isOpen={isShareLinkOpen}
            onClose={() => setIsShareLinkOpen(false)}
            initialMode={shareLinkInitialMode}
            initialTarget={shareLinkInitialTarget}
            onUpdateApp={() => void handleUpdateApp()}
            onOpenInstallModal={() => {
              setIsShareLinkOpen(false);
              setIsPWAInstallOpen(true);
            }}
            isUpdatingApp={isUpdatingApp}
            canManageOfficialWebUrl={isLoggedIn && Boolean(activeUser && isUserAdmin(activeUser))}
            activeUser={activeUser}
          />
        )}

        {isAdminAnalyticsModalOpen && isUserAdmin(activeUser) && globalAdminAnalytics && (
          <UsersAnalyticsModal
            analytics={globalAdminAnalytics}
            adminName={activeUser.name}
            isLoading={isLoadingGlobalAnalytics}
            onRefresh={() => void refreshGlobalAdminAnalytics()}
            onOpenUserSwitcher={() => setIsUserSwitcherOpen(true)}
            onClose={() => setIsAdminAnalyticsModalOpen(false)}
          />
        )}

        {isAppIconModalOpen && (
          <AppIconModal
            isOpen={isAppIconModalOpen}
            onClose={() => setIsAppIconModalOpen(false)}
          />
        )}

        {isNotificationsOpen && (
          <NotificationsModal
            isOpen={isNotificationsOpen}
            onClose={() => setIsNotificationsOpen(false)}
            notifications={notifications}
            onMarkAsRead={handleMarkNotificationAsRead}
            onMarkAllAsRead={handleMarkAllNotificationsAsRead}
            onDeleteNotification={handleDeleteNotification}
            onNavigateTab={(tab) => {
              handleNavigateTab(
                tab === 'teacherTasks' || tab === 'teacherAttendance'
                  ? 'home'
                  : (tab as TabType)
              );
              setIsNotificationsOpen(false);
            }}
            onOpenPresenceModal={handleOpenPresenceModal}
            onSendCoffeeBreak={handleSendCoffeeBreak}
          />
        )}

        {/* Official Workday Presence & Attendance Biometric Modal (تسجيل دخول · إثبات تواجد · تسجيل خروج) */}
        {isPresenceModalOpen && activeUser && (
          <PresenceBiometricModal
            isOpen={isPresenceModalOpen}
            onClose={() => setIsPresenceModalOpen(false)}
            activeUser={activeUser}
            initialPunchType={targetPunchType}
            initialTab={targetPresenceTab}
            todayPunches={todayPunches}
            onSavePresence={(rec) => {
              addPresenceRecord(rec);
              refreshData();
            }}
            todayRecord={todayPresenceRecord}
            shiftGender={shiftGender}
            onChangeShiftGender={setShiftGender}
            previewArrivalTime={previewArrivalTime}
            onChangePreviewArrivalTime={setPreviewArrivalTime}
          />
        )}

        {/* Logout Confirmation Modal */}
        {isLogoutConfirmOpen && activeUser && (
          <LogoutConfirmationModal
            isOpen={isLogoutConfirmOpen}
            onClose={() => setIsLogoutConfirmOpen(false)}
            onConfirmLogout={() => {
              setIsLogoutConfirmOpen(false);
              handleLogout();
            }}
            activeUser={activeUser}
          />
        )}

        {/* Official Copyright & Legal Rights Modal */}
        {isCopyrightModalOpen && (
          <CopyrightModal
            isOpen={isCopyrightModalOpen}
            onClose={() => setIsCopyrightModalOpen(false)}
          />
        )}

        {/* Privacy Policy Modal (Google Play & Apple App Store Compliant) */}
        {isPrivacyModalOpen && (
          <PrivacyPolicyModal
            isOpen={isPrivacyModalOpen}
            onClose={() => setIsPrivacyModalOpen(false)}
          />
        )}
      </Suspense>

      {/* Global Silent Smartwatch Notification Monitor */}
      {isLoggedIn && activeUser && (
        <GlobalSmartwatchAlertMonitor
          activeUser={activeUser}
          shiftGender={shiftGender}
        />
      )}

      {/* Excellent Work Days Calculator Standalone Modal */}
      {isExcellentWorkDaysModalOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => setIsExcellentWorkDaysModalOpen(false)}
        >
          <div
            className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                الأيام الفعلية للأعمال الممتازة
              </h3>
              <button
                type="button"
                onClick={() => setIsExcellentWorkDaysModalOpen(false)}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 sm:p-5">
              <Suspense
                fallback={
                  <div className="py-10 flex items-center justify-center">
                    <div className="w-7 h-7 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                  </div>
                }
              >
                <TeacherExcellentWorkDaysSection activeUser={activeUser} />
              </Suspense>
            </div>
          </div>
        </div>
      )}
      {/* Global Fast Search Modal (Ctrl+K) */}
      {isGlobalSearchOpen && (
        <Suspense fallback={null}>
          <GlobalSearchModal
            isOpen={isGlobalSearchOpen}
            onClose={() => setIsGlobalSearchOpen(false)}
            circulars={circulars}
            tasks={tasks}
            achievements={achievements}
            schools={schools}
            canAccessSchoolsDb={canAccessSchoolsDb}
            onNavigateTab={handleNavigateTab}
            onSelectCircular={(circ) => setSelectedCircular(circ)}
            onOpenMonthlyReport={() => setIsMonthlyReportOpen(true)}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            onOpenBackup={handleOpenBackup}
            onOpenSchoolsDirectory={() => setIsSchoolsDirectoryOpen(true)}
            onOpenSchoolsDbModal={handleOpenSchoolsDbModal}
          />
        </Suspense>
      )}

      {/* Unified Monthly Executive Report Modal */}
      {isMonthlyReportOpen && (
        <Suspense fallback={null}>
          <UnifiedMonthlyReportModal
            isOpen={isMonthlyReportOpen}
            onClose={() => setIsMonthlyReportOpen(false)}
            activeUser={activeUser}
            tasks={tasks}
            achievements={achievements}
          />
        </Suspense>
      )}

      {/* 3-Step Quick Onboarding Setup Wizard */}
      {isOnboardingOpen && activeUser && (
        <Suspense fallback={null}>
          <OnboardingWizardModal
            isOpen={isOnboardingOpen}
            activeUser={activeUser}
            shiftGender={shiftGender}
            onClose={() => setIsOnboardingOpen(false)}
          />
        </Suspense>
      )}

      {/* Automatic App Update Notice (shown only when a newer build is actively applying) */}
      {autoUpdateNotice && autoUpdateNotice.status !== 'idle' && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-[80] w-[calc(100%-1.5rem)] max-w-md rounded-2xl bg-slate-900/95 dark:bg-slate-950/95 text-white border border-emerald-500/40 shadow-2xl backdrop-blur-md px-4 py-3 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <RefreshCw
              className={`w-4 h-4 text-emerald-400 shrink-0 ${
                autoUpdateNotice.status === 'updating' ? 'animate-spin' : ''
              }`}
            />
            <span className="text-xs sm:text-sm font-semibold leading-snug">
              {autoUpdateNotice.status === 'updating'
                ? t(
                    `جاري تحديث التطبيق تلقائياً إلى أحدث إصدار${
                      autoUpdateNotice.targetReleaseTag
                        ? ` (${autoUpdateNotice.targetReleaseTag})`
                        : ''
                    }...`,
                    `Automatically updating to the latest release${
                      autoUpdateNotice.targetReleaseTag
                        ? ` (${autoUpdateNotice.targetReleaseTag})`
                        : ''
                    }...`
                  )
                : t(
                    `يتوفر إصدار أحدث${
                      autoUpdateNotice.targetReleaseTag
                        ? ` (${autoUpdateNotice.targetReleaseTag})`
                        : ''
                    } — سيتم التحديث تلقائياً فور انتهائك من الكتابة`,
                    `A newer version${
                      autoUpdateNotice.targetReleaseTag
                        ? ` (${autoUpdateNotice.targetReleaseTag})`
                        : ''
                    } is available — it will apply once you finish typing`
                  )}
            </span>
          </div>
          {autoUpdateNotice.status === 'deferred' && (
            <button
              type="button"
              onClick={autoUpdateNotice.applyNow}
              className="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 transition-colors cursor-pointer"
            >
              {t('تحديث الآن', 'Update Now')}
            </button>
          )}
        </div>
      )}

      {/* Subtle Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
  );
}
