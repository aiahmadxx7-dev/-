import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  users,
  userActivityLogs,
  presenceLogs,
  tasks,
  teacherTasks,
  achievements,
  pinResetOtps,
  aiChatSessions,
  aiSupportTickets,
  backupSnapshots,
  circulars,
  schools,
  appNotifications,
  personalDocuments,
} from './schema.ts';
import type {
  UserProfile,
  UserPermissions,
  PresenceAttendanceRecord,
  Task,
  TeacherTask,
  Achievement,
  AchievementCategory,
  Circular,
  CircularCategory,
  SchoolItem,
  SchoolStageType,
  AppNotification,
  NotificationType,
  SubTask,
  WorkPunchType,
  TaskCategory,
  TeacherTaskCategory,
  Priority,
  TaskStatus,
  AiChatSession,
  AiChatMessage,
  SupportTicket,
  IssueCategory,
  TicketFollowUp,
  PersonalDocument,
  PersonalDocumentCategory,
  AppDepartmentStat,
  AppUserStatsSummary,
  AppUserRecentEntry,
  AppUserAdminAnalytics,
  AppActivityEventEntry,
  EmployeeDirectoryItem,
  EmployeeDirectoryResponse,
  AppActivityEventType,
  AppSectionUsageStat,
  BackupSnapshot,
  BackupScope,
  BackupTriggerType,
  BackupCountsSummary,
  BackupPayloadData,
} from '../types.ts';

import {
  cleanExactFullName,
  doIdentityNamesConflict,
  getNamePartCount,
  getTrinomialNameKey,
  isPermanentRootAdminIdentity,
  isRevokedDemoCivilId,
  isValidKuwaitCivilId,
  normalizeArabicIdentityName,
  normalizeKuwaitCivilId,
} from '../utils/identity.ts';

export { cleanExactFullName };

// =========================================================================
// Secure Server-Side PIN Hashing (scrypt + constant-time verification)
// =========================================================================

export function hashPinSecret(rawPin: string): string {
  const clean = String(rawPin || '1234').trim();
  if (clean.startsWith('scrypt$')) return clean;
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPinSecret(candidatePin: string, storedPin: string | null | undefined): boolean {
  const cleanCandidate = String(candidatePin || '').trim();
  const cleanStored = String(storedPin || '').trim();
  if (!cleanCandidate || !cleanStored) return false;

  if (cleanStored.startsWith('scrypt$')) {
    const parts = cleanStored.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    try {
      const derivedBuf = crypto.scryptSync(cleanCandidate, salt, 32);
      const expectedBuf = Buffer.from(expectedHex, 'hex');
      if (derivedBuf.length !== expectedBuf.length) return false;
      return crypto.timingSafeEqual(derivedBuf, expectedBuf);
    } catch {
      return false;
    }
  }

  // Backward-compatible constant-time comparison for legacy pre-migration plaintext PINs
  const a = crypto.createHash('sha256').update(cleanCandidate).digest();
  const b = crypto.createHash('sha256').update(cleanStored).digest();
  return crypto.timingSafeEqual(a, b);
}

export function isPermanentRootAdmin(input: {
  id?: string;
  appUserId?: string;
  civilId?: string;
  name?: string;
  email?: string;
}): boolean {
  return isPermanentRootAdminIdentity(input);
}

const FULL_ADMIN_PERMISSIONS: UserPermissions = {
  canManageUsers: true,
  canManageCirculars: true,
  canManageSchools: true,
  canAccessSchoolsDb: true,
  canExportBackup: true,
  canApproveTasks: true,
};

const EMPTY_PERMISSIONS: UserPermissions = {
  canManageUsers: false,
  canManageCirculars: false,
  canManageSchools: false,
  canAccessSchoolsDb: false,
  canExportBackup: false,
  canApproveTasks: false,
};

function parsePermissions(raw: string | null | undefined, fallback: UserPermissions): UserPermissions {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function parseSubtasks(raw: string | null | undefined): SubTask[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapRowToUserProfile(row: typeof users.$inferSelect): UserProfile {
  const isRoot = isPermanentRootAdmin({
    appUserId: row.appUserId,
    civilId: row.civilId,
    name: row.name,
    email: row.email,
  });

  const isAuthorized = isRoot || row.isAuthorizedByAdmin === true;
  const role: 'admin' | 'employee' = isRoot
    ? 'admin'
    : isAuthorized && row.role === 'admin'
    ? 'admin'
    : 'employee';

  const permissions =
    isRoot || role === 'admin'
      ? FULL_ADMIN_PERMISSIONS
      : isAuthorized
      ? parsePermissions(row.permissionsJson, EMPTY_PERMISSIONS)
      : EMPTY_PERMISSIONS;

  const normRowCivil = normalizeKuwaitCivilId(row.civilId);
  const mappedCivilId = isRoot
    ? normRowCivil && isValidKuwaitCivilId(normRowCivil)
      ? normRowCivil
      : '290031501234'
    : row.civilId === 'KW-ADMIN-ROOT' || isRevokedDemoCivilId(row.civilId)
    ? ''
    : row.civilId;
  const mappedEmployeeNumber =
    row.employeeNumber === 'KW-ADMIN-ROOT' || row.employeeNumber === 'KW-48291' || isRevokedDemoCivilId(row.employeeNumber)
      ? mappedCivilId || 'KW-48291'
      : row.employeeNumber || mappedCivilId || 'KW-48291';

  return {
    id: row.appUserId,
    name: isRoot ? 'أحمد ناجي الحبيشي' : cleanExactFullName(row.name),
    jobTitle: row.jobTitle,
    department: row.department,
    workplace: row.workplace || undefined,
    zone: row.zone || undefined,
    civilId: mappedCivilId,
    employeeNumber: mappedEmployeeNumber,
    // Never expose stored PIN hashes or plaintext PINs in API user payloads
    pin: '',
    avatarColor: row.avatarColor || 'bg-emerald-600',
    email: row.email,
    phone: row.phone,
    joinDate: row.joinDate,
    gender: (row.gender as UserProfile['gender']) || undefined,
    role,
    isAuthorizedByAdmin: isAuthorized,
    delegatedBy: isRoot
      ? 'مدير النظام المعتمد'
      : isAuthorized
      ? row.delegatedBy || 'مدير النظام المعتمد'
      : undefined,
    delegatedAt: isRoot
      ? row.delegatedAt || '2026-11-05T06:00:00Z'
      : isAuthorized
      ? row.delegatedAt || undefined
      : undefined,
    delegationNote: isAuthorized ? row.delegationNote || undefined : undefined,
    permissions,
    hasFaceIdEnabled: Boolean(row.hasFaceIdEnabled),
    lastFaceIdAuthAt: row.lastFaceIdAuthAt || undefined,
    firebaseUid:
      row.uid.startsWith('civil:') || row.uid.startsWith('root:') ? undefined : row.uid,
  };
}

function mapRowToPresenceRecord(row: typeof presenceLogs.$inferSelect): PresenceAttendanceRecord {
  return {
    id: row.recordId,
    userId: row.appUserId,
    userName: row.userName,
    civilId: row.civilId,
    department: row.department,
    jobTitle: row.jobTitle || undefined,
    punchType: (row.punchType as WorkPunchType) || 'presence',
    timestamp: row.punchTimestamp,
    timeFormatted: row.timeFormatted,
    dateFormatted: row.dateFormatted,
    method: (row.method as PresenceAttendanceRecord['method']) || 'manual',
    deviceInfo: row.deviceInfo,
    gpsLocation: row.gpsLocation,
    verificationCode: row.verificationCode,
    status: 'verified',
    photoUrl: row.photoUrl || undefined,
    notes: row.notes || undefined,
    hasMorningPermission: Boolean(row.hasMorningPermission),
    permissionStartTime: row.permissionStartTime || undefined,
    isPresenceExempt: Boolean(row.isPresenceExempt),
    presenceExemptionReason: row.presenceExemptionReason || undefined,
    allowedWindowRange: row.allowedWindowRange || undefined,
    isWithinAllowedWindow:
      row.isWithinAllowedWindow === null || row.isWithinAllowedWindow === undefined
        ? undefined
        : Boolean(row.isWithinAllowedWindow),
    windowComplianceStatus:
      (row.windowComplianceStatus as PresenceAttendanceRecord['windowComplianceStatus']) || undefined,
    windowStatusNote: row.windowStatusNote || undefined,
  };
}

function mapRowToTask(row: typeof tasks.$inferSelect): Task {
  return {
    id: row.taskId,
    userId: row.appUserId,
    title: row.title,
    description: row.description,
    category: row.category as TaskCategory,
    priority: row.priority as Priority,
    dueDate: row.dueDate,
    status: row.status as TaskStatus,
    subtasks: parseSubtasks(row.subtasksJson),
    schoolName: row.schoolName || undefined,
    educationalDistrict: row.educationalDistrict || undefined,
    schoolStage: row.schoolStage || undefined,
    notes: row.notes || undefined,
    createdAt: row.taskCreatedAt,
    completedAt: row.completedAt || undefined,
  };
}

function mapRowToTeacherTask(row: typeof teacherTasks.$inferSelect): TeacherTask {
  return {
    id: row.teacherTaskId,
    userId: row.appUserId,
    title: row.title,
    description: row.description,
    category: row.category as TeacherTaskCategory,
    priority: row.priority as Priority,
    subject: row.subject || undefined,
    gradeLevel: row.gradeLevel || undefined,
    period: row.period || undefined,
    dutyLocation: row.dutyLocation || undefined,
    dueDate: row.dueDate,
    status: row.status as TaskStatus,
    subtasks: parseSubtasks(row.subtasksJson),
    notes: row.notes || undefined,
    createdAt: row.taskCreatedAt,
    completedAt: row.completedAt || undefined,
  };
}

function mapRowToAchievement(row: typeof achievements.$inferSelect): Achievement {
  return {
    id: row.achievementId,
    userId: row.appUserId,
    title: row.title,
    category: row.category as AchievementCategory,
    date: row.date,
    impact: row.impact,
    description: row.description,
    metrics: row.metrics || undefined,
    certificateImageUrl: row.certificateImageUrl || undefined,
    createdAt: row.achievementCreatedAt,
  };
}

function parseChatMessages(raw: string | null | undefined): AiChatMessage[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseTicketFollowUps(raw: string | null | undefined): TicketFollowUp[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapRowToAiChatSession(row: typeof aiChatSessions.$inferSelect): AiChatSession {
  return {
    id: row.sessionId,
    userId: row.appUserId,
    civilId: row.civilId || undefined,
    title: row.title,
    messages: parseChatMessages(row.messagesJson),
    createdAt: row.sessionCreatedAt,
    updatedAt: row.sessionUpdatedAt,
  };
}

function mapRowToSupportTicket(row: typeof aiSupportTickets.$inferSelect): SupportTicket {
  return {
    id: row.ticketId,
    referenceNumber: row.referenceNumber,
    userId: row.appUserId,
    userName: row.userName,
    civilId: row.civilId || undefined,
    jobTitle: row.jobTitle || undefined,
    department: row.department || undefined,
    workplace: row.workplace || undefined,
    title: row.title,
    category: row.category as IssueCategory,
    priority: (row.priority as 'high' | 'medium' | 'low') || 'medium',
    description: row.description,
    status: (row.status as SupportTicket['status']) || 'resolved_by_ai',
    aiResponse: row.aiResponse,
    aiDiagnostic: row.aiDiagnostic || undefined,
    aiLegalReference: row.aiLegalReference || undefined,
    aiRespondedAt: row.aiRespondedAt,
    createdAt: row.ticketCreatedAt,
    followUps: parseTicketFollowUps(row.followUpsJson),
    satisfactionRating:
      typeof row.satisfactionRating === 'number' && row.satisfactionRating >= 1 && row.satisfactionRating <= 5
        ? row.satisfactionRating
        : undefined,
    satisfactionHelpful:
      row.satisfactionHelpful === 'helpful' || row.satisfactionHelpful === 'needs_followup'
        ? row.satisfactionHelpful
        : undefined,
    ratedAt: row.ratedAt || undefined,
  };
}

let hasRunStartupDedup = false;

export async function cleanupDuplicateDbUsers(): Promise<{
  cleanedCount: number;
  details: string[];
  users: UserProfile[];
}> {
  try {
    const allRows = await db.select().from(users);
    if (allRows.length === 0) {
      return { cleanedCount: 0, details: [], users: [] };
    }

    // Order candidates so canonical winners come first:
    // 1. Permanent root admin -> 2. Linked Google account -> 3. Oldest record (smallest id)
    const sorted = [...allRows].sort((a, b) => {
      const aRoot = isPermanentRootAdmin({ appUserId: a.appUserId, civilId: a.civilId, name: a.name, email: a.email }) ? 0 : 1;
      const bRoot = isPermanentRootAdmin({ appUserId: b.appUserId, civilId: b.civilId, name: b.name, email: b.email }) ? 0 : 1;
      if (aRoot !== bRoot) return aRoot - bRoot;
      const aGoogle = !a.uid.startsWith('civil:') && !a.uid.startsWith('root:') ? 0 : 1;
      const bGoogle = !b.uid.startsWith('civil:') && !b.uid.startsWith('root:') ? 0 : 1;
      if (aGoogle !== bGoogle) return aGoogle - bGoogle;
      return a.id - b.id;
    });

    const survivors: typeof allRows = [];
    const details: string[] = [];
    let cleanedCount = 0;

    for (const candidate of sorted) {
      const candCivil = normalizeKuwaitCivilId(candidate.civilId || candidate.employeeNumber);
      const matchedSurvivor = survivors.find((surv) => {
        const survCivil = normalizeKuwaitCivilId(surv.civilId || surv.employeeNumber);
        const civilConflict = Boolean(candCivil && survCivil && candCivil === survCivil);
        const nameConflict = doIdentityNamesConflict(candidate.name, surv.name);
        return civilConflict || nameConflict;
      });

      if (!matchedSurvivor) {
        survivors.push(candidate);
        continue;
      }

      // Merge duplicate candidate's related work records onto matchedSurvivor before deleting
      if (candidate.appUserId !== matchedSurvivor.appUserId) {
        await db
          .update(presenceLogs)
          .set({
            appUserId: matchedSurvivor.appUserId,
            userName: matchedSurvivor.name,
            civilId: normalizeKuwaitCivilId(matchedSurvivor.civilId) || matchedSurvivor.civilId,
          })
          .where(eq(presenceLogs.appUserId, candidate.appUserId));

        await db
          .update(tasks)
          .set({ appUserId: matchedSurvivor.appUserId })
          .where(eq(tasks.appUserId, candidate.appUserId));

        await db
          .update(teacherTasks)
          .set({ appUserId: matchedSurvivor.appUserId })
          .where(eq(teacherTasks.appUserId, candidate.appUserId));

        await db
          .update(achievements)
          .set({ appUserId: matchedSurvivor.appUserId })
          .where(eq(achievements.appUserId, candidate.appUserId));

        await db
          .update(pinResetOtps)
          .set({
            appUserId: matchedSurvivor.appUserId,
            civilId: normalizeKuwaitCivilId(matchedSurvivor.civilId) || matchedSurvivor.civilId,
          })
          .where(eq(pinResetOtps.appUserId, candidate.appUserId));

        await db
          .update(aiChatSessions)
          .set({
            appUserId: matchedSurvivor.appUserId,
            civilId: normalizeKuwaitCivilId(matchedSurvivor.civilId) || matchedSurvivor.civilId,
          })
          .where(eq(aiChatSessions.appUserId, candidate.appUserId));

        await db
          .update(aiSupportTickets)
          .set({
            appUserId: matchedSurvivor.appUserId,
            userName: matchedSurvivor.name,
            civilId: normalizeKuwaitCivilId(matchedSurvivor.civilId) || matchedSurvivor.civilId,
          })
          .where(eq(aiSupportTickets.appUserId, candidate.appUserId));

        await db
          .update(userActivityLogs)
          .set({
            appUserId: matchedSurvivor.appUserId,
            userName: matchedSurvivor.name,
            civilId: normalizeKuwaitCivilId(matchedSurvivor.civilId) || matchedSurvivor.civilId,
          })
          .where(eq(userActivityLogs.appUserId, candidate.appUserId));
      }

      await db.delete(users).where(eq(users.id, candidate.id));
      cleanedCount += 1;
      details.push(`تم دمج وتنظيف السجل المكرر (${candidate.name} - ${candidate.civilId}) إلى (${matchedSurvivor.name})`);
    }

    // Backfill normalized keys & clean 12-digit ASCII civil IDs on all surviving rows
    for (const surv of survivors) {
      const isRoot = isPermanentRootAdmin({
        appUserId: surv.appUserId,
        civilId: surv.civilId,
        name: surv.name,
        email: surv.email,
      });
      const cleanName = isRoot ? 'أحمد ناجي الحبيشي' : cleanExactFullName(surv.name);
      const normSurvCivil = normalizeKuwaitCivilId(surv.civilId);
      const cleanCivil = isRoot
        ? isValidKuwaitCivilId(normSurvCivil)
          ? normSurvCivil
          : '290031501234'
        : normSurvCivil || surv.civilId.trim();
      const cleanEmpNum = isRoot
        ? surv.employeeNumber && surv.employeeNumber !== 'KW-ADMIN-ROOT' && surv.employeeNumber !== 'KW-48291'
          ? surv.employeeNumber
          : cleanCivil
        : surv.employeeNumber && !isRevokedDemoCivilId(surv.employeeNumber)
        ? surv.employeeNumber
        : cleanCivil;
      const normKey = normalizeArabicIdentityName(cleanName);
      const triKey = getTrinomialNameKey(cleanName);

      if (
        surv.name !== cleanName ||
        surv.civilId !== cleanCivil ||
        surv.employeeNumber !== cleanEmpNum ||
        surv.normalizedNameKey !== normKey ||
        surv.trinomialNameKey !== triKey
      ) {
        await db
          .update(users)
          .set({
            name: cleanName,
            civilId: cleanCivil,
            employeeNumber: cleanEmpNum,
            normalizedNameKey: normKey,
            trinomialNameKey: triKey,
            updatedAt: new Date(),
          })
          .where(eq(users.id, surv.id));
      }
    }

    const refreshedRows = await db.select().from(users);
    return {
      cleanedCount,
      details,
      users: refreshedRows.map(mapRowToUserProfile),
    };
  } catch (error) {
    console.error('Database cleanupDuplicateDbUsers failed:', error);
    throw new Error('تعذر تنظيف السجلات المكررة في قاعدة البيانات.', { cause: error });
  }
}

export async function ensureRootAdminSeeded(): Promise<void> {
  try {
    const existing = await db.select().from(users).where(eq(users.appUserId, 'user_1'));

      if (existing.length === 0) {
      const rootName = 'أحمد ناجي الحبيشي';
      await db
        .insert(users)
        .values({
          uid: 'civil:290031501234',
          appUserId: 'user_1',
          name: rootName,
          normalizedNameKey: normalizeArabicIdentityName(rootName),
          trinomialNameKey: getTrinomialNameKey(rootName),
          civilId: '290031501234',
          employeeNumber: '290031501234',
          jobTitle: 'رئيس قسم متابعة المشاريع التعليمية والتطوير',
          department: 'إدارة الشؤون التعليمية والتخطيط الميداني',
          workplace: 'العاصمة',
          zone: 'منطقة العاصمة التعليمية',
          email: 'aiahmadxx7@gmail.com',
          phone: '+965 9988 1234',
          pin: '1234',
          avatarColor: 'bg-emerald-600',
          joinDate: '2024-09-01',
          gender: 'male',
          role: 'admin',
          isAuthorizedByAdmin: true,
          delegatedBy: 'مدير النظام المعتمد',
          delegatedAt: '2026-11-05T06:00:00Z',
          delegationNote: 'مدير النظام الأساسي الدائم',
          permissionsJson: JSON.stringify(FULL_ADMIN_PERMISSIONS),
          hasFaceIdEnabled: false,
        })
        .onConflictDoNothing();
    } else if (existing[0].civilId === 'KW-ADMIN-ROOT') {
      const rootRow = existing[0];
      await db
        .update(users)
        .set({
          uid: rootRow.uid === 'root:user_1' ? 'civil:290031501234' : rootRow.uid,
          civilId: '290031501234',
          employeeNumber: '290031501234',
          email:
            rootRow.email === 'ahmed.alhubaishi@moe.edu.kw'
              ? 'aiahmadxx7@gmail.com'
              : rootRow.email,
          updatedAt: new Date(),
        })
        .where(eq(users.id, rootRow.id));
    }

    if (!hasRunStartupDedup) {
      hasRunStartupDedup = true;
      await cleanupDuplicateDbUsers();
    }
  } catch (error) {
    console.error('Database seed check failed:', error);
    throw new Error('تعذر تهيئة بيانات المستخدمين حالياً. يرجى المحاولة لاحقاً.', { cause: error });
  }
}

export async function getAllDbUsers(): Promise<UserProfile[]> {
  try {
    await ensureRootAdminSeeded();
    const rows = await db.select().from(users);
    return rows.map(mapRowToUserProfile);
  } catch (error) {
    console.error('Database getAllDbUsers failed:', error);
    throw new Error('تعذر استرجاع قائمة المستخدمين حالياً.', { cause: error });
  }
}

export async function checkDbUserUniqueness(
  name: string,
  civilId: string,
  excludeAppUserId?: string
): Promise<{
  valid: boolean;
  field?: 'name' | 'civilId' | 'both';
  error?: string;
}> {
  try {
    await ensureRootAdminSeeded();
    const cleanName = cleanExactFullName(name);
    const cleanCivil = normalizeKuwaitCivilId(civilId);

    if (cleanCivil && isRevokedDemoCivilId(cleanCivil)) {
      return {
        valid: false,
        field: 'civilId',
        error: 'تم إلغاء هذا الرقم المدني من تسجيل الدخول ولا يمكن استخدامه.',
      };
    }

    if (cleanCivil && !isValidKuwaitCivilId(cleanCivil)) {
      return {
        valid: false,
        field: 'civilId',
        error: 'الرقم المدني الكويتي يجب أن يتكون من 12 رقماً إنجليزياً صحيحاً.',
      };
    }

    const rows = await db.select().from(users);

    let nameTaken = false;
    let civilTaken = false;

    for (const row of rows) {
      if (excludeAppUserId && row.appUserId === excludeAppUserId) {
        continue;
      }
      if (cleanName && doIdentityNamesConflict(row.name, cleanName)) {
        nameTaken = true;
      }
      const rowCivil = normalizeKuwaitCivilId(row.civilId || row.employeeNumber);
      if (cleanCivil && rowCivil === cleanCivil) {
        civilTaken = true;
      }
    }

    if (nameTaken && civilTaken) {
      return {
        valid: false,
        field: 'both',
        error: 'عذراً، الاسم الثلاثي والرقم المدني مسجلان مسبقاً لموظف آخر بالمنظومة.',
      };
    }
    if (civilTaken) {
      return {
        valid: false,
        field: 'civilId',
        error: 'عذراً، هذا الرقم المدني مسجل مسبقاً لموظف آخر. يرجى التأكد من الرقم المدني أو تسجيل الدخول بحسابك.',
      };
    }
    if (nameTaken) {
      return {
        valid: false,
        field: 'name',
        error: 'عذراً، هذا الاسم الثلاثي مسجل أو متشابه إملائياً مع موظف آخر. يرجى كتابة الاسم الرباعي المميز لمنع التكرار.',
      };
    }

    return { valid: true };
  } catch (error) {
    console.error('Database checkDbUserUniqueness failed:', error);
    throw new Error('تعذر التحقق من عدم تكرار البيانات حالياً.', { cause: error });
  }
}

export async function upsertDbUser(
  profile: UserProfile,
  explicitFirebaseUid?: string,
  options?: { insertOnly?: boolean }
): Promise<{ user?: UserProfile; conflictField?: 'name' | 'civilId' | 'both'; error?: string }> {
  try {
    await ensureRootAdminSeeded();
    const isRoot = !options?.insertOnly && profile.id === 'user_1';
    const cleanName = isRoot ? 'أحمد ناجي الحبيشي' : cleanExactFullName(profile.name);
    const inputCivil = normalizeKuwaitCivilId(profile.civilId);
    const targetAppUserId = isRoot ? 'user_1' : profile.id || `user_${Date.now()}`;

    if (inputCivil && isRevokedDemoCivilId(inputCivil)) {
      return {
        conflictField: 'civilId',
        error: 'تم إلغاء هذا الرقم المدني من تسجيل الدخول ولا يمكن استخدامه.',
      };
    }

    if (!cleanName || (!isRoot && !inputCivil)) {
      return {
        error: 'يرجى إدخال الاسم الكامل والرقم المدني للموظف.',
      };
    }

    if (inputCivil && !isValidKuwaitCivilId(inputCivil)) {
      return {
        conflictField: 'civilId',
        error: 'الرقم المدني الكويتي يجب أن يتكون من 12 رقماً إنجليزياً صحيحاً.',
      };
    }

    if (!isRoot && getNamePartCount(cleanName) < 3) {
      return {
        conflictField: 'name',
        error: 'يرجى كتابة الاسم الثلاثي على الأقل (مثال: فهد محمد العازمي) لمنع تشابه الأسماء.',
      };
    }

    const existingRows = await db.select().from(users);
    const currentRecord = existingRows.find((r) => r.appUserId === targetAppUserId);

    if (options?.insertOnly && currentRecord) {
      return {
        conflictField: 'both',
        error: 'هذا الحساب مسجل مسبقاً في قاعدة البيانات. يرجى تسجيل الدخول بحسابك.',
      };
    }

    const existingRootCivil = currentRecord ? normalizeKuwaitCivilId(currentRecord.civilId) : '';
    const cleanCivil = isRoot
      ? inputCivil && isValidKuwaitCivilId(inputCivil)
        ? inputCivil
        : isValidKuwaitCivilId(existingRootCivil)
        ? existingRootCivil
        : '290031501234'
      : inputCivil;

    // Check unified Arabic trinomial name & 12-digit Civil ID collisions against all OTHER users
    let nameTaken = false;
    let civilTaken = false;
    for (const row of existingRows) {
      if (row.appUserId === targetAppUserId) continue;
      if (doIdentityNamesConflict(row.name, cleanName)) {
        nameTaken = true;
      }
      if (
        cleanCivil !== 'KW-ADMIN-ROOT' &&
        normalizeKuwaitCivilId(row.civilId || row.employeeNumber) === cleanCivil
      ) {
        civilTaken = true;
      }
    }

    if (nameTaken || civilTaken) {
      const field: 'name' | 'civilId' | 'both' =
        nameTaken && civilTaken ? 'both' : civilTaken ? 'civilId' : 'name';
      const errorMsg =
        field === 'both'
          ? 'عذراً، الاسم الثلاثي والرقم المدني مسجلان مسبقاً لموظف آخر بالمنظومة.'
          : field === 'civilId'
          ? 'عذراً، هذا الرقم المدني مسجل مسبقاً لموظف آخر.'
          : 'عذراً، هذا الاسم الثلاثي مسجل أو متشابه مع موظف آخر بالمنظومة.';
      return { conflictField: field, error: errorMsg };
    }

    // Determine target uid safely (never steal another user's Firebase UID)
    const fallbackInternalUid =
      isRoot && cleanCivil === 'KW-ADMIN-ROOT' ? 'root:user_1' : `civil:${cleanCivil}`;
    let resolvedUid =
      explicitFirebaseUid ||
      profile.firebaseUid ||
      (currentRecord ? currentRecord.uid : fallbackInternalUid);

    const uidUsedByOther = existingRows.find(
      (r) => r.uid === resolvedUid && r.appUserId !== targetAppUserId
    );
    if (uidUsedByOther) {
      resolvedUid = currentRecord ? currentRecord.uid : fallbackInternalUid;
    }

    const isAuthorized = isRoot || profile.isAuthorizedByAdmin === true;
    const finalRole: 'admin' | 'employee' = isRoot
      ? 'admin'
      : isAuthorized && profile.role === 'admin'
      ? 'admin'
      : 'employee';

    const finalPermissions =
      isRoot || finalRole === 'admin'
        ? FULL_ADMIN_PERMISSIONS
        : isAuthorized
        ? { ...EMPTY_PERMISSIONS, ...(profile.permissions || {}) }
        : EMPTY_PERMISSIONS;

    const normalizedNameKey = normalizeArabicIdentityName(cleanName);
    const trinomialNameKey = getTrinomialNameKey(cleanName);
    const resolvedEmpNum =
      cleanCivil === 'KW-ADMIN-ROOT'
        ? 'KW-48291'
        : profile.employeeNumber && !isRevokedDemoCivilId(profile.employeeNumber)
        ? profile.employeeNumber
        : cleanCivil;
    const resolvedEmail = (
      profile.email ||
      (isRoot ? 'aiahmadxx7@gmail.com' : `${cleanCivil}@moe.edu.kw`)
    ).trim();

    const valuesToSave = {
      uid: resolvedUid,
      appUserId: targetAppUserId,
      name: cleanName,
      normalizedNameKey,
      trinomialNameKey,
      civilId: cleanCivil,
      employeeNumber: resolvedEmpNum,
      jobTitle: (profile.jobTitle || 'موظف').trim(),
      department: (profile.department || 'العاصمة').trim(),
      workplace: profile.workplace || null,
      zone: profile.zone || null,
      email: resolvedEmail,
      phone: (profile.phone || '+965 9988 1234').trim(),
      pin:
        profile.pin && profile.pin.trim()
          ? hashPinSecret(profile.pin.trim())
          : currentRecord?.pin
          ? currentRecord.pin
          : hashPinSecret('1234'),
      avatarColor: profile.avatarColor || 'bg-emerald-600',
      joinDate: profile.joinDate || new Date().toISOString().split('T')[0],
      gender: profile.gender || null,
      role: finalRole,
      isAuthorizedByAdmin: isAuthorized,
      delegatedBy: isRoot
        ? 'مدير النظام المعتمد'
        : isAuthorized
        ? profile.delegatedBy || 'مدير النظام المعتمد'
        : null,
      delegatedAt: isRoot
        ? '2026-11-05T06:00:00Z'
        : isAuthorized
        ? profile.delegatedAt || new Date().toISOString()
        : null,
      delegationNote: isAuthorized ? profile.delegationNote || null : null,
      permissionsJson: JSON.stringify(finalPermissions),
      hasFaceIdEnabled: Boolean(profile.hasFaceIdEnabled),
      lastFaceIdAuthAt: profile.lastFaceIdAuthAt || null,
      updatedAt: new Date(),
    };

    const upserted = await db
      .insert(users)
      .values(valuesToSave)
      .onConflictDoUpdate({
        target: users.appUserId,
        set: valuesToSave,
      })
      .returning();

    return { user: mapRowToUserProfile(upserted[0]) };
  } catch (error: any) {
    console.error('Database upsertDbUser failed:', error);
    // Catch PostgreSQL unique constraint violation (23505) cleanly
    if (error?.code === '23505') {
      return {
        conflictField: 'both',
        error: 'عذراً، الاسم الثلاثي أو الرقم المدني مسجل مسبقاً لموظف آخر في قاعدة البيانات.',
      };
    }
    throw new Error('تعذر حفظ بيانات حساب المستخدم في قاعدة البيانات.', { cause: error });
  }
}

export async function updateSelfDbUserWithPin(
  profile: UserProfile,
  currentPin: string
): Promise<{ user?: UserProfile; conflictField?: 'name' | 'civilId' | 'both'; statusCode?: number; error?: string }> {
  await ensureRootAdminSeeded();
  const targetAppUserId = (profile.id || '').trim();
  if (!targetAppUserId) {
    return { statusCode: 400, error: 'معرف المستخدم غير صالح.' };
  }

  const existing = await db.select().from(users).where(eq(users.appUserId, targetAppUserId));
  if (existing.length === 0) {
    // User didn't exist in Cloud SQL yet -> safely create standard employee if not root
    if (isPermanentRootAdmin(profile)) {
      return { statusCode: 403, error: 'تعديل حساب مدير النظام يتطلب المصادقة المعتمدة.' };
    }
    return upsertDbUser({
      ...profile,
      role: 'employee',
      isAuthorizedByAdmin: false,
      permissions: EMPTY_PERMISSIONS,
    });
  }

  const dbRow = existing[0];
  if (!verifyPinSecret(currentPin || '', dbRow.pin)) {
    return { statusCode: 403, error: 'الرمز السري الحالي غير مطابق لتوثيق التعديل السحابي.' };
  }

  // Preserve server-side privileges (cannot elevate role/permissions via self-update)
  return upsertDbUser({
    ...profile,
    id: dbRow.appUserId,
    role: dbRow.role === 'admin' && dbRow.isAuthorizedByAdmin ? 'admin' : 'employee',
    isAuthorizedByAdmin: dbRow.isAuthorizedByAdmin,
    permissions: parsePermissions(dbRow.permissionsJson, EMPTY_PERMISSIONS),
    delegatedBy: dbRow.delegatedBy || undefined,
    delegatedAt: dbRow.delegatedAt || undefined,
    delegationNote: dbRow.delegationNote || undefined,
  });
}

export async function linkOrFindGoogleUser(params: {
  firebaseUid: string;
  email: string;
  displayName: string;
  linkCivilId?: string;
  linkPin?: string;
}): Promise<{
  linked: boolean;
  user?: UserProfile;
  error?: string;
  suggestedName?: string;
  email?: string;
}> {
  try {
    await ensureRootAdminSeeded();
    const { firebaseUid, email, displayName, linkCivilId, linkPin } = params;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanCivil = normalizeKuwaitCivilId(linkCivilId);
    const allRows = await db.select().from(users);

    // 1. Check if already linked by exact Firebase UID
    const byUid = allRows.find((r) => r.uid === firebaseUid);
    if (byUid) {
      if (
        cleanEmail &&
        byUid.email.toLowerCase() !== cleanEmail &&
        !isPermanentRootAdmin({ appUserId: byUid.appUserId, civilId: byUid.civilId, name: byUid.name })
      ) {
        const updated = await db
          .update(users)
          .set({ email: email.trim(), updatedAt: new Date() })
          .where(eq(users.id, byUid.id))
          .returning();
        return { linked: true, user: mapRowToUserProfile(updated[0]) };
      }
      return { linked: true, user: mapRowToUserProfile(byUid) };
    }

    // 2. If user explicitly requested linking an existing Civil ID account
    if (cleanCivil) {
      if (isRevokedDemoCivilId(cleanCivil)) {
        return {
          linked: false,
          error: 'تم إلغاء هذا الرقم المدني من تسجيل الدخول ولا يمكن ربطه.',
          suggestedName: cleanExactFullName(displayName),
          email,
        };
      }
      const byCivil = allRows.find(
        (r) =>
          r.civilId !== 'KW-ADMIN-ROOT' &&
          !isRevokedDemoCivilId(r.civilId) &&
          normalizeKuwaitCivilId(r.civilId) === cleanCivil
      );
      if (!byCivil) {
        return {
          linked: false,
          error: 'الرقم المدني المدخل غير مسجل مسبقاً. يمكنك إنشاء حساب جديد مرتبط بحساب Google أدناه.',
          suggestedName: cleanExactFullName(displayName),
          email,
        };
      }
      if (linkPin !== undefined && !verifyPinSecret(linkPin.trim(), byCivil.pin)) {
        return {
          linked: false,
          error: 'رمز المرور السري (PIN) غير مطابق لهذا الرقم المدني.',
          suggestedName: cleanExactFullName(displayName),
          email,
        };
      }
      // Link this Civil ID account to the Google UID
      const updated = await db
        .update(users)
        .set({
          uid: firebaseUid,
          email: cleanEmail || byCivil.email,
          updatedAt: new Date(),
        })
        .where(eq(users.id, byCivil.id))
        .returning();
      return { linked: true, user: mapRowToUserProfile(updated[0]) };
    }

    // 3. Check if email matches root admin owner email or an existing unlinked employee account
    if (cleanEmail) {
      if (cleanEmail === 'aiahmadxx7@gmail.com') {
        const rootRow = allRows.find((r) => r.appUserId === 'user_1');
        if (rootRow) {
          const updated = await db
            .update(users)
            .set({ uid: firebaseUid, email: 'aiahmadxx7@gmail.com', updatedAt: new Date() })
            .where(eq(users.id, rootRow.id))
            .returning();
          return { linked: true, user: mapRowToUserProfile(updated[0]) };
        }
      }
      const byEmail = allRows.find(
        (r) =>
          r.email.trim().toLowerCase() === cleanEmail &&
          (r.uid.startsWith('civil:') || r.uid.startsWith('root:'))
      );
      if (byEmail) {
        const updated = await db
          .update(users)
          .set({ uid: firebaseUid, updatedAt: new Date() })
          .where(eq(users.id, byEmail.id))
          .returning();
        return { linked: true, user: mapRowToUserProfile(updated[0]) };
      }
    }

    // 4. Not linked yet -> ask user in UI to link Civil ID or register new employee profile
    return {
      linked: false,
      suggestedName: cleanExactFullName(displayName),
      email,
    };
  } catch (error) {
    console.error('Database linkOrFindGoogleUser failed:', error);
    throw new Error('تعذر التحقق من ربط حساب Google بقاعدة البيانات.', { cause: error });
  }
}

export async function purgeDbUsersExceptPermanentAdmin(): Promise<UserProfile[]> {
  try {
    await ensureRootAdminSeeded();
    const allRows = await db.select().from(users);
    for (const row of allRows) {
      if (!isPermanentRootAdmin({ appUserId: row.appUserId, civilId: row.civilId, name: row.name })) {
        await db.delete(presenceLogs).where(eq(presenceLogs.appUserId, row.appUserId));
        await db.delete(tasks).where(eq(tasks.appUserId, row.appUserId));
        await db.delete(teacherTasks).where(eq(teacherTasks.appUserId, row.appUserId));
        await db.delete(achievements).where(eq(achievements.appUserId, row.appUserId));
        await db.delete(aiChatSessions).where(eq(aiChatSessions.appUserId, row.appUserId));
        await db.delete(aiSupportTickets).where(eq(aiSupportTickets.appUserId, row.appUserId));
        await db.delete(pinResetOtps).where(eq(pinResetOtps.appUserId, row.appUserId));
        await db.delete(userActivityLogs).where(eq(userActivityLogs.appUserId, row.appUserId));
        await db.delete(users).where(eq(users.id, row.id));
      }
    }
    return await getAllDbUsers();
  } catch (error) {
    console.error('Database purgeDbUsersExceptPermanentAdmin failed:', error);
    throw new Error('تعذر مسح الحسابات غير الأساسية حالياً.', { cause: error });
  }
}

export async function deleteSelfAccountFromDb(
  appUserId: string
): Promise<{ deleted: boolean; firebaseUid?: string | null; reason?: string }> {
  try {
    const rows = await db.select().from(users).where(eq(users.appUserId, appUserId));
    const target = rows[0];
    if (!target) {
      return { deleted: true, firebaseUid: null };
    }
    if (isPermanentRootAdmin({ appUserId: target.appUserId, civilId: target.civilId, name: target.name })) {
      return {
        deleted: false,
        reason: 'لا يمكن حذف حساب مدير النظام الرئيسي المعتمد لحماية بيانات المنظومة.',
      };
    }

    await db.delete(presenceLogs).where(eq(presenceLogs.appUserId, target.appUserId));
    await db.delete(tasks).where(eq(tasks.appUserId, target.appUserId));
    await db.delete(teacherTasks).where(eq(teacherTasks.appUserId, target.appUserId));
    await db.delete(achievements).where(eq(achievements.appUserId, target.appUserId));
    await db.delete(aiChatSessions).where(eq(aiChatSessions.appUserId, target.appUserId));
    await db.delete(aiSupportTickets).where(eq(aiSupportTickets.appUserId, target.appUserId));
    await db.delete(pinResetOtps).where(eq(pinResetOtps.appUserId, target.appUserId));
    await db.delete(userActivityLogs).where(eq(userActivityLogs.appUserId, target.appUserId));
    await db.delete(users).where(eq(users.id, target.id));

    return {
      deleted: true,
      firebaseUid: target.uid && !target.uid.startsWith('local_') && !target.uid.startsWith('civil_') ? target.uid : null,
    };
  } catch (error) {
    console.error('Database deleteSelfAccountFromDb failed:', error);
    throw new Error('تعذر حذف الحساب من قاعدة البيانات حالياً.', { cause: error });
  }
}

export async function getAllDbPresenceLogs(appUserId?: string): Promise<PresenceAttendanceRecord[]> {
  try {
    const rows = appUserId
      ? await db.select().from(presenceLogs).where(eq(presenceLogs.appUserId, appUserId))
      : await db.select().from(presenceLogs);
    return rows
      .map(mapRowToPresenceRecord)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  } catch (error) {
    console.error('Database getAllDbPresenceLogs failed:', error);
    throw new Error('تعذر جلب سجلات البصمة والتواجد حالياً.', { cause: error });
  }
}

export async function upsertDbPresenceRecord(
  record: PresenceAttendanceRecord,
  userUid: string
): Promise<PresenceAttendanceRecord> {
  try {
    const valuesToSave = {
      recordId: record.id,
      userUid: userUid || `civil:${record.civilId}`,
      appUserId: record.userId,
      userName: cleanExactFullName(record.userName) || 'موظف',
      civilId: record.civilId,
      department: record.department || 'العاصمة',
      jobTitle: record.jobTitle || null,
      punchType: record.punchType || 'presence',
      punchTimestamp: record.timestamp,
      timeFormatted: record.timeFormatted,
      dateFormatted: record.dateFormatted,
      method: record.method,
      deviceInfo: record.deviceInfo,
      gpsLocation: record.gpsLocation,
      verificationCode: record.verificationCode,
      photoUrl: record.photoUrl || null,
      notes: record.notes || null,
      hasMorningPermission: Boolean(record.hasMorningPermission),
      permissionStartTime: record.permissionStartTime || null,
      isPresenceExempt: Boolean(record.isPresenceExempt),
      presenceExemptionReason: record.presenceExemptionReason || null,
      allowedWindowRange: record.allowedWindowRange || null,
      isWithinAllowedWindow:
        record.isWithinAllowedWindow === undefined ? null : Boolean(record.isWithinAllowedWindow),
      windowComplianceStatus: record.windowComplianceStatus || null,
      windowStatusNote: record.windowStatusNote || null,
    };

    const upserted = await db
      .insert(presenceLogs)
      .values(valuesToSave)
      .onConflictDoUpdate({
        target: presenceLogs.recordId,
        set: valuesToSave,
      })
      .returning();

    return mapRowToPresenceRecord(upserted[0]);
  } catch (error) {
    console.error('Database upsertDbPresenceRecord failed:', error);
    throw new Error('تعذر حفظ سجل البصمة في قاعدة البيانات.', { cause: error });
  }
}

export async function deleteDbPresenceRecord(recordId: string, appUserId?: string): Promise<void> {
  try {
    if (appUserId) {
      await db
        .delete(presenceLogs)
        .where(and(eq(presenceLogs.recordId, recordId), eq(presenceLogs.appUserId, appUserId)));
    } else {
      await db.delete(presenceLogs).where(eq(presenceLogs.recordId, recordId));
    }
  } catch (error) {
    console.error('Database deleteDbPresenceRecord failed:', error);
    throw new Error('تعذر حذف سجل البصمة من قاعدة البيانات.', { cause: error });
  }
}

export async function getAllDbTasks(appUserId?: string): Promise<Task[]> {
  try {
    const rows = appUserId
      ? await db.select().from(tasks).where(eq(tasks.appUserId, appUserId))
      : await db.select().from(tasks);
    return rows.map(mapRowToTask).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    console.error('Database getAllDbTasks failed:', error);
    throw new Error('تعذر جلب المهام حالياً.', { cause: error });
  }
}

export async function upsertDbTask(task: Task, userUid: string): Promise<Task> {
  try {
    const valuesToSave = {
      taskId: task.id,
      userUid: userUid || `app:${task.userId}`,
      appUserId: task.userId,
      title: task.title,
      description: task.description || '',
      category: task.category,
      priority: task.priority,
      dueDate: task.dueDate,
      status: task.status,
      subtasksJson: JSON.stringify(task.subtasks || []),
      schoolName: task.schoolName || null,
      educationalDistrict: task.educationalDistrict || null,
      schoolStage: task.schoolStage || null,
      notes: task.notes || null,
      taskCreatedAt: task.createdAt || new Date().toISOString(),
      completedAt: task.completedAt || null,
    };

    const upserted = await db
      .insert(tasks)
      .values(valuesToSave)
      .onConflictDoUpdate({
        target: tasks.taskId,
        set: valuesToSave,
      })
      .returning();

    return mapRowToTask(upserted[0]);
  } catch (error) {
    console.error('Database upsertDbTask failed:', error);
    throw new Error('تعذر حفظ المهمة في قاعدة البيانات.', { cause: error });
  }
}

export async function deleteDbTask(taskId: string, appUserId?: string): Promise<void> {
  try {
    if (appUserId) {
      await db
        .delete(tasks)
        .where(and(eq(tasks.taskId, taskId), eq(tasks.appUserId, appUserId)));
    } else {
      await db.delete(tasks).where(eq(tasks.taskId, taskId));
    }
  } catch (error) {
    console.error('Database deleteDbTask failed:', error);
    throw new Error('تعذر حذف المهمة من قاعدة البيانات.', { cause: error });
  }
}

export async function getAllDbTeacherTasks(appUserId?: string): Promise<TeacherTask[]> {
  try {
    const rows = appUserId
      ? await db.select().from(teacherTasks).where(eq(teacherTasks.appUserId, appUserId))
      : await db.select().from(teacherTasks);
    return rows.map(mapRowToTeacherTask).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    console.error('Database getAllDbTeacherTasks failed:', error);
    throw new Error('تعذر جلب مهام المعلمين حالياً.', { cause: error });
  }
}

export async function upsertDbTeacherTask(
  task: TeacherTask,
  userUid: string
): Promise<TeacherTask> {
  try {
    const valuesToSave = {
      teacherTaskId: task.id,
      userUid: userUid || `app:${task.userId}`,
      appUserId: task.userId,
      title: task.title,
      description: task.description || '',
      category: task.category,
      priority: task.priority,
      subject: task.subject || null,
      gradeLevel: task.gradeLevel || null,
      period: task.period || null,
      dutyLocation: task.dutyLocation || null,
      dueDate: task.dueDate,
      status: task.status,
      subtasksJson: JSON.stringify(task.subtasks || []),
      notes: task.notes || null,
      taskCreatedAt: task.createdAt || new Date().toISOString(),
      completedAt: task.completedAt || null,
    };

    const upserted = await db
      .insert(teacherTasks)
      .values(valuesToSave)
      .onConflictDoUpdate({
        target: teacherTasks.teacherTaskId,
        set: valuesToSave,
      })
      .returning();

    return mapRowToTeacherTask(upserted[0]);
  } catch (error) {
    console.error('Database upsertDbTeacherTask failed:', error);
    throw new Error('تعذر حفظ مهمة المعلم في قاعدة البيانات.', { cause: error });
  }
}

export async function deleteDbTeacherTask(teacherTaskId: string, appUserId?: string): Promise<void> {
  try {
    if (appUserId) {
      await db
        .delete(teacherTasks)
        .where(
          and(
            eq(teacherTasks.teacherTaskId, teacherTaskId),
            eq(teacherTasks.appUserId, appUserId)
          )
        );
    } else {
      await db.delete(teacherTasks).where(eq(teacherTasks.teacherTaskId, teacherTaskId));
    }
  } catch (error) {
    console.error('Database deleteDbTeacherTask failed:', error);
    throw new Error('تعذر حذف مهمة المعلم من قاعدة البيانات.', { cause: error });
  }
}

export async function getAllDbAchievements(appUserId?: string): Promise<Achievement[]> {
  try {
    const rows = appUserId
      ? await db.select().from(achievements).where(eq(achievements.appUserId, appUserId))
      : await db.select().from(achievements);
    return rows.map(mapRowToAchievement).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    console.error('Database getAllDbAchievements failed:', error);
    throw new Error('تعذر جلب الإنجازات حالياً.', { cause: error });
  }
}

export async function upsertDbAchievement(
  achievement: Achievement,
  userUid: string
): Promise<Achievement> {
  try {
    const valuesToSave = {
      achievementId: achievement.id,
      userUid: userUid || `app:${achievement.userId}`,
      appUserId: achievement.userId,
      title: achievement.title,
      category: achievement.category,
      date: achievement.date,
      impact: achievement.impact || '',
      description: achievement.description || '',
      metrics: achievement.metrics || null,
      certificateImageUrl: achievement.certificateImageUrl || null,
      achievementCreatedAt: achievement.createdAt || new Date().toISOString(),
    };

    const upserted = await db
      .insert(achievements)
      .values(valuesToSave)
      .onConflictDoUpdate({
        target: achievements.achievementId,
        set: valuesToSave,
      })
      .returning();

    return mapRowToAchievement(upserted[0]);
  } catch (error) {
    console.error('Database upsertDbAchievement failed:', error);
    throw new Error('تعذر حفظ الإنجاز في قاعدة البيانات.', { cause: error });
  }
}

export async function deleteDbAchievement(achievementId: string, appUserId?: string): Promise<void> {
  try {
    if (appUserId) {
      await db
        .delete(achievements)
        .where(
          and(eq(achievements.achievementId, achievementId), eq(achievements.appUserId, appUserId))
        );
    } else {
      await db.delete(achievements).where(eq(achievements.achievementId, achievementId));
    }
  } catch (error) {
    console.error('Database deleteDbAchievement failed:', error);
    throw new Error('تعذر حذف الإنجاز من قاعدة البيانات.', { cause: error });
  }
}

export async function getAllDbAiChatSessions(appUserId?: string): Promise<AiChatSession[]> {
  try {
    const rows = appUserId
      ? await db.select().from(aiChatSessions).where(eq(aiChatSessions.appUserId, appUserId))
      : await db.select().from(aiChatSessions);
    return rows
      .map(mapRowToAiChatSession)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    console.error('Database getAllDbAiChatSessions failed:', error);
    throw new Error('تعذر جلب جلسات المحادثة الذكية حالياً.', { cause: error });
  }
}

export async function upsertDbAiChatSession(
  session: AiChatSession,
  userUid?: string
): Promise<AiChatSession> {
  try {
    const nowIso = new Date().toISOString();
    const valuesToSave = {
      sessionId: session.id,
      userUid: userUid || `app:${session.userId}`,
      appUserId: session.userId,
      civilId: session.civilId || null,
      title: (session.title || 'محادثة جديدة').slice(0, 200),
      messagesJson: JSON.stringify(Array.isArray(session.messages) ? session.messages : []),
      sessionCreatedAt: session.createdAt || nowIso,
      sessionUpdatedAt: session.updatedAt || nowIso,
    };

    const upserted = await db
      .insert(aiChatSessions)
      .values(valuesToSave)
      .onConflictDoUpdate({
        target: aiChatSessions.sessionId,
        set: valuesToSave,
      })
      .returning();

    return mapRowToAiChatSession(upserted[0]);
  } catch (error) {
    console.error('Database upsertDbAiChatSession failed:', error);
    throw new Error('تعذر حفظ جلسة المحادثة في قاعدة البيانات السحابية.', { cause: error });
  }
}

export async function deleteDbAiChatSession(sessionId: string): Promise<void> {
  try {
    await db.delete(aiChatSessions).where(eq(aiChatSessions.sessionId, sessionId));
  } catch (error) {
    console.error('Database deleteDbAiChatSession failed:', error);
    throw new Error('تعذر حذف جلسة المحادثة من قاعدة البيانات.', { cause: error });
  }
}

export async function getAllDbAiSupportTickets(appUserId?: string): Promise<SupportTicket[]> {
  try {
    const rows = appUserId
      ? await db.select().from(aiSupportTickets).where(eq(aiSupportTickets.appUserId, appUserId))
      : await db.select().from(aiSupportTickets);
    return rows
      .map(mapRowToSupportTicket)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    console.error('Database getAllDbAiSupportTickets failed:', error);
    throw new Error('تعذر جلب سجل التذاكر الرسمية حالياً.', { cause: error });
  }
}

export async function getDbAiSupportTicketById(ticketId: string): Promise<SupportTicket | null> {
  try {
    const rows = await db
      .select()
      .from(aiSupportTickets)
      .where(eq(aiSupportTickets.ticketId, ticketId))
      .limit(1);
    if (!rows.length) return null;
    return mapRowToSupportTicket(rows[0]);
  } catch (error) {
    console.error('Database getDbAiSupportTicketById failed:', error);
    throw new Error('تعذر قراءة تفاصيل الاقتراح أو الاستفسار حالياً.', { cause: error });
  }
}

export async function upsertDbAiSupportTicket(
  ticket: SupportTicket,
  userUid?: string
): Promise<SupportTicket> {
  try {
    const nowIso = new Date().toISOString();
    const valuesToSave = {
      ticketId: ticket.id,
      referenceNumber: ticket.referenceNumber,
      userUid: userUid || `app:${ticket.userId}`,
      appUserId: ticket.userId,
      userName: cleanExactFullName(ticket.userName) || 'موظف',
      civilId: ticket.civilId || null,
      jobTitle: ticket.jobTitle || null,
      department: ticket.department || null,
      workplace: ticket.workplace || null,
      title: (ticket.title || 'مذكرة رسمية').slice(0, 300),
      category: ticket.category,
      priority: ticket.priority || 'medium',
      description: ticket.description || '',
      status: ticket.status || 'resolved_by_ai',
      aiResponse: ticket.aiResponse || '',
      aiDiagnostic: ticket.aiDiagnostic || null,
      aiLegalReference: ticket.aiLegalReference || null,
      aiRespondedAt: ticket.aiRespondedAt || nowIso,
      ticketCreatedAt: ticket.createdAt || nowIso,
      followUpsJson: JSON.stringify(Array.isArray(ticket.followUps) ? ticket.followUps : []),
      satisfactionRating:
        typeof ticket.satisfactionRating === 'number' ? ticket.satisfactionRating : null,
      satisfactionHelpful: ticket.satisfactionHelpful || null,
      ratedAt: ticket.ratedAt || null,
    };

    const updateFields = {
      title: valuesToSave.title,
      category: valuesToSave.category,
      priority: valuesToSave.priority,
      description: valuesToSave.description,
      status: valuesToSave.status,
      aiResponse: valuesToSave.aiResponse,
      aiDiagnostic: valuesToSave.aiDiagnostic,
      aiLegalReference: valuesToSave.aiLegalReference,
      aiRespondedAt: valuesToSave.aiRespondedAt,
      followUpsJson: valuesToSave.followUpsJson,
      ...(typeof ticket.satisfactionRating === 'number'
        ? { satisfactionRating: ticket.satisfactionRating }
        : {}),
      ...(ticket.satisfactionHelpful
        ? { satisfactionHelpful: ticket.satisfactionHelpful }
        : {}),
      ...(ticket.ratedAt ? { ratedAt: ticket.ratedAt } : {}),
    };

    const upserted = await db
      .insert(aiSupportTickets)
      .values(valuesToSave)
      .onConflictDoUpdate({
        target: aiSupportTickets.ticketId,
        set: updateFields,
      })
      .returning();

    return mapRowToSupportTicket(upserted[0]);
  } catch (error) {
    console.error('Database upsertDbAiSupportTicket failed:', error);
    throw new Error('تعذر حفظ التذكرة الرسمية في قاعدة البيانات السحابية.', { cause: error });
  }
}

export async function deleteDbAiSupportTicket(ticketId: string): Promise<void> {
  try {
    await db.delete(aiSupportTickets).where(eq(aiSupportTickets.ticketId, ticketId));
  } catch (error) {
    console.error('Database deleteDbAiSupportTicket failed:', error);
    throw new Error('تعذر حذف التذكرة الرسمية من قاعدة البيانات.', { cause: error });
  }
}

export async function syncClientBatchToDb(params: {
  firebaseUid: string;
  scopeAppUserId?: string;
  allowUserDirectorySync?: boolean;
  localUsers?: UserProfile[];
  localPresence?: PresenceAttendanceRecord[];
  localTasks?: Task[];
  localTeacherTasks?: TeacherTask[];
  localAchievements?: Achievement[];
  localAiSessions?: AiChatSession[];
  localSupportTickets?: SupportTicket[];
}): Promise<void> {
  try {
    await ensureRootAdminSeeded();
    const {
      firebaseUid,
      scopeAppUserId,
      allowUserDirectorySync = true,
      localUsers = [],
      localPresence = [],
      localTasks = [],
      localTeacherTasks = [],
      localAchievements = [],
      localAiSessions = [],
      localSupportTickets = [],
    } = params;

    // Sync non-conflicting local users into DB (never elevate roles during anonymous/unscoped sync)
    if (allowUserDirectorySync) {
      for (const u of localUsers.slice(0, 50)) {
        if (!u.name || !u.civilId) continue;
        try {
          if (scopeAppUserId && u.id !== scopeAppUserId) continue;
          await upsertDbUser(u);
        } catch {
          // Ignore stale conflicting local duplicates during batch sync
        }
      }
      await cleanupDuplicateDbUsers();
    }

    const canSyncItemForUser = (itemUserId?: string) => {
      if (!itemUserId) return false;
      if (!scopeAppUserId) return true;
      return itemUserId === scopeAppUserId;
    };

    // Sync local presence punches
    for (const rec of localPresence.slice(0, 120)) {
      if (!rec.id || !canSyncItemForUser(rec.userId)) continue;
      await upsertDbPresenceRecord(rec, firebaseUid);
    }

    // Sync local tasks
    for (const t of localTasks.slice(0, 120)) {
      if (!t.id || !canSyncItemForUser(t.userId)) continue;
      await upsertDbTask(t, firebaseUid);
    }

    // Sync local teacher tasks
    for (const tt of localTeacherTasks.slice(0, 120)) {
      if (!tt.id || !canSyncItemForUser(tt.userId)) continue;
      await upsertDbTeacherTask(tt, firebaseUid);
    }

    // Sync local achievements
    for (const ach of localAchievements.slice(0, 120)) {
      if (!ach.id || !canSyncItemForUser(ach.userId)) continue;
      await upsertDbAchievement(ach, firebaseUid);
    }

    // Sync local AI chat sessions
    for (const sess of localAiSessions.slice(0, 50)) {
      if (!sess.id || !canSyncItemForUser(sess.userId)) continue;
      await upsertDbAiChatSession(sess, firebaseUid);
    }

    // Sync local AI support tickets
    for (const tkt of localSupportTickets.slice(0, 80)) {
      if (!tkt.id || !canSyncItemForUser(tkt.userId)) continue;
      await upsertDbAiSupportTicket(tkt, firebaseUid);
    }
  } catch (error) {
    console.error('Database syncClientBatchToDb failed:', error);
    throw new Error('تعذر مزامنة البيانات المحلية مع السحابة حالياً.', { cause: error });
  }
}

// ============================================================================
// WhatsApp OTP Verification & Forgotten PIN Recovery (Cloud SQL Persisted)
// ============================================================================

export function normalizeKuwaitPhoneDigits(raw: string | undefined | null): string {
  let digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.length === 8) {
    return `965${digits}`;
  }
  return digits;
}

export function doPhonesMatch(
  storedPhone: string | undefined | null,
  enteredPhone: string | undefined | null
): boolean {
  const rawEnteredDigits = (enteredPhone || '').replace(/\D/g, '');
  if (rawEnteredDigits.length < 8) return false;

  const normStored = normalizeKuwaitPhoneDigits(storedPhone);
  const normEntered = normalizeKuwaitPhoneDigits(enteredPhone);
  if (!normStored || !normEntered) return false;

  if (normStored === normEntered) return true;
  if (normStored.length >= 8 && normEntered.length >= 8) {
    return normStored.slice(-8) === normEntered.slice(-8);
  }
  return false;
}

function normalizeEmailForMatch(raw: string | undefined | null): string {
  return String(raw || '').trim().toLowerCase();
}

function isValidEmailFormat(raw: string | undefined | null): boolean {
  const normalized = normalizeEmailForMatch(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized);
}

export function doEmailsMatch(
  storedEmail: string | undefined | null,
  enteredEmail: string | undefined | null
): boolean {
  const normStored = normalizeEmailForMatch(storedEmail);
  const normEntered = normalizeEmailForMatch(enteredEmail);
  if (!normStored || !normEntered) return false;
  return normStored === normEntered;
}

function maskPhoneForDisplay(phone: string | undefined | null): string {
  const norm = normalizeKuwaitPhoneDigits(phone);
  if (norm.length < 8) return '+965 •••• ••••';
  const local8 = norm.slice(-8);
  const prefix = norm.slice(0, norm.length - 8) || '965';
  return `+${prefix} ${local8.slice(0, 2)}•• ••${local8.slice(-2)}`;
}

function maskEmailForDisplay(email: string | undefined | null): string {
  if (!email || !email.includes('@')) return 'mo••••@moe.edu.kw';
  const [local, domain] = email.split('@');
  const head = local.length > 2 ? local.slice(0, 2) : local.slice(0, 1);
  return `${head}••••@${domain}`;
}

function hashOtpCode(challengeId: string, otpCode: string): string {
  return crypto
    .createHash('sha256')
    .update(`moe-injaz-otp:${challengeId}:${otpCode.trim()}`)
    .digest('hex');
}

function buildOfficialWhatsAppOtpText(
  userName: string,
  otpCode: string,
  purpose: 'forgot_pin' | 'login_2fa'
): string {
  const actionTitle =
    purpose === 'login_2fa'
      ? 'تسجيل الدخول المباشر'
      : 'استعادة وتعيين الرقم السري (PIN)';
  return (
    `*العاصمة*\n` +
    `*منظومة إنجاز الإلكترونية*\n\n` +
    `مرحباً بك زميلنا: *${userName}*\n` +
    `رمز التحقق لمرة واحدة (OTP) الخاص بطلب *${actionTitle}* هو:\n\n` +
    `*${otpCode}*\n\n` +
    `صلاحية الرمز: 5 دقائق.\n` +
    `لا تشارك هذا الرمز السري مع أي طرف حفاظاً على أمان حسابك الوظيفي.`
  );
}

function buildOfficialEmailOtpContent(params: {
  userName: string;
  civilId: string;
  otpCode: string;
  purpose: 'forgot_pin' | 'login_2fa';
}): { subject: string; text: string; html: string } {
  const actionTitle =
    params.purpose === 'login_2fa'
      ? 'تسجيل الدخول المباشر'
      : 'استعادة وتعيين الرقم السري (PIN)';
  const maskedCivil =
    params.civilId.length >= 8
      ? `${params.civilId.slice(0, 4)}••••${params.civilId.slice(-4)}`
      : params.civilId;

  const subject = `رمز التحقق (${params.otpCode}) - منظومة إنجاز · العاصمة`;
  const text =
    `العاصمة\n` +
    `منظومة إنجاز الإلكترونية\n\n` +
    `مرحباً بك الزميل / ${params.userName}\n` +
    `تم استلام طلب ${actionTitle} للحساب المرتبط بالرقم المدني (${maskedCivil}).\n\n` +
    `رمز التحقق لمرة واحدة (OTP) هو: ${params.otpCode}\n` +
    `صلاحية الرمز: 5 دقائق فقط.\n\n` +
    `تنبيه أمني: لا تشارك هذا الرمز مع أي شخص. إذا لم تطلب هذا الرمز، يرجى تجاهل هذه الرسالة.`;

  const html = `
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:Tahoma,Arial,sans-serif;direction:rtl;text-align:right;color:#0f172a;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="background:#047857;color:#ffffff;padding:20px 24px;">
      <div style="font-size:12px;opacity:0.9;margin-bottom:4px;">العاصمة</div>
      <div style="font-size:18px;font-weight:bold;">منظومة إنجاز الإلكترونية</div>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 12px;font-size:14px;font-weight:bold;">مرحباً بك الزميل / ${params.userName}،</p>
      <p style="margin:0 0 18px;font-size:13px;line-height:1.7;color:#334155;">
        تم التحقق من مطابقة الرقم المدني (<span dir="ltr" style="font-family:monospace;">${maskedCivil}</span>) مع بريدك الإلكتروني المسجل لطلب <strong>${actionTitle}</strong>.
      </p>
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:18px;text-align:center;margin:18px 0;">
        <div style="font-size:11px;color:#475569;margin-bottom:8px;">رمز التحقق المعتمد لمرة واحدة (OTP)</div>
        <div dir="ltr" style="font-family:monospace;font-size:32px;font-weight:bold;letter-spacing:8px;color:#047857;">${params.otpCode}</div>
        <div style="font-size:11px;color:#64748b;margin-top:8px;">صلاحية الرمز: 5 دقائق</div>
      </div>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
        حفاظاً على أمان حسابك الوظيفي، لا تشارك هذا الرمز مع أي طرف. في حال لم تقم بهذا الطلب يمكنك تجاهل هذه الرسالة بأمان.
      </p>
    </div>
  </div>
</body>
</html>`.trim();

  return { subject, text, html };
}

async function dispatchEmailOtpViaSmtp(params: {
  toEmail: string;
  userName: string;
  civilId: string;
  otpCode: string;
  purpose: 'forgot_pin' | 'login_2fa';
}): Promise<{
  sentAutomatically: boolean;
  deliveryMode: 'smtp_email' | 'email_preview';
}> {
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpPort = Number(process.env.SMTP_PORT || '587') || 587;
  const smtpSecure =
    process.env.SMTP_SECURE?.trim().toLowerCase() === 'true' || smtpPort === 465;
  const smtpFrom =
    process.env.SMTP_FROM?.trim() ||
    (smtpUser ? `"منظومة إنجاز - العاصمة" <${smtpUser}>` : '');

  if (!smtpHost || !smtpUser || !smtpPass || !smtpFrom) {
    return {
      sentAutomatically: false,
      deliveryMode: 'email_preview',
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });

    const content = buildOfficialEmailOtpContent(params);
    await transporter.sendMail({
      from: smtpFrom,
      to: params.toEmail,
      subject: content.subject,
      text: content.text,
      html: content.html,
    });

    return {
      sentAutomatically: true,
      deliveryMode: 'smtp_email',
    };
  } catch (err) {
    console.warn('SMTP email OTP dispatch fallback to preview card:', err);
    return {
      sentAutomatically: false,
      deliveryMode: 'email_preview',
    };
  }
}

async function dispatchWhatsAppMessageViaGateway(params: {
  toDigits: string;
  userName: string;
  otpCode: string;
  purpose: 'forgot_pin' | 'login_2fa';
}): Promise<{
  sentAutomatically: boolean;
  deliveryMode: 'cloud_api' | 'webhook' | 'direct_link';
  whatsappUrl: string;
}> {
  const { toDigits, userName, otpCode, purpose } = params;
  const textBody = buildOfficialWhatsAppOtpText(userName, otpCode, purpose);
  const whatsappUrl = `https://wa.me/${toDigits}?text=${encodeURIComponent(textBody)}`;

  const metaToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const metaPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

  // 1. Official Meta WhatsApp Business Cloud API (if configured in environment)
  if (metaToken && metaPhoneId) {
    try {
      const response = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(metaPhoneId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${metaToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: toDigits,
            type: 'text',
            text: { preview_url: false, body: textBody },
          }),
        }
      );
      if (response.ok) {
        return {
          sentAutomatically: true,
          deliveryMode: 'cloud_api',
          whatsappUrl,
        };
      }
    } catch (err) {
      console.warn('WhatsApp Cloud API dispatch fallback to direct link:', err);
    }
  }

  // 2. Custom WhatsApp Webhook Gateway (if configured in environment)
  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL?.trim();
  if (webhookUrl) {
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: toDigits,
          userName,
          otpCode,
          purpose,
          message: textBody,
        }),
      });
      if (response.ok) {
        return {
          sentAutomatically: true,
          deliveryMode: 'webhook',
          whatsappUrl,
        };
      }
    } catch (err) {
      console.warn('WhatsApp Webhook dispatch fallback to direct link:', err);
    }
  }

  // 3. Direct Verified WhatsApp Link (wa.me)
  return {
    sentAutomatically: false,
    deliveryMode: 'direct_link',
    whatsappUrl,
  };
}

function isSmtpServiceConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

const EPHEMERAL_RECOVERY_SECRET = crypto.randomBytes(32).toString('hex');

function getRecoveryTicketSecret(): string {
  return (
    process.env.RECOVERY_TOKEN_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    EPHEMERAL_RECOVERY_SECRET
  );
}

function signRecoveryTicketToken(params: {
  civilId: string;
  appUserId: string;
  expiresAtMs: number;
}): string {
  const payload = `${params.civilId}:${params.appUserId}:${params.expiresAtMs}`;
  const sig = crypto
    .createHmac('sha256', getRecoveryTicketSecret())
    .update(payload)
    .digest('hex');
  return `${params.expiresAtMs}.${sig}`;
}

function verifyRecoveryTicketToken(
  token: string | undefined | null,
  expectedCivilId: string,
  expectedAppUserId: string
): boolean {
  if (!token || typeof token !== 'string' || !token.includes('.')) return false;
  const [expRaw, sigHex] = token.split('.');
  const expiresAtMs = Number(expRaw);
  if (!Number.isFinite(expiresAtMs) || expiresAtMs < Date.now() || !sigHex) {
    return false;
  }
  const expectedPayload = `${expectedCivilId}:${expectedAppUserId}:${expiresAtMs}`;
  const expectedSigHex = crypto
    .createHmac('sha256', getRecoveryTicketSecret())
    .update(expectedPayload)
    .digest('hex');
  try {
    const a = Buffer.from(sigHex, 'hex');
    const b = Buffer.from(expectedSigHex, 'hex');
    return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function checkCivilIdRecoveryEligibility(params: {
  civilId: string;
  localUserHint?: UserProfile;
}): Promise<{
  ok: boolean;
  statusCode?: number;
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
}> {
  try {
    await ensureRootAdminSeeded();
    const cleanCivil = (params.civilId || '').replace(/\D/g, '').trim();

    if (isRevokedDemoCivilId(cleanCivil)) {
      return {
        ok: false,
        statusCode: 403,
        found: false,
        error: 'تم إلغاء هذا الرقم المدني من تسجيل الدخول ولا يمكن استعادته.',
      };
    }

    if (cleanCivil.length !== 12) {
      return {
        ok: false,
        statusCode: 400,
        found: false,
        error: 'يرجى إدخال الرقم المدني الكويتي المكون من 12 رقماً بدقة.',
      };
    }

    const existingRows = await db.select().from(users).where(eq(users.civilId, cleanCivil));

    if (existingRows.length === 0) {
      return {
        ok: false,
        statusCode: 404,
        found: false,
        error: 'الرقم المدني غير مسجل في قاعدة بيانات منظومة إنجاز. تأكد من الرقم أو أنشئ حساب موظف جديد.',
      };
    }

    const userRow = existingRows[0];
    const mappedProfile = mapRowToUserProfile(userRow);
    const normalizedEmail = normalizeEmailForMatch(userRow.email);
    const isSyntheticPlaceholder = normalizedEmail === `${cleanCivil}@moe.edu.kw`;
    const hasRegisteredEmail = isValidEmailFormat(normalizedEmail) && !isSyntheticPlaceholder;
    const hasRegisteredPhone = normalizeKuwaitPhoneDigits(userRow.phone).length >= 8;
    const smtpConfigured = isSmtpServiceConfigured();
    const recoveryTicketToken = signRecoveryTicketToken({
      civilId: userRow.civilId,
      appUserId: userRow.appUserId,
      expiresAtMs: Date.now() + 10 * 60 * 1000,
    });

    return {
      ok: true,
      found: true,
      hasRegisteredEmail,
      isDefaultMinistryEmail: isSyntheticPlaceholder,
      maskedEmail: isValidEmailFormat(normalizedEmail)
        ? maskEmailForDisplay(normalizedEmail)
        : null,
      hasRegisteredPhone,
      maskedPhone: hasRegisteredPhone ? maskPhoneForDisplay(userRow.phone) : null,
      smtpConfigured,
      recoveryTicketToken,
      userSummary: {
        id: mappedProfile.id,
        name: mappedProfile.name,
        civilId: mappedProfile.civilId,
        jobTitle: mappedProfile.jobTitle,
        department: mappedProfile.department,
        avatarColor: mappedProfile.avatarColor || 'bg-emerald-600',
      },
    };
  } catch (error) {
    console.error('Database checkCivilIdRecoveryEligibility failed:', error);
    throw new Error('تعذر فحص الرقم المدني والبريد المسجل حالياً. يرجى المحاولة مرة أخرى.', {
      cause: error,
    });
  }
}

export async function createPinResetOtpChallenge(params: {
  civilId: string;
  email?: string;
  whatsappPhone?: string;
  recoveryTicketToken?: string;
  channel?: 'whatsapp' | 'phone' | 'email';
  purpose?: 'forgot_pin' | 'login_2fa';
  localUserHint?: UserProfile;
}): Promise<{
  ok: boolean;
  statusCode?: number;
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
}> {
  try {
    await ensureRootAdminSeeded();
    const cleanCivil = (params.civilId || '').replace(/\D/g, '').trim();
    const cleanEmailInput = normalizeEmailForMatch(params.email);
    const cleanPhoneInput = (params.whatsappPhone || '').trim();
    const recoveryTicketToken = (params.recoveryTicketToken || '').trim();
    const channel = params.channel || 'email';
    const purpose = params.purpose || 'forgot_pin';

    if (isRevokedDemoCivilId(cleanCivil)) {
      return {
        ok: false,
        statusCode: 403,
        error: 'تم إلغاء هذا الرقم المدني من تسجيل الدخول ولا يمكن استخدامه.',
      };
    }

    if (cleanCivil.length !== 12) {
      return {
        ok: false,
        statusCode: 400,
        error: 'يرجى إدخال الرقم المدني الكويتي المكون من 12 رقماً بدقة.',
      };
    }

    const hasValidEmailInput = isValidEmailFormat(cleanEmailInput);
    const hasValidPhoneInput = cleanPhoneInput.replace(/\D/g, '').length >= 8;

    const existingRows = await db.select().from(users).where(eq(users.civilId, cleanCivil));

    if (existingRows.length === 0) {
      return {
        ok: false,
        statusCode: 404,
        error: 'الرقم المدني غير مسجل في منظومة إنجاز. يرجى التأكد من الرقم المدني أو إنشاء حساب موظف جديد.',
      };
    }

    const userRow = existingRows[0];
    // Validate optional recovery ticket if present, while ALWAYS requiring explicit email/phone match
    if (recoveryTicketToken) {
      const ticketOk = verifyRecoveryTicketToken(
        recoveryTicketToken,
        userRow.civilId,
        userRow.appUserId
      );
      if (!ticketOk) {
        return {
          ok: false,
          statusCode: 403,
          error: 'انتهت صلاحية تذكرة الاستعادة. يرجى إعادة التحقق من الرقم المدني والمحاولة.',
        };
      }
    }

    const emailMatched = hasValidEmailInput && doEmailsMatch(userRow.email, cleanEmailInput);
    const phoneMatched = hasValidPhoneInput && doPhonesMatch(userRow.phone, cleanPhoneInput);

    if (channel === 'email') {
      if (!emailMatched && !phoneMatched) {
        return {
          ok: false,
          statusCode: 403,
          error: hasValidEmailInput
            ? 'البريد الإلكتروني المدخل غير مطابق للبريد الإلكتروني المسجل لهذا الرقم المدني في قاعدة البيانات.'
            : 'يرجى إدخال البريد الإلكتروني المسجل بالحساب للتحقق من الهوية قبل إرسال رمز التحقق.',
        };
      }

      const storedEmail = normalizeEmailForMatch(userRow.email);
      const isSyntheticPlaceholder = storedEmail === `${cleanCivil}@moe.edu.kw`;
      if (!isValidEmailFormat(storedEmail) || isSyntheticPlaceholder) {
        return {
          ok: false,
          statusCode: 400,
          error: 'لا يوجد بريد إلكتروني شخصي أو موثق مسجل لهذا الحساب. يمكنك استخدام واتساب أو رسالة SMS كبديل.',
        };
      }
    } else {
      if (!phoneMatched && !emailMatched) {
        return {
          ok: false,
          statusCode: 403,
          error: hasValidPhoneInput
            ? 'رقم هاتف الواتساب المدخل غير مطابق للرقم المسجل لهذا الرقم المدني في الملف الوظيفي. يرجى إدخال الرقم المعتمد بالحساب.'
            : 'يرجى إدخال رقم هاتف الواتساب المسجل بالحساب (8 أرقام كويتية على الأقل) للتحقق من الهوية.',
        };
      }
    }

    const challengeId = crypto.randomUUID();
    const otpCode = crypto.randomInt(100000, 1000000).toString();
    const otpHash = hashOtpCode(challengeId, otpCode);
    const toDigits = normalizeKuwaitPhoneDigits(userRow.phone || cleanPhoneInput);
    const expiresInSeconds = 300;
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);
    const cleanName = cleanExactFullName(userRow.name) || 'الموظف';

    let sentAutomatically = false;
    let deliveryMode: 'smtp_email' | 'email_preview' | 'cloud_api' | 'webhook' | 'direct_link' =
      'email_preview';

    if (channel === 'email') {
      const emailDispatch = await dispatchEmailOtpViaSmtp({
        toEmail: normalizeEmailForMatch(userRow.email),
        userName: cleanName,
        civilId: userRow.civilId,
        otpCode,
        purpose,
      });
      sentAutomatically = emailDispatch.sentAutomatically;
      deliveryMode = emailDispatch.deliveryMode;
    } else {
      const waDispatch = await dispatchWhatsAppMessageViaGateway({
        toDigits,
        userName: cleanName,
        otpCode,
        purpose,
      });
      sentAutomatically = waDispatch.sentAutomatically;
      deliveryMode = waDispatch.deliveryMode;
    }

    // Security safeguard: NEVER persist an OTP or expose the secret code in the HTTP response
    // if no authenticated server-side delivery gateway (SMTP / WhatsApp Cloud API / Webhook) succeeded.
    if (!sentAutomatically) {
      return {
        ok: false,
        statusCode: 503,
        error:
          channel === 'email'
            ? 'خدمة إرسال رموز التحقق عبر البريد الإلكتروني (SMTP) غير مفعّلة حالياً على الخادم. يرجى تسجيل الدخول بحساب جوجل أو التواصل مع مدير النظام لإعادة تعيين الرقم السري بأمان.'
            : 'بوابة إرسال رموز التحقق الآلية عبر واتساب/SMS غير مفعّلة حالياً على الخادم. يرجى تسجيل الدخول بحساب جوجل أو التواصل مع مدير النظام لإعادة تعيين الرقم السري بأمان.',
      };
    }

    await db.insert(pinResetOtps).values({
      challengeId,
      appUserId: userRow.appUserId,
      civilId: userRow.civilId,
      whatsappPhone: toDigits ? `+${toDigits}` : normalizeEmailForMatch(userRow.email),
      otpHash,
      purpose,
      channel,
      deliveryStatus: deliveryMode,
      attempts: 0,
      isConsumed: false,
      expiresAt,
    });

    const mappedProfile = mapRowToUserProfile(userRow);

    return {
      ok: true,
      challengeId,
      sentAutomatically: true,
      deliveryMode,
      maskedPhone: maskPhoneForDisplay(userRow.phone),
      maskedEmail: maskEmailForDisplay(userRow.email),
      expiresInSeconds,
      userSummary: {
        id: mappedProfile.id,
        name: mappedProfile.name,
        civilId: mappedProfile.civilId,
        jobTitle: mappedProfile.jobTitle,
        avatarColor: mappedProfile.avatarColor || 'bg-emerald-600',
      },
    };
  } catch (error) {
    console.error('Database createPinResetOtpChallenge failed:', error);
    throw new Error('تعذر إصدار رمز التحقق حالياً. يرجى المحاولة مرة أخرى.', {
      cause: error,
    });
  }
}

export async function verifyPinResetOtpChallenge(params: {
  challengeId: string;
  otpCode: string;
}): Promise<{
  ok: boolean;
  statusCode?: number;
  error?: string;
  remainingAttempts?: number;
  purpose?: 'forgot_pin' | 'login_2fa';
  resetToken?: string;
  user?: UserProfile;
}> {
  try {
    const cleanChallengeId = (params.challengeId || '').trim();
    const cleanCode = (params.otpCode || '').replace(/\D/g, '').trim();

    if (!cleanChallengeId || cleanCode.length !== 6) {
      return {
        ok: false,
        statusCode: 400,
        error: 'يرجى إدخال رمز التحقق المكون من 6 أرقام كاملاً.',
      };
    }

    const rows = await db
      .select()
      .from(pinResetOtps)
      .where(eq(pinResetOtps.challengeId, cleanChallengeId));

    if (rows.length === 0) {
      return {
        ok: false,
        statusCode: 404,
        error: 'جلسة التحقق غير صالحة أو انتهت صلاحيتها. يرجى طلب رمز تحقق جديد.',
      };
    }

    const challenge = rows[0];

    if (challenge.isConsumed) {
      return {
        ok: false,
        statusCode: 400,
        error: 'تم استخدام رمز التحقق هذا مسبقاً. يرجى طلب رمز جديد إذا لزم الأمر.',
      };
    }

    if (challenge.expiresAt.getTime() < Date.now()) {
      await db
        .update(pinResetOtps)
        .set({ isConsumed: true })
        .where(eq(pinResetOtps.id, challenge.id));
      return {
        ok: false,
        statusCode: 400,
        error: 'انتهت صلاحية رمز التحقق (5 دقائق). يرجى الضغط على إعادة إرسال رمز جديد.',
      };
    }

    if (challenge.attempts >= 5) {
      await db
        .update(pinResetOtps)
        .set({ isConsumed: true })
        .where(eq(pinResetOtps.id, challenge.id));
      return {
        ok: false,
        statusCode: 429,
        error: 'تم تجاوز الحد الأقصى لمحاولات إدخال الرمز. يرجى طلب رمز تحقق جديد.',
      };
    }

    const candidateHash = hashOtpCode(challenge.challengeId, cleanCode);
    const expectedBuf = Buffer.from(challenge.otpHash, 'hex');
    const candidateBuf = Buffer.from(candidateHash, 'hex');
    const isMatch =
      expectedBuf.length === candidateBuf.length &&
      crypto.timingSafeEqual(expectedBuf, candidateBuf);

    if (!isMatch) {
      const nextAttempts = challenge.attempts + 1;
      const remaining = Math.max(0, 5 - nextAttempts);
      await db
        .update(pinResetOtps)
        .set({
          attempts: nextAttempts,
          isConsumed: nextAttempts >= 5,
        })
        .where(eq(pinResetOtps.id, challenge.id));

      return {
        ok: false,
        statusCode: 400,
        remainingAttempts: remaining,
        error:
          remaining > 0
            ? `رمز التحقق غير صحيح. المحاولات المتبقية: ${remaining}`
            : 'تم استنفاد محاولات التحقق لهذا الرمز. يرجى طلب رمز تحقق جديد.',
      };
    }

    const purpose = (challenge.purpose as 'forgot_pin' | 'login_2fa') || 'forgot_pin';

    if (purpose === 'login_2fa') {
      await db
        .update(pinResetOtps)
        .set({ isConsumed: true })
        .where(eq(pinResetOtps.id, challenge.id));

      const userRows = await db
        .select()
        .from(users)
        .where(eq(users.appUserId, challenge.appUserId));

      if (userRows.length === 0) {
        return {
          ok: false,
          statusCode: 404,
          error: 'تعذر العثور على ملف الموظف المرتبط بهذا الرمز.',
        };
      }

      return {
        ok: true,
        purpose: 'login_2fa',
        user: mapRowToUserProfile(userRows[0]),
      };
    }

    // Purpose is 'forgot_pin' -> issue single-use reset token
    const resetToken = crypto.randomUUID();
    await db
      .update(pinResetOtps)
      .set({ verifiedResetToken: resetToken })
      .where(eq(pinResetOtps.id, challenge.id));

    return {
      ok: true,
      purpose: 'forgot_pin',
      resetToken,
    };
  } catch (error) {
    console.error('Database verifyPinResetOtpChallenge failed:', error);
    throw new Error('تعذر التحقق من الرمز حالياً. يرجى المحاولة مرة أخرى.', { cause: error });
  }
}

export async function completePinResetWithToken(params: {
  challengeId: string;
  resetToken: string;
  newPin: string;
}): Promise<{
  ok: boolean;
  statusCode?: number;
  error?: string;
  user?: UserProfile;
}> {
  try {
    const cleanChallengeId = (params.challengeId || '').trim();
    const cleanResetToken = (params.resetToken || '').trim();
    const cleanNewPin = (params.newPin || '').trim();

    if (!cleanNewPin || cleanNewPin.length < 4) {
      return {
        ok: false,
        statusCode: 400,
        error: 'يجب أن يتكون الرقم السري الجديد (PIN) من 4 خانات أو أرقام على الأقل.',
      };
    }

    if (!cleanChallengeId || !cleanResetToken) {
      return {
        ok: false,
        statusCode: 400,
        error: 'تصريح استعادة الرقم السري غير مكتمل. يرجى إعادة التحقق عبر البريد الإلكتروني أو القناة المختارة.',
      };
    }

    const rows = await db
      .select()
      .from(pinResetOtps)
      .where(eq(pinResetOtps.challengeId, cleanChallengeId));

    if (rows.length === 0) {
      return {
        ok: false,
        statusCode: 404,
        error: 'جلسة الاستعادة غير موجودة. يرجى إعادة طلب الرمز.',
      };
    }

    const challenge = rows[0];
    const storedTokenBuf = challenge.verifiedResetToken
      ? Buffer.from(challenge.verifiedResetToken, 'utf8')
      : null;
    const candidateTokenBuf = Buffer.from(cleanResetToken, 'utf8');
    const resetTokenMatches = Boolean(
      storedTokenBuf &&
        storedTokenBuf.length === candidateTokenBuf.length &&
        crypto.timingSafeEqual(storedTokenBuf, candidateTokenBuf)
    );
    if (
      challenge.isConsumed ||
      challenge.purpose !== 'forgot_pin' ||
      !resetTokenMatches
    ) {
      return {
        ok: false,
        statusCode: 403,
        error: 'انتهت صلاحية تصريح التحديث أو تم استخدامه مسبقاً. يرجى طلب رمز تحقق جديد.',
      };
    }

    // Allow 10 minutes after challenge creation to finish typing new PIN
    if (Date.now() > challenge.expiresAt.getTime() + 5 * 60 * 1000) {
      await db
        .update(pinResetOtps)
        .set({ isConsumed: true, verifiedResetToken: null })
        .where(eq(pinResetOtps.id, challenge.id));
      return {
        ok: false,
        statusCode: 400,
        error: 'انتهت المهلة الزمنية لتعيين الرقم السري الجديد. يرجى إعادة المحاولة.',
      };
    }

    // Consume OTP session first (single-use)
    await db
      .update(pinResetOtps)
      .set({ isConsumed: true, verifiedResetToken: null })
      .where(eq(pinResetOtps.id, challenge.id));

    // Persist new PIN in Cloud SQL PostgreSQL users table
    const updatedUserRows = await db
      .update(users)
      .set({
        pin: hashPinSecret(cleanNewPin),
        updatedAt: new Date(),
      })
      .where(eq(users.appUserId, challenge.appUserId))
      .returning();

    if (updatedUserRows.length === 0) {
      return {
        ok: false,
        statusCode: 404,
        error: 'تعذر العثور على حساب الموظف لتحديث الرقم السري.',
      };
    }

    return {
      ok: true,
      user: mapRowToUserProfile(updatedUserRows[0]),
    };
  } catch (error) {
    console.error('Database completePinResetWithToken failed:', error);
    throw new Error('تعذر حفظ الرقم السري الجديد في قاعدة البيانات حالياً.', { cause: error });
  }
}

function parseSectionUsageMap(raw: string | null | undefined): Record<string, number> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const count = Number(v);
      if (k && Number.isFinite(count) && count > 0) {
        out[k] = Math.floor(count);
      }
    }
    return out;
  } catch {
    return {};
  }
}

function getKuwaitDateKey(dateInput: Date): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kuwait',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dateInput);
  } catch {
    return dateInput.toISOString().slice(0, 10);
  }
}

export async function recordDbUserActivity(params: {
  firebaseUid?: string;
  appUserId?: string;
  civilId?: string;
  eventType: AppActivityEventType;
  section?: string;
  loginMethod?: string;
  deviceSummary?: string;
  details?: string;
}): Promise<{ ok: boolean; recorded?: boolean; error?: string }> {
  try {
    await ensureRootAdminSeeded();

    let matchedRow: typeof users.$inferSelect | undefined;
    const targetAppUserId = String(params.appUserId || '').trim();
    const targetCivil = normalizeKuwaitCivilId(params.civilId || '');
    const targetUid = String(params.firebaseUid || '').trim();
    const cleanSection = params.section ? String(params.section).trim().slice(0, 48) : undefined;
    const cleanMethod = params.loginMethod
      ? String(params.loginMethod).trim().slice(0, 40)
      : undefined;
    const cleanDevice = params.deviceSummary
      ? String(params.deviceSummary).trim().slice(0, 120)
      : undefined;
    const cleanDetails = params.details ? String(params.details).trim().slice(0, 220) : undefined;
    const now = new Date();

    // Support tracking public/guest viewers (المشاهدين غير المسجلين) cleanly in user_activity_logs
    const isPublicVisitorId = /^(?:visitor|viewer)_[a-zA-Z0-9_-]{6,48}$/.test(targetAppUserId);
    if (!targetUid && !targetCivil && isPublicVisitorId) {
      const viewerEventType: AppActivityEventType =
        params.eventType === 'viewer_section' ? 'viewer_section' : 'viewer_visit';

      const latestViewerEvents = await db
        .select()
        .from(userActivityLogs)
        .where(eq(userActivityLogs.appUserId, targetAppUserId))
        .orderBy(desc(userActivityLogs.occurredAt))
        .limit(1);

      const lastViewerEv = latestViewerEvents[0];
      const msSinceLastViewer = lastViewerEv
        ? now.getTime() - new Date(lastViewerEv.occurredAt).getTime()
        : Number.POSITIVE_INFINITY;

      const isDuplicateViewerBurst =
        lastViewerEv &&
        lastViewerEv.section === (cleanSection || 'home') &&
        msSinceLastViewer < 20_000;

      if (isDuplicateViewerBurst) {
        return { ok: true, recorded: false };
      }

      const eventId = `vis_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      await db.insert(userActivityLogs).values({
        eventId,
        appUserId: targetAppUserId,
        userName: 'مشاهد / زائر',
        civilId: null,
        eventType: viewerEventType,
        section: cleanSection || 'home',
        loginMethod: 'public_viewer',
        deviceSummary: cleanDevice || null,
        details: cleanDetails || 'مشاهدة وتصفح التطبيق',
        occurredAt: now,
      });

      return { ok: true, recorded: true };
    }

    if (targetUid) {
      const byUid = await db.select().from(users).where(eq(users.uid, targetUid));
      matchedRow = byUid[0];
    }
    if (!matchedRow && targetAppUserId) {
      const byAppId = await db.select().from(users).where(eq(users.appUserId, targetAppUserId));
      matchedRow = byAppId[0];
    }
    if (!matchedRow && targetCivil) {
      const byCivil = await db.select().from(users).where(eq(users.civilId, targetCivil));
      matchedRow = byCivil[0];
    }

    if (!matchedRow) {
      return { ok: false, error: 'تعذر العثور على سجل المستخدم لتوثيق النشاط.' };
    }

    const allowedEvents: AppActivityEventType[] = [
      'login',
      'section_visit',
      'session_restore',
      'register',
      'viewer_visit',
      'viewer_section',
    ];
    const eventType: AppActivityEventType = allowedEvents.includes(params.eventType)
      ? params.eventType
      : 'section_visit';

    const latestUserEvents = await db
      .select()
      .from(userActivityLogs)
      .where(eq(userActivityLogs.appUserId, matchedRow.appUserId))
      .orderBy(desc(userActivityLogs.occurredAt))
      .limit(1);

    const lastEvent = latestUserEvents[0];
    const msSinceLast = lastEvent
      ? now.getTime() - new Date(lastEvent.occurredAt).getTime()
      : Number.POSITIVE_INFINITY;

    const existingSectionUsage = parseSectionUsageMap(matchedRow.sectionUsageJson);
    let nextLoginCount = matchedRow.loginCount ?? 0;
    let nextLastLoginAt = matchedRow.lastLoginAt;
    let nextLastLoginMethod = matchedRow.lastLoginMethod;
    let nextLastSection = matchedRow.lastSection;
    let shouldInsertLogRow = true;

    if (eventType === 'login' || eventType === 'register') {
      const isDuplicateLoginBurst =
        lastEvent &&
        (lastEvent.eventType === 'login' || lastEvent.eventType === 'register') &&
        msSinceLast < 15_000;

      if (!isDuplicateLoginBurst) {
        nextLoginCount += 1;
        nextLastLoginAt = now;
        if (cleanMethod) {
          nextLastLoginMethod = cleanMethod;
        }
        if (cleanSection) {
          nextLastSection = cleanSection;
          existingSectionUsage[cleanSection] = (existingSectionUsage[cleanSection] || 0) + 1;
        }
      } else {
        shouldInsertLogRow = false;
      }
    } else if (eventType === 'session_restore') {
      const hasRecentSession =
        matchedRow.lastActiveAt &&
        now.getTime() - new Date(matchedRow.lastActiveAt).getTime() < 10 * 60_000;

      if (!hasRecentSession) {
        nextLoginCount += 1;
        nextLastLoginAt = now;
        nextLastLoginMethod = cleanMethod || matchedRow.lastLoginMethod || 'session_restore';
        if (cleanSection) {
          nextLastSection = cleanSection;
          existingSectionUsage[cleanSection] = (existingSectionUsage[cleanSection] || 0) + 1;
        }
      } else {
        shouldInsertLogRow = false;
      }
    } else if (eventType === 'section_visit') {
      const isDuplicateSectionBurst =
        lastEvent &&
        lastEvent.eventType === 'section_visit' &&
        lastEvent.section === cleanSection &&
        msSinceLast < 20_000;

      if (cleanSection) {
        nextLastSection = cleanSection;
        if (!isDuplicateSectionBurst) {
          existingSectionUsage[cleanSection] = (existingSectionUsage[cleanSection] || 0) + 1;
        } else {
          shouldInsertLogRow = false;
        }
      } else {
        shouldInsertLogRow = false;
      }
    }

    await db
      .update(users)
      .set({
        loginCount: nextLoginCount,
        lastLoginAt: nextLastLoginAt,
        lastActiveAt: now,
        lastLoginMethod: nextLastLoginMethod,
        lastSection: nextLastSection,
        sectionUsageJson: JSON.stringify(existingSectionUsage),
        lastDeviceSummary: cleanDevice || matchedRow.lastDeviceSummary,
        updatedAt: now,
      })
      .where(eq(users.id, matchedRow.id));

    if (shouldInsertLogRow) {
      const eventId = `act_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      await db.insert(userActivityLogs).values({
        eventId,
        appUserId: matchedRow.appUserId,
        userName: matchedRow.name,
        civilId: normalizeKuwaitCivilId(matchedRow.civilId) || matchedRow.civilId,
        eventType,
        section: cleanSection || null,
        loginMethod: cleanMethod || nextLastLoginMethod || null,
        deviceSummary: cleanDevice || matchedRow.lastDeviceSummary || null,
        details: cleanDetails || null,
        occurredAt: now,
      });
    }

    return { ok: true, recorded: shouldInsertLogRow };
  } catch (error) {
    console.error('Database recordDbUserActivity failed:', error);
    return { ok: false, error: 'تعذر تسجيل نشاط المستخدم حالياً.' };
  }
}

function computeStatsFromDbRows(
  rows: (typeof users.$inferSelect)[],
  activityRows: (typeof userActivityLogs.$inferSelect)[] = [],
  legacyActivityHints?: Map<string, { lastIso?: string; itemsCount: number }>
): AppUserAdminAnalytics {
  const mapped = rows.map((row) => ({
    row,
    profile: mapRowToUserProfile(row),
  }));

  const totalUsers = mapped.length;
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
  const globalSectionCounts = new Map<string, number>();

  const now = new Date();
  const todayKey = getKuwaitDateKey(now);
  const sevenDaysAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  const userEntries = mapped.map(({ row, profile }) => {
    if (profile.role === 'admin') {
      adminCount += 1;
    } else {
      employeeCount += 1;
    }
    if (profile.isAuthorizedByAdmin) {
      authorizedCount += 1;
    }
    const hasGoogleLinked = Boolean(profile.firebaseUid || !row.uid.startsWith('civil:'));
    if (hasGoogleLinked) {
      googleLinkedCount += 1;
    }
    if (profile.hasFaceIdEnabled) {
      faceIdEnabledCount += 1;
    }
    const dept = (profile.department || '').trim() || 'غير محدد';
    deptCounts.set(dept, (deptCounts.get(dept) || 0) + 1);

    const sectionUsage = parseSectionUsageMap(row.sectionUsageJson);
    let userSectionTotal = 0;
    for (const [sec, cnt] of Object.entries(sectionUsage)) {
      userSectionTotal += cnt;
      globalSectionCounts.set(sec, (globalSectionCounts.get(sec) || 0) + cnt);
    }
    totalSectionVisits += userSectionTotal;

    const topSections = Object.entries(sectionUsage)
      .map(([section, count]) => ({ section, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    const hint = legacyActivityHints?.get(profile.id);
    const rawLoginCount = row.loginCount ?? 0;
    const effectiveLoginCount =
      rawLoginCount > 0 ? rawLoginCount : hint && hint.itemsCount > 0 ? 1 : 0;
    totalLoginSessions += effectiveLoginCount;

    const candidateActiveDates: number[] = [];
    if (row.lastActiveAt) candidateActiveDates.push(new Date(row.lastActiveAt).getTime());
    if (row.lastLoginAt) candidateActiveDates.push(new Date(row.lastLoginAt).getTime());
    if (row.lastFaceIdAuthAt) {
      const parsed = Date.parse(row.lastFaceIdAuthAt);
      if (Number.isFinite(parsed)) candidateActiveDates.push(parsed);
    }
    if (hint?.lastIso) {
      const parsed = Date.parse(hint.lastIso);
      if (Number.isFinite(parsed)) candidateActiveDates.push(parsed);
    }

    const latestActiveMs =
      candidateActiveDates.length > 0 ? Math.max(...candidateActiveDates) : 0;
    const lastActiveIso = latestActiveMs > 0 ? new Date(latestActiveMs).toISOString() : undefined;
    const lastLoginIso = row.lastLoginAt ? new Date(row.lastLoginAt).toISOString() : lastActiveIso;

    if (latestActiveMs > 0) {
      if (getKuwaitDateKey(new Date(latestActiveMs)) === todayKey) {
        activeTodayCount += 1;
      }
      if (latestActiveMs >= sevenDaysAgoMs) {
        activeLast7DaysCount += 1;
      }
    }

    const entry: AppUserRecentEntry = {
      id: profile.id,
      name: profile.name,
      civilId: profile.civilId,
      phone: profile.phone,
      email: profile.email,
      jobTitle: profile.jobTitle,
      department: dept,
      workplace: profile.workplace,
      zone: profile.zone,
      role: profile.role === 'admin' ? 'admin' : 'employee',
      isAuthorizedByAdmin: Boolean(profile.isAuthorizedByAdmin),
      hasGoogleLinked,
      hasFaceIdEnabled: Boolean(profile.hasFaceIdEnabled),
      joinDate: profile.joinDate,
      createdAtIso: row.createdAt ? row.createdAt.toISOString() : undefined,
      avatarColor: profile.avatarColor || 'bg-emerald-600',
      loginCount: effectiveLoginCount,
      lastLoginAt: lastLoginIso,
      lastActiveAt: lastActiveIso,
      lastLoginMethod:
        row.lastLoginMethod ||
        (hasGoogleLinked ? 'google' : profile.hasFaceIdEnabled ? 'face_id' : undefined),
      lastSection: row.lastSection || topSections[0]?.section || undefined,
      sectionUsage,
      topSections,
      lastDeviceSummary: row.lastDeviceSummary || undefined,
    };

    return {
      entry,
      sortTime:
        latestActiveMs ||
        (row.createdAt ? new Date(row.createdAt).getTime() : Date.parse(profile.joinDate) || 0),
      rowId: row.id,
    };
  });

  const byDepartment: AppDepartmentStat[] = Array.from(deptCounts.entries())
    .map(([department, count]) => ({
      department,
      count,
      percentage: totalUsers > 0 ? Math.round((count / totalUsers) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department, 'ar'));

  const topAppSections: AppSectionUsageStat[] = Array.from(globalSectionCounts.entries())
    .map(([section, visits]) => ({
      section,
      visits,
      percentage: totalSectionVisits > 0 ? Math.round((visits / totalSectionVisits) * 100) : 0,
    }))
    .sort((a, b) => b.visits - a.visits);

  const recentUsers: AppUserRecentEntry[] = userEntries
    .sort((a, b) => {
      if (b.sortTime !== a.sortTime) return b.sortTime - a.sortTime;
      return b.rowId - a.rowId;
    })
    .map((item) => item.entry);

  const recentActivities: AppActivityEventEntry[] = activityRows.map((act) => ({
    id: act.eventId,
    appUserId: act.appUserId,
    userName: act.userName,
    civilId: act.civilId || undefined,
    eventType: (act.eventType as AppActivityEventType) || 'section_visit',
    section: act.section || undefined,
    loginMethod: act.loginMethod || undefined,
    deviceSummary: act.deviceSummary || undefined,
    details: act.details || undefined,
    occurredAt: new Date(act.occurredAt).toISOString(),
  }));

  // Aggregate complete viewers list (anonymous public viewers + registered active viewers)
  const fifteenMinsAgoMs = now.getTime() - 15 * 60 * 1000;
  const userById = new Map<string, AppUserRecentEntry>();
  for (const u of recentUsers) {
    userById.set(u.id, u);
  }

  interface ViewerBucket {
    visitorId: string;
    viewerType: 'guest' | 'registered';
    label: string;
    civilId?: string;
    role?: 'admin' | 'employee';
    firstSeenMs: number;
    lastSeenMs: number;
    totalViews: number;
    lastSection?: string;
    sections: Map<string, number>;
    deviceSummary?: string;
  }

  const viewerBuckets = new Map<string, ViewerBucket>();
  let guestTotalViews = 0;

  // Process oldest to newest so firstSeenMs & lastSeenMs are exact
  const chronologicalActivities = [...activityRows].sort(
    (a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime()
  );

  for (const act of chronologicalActivities) {
    const ts = new Date(act.occurredAt).getTime();
    if (!Number.isFinite(ts)) continue;
    const isGuest =
      act.appUserId.startsWith('visitor_') ||
      act.appUserId.startsWith('viewer_') ||
      act.eventType === 'viewer_visit' ||
      act.eventType === 'viewer_section';

    const regUser = !isGuest ? userById.get(act.appUserId) : undefined;
    let bucket = viewerBuckets.get(act.appUserId);
    if (!bucket) {
      bucket = {
        visitorId: act.appUserId,
        viewerType: isGuest ? 'guest' : 'registered',
        label: isGuest ? 'مشاهد / زائر' : regUser?.name || act.userName || 'مستخدم مسجل',
        civilId: isGuest ? undefined : regUser?.civilId || act.civilId || undefined,
        role: regUser?.role,
        firstSeenMs: ts,
        lastSeenMs: ts,
        totalViews: 0,
        lastSection: act.section || undefined,
        sections: new Map<string, number>(),
        deviceSummary: act.deviceSummary || regUser?.lastDeviceSummary || undefined,
      };
      viewerBuckets.set(act.appUserId, bucket);
    }

    bucket.totalViews += 1;
    if (ts < bucket.firstSeenMs) bucket.firstSeenMs = ts;
    if (ts >= bucket.lastSeenMs) {
      bucket.lastSeenMs = ts;
      if (act.section) bucket.lastSection = act.section;
      if (act.deviceSummary) bucket.deviceSummary = act.deviceSummary;
    }
    if (act.section) {
      bucket.sections.set(act.section, (bucket.sections.get(act.section) || 0) + 1);
      if (isGuest) {
        globalSectionCounts.set(act.section, (globalSectionCounts.get(act.section) || 0) + 1);
      }
    }
    if (isGuest) {
      guestTotalViews += 1;
    }
  }

  // Also ensure any registered user with lastActiveAt appears in viewers list even if activity rows aged out
  for (const reg of recentUsers) {
    const activeIso = reg.lastActiveAt || reg.lastLoginAt;
    if (!activeIso || viewerBuckets.has(reg.id)) continue;
    const ts = Date.parse(activeIso);
    if (!Number.isFinite(ts)) continue;
    const secMap = new Map<string, number>();
    for (const [k, v] of Object.entries(reg.sectionUsage || {})) {
      secMap.set(k, v);
    }
    viewerBuckets.set(reg.id, {
      visitorId: reg.id,
      viewerType: 'registered',
      label: reg.name,
      civilId: reg.civilId,
      role: reg.role,
      firstSeenMs: Date.parse(reg.createdAtIso || reg.joinDate) || ts,
      lastSeenMs: ts,
      totalViews: Math.max(1, reg.loginCount || 0),
      lastSection: reg.lastSection,
      sections: secMap,
      deviceSummary: reg.lastDeviceSummary,
    });
  }

  // Assign clean sequential Arabic labels to guest viewers (e.g. "زائر مشاهد #1")
  const sortedBuckets = Array.from(viewerBuckets.values()).sort(
    (a, b) => b.lastSeenMs - a.lastSeenMs
  );
  let guestNumber = 0;
  let onlineNowCount = 0;
  let guestViewersCount = 0;
  let guestViewsTodayCount = 0;

  const viewers = sortedBuckets.map((b) => {
    const isOnlineNow = b.lastSeenMs >= fifteenMinsAgoMs;
    if (isOnlineNow) onlineNowCount += 1;
    let displayLabel = b.label;
    if (b.viewerType === 'guest') {
      guestViewersCount += 1;
      guestNumber += 1;
      displayLabel = `زائر مشاهد #${guestNumber}`;
      if (getKuwaitDateKey(new Date(b.lastSeenMs)) === todayKey) {
        guestViewsTodayCount += 1;
      }
    }
    const visitedSections = Array.from(b.sections.entries())
      .map(([section, count]) => ({ section, count }))
      .sort((a, b2) => b2.count - a.count)
      .slice(0, 4);

    return {
      visitorId: b.visitorId,
      label: displayLabel,
      viewerType: b.viewerType,
      civilId: b.civilId,
      role: b.role,
      firstSeenAt: new Date(b.firstSeenMs).toISOString(),
      lastSeenAt: new Date(b.lastSeenMs).toISOString(),
      totalViews: b.totalViews,
      lastSection: b.lastSection || visitedSections[0]?.section,
      visitedSections,
      deviceSummary: b.deviceSummary,
      isOnlineNow,
    };
  });

  const combinedTotalSectionVisits = totalSectionVisits + guestTotalViews;
  const mergedTopAppSections: AppSectionUsageStat[] = Array.from(globalSectionCounts.entries())
    .map(([section, visits]) => ({
      section,
      visits,
      percentage:
        combinedTotalSectionVisits > 0
          ? Math.round((visits / combinedTotalSectionVisits) * 100)
          : 0,
    }))
    .sort((a, b) => b.visits - a.visits);

  return {
    stats: {
      totalUsers,
      adminCount,
      employeeCount,
      authorizedCount,
      googleLinkedCount,
      faceIdEnabledCount,
      departmentsCount: byDepartment.length,
      byDepartment,
      activeTodayCount,
      activeLast7DaysCount,
      totalLoginSessions,
      totalSectionVisits: combinedTotalSectionVisits,
      topAppSections: mergedTopAppSections,
      source: 'database',
      updatedAt: now.toISOString(),
    },
    recentUsers,
    recentActivities: recentActivities.slice(0, 300),
    viewerSummary: {
      onlineNowCount,
      guestViewersCount,
      guestViewsTodayCount,
      registeredViewersTodayCount: activeTodayCount,
      totalPageViews: combinedTotalSectionVisits + totalLoginSessions,
    },
    viewers,
  };
}

export async function getDbPublicUserStats(): Promise<AppUserStatsSummary> {
  try {
    await ensureRootAdminSeeded();
    const rows = await db.select().from(users);
    return computeStatsFromDbRows(rows).stats;
  } catch (error) {
    console.error('Database getDbPublicUserStats failed:', error);
    throw new Error('تعذر احتساب عدد المستخدمين من قاعدة البيانات حالياً.', { cause: error });
  }
}

export async function getDbAdminUserAnalytics(
  caller?: string | { uid?: string; verifiedAppUserId?: string; civilId?: string; pin?: string }
): Promise<{
  authorized: boolean;
  analytics?: AppUserAdminAnalytics;
}> {
  try {
    await ensureRootAdminSeeded();
    const rows = await db.select().from(users);

    const callerUid = typeof caller === 'string' ? caller : caller?.uid;
    const callerVerifiedAppUserId =
      typeof caller === 'object' && caller?.verifiedAppUserId
        ? caller.verifiedAppUserId.trim()
        : '';
    const callerCivilId =
      typeof caller === 'object' && caller?.civilId
        ? normalizeKuwaitCivilId(caller.civilId)
        : '';
    const callerPin = typeof caller === 'object' && caller?.pin ? String(caller.pin).trim() : '';

    let authorizedCallerRow: typeof users.$inferSelect | undefined;

    if (callerUid) {
      authorizedCallerRow = rows.find((r) => r.uid === callerUid);
    } else if (callerVerifiedAppUserId) {
      authorizedCallerRow = rows.find((r) => r.appUserId === callerVerifiedAppUserId);
    } else if (callerCivilId && callerPin) {
      authorizedCallerRow = rows.find(
        (r) =>
          normalizeKuwaitCivilId(r.civilId) === callerCivilId &&
          verifyPinSecret(callerPin, r.pin)
      );
    }

    if (!authorizedCallerRow) {
      return { authorized: false };
    }

    const callerProfile = mapRowToUserProfile(authorizedCallerRow);
    const canView =
      callerProfile.role === 'admin' ||
      Boolean(callerProfile.isAuthorizedByAdmin) ||
      isPermanentRootAdmin({
        appUserId: callerProfile.id,
        civilId: callerProfile.civilId,
        name: callerProfile.name,
        email: callerProfile.email,
      });

    if (!canView) {
      return { authorized: false };
    }

    const [activityRows, presenceRows, taskRows, teacherTaskRows, achievementRows, chatRows, ticketRows] =
      await Promise.all([
        db.select().from(userActivityLogs).orderBy(desc(userActivityLogs.occurredAt)).limit(1000),
        db
          .select({ appUserId: presenceLogs.appUserId, ts: presenceLogs.punchTimestamp })
          .from(presenceLogs),
        db
          .select({ appUserId: tasks.appUserId, ts: tasks.taskCreatedAt })
          .from(tasks),
        db
          .select({ appUserId: teacherTasks.appUserId, ts: teacherTasks.taskCreatedAt })
          .from(teacherTasks),
        db
          .select({ appUserId: achievements.appUserId, ts: achievements.achievementCreatedAt })
          .from(achievements),
        db
          .select({ appUserId: aiChatSessions.appUserId, ts: aiChatSessions.sessionUpdatedAt })
          .from(aiChatSessions),
        db
          .select({ appUserId: aiSupportTickets.appUserId, ts: aiSupportTickets.ticketCreatedAt })
          .from(aiSupportTickets),
      ]);

    const legacyHints = new Map<string, { lastIso?: string; itemsCount: number }>();
    const bumpHint = (appUserId: string, ts?: string | null) => {
      if (!appUserId) return;
      const prev = legacyHints.get(appUserId) || { itemsCount: 0 };
      prev.itemsCount += 1;
      if (ts) {
        const parsed = Date.parse(ts);
        const prevMs = prev.lastIso ? Date.parse(prev.lastIso) : 0;
        if (Number.isFinite(parsed) && parsed > prevMs) {
          prev.lastIso = new Date(parsed).toISOString();
        }
      }
      legacyHints.set(appUserId, prev);
    };

    for (const r of presenceRows) bumpHint(r.appUserId, r.ts);
    for (const r of taskRows) bumpHint(r.appUserId, r.ts);
    for (const r of teacherTaskRows) bumpHint(r.appUserId, r.ts);
    for (const r of achievementRows) bumpHint(r.appUserId, r.ts);
    for (const r of chatRows) bumpHint(r.appUserId, r.ts);
    for (const r of ticketRows) bumpHint(r.appUserId, r.ts);

    const computed = computeStatsFromDbRows(rows, activityRows, legacyHints);
    return {
      authorized: true,
      analytics: computed,
    };
  } catch (error) {
    console.error('Database getDbAdminUserAnalytics failed:', error);
    throw new Error('تعذر استرجاع إحصائيات المستخدمين التفصيلية حالياً.', { cause: error });
  }
}

function maskKuwaitCivilIdForDirectory(rawCivilId: string): string {
  const digits = normalizeKuwaitCivilId(rawCivilId);
  if (!digits || digits.length < 4) return '••••••••';
  return `${'•'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

export async function getDbEmployeeDirectory(
  actor: ResolvedDualAuthActor
): Promise<EmployeeDirectoryResponse> {
  await ensureRootAdminSeeded();
  const rows = await db.select().from(users);

  const isSupervisor =
    actor.canManageUsers ||
    actor.canManageDataAcrossUsers ||
    actor.profile.role === 'admin' ||
    Boolean(actor.profile.isAuthorizedByAdmin);

  const activeRows = rows
    .filter((r) => !isRevokedDemoCivilId(r.civilId))
    .sort((a, b) => {
      // Sort admins/supervisors first, then Arabic alphabetical by name
      const aRank = a.role === 'admin' ? 0 : a.isAuthorizedByAdmin ? 1 : 2;
      const bRank = b.role === 'admin' ? 0 : b.isAuthorizedByAdmin ? 1 : 2;
      if (aRank !== bRank) return aRank - bRank;
      return (a.name || '').localeCompare(b.name || '', 'ar');
    });

  let supervisorCount = 0;
  let employeeCount = 0;
  const deptSet = new Set<string>();

  const employees: EmployeeDirectoryItem[] = activeRows.map((row) => {
    const profile = mapRowToUserProfile(row);
    const isSelf = profile.id === actor.profile.id;
    const rowIsSupervisor =
      profile.role === 'admin' || Boolean(profile.isAuthorizedByAdmin);
    if (rowIsSupervisor) {
      supervisorCount += 1;
    } else {
      employeeCount += 1;
    }

    const deptClean = (profile.department || '').trim();
    if (deptClean) deptSet.add(deptClean);

    const canSeePrivateFields = isSupervisor || isSelf;
    const rawCivil = (profile.civilId || '').trim();

    return {
      id: profile.id,
      name: profile.name,
      civilId: canSeePrivateFields
        ? rawCivil
        : maskKuwaitCivilIdForDirectory(rawCivil),
      isCivilIdMasked: !canSeePrivateFields,
      employeeNumber: profile.employeeNumber || undefined,
      jobTitle: profile.jobTitle || 'موظف',
      department: deptClean || 'غير محدد',
      workplace: profile.workplace || undefined,
      zone: profile.zone || undefined,
      email: canSeePrivateFields ? profile.email || undefined : undefined,
      phone: canSeePrivateFields ? profile.phone || undefined : undefined,
      joinDate: profile.joinDate || '',
      role: profile.role === 'admin' ? 'admin' : 'employee',
      isAuthorizedByAdmin: Boolean(profile.isAuthorizedByAdmin),
      avatarColor: profile.avatarColor || 'bg-emerald-600',
      loginCount: isSupervisor ? row.loginCount ?? 0 : undefined,
      lastActiveAt: isSupervisor
        ? (row.lastActiveAt || row.lastLoginAt)?.toISOString()
        : undefined,
      isSelf,
    };
  });

  const departments = Array.from(deptSet).sort((a, b) => a.localeCompare(b, 'ar'));

  return {
    isSupervisor,
    totalCount: employees.length,
    supervisorCount,
    employeeCount,
    departments,
    employees,
    generatedAt: new Date().toISOString(),
  };
}

// =========================================================================
// Hybrid Backup Memory Snapshots (Cloud SQL Repository + Scoped Access)
// =========================================================================

export interface BackupCallerCredentials {
  uid?: string;
  verifiedAppUserId?: string;
  civilId?: string;
  pin?: string;
  appUserId?: string;
}

interface VerifiedBackupActor {
  profile: UserProfile;
  canFullSystem: boolean;
}

async function resolveVerifiedBackupActor(
  caller: BackupCallerCredentials
): Promise<VerifiedBackupActor | null> {
  await ensureRootAdminSeeded();
  const rows = await db.select().from(users);

  const callerUid = caller.uid?.trim();
  const callerVerifiedAppUserId = caller.verifiedAppUserId?.trim();
  const callerCivil = caller.civilId ? normalizeKuwaitCivilId(caller.civilId) : '';
  const callerPin = caller.pin ? String(caller.pin).trim() : '';
  const callerAppUserId = caller.appUserId?.trim();

  let matchedRow: typeof users.$inferSelect | undefined;
  if (callerUid) {
    matchedRow = rows.find((r) => r.uid === callerUid);
  }
  if (!matchedRow && callerVerifiedAppUserId) {
    matchedRow = rows.find((r) => r.appUserId === callerVerifiedAppUserId);
  }
  if (!matchedRow && callerCivil && callerPin) {
    matchedRow = rows.find(
      (r) =>
        normalizeKuwaitCivilId(r.civilId) === callerCivil &&
        verifyPinSecret(callerPin, r.pin)
    );
  }
  if (!matchedRow && callerAppUserId && callerPin) {
    matchedRow = rows.find(
      (r) => r.appUserId === callerAppUserId && verifyPinSecret(callerPin, r.pin)
    );
  }

  if (!matchedRow) return null;

  const profile = mapRowToUserProfile(matchedRow);
  const isRoot = isPermanentRootAdmin({
    appUserId: profile.id,
    civilId: profile.civilId,
    name: profile.name,
    email: profile.email,
  });
  const canFullSystem =
    isRoot ||
    profile.role === 'admin' ||
    Boolean(profile.isAuthorizedByAdmin && profile.permissions?.canExportBackup);

  return { profile, canFullSystem };
}

function parseBackupCountsSummary(raw: string | null | undefined): BackupCountsSummary {
  const fallback: BackupCountsSummary = {
    usersCount: 0,
    tasksCount: 0,
    teacherTasksCount: 0,
    achievementsCount: 0,
    presenceCount: 0,
    circularsCount: 0,
    schoolsCount: 0,
    aiSessionsCount: 0,
    supportTicketsCount: 0,
  };
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return { ...fallback, ...(typeof parsed === 'object' && parsed ? parsed : {}) };
  } catch {
    return fallback;
  }
}

function mapRowToBackupSnapshot(
  row: typeof backupSnapshots.$inferSelect,
  includePayload: boolean
): BackupSnapshot {
  let payload: BackupPayloadData | undefined;
  if (includePayload && row.payloadJson) {
    try {
      payload = JSON.parse(row.payloadJson) as BackupPayloadData;
    } catch {
      payload = undefined;
    }
  }
  return {
    id: row.snapshotId,
    ownerUserId: row.ownerAppUserId,
    ownerCivilId: row.ownerCivilId || undefined,
    ownerName: row.ownerName || undefined,
    scope: row.scope === 'full_system' ? 'full_system' : 'personal',
    trigger:
      row.trigger === 'auto' || row.trigger === 'pre_restore' ? row.trigger : 'manual',
    label: row.label,
    contentHash: row.contentHash,
    countsSummary: parseBackupCountsSummary(row.countsSummaryJson),
    sizeBytes: row.sizeBytes || 0,
    storageTarget: 'cloud',
    createdAt: row.snapshotCreatedAt,
    ...(payload ? { payload } : {}),
  };
}

export async function listDbBackupSnapshots(
  caller: BackupCallerCredentials
): Promise<{
  authorized: boolean;
  canFullSystem: boolean;
  snapshots: BackupSnapshot[];
}> {
  const actor = await resolveVerifiedBackupActor(caller);
  if (!actor) {
    return { authorized: false, canFullSystem: false, snapshots: [] };
  }

  const allRows = await db
    .select()
    .from(backupSnapshots)
    .orderBy(desc(backupSnapshots.snapshotCreatedAt))
    .limit(80);

  const visibleRows = allRows.filter((row) => {
    if (row.scope === 'full_system') {
      return actor.canFullSystem;
    }
    if (row.ownerAppUserId === actor.profile.id) return true;
    if (
      actor.profile.civilId &&
      row.ownerCivilId &&
      normalizeKuwaitCivilId(row.ownerCivilId) === normalizeKuwaitCivilId(actor.profile.civilId)
    ) {
      return true;
    }
    return false;
  });

  return {
    authorized: true,
    canFullSystem: actor.canFullSystem,
    snapshots: visibleRows.slice(0, 40).map((r) => mapRowToBackupSnapshot(r, false)),
  };
}

export async function createDbBackupSnapshot(
  caller: BackupCallerCredentials,
  input: {
    snapshotId?: string;
    scope: BackupScope;
    trigger: BackupTriggerType;
    label: string;
    contentHash: string;
    countsSummary: BackupCountsSummary;
    sizeBytes: number;
    payload: BackupPayloadData;
    createdAt?: string;
  }
): Promise<{
  authorized: boolean;
  forbiddenScope?: boolean;
  deduplicated?: boolean;
  snapshot?: BackupSnapshot;
}> {
  const actor = await resolveVerifiedBackupActor(caller);
  if (!actor) {
    return { authorized: false };
  }

  const requestedScope: BackupScope = input.scope === 'full_system' ? 'full_system' : 'personal';
  if (requestedScope === 'full_system' && !actor.canFullSystem) {
    return { authorized: true, forbiddenScope: true };
  }

  const normalizedOwnerCivil = actor.profile.civilId
    ? normalizeKuwaitCivilId(actor.profile.civilId)
    : undefined;

  // Deduplicate smart auto-save if latest snapshot for same owner + scope has identical hash
  if (input.trigger === 'auto' && input.contentHash) {
    const recentRows = await db
      .select()
      .from(backupSnapshots)
      .where(
        and(
          eq(backupSnapshots.ownerAppUserId, actor.profile.id),
          eq(backupSnapshots.scope, requestedScope)
        )
      )
      .orderBy(desc(backupSnapshots.snapshotCreatedAt))
      .limit(1);

    if (recentRows.length > 0 && recentRows[0].contentHash === input.contentHash) {
      return {
        authorized: true,
        deduplicated: true,
        snapshot: mapRowToBackupSnapshot(recentRows[0], false),
      };
    }
  }

  const snapshotId =
    input.snapshotId && input.snapshotId.trim()
      ? input.snapshotId.trim()
      : `bkp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const createdAt = input.createdAt || new Date().toISOString();
  const payloadStr = JSON.stringify(input.payload);
  const byteSize = input.sizeBytes > 0 ? input.sizeBytes : Buffer.byteLength(payloadStr, 'utf8');

  const existing = await db
    .select({ id: backupSnapshots.id })
    .from(backupSnapshots)
    .where(eq(backupSnapshots.snapshotId, snapshotId))
    .limit(1);

  if (existing.length > 0) {
    const [updated] = await db
      .update(backupSnapshots)
      .set({
        label: input.label,
        contentHash: input.contentHash,
        countsSummaryJson: JSON.stringify(input.countsSummary),
        sizeBytes: byteSize,
        payloadJson: payloadStr,
      })
      .where(eq(backupSnapshots.snapshotId, snapshotId))
      .returning();

    return {
      authorized: true,
      snapshot: mapRowToBackupSnapshot(updated, false),
    };
  }

  const [inserted] = await db
    .insert(backupSnapshots)
    .values({
      snapshotId,
      ownerAppUserId: actor.profile.id,
      ownerCivilId: normalizedOwnerCivil || null,
      ownerName: actor.profile.name,
      scope: requestedScope,
      trigger: input.trigger,
      label: input.label,
      contentHash: input.contentHash,
      countsSummaryJson: JSON.stringify(input.countsSummary),
      sizeBytes: byteSize,
      payloadJson: payloadStr,
      snapshotCreatedAt: createdAt,
    })
    .returning();

  // Keep at most 15 auto snapshots per user/scope in Cloud SQL
  if (input.trigger === 'auto') {
    const autoRows = await db
      .select({ id: backupSnapshots.id })
      .from(backupSnapshots)
      .where(
        and(
          eq(backupSnapshots.ownerAppUserId, actor.profile.id),
          eq(backupSnapshots.scope, requestedScope),
          eq(backupSnapshots.trigger, 'auto')
        )
      )
      .orderBy(desc(backupSnapshots.snapshotCreatedAt));

    if (autoRows.length > 15) {
      const toDeleteIds = autoRows.slice(15).map((r) => r.id);
      await db.delete(backupSnapshots).where(inArray(backupSnapshots.id, toDeleteIds));
    }
  }

  return {
    authorized: true,
    snapshot: mapRowToBackupSnapshot(inserted, false),
  };
}

export async function getDbBackupSnapshotById(
  caller: BackupCallerCredentials,
  snapshotId: string
): Promise<{
  authorized: boolean;
  found: boolean;
  forbidden?: boolean;
  snapshot?: BackupSnapshot;
}> {
  const actor = await resolveVerifiedBackupActor(caller);
  if (!actor) {
    return { authorized: false, found: false };
  }

  const [row] = await db
    .select()
    .from(backupSnapshots)
    .where(eq(backupSnapshots.snapshotId, snapshotId))
    .limit(1);

  if (!row) {
    return { authorized: true, found: false };
  }

  const isOwner =
    row.ownerAppUserId === actor.profile.id ||
    (Boolean(actor.profile.civilId) &&
      Boolean(row.ownerCivilId) &&
      normalizeKuwaitCivilId(row.ownerCivilId!) === normalizeKuwaitCivilId(actor.profile.civilId));

  if (row.scope === 'full_system') {
    if (!actor.canFullSystem) {
      return { authorized: true, found: true, forbidden: true };
    }
  } else if (!isOwner && !actor.canFullSystem) {
    return { authorized: true, found: true, forbidden: true };
  }

  return {
    authorized: true,
    found: true,
    snapshot: mapRowToBackupSnapshot(row, true),
  };
}

export async function deleteDbBackupSnapshot(
  caller: BackupCallerCredentials,
  snapshotId: string
): Promise<{
  authorized: boolean;
  found: boolean;
  forbidden?: boolean;
  deleted: boolean;
}> {
  const actor = await resolveVerifiedBackupActor(caller);
  if (!actor) {
    return { authorized: false, found: false, deleted: false };
  }

  const [row] = await db
    .select()
    .from(backupSnapshots)
    .where(eq(backupSnapshots.snapshotId, snapshotId))
    .limit(1);

  if (!row) {
    return { authorized: true, found: false, deleted: false };
  }

  const isOwner =
    row.ownerAppUserId === actor.profile.id ||
    (Boolean(actor.profile.civilId) &&
      Boolean(row.ownerCivilId) &&
      normalizeKuwaitCivilId(row.ownerCivilId!) === normalizeKuwaitCivilId(actor.profile.civilId));

  if (row.scope === 'full_system' && !actor.canFullSystem) {
    return { authorized: true, found: true, forbidden: true, deleted: false };
  }
  if (row.scope === 'personal' && !isOwner && !actor.canFullSystem) {
    return { authorized: true, found: true, forbidden: true, deleted: false };
  }

  await db.delete(backupSnapshots).where(eq(backupSnapshots.snapshotId, snapshotId));
  return { authorized: true, found: true, deleted: true };
}

// =========================================================================
// Dual-Auth Session Resolution (Firebase Google OR Verified Civil ID + PIN)
// & Cross-Device Comprehensive Snapshot Restoration
// =========================================================================

export interface DualAuthCallerInput {
  uid?: string;
  verifiedAppUserId?: string;
  civilId?: string;
  pin?: string;
  appUserId?: string;
}

export interface ResolvedDualAuthActor {
  uid: string;
  profile: UserProfile;
  canManageUsers: boolean;
  canManageDataAcrossUsers: boolean;
  viaGoogle: boolean;
}

export async function resolveDualAuthActor(
  caller: DualAuthCallerInput
): Promise<ResolvedDualAuthActor | null> {
  await ensureRootAdminSeeded();
  const rows = await db.select().from(users);

  const callerUid = caller.uid?.trim();
  const verifiedAppUserId = caller.verifiedAppUserId?.trim();
  const callerCivil = caller.civilId ? normalizeKuwaitCivilId(caller.civilId) : '';
  const callerPin = caller.pin ? String(caller.pin).trim() : '';
  const callerAppUserId = caller.appUserId?.trim();

  let matchedRow: typeof users.$inferSelect | undefined;
  let viaGoogle = false;

  if (callerUid) {
    matchedRow = rows.find((r) => r.uid === callerUid);
    if (matchedRow) viaGoogle = true;
  }
  if (!matchedRow && verifiedAppUserId) {
    matchedRow = rows.find(
      (r) => !isRevokedDemoCivilId(r.civilId) && r.appUserId === verifiedAppUserId
    );
  }
  if (!matchedRow && callerCivil && callerPin) {
    matchedRow = rows.find(
      (r) =>
        !isRevokedDemoCivilId(r.civilId) &&
        normalizeKuwaitCivilId(r.civilId) === callerCivil &&
        verifyPinSecret(callerPin, r.pin)
    );
  }
  if (!matchedRow && callerAppUserId && callerPin) {
    matchedRow = rows.find(
      (r) =>
        !isRevokedDemoCivilId(r.civilId) &&
        r.appUserId === callerAppUserId &&
        verifyPinSecret(callerPin, r.pin)
    );
  }

  if (!matchedRow) return null;

  const profile = mapRowToUserProfile(matchedRow);
  const isRoot = isPermanentRootAdmin({
    appUserId: profile.id,
    civilId: profile.civilId,
    name: profile.name,
    email: profile.email,
  });
  const canManageDataAcrossUsers =
    isRoot || (profile.role === 'admin' && Boolean(profile.isAuthorizedByAdmin));
  const canManageUsers =
    canManageDataAcrossUsers ||
    Boolean(profile.isAuthorizedByAdmin && profile.permissions?.canManageUsers);

  return {
    uid: matchedRow.uid,
    profile,
    canManageUsers,
    canManageDataAcrossUsers,
    viaGoogle,
  };
}

// =========================================================================
// Cloud SQL Circulars, Schools Directory & Mutual App Notifications CRUD
// =========================================================================

function parseStringArrayJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function mapRowToCircular(row: typeof circulars.$inferSelect): Circular {
  return {
    id: row.circularId,
    decreeNumber: row.decreeNumber,
    title: row.title,
    issuer: row.issuer,
    issueDate: row.issueDate,
    category: row.category as CircularCategory,
    imageUrl: row.imageUrl || '',
    summary: row.summary || '',
    tags: parseStringArrayJson(row.tagsJson),
    isImportant: Boolean(row.isImportant),
    uploadedBy: row.uploadedBy || undefined,
    createdAt: row.circularCreatedAt,
    fileType: (row.fileType as Circular['fileType']) || undefined,
    pdfUrl: row.pdfUrl || undefined,
    fileName: row.fileName || undefined,
    fileSize: row.fileSize || undefined,
    fullText: row.fullText || undefined,
    decisionArticles: row.decisionArticlesJson
      ? parseStringArrayJson(row.decisionArticlesJson)
      : undefined,
    signatoryTitle: row.signatoryTitle || undefined,
  };
}

export async function getAllDbCirculars(): Promise<Circular[]> {
  try {
    const rows = await db.select().from(circulars);
    return rows
      .map(mapRowToCircular)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    console.error('Database getAllDbCirculars failed:', error);
    return [];
  }
}

export async function upsertDbCircular(circ: Circular): Promise<Circular> {
  const nowIso = new Date().toISOString();
  const values = {
    circularId: circ.id,
    decreeNumber: (circ.decreeNumber || '').slice(0, 120),
    title: (circ.title || 'نشرة إدارية').slice(0, 400),
    issuer: (circ.issuer || 'العاصمة').slice(0, 200),
    issueDate: circ.issueDate || nowIso.split('T')[0],
    category: circ.category || 'نشرات دورية',
    imageUrl: circ.imageUrl || '',
    summary: circ.summary || '',
    tagsJson: JSON.stringify(Array.isArray(circ.tags) ? circ.tags : []),
    isImportant: Boolean(circ.isImportant),
    uploadedBy: circ.uploadedBy || null,
    fileType: circ.fileType || null,
    pdfUrl: circ.pdfUrl || null,
    fileName: circ.fileName || null,
    fileSize: circ.fileSize || null,
    fullText: circ.fullText || null,
    decisionArticlesJson: Array.isArray(circ.decisionArticles)
      ? JSON.stringify(circ.decisionArticles)
      : null,
    signatoryTitle: circ.signatoryTitle || null,
    circularCreatedAt: circ.createdAt || nowIso,
  };

  const upserted = await db
    .insert(circulars)
    .values(values)
    .onConflictDoUpdate({
      target: circulars.circularId,
      set: values,
    })
    .returning();

  return mapRowToCircular(upserted[0]);
}

export async function deleteDbCircular(circularId: string): Promise<void> {
  await db.delete(circulars).where(eq(circulars.circularId, circularId));
}

export async function clearAllDbCirculars(): Promise<void> {
  await db.delete(circulars);
}

function mapRowToSchool(row: typeof schools.$inferSelect, includeDbNo = true): SchoolItem {
  return {
    id: row.schoolId,
    name: row.name,
    stage: row.stage as SchoolStageType,
    district: row.district || undefined,
    dbNo: includeDbNo ? row.dbNo || undefined : undefined,
    gender: (row.gender as SchoolItem['gender']) || undefined,
    area: row.area || undefined,
    sequenceNo: row.sequenceNo ?? undefined,
    pdfSource: row.pdfSource || undefined,
    createdAt: row.schoolCreatedAt,
  };
}

export async function getAllDbSchools(includeDbNo = false): Promise<SchoolItem[]> {
  try {
    const rows = await db.select().from(schools);
    return rows
      .map((r) => mapRowToSchool(r, includeDbNo))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  } catch (error) {
    console.error('Database getAllDbSchools failed:', error);
    return [];
  }
}

export async function upsertDbSchool(school: SchoolItem): Promise<SchoolItem> {
  const nowIso = new Date().toISOString();
  const values = {
    schoolId: school.id,
    name: (school.name || '').trim().slice(0, 260),
    stage: school.stage || 'ابتدائي',
    district: school.district || null,
    dbNo: school.dbNo || null,
    gender: school.gender || null,
    area: school.area || null,
    sequenceNo: typeof school.sequenceNo === 'number' ? school.sequenceNo : null,
    pdfSource: school.pdfSource || null,
    schoolCreatedAt: school.createdAt || nowIso,
  };

  const upserted = await db
    .insert(schools)
    .values(values)
    .onConflictDoUpdate({
      target: schools.schoolId,
      set: values,
    })
    .returning();

  return mapRowToSchool(upserted[0], true);
}

export async function deleteDbSchool(schoolId: string): Promise<void> {
  await db.delete(schools).where(eq(schools.schoolId, schoolId));
}

export async function createDbNotification(params: {
  id?: string;
  targetAppUserId?: string | null; // null = broadcast to all, '__admins__' = all admins, else specific user
  title: string;
  message: string;
  type?: NotificationType;
  priority?: 'high' | 'normal' | 'low';
  linkTab?: string;
  createdByAppUserId?: string;
}): Promise<AppNotification> {
  const nowIso = new Date().toISOString();
  const notifId =
    params.id || `cnotif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const values = {
    notificationId: notifId,
    targetAppUserId: params.targetAppUserId ?? null,
    title: params.title.slice(0, 260),
    message: params.message.slice(0, 1200),
    type: params.type || 'system',
    priority: params.priority || 'normal',
    linkTab: params.linkTab || null,
    readByJson: '[]',
    deletedByJson: '[]',
    createdByAppUserId: params.createdByAppUserId || null,
    notificationTimestamp: nowIso,
  };

  await db
    .insert(appNotifications)
    .values(values)
    .onConflictDoNothing({ target: appNotifications.notificationId });

  return {
    id: notifId,
    title: values.title,
    message: values.message,
    type: values.type as NotificationType,
    timestamp: nowIso,
    isRead: false,
    linkTab: values.linkTab || undefined,
    priority: values.priority,
  };
}

export async function getDbNotificationsForUser(
  appUserId: string,
  isAdmin: boolean
): Promise<AppNotification[]> {
  try {
    const rows = await db
      .select()
      .from(appNotifications)
      .orderBy(desc(appNotifications.createdAt))
      .limit(120);

    const visible: AppNotification[] = [];
    for (const row of rows) {
      const target = row.targetAppUserId;
      const isTargeted =
        target === null ||
        target === '' ||
        target === appUserId ||
        (isAdmin && target === '__admins__');
      if (!isTargeted) continue;

      const deletedBy = parseStringArrayJson(row.deletedByJson);
      if (deletedBy.includes(appUserId)) continue;

      const readBy = parseStringArrayJson(row.readByJson);
      visible.push({
        id: row.notificationId,
        title: row.title,
        message: row.message,
        type: (row.type as NotificationType) || 'system',
        timestamp: row.notificationTimestamp,
        isRead: readBy.includes(appUserId),
        linkTab: row.linkTab || undefined,
        priority: (row.priority as 'high' | 'normal' | 'low') || 'normal',
      });
    }
    return visible.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  } catch (error) {
    console.error('Database getDbNotificationsForUser failed:', error);
    return [];
  }
}

export async function markDbNotificationRead(notificationId: string, appUserId: string): Promise<void> {
  const rows = await db
    .select()
    .from(appNotifications)
    .where(eq(appNotifications.notificationId, notificationId))
    .limit(1);
  if (!rows.length) return;
  const readBy = new Set(parseStringArrayJson(rows[0].readByJson));
  readBy.add(appUserId);
  await db
    .update(appNotifications)
    .set({ readByJson: JSON.stringify(Array.from(readBy)) })
    .where(eq(appNotifications.id, rows[0].id));
}

export async function markAllDbNotificationsRead(appUserId: string, isAdmin: boolean): Promise<void> {
  const rows = await db.select().from(appNotifications).limit(200);
  for (const row of rows) {
    const target = row.targetAppUserId;
    const isTargeted =
      target === null ||
      target === '' ||
      target === appUserId ||
      (isAdmin && target === '__admins__');
    if (!isTargeted) continue;
    const readBy = new Set(parseStringArrayJson(row.readByJson));
    if (!readBy.has(appUserId)) {
      readBy.add(appUserId);
      await db
        .update(appNotifications)
        .set({ readByJson: JSON.stringify(Array.from(readBy)) })
        .where(eq(appNotifications.id, row.id));
    }
  }
}

export async function deleteDbNotificationForUser(
  notificationId: string,
  appUserId: string
): Promise<void> {
  const rows = await db
    .select()
    .from(appNotifications)
    .where(eq(appNotifications.notificationId, notificationId))
    .limit(1);
  if (!rows.length) return;
  const deletedBy = new Set(parseStringArrayJson(rows[0].deletedByJson));
  deletedBy.add(appUserId);
  await db
    .update(appNotifications)
    .set({ deletedByJson: JSON.stringify(Array.from(deletedBy)) })
    .where(eq(appNotifications.id, rows[0].id));
}

export interface ScopedCloudSnapshot {
  users: UserProfile[];
  presenceLogs: PresenceAttendanceRecord[];
  tasks: Task[];
  teacherTasks: TeacherTask[];
  achievements: Achievement[];
  aiChatSessions: AiChatSession[];
  aiSupportTickets: SupportTicket[];
  circulars: Circular[];
  schools: SchoolItem[];
  notifications: AppNotification[];
}

export async function getScopedDbSnapshotForActor(
  actor: ResolvedDualAuthActor
): Promise<ScopedCloudSnapshot> {
  await ensureRootAdminSeeded();
  const isFullScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
  const filterUserId = isFullScope ? undefined : actor.profile.id;
  const canAccessSchoolsDb =
    isFullScope || Boolean(actor.profile.isAuthorizedByAdmin && actor.profile.permissions?.canAccessSchoolsDb);

  const [
    usersList,
    presenceList,
    tasksList,
    teacherTasksList,
    achievementsList,
    aiSessionsList,
    aiTicketsList,
    circularsList,
    schoolsList,
    notificationsList,
  ] = await Promise.all([
    isFullScope ? getAllDbUsers() : Promise.resolve([actor.profile]),
    getAllDbPresenceLogs(filterUserId),
    getAllDbTasks(filterUserId),
    getAllDbTeacherTasks(filterUserId),
    getAllDbAchievements(filterUserId),
    getAllDbAiChatSessions(filterUserId),
    getAllDbAiSupportTickets(filterUserId),
    getAllDbCirculars(),
    getAllDbSchools(canAccessSchoolsDb),
    getDbNotificationsForUser(actor.profile.id, isFullScope),
  ]);

  return {
    users: usersList,
    presenceLogs: presenceList,
    tasks: tasksList,
    teacherTasks: teacherTasksList,
    achievements: achievementsList,
    aiChatSessions: aiSessionsList,
    aiSupportTickets: aiTicketsList,
    circulars: circularsList,
    schools: schoolsList,
    notifications: notificationsList,
  };
}

export async function authenticateAndSyncCivilPinUser(params: {
  identifier: string;
  pin: string;
  localPresence?: PresenceAttendanceRecord[];
  localTasks?: Task[];
  localTeacherTasks?: TeacherTask[];
  localAchievements?: Achievement[];
  localAiSessions?: AiChatSession[];
  localSupportTickets?: SupportTicket[];
  deviceSummary?: string;
}): Promise<{
  ok: boolean;
  statusCode?: number;
  error?: string;
  user?: UserProfile;
  snapshot?: ScopedCloudSnapshot;
}> {
  await ensureRootAdminSeeded();
  const rawInput = (params.identifier || '').trim();
  const cleanPin = (params.pin || '').trim();

  if (!rawInput) {
    return { ok: false, statusCode: 400, error: 'يرجى إدخال الرقم المدني أو الاسم الكامل للموظف.' };
  }
  if (!cleanPin) {
    return { ok: false, statusCode: 400, error: 'يرجى إدخال رمز المرور السري (PIN).' };
  }

  const cleanDigits = normalizeKuwaitCivilId(rawInput);
  if (cleanDigits && isRevokedDemoCivilId(cleanDigits)) {
    return {
      ok: false,
      statusCode: 403,
      error: 'تم إلغاء هذا الرقم المدني من تسجيل الدخول. يرجى الدخول برقمك المدني المسجل.',
    };
  }

  const allRows = (await db.select().from(users)).filter((r) => !isRevokedDemoCivilId(r.civilId));

  let matchedRow: typeof users.$inferSelect | undefined;

  if (/^[\d\s-]+$/.test(rawInput) || cleanDigits.length === 12) {
    if (cleanDigits.length !== 12) {
      return {
        ok: false,
        statusCode: 400,
        error: 'يرجى إدخال الرقم المدني الكويتي المكون من 12 رقماً صحيحاً.',
      };
    }
    matchedRow = allRows.find(
      (r) =>
        normalizeKuwaitCivilId(r.civilId) === cleanDigits ||
        normalizeKuwaitCivilId(r.employeeNumber) === cleanDigits
    );
    if (!matchedRow) {
      return {
        ok: false,
        statusCode: 404,
        error: 'الرقم المدني غير مسجل في المنظومة السحابية. يرجى التأكد من الرقم أو إنشاء حساب موظف جديد.',
      };
    }
  } else if (rawInput.includes('@')) {
    const emailLower = rawInput.toLowerCase();
    matchedRow = allRows.find((r) => (r.email || '').trim().toLowerCase() === emailLower);
    if (!matchedRow) {
      return {
        ok: false,
        statusCode: 404,
        error: 'البريد الإلكتروني غير مرتبط بأي حساب موظف مسجل في المنظومة.',
      };
    }
  } else {
    const cleanName = cleanExactFullName(rawInput);
    const normQuery = normalizeArabicIdentityName(cleanName);
    const exactMatches = allRows.filter(
      (r) =>
        normalizeArabicIdentityName(r.name) === normQuery ||
        doIdentityNamesConflict(r.name, cleanName)
    );
    if (exactMatches.length === 1) {
      matchedRow = exactMatches[0];
    } else if (exactMatches.length > 1) {
      return {
        ok: false,
        statusCode: 409,
        error: 'يوجد أكثر من موظف بنفس الاسم، يرجى الدخول بالرقم المدني الكويتي (12 رقماً).',
      };
    } else if (normQuery.length >= 4) {
      const queryWords = normQuery.split(' ').filter(Boolean);
      const partialMatches = allRows.filter((r) => {
        const normUser = normalizeArabicIdentityName(r.name);
        return queryWords.every((w) => normUser.includes(w));
      });
      if (partialMatches.length === 1) {
        matchedRow = partialMatches[0];
      } else if (partialMatches.length > 1) {
        return {
          ok: false,
          statusCode: 409,
          error: 'يوجد أكثر من موظف مطابق لهذا الاسم، يرجى كتابة الاسم الثلاثي الكامل أو الرقم المدني.',
        };
      }
    }
    if (!matchedRow) {
      return {
        ok: false,
        statusCode: 404,
        error: 'لم يتم العثور على موظف مطابق للاسم أو الرقم المدني المدخل.',
      };
    }
  }

  if (!verifyPinSecret(cleanPin, matchedRow.pin)) {
    return {
      ok: false,
      statusCode: 403,
      error: 'الرقم السري غير صحيح. يمكنك الضغط على «نسيت رمز الدخول (PIN)؟» لتعيين رمز جديد فوراً.',
    };
  }

  // Transparently upgrade legacy plaintext PIN to scrypt hash on successful login
  if (!String(matchedRow.pin || '').startsWith('scrypt$')) {
    try {
      await db
        .update(users)
        .set({ pin: hashPinSecret(cleanPin), updatedAt: new Date() })
        .where(eq(users.id, matchedRow.id));
    } catch {
      // Non-fatal background hash upgrade
    }
  }

  const profile = mapRowToUserProfile(matchedRow);
  const isRoot = isPermanentRootAdmin({
    appUserId: profile.id,
    civilId: profile.civilId,
    name: profile.name,
    email: profile.email,
  });
  const canManageDataAcrossUsers =
    isRoot || (profile.role === 'admin' && Boolean(profile.isAuthorizedByAdmin));
  const canManageUsers =
    canManageDataAcrossUsers ||
    Boolean(profile.isAuthorizedByAdmin && profile.permissions?.canManageUsers);

  const actor: ResolvedDualAuthActor = {
    uid: matchedRow.uid,
    profile,
    canManageUsers,
    canManageDataAcrossUsers,
    viaGoogle: false,
  };

  // Safely push only the logged-in user's own local records (never overwrite other users on login)
  await syncClientBatchToDb({
    firebaseUid: matchedRow.uid,
    scopeAppUserId: profile.id,
    allowUserDirectorySync: false,
    localPresence: params.localPresence,
    localTasks: params.localTasks,
    localTeacherTasks: params.localTeacherTasks,
    localAchievements: params.localAchievements,
    localAiSessions: params.localAiSessions,
    localSupportTickets: params.localSupportTickets,
  });

  void recordDbUserActivity({
    appUserId: profile.id,
    civilId: profile.civilId,
    eventType: 'login',
    loginMethod: 'civil_pin',
    section: 'home',
    deviceSummary: params.deviceSummary,
    details: 'تسجيل دخول ومزامنة عبر الرقم المدني والرمز السري',
  });

  const snapshot = await getScopedDbSnapshotForActor(actor);

  return {
    ok: true,
    user: profile,
    snapshot,
  };
}

// =========================================================================
// Ticket Satisfaction Rating & Anonymous FAQ Aggregation
// =========================================================================

export async function rateDbAiSupportTicket(
  ticketId: string,
  params: {
    rating?: number;
    helpful?: 'helpful' | 'needs_followup';
  }
): Promise<SupportTicket | null> {
  try {
    const existingRows = await db
      .select()
      .from(aiSupportTickets)
      .where(eq(aiSupportTickets.ticketId, ticketId))
      .limit(1);
    if (!existingRows.length) return null;

    const nowIso = new Date().toISOString();
    const updateData: Record<string, any> = {
      ratedAt: nowIso,
    };
    if (typeof params.rating === 'number' && params.rating >= 1 && params.rating <= 5) {
      updateData.satisfactionRating = Math.round(params.rating);
    }
    if (params.helpful === 'helpful' || params.helpful === 'needs_followup') {
      updateData.satisfactionHelpful = params.helpful;
    }

    const updated = await db
      .update(aiSupportTickets)
      .set(updateData)
      .where(eq(aiSupportTickets.ticketId, ticketId))
      .returning();

    return updated.length ? mapRowToSupportTicket(updated[0]) : null;
  } catch (error) {
    console.error('Database rateDbAiSupportTicket failed:', error);
    throw new Error('تعذر حفظ تقييم الرضا في قاعدة البيانات حالياً.', { cause: error });
  }
}

export async function getPublicSuggestionFaqStats(): Promise<{
  categoryCounts: Record<string, number>;
  totalRated: number;
  averageRating: number;
}> {
  try {
    const rows = await db
      .select({
        category: aiSupportTickets.category,
        satisfactionRating: aiSupportTickets.satisfactionRating,
      })
      .from(aiSupportTickets);

    const categoryCounts: Record<string, number> = {};
    let totalRated = 0;
    let sumRatings = 0;

    for (const r of rows) {
      if (r.category) {
        categoryCounts[r.category] = (categoryCounts[r.category] || 0) + 1;
      }
      if (typeof r.satisfactionRating === 'number' && r.satisfactionRating >= 1 && r.satisfactionRating <= 5) {
        totalRated += 1;
        sumRatings += r.satisfactionRating;
      }
    }

    return {
      categoryCounts,
      totalRated,
      averageRating: totalRated > 0 ? Math.round((sumRatings / totalRated) * 10) / 10 : 0,
    };
  } catch (error) {
    console.error('Database getPublicSuggestionFaqStats failed:', error);
    return { categoryCounts: {}, totalRated: 0, averageRating: 0 };
  }
}

// =========================================================================
// Personal Documents & Attachments Archive (Private Per-User Cloud SQL)
// =========================================================================

function mapRowToPersonalDocument(row: typeof personalDocuments.$inferSelect): PersonalDocument {
  return {
    id: row.docId,
    userId: row.appUserId,
    title: row.title,
    category: row.category as PersonalDocumentCategory,
    year: row.docYear,
    docDate: row.docDate,
    issuer: row.issuer || undefined,
    notes: row.notes || undefined,
    fileName: row.fileName,
    mimeType: row.mimeType,
    fileSize: row.fileSize,
    fileDataUrl: row.fileDataUrl,
    createdAt: row.docCreatedAt,
  };
}

export async function getDbPersonalDocuments(appUserId: string): Promise<PersonalDocument[]> {
  try {
    const rows = await db
      .select()
      .from(personalDocuments)
      .where(eq(personalDocuments.appUserId, appUserId))
      .orderBy(desc(personalDocuments.id));
    return rows.map(mapRowToPersonalDocument);
  } catch (error) {
    console.error('Database getDbPersonalDocuments failed:', error);
    throw new Error('تعذر جلب أرشيف المستندات الشخصية حالياً.', { cause: error });
  }
}

export async function getDbPersonalDocumentById(docId: string): Promise<PersonalDocument | null> {
  try {
    const rows = await db
      .select()
      .from(personalDocuments)
      .where(eq(personalDocuments.docId, docId))
      .limit(1);
    return rows.length ? mapRowToPersonalDocument(rows[0]) : null;
  } catch (error) {
    console.error('Database getDbPersonalDocumentById failed:', error);
    throw new Error('تعذر قراءة بيانات المستند حالياً.', { cause: error });
  }
}

export async function upsertDbPersonalDocument(
  doc: PersonalDocument,
  userUid: string
): Promise<PersonalDocument> {
  try {
    const nowIso = new Date().toISOString();
    const values = {
      docId: doc.id,
      userUid: userUid || `app:${doc.userId}`,
      appUserId: doc.userId,
      title: doc.title.slice(0, 220),
      category: doc.category,
      docYear: doc.year,
      docDate: doc.docDate,
      issuer: doc.issuer ? doc.issuer.slice(0, 160) : null,
      notes: doc.notes ? doc.notes.slice(0, 1500) : null,
      fileName: doc.fileName.slice(0, 220),
      mimeType: doc.mimeType.slice(0, 80),
      fileSize: Math.max(0, Math.round(doc.fileSize || 0)),
      fileDataUrl: doc.fileDataUrl,
      docCreatedAt: doc.createdAt || nowIso,
    };

    const upserted = await db
      .insert(personalDocuments)
      .values(values)
      .onConflictDoUpdate({
        target: personalDocuments.docId,
        set: {
          title: values.title,
          category: values.category,
          docYear: values.docYear,
          docDate: values.docDate,
          issuer: values.issuer,
          notes: values.notes,
        },
      })
      .returning();

    return mapRowToPersonalDocument(upserted[0]);
  } catch (error) {
    console.error('Database upsertDbPersonalDocument failed:', error);
    throw new Error('تعذر حفظ المستند في الأرشيف السحابي حالياً.', { cause: error });
  }
}

export async function deleteDbPersonalDocument(docId: string): Promise<void> {
  try {
    await db.delete(personalDocuments).where(eq(personalDocuments.docId, docId));
  } catch (error) {
    console.error('Database deleteDbPersonalDocument failed:', error);
    throw new Error('تعذر حذف المستند من الأرشيف السحابي حالياً.', { cause: error });
  }
}




