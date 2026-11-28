/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header.tsx';
import { Navigation, TabType } from './components/Navigation.tsx';
import { HomeView } from './components/HomeView.tsx';
import { AttendanceSystemView } from './components/AttendanceSystemView.tsx';
import { TeacherAttendanceSystemView } from './components/TeacherAttendanceSystemView.tsx';
import { OvertimeActualDaysView } from './components/OvertimeActualDaysView.tsx';
import { LeaveTypesGuideView } from './components/LeaveTypesGuideView.tsx';
import { TasksView } from './components/TasksView.tsx';
import { TeacherExcellentWorkDaysSection } from './components/TeacherExcellentWorkDaysSection.tsx';
import { AchievementsView } from './components/AchievementsView.tsx';
import { CircularsView } from './components/CircularsView.tsx';
import { ServicesView } from './components/ServicesView.tsx';

import { LoginView } from './components/LoginView.tsx';
import { UserSwitcherModal } from './components/UserSwitcherModal.tsx';
import { LogoutConfirmationModal } from './components/LogoutConfirmationModal.tsx';
import { TaskModal } from './components/TaskModal.tsx';
import { AchievementModal } from './components/AchievementModal.tsx';
import { CircularModal } from './components/CircularModal.tsx';
import { CircularPdfModal } from './components/CircularPdfModal.tsx';
import { CertificateViewModal } from './components/CertificateViewModal.tsx';
import { BackupModal } from './components/BackupModal.tsx';
import { SchoolsDirectoryModal } from './components/SchoolsDirectoryModal.tsx';
import { SchoolDatabaseNumbersModal } from './components/SchoolDatabaseNumbersModal.tsx';

import { EditProfileModal } from './components/EditProfileModal.tsx';
import { ThemeCustomizerModal } from './components/ThemeCustomizerModal.tsx';
import { PWAInstallModal } from './components/PWAInstallModal.tsx';
import { ShareWebLinkModal } from './components/ShareWebLinkModal.tsx';
import { AppIconModal } from './components/AppIconModal.tsx';
import { NotificationsModal } from './components/NotificationsModal.tsx';
import { PresenceBiometricModal } from './components/PresenceBiometricModal.tsx';
import { GlobalPresenceSirenMonitor } from './components/GlobalPresenceSirenMonitor.tsx';
import { CopyrightModal } from './components/CopyrightModal.tsx';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { AiAssistantView } from './components/AiAssistantView.tsx';
import { AppFooter } from './components/AppFooter.tsx';
import {
  ThemeId,
  LayoutMode,
  CardStyle,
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
} from './types.ts';
import {
  getUsers,
  getActiveUser,
  setActiveUserId,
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
  setActiveCloudSessionCredentials,
  signOutGoogleAccount,
  trackUserActivity,
  isGoogleSessionActive,
} from './lib/cloudSync.ts';
import {
  AppDeepLinkTarget,
  ParsedAppDeepLink,
  parseAppDeepLinkFromUrl,
} from './utils/appLinks.ts';
import { fetchServerAppVersion, performFullAppUpdate } from './utils/appUpdate.ts';
import { runSmartAutoBackupCycle } from './utils/backupMemory.ts';
import { Wifi, Battery, X } from 'lucide-react';

export default function App() {
  // Theme state
  const [isDark, setIsDark] = useState<boolean>(() => {
    return (
      localStorage.getItem('masari_theme') === 'dark' ||
      (!localStorage.getItem('masari_theme') &&
        window.matchMedia('(prefers-color-scheme: dark)').matches)
    );
  });

  // Professional Theme & Style States (أكثر من شكل احترافي)
  const [themeId, setThemeId] = useState<ThemeId>(() => getSavedTheme());
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => getSavedLayoutMode());
  const [cardStyle, setCardStyle] = useState<CardStyle>(() => getSavedCardStyle());
  const [isThemeCustomizerOpen, setIsThemeCustomizerOpen] = useState<boolean>(false);

  // Active Tab & Calculator Modal Deep Links (parsed once from URL query params if present)
  const [initialDeepLink] = useState<ParsedAppDeepLink>(() => parseAppDeepLinkFromUrl());
  const [activeTab, setActiveTab] = useState<TabType>(initialDeepLink.tab);
  const [isExcellentWorkDaysModalOpen, setIsExcellentWorkDaysModalOpen] = useState<boolean>(() =>
    Boolean(initialDeepLink.hasDeepLink && initialDeepLink.teacherSection === 'excellentDays')
  );
  const [shareLinkInitialTarget, setShareLinkInitialTarget] = useState<AppDeepLinkTarget>('home');
  const [shareLinkInitialMode, setShareLinkInitialMode] = useState<'quick' | 'custom'>('quick');

  // User, Session & Data State
  const [isLoggedIn, setIsLoggedInState] = useState<boolean>(() => getIsLoggedIn());
  const [users, setUsers] = useState<UserProfile[]>(() => getUsers());
  const [activeUser, setActiveUser] = useState<UserProfile>(() => getActiveUser());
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
  const [isCopyrightModalOpen, setIsCopyrightModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>(() => getNotifications());
  const [updateToastMsg, setUpdateToastMsg] = useState<string | null>(null);
  const [isUpdatingApp, setIsUpdatingApp] = useState<boolean>(false);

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

  // Synchronize Dark Mode on HTML tag
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('masari_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('masari_theme', 'light');
    }
  }, [isDark]);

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

  const isDeviceFrame = layoutMode === 'mobile-frame';
  const handleToggleDeviceFrame = () => {
    const nextMode = layoutMode === 'mobile-frame' ? 'desktop-pro' : 'mobile-frame';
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
    void fetchServerAppVersion();
  }, [refreshData]);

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
    if (!isLoggedIn || !activeUser) {
      bootRestoredUserIdRef.current = null;
      return;
    }
    setActiveCloudSessionCredentials({
      appUserId: activeUser.id,
      civilId: activeUser.civilId,
      pin: activeUser.pin || '1234',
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
    if (!isLoggedIn || !activeUser) return;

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
    if (!isLoggedIn || !activeUser) return;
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

  // Track section transitions while logged in
  useEffect(() => {
    if (!isLoggedIn || !activeUser || !activeTab) return;
    const key = `${activeUser.id}:${activeTab}`;
    const now = Date.now();
    if (
      lastTrackedSectionRef.current &&
      lastTrackedSectionRef.current.key === key &&
      now - lastTrackedSectionRef.current.at < 20_000
    ) {
      return;
    }
    lastTrackedSectionRef.current = { key, at: now };
    void trackUserActivity({
      appUserId: activeUser.id,
      userName: activeUser.name,
      civilId: activeUser.civilId,
      eventType: 'section_visit',
      section: activeTab,
    });
  }, [isLoggedIn, activeUser, activeTab]);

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
      pin: user.pin || '1234',
    });
    setIsLoggedIn(true, rememberSession);
    setIsLoggedInState(true);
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

  const handleLogout = () => {
    trackedSessionUserRef.current = null;
    bootRestoredUserIdRef.current = null;
    logoutUser();
    void signOutGoogleAccount();
    setIsLoggedInState(false);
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
          window.location.reload();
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
  const isAdmin = isUserAdmin(activeUser);
  const canManageCirculars = isAdmin || hasUserPermission(activeUser, 'canManageCirculars');
  const canManageSchools = isAdmin || hasUserPermission(activeUser, 'canManageSchools');
  const canExportBackup = isAdmin || hasUserPermission(activeUser, 'canExportBackup');

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Container wrapper: adaptive layout based on layoutMode (Desktop Pro / Tablet / Mobile Frame) */}
      <div
        className={`mx-auto transition-all duration-300 ${
          layoutMode === 'mobile-frame'
            ? 'max-w-md my-0 sm:my-6'
            : layoutMode === 'tablet-compact'
            ? 'max-w-4xl my-0 sm:my-4'
            : 'max-w-6xl my-0 sm:my-3'
        }`}
      >
        <div
          className={`${
            layoutMode === 'mobile-frame'
              ? 'sm:rounded-[44px] sm:border-[10px] sm:border-slate-800 dark:sm:border-slate-800 sm:shadow-2xl overflow-hidden min-h-screen sm:min-h-[880px] flex flex-col relative bg-slate-50 dark:bg-slate-950'
              : 'min-h-screen flex flex-col relative bg-slate-50 dark:bg-slate-950 sm:rounded-3xl sm:border border-slate-200 dark:border-slate-800 sm:shadow-xl overflow-hidden'
          }`}
        >
          {/* Simulated Mobile Status Bar (Visible on mobile-frame mode) */}
          {layoutMode === 'mobile-frame' && (
            <div className="hidden sm:flex items-center justify-between px-7 pt-3 pb-1 text-slate-900 dark:text-slate-200 text-xs font-semibold z-40 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md select-none">
              <span className="font-mono tabular-nums">
                {new Date().toLocaleTimeString('ar-KW', { hour: '2-digit', minute: '2-digit', hour12: false })}
              </span>
              {/* iPhone Dynamic Island Mock */}
              <div className="w-24 h-4 bg-black rounded-full mx-auto" />
              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <Wifi className="w-3.5 h-3.5" />
                <span className="text-[10px] font-mono">5G</span>
                <Battery className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
          )}

          {!isLoggedIn ? (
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
          ) : (
            <>
              {/* Top Bar Header */}
              <Header
                activeUser={activeUser}
                isDark={isDark}
                onToggleTheme={() => setIsDark(!isDark)}
                isDeviceFrame={isDeviceFrame}
                onToggleDeviceFrame={handleToggleDeviceFrame}
                onOpenUserSwitcher={() => setIsUserSwitcherOpen(true)}
                onOpenBackup={handleOpenBackup}
                activeTab={activeTab}
                onOpenEditProfile={() => setIsEditProfileOpen(true)}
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
                usersCount={isUserAdmin(activeUser) ? users.length : undefined}
                onOpenNotifications={() => setIsNotificationsOpen(true)}
                unreadNotificationsCount={notifications.filter((n) => !n.isRead).length}
                onOpenCopyright={() => setIsCopyrightModalOpen(true)}
                onOpenAiSupport={() => setActiveTab('aiAssistant')}
                onOpenSchoolsDbModal={() => setIsSchoolsDbModalOpen(true)}
                onLogout={() => setIsLogoutConfirmOpen(true)}
              />


              {/* Update Success Toast Banner */}
              {updateToastMsg && (
                <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between shadow-md animate-fade-in z-20">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                    <span>{updateToastMsg}</span>
                  </div>
                  <button
                    onClick={() => setUpdateToastMsg(null)}
                    className="text-white/80 hover:text-white cursor-pointer text-xs"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Main Scrollable View Area */}
              <main className="flex-1 p-4 sm:p-5 overflow-y-auto">
                {activeTab === 'home' && (
                  <HomeView
                    activeUser={activeUser}
                    tasks={tasks}
                    achievements={achievements}
                    circulars={circulars}
                    onNavigate={(tab) => setActiveTab((tab as string) === 'teacherTasks' ? 'home' : tab)}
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
                    onOpenAiSupport={() => setActiveTab('aiAssistant')}
                    onOpenSchoolsDbModal={() => setIsSchoolsDbModalOpen(true)}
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
                    onLogout={() => setIsLogoutConfirmOpen(true)}
                  />
                )}

                {activeTab === 'attendance' && (
                  <AttendanceSystemView
                    activeUser={activeUser}
                    todayPunches={todayPunches}
                    shiftGender={shiftGender}
                    onChangeShiftGender={setShiftGender}
                    onDataMutated={refreshData}
                  />
                )}

                {activeTab === 'teacherAttendance' && (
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
                  />
                )}

                {activeTab === 'overtime' && (
                  <OvertimeActualDaysView activeUser={activeUser} />
                )}

                {activeTab === 'leaves' && (
                  <LeaveTypesGuideView activeUser={activeUser} />
                )}

                {activeTab === 'tasks' && (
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
                    onOpenSchoolsDbModal={() => setIsSchoolsDbModalOpen(true)}
                  />
                )}

                {activeTab === 'achievements' && (
                  <AchievementsView
                    achievements={achievements}
                    tasks={tasks}
                    activeUser={activeUser}
                    onOpenAchievementModal={() => setIsAchievementModalOpen(true)}
                    onDeleteAchievement={handleDeleteAchievement}
                    onOpenCertificate={() => setIsCertificateOpen(true)}
                  />
                )}

                {activeTab === 'services' && (
                  <ServicesView
                    activeUser={activeUser}
                    users={isUserAdmin(activeUser) ? users : []}
                    onOpenSchoolsDirectory={() => setIsSchoolsDirectoryOpen(true)}
                    onOpenCertificate={() => setIsCertificateOpen(true)}
                    onOpenBackup={handleOpenBackup}
                    onNavigateCirculars={() => setActiveTab('circulars')}
                    onNavigateTasks={() => setActiveTab('tasks')}
                    onNavigateExcellentWorkDays={() => setIsExcellentWorkDaysModalOpen(true)}
                    onOpenAppIcon={() => setIsAppIconModalOpen(true)}
                    onOpenUserSwitcher={isUserAdmin(activeUser) ? () => setIsUserSwitcherOpen(true) : undefined}
                    onOpenPresenceModal={handleOpenPresenceModal}
                    onOpenCopyright={() => setIsCopyrightModalOpen(true)}
                    onOpenAiSupport={() => setActiveTab('aiAssistant')}
                    onOpenSchoolsDbModal={() => setIsSchoolsDbModalOpen(true)}
                  />
                )}

                {activeTab === 'aiAssistant' && (
                  <AiAssistantView
                    activeUser={activeUser}
                    tasks={tasks}
                    teacherTasks={teacherTasks}
                    todayPunches={todayPunches}
                    isCompactFrame={isDeviceFrame}
                    onNavigateTab={(tab) => setActiveTab((tab as string) === 'teacherTasks' ? 'home' : tab)}
                    onDataMutated={refreshData}
                  />
                )}


                {activeTab === 'circulars' && (
                  <CircularsView
                    circulars={circulars}
                    isAdmin={canManageCirculars}
                    onOpenCircularModal={() => setIsCircularModalOpen(true)}
                    onSelectCircular={(circ) => setSelectedCircular(circ)}
                    onDeleteCircular={handleDeleteCircular}
                    onClearAllCirculars={handleClearAllCirculars}
                    onRestoreDefaultCirculars={handleRestoreDefaultCirculars}
                  />
                )}
              </main>

              {/* Official Application Copyright & Legal Footer */}
              <AppFooter
                onOpenCopyright={() => setIsCopyrightModalOpen(true)}
                onOpenPrivacy={() => setIsPrivacyModalOpen(true)}
              />

              {/* Mobile Bottom Navigation */}
              <Navigation
                activeTab={activeTab}
                onChangeTab={(tab) => setActiveTab(tab)}
                pendingTasksCount={pendingTasksCount}
              />
            </>
          )}
        </div>
      </div>

      {/* Global Interactive Modals */}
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

      <EditProfileModal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        user={activeUser}
        onSave={handleUpdateUser}
        onAccountDeleted={() => {
          setIsEditProfileOpen(false);
          setIsLoggedInState(false);
          refreshData();
        }}
      />

      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setTaskToEdit(undefined);
        }}
        activeUserId={activeUser.id}
        taskToEdit={taskToEdit}
        onSave={handleSaveTask}
      />

      <AchievementModal
        isOpen={isAchievementModalOpen}
        onClose={() => setIsAchievementModalOpen(false)}
        activeUserId={activeUser.id}
        onSave={handleSaveAchievement}
      />

      <CircularModal
        isOpen={isCircularModalOpen}
        isAdmin={canManageCirculars}
        onClose={() => setIsCircularModalOpen(false)}
        onSave={handleSaveCircular}
      />

      <CircularPdfModal
        circular={selectedCircular}
        onClose={() => setSelectedCircular(null)}
      />

      <CertificateViewModal
        isOpen={isCertificateOpen}
        onClose={() => setIsCertificateOpen(false)}
        activeUser={activeUser}
      />

      <BackupModal
        isOpen={isBackupOpen}
        isAdmin={canExportBackup}
        activeUser={activeUser}
        onClose={() => setIsBackupOpen(false)}
        onDataChanged={refreshData}
      />

      <SchoolsDirectoryModal
        isOpen={isSchoolsDirectoryOpen}
        isAdmin={canManageSchools}
        onClose={() => setIsSchoolsDirectoryOpen(false)}
        schools={schools}
        onSchoolsChanged={refreshData}
        onOpenSchoolsDbModal={() => setIsSchoolsDbModalOpen(true)}
        onSelectSchool={(schoolName, stage, district) => {
          setTaskToEdit(undefined);
          setIsTaskModalOpen(true);
        }}
      />

      <SchoolDatabaseNumbersModal
        isOpen={isSchoolsDbModalOpen}
        onClose={() => setIsSchoolsDbModalOpen(false)}
        onSelectSchool={(sch) => {
          setTaskToEdit(undefined);
          setIsTaskModalOpen(true);
        }}
      />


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
        onToggleTheme={() => setIsDark(!isDark)}
      />

      <PWAInstallModal
        isOpen={isPWAInstallOpen}
        onClose={() => setIsPWAInstallOpen(false)}
      />

      <ShareWebLinkModal
        isOpen={isShareLinkOpen}
        onClose={() => setIsShareLinkOpen(false)}
        initialMode={shareLinkInitialMode}
        initialTarget={shareLinkInitialTarget}
        onUpdateApp={() => void handleUpdateApp()}
        isUpdatingApp={isUpdatingApp}
        canManageOfficialWebUrl={isLoggedIn && Boolean(activeUser && isUserAdmin(activeUser))}
        activeUser={activeUser}
      />

      <AppIconModal
        isOpen={isAppIconModalOpen}
        onClose={() => setIsAppIconModalOpen(false)}
      />

      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onMarkAsRead={handleMarkNotificationAsRead}
        onMarkAllAsRead={handleMarkAllNotificationsAsRead}
        onDeleteNotification={handleDeleteNotification}
        onNavigateTab={(tab) => {
          setActiveTab(
            tab === 'teacherTasks' || tab === 'teacherAttendance'
              ? 'home'
              : (tab as TabType)
          );
          setIsNotificationsOpen(false);
        }}
        onOpenPresenceModal={handleOpenPresenceModal}
        onSendCoffeeBreak={handleSendCoffeeBreak}
      />

      {/* Official Workday Presence & Attendance Biometric Modal (تسجيل دخول · إثبات تواجد · تسجيل خروج) */}
      {activeUser && (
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

      {/* Global Cross-Tab Presence Proof Siren Alarm Monitor */}
      {isLoggedIn && activeUser && (
        <GlobalPresenceSirenMonitor
          activeUser={activeUser}
          activeTab={activeTab}
          onNavigateAttendanceTab={(tab) => setActiveTab(tab)}
          onDataMutated={refreshData}
        />
      )}

      {/* Logout Confirmation Modal */}
      {activeUser && (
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
      <CopyrightModal
        isOpen={isCopyrightModalOpen}
        onClose={() => setIsCopyrightModalOpen(false)}
      />

      {/* Privacy Policy Modal (Google Play & Apple App Store Compliant) */}
      <PrivacyPolicyModal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
      />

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
              <TeacherExcellentWorkDaysSection activeUser={activeUser} />
            </div>
          </div>
        </div>
      )}
      {/* Subtle Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
  );
}
