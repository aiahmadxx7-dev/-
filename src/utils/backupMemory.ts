/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  Achievement,
  AiChatSession,
  AppNotification,
  BackupCountsSummary,
  BackupPayloadData,
  BackupPreferences,
  BackupScope,
  BackupSnapshot,
  BackupTriggerType,
  Circular,
  PresenceAttendanceRecord,
  SchoolItem,
  StagePartialAbsenceRecord,
  SupportTicket,
  Task,
  TeacherPresenceRecord,
  TeacherTask,
  UserProfile,
} from '../types.ts';
import {
  deduplicateUsersSafely,
  getAchievements,
  getAiChatSessions,
  getCirculars,
  getExcellentWorkCalculatorState,
  getNotifications,
  getPresenceLogs,
  getPresenceSettings,
  getSchools,
  getStagePartialAbsenceRecords,
  getStageReducedHoursPrefs,
  getSupportTickets,
  getTasks,
  getTeacherPresenceRecords,
  getTeacherTasks,
  getUsers,
  hasUserPermission,
  isUserAdmin,
  normalizeKuwaitCivilId,
  saveAchievements,
  saveAiChatSessions,
  saveCirculars,
  saveExcellentWorkCalculatorState,
  saveNotifications,
  savePresenceLogs,
  savePresenceSettings,
  saveSchools,
  saveStagePartialAbsenceRecords,
  saveStageReducedHoursPrefs,
  saveSupportTickets,
  saveTasks,
  saveTeacherPresenceRecords,
  saveTeacherTasks,
  saveUsers,
  setActiveUserId,
} from './storage.ts';
import {
  BackupAuthPayload,
  fetchCloudBackupSnapshotById,
  fetchCloudBackupSnapshots,
  pushCloudBackupSnapshot,
  removeCloudBackupSnapshot,
} from '../lib/cloudSync.ts';

const LOCAL_BACKUP_SNAPSHOTS_KEY = 'injaz_backup_snapshots_v1';
const LOCAL_BACKUP_PREFS_KEY = 'injaz_backup_prefs_v1';

const DEFAULT_BACKUP_PREFS: BackupPreferences = {
  autoBackupEnabled: true,
  autoBackupIntervalMinutes: 5,
  maxLocalSnapshots: 10,
  syncAutoSnapshotsToCloud: true,
};

export function canUserAccessFullSystemBackup(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  return isUserAdmin(user) || hasUserPermission(user, 'canExportBackup');
}

export function getBackupAuthFromUser(user: UserProfile | null | undefined): BackupAuthPayload {
  return {
    civilId: user?.civilId,
    pin: user?.pin || '1234',
    appUserId: user?.id,
  };
}

export function getBackupPreferences(): BackupPreferences {
  try {
    const raw = localStorage.getItem(LOCAL_BACKUP_PREFS_KEY);
    if (!raw) return { ...DEFAULT_BACKUP_PREFS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_BACKUP_PREFS,
      ...(typeof parsed === 'object' && parsed ? parsed : {}),
    };
  } catch {
    return { ...DEFAULT_BACKUP_PREFS };
  }
}

export function saveBackupPreferences(prefs: BackupPreferences): BackupPreferences {
  const normalized: BackupPreferences = {
    ...DEFAULT_BACKUP_PREFS,
    ...prefs,
    autoBackupIntervalMinutes: Math.max(1, Math.min(1440, Number(prefs.autoBackupIntervalMinutes) || 5)),
    maxLocalSnapshots: Math.max(3, Math.min(30, Number(prefs.maxLocalSnapshots) || 10)),
  };
  try {
    localStorage.setItem(LOCAL_BACKUP_PREFS_KEY, JSON.stringify(normalized));
  } catch (err) {
    console.error('Failed to save backup preferences:', err);
  }
  return normalized;
}

function readAllStoredLocalSnapshots(): BackupSnapshot[] {
  try {
    const raw = localStorage.getItem(LOCAL_BACKUP_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAllStoredLocalSnapshots(snapshots: BackupSnapshot[]): void {
  try {
    localStorage.setItem(LOCAL_BACKUP_SNAPSHOTS_KEY, JSON.stringify(snapshots));
  } catch (err) {
    // If localStorage is near quota, trim oldest auto snapshots and retry once
    try {
      const trimmed = snapshots.slice(0, 8);
      localStorage.setItem(LOCAL_BACKUP_SNAPSHOTS_KEY, JSON.stringify(trimmed));
    } catch {
      console.error('Failed to persist local backup snapshots:', err);
    }
  }
}

export function computeStableContentHash(payload: BackupPayloadData): string {
  const { exportDate: _ignoredDate, ...stablePart } = payload;
  const serialized = JSON.stringify(stablePart);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < serialized.length; i += 1) {
    const ch = serialized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const combined = (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  return `h_${combined}_${serialized.length}`;
}

export function summarizeBackupPayload(payload: BackupPayloadData): BackupCountsSummary {
  return {
    usersCount: Array.isArray(payload.users) ? payload.users.length : 0,
    tasksCount: Array.isArray(payload.tasks) ? payload.tasks.length : 0,
    teacherTasksCount: Array.isArray(payload.teacherTasks) ? payload.teacherTasks.length : 0,
    achievementsCount: Array.isArray(payload.achievements) ? payload.achievements.length : 0,
    presenceCount: Array.isArray(payload.presenceLogs) ? payload.presenceLogs.length : 0,
    circularsCount: Array.isArray(payload.circulars) ? payload.circulars.length : 0,
    schoolsCount: Array.isArray(payload.schools) ? payload.schools.length : 0,
    aiSessionsCount: Array.isArray(payload.aiChatSessions) ? payload.aiChatSessions.length : 0,
    supportTicketsCount: Array.isArray(payload.supportTickets) ? payload.supportTickets.length : 0,
  };
}

export function buildScopedBackupPayload(
  activeUser: UserProfile,
  requestedScope: BackupScope
): BackupPayloadData {
  const allowFull = canUserAccessFullSystemBackup(activeUser);
  const scope: BackupScope = requestedScope === 'full_system' && allowFull ? 'full_system' : 'personal';

  const allUsers = getUsers();
  const allTasks = getTasks();
  const allTeacherTasks = getTeacherTasks();
  const allAchievements = getAchievements();
  const allPresence = getPresenceLogs();
  const allTeacherPresence = getTeacherPresenceRecords();
  const allAiSessions = getAiChatSessions();
  const allTickets = getSupportTickets();
  const allPartialLogs = getStagePartialAbsenceRecords();

  if (scope === 'full_system') {
    return {
      version: '2.0',
      scope: 'full_system',
      exportDate: new Date().toISOString(),
      ownerUserId: activeUser.id,
      ownerCivilId: activeUser.civilId,
      ownerName: activeUser.name,
      users: allUsers,
      tasks: allTasks,
      teacherTasks: allTeacherTasks,
      achievements: allAchievements,
      circulars: getCirculars(),
      schools: getSchools(),
      presenceLogs: allPresence,
      teacherPresenceRecords: allTeacherPresence,
      aiChatSessions: allAiSessions,
      supportTickets: allTickets,
      notifications: getNotifications(),
      presenceSettings: getPresenceSettings(),
      stageReducedPrefs: getStageReducedHoursPrefs(),
      stagePartialAbsenceLogs: allPartialLogs,
      excellentWorkPrefs: getExcellentWorkCalculatorState(),
    };
  }

  // Strictly personal scope for the active employee (isolated by userId / civilId)
  const normUserCivil = normalizeKuwaitCivilId(activeUser.civilId);
  const currentUserRecord = allUsers.find((u) => u.id === activeUser.id) || activeUser;

  return {
    version: '2.0',
    scope: 'personal',
    exportDate: new Date().toISOString(),
    ownerUserId: activeUser.id,
    ownerCivilId: activeUser.civilId,
    ownerName: activeUser.name,
    users: [currentUserRecord],
    tasks: allTasks.filter((t) => t.userId === activeUser.id),
    teacherTasks: allTeacherTasks.filter((t) => t.userId === activeUser.id),
    achievements: allAchievements.filter((a) => a.userId === activeUser.id),
    presenceLogs: allPresence.filter(
      (p) =>
        p.userId === activeUser.id ||
        (Boolean(normUserCivil) && normalizeKuwaitCivilId(p.civilId) === normUserCivil)
    ),
    teacherPresenceRecords: allTeacherPresence.filter(
      (r) =>
        r.teacherId === activeUser.id ||
        (Boolean(normUserCivil) &&
          Boolean(r.teacherCivilId) &&
          normalizeKuwaitCivilId(r.teacherCivilId!) === normUserCivil)
    ),
    aiChatSessions: allAiSessions.filter((s) => s.userId === activeUser.id),
    supportTickets: allTickets.filter((t) => t.userId === activeUser.id),
    presenceSettings: getPresenceSettings(),
    stageReducedPrefs: getStageReducedHoursPrefs(),
    stagePartialAbsenceLogs: allPartialLogs.filter((l) => !l.userId || l.userId === activeUser.id),
    excellentWorkPrefs: getExcellentWorkCalculatorState(),
  };
}

function isSnapshotOwnedByUser(snapshot: BackupSnapshot, user: UserProfile): boolean {
  if (snapshot.ownerUserId === user.id) return true;
  const userCivil = normalizeKuwaitCivilId(user.civilId);
  const snapCivil = snapshot.ownerCivilId ? normalizeKuwaitCivilId(snapshot.ownerCivilId) : '';
  return Boolean(userCivil && snapCivil && userCivil === snapCivil);
}

export function getLocalBackupSnapshots(activeUser: UserProfile): BackupSnapshot[] {
  const canFull = canUserAccessFullSystemBackup(activeUser);
  const all = readAllStoredLocalSnapshots();
  return all
    .filter((snap) => {
      if (snap.scope === 'full_system') return canFull;
      return isSnapshotOwnedByUser(snap, activeUser);
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function mergeLocalAndCloudSnapshots(
  localSnapshots: BackupSnapshot[],
  cloudSnapshots: BackupSnapshot[]
): BackupSnapshot[] {
  const map = new Map<string, BackupSnapshot>();

  for (const localSnap of localSnapshots) {
    map.set(localSnap.id, {
      ...localSnap,
      storageTarget: localSnap.storageTarget === 'both' ? 'both' : 'local',
    });
  }

  for (const cloudSnap of cloudSnapshots) {
    const existing = map.get(cloudSnap.id);
    if (existing) {
      map.set(cloudSnap.id, {
        ...cloudSnap,
        payload: existing.payload || cloudSnap.payload,
        storageTarget: 'both',
      });
    } else {
      map.set(cloudSnap.id, {
        ...cloudSnap,
        storageTarget: 'cloud',
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createHybridBackupSnapshot(
  activeUser: UserProfile,
  options: {
    scope: BackupScope;
    trigger: BackupTriggerType;
    label?: string;
    syncToCloud?: boolean;
  }
): Promise<{
  ok: boolean;
  deduplicated?: boolean;
  cloudSynced?: boolean;
  cloudError?: string;
  snapshot?: BackupSnapshot;
  error?: string;
}> {
  const canFull = canUserAccessFullSystemBackup(activeUser);
  if (options.scope === 'full_system' && !canFull) {
    return {
      ok: false,
      error: 'إنشاء نسخة كاملة للنظام متاح لمدير النظام والمفوضين فقط.',
    };
  }

  const scope: BackupScope = options.scope === 'full_system' ? 'full_system' : 'personal';
  const payload = buildScopedBackupPayload(activeUser, scope);
  const contentHash = computeStableContentHash(payload);
  const countsSummary = summarizeBackupPayload(payload);
  const serialized = JSON.stringify(payload);
  const sizeBytes = new Blob([serialized]).size;

  const allLocal = readAllStoredLocalSnapshots();
  const userScopedExisting = allLocal
    .filter((s) => s.scope === scope && (scope === 'full_system' || isSnapshotOwnedByUser(s, activeUser)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (options.trigger === 'auto' && userScopedExisting.length > 0 && userScopedExisting[0].contentHash === contentHash) {
    const prefs = getBackupPreferences();
    saveBackupPreferences({
      ...prefs,
      lastAutoCheckAt: new Date().toISOString(),
      lastAutoHash: contentHash,
    });
    return {
      ok: true,
      deduplicated: true,
      cloudSynced: userScopedExisting[0].storageTarget === 'both',
      snapshot: userScopedExisting[0],
    };
  }

  const nowIso = new Date().toISOString();
  const defaultLabel =
    options.trigger === 'pre_restore'
      ? 'نقطة أمان تلقائية قبل الاسترجاع'
      : options.trigger === 'auto'
      ? scope === 'full_system'
        ? 'حفظ تلقائي ذكي · النظام الكامل'
        : 'حفظ تلقائي ذكي · بياناتي'
      : scope === 'full_system'
      ? 'نسخة يدوية شاملة للنظام'
      : 'نسخة يدوية لبياناتي';

  const snapshotId = `bkp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const newSnapshot: BackupSnapshot = {
    id: snapshotId,
    ownerUserId: activeUser.id,
    ownerCivilId: activeUser.civilId,
    ownerName: activeUser.name,
    scope,
    trigger: options.trigger,
    label: options.label?.trim() || defaultLabel,
    contentHash,
    countsSummary,
    sizeBytes,
    storageTarget: 'local',
    createdAt: nowIso,
    payload,
  };

  // Enforce retention cap on local auto snapshots per user/scope
  const prefs = getBackupPreferences();
  const maxAuto = prefs.maxLocalSnapshots || 10;
  let updatedLocal = [newSnapshot, ...allLocal];

  const matchingAutos = updatedLocal
    .filter(
      (s) =>
        s.trigger === 'auto' &&
        s.scope === scope &&
        (scope === 'full_system' || isSnapshotOwnedByUser(s, activeUser))
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (matchingAutos.length > maxAuto) {
    const dropIds = new Set(matchingAutos.slice(maxAuto).map((s) => s.id));
    updatedLocal = updatedLocal.filter((s) => !dropIds.has(s.id));
  }

  writeAllStoredLocalSnapshots(updatedLocal);

  if (options.trigger === 'auto') {
    saveBackupPreferences({
      ...prefs,
      lastAutoCheckAt: nowIso,
      lastAutoBackupAt: nowIso,
      lastAutoHash: contentHash,
    });
  }

  // Push to Cloud SQL if requested
  if (options.syncToCloud !== false) {
    const cloudRes = await pushCloudBackupSnapshot(getBackupAuthFromUser(activeUser), {
      snapshotId: newSnapshot.id,
      scope: newSnapshot.scope,
      trigger: newSnapshot.trigger,
      label: newSnapshot.label,
      contentHash: newSnapshot.contentHash,
      countsSummary: newSnapshot.countsSummary,
      sizeBytes: newSnapshot.sizeBytes,
      payload,
      createdAt: newSnapshot.createdAt,
    });

    if (cloudRes.ok) {
      const upgraded = updatedLocal.map((s) =>
        s.id === newSnapshot.id ? { ...s, storageTarget: 'both' as const } : s
      );
      writeAllStoredLocalSnapshots(upgraded);
      newSnapshot.storageTarget = 'both';
      saveBackupPreferences({
        ...getBackupPreferences(),
        lastCloudSyncAt: new Date().toISOString(),
      });
      return {
        ok: true,
        deduplicated: Boolean(cloudRes.deduplicated),
        cloudSynced: true,
        snapshot: newSnapshot,
      };
    }

    return {
      ok: true,
      cloudSynced: false,
      cloudError: cloudRes.error,
      snapshot: newSnapshot,
    };
  }

  return {
    ok: true,
    cloudSynced: false,
    snapshot: newSnapshot,
  };
}

export async function loadHybridBackupSnapshots(activeUser: UserProfile): Promise<{
  snapshots: BackupSnapshot[];
  cloudAvailable: boolean;
  canFullSystem: boolean;
}> {
  const local = getLocalBackupSnapshots(activeUser);
  const canFullLocal = canUserAccessFullSystemBackup(activeUser);
  const cloudRes = await fetchCloudBackupSnapshots(getBackupAuthFromUser(activeUser));

  if (!cloudRes) {
    return {
      snapshots: local,
      cloudAvailable: false,
      canFullSystem: canFullLocal,
    };
  }

  return {
    snapshots: mergeLocalAndCloudSnapshots(local, cloudRes.snapshots),
    cloudAvailable: true,
    canFullSystem: canFullLocal || cloudRes.canFullSystem,
  };
}

export async function resolveSnapshotPayload(
  activeUser: UserProfile,
  snapshot: BackupSnapshot
): Promise<BackupPayloadData | null> {
  if (snapshot.payload) return snapshot.payload;
  const cloudFull = await fetchCloudBackupSnapshotById(getBackupAuthFromUser(activeUser), snapshot.id);
  if (cloudFull?.payload) {
    // Cache locally for faster subsequent access if already present
    const allLocal = readAllStoredLocalSnapshots();
    if (allLocal.some((s) => s.id === snapshot.id)) {
      writeAllStoredLocalSnapshots(
        allLocal.map((s) => (s.id === snapshot.id ? { ...s, payload: cloudFull.payload } : s))
      );
    }
    return cloudFull.payload;
  }
  return null;
}

export async function deleteHybridBackupSnapshot(
  activeUser: UserProfile,
  snapshot: BackupSnapshot
): Promise<{ ok: boolean; error?: string }> {
  const canFull = canUserAccessFullSystemBackup(activeUser);
  if (snapshot.scope === 'full_system' && !canFull) {
    return { ok: false, error: 'حذف النسخ الكاملة للنظام مقتصر على مدير النظام.' };
  }

  const allLocal = readAllStoredLocalSnapshots();
  const filteredLocal = allLocal.filter((s) => s.id !== snapshot.id);
  writeAllStoredLocalSnapshots(filteredLocal);

  if (snapshot.storageTarget === 'cloud' || snapshot.storageTarget === 'both') {
    await removeCloudBackupSnapshot(getBackupAuthFromUser(activeUser), snapshot.id);
  }

  return { ok: true };
}

function mergeUserScopedItems<T extends { id: string; userId?: string }>(
  existingAll: T[],
  incomingUserItems: T[],
  targetUserId: string
): T[] {
  const others = existingAll.filter((item) => item.userId && item.userId !== targetUserId);
  const normalizedIncoming = incomingUserItems.map((item) => ({
    ...item,
    userId: targetUserId,
  }));
  return [...normalizedIncoming, ...others];
}

export async function restoreFromBackupPayload(
  activeUser: UserProfile,
  payload: BackupPayloadData,
  options: { createSafetySnapshotFirst?: boolean; syncSafetyToCloud?: boolean } = {}
): Promise<{
  ok: boolean;
  error?: string;
  restoredScope?: BackupScope;
  safetySnapshotCreated?: boolean;
}> {
  const canFull = canUserAccessFullSystemBackup(activeUser);
  const targetScope: BackupScope = payload.scope === 'full_system' ? 'full_system' : 'personal';

  if (targetScope === 'full_system' && !canFull) {
    return {
      ok: false,
      error: 'استعادة نسخة النظام الكاملة مقتصرة على مدير النظام والمفوضين فقط.',
    };
  }

  let safetySnapshotCreated = false;
  if (options.createSafetySnapshotFirst !== false) {
    const safety = await createHybridBackupSnapshot(activeUser, {
      scope: targetScope,
      trigger: 'pre_restore',
      label:
        targetScope === 'full_system'
          ? 'نقطة أمان قبل استعادة النظام الكامل'
          : 'نقطة أمان قبل استعادة بياناتي',
      syncToCloud: options.syncSafetyToCloud !== false,
    });
    safetySnapshotCreated = safety.ok;
  }

  if (targetScope === 'full_system') {
    let mergedIdMap = new Map<string, string>();
    if (Array.isArray(payload.users) && payload.users.length > 0) {
      const deduped = deduplicateUsersSafely(payload.users);
      mergedIdMap = deduped.mergedIdMap;
      saveUsers(deduped.users);
      const activeStillExists = deduped.users.some((u) => u.id === activeUser.id);
      if (activeStillExists) {
        setActiveUserId(activeUser.id);
      } else if (deduped.users[0]) {
        setActiveUserId(deduped.users[0].id);
      }
    }

    if (Array.isArray(payload.tasks)) {
      const remapped =
        mergedIdMap.size > 0
          ? payload.tasks.map((t) =>
              t.userId && mergedIdMap.has(t.userId) ? { ...t, userId: mergedIdMap.get(t.userId)! } : t
            )
          : payload.tasks;
      saveTasks(remapped);
    }

    if (Array.isArray(payload.teacherTasks)) {
      const remapped =
        mergedIdMap.size > 0
          ? payload.teacherTasks.map((t) =>
              t.userId && mergedIdMap.has(t.userId) ? { ...t, userId: mergedIdMap.get(t.userId)! } : t
            )
          : payload.teacherTasks;
      saveTeacherTasks(remapped);
    }

    if (Array.isArray(payload.achievements)) {
      const remapped =
        mergedIdMap.size > 0
          ? payload.achievements.map((a) =>
              a.userId && mergedIdMap.has(a.userId) ? { ...a, userId: mergedIdMap.get(a.userId)! } : a
            )
          : payload.achievements;
      saveAchievements(remapped);
    }

    if (Array.isArray(payload.presenceLogs)) {
      savePresenceLogs(payload.presenceLogs);
    }
    if (Array.isArray(payload.teacherPresenceRecords)) {
      saveTeacherPresenceRecords(payload.teacherPresenceRecords);
    }
    if (Array.isArray(payload.circulars)) {
      saveCirculars(payload.circulars);
    }
    if (Array.isArray(payload.schools)) {
      saveSchools(payload.schools);
    }
    if (Array.isArray(payload.aiChatSessions)) {
      saveAiChatSessions(payload.aiChatSessions);
    }
    if (Array.isArray(payload.supportTickets)) {
      saveSupportTickets(payload.supportTickets);
    }
    if (Array.isArray(payload.notifications)) {
      saveNotifications(payload.notifications);
    }
    if (payload.presenceSettings) {
      savePresenceSettings(payload.presenceSettings);
    }
    if (payload.stageReducedPrefs) {
      saveStageReducedHoursPrefs(payload.stageReducedPrefs);
    }
    if (Array.isArray(payload.stagePartialAbsenceLogs)) {
      saveStagePartialAbsenceRecords(payload.stagePartialAbsenceLogs);
    }
    if (payload.excellentWorkPrefs) {
      saveExcellentWorkCalculatorState(payload.excellentWorkPrefs);
    }

    return { ok: true, restoredScope: 'full_system', safetySnapshotCreated };
  }

  // Personal scope restore: update strictly records belonging to activeUser without disturbing other users
  const targetUserId = activeUser.id;
  const targetCivil = normalizeKuwaitCivilId(activeUser.civilId);

  if (Array.isArray(payload.users) && payload.users.length > 0) {
    const incomingSelf =
      payload.users.find(
        (u) =>
          u.id === targetUserId ||
          (Boolean(targetCivil) && normalizeKuwaitCivilId(u.civilId) === targetCivil)
      ) || payload.users[0];

    if (incomingSelf) {
      const currentUsers = getUsers();
      const updatedUsers = currentUsers.map((u) => {
        if (u.id !== targetUserId) return u;
        return {
          ...u,
          name: incomingSelf.name || u.name,
          jobTitle: incomingSelf.jobTitle || u.jobTitle,
          department: incomingSelf.department || u.department,
          workplace: incomingSelf.workplace ?? u.workplace,
          zone: incomingSelf.zone ?? u.zone,
          email: incomingSelf.email || u.email,
          phone: incomingSelf.phone || u.phone,
          avatarColor: incomingSelf.avatarColor || u.avatarColor,
          gender: incomingSelf.gender ?? u.gender,
        };
      });
      saveUsers(updatedUsers);
    }
  }

  if (Array.isArray(payload.tasks)) {
    saveTasks(mergeUserScopedItems<Task>(getTasks(), payload.tasks, targetUserId));
  }
  if (Array.isArray(payload.teacherTasks)) {
    saveTeacherTasks(
      mergeUserScopedItems<TeacherTask>(getTeacherTasks(), payload.teacherTasks, targetUserId)
    );
  }
  if (Array.isArray(payload.achievements)) {
    saveAchievements(
      mergeUserScopedItems<Achievement>(getAchievements(), payload.achievements, targetUserId)
    );
  }
  if (Array.isArray(payload.presenceLogs)) {
    const existingPresence = getPresenceLogs();
    const othersPresence = existingPresence.filter(
      (p) =>
        p.userId !== targetUserId &&
        (!targetCivil || normalizeKuwaitCivilId(p.civilId) !== targetCivil)
    );
    const restoredOwn = payload.presenceLogs.map((p) => ({
      ...p,
      userId: targetUserId,
    }));
    savePresenceLogs([...restoredOwn, ...othersPresence]);
  }
  if (Array.isArray(payload.teacherPresenceRecords)) {
    const existingTp = getTeacherPresenceRecords();
    const othersTp = existingTp.filter(
      (r) =>
        r.teacherId !== targetUserId &&
        (!targetCivil ||
          !r.teacherCivilId ||
          normalizeKuwaitCivilId(r.teacherCivilId) !== targetCivil)
    );
    const restoredTp: TeacherPresenceRecord[] = payload.teacherPresenceRecords.map((r) => ({
      ...r,
      teacherId: r.teacherId || targetUserId,
    }));
    saveTeacherPresenceRecords([...restoredTp, ...othersTp]);
  }
  if (Array.isArray(payload.aiChatSessions)) {
    saveAiChatSessions(
      mergeUserScopedItems<AiChatSession>(getAiChatSessions(), payload.aiChatSessions, targetUserId)
    );
  }
  if (Array.isArray(payload.supportTickets)) {
    saveSupportTickets(
      mergeUserScopedItems<SupportTicket>(getSupportTickets(), payload.supportTickets, targetUserId)
    );
  }
  if (payload.presenceSettings) {
    savePresenceSettings(payload.presenceSettings);
  }
  if (payload.stageReducedPrefs) {
    saveStageReducedHoursPrefs(payload.stageReducedPrefs);
  }
  if (Array.isArray(payload.stagePartialAbsenceLogs)) {
    const existingLogs = getStagePartialAbsenceRecords();
    const othersLogs = existingLogs.filter((l) => l.userId && l.userId !== targetUserId);
    const restoredLogs: StagePartialAbsenceRecord[] = payload.stagePartialAbsenceLogs.map((l) => ({
      ...l,
      userId: targetUserId,
    }));
    saveStagePartialAbsenceRecords([...restoredLogs, ...othersLogs]);
  }
  if (payload.excellentWorkPrefs) {
    saveExcellentWorkCalculatorState(payload.excellentWorkPrefs);
  }

  return { ok: true, restoredScope: 'personal', safetySnapshotCreated };
}

export function parseImportedBackupJson(
  rawJson: string,
  activeUser: UserProfile
): {
  ok: boolean;
  payload?: BackupPayloadData;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'تنسيق الملف غير صالح.' };
    }

    const canFull = canUserAccessFullSystemBackup(activeUser);

    // Detect legacy v1.0 backup files exported previously
    if (parsed.scope === 'full_system' || (!parsed.scope && Array.isArray(parsed.circulars) && Array.isArray(parsed.schools))) {
      if (!canFull) {
        return {
          ok: false,
          error: 'هذا الملف يحتوي على نسخة نظام كاملة، واستعادتها مقتصرة على مدير النظام.',
        };
      }
      const normalizedFull: BackupPayloadData = {
        version: String(parsed.version || '1.0'),
        scope: 'full_system',
        exportDate: String(parsed.exportDate || new Date().toISOString()),
        ownerUserId: String(parsed.ownerUserId || activeUser.id),
        ownerCivilId: parsed.ownerCivilId,
        ownerName: parsed.ownerName,
        users: Array.isArray(parsed.users) ? parsed.users : undefined,
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : undefined,
        teacherTasks: Array.isArray(parsed.teacherTasks) ? parsed.teacherTasks : undefined,
        achievements: Array.isArray(parsed.achievements) ? parsed.achievements : undefined,
        circulars: Array.isArray(parsed.circulars) ? parsed.circulars : undefined,
        schools: Array.isArray(parsed.schools) ? parsed.schools : undefined,
        presenceLogs: Array.isArray(parsed.presenceLogs) ? parsed.presenceLogs : undefined,
        teacherPresenceRecords: Array.isArray(parsed.teacherPresenceRecords)
          ? parsed.teacherPresenceRecords
          : undefined,
        aiChatSessions: Array.isArray(parsed.aiChatSessions) ? parsed.aiChatSessions : undefined,
        supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : undefined,
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : undefined,
        presenceSettings: parsed.presenceSettings,
        stageReducedPrefs: parsed.stageReducedPrefs,
        stagePartialAbsenceLogs: Array.isArray(parsed.stagePartialAbsenceLogs)
          ? parsed.stagePartialAbsenceLogs
          : undefined,
        excellentWorkPrefs: parsed.excellentWorkPrefs,
      };
      return { ok: true, payload: normalizedFull };
    }

    const hasRecognizedData =
      Array.isArray(parsed.tasks) ||
      Array.isArray(parsed.achievements) ||
      Array.isArray(parsed.presenceLogs) ||
      Array.isArray(parsed.teacherTasks) ||
      Array.isArray(parsed.users);

    if (!hasRecognizedData) {
      return { ok: false, error: 'الملف لا يحتوي على بيانات نسخة احتياطية صالحة.' };
    }

    const personalPayload: BackupPayloadData = {
      version: String(parsed.version || '2.0'),
      scope: 'personal',
      exportDate: String(parsed.exportDate || new Date().toISOString()),
      ownerUserId: activeUser.id,
      ownerCivilId: activeUser.civilId,
      ownerName: activeUser.name,
      users: Array.isArray(parsed.users) ? parsed.users : undefined,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : undefined,
      teacherTasks: Array.isArray(parsed.teacherTasks) ? parsed.teacherTasks : undefined,
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : undefined,
      presenceLogs: Array.isArray(parsed.presenceLogs) ? parsed.presenceLogs : undefined,
      teacherPresenceRecords: Array.isArray(parsed.teacherPresenceRecords)
        ? parsed.teacherPresenceRecords
        : undefined,
      aiChatSessions: Array.isArray(parsed.aiChatSessions) ? parsed.aiChatSessions : undefined,
      supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : undefined,
      presenceSettings: parsed.presenceSettings,
      stageReducedPrefs: parsed.stageReducedPrefs,
      stagePartialAbsenceLogs: Array.isArray(parsed.stagePartialAbsenceLogs)
        ? parsed.stagePartialAbsenceLogs
        : undefined,
      excellentWorkPrefs: parsed.excellentWorkPrefs,
    };

    return { ok: true, payload: personalPayload };
  } catch {
    return { ok: false, error: 'تعذر قراءة الملف: صيغة JSON غير صالحة أو تالفة.' };
  }
}

export async function runSmartAutoBackupCycle(
  activeUser: UserProfile,
  options: { forceIntervalBypass?: boolean } = {}
): Promise<{ ran: boolean; created: boolean; snapshot?: BackupSnapshot }> {
  const prefs = getBackupPreferences();
  if (!prefs.autoBackupEnabled) {
    return { ran: false, created: false };
  }

  const now = Date.now();
  const lastCheckMs = prefs.lastAutoCheckAt ? Date.parse(prefs.lastAutoCheckAt) : 0;
  const minElapsedMs = options.forceIntervalBypass
    ? 8_000
    : Math.max(60_000, prefs.autoBackupIntervalMinutes * 60_000);

  if (Number.isFinite(lastCheckMs) && lastCheckMs > 0 && now - lastCheckMs < minElapsedMs) {
    return { ran: false, created: false };
  }

  const scope: BackupScope = canUserAccessFullSystemBackup(activeUser) ? 'full_system' : 'personal';
  const result = await createHybridBackupSnapshot(activeUser, {
    scope,
    trigger: 'auto',
    syncToCloud: prefs.syncAutoSnapshotsToCloud,
  });

  return {
    ran: true,
    created: Boolean(result.ok && !result.deduplicated),
    snapshot: result.snapshot,
  };
}

export function formatBytesArabic(bytes: number): string {
  if (!bytes || bytes < 1024) return `${Math.max(0, bytes)} بايت`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} ك.ب`;
  return `${(kb / 1024).toFixed(2)} م.ب`;
}
