/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header.tsx';
import { Navigation, TabType } from './components/Navigation.tsx';
import { HomeView } from './components/HomeView.tsx';
import { TasksView } from './components/TasksView.tsx';
import { AchievementsView } from './components/AchievementsView.tsx';
import { CircularsView } from './components/CircularsView.tsx';
import { PrayerTimesView } from './components/PrayerTimesView.tsx';
import { ServicesView } from './components/ServicesView.tsx';

import { UserSwitcherModal } from './components/UserSwitcherModal.tsx';
import { TaskModal } from './components/TaskModal.tsx';
import { AchievementModal } from './components/AchievementModal.tsx';
import { CircularModal } from './components/CircularModal.tsx';
import { ImageLightboxModal } from './components/ImageLightboxModal.tsx';
import { CertificateViewModal } from './components/CertificateViewModal.tsx';
import { BackupModal } from './components/BackupModal.tsx';
import { SchoolsDirectoryModal } from './components/SchoolsDirectoryModal.tsx';
import { LoginView } from './components/LoginView.tsx';
import { EditProfileModal } from './components/EditProfileModal.tsx';
import { ThemeCustomizerModal } from './components/ThemeCustomizerModal.tsx';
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
  Achievement,
  Circular,
  KuwaitPrayerTimeItem,
  SchoolItem,
} from './types.ts';
import {
  getUsers,
  getActiveUser,
  setActiveUserId,
  addUserProfile,
  updateUserProfile,
  getTasks,
  addTask,
  updateTask,
  deleteTask,
  getAchievements,
  addAchievement,
  deleteAchievement,
  getCirculars,
  addCircular,
  deleteCircular,
  getSchools,
  getIsLoggedIn,
  setIsLoggedIn,
  logoutUser,
  purgeAllUsersExceptAhmed,
  isUserAdmin,
} from './utils/storage.ts';
import { getKuwaitPrayerItems } from './utils/prayerTimes.ts';
import { Wifi, Battery, Smartphone } from 'lucide-react';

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

  // Active Tab
  const [activeTab, setActiveTab] = useState<TabType>('home');

  // User & Data State
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [activeUser, setActiveUser] = useState<UserProfile | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [circulars, setCirculars] = useState<Circular[]>([]);
  const [schools, setSchools] = useState<SchoolItem[]>([]);

  // Login Session State
  const [isLoggedIn, setIsLoggedInState] = useState<boolean>(() => getIsLoggedIn());

  // Prayer Times State
  const [prayerData, setPrayerData] = useState(() => getKuwaitPrayerItems(new Date()));

  // Modals
  const [isUserSwitcherOpen, setIsUserSwitcherOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | undefined>(undefined);
  const [isAchievementModalOpen, setIsAchievementModalOpen] = useState(false);
  const [isCircularModalOpen, setIsCircularModalOpen] = useState(false);
  const [selectedCircular, setSelectedCircular] = useState<Circular | null>(null);
  const [isCertificateOpen, setIsCertificateOpen] = useState(false);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [isSchoolsDirectoryOpen, setIsSchoolsDirectoryOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);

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
    }
    setCirculars(getCirculars());
    setSchools(getSchools());
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Prayer Times Tick (every 1 second)
  useEffect(() => {
    const interval = setInterval(() => {
      setPrayerData(getKuwaitPrayerItems(new Date()));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Handlers for Users & Auth
  const handleSelectUser = (userId: string) => {
    setActiveUserId(userId);
    refreshData();
  };

  const handleLoginSuccess = (user: UserProfile) => {
    setActiveUserId(user.id);
    setIsLoggedIn(true);
    setIsLoggedInState(true);
    refreshData();
  };

  const handleLogout = () => {
    logoutUser();
    setIsLoggedInState(false);
  };

  const handleAddUser = (newUserData: Omit<UserProfile, 'id'>) => {
    const created = addUserProfile(newUserData);
    setIsLoggedIn(true);
    setIsLoggedInState(true);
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

  // Handlers for Circulars
  const handleSaveCircular = (circData: Omit<Circular, 'id' | 'createdAt'>) => {
    addCircular(circData);
    setCirculars(getCirculars());
  };

  const handleDeleteCircular = (id: string) => {
    deleteCircular(id);
    setCirculars(getCirculars());
  };

  if (!activeUser) {
    return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">جاري التحميل...</div>;
  }

  const pendingTasksCount = tasks.filter((t) => t.status !== 'completed').length;
  const isAdmin = isUserAdmin(activeUser);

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
            <div className="flex-1 flex flex-col">
              {/* Mini Top Bar for Login */}
              <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg theme-brand-gradient text-white flex items-center justify-center font-bold text-xs">
                    إ
                  </div>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    إنجـــاز · بوابة دخول الموظف
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsThemeCustomizerOpen(true)}
                    type="button"
                    className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer text-xs"
                    title="تخصيص المظهر"
                  >
                    <span>🎨 المظهر</span>
                  </button>
                  <button
                    onClick={handleToggleDeviceFrame}
                    type="button"
                    className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                    title="تبديل أسلوب العرض"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setIsDark(!isDark)}
                    type="button"
                    className="flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                    title="الوضع الليلي"
                  >
                    {isDark ? '☀️' : '🌙'}
                  </button>
                </div>
              </div>

              {/* Login View Screen */}
              <div className="flex-1 overflow-y-auto">
                <LoginView
                  users={users}
                  onLoginSuccess={handleLoginSuccess}
                  onRegisterUser={handleAddUser}
                />
              </div>
            </div>
          ) : (
            <>
              {/* Top Bar Header */}
              <Header
                activeUser={activeUser}
                nextPrayer={prayerData.nextPrayer}
                timeToNext={prayerData.timeToNextFormatted}
                isDark={isDark}
                onToggleTheme={() => setIsDark(!isDark)}
                isDeviceFrame={isDeviceFrame}
                onToggleDeviceFrame={handleToggleDeviceFrame}
                onOpenUserSwitcher={() => setIsUserSwitcherOpen(true)}
                onOpenBackup={() => setIsBackupOpen(true)}
                onLogout={handleLogout}
                onNavigateServices={() => setActiveTab('services')}
                activeTab={activeTab}
                onOpenEditProfile={() => setIsEditProfileOpen(true)}
                onOpenThemeCustomizer={() => setIsThemeCustomizerOpen(true)}
              />

              {/* Main Scrollable View Area */}
              <main className="flex-1 p-4 sm:p-5 overflow-y-auto">
                {activeTab === 'home' && (
                  <HomeView
                    activeUser={activeUser}
                    tasks={tasks}
                    achievements={achievements}
                    circulars={circulars}
                    prayerTimes={prayerData.items}
                    nextPrayer={prayerData.nextPrayer}
                    timeToNext={prayerData.timeToNextFormatted}
                    onNavigate={(tab) => setActiveTab(tab)}
                    onOpenTaskModal={() => {
                      setTaskToEdit(undefined);
                      setIsTaskModalOpen(true);
                    }}
                    onOpenCircularModal={() => setIsCircularModalOpen(true)}
                    onToggleTaskStatus={handleToggleTaskStatus}
                    onSelectCircular={(circ) => setSelectedCircular(circ)}
                    onOpenCertificate={() => setIsCertificateOpen(true)}
                  />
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
                    onOpenSchoolsDirectory={() => setIsSchoolsDirectoryOpen(true)}
                    onOpenCertificate={() => setIsCertificateOpen(true)}
                    onOpenBackup={() => setIsBackupOpen(true)}
                    onNavigateCirculars={() => setActiveTab('circulars')}
                    onNavigateTasks={() => setActiveTab('tasks')}
                  />
                )}

                {activeTab === 'circulars' && (
                  <CircularsView
                    circulars={circulars}
                    isAdmin={isAdmin}
                    onOpenCircularModal={() => setIsCircularModalOpen(true)}
                    onSelectCircular={(circ) => setSelectedCircular(circ)}
                    onDeleteCircular={handleDeleteCircular}
                  />
                )}

                {activeTab === 'prayer' && (
                  <PrayerTimesView
                    prayerTimes={prayerData.items}
                    nextPrayer={prayerData.nextPrayer}
                    timeToNext={prayerData.timeToNextFormatted}
                    remainingMs={prayerData.remainingMs}
                  />
                )}
              </main>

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
        onLogout={handleLogout}
      />

      <EditProfileModal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        user={activeUser}
        onSave={handleUpdateUser}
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
        onClose={() => setIsCircularModalOpen(false)}
        onSave={handleSaveCircular}
      />

      <ImageLightboxModal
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
        isAdmin={isAdmin}
        onClose={() => setIsBackupOpen(false)}
        onDataChanged={refreshData}
      />

      <SchoolsDirectoryModal
        isOpen={isSchoolsDirectoryOpen}
        isAdmin={isAdmin}
        onClose={() => setIsSchoolsDirectoryOpen(false)}
        schools={schools}
        onSchoolsChanged={refreshData}
        onSelectSchool={(schoolName, stage, district) => {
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
    </div>
  );
}
