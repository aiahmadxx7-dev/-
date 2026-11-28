import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  deleteUser,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { auth, googleAuthProvider, appleAuthProvider } from './firebase.ts';
import type {
  UserProfile,
  PresenceAttendanceRecord,
  Task,
  TeacherTask,
  Achievement,
  AiChatSession,
  SupportTicket,
  AppDepartmentStat,
  AppUserStatsSummary,
  AppUserRecentEntry,
  AppUserAdminAnalytics,
  AppActivityEventEntry,
  AppActivityEventType,
  BackupSnapshot,
  BackupScope,
  BackupTriggerType,
  BackupCountsSummary,
  BackupPayloadData,
  EmployeeDirectoryResponse,
} from '../types.ts';

// Store Firebase ID Token strictly in memory (never in localStorage)
let inMemoryIdToken: string | null = null;
let currentFirebaseUser: User | null = null;

export interface ActiveSessionAuthCredentials {
  appUserId?: string;
  civilId?: string;
  pin?: string;
}

let inMemorySessionCredentials: ActiveSessionAuthCredentials | null = null;

export function setActiveCloudSessionCredentials(
  creds: ActiveSessionAuthCredentials | null
): void {
  inMemorySessionCredentials = creds
    ? {
        appUserId: creds.appUserId,
        civilId: creds.civilId,
        pin: creds.pin,
      }
    : null;
}

function getActiveCivilSessionCredentials(): ActiveSessionAuthCredentials | null {
  if (inMemorySessionCredentials?.civilId && inMemorySessionCredentials?.pin) {
    return inMemorySessionCredentials;
  }
  if (typeof window === 'undefined') return null;
  try {
    const isSessionActive =
      sessionStorage.getItem('masari_session_is_logged_in_v1') === 'true' ||
      (localStorage.getItem('masari_is_logged_in_v1') === 'true' &&
        localStorage.getItem('masari_remember_login_v1') === 'true');
    if (!isSessionActive) return null;

    const activeId = localStorage.getItem('masari_active_user_id');
    const rawUsers = localStorage.getItem('masari_users_v1');
    if (!activeId || !rawUsers) return null;
    const parsed = JSON.parse(rawUsers);
    if (!Array.isArray(parsed)) return null;
    const matched = parsed.find((u: UserProfile) => u && u.id === activeId);
    if (matched && matched.civilId && matched.pin) {
      return {
        appUserId: matched.id,
        civilId: matched.civilId,
        pin: matched.pin,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export interface GoogleIdentityInfo {
  uid: string;
  email: string;
  displayName: string;
}

export interface CloudBootstrapSnapshot {
  users: UserProfile[];
  presenceLogs: PresenceAttendanceRecord[];
  tasks: Task[];
  teacherTasks: TeacherTask[];
  achievements?: Achievement[];
  aiChatSessions?: AiChatSession[];
  aiSupportTickets?: SupportTicket[];
}

export function getActiveGoogleIdentity(): GoogleIdentityInfo | null {
  if (!currentFirebaseUser) return null;
  return {
    uid: currentFirebaseUser.uid,
    email: currentFirebaseUser.email || '',
    displayName: currentFirebaseUser.displayName || '',
  };
}

export function isGoogleSessionActive(): boolean {
  return Boolean(currentFirebaseUser && inMemoryIdToken);
}

async function getFreshBearerToken(): Promise<string | null> {
  const user = auth.currentUser || currentFirebaseUser;
  if (!user) return inMemoryIdToken;
  try {
    const token = await user.getIdToken();
    inMemoryIdToken = token;
    currentFirebaseUser = user;
    return token;
  } catch {
    return inMemoryIdToken;
  }
}

export async function getCurrentGoogleIdToken(): Promise<string | null> {
  return getFreshBearerToken();
}

export function subscribeToGoogleAuth(
  onSessionChange: (identity: GoogleIdentityInfo | null) => void
): () => void {
  return onAuthStateChanged(auth, async (user) => {
    currentFirebaseUser = user;
    if (user) {
      try {
        inMemoryIdToken = await user.getIdToken();
      } catch {
        inMemoryIdToken = null;
      }
      onSessionChange({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || '',
      });
    } else {
      inMemoryIdToken = null;
      onSessionChange(null);
    }
  });
}

async function signInWithOAuthProviderSafe(
  provider: typeof googleAuthProvider | typeof appleAuthProvider
): Promise<GoogleIdentityInfo> {
  try {
    const credential = await signInWithPopup(auth, provider);
    currentFirebaseUser = credential.user;
    inMemoryIdToken = await credential.user.getIdToken();
    return {
      uid: credential.user.uid,
      email: credential.user.email || '',
      displayName: credential.user.displayName || '',
    };
  } catch (err: any) {
    const code = String(err?.code || '');
    // Fallback to redirect inside iOS WKWebView / Capacitor / strict popup-blocking environments
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      throw new Error('جارٍ تحويلك لإكمال تسجيل الدخول بشكل آمن...');
    }
    throw err;
  }
}

export async function signInWithGooglePopup(): Promise<GoogleIdentityInfo> {
  return signInWithOAuthProviderSafe(googleAuthProvider);
}

export async function signInWithApplePopup(): Promise<GoogleIdentityInfo> {
  return signInWithOAuthProviderSafe(appleAuthProvider);
}

export async function consumePendingOAuthRedirectResult(): Promise<GoogleIdentityInfo | null> {
  try {
    const result = await getRedirectResult(auth);
    if (!result?.user) return null;
    currentFirebaseUser = result.user;
    inMemoryIdToken = await result.user.getIdToken();
    return {
      uid: result.user.uid,
      email: result.user.email || '',
      displayName: result.user.displayName || '',
    };
  } catch {
    return null;
  }
}

export async function deleteSelfAccountFromCloud(): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const res = await authorizedFetch('/api/db/account/self', {
      method: 'DELETE',
    });
    if (res) {
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error: data?.error || 'تعذر حذف الحساب من الخادم حالياً.',
        };
      }
    }

    // Also attempt client-side Firebase Auth account deletion if still active
    if (auth.currentUser) {
      try {
        await deleteUser(auth.currentUser);
      } catch {
        // Server adminAuth may have already removed the UID
      }
    }

    await signOutGoogleAccount();
    setActiveCloudSessionCredentials(null);
    return { ok: true };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'تعذر إتمام حذف الحساب حالياً.',
    };
  }
}

export async function signOutGoogleAccount(): Promise<void> {
  inMemoryIdToken = null;
  currentFirebaseUser = null;
  try {
    await signOut(auth);
  } catch {
    // Ignore sign-out errors
  }
}

async function authorizedFetch(url: string, init: RequestInit = {}): Promise<Response | null> {
  const token = await getFreshBearerToken();
  const civilCreds = token ? null : getActiveCivilSessionCredentials();
  if (!token && (!civilCreds?.civilId || !civilCreds?.pin)) {
    return null;
  }

  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  } else if (civilCreds?.civilId && civilCreds?.pin) {
    headers.set('x-auth-civil-id', civilCreds.civilId);
    headers.set('x-auth-pin', civilCreds.pin);
    if (civilCreds.appUserId) {
      headers.set('x-auth-app-user-id', civilCreds.appUserId);
    }
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(url, {
    ...init,
    headers,
  });
}

export async function syncGoogleSessionWithDb(payload: {
  linkCivilId?: string;
  linkPin?: string;
  localUsers?: UserProfile[];
  localPresence?: PresenceAttendanceRecord[];
  localTasks?: Task[];
  localTeacherTasks?: TeacherTask[];
  localAchievements?: Achievement[];
  localAiSessions?: AiChatSession[];
  localSupportTickets?: SupportTicket[];
}): Promise<{
  linked: boolean;
  user?: UserProfile;
  error?: string;
  suggestedName?: string;
  email?: string;
  snapshot?: CloudBootstrapSnapshot;
}> {
  const token = await getFreshBearerToken();
  if (!token) {
    throw new Error('يرجى تسجيل الدخول عبر حساب Google أولاً.');
  }
  const res = await fetch('/api/db/auth/sync', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'تعذر مزامنة الحساب حالياً.');
  }
  if (data?.linked && data?.user) {
    setActiveCloudSessionCredentials({
      appUserId: data.user.id,
      civilId: data.user.civilId,
      pin: data.user.pin,
    });
  }
  return data;
}

export async function syncCivilPinSessionWithDb(payload: {
  identifier: string;
  pin: string;
  localPresence?: PresenceAttendanceRecord[];
  localTasks?: Task[];
  localTeacherTasks?: TeacherTask[];
  localAchievements?: Achievement[];
  localAiSessions?: AiChatSession[];
  localSupportTickets?: SupportTicket[];
}): Promise<{
  authenticated: boolean;
  networkError?: boolean;
  status?: number;
  error?: string;
  user?: UserProfile;
  snapshot?: CloudBootstrapSnapshot;
}> {
  try {
    const res = await fetch('/api/db/auth/civil-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.authenticated) {
      return {
        authenticated: false,
        status: res.status,
        error: data?.error || 'تعذر التحقق من بيانات الدخول في قاعدة البيانات.',
      };
    }
    if (data?.user) {
      setActiveCloudSessionCredentials({
        appUserId: data.user.id,
        civilId: data.user.civilId,
        pin: data.user.pin || payload.pin,
      });
    }
    return {
      authenticated: true,
      user: data.user,
      snapshot: data.snapshot,
    };
  } catch {
    return {
      authenticated: false,
      networkError: true,
      error: 'تعذر الاتصال بالخادم للمزامنة السحابية.',
    };
  }
}

export async function fetchCloudBootstrap(): Promise<CloudBootstrapSnapshot | null> {
  try {
    const res = await authorizedFetch('/api/db/bootstrap', { method: 'GET' });
    if (!res || !res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchPublicUsersStats(): Promise<AppUserStatsSummary | null> {
  try {
    const res = await fetch('/api/db/users/stats', { method: 'GET' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

const LOCAL_USER_USAGE_STORAGE_KEY = 'masari_local_user_usage_v1';
const LOCAL_ACTIVITY_LOGS_STORAGE_KEY = 'masari_local_activity_logs_v1';

interface LocalUserUsageEntry {
  loginCount: number;
  lastLoginAt?: string;
  lastActiveAt?: string;
  lastLoginMethod?: string;
  lastSection?: string;
  sectionUsage: Record<string, number>;
  lastDeviceSummary?: string;
}

function detectClientDeviceSummary(): string {
  if (typeof navigator === 'undefined') return 'متصفح ويب';
  const ua = navigator.userAgent || '';
  const isMobile = /iPhone|iPad|iPod|Android|Mobile/i.test(ua);
  const os = /iPhone|iPad|iPod/i.test(ua)
    ? 'iOS'
    : /Android/i.test(ua)
    ? 'Android'
    : /Windows/i.test(ua)
    ? 'Windows'
    : /Mac OS X|Macintosh/i.test(ua)
    ? 'macOS'
    : 'Web';
  const browser = /Edg/i.test(ua)
    ? 'Edge'
    : /Chrome|CriOS/i.test(ua)
    ? 'Chrome'
    : /Safari/i.test(ua)
    ? 'Safari'
    : /Firefox/i.test(ua)
    ? 'Firefox'
    : 'Browser';
  return `${isMobile ? 'جوال' : 'حاسوب'} (${os} · ${browser})`;
}

function readLocalUsageMap(): Record<string, LocalUserUsageEntry> {
  try {
    const raw = localStorage.getItem(LOCAL_USER_USAGE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function readLocalActivityLogs(): AppActivityEventEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACTIVITY_LOGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalActivityRecord(params: {
  appUserId: string;
  userName: string;
  civilId?: string;
  eventType: AppActivityEventType;
  section?: string;
  loginMethod?: string;
  deviceSummary: string;
  details?: string;
}) {
  try {
    const nowIso = new Date().toISOString();
    const map = readLocalUsageMap();
    const current: LocalUserUsageEntry = map[params.appUserId] || {
      loginCount: 0,
      sectionUsage: {},
    };

    if (
      params.eventType === 'login' ||
      params.eventType === 'register' ||
      params.eventType === 'session_restore'
    ) {
      current.loginCount = (current.loginCount || 0) + 1;
      current.lastLoginAt = nowIso;
      if (params.loginMethod) current.lastLoginMethod = params.loginMethod;
    }
    current.lastActiveAt = nowIso;
    current.lastDeviceSummary = params.deviceSummary;
    if (params.section) {
      current.lastSection = params.section;
      current.sectionUsage[params.section] = (current.sectionUsage[params.section] || 0) + 1;
    }
    map[params.appUserId] = current;
    localStorage.setItem(LOCAL_USER_USAGE_STORAGE_KEY, JSON.stringify(map));

    const logs = readLocalActivityLogs();
    const newEntry: AppActivityEventEntry = {
      id: `loc_act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      appUserId: params.appUserId,
      userName: params.userName,
      civilId: params.civilId,
      eventType: params.eventType,
      section: params.section,
      loginMethod: params.loginMethod,
      deviceSummary: params.deviceSummary,
      details: params.details,
      occurredAt: nowIso,
    };
    const nextLogs = [newEntry, ...logs].slice(0, 120);
    localStorage.setItem(LOCAL_ACTIVITY_LOGS_STORAGE_KEY, JSON.stringify(nextLogs));
  } catch {
    // Ignore storage quota errors
  }
}

export async function trackUserActivity(params: {
  appUserId: string;
  userName: string;
  civilId?: string;
  eventType: AppActivityEventType;
  section?: string;
  loginMethod?: string;
  details?: string;
}): Promise<void> {
  const deviceSummary = detectClientDeviceSummary();
  saveLocalActivityRecord({
    ...params,
    deviceSummary,
  });

  try {
    const token = await getFreshBearerToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    await fetch('/api/db/activity/track', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        appUserId: params.appUserId,
        civilId: params.civilId,
        eventType: params.eventType,
        section: params.section,
        loginMethod: params.loginMethod,
        deviceSummary,
        details: params.details,
      }),
    });
  } catch {
    // Silent background tracking fallback
  }
}

export async function fetchAdminUsersAnalytics(activeAdmin?: {
  civilId?: string;
  pin?: string;
} | null): Promise<AppUserAdminAnalytics | null> {
  try {
    const token = await getFreshBearerToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch('/api/db/users/analytics', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        civilId: activeAdmin?.civilId || '',
        pin: activeAdmin?.pin || '',
      }),
    });
    if (res.ok) {
      return await res.json();
    }

    if (token) {
      const legacyRes = await authorizedFetch('/api/db/users/analytics', { method: 'GET' });
      if (legacyRes && legacyRes.ok) {
        return await legacyRes.json();
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchEmployeeDirectory(activeUser?: {
  id?: string;
  civilId?: string;
  pin?: string;
} | null): Promise<EmployeeDirectoryResponse | null> {
  try {
    const token = await getFreshBearerToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch('/api/db/users/directory', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        appUserId: activeUser?.id || '',
        civilId: activeUser?.civilId || '',
        pin: activeUser?.pin || '',
      }),
    });

    if (!res.ok) return null;
    return (await res.json()) as EmployeeDirectoryResponse;
  } catch {
    return null;
  }
}

export function computeLocalUserAnalytics(
  localUsers: UserProfile[],
  serverStats?: AppUserStatsSummary | null
): AppUserAdminAnalytics {
  const uniqueMap = new Map<string, UserProfile>();
  for (const u of localUsers) {
    if (u && u.id) {
      uniqueMap.set(u.id, u);
    }
  }
  const list = Array.from(uniqueMap.values());
  const localUsageMap = readLocalUsageMap();
  const localActivityLogs = readLocalActivityLogs();

  let adminCount = 0;
  let employeeCount = 0;
  let authorizedCount = 0;
  let googleLinkedCount = 0;
  let faceIdEnabledCount = 0;
  let activeTodayCount = 0;
  let activeLast7DaysCount = 0;
  let totalLoginSessions = 0;
  let totalSectionVisits = 0;
  const deptCounts = new Map<string, number>();
  const sectionTotals = new Map<string, number>();

  const todayKey = new Date().toLocaleDateString('en-CA');
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  for (const u of list) {
    if (u.role === 'admin') {
      adminCount += 1;
    } else {
      employeeCount += 1;
    }
    if (u.isAuthorizedByAdmin) {
      authorizedCount += 1;
    }
    if (u.firebaseUid) {
      googleLinkedCount += 1;
    }
    if (u.hasFaceIdEnabled) {
      faceIdEnabledCount += 1;
    }
    const dept = (u.department || '').trim() || 'غير محدد';
    deptCounts.set(dept, (deptCounts.get(dept) || 0) + 1);

    const usage = localUsageMap[u.id];
    if (usage) {
      totalLoginSessions += usage.loginCount || 0;
      for (const [sec, cnt] of Object.entries(usage.sectionUsage || {})) {
        totalSectionVisits += cnt;
        sectionTotals.set(sec, (sectionTotals.get(sec) || 0) + cnt);
      }
      if (usage.lastActiveAt) {
        const ms = Date.parse(usage.lastActiveAt);
        if (Number.isFinite(ms)) {
          if (new Date(ms).toLocaleDateString('en-CA') === todayKey) activeTodayCount += 1;
          if (ms >= sevenDaysAgo) activeLast7DaysCount += 1;
        }
      }
    }
  }

  const localTotal = list.length;
  const localDepartments: AppDepartmentStat[] = Array.from(deptCounts.entries())
    .map(([department, count]) => ({
      department,
      count,
      percentage: localTotal > 0 ? Math.round((count / localTotal) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department, 'ar'));

  const topAppSections = Array.from(sectionTotals.entries())
    .map(([section, visits]) => ({
      section,
      visits,
      percentage: totalSectionVisits > 0 ? Math.round((visits / totalSectionVisits) * 100) : 0,
    }))
    .sort((a, b) => b.visits - a.visits);

  const useServerCounts = Boolean(serverStats && serverStats.totalUsers >= localTotal);

  const stats: AppUserStatsSummary = useServerCounts && serverStats
    ? serverStats
    : {
        totalUsers: Math.max(localTotal, serverStats?.totalUsers || 0),
        adminCount: Math.max(adminCount, serverStats?.adminCount || 0),
        employeeCount: Math.max(employeeCount, serverStats?.employeeCount || 0),
        authorizedCount: Math.max(authorizedCount, serverStats?.authorizedCount || 0),
        googleLinkedCount: Math.max(googleLinkedCount, serverStats?.googleLinkedCount || 0),
        faceIdEnabledCount: Math.max(faceIdEnabledCount, serverStats?.faceIdEnabledCount || 0),
        departmentsCount: localDepartments.length || serverStats?.departmentsCount || 0,
        byDepartment: localDepartments.length > 0 ? localDepartments : serverStats?.byDepartment || [],
        activeTodayCount: Math.max(activeTodayCount, serverStats?.activeTodayCount || 0),
        activeLast7DaysCount: Math.max(activeLast7DaysCount, serverStats?.activeLast7DaysCount || 0),
        totalLoginSessions: Math.max(totalLoginSessions, serverStats?.totalLoginSessions || 0),
        totalSectionVisits: Math.max(totalSectionVisits, serverStats?.totalSectionVisits || 0),
        topAppSections:
          topAppSections.length > 0 ? topAppSections : serverStats?.topAppSections || [],
        source: serverStats?.source === 'database' ? 'database' : 'local',
        updatedAt: serverStats?.updatedAt || new Date().toISOString(),
      };

  const recentUsers: AppUserRecentEntry[] = [...list]
    .map((u) => {
      const usage = localUsageMap[u.id];
      const topSections = usage
        ? Object.entries(usage.sectionUsage || {})
            .map(([section, count]) => ({ section, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 3)
        : [];
      return {
        id: u.id,
        name: u.name,
        civilId: u.civilId,
        phone: u.phone,
        email: u.email,
        jobTitle: u.jobTitle,
        department: u.department || 'غير محدد',
        workplace: u.workplace,
        zone: u.zone,
        role: (u.role === 'admin' ? 'admin' : 'employee') as 'admin' | 'employee',
        isAuthorizedByAdmin: Boolean(u.isAuthorizedByAdmin),
        hasGoogleLinked: Boolean(u.firebaseUid),
        hasFaceIdEnabled: Boolean(u.hasFaceIdEnabled),
        joinDate: u.joinDate,
        avatarColor: u.avatarColor || 'bg-emerald-600',
        loginCount: usage?.loginCount || 0,
        lastLoginAt: usage?.lastLoginAt,
        lastActiveAt: usage?.lastActiveAt,
        lastLoginMethod: usage?.lastLoginMethod,
        lastSection: usage?.lastSection,
        sectionUsage: usage?.sectionUsage,
        topSections,
        lastDeviceSummary: usage?.lastDeviceSummary,
      };
    })
    .sort((a, b) => {
      const aTime = Date.parse(a.lastActiveAt || a.joinDate) || 0;
      const bTime = Date.parse(b.lastActiveAt || b.joinDate) || 0;
      if (bTime !== aTime) return bTime - aTime;
      return b.id.localeCompare(a.id);
    });

  return {
    stats,
    recentUsers,
    recentActivities: localActivityLogs,
  };
}

export async function checkCloudUserUniqueness(
  name: string,
  civilId: string,
  excludeUserId?: string
): Promise<{ valid: boolean; field?: 'name' | 'civilId' | 'both'; error?: string } | null> {
  try {
    const token = await getFreshBearerToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch('/api/db/users/check-unique', {
      method: 'POST',
      headers,
      body: JSON.stringify({ name, civilId, excludeUserId }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function registerCloudUser(
  profile: UserProfile
): Promise<{ user?: UserProfile; error?: string; conflictField?: 'name' | 'civilId' | 'both' } | null> {
  try {
    const res = await fetch('/api/db/users/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile }),
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        error: data?.error || 'تعذر حفظ بيانات الموظف في السحابة.',
        conflictField: data?.conflictField,
      };
    }
    return { user: data.user };
  } catch {
    return null;
  }
}

export async function updateSelfCloudUser(
  profile: UserProfile,
  currentPin: string
): Promise<{ user?: UserProfile; error?: string; conflictField?: 'name' | 'civilId' | 'both' } | null> {
  try {
    const res = await fetch('/api/db/users/update-self', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, currentPin }),
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        error: data?.error || 'تعذر تحديث البيانات في السحابة.',
        conflictField: data?.conflictField,
      };
    }
    return { user: data.user };
  } catch {
    return null;
  }
}

export async function pushCloudUser(
  profile: UserProfile,
  linkCurrentGoogleAccount = false
): Promise<{ user?: UserProfile; error?: string; conflictField?: 'name' | 'civilId' | 'both' } | null> {
  try {
    const res = await authorizedFetch('/api/db/users/upsert', {
      method: 'POST',
      body: JSON.stringify({ profile, linkCurrentGoogleAccount }),
    });
    if (!res) {
      // Fallback for non-Google sessions: reserve new standard employee in Cloud SQL
      if (!profile.isAuthorizedByAdmin && profile.role === 'employee') {
        return await registerCloudUser(profile);
      }
      return null;
    }
    const data = await res.json();
    if (!res.ok) {
      return {
        error: data?.error || 'تعذر حفظ بيانات المستخدم.',
        conflictField: data?.conflictField,
      };
    }
    return { user: data.user };
  } catch {
    return null;
  }
}

export async function cleanupCloudDuplicateUsers(): Promise<{
  cleanedCount: number;
  details: string[];
  users: UserProfile[];
} | null> {
  try {
    const res = await authorizedFetch('/api/db/users/cleanup-duplicates', { method: 'POST' });
    if (!res || !res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function purgeCloudUsersExceptAdmin(): Promise<UserProfile[] | null> {
  try {
    const res = await authorizedFetch('/api/db/users/purge', { method: 'POST' });
    if (!res || !res.ok) return null;
    const data = await res.json();
    return Array.isArray(data.users) ? data.users : null;
  } catch {
    return null;
  }
}

export async function pushCloudPresenceRecord(record: PresenceAttendanceRecord): Promise<void> {
  try {
    await authorizedFetch('/api/db/presence', {
      method: 'POST',
      body: JSON.stringify({ record }),
    });
  } catch {
    // Silent background sync fallback
  }
}

export async function removeCloudPresenceRecord(recordId: string): Promise<void> {
  try {
    await authorizedFetch(`/api/db/presence/${encodeURIComponent(recordId)}`, {
      method: 'DELETE',
    });
  } catch {
    // Silent background sync fallback
  }
}

export async function pushCloudTask(task: Task): Promise<void> {
  try {
    await authorizedFetch('/api/db/tasks', {
      method: 'POST',
      body: JSON.stringify({ task }),
    });
  } catch {
    // Silent background sync fallback
  }
}

export async function removeCloudTask(taskId: string): Promise<void> {
  try {
    await authorizedFetch(`/api/db/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    });
  } catch {
    // Silent background sync fallback
  }
}

export async function pushCloudTeacherTask(task: TeacherTask): Promise<void> {
  try {
    await authorizedFetch('/api/db/teacher-tasks', {
      method: 'POST',
      body: JSON.stringify({ task }),
    });
  } catch {
    // Silent background sync fallback
  }
}

export async function removeCloudTeacherTask(teacherTaskId: string): Promise<void> {
  try {
    await authorizedFetch(`/api/db/teacher-tasks/${encodeURIComponent(teacherTaskId)}`, {
      method: 'DELETE',
    });
  } catch {
    // Silent background sync fallback
  }
}

export async function pushCloudAchievement(achievement: Achievement): Promise<void> {
  try {
    await authorizedFetch('/api/db/achievements', {
      method: 'POST',
      body: JSON.stringify({ achievement }),
    });
  } catch {
    // Silent background sync fallback
  }
}

export async function removeCloudAchievement(achievementId: string): Promise<void> {
  try {
    await authorizedFetch(`/api/db/achievements/${encodeURIComponent(achievementId)}`, {
      method: 'DELETE',
    });
  } catch {
    // Silent background sync fallback
  }
}

async function aiWorkspaceFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await getFreshBearerToken();
  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(url, { ...init, headers });
}

export async function syncAiWorkspaceWithCloud(payload: {
  userId: string;
  civilId?: string;
  localSessions?: AiChatSession[];
  localTickets?: SupportTicket[];
}): Promise<{
  sessions: AiChatSession[];
  tickets: SupportTicket[];
} | null> {
  try {
    const res = await aiWorkspaceFetch('/api/ai/workspace/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      sessions: Array.isArray(data.sessions) ? data.sessions : [],
      tickets: Array.isArray(data.tickets) ? data.tickets : [],
    };
  } catch {
    return null;
  }
}

export async function pushCloudAiSession(session: AiChatSession): Promise<void> {
  try {
    await aiWorkspaceFetch('/api/ai/sessions', {
      method: 'POST',
      body: JSON.stringify({ session }),
    });
  } catch {
    // Silent background sync fallback
  }
}

export async function removeCloudAiSession(sessionId: string, userId?: string): Promise<void> {
  try {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    await aiWorkspaceFetch(`/api/ai/sessions/${encodeURIComponent(sessionId)}${query}`, {
      method: 'DELETE',
    });
  } catch {
    // Silent background sync fallback
  }
}

export async function pushCloudSupportTicket(ticket: SupportTicket): Promise<void> {
  try {
    await aiWorkspaceFetch('/api/ai/tickets', {
      method: 'POST',
      body: JSON.stringify({ ticket }),
    });
  } catch {
    // Silent background sync fallback
  }
}

export async function removeCloudSupportTicket(ticketId: string, userId?: string): Promise<void> {
  try {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    await aiWorkspaceFetch(`/api/ai/tickets/${encodeURIComponent(ticketId)}${query}`, {
      method: 'DELETE',
    });
  } catch {
    // Silent background sync fallback
  }
}

export interface WhatsAppOtpRequestResponse {
  ok: boolean;
  error?: string;
  challengeId?: string;
  sentAutomatically?: boolean;
  deliveryMode?: 'smtp_email' | 'email_preview' | 'cloud_api' | 'webhook' | 'direct_link';
  whatsappUrl?: string;
  directVerifyCode?: string;
  maskedPhone?: string;
  maskedEmail?: string;
  expiresInSeconds?: number;
  userSummary?: {
    id: string;
    name: string;
    civilId: string;
    jobTitle: string;
    avatarColor: string;
  };
}

export interface CivilIdRecoveryLookupResponse {
  ok: boolean;
  found?: boolean;
  error?: string;
  hasRegisteredEmail?: boolean;
  isDefaultMinistryEmail?: boolean;
  maskedEmail?: string | null;
  hasRegisteredPhone?: boolean;
  maskedPhone?: string | null;
  smtpConfigured?: boolean;
  recoveryTicketToken?: string;
  userSummary?: {
    id: string;
    name: string;
    civilId: string;
    jobTitle: string;
    department: string;
    avatarColor: string;
  };
}

export async function checkCivilIdRecoveryAccount(payload: {
  civilId: string;
  localUserHint?: UserProfile;
}): Promise<CivilIdRecoveryLookupResponse> {
  const res = await fetch('/api/auth/recovery/check-civil', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'تعذر التحقق من الرقم المدني والبريد المسجل حالياً.');
  }
  return data;
}

export async function requestWhatsAppOtpChallenge(payload: {
  civilId: string;
  email?: string;
  whatsappPhone?: string;
  recoveryTicketToken?: string;
  channel: 'whatsapp' | 'phone' | 'email';
  purpose: 'forgot_pin' | 'login_2fa';
  localUserHint?: UserProfile;
}): Promise<WhatsAppOtpRequestResponse> {
  const res = await fetch('/api/auth/whatsapp-otp/request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'تعذر إصدار رمز التحقق حالياً.');
  }
  return data;
}

export async function verifyWhatsAppOtpChallenge(payload: {
  challengeId: string;
  otpCode: string;
}): Promise<{
  ok: boolean;
  purpose?: 'forgot_pin' | 'login_2fa';
  resetToken?: string;
  user?: UserProfile;
  remainingAttempts?: number;
  error?: string;
}> {
  const res = await fetch('/api/auth/whatsapp-otp/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'رمز التحقق المدخل غير صحيح.');
  }
  return data;
}

export async function resetPinWithWhatsAppToken(payload: {
  challengeId: string;
  resetToken: string;
  newPin: string;
}): Promise<{
  ok: boolean;
  user: UserProfile;
}> {
  const res = await fetch('/api/auth/whatsapp-otp/reset-pin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data?.user) {
    throw new Error(data?.error || 'تعذر حفظ الرقم السري الجديد في قاعدة البيانات.');
  }
  return data;
}

export interface BackupAuthPayload {
  civilId?: string;
  pin?: string;
  appUserId?: string;
}

async function backupApiFetch(url: string, body: Record<string, unknown>): Promise<Response> {
  const token = await getFreshBearerToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

export async function fetchCloudBackupSnapshots(
  auth: BackupAuthPayload
): Promise<{
  canFullSystem: boolean;
  snapshots: BackupSnapshot[];
} | null> {
  try {
    const res = await backupApiFetch('/api/db/backups/list', { ...auth });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      canFullSystem: Boolean(data?.canFullSystem),
      snapshots: Array.isArray(data?.snapshots) ? data.snapshots : [],
    };
  } catch {
    return null;
  }
}

export async function pushCloudBackupSnapshot(
  auth: BackupAuthPayload,
  input: {
    snapshotId: string;
    scope: BackupScope;
    trigger: BackupTriggerType;
    label: string;
    contentHash: string;
    countsSummary: BackupCountsSummary;
    sizeBytes: number;
    payload: BackupPayloadData;
    createdAt: string;
  }
): Promise<{
  ok: boolean;
  deduplicated?: boolean;
  snapshot?: BackupSnapshot;
  error?: string;
}> {
  try {
    const res = await backupApiFetch('/api/db/backups/create', {
      ...auth,
      ...input,
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, error: data?.error || 'تعذر حفظ النسخة السحابية في القاعدة.' };
    }
    return {
      ok: true,
      deduplicated: Boolean(data?.deduplicated),
      snapshot: data?.snapshot,
    };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بخادم قاعدة البيانات حالياً.' };
  }
}

export async function fetchCloudBackupSnapshotById(
  auth: BackupAuthPayload,
  snapshotId: string
): Promise<BackupSnapshot | null> {
  try {
    const res = await backupApiFetch('/api/db/backups/get', {
      ...auth,
      snapshotId,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.snapshot || null;
  } catch {
    return null;
  }
}

export async function removeCloudBackupSnapshot(
  auth: BackupAuthPayload,
  snapshotId: string
): Promise<boolean> {
  try {
    const res = await backupApiFetch('/api/db/backups/delete', {
      ...auth,
      snapshotId,
    });
    return res.ok;
  } catch {
    return false;
  }
}

