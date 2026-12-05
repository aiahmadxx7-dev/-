/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Task, Achievement, Circular, UserProfile, SchoolItem, SchoolStageType, UserPermissions, TeacherTask, TeacherQuotaItem, ClassBiometricAttendance, TeacherPresenceRecord, AppNotification, PresenceAttendanceRecord, PresenceReminderSettings, WorkPunchType, SavedLoginCredential, SupportTicket, IssueCategory, TicketFollowUp, AiChatSession, AiChatMessage, StageReducedHoursPreferences, StagePartialAbsenceRecord, ExcellentWorkCalculatorState, WorkPermissionRecord, WorkPermissionType, WorkPermissionDurationHours, MonthlyWorkPermissionSummary, TeacherStagePunchRecord, TeacherStageWorkPermissionRecord, MonthlyTeacherStagePermissionSummary } from '../types.ts';
import {
  cleanExactFullName,
  convertArabicDigitsToEnglish,
  doIdentityNamesConflict,
  getNamePartCount,
  isPermanentRootAdminIdentity,
  isRevokedDemoCivilId,
  isValidKuwaitCivilId,
  normalizeArabicIdentityName,
  normalizeKuwaitCivilId,
} from './identity.ts';
import {
  CloudBootstrapSnapshot,
  getActiveGoogleIdentity,
  setActiveCloudSessionCredentials,
  pushCloudUser,
  purgeCloudUsersExceptAdmin,
  pushCloudPresenceRecord,
  removeCloudPresenceRecord,
  pushCloudTask,
  removeCloudTask,
  pushCloudTeacherTask,
  removeCloudTeacherTask,
  pushCloudAchievement,
  removeCloudAchievement,
  pushCloudAiSession,
  removeCloudAiSession,
  pushCloudSupportTicket,
  removeCloudSupportTicket,
  pushCloudCircular,
  removeCloudCircular,
  clearAllCloudCirculars,
  pushCloudSchool,
  removeCloudSchool,
  markCloudNotificationRead,
  markAllCloudNotificationsRead,
  removeCloudNotification,
} from '../lib/cloudSync.ts';

export {
  cleanExactFullName,
  convertArabicDigitsToEnglish,
  doIdentityNamesConflict,
  getNamePartCount,
  isValidKuwaitCivilId,
  normalizeKuwaitCivilId,
};

const STORAGE_KEYS = {
  USERS: 'masari_users_v1',
  ACTIVE_USER_ID: 'masari_active_user_id_v1',
  TASKS: 'masari_tasks_v1',
  TEACHER_TASKS: 'masari_teacher_tasks_v1',
  TEACHERS_QUOTA: 'masari_teachers_quota_v1',
  CLASS_ATTENDANCE: 'masari_class_attendance_v1',
  TEACHER_PRESENCE_LOGS: 'masari_teacher_presence_logs_v1',
  STAGE_REDUCED_PREFS: 'masari_stage_reduced_prefs_v1',
  STAGE_PARTIAL_ABSENCE_LOGS: 'masari_stage_partial_absence_logs_v1',
  EXCELLENT_WORK_PREFS: 'masari_excellent_work_prefs_v1',
  ACHIEVEMENTS: 'masari_achievements_v1',
  CIRCULARS: 'masari_circulars_v1',
  SCHOOLS: 'masari_schools_v1',
  NOTIFICATIONS: 'masari_notifications_v1',
  IS_LOGGED_IN: 'masari_is_logged_in_v1',
  THEME: 'masari_theme_v1',
  PRESENCE_LOGS: 'masari_presence_logs_v1',
  PRESENCE_SETTINGS: 'masari_presence_settings_v1',
  SAVED_CREDENTIALS: 'masari_saved_credentials_v1',
  REMEMBER_LOGIN: 'masari_remember_login_v1',
  SUPPORT_TICKETS: 'masari_support_tickets_v1',
  AI_CHAT_SESSIONS: 'masari_ai_chat_sessions_v1',
};

// Primary Default User: System Administrator (Exclusively granted Admin privileges)
export const AHMED_NAJI_PROFILE: UserProfile = {
  id: 'user_1',
  name: 'أحمد ناجي الحبيشي',
  jobTitle: 'رئيس قسم متابعة المشاريع التعليمية والتطوير',
  department: 'إدارة الشؤون التعليمية والتخطيط الميداني',
  employeeNumber: '290031501234',
  civilId: '290031501234',
  pin: '1234',
  avatarColor: 'bg-emerald-600',
  email: 'aiahmadxx7@gmail.com',
  phone: '+965 9988 1234',
  joinDate: '2020-03-15',
  role: 'admin',
  isAuthorizedByAdmin: true,
  delegatedBy: 'مدير النظام المعتمد',
  delegatedAt: '2026-11-05T06:00:00Z',
  delegationNote: 'مدير النظام الأساسي والمفوض العام لمنظومة إنجاز',
  permissions: {
    canManageUsers: true,
    canManageCirculars: true,
    canManageSchools: true,
    canAccessSchoolsDb: true,
    canExportBackup: true,
    canApproveTasks: true,
  },
  hasFaceIdEnabled: true,
  lastFaceIdAuthAt: '2026-11-05T06:00:00Z',
};

// Default Users (Root System Admin)
export const DEFAULT_USERS: UserProfile[] = [
  AHMED_NAJI_PROFILE,
];

/**
 * Strict role validator: Admin privileges check
 * Only root admin OR users explicitly delegated and authorized by the admin
 */
export function isUserAdmin(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (isPermanentRootAdminIdentity(user)) {
    return true;
  }
  // Any other user MUST be authorized by the system admin AND assigned admin role
  return user.role === 'admin' && user.isAuthorizedByAdmin === true;
}

/**
 * Check if a user has any valid system delegation by the system admin
 */
export function isUserDelegated(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (isUserAdmin(user)) return true;
  return user.isAuthorizedByAdmin === true;
}

/**
 * Check if a user has a specific granular permission
 * Policy: Deny all system permissions unless explicitly authorized/delegated by the system administrator
 */
export function hasUserPermission(
  user: UserProfile | null | undefined,
  permissionKey: keyof UserPermissions
): boolean {
  if (!user) return false;
  if (isUserAdmin(user)) return true;
  // STRICT SECURITY RULE: If not delegated by admin, all permissions are denied!
  if (user.isAuthorizedByAdmin !== true) {
    return false;
  }
  return !!user.permissions?.[permissionKey];
}

/**
 * Get all effective permissions for a user
 * If user is not authorized by the admin, all permissions evaluate to false
 */
export function getUserPermissions(user: UserProfile | null | undefined): UserPermissions {
  if (isUserAdmin(user)) {
    return {
      canManageUsers: true,
      canManageCirculars: true,
      canManageSchools: true,
      canAccessSchoolsDb: true,
      canExportBackup: true,
      canApproveTasks: true,
    };
  }
  // Deny all permissions if not authorized/delegated by system administrator
  if (user?.isAuthorizedByAdmin !== true) {
    return {
      canManageUsers: false,
      canManageCirculars: false,
      canManageSchools: false,
      canAccessSchoolsDb: false,
      canExportBackup: false,
      canApproveTasks: false,
    };
  }
  return {
    canManageUsers: !!user?.permissions?.canManageUsers,
    canManageCirculars: !!user?.permissions?.canManageCirculars,
    canManageSchools: !!user?.permissions?.canManageSchools,
    canAccessSchoolsDb: !!user?.permissions?.canAccessSchoolsDb,
    canExportBackup: !!user?.permissions?.canExportBackup,
    canApproveTasks: !!user?.permissions?.canApproveTasks,
  };
}

// Initial Tasks for Ahmed Al-Kandari
const INITIAL_TASKS: Task[] = [
  {
    id: 'task_school_1',
    userId: 'user_1',
    title: 'متابعة صيانة وتجهيز مختبرات الحاسوب في ثانوية مشعان الخضير المشعان',
    description: 'التنسيق مع إدارة الصيانة والمنطقة التعليمية لفحص شبكة الألياف وتجهيز قاعات التدريب العملي.',
    category: 'المدارس',
    priority: 'high',
    dueDate: '2026-11-06',
    status: 'in_progress',
    schoolName: 'مدرسة مشعان الخضير المشعان المتوسطة',
    educationalDistrict: 'منطقة حولي التعليمية',
    schoolStage: 'متوسط',
    subtasks: [
      { id: 'sub_s1', title: 'فحص أجهزة الحاسوب والسبورات الذكية', completed: true },
      { id: 'sub_s2', title: 'اعتماد محضر استلام وصيانة المختبر مع إدارة المدرسة', completed: false },
    ],
    notes: 'مراجعة الموجه الفني لمنطقة حولي التعليمية قبل توقيع المحضر.',
    createdAt: '2026-11-02T08:00:00Z',
  },
  {
    id: 'task_school_2',
    userId: 'user_1',
    title: 'حصر وتدقيق احتياجات التجهيزات لمدرسة ثانوية الروضة للبنات',
    description: 'مراجعة طلبات الكتب المدرسية والوسائل التعليمية للفصل الدراسي الحالي.',
    category: 'المدارس',
    priority: 'medium',
    dueDate: '2026-11-07',
    status: 'in_progress',
    schoolName: 'ثانوية الروضة للبنات',
    educationalDistrict: 'منطقة العاصمة التعليمية',
    schoolStage: 'ثانوي',
    subtasks: [
      { id: 'sub_s3', title: 'حصر أعداد الطالبات والكتب المسلّمة', completed: true },
      { id: 'sub_s4', title: 'رفع تقرير النواقص إلى مراقبة الخدمات العامة', completed: false },
    ],
    createdAt: '2026-11-01T09:30:00Z',
  },
  {
    id: 'task_1',
    userId: 'user_1',
    title: 'إعداد تقرير مؤشرات الأداء الوظيفي الشهري للقسم',
    description: 'حصر ومراجعة نسب إنجاز المعاملات الواردة وإرسال التقرير النهائي لوكيل القطاع.',
    category: 'تقارير',
    priority: 'high',
    dueDate: '2026-11-05',
    status: 'in_progress',
    subtasks: [
      { id: 'sub_1', title: 'جمع بيانات المعاملات من نظام التراسل الإلكتروني', completed: true },
      { id: 'sub_2', title: 'تدقيق معدلات إنجاز الموظفين الأسبوعية', completed: true },
      { id: 'sub_3', title: 'صياغة التوصيات الإدارية لتحسين دورة المستندات', completed: false },
      { id: 'sub_4', title: 'اعتماد مسودة التقرير وتوقيع المذكرة', completed: false },
    ],
    notes: 'مراعاة تعميم ديوان الخدمة المدنية رقم 4 بشأن تقييم الأداء الدوري.',
    createdAt: '2026-11-01T08:00:00Z',
  },
  {
    id: 'task_2',
    userId: 'user_1',
    title: 'مراجعة طلبات استئذان وتظلمات الموظفين',
    description: 'البت في كشوف الاستئذانات عبر تطبيق سهل الحكومي والتنسيق مع إدارة الموارد البشرية.',
    category: 'متابعة',
    priority: 'medium',
    dueDate: '2026-11-03',
    status: 'in_progress',
    subtasks: [
      { id: 'sub_2_1', title: 'مراجعة الاستئذانات المقبولة آلياً', completed: true },
      { id: 'sub_2_2', title: 'تأكيد احتساب الرصيد المتبقي لكل موظف', completed: false },
    ],
    createdAt: '2026-11-02T07:30:00Z',
  },
  {
    id: 'task_3',
    userId: 'user_1',
    title: 'الاجتماع التنسيقي مع فريق التحول الرقمي وأرشفة الملفات',
    description: 'مناقشة خطة ترحيل الأرشيف الورقي إلى المنظومة السحابية الموحدة.',
    category: 'اجتماعات',
    priority: 'high',
    dueDate: '2026-11-04',
    status: 'in_progress',
    subtasks: [
      { id: 'sub_3_1', title: 'تحضير جدول الأعمال والمحاور الرئيسية', completed: true },
      { id: 'sub_3_2', title: 'حجز قاعة الاجتماعات الرئيسية بالطابق الرابع', completed: true },
    ],
    createdAt: '2026-10-30T10:00:00Z',
  },
  {
    id: 'task_4',
    userId: 'user_1',
    title: 'الرد على كتب وزارة المالية بشأن الاعتمادات التكميلية',
    description: 'تدقيق بنود الصرف والمكافآت التشجيعية للفصل الأخير وإرسال الرد الرسمي.',
    category: 'مراسلات',
    priority: 'medium',
    dueDate: '2026-10-29',
    status: 'completed',
    subtasks: [
      { id: 'sub_4_1', title: 'مطابقة الكشوفات مع المراقب المالي', completed: true },
      { id: 'sub_4_2', title: 'تصدير الكتاب الصادر برقم قيد رسمي', completed: true },
    ],
    createdAt: '2026-10-25T09:00:00Z',
    completedAt: '2026-10-29T13:45:00Z',
  },
  {
    id: 'task_5',
    userId: 'user_1',
    title: 'تطوير واجهة بوابة الموظف للخدمة الذاتية',
    description: 'تصميم النموذج الأولي وإجراء اختبارات قبول المستخدم مع الشؤون الإدارية.',
    category: 'مشاريع',
    priority: 'high',
    dueDate: '2026-11-08',
    status: 'in_progress',
    subtasks: [
      { id: 'sub_5_1', title: 'إنهاء متطلبات تدفق البصمة وساعات العمل الرسمية', completed: true },
      { id: 'sub_5_2', title: 'ربط واجهات برمجة التطبيقات مع قاعدة البيانات', completed: false },
    ],
    createdAt: '2026-11-01T11:00:00Z',
  },
];

// Initial Achievements
const INITIAL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach_1',
    userId: 'user_1',
    title: 'أتمتة دورة مستندات الإجازات والاستئذانات بنسبة 100%',
    category: 'تطوير وتسريع',
    date: '2026-10-20',
    impact: 'تقليص وقت اعتماد الطلبات من 3 أيام عمل إلى أقل من 30 دقيقة لجميع موظفي القطاع.',
    description: 'قيادة مبادرة التحول الكامل بدون ورق بالتعاون مع فريق نظم المعلومات، مما وفر أكثر من 4,000 ورقة شهرياً.',
    metrics: 'وفر 94% من الوقت المستغرق',
    certificateImageUrl: '/employee_achievement_cert_1793636435186.jpg',
    createdAt: '2026-10-20T14:00:00Z',
  },
  {
    id: 'ach_2',
    userId: 'user_1',
    title: 'نيل درع التميز الوظيفي للأداء الاستثنائي للربع الثالث',
    category: 'تكريم وشكر',
    date: '2026-09-30',
    impact: 'تقدير رسمي من وكيل الوزارة للالتزام والدقة العالية في إنهاء معاملات المراجعين.',
    description: 'تم تكريم القسم لحصوله على المركز الأول في سرعة إنجاز المخاطبات الحكومية دون أي تأخير مسجل.',
    metrics: 'نسبة إنجاز 99.4%',
    createdAt: '2026-09-30T12:00:00Z',
  },
  {
    id: 'ach_3',
    userId: 'user_1',
    title: 'إنجاز التقرير السنوي للمشاريع والميزانية قبل الموعد بـ 10 أيام',
    category: 'إنجاز وظيفي',
    date: '2026-08-15',
    impact: 'توفير تغذية راجعة مبكرة للإدارة العليا ساهمت في اعتماد خطة التدريب دون ملاحظات رقابية.',
    description: 'تدقيق وتجميع بيانات 12 قسماً إدارياً وتقديمها في قالب بصري تحليلي شامل.',
    metrics: '10 أيام قبل الموعد المحدد',
    createdAt: '2026-08-15T11:30:00Z',
  },
];

// Official Ministerial Flexible Hours Circular (وت / و / 55)
export const FLEXIBLE_HOURS_CIRCULAR: Circular = {
  id: 'circ_flexible_hours_55',
  decreeNumber: 'نشرة توضيحية رقم وت / و / 55 (التعميم الوزاري رقم 23 لسنة 2024)',
  title: 'نشرة توضيحية بشأن ضوابط الدوام المرن وجدول الحضور والانصراف للعاملين بديوان عام الوزارة والمناطق التعليمية',
  issuer: 'العاصمة (إدارة العاصمة)',
  issueDate: '2024-10-31',
  category: 'لوائح وإجازات',
  imageUrl: '/assets/aistudio/images_17960ecd.jpeg',
  summary: 'جدول توضيح مواعيد الحضور والانصراف وفقاً لقانون ونظام الدوام المرن للعاملين بديوان عام الوزارة والمناطق التعليمية بالعاصمة، يحدد دقيقة بدقيقة مواعيد الحضور من 07:00 إلى 08:30 صباحاً ومواعيد انصراف الإناث (6 ساعات و15 دقيقة) والذكور (6 ساعات و30 دقيقة).',
  tags: ['الدوام المرن', 'الحضور والانصراف', 'ديوان الوزارة', 'المناطق التعليمية', 'تعميم 23/2024', 'نشرة 55', 'وكيل الوزارة'],
  isImportant: true,
  fileType: 'pdf',
  fileName: 'نشرة_توضيحية_الدوام_المرن_وت_و_55_العاصمة.pdf',
  fileSize: '1.4 MB',
  signatoryTitle: 'إدارة العاصمة',
  decisionArticles: [
    'مادة (1): يُعمل بجدول الحضور والانصراف المعتمد المرفق بهذه النشرة التوضيحية وفقاً لقانون ونظام الدوام المرن لكافة العاملين بالعاصمة والمناطق التعليمية.',
    'مادة (2): تمتد فترة مرونة الحضور الصباحي من الساعة 07:00 صباحاً وحتى الساعة 08:30 صباحاً، ويتم احتساب وقت الانصراف وفق ساعات العمل المقررة قانوناً بناءً على وقت إثبات البصمة.',
    'مادة (3): ساعات العمل الرسمية المقررة للإناث هي (6 ساعات و15 دقيقة) - مثال: حضور 07:00 ص يقابله انصراف 01:15 م، وحضور 07:30 ص يقابله انصراف 01:45 م، وحضور 08:00 ص يقابله انصراف 02:15 م، وحضور 08:01-08:30 ص يقابله انصراف 02:45 م.',
    'مادة (4): ساعات العمل الرسمية المقررة للذكور هي (6 ساعات و30 دقيقة) - مثال: حضور 07:00 ص يقابله انصراف 01:30 م، وحضور 07:30 ص يقابله انصراف 02:00 م، وحضور 08:00 ص يقابله انصراف 02:30 م، وحضور 08:01-08:30 ص يقابله انصراف 03:00 م.',
    'مادة (5): تلتزم كافة الإدارات والمناطق التعليمية بمتابعة البصمة الذكية والتقيد التام بجدول الحضور والانصراف المعتمد بالنشرة التوضيحية وتعميمها على جميع الموظفين والكوادر.',
  ],
  createdAt: '2024-10-31T08:00:00Z',
};

// Official Ministerial 4-Stage Flexible School Timing Circular (الصورة الرسمية المرفقة لجميع المراحل)
export const STAGES_FLEXIBLE_HOURS_CIRCULAR: Circular = {
  id: 'circ_stages_flexible_work',
  decreeNumber: 'نشرة توضيحية معتمدة · الدوام المرن للمراحل التعليمية الأربع',
  title: 'توقيت الدوام المدرسي والدوام المرن لجميع المراحل التعليمية الأربع (رياض الأطفال، الابتدائي، المتوسط، الثانوي)',
  issuer: 'العاصمة',
  issueDate: '2026-11-13',
  category: 'لوائح وإجازات',
  imageUrl: '/assets/aistudio/WhatsApp_Image_2026-11-13_at_9.06.18_PM_93b79ad9.jpeg',
  summary:
    'الدليل التنظيمي المعتمد لتوقيت الدوام المدرسي المرن في المدارس لجميع المراحل التعليمية الأربع: رياض الأطفال (06:45 – 07:30 ص حتى 11:35 ص – 12:20 م)، المرحلة الابتدائية (06:45 – 07:30 ص حتى 12:45 – 01:30 م)، المرحلة المتوسطة (06:55 – 07:40 ص حتى 01:05 – 01:50 م)، والمرحلة الثانوية (07:10 – 07:55 ص حتى 01:20 – 02:05 م)، مع احتساب نافذة بصمة التواجد (+2:01 لمدة 60 دقيقة).',
  tags: [
    'توقيت الدوام المدرسي',
    'المراحل الأربع',
    'الدوام المرن',
    'رياض الأطفال',
    'المرحلة الابتدائية',
    'المرحلة المتوسطة',
    'المرحلة الثانوية',
    'بصمة التواجد',
  ],
  isImportant: true,
  fileType: 'pdf',
  fileName: 'نشرة_توقيت_الدوام_المدرسي_للمراحل_الأربع_العاصمة.pdf',
  fileSize: '1.6 MB',
  signatoryTitle: 'العاصمة — قطاع التعليم العام',
  decisionArticles: [
    'أولاً: الدوام المرن لمرحلة رياض الأطفال — فترة السماح لبداية الدوام من 06:45 إلى 07:30 صباحاً، وفترة السماح لنهاية الدوام من 11:35 إلى 12:20 ظهراً (مدة البقاء الفعلية 4 ساعات و50 دقيقة).',
    'ثانياً: الدوام المرن للمرحلة الابتدائية — فترة السماح لبداية الدوام من 06:45 إلى 07:30 صباحاً، وفترة السماح لنهاية الدوام من 12:45 إلى 01:30 ظهراً (مدة البقاء الفعلية 6 ساعات).',
    'ثالثاً: الدوام المرن للمرحلة المتوسطة — فترة السماح لبداية الدوام من 06:55 إلى 07:40 صباحاً، وفترة السماح لنهاية الدوام من 01:05 إلى 01:50 ظهراً (مدة البقاء الفعلية 6 ساعات و10 دقائق).',
    'رابعاً: الدوام المرن للمرحلة الثانوية — فترة السماح لبداية الدوام من 07:10 إلى 07:55 صباحاً، وفترة السماح لنهاية الدوام من 01:20 إلى 02:05 ظهراً (مدة البقاء الفعلية 6 ساعات و10 دقائق).',
    'خامساً: تُحتسب نافذة بصمة إثبات التواجد لكل معلم ومعلمة بعد مرور ساعتين ودقيقة (+2:01) من توقيت الحضور المسجل ولمدة 60 دقيقة وفق لوائح الدوام المرن.',
  ],
  createdAt: '2026-11-13T08:00:00Z',
};

// Initial Circulars / Administrative Decisions
const INITIAL_CIRCULARS: Circular[] = [
  STAGES_FLEXIBLE_HOURS_CIRCULAR,
  FLEXIBLE_HOURS_CIRCULAR,
  {
    id: 'circ_2',
    decreeNumber: 'قرار وزاري رقم 29 / 2026',
    title: 'التقويم الدراسي المعتمد ومواعيد الامتحانات والإجازات الرسمية للمدارس',
    issuer: 'العاصمة - مكتب وزير التربية',
    issueDate: '2026-10-10',
    category: 'قرارات وزارية',
    imageUrl: '/moe-injaz-official-logo.jpeg',
    summary: 'اعتماد جداول التقويم الدراسي لجميع المراحل التعليمية (رياض الأطفال، الابتدائي، المتوسط، الثانوي)، وتحديد مواعيد امتحانات الفترتين الأولى والثانية وبدء العطلات الصيفية والربيعية.',
    tags: ['التقويم الدراسي', 'الامتحانات', 'الإجازات المدرسية', 'المراحل الدراسية'],
    isImportant: true,
    fileType: 'pdf',
    fileName: 'قرار_وزاري_29_2026_التقويم_الدراسي.pdf',
    fileSize: '1.8 MB',
    signatoryTitle: 'وزير التربية والتعليم العالي والبحث العلمي',
    decisionArticles: [
      'مادة (1): يعتمد التقويم الدراسي العام لمدارس التعليم العام والخاص والنوعي للعام الدراسي الحالي.',
      'مادة (2): تبدأ امتحانات الفترة الدراسية الأولى لصفوف النقل وفق الجداول الزمنية المحددة في المرفق رقم (1).',
      'مادة (3): تبدأ عطلة نصف العام الدراسي لجميع المراحل التعليمية ورياض الأطفال من 18 يناير وحتى 29 يناير.',
      'مادة (4): على جميع قطاعات الوزارة المعنية والمناطق التعليمية الالتزام التام بالمواعيد المعتمدة.',
    ],
    createdAt: '2026-10-10T11:00:00Z',
  },
  {
    id: 'circ_3',
    decreeNumber: 'تعميم مالي رقم 52 / 2026',
    title: 'ضوابط وشروط صرف مكافأة الأعمال الممتازة للعاملين بالعاصمة',
    issuer: 'القطاع المالي والإداري - العاصمة',
    issueDate: '2026-10-05',
    category: 'تعاميم مالية',
    imageUrl: '/kuwait_workplace_banner_1793636435056.jpg',
    summary: 'تحديد معايير استحقاق مكافأة الأعمال الممتازة للهيئتين التعليمية والإدارية، وأهمها الحصول على تقييم كفاءة بدرجة امتياز، واستيفاء نسبة الحضور الفعلية المحددة بـ 180 يوماً عمل دون غياب.',
    tags: ['الأعمال الممتازة', 'مكافآت مالية', 'تقييم الكفاءة', 'القطاع المالي'],
    isImportant: true,
    fileType: 'pdf',
    fileName: 'تعميم_مالي_52_2026_الأعمال_الممتازة.pdf',
    fileSize: '1.2 MB',
    signatoryTitle: 'إدارة العاصمة المساعد للقطاع المالي',
    decisionArticles: [
      'مادة (1): يشترط لاستحقاق مكافأة الأعمال الممتازة حصول الموظف على تقييم كفاءة ممتاز بنسبة لا تقل عن 90%.',
      'مادة (2): قضاء مدة عمل فعلية لا تقل عن 180 يوم عمل خلال السنة الميلادية للمعلمين والإداريين.',
      'مادة (3): عدم توقيع أي عقوبة تأديبية على الموظف ما لم تكن قد انقضت مدتها قانوناً.',
      'مادة (4): تودع المبالغ في الحسابات البنكية للمستحقين عبر التحويل الآلي المباشر فور اعتماد الكشوف.',
    ],
    createdAt: '2026-10-05T08:30:00Z',
  },
  {
    id: 'circ_4',
    decreeNumber: 'تعميم إداري رقم 38 / 2026',
    title: 'تعميم جدول العطلات الرسمية والمناسبات الوطنية للعاصمة',
    issuer: 'الأمانة العامة لمجلس الوزراء',
    issueDate: '2026-10-01',
    category: 'لوائح وإجازات',
    imageUrl: '/kuwait_workplace_banner_1793636435056.jpg',
    summary: 'بيان تواريخ العطل الرسمية القادمة وآلية تنظيم نوبات العمل والفرق الميدانية المناوبة خلال أيام العطلات في القطاعات الحيوية والمؤسسات التعليمية.',
    tags: ['عطلات رسمية', 'إجازات', 'مجلس الوزراء'],
    isImportant: false,
    fileType: 'pdf',
    fileName: 'تعميم_إداري_38_2026_العطلات_الرسمية.pdf',
    fileSize: '950 KB',
    signatoryTitle: 'الأمين العام لمجلس الوزراء',
    decisionArticles: [
      'مادة (1): تعطل كافة الوزارات والجهات الحكومية والمؤسسات العامة والمدارس أعمالها في الأعياد الرسمية والمناسبات الوطنية.',
      'مادة (2): يُكلف مدراء الإدارات بتحديد فرق العمل المناوبة لضمان استمرارية الخدمات الأساسية عند الاقتضاء.',
    ],
    createdAt: '2026-10-01T10:30:00Z',
  },
  {
    id: 'circ_5',
    decreeNumber: 'نشرة إدارية رقم 61 / 2026',
    title: 'فتح باب تسجيل طلبات النقل الداخلي والخارجي للهيئات التعليمية والإدارية',
    issuer: 'قطاع التعليم العام - إدارة التنسيق ومتابعة التعليم العام',
    issueDate: '2026-09-28',
    category: 'شؤون إدارية',
    imageUrl: '/moe-injaz-official-logo.jpeg',
    summary: 'بدء استقبال رغبات النقل بين المناطق التعليمية الست (العاصمة، حولي، الفروانية، الأحمدي، مبارك الكبير، الجهراء) إلكترونياً عبر البوابة الإدارية الموحدة.',
    tags: ['النقل الخارجي', 'النقل الداخلي', 'الهيئة التعليمية', 'المناطق التعليمية'],
    isImportant: false,
    fileType: 'pdf',
    fileName: 'نشرة_إدارية_61_2026_طلبات_النقل.pdf',
    fileSize: '1.1 MB',
    signatoryTitle: 'مدير إدارة التنسيق ومتابعة التعليم العام',
    decisionArticles: [
      'مادة (1): يُفتح باب تقديم طلبات النقل الإلكتروني عبر موقع الوزارة وبوابة إنجاز خلال الفترة المحددة.',
      'مادة (2): يحق لكل معلم تحديد رغبتين رئيسيتين كحد أقصى للنقل بين المناطق التعليمية.',
      'مادة (3): تتم المفاضلة بناءً على الأقدمية في التعيين وتقارير الكفاءة السنوية ونصاب الشواغر المعتمد.',
    ],
    createdAt: '2026-09-28T09:00:00Z',
  },
  {
    id: 'circ_6',
    decreeNumber: 'نشرة دورية رقم 19 / 2026',
    title: 'نشرة فتح باب الترشح للبرامج التدريبية المعتمدة والتطوير المهني',
    issuer: 'إدارة التطوير الإداري والتدريب',
    issueDate: '2026-09-22',
    category: 'نشرات دورية',
    imageUrl: '/employee_achievement_cert_1793636435186.jpg',
    summary: 'إطلاق الخطة التدريبية للربع الأخير والتي تشمل دورات في القيادة الذكية، إدارة المخاطر، وإتقان منصات الحوكمة الإلكترونية. يحق لكل موظف التسجيل في دورتين بحد أقصى.',
    tags: ['تدريب', 'تطوير وظيفي', 'ترشيح'],
    isImportant: true,
    fileType: 'pdf',
    fileName: 'نشرة_دورية_19_2026_الخطة_التدريبية.pdf',
    fileSize: '1.5 MB',
    signatoryTitle: 'مدير إدارة التطوير الإداري والتدريب',
    decisionArticles: [
      'مادة (1): تبدأ الدورات التدريبية المعتمدة حضورياً في مركز التدريب وعن بُعد عبر منصة تيمز.',
      'مادة (2): يُمنح المتدرب شهادة معتمدة تحتسب في نقاط الترقية بالاختيار والتقييم السنوي.',
    ],
    createdAt: '2026-09-22T08:15:00Z',
  },
  {
    id: 'circ_7',
    decreeNumber: 'قرار إداري رقم 77 / 2026',
    title: 'تنظيم وضوابط الاستئذانات الإلكترونية والإجازات الدورية والطارئة',
    issuer: 'إدارة الموارد البشرية - ديوان عام الوزارة',
    issueDate: '2026-09-15',
    category: 'لوائح وإجازات',
    imageUrl: '/kuwait_official_circular_1793636433802.jpg',
    summary: 'تحديد حد أقصى 12 ساعة استئذان شهرياً للموظف مقسمة بما لا يتجاوز 3 ساعات في اليوم الواحد، مع تقديم طلب الاستئذان واعتماده عبر تطبيق سهل الحكومي أو النظام الداخلي.',
    tags: ['الاستئذان', 'إجازات', 'تطبيق سهل', 'الموارد البشرية'],
    isImportant: false,
    fileType: 'pdf',
    fileName: 'قرار_إداري_77_2026_الاستئذانات.pdf',
    fileSize: '1.3 MB',
    signatoryTitle: 'إدارة العاصمة المساعد للشؤون الإدارية',
    decisionArticles: [
      'مادة (1): يمنح الموظف رصيد استئذان شهري لا يتجاوز 12 ساعة شهرياً.',
      'مادة (2): يجب تقديم طلب الاستئذان إلكترونياً قبل موعده بـ 24 ساعة على الأقل إلا في الحالات الطارئة.',
      'مادة (3): لا يجوز الجمع بين استئذان الصباح واستئذان المساء في يوم العمل الواحد.',
    ],
    createdAt: '2026-09-15T07:45:00Z',
  },
  {
    id: 'circ_8',
    decreeNumber: 'نشرة توجيهية رقم 85 / 2026',
    title: 'دليل اشتراطات الأمن والسلامة وخطط الإخلاء في المنشآت والمدارس التعليمية',
    issuer: 'إدارة الخدمات العامة والأمن والسلامة',
    issueDate: '2026-09-08',
    category: 'نشرات دورية',
    imageUrl: '/kuwait_workplace_banner_1793636435056.jpg',
    summary: 'إرشادات وقائية ملزمة لإدارات المدارس والمباني الإدارية بشأن إجراء تمارين الإخلاء الوهمية الدورية والتأكد من جاهزية مخارج الطوارئ ومطافئ الحريق.',
    tags: ['الأمن والسلامة', 'خطط الإخلاء', 'المدارس', 'الصحة والسلامة'],
    isImportant: false,
    fileType: 'pdf',
    fileName: 'نشرة_توجيهية_85_2026_الأمن_والسلامة.pdf',
    fileSize: '1.6 MB',
    signatoryTitle: 'مدير إدارة الخدمات العامة والأمن والسلامة',
    decisionArticles: [
      'مادة (1): تشكل في كل مدرسة لجنة طوارئ وأمن وسلامة برئاسة مدير المدرسة أو المديرة المساعدة.',
      'مادة (2): تنفيذ تجربة إخلاء وهمية واحدة على الأقل في كل فصل دراسي بالتنسيق مع الدفاع المدني.',
    ],
    createdAt: '2026-09-08T10:00:00Z',
  },
  {
    id: 'circ_9',
    decreeNumber: 'نشرة فنية رقم 42 / 2026',
    title: 'نشرة توجيهية بشأن تنظيم وتوزيع أنصبة الحصص الدراسية للمعلمين والمعلمات',
    issuer: 'قطاع التعليم العام - التوجيه الفني العام',
    issueDate: '2026-10-18',
    category: 'نشرات دورية',
    imageUrl: '/kuwait_official_circular_1793636433802.jpg',
    summary: 'ضوابط توزيع الحصص الدراسية بحد أقصى 18 حصة أسبوعياً للمعلم الكويتي، وتنظيم حصص الاحتياط والمناوبة والإشراف اليومي بما يضمن العدالة التامة في توزيع الأعباء المدرسية.',
    tags: ['نصاب المعلم', 'الحصص الدراسية', 'التوجيه الفني', 'الهيئة التعليمية'],
    isImportant: true,
    fileType: 'pdf',
    fileName: 'نشرة_فنية_42_2026_أنصبة_المعلمين.pdf',
    fileSize: '1.4 MB',
    signatoryTitle: 'الموجه الفني العام للتعليم العام',
    decisionArticles: [
      'مادة (1): لا يتجاوز نصاب المعلم الكويتي 18 حصة دراسية أسبوعياً في كافة المراحل التعليمية.',
      'مادة (2): توزع حصص الاحتياط والمناوبة والإشراف اليومي بالتساوي بين أعضاء القسم الفني.',
      'مادة (3): يرفع رئيس القسم تقريراً شهرياً لمدير المدرسة بالتوزيع الفعلي للأنصبة.',
    ],
    createdAt: '2026-10-18T08:00:00Z',
  },
  {
    id: 'circ_10',
    decreeNumber: 'نشرة وزارية عامة رقم 104 / 2026',
    title: 'نشرة تفعيل نظام بصمة الحضور والانصراف الذكي عبر تطبيق الوزارة',
    issuer: 'إدارة العاصمة بالتكليف',
    issueDate: '2026-10-22',
    category: 'شؤون إدارية',
    imageUrl: '/moe-injaz-official-logo.jpeg',
    summary: 'توجيه كافة منتسبي الوزارة من هيئات تعليمية وإدارية بديوان الوزارة والمناطق التعليمية والمدارس بتسجيل بصمتي الحضور والانصراف اليومي عبر البوابة المعتمدة.',
    tags: ['نظام إنجاز', 'حضور وانصراف', 'ديوان الخدمة'],
    isImportant: true,
    fileType: 'pdf',
    fileName: 'نشرة_وزارية_104_2026_الحضور_والانصراف.pdf',
    fileSize: '1.7 MB',
    signatoryTitle: 'إدارة العاصمة بالتكليف',
    decisionArticles: [
      'مادة (1): التزام جميع الموظفين والمعلمين بتسجيل بصمتي الحضور الصباحي والانصراف المسائي خلال ساعات الدوام الرسمي.',
      'مادة (2): يتاح تسجيل البصمة عبر أجهزة البصمة المدرسية أو عبر البوابة الرسمية لتطبيق إنجاز.',
      'مادة (3): يُراعى الالتزام بفترات السماح وساعات العمل المقررة وفق لوائح ديوان الخدمة المدنية.',
    ],
    createdAt: '2026-10-22T09:30:00Z',
  },
];

// Initial App Notifications for all users
const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif_flexible_55',
    title: 'نشرة توضيحية معتمدة: جدول الدوام المرن والحضور والانصراف (وت / و / 55)',
    message: 'تم اعتماد وإدراج جدول مواعيد الحضور والانصراف وفقاً لقانون الدوام المرن لكافة العاملين بديوان عام الوزارة والمناطق التعليمية.',
    type: 'circular',
    timestamp: 'الآن',
    isRead: false,
    linkTab: 'circulars',
    priority: 'high',
  },
  {
    id: 'notif_nice_weather_kashta',
    title: 'الجو حلو يبيلة كشتة ⛺☀️',
    message: 'أجواء لطيفة ومنعشة اليوم! بعد إنجاز مهام عملك وبصمتك، لا تفوّت طلعة كشتة جميلة مع الأهل أو الربع لتجديد النشاط والهمة.',
    type: 'system',
    timestamp: 'الآن',
    isRead: false,
    linkTab: 'home',
    priority: 'normal',
  },
  {
    id: 'notif_arabic_coffee_break',
    title: 'ارتاح واشرب القهوة العربية ☕',
    message: 'استقطع دقائق هادئة من يوم عملك للاستمتاع بفنجان القهوة العربية وتجديد تركيزك ونشاطك، ثم واصل إنجازاتك بكل همة.',
    type: 'system',
    timestamp: 'الآن',
    isRead: false,
    linkTab: 'home',
    priority: 'normal',
  },
  {
    id: 'notif_1',
    title: 'التقويم الدراسي المعتمد ومواعيد الامتحانات',
    message: 'تم اعتماد ونشر جداول التقويم الدراسي ومواعيد الامتحانات والإجازات الرسمية.',
    type: 'circular',
    timestamp: 'منذ 10 دقائق',
    isRead: false,
    linkTab: 'circulars',
    priority: 'high',
  },
  {
    id: 'notif_2',
    title: 'تذكير: تسجيل بصمة الحضور والانصراف اليومي',
    message: 'يرجى التأكد من تسجيل بصمة الحضور والانصراف اليومي عبر البوابة الرسمية.',
    type: 'presence',
    timestamp: 'منذ 35 دقيقة',
    isRead: false,
    linkTab: 'achievements',
    priority: 'high',
  },
  {
    id: 'notif_3',
    title: 'تحديث أنصبة المواد وجدول حصص المعلمين',
    message: 'تم إدراج تحديثات نصاب المعلم وتوقيت الدوام للمرحلة الثانوية والمتوسطة.',
    type: 'teacherTask',
    timestamp: 'منذ ساعتين',
    isRead: false,
    linkTab: 'tasks',
    priority: 'normal',
  },
  {
    id: 'notif_4',
    title: 'كشف الإنجازات الأسبوعي الرسمي جاهز للطباعة',
    message: 'تم اعتماد كشف رصد إنجازات ومعاملات الموظف الأسبوعي للطباعة بحجم A4 أو الحفظ كـ PDF.',
    type: 'achievement',
    timestamp: 'اليوم، 09:15 ص',
    isRead: true,
    linkTab: 'achievements',
    priority: 'normal',
  },
  {
    id: 'notif_5',
    title: 'نظام إنجاز: تسجيل دخول موثق بيومترياً',
    message: 'تم التحقق من هوية المستخدم بنجاح ومطابقة بيانات الهيئة العامة للمعلومات المدنية.',
    type: 'system',
    timestamp: 'اليوم، 07:45 ص',
    isRead: true,
    linkTab: 'home',
    priority: 'low',
  },
];

// Helper to get from local storage safely
function getStored<T>(key: string, defaultValue: T): T {
  try {
    const item = localStorage.getItem(key);
    if (!item) return defaultValue;
    return JSON.parse(item) as T;
  } catch {
    return defaultValue;
  }
}

function setStored<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Error saving to storage', err);
  }
}

// User Profile Operations
export function purgeAllUsersExceptAhmed(): UserProfile[] {
  const users = [AHMED_NAJI_PROFILE];
  setStored(STORAGE_KEYS.USERS, users);
  setActiveUserId(AHMED_NAJI_PROFILE.id);

  // Keep tasks belonging to Ahmed Naji Al-Hubaishi or normalize them
  const allTasks = getStored<Task[]>(STORAGE_KEYS.TASKS, INITIAL_TASKS);
  const ahmedTasks = allTasks.filter((t) => t.userId === AHMED_NAJI_PROFILE.id || !t.userId);
  const normalizedTasks = ahmedTasks.map((t) => ({ ...t, userId: AHMED_NAJI_PROFILE.id }));
  setStored(STORAGE_KEYS.TASKS, normalizedTasks.length > 0 ? normalizedTasks : INITIAL_TASKS);

  // Keep achievements belonging to Ahmed
  const allAchievements = getStored<Achievement[]>(STORAGE_KEYS.ACHIEVEMENTS, INITIAL_ACHIEVEMENTS);
  const ahmedAchievements = allAchievements.filter((a) => a.userId === AHMED_NAJI_PROFILE.id || !a.userId);
  const normalizedAchievements = ahmedAchievements.map((a) => ({ ...a, userId: AHMED_NAJI_PROFILE.id }));
  setStored(STORAGE_KEYS.ACHIEVEMENTS, normalizedAchievements.length > 0 ? normalizedAchievements : INITIAL_ACHIEVEMENTS);

  void purgeCloudUsersExceptAdmin();
  return users;
}

export function deleteLocalUserAccount(userId: string): void {
  try {
    const allUsers = getStored<UserProfile[]>(STORAGE_KEYS.USERS, DEFAULT_USERS);
    const remaining = allUsers.filter((u) => u.id !== userId);
    setStored(STORAGE_KEYS.USERS, remaining.length > 0 ? remaining : [AHMED_NAJI_PROFILE]);

    const allTasks = getStored<Task[]>(STORAGE_KEYS.TASKS, []);
    setStored(
      STORAGE_KEYS.TASKS,
      allTasks.filter((t) => t.userId !== userId)
    );

    const allAchievements = getStored<Achievement[]>(STORAGE_KEYS.ACHIEVEMENTS, []);
    setStored(
      STORAGE_KEYS.ACHIEVEMENTS,
      allAchievements.filter((a) => a.userId !== userId)
    );

    const allPresence = getStored<PresenceAttendanceRecord[]>(STORAGE_KEYS.PRESENCE_LOGS, []);
    setStored(
      STORAGE_KEYS.PRESENCE_LOGS,
      allPresence.filter((p) => p.userId !== userId)
    );

    // Clear saved credentials matching deleted user
    try {
      const savedRaw = localStorage.getItem(STORAGE_KEYS.SAVED_CREDENTIALS);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (Array.isArray(parsed)) {
          localStorage.setItem(
            STORAGE_KEYS.SAVED_CREDENTIALS,
            JSON.stringify(parsed.filter((c: any) => c?.userId !== userId))
          );
        }
      }
    } catch {
      // Ignore credential cleanup errors
    }

    logoutUser(false);
  } catch (err) {
    console.error('Error deleting local user account:', err);
  }
}

/**
 * Hydrates local state from Cloud SQL PostgreSQL snapshot while preserving unsynced items safely
 */
export function hydrateFromCloudSnapshot(snapshot: CloudBootstrapSnapshot): void {
  if (Array.isArray(snapshot.users) && snapshot.users.length > 0) {
    const localUsers = getUsers();
    const activeLocalId = localStorage.getItem(STORAGE_KEYS.ACTIVE_USER_ID);
    const localById = new Map(localUsers.map((u) => [u.id, u]));
    const cloudById = new Map(snapshot.users.map((u) => [u.id, u]));

    const mergedUsers: UserProfile[] = snapshot.users.map((cu) => {
      const localMatch = localById.get(cu.id);
      if (!cu.pin && localMatch?.pin && cu.id === activeLocalId) {
        return { ...cu, pin: localMatch.pin };
      }
      return cu;
    });
    for (const lu of localUsers) {
      if (cloudById.has(lu.id)) continue;
      const luCivil = normalizeKuwaitCivilId(lu.civilId || lu.employeeNumber);
      const conflictsWithCloud = snapshot.users.some((cu) => {
        const cuCivil = normalizeKuwaitCivilId(cu.civilId || cu.employeeNumber);
        return Boolean(luCivil && cuCivil && luCivil === cuCivil) || doIdentityNamesConflict(lu.name, cu.name);
      });
      if (conflictsWithCloud) {
        continue;
      }
      mergedUsers.push(lu);
    }
    saveUsers(mergedUsers);

    // Sync saved credentials metadata (name, role, avatarColor, firebaseUid) if present
    const savedCreds = getSavedLoginCredentials();
    if (savedCreds.length > 0) {
      const cleanUsers = getUsers();
      const updatedCreds = savedCreds
        .map((cred) => {
          const credCivil = normalizeKuwaitCivilId(cred.civilId);
          if (!credCivil || isRevokedDemoCivilId(credCivil)) {
            return null;
          }
          const matched = cleanUsers.find(
            (u) =>
              u.id === cred.userId ||
              (credCivil && normalizeKuwaitCivilId(u.civilId) === credCivil) ||
              doIdentityNamesConflict(u.name, cred.name)
          );
          if (!matched) return cred;
          const matchedCivil = normalizeKuwaitCivilId(matched.civilId);
          if (!matchedCivil || isRevokedDemoCivilId(matchedCivil)) {
            return null;
          }
          const isAhmed = isPermanentRootAdminIdentity(matched);
          return {
            ...cred,
            userId: matched.id,
            name: matched.name,
            civilId: matchedCivil,
            pin: matched.pin || cred.pin,
            jobTitle: matched.jobTitle,
            department: matched.department,
            avatarColor: matched.avatarColor,
            role: matched.role,
            firebaseUid: matched.firebaseUid || cred.firebaseUid,
            autoLogin: isAhmed ? false : cred.autoLogin,
          };
        })
        .filter((item): item is SavedLoginCredential => item !== null);
      localStorage.setItem(STORAGE_KEYS.SAVED_CREDENTIALS, JSON.stringify(updatedCreds));
    }
  }

  if (Array.isArray(snapshot.presenceLogs)) {
    const localLogs = getStored<PresenceAttendanceRecord[]>(STORAGE_KEYS.PRESENCE_LOGS, []);
    const mapById = new Map<string, PresenceAttendanceRecord>();
    for (const rec of snapshot.presenceLogs) {
      mapById.set(rec.id, rec);
    }
    for (const rec of localLogs) {
      if (!mapById.has(rec.id)) {
        mapById.set(rec.id, rec);
      }
    }
    // Deduplicate same user + same punchType + same local day, keeping the most recently recorded punch
    const dedupByDayType = new Map<string, PresenceAttendanceRecord>();
    for (const rec of mapById.values()) {
      const dateKey = getPresenceRecordLocalDateKey(rec);
      const pType = rec.punchType || 'presence';
      const compositeKey = `${rec.userId}__${pType}__${dateKey}`;
      const existing = dedupByDayType.get(compositeKey);
      if (
        !existing ||
        extractPresenceRecordCreatedMs(rec) >= extractPresenceRecordCreatedMs(existing)
      ) {
        dedupByDayType.set(compositeKey, rec);
      }
    }
    const mergedLogs = Array.from(dedupByDayType.values()).sort(
      (a, b) => extractPresenceRecordCreatedMs(b) - extractPresenceRecordCreatedMs(a)
    );
    setStored(STORAGE_KEYS.PRESENCE_LOGS, mergedLogs);
  }

  if (Array.isArray(snapshot.tasks)) {
    const localTasks = getStored<Task[]>(STORAGE_KEYS.TASKS, INITIAL_TASKS);
    const mapById = new Map<string, Task>();
    for (const t of snapshot.tasks) {
      mapById.set(t.id, t);
    }
    for (const t of localTasks) {
      if (!mapById.has(t.id)) {
        mapById.set(t.id, t);
      }
    }
    const mergedTasks = Array.from(mapById.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    setStored(STORAGE_KEYS.TASKS, mergedTasks);
  }

  if (Array.isArray(snapshot.teacherTasks)) {
    const localTeacherTasks = getStored<TeacherTask[]>(
      STORAGE_KEYS.TEACHER_TASKS,
      INITIAL_TEACHER_TASKS
    );
    const mapById = new Map<string, TeacherTask>();
    for (const tt of snapshot.teacherTasks) {
      mapById.set(tt.id, tt);
    }
    for (const tt of localTeacherTasks) {
      if (!mapById.has(tt.id)) {
        mapById.set(tt.id, tt);
      }
    }
    const mergedTeacherTasks = Array.from(mapById.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    setStored(STORAGE_KEYS.TEACHER_TASKS, mergedTeacherTasks);
  }

  if (Array.isArray(snapshot.achievements)) {
    const localAchievements = getStored<Achievement[]>(
      STORAGE_KEYS.ACHIEVEMENTS,
      INITIAL_ACHIEVEMENTS
    );
    const mapById = new Map<string, Achievement>();
    for (const a of snapshot.achievements) {
      mapById.set(a.id, a);
    }
    for (const a of localAchievements) {
      if (!mapById.has(a.id)) {
        mapById.set(a.id, a);
      }
    }
    const mergedAchievements = Array.from(mapById.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    setStored(STORAGE_KEYS.ACHIEVEMENTS, mergedAchievements);
  }

  if (Array.isArray(snapshot.aiChatSessions)) {
    hydrateAiSessionsList(snapshot.aiChatSessions);
  }

  if (Array.isArray(snapshot.aiSupportTickets)) {
    hydrateSupportTicketsList(snapshot.aiSupportTickets);
  }

  if (Array.isArray(snapshot.circulars) && snapshot.circulars.length > 0) {
    hydrateCloudCircularsList(snapshot.circulars);
  }

  if (Array.isArray(snapshot.schools) && snapshot.schools.length > 0) {
    hydrateCloudSchoolsList(snapshot.schools);
  }

  if (Array.isArray(snapshot.notifications)) {
    hydrateCloudNotificationsList(snapshot.notifications);
  }
}

function normalizeSingleUserRoleAndIdentity(u: UserProfile): UserProfile {
  if (isPermanentRootAdminIdentity(u)) {
    const rawCivil = normalizeKuwaitCivilId(u.civilId);
    const safeAdminCivil =
      rawCivil && isValidKuwaitCivilId(rawCivil) ? rawCivil : '290031501234';
    const safeEmpNum =
      u.employeeNumber && u.employeeNumber !== 'KW-ADMIN-ROOT' && u.employeeNumber !== 'KW-48291'
        ? u.employeeNumber
        : safeAdminCivil;
    return {
      ...u,
      id: u.id || 'user_1',
      name: 'أحمد ناجي الحبيشي',
      civilId: safeAdminCivil,
      employeeNumber: safeEmpNum,
      role: 'admin',
      isAuthorizedByAdmin: true,
      delegatedBy: 'مدير النظام المعتمد',
    };
  }
  const rawCivil = normalizeKuwaitCivilId(u.civilId || u.employeeNumber) || (u.civilId || '').trim();
  const cleanCivil = isRevokedDemoCivilId(rawCivil) ? '' : rawCivil;
  const isDelegated = u.isAuthorizedByAdmin === true;
  const role: 'admin' | 'employee' = isDelegated && u.role === 'admin' ? 'admin' : 'employee';
  const permissions: UserPermissions = isDelegated
    ? u.permissions || {}
    : {
        canManageUsers: false,
        canManageCirculars: false,
        canManageSchools: false,
        canExportBackup: false,
        canApproveTasks: false,
      };

  return {
    ...u,
    name: cleanExactFullName(u.name),
    civilId: cleanCivil,
    employeeNumber: cleanCivil || u.employeeNumber,
    role,
    isAuthorizedByAdmin: isDelegated,
    permissions,
  };
}

export function deduplicateUsersSafely(rawUsers: UserProfile[]): {
  users: UserProfile[];
  mergedIdMap: Map<string, string>;
  removedCount: number;
  details: string[];
} {
  const normalizedList = rawUsers.map(normalizeSingleUserRoleAndIdentity);
  // Priority order: 1) permanent root admin, 2) Firebase linked, 3) original order
  const indexed = normalizedList.map((u, idx) => ({ u, idx }));
  indexed.sort((a, b) => {
    const aRoot = isPermanentRootAdminIdentity(a.u) ? 0 : 1;
    const bRoot = isPermanentRootAdminIdentity(b.u) ? 0 : 1;
    if (aRoot !== bRoot) return aRoot - bRoot;
    const aFb = a.u.firebaseUid ? 0 : 1;
    const bFb = b.u.firebaseUid ? 0 : 1;
    if (aFb !== bFb) return aFb - bFb;
    return a.idx - b.idx;
  });

  const survivors: UserProfile[] = [];
  const mergedIdMap = new Map<string, string>();
  const details: string[] = [];
  let removedCount = 0;

  for (const { u } of indexed) {
    const uCivil = normalizeKuwaitCivilId(u.civilId || u.employeeNumber);
    const conflictTarget = survivors.find((surv) => {
      const sCivil = normalizeKuwaitCivilId(surv.civilId || surv.employeeNumber);
      const civilMatch = Boolean(uCivil && sCivil && uCivil === sCivil);
      const nameMatch = doIdentityNamesConflict(u.name, surv.name);
      return civilMatch || nameMatch;
    });

    if (!conflictTarget) {
      survivors.push(u);
      continue;
    }

    if (u.id && conflictTarget.id && u.id !== conflictTarget.id) {
      mergedIdMap.set(u.id, conflictTarget.id);
    }
    removedCount += 1;
    details.push(`تم دمج وتنظيف السجل المكرر (${u.name} - ${u.civilId}) إلى (${conflictTarget.name})`);
  }

  return { users: survivors, mergedIdMap, removedCount, details };
}

function reassignUserReferencesInStorage(
  mergedIdMap: Map<string, string>,
  canonicalUsers: UserProfile[]
): void {
  if (mergedIdMap.size === 0) return;
  const userById = new Map(canonicalUsers.map((u) => [u.id, u]));
  const mapId = (uid: string) => mergedIdMap.get(uid) || uid;

  // 1. Active user pointer
  const activeId = localStorage.getItem(STORAGE_KEYS.ACTIVE_USER_ID);
  if (activeId && mergedIdMap.has(activeId)) {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_USER_ID, mapId(activeId));
  }

  // 2. Tasks
  const allTasks = getStored<Task[]>(STORAGE_KEYS.TASKS, INITIAL_TASKS);
  let tasksChanged = false;
  const remappedTasks = allTasks.map((t) => {
    if (t.userId && mergedIdMap.has(t.userId)) {
      tasksChanged = true;
      return { ...t, userId: mapId(t.userId) };
    }
    return t;
  });
  if (tasksChanged) setStored(STORAGE_KEYS.TASKS, remappedTasks);

  // 3. Teacher Tasks
  const allTeacherTasks = getStored<TeacherTask[]>(STORAGE_KEYS.TEACHER_TASKS, INITIAL_TEACHER_TASKS);
  let ttChanged = false;
  const remappedTt = allTeacherTasks.map((tt) => {
    if (tt.userId && mergedIdMap.has(tt.userId)) {
      ttChanged = true;
      return { ...tt, userId: mapId(tt.userId) };
    }
    return tt;
  });
  if (ttChanged) setStored(STORAGE_KEYS.TEACHER_TASKS, remappedTt);

  // 4. Achievements
  const allAchievements = getStored<Achievement[]>(STORAGE_KEYS.ACHIEVEMENTS, INITIAL_ACHIEVEMENTS);
  let achChanged = false;
  const remappedAch = allAchievements.map((a) => {
    if (a.userId && mergedIdMap.has(a.userId)) {
      achChanged = true;
      return { ...a, userId: mapId(a.userId) };
    }
    return a;
  });
  if (achChanged) setStored(STORAGE_KEYS.ACHIEVEMENTS, remappedAch);

  // 5. Presence logs
  const allPresence = getStored<PresenceAttendanceRecord[]>(STORAGE_KEYS.PRESENCE_LOGS, []);
  let presChanged = false;
  const remappedPres = allPresence.map((p) => {
    if (p.userId && mergedIdMap.has(p.userId)) {
      presChanged = true;
      const targetUser = userById.get(mapId(p.userId));
      return {
        ...p,
        userId: mapId(p.userId),
        userName: targetUser?.name || p.userName,
        civilId: targetUser?.civilId || p.civilId,
      };
    }
    return p;
  });
  if (presChanged) setStored(STORAGE_KEYS.PRESENCE_LOGS, remappedPres);

  // 6. Saved credentials deduplication
  const creds = getSavedLoginCredentials();
  if (creds.length > 0) {
    const seenCredUsers = new Set<string>();
    const dedupCreds: SavedLoginCredential[] = [];
    for (const c of creds) {
      const targetId = mapId(c.userId);
      const targetUser = userById.get(targetId);
      if (seenCredUsers.has(targetId)) continue;
      seenCredUsers.add(targetId);
      dedupCreds.push(
        targetUser
          ? {
              ...c,
              userId: targetUser.id,
              name: targetUser.name,
              civilId: targetUser.civilId,
            }
          : { ...c, userId: targetId }
      );
    }
    localStorage.setItem(STORAGE_KEYS.SAVED_CREDENTIALS, JSON.stringify(dedupCreds));
  }
}

export function cleanupAllLocalDuplicateUsers(): {
  removedCount: number;
  details: string[];
  users: UserProfile[];
} {
  const rawUsers = getStored<UserProfile[]>(STORAGE_KEYS.USERS, DEFAULT_USERS);
  const { users: cleanUsers, mergedIdMap, removedCount, details } = deduplicateUsersSafely(rawUsers);
  if (removedCount > 0 || mergedIdMap.size > 0) {
    setStored(STORAGE_KEYS.USERS, cleanUsers);
    reassignUserReferencesInStorage(mergedIdMap, cleanUsers);
  }
  return { removedCount, details, users: cleanUsers };
}

export function getUsers(): UserProfile[] {
  const users = getStored<UserProfile[]>(STORAGE_KEYS.USERS, []);
  if (!users || users.length === 0) {
    setStored(STORAGE_KEYS.USERS, DEFAULT_USERS);
    return DEFAULT_USERS;
  }
  const hasOldDemo = users.some(
    (u) => u.name === 'أحمد جاسم الكندري' || u.id === 'user_2' || u.id === 'user_3'
  );
  if (hasOldDemo) {
    return purgeAllUsersExceptAhmed();
  }

  const { users: uniqueUsers, mergedIdMap, removedCount } = deduplicateUsersSafely(users);
  if (removedCount > 0 || mergedIdMap.size > 0 || JSON.stringify(uniqueUsers) !== JSON.stringify(users)) {
    setStored(STORAGE_KEYS.USERS, uniqueUsers);
    reassignUserReferencesInStorage(mergedIdMap, uniqueUsers);
  }

  return uniqueUsers;
}

export function saveUsers(users: UserProfile[]): void {
  const { users: uniqueUsers, mergedIdMap } = deduplicateUsersSafely(users);
  setStored(STORAGE_KEYS.USERS, uniqueUsers);
  reassignUserReferencesInStorage(mergedIdMap, uniqueUsers);
}

export function getActiveUserId(): string {
  const id = localStorage.getItem(STORAGE_KEYS.ACTIVE_USER_ID);
  if (id) return id;
  const users = getUsers();
  const defaultId = users[0]?.id || 'user_1';
  setActiveUserId(defaultId);
  return defaultId;
}

export function setActiveUserId(id: string): void {
  localStorage.setItem(STORAGE_KEYS.ACTIVE_USER_ID, id);
}

export const PUBLIC_GUEST_PROFILE: UserProfile = {
  id: 'public_guest_user',
  name: 'زائر — منظومة إنجاز',
  civilId: '000000000000',
  employeeNumber: 'GUEST',
  jobTitle: 'موظف / معلم (تصفح مفتوح)',
  department: 'العاصمة',
  workplace: 'العاصمة',
  zone: 'العاصمة',
  role: 'employee',
  email: '',
  phone: '',
  joinDate: '2026-01-01',
  avatarColor: 'bg-emerald-600',
  pin: '0000',
};

export function isPublicGuestUser(user?: UserProfile | null): boolean {
  return Boolean(user && (user.id === PUBLIC_GUEST_PROFILE.id || user.id === 'demo_reviewer_account'));
}

export function ensureOpenPublicVisitorSession(): UserProfile {
  if (!getIsLoggedIn()) {
    setActiveUserId(PUBLIC_GUEST_PROFILE.id);
    return PUBLIC_GUEST_PROFILE;
  }
  return getActiveUser();
}

export function getActiveUser(): UserProfile {
  const activeId = getActiveUserId();
  if (activeId === PUBLIC_GUEST_PROFILE.id) {
    return PUBLIC_GUEST_PROFILE;
  }
  const users = getUsers();
  const found = users.find((u) => u.id === activeId);
  const active = found || users[0] || DEFAULT_USERS[0];
  if (isPermanentRootAdminIdentity(active)) {
    const normActiveCivil = normalizeKuwaitCivilId(active.civilId);
    const cleanAdminCivil =
      normActiveCivil && isValidKuwaitCivilId(normActiveCivil)
        ? normActiveCivil
        : '290031501234';
    return {
      ...active,
      name: 'أحمد ناجي الحبيشي',
      civilId: cleanAdminCivil,
      employeeNumber:
        active.employeeNumber && active.employeeNumber !== 'KW-ADMIN-ROOT' && active.employeeNumber !== 'KW-48291'
          ? active.employeeNumber
          : cleanAdminCivil,
      role: 'admin',
      isAuthorizedByAdmin: true,
    };
  }
  if (active.role === 'admin' && active.isAuthorizedByAdmin === true) {
    return { ...active, role: 'admin' };
  }
  return { ...active, role: 'employee' };
}

export function normalizeArabicName(name: string): string {
  return normalizeArabicIdentityName(name);
}

/**
 * Check if a 12-digit civil ID is already registered for any user (except excludeUserId)
 */
export function isCivilIdTaken(civilId: string | undefined | null, excludeUserId?: string): boolean {
  const clean = normalizeKuwaitCivilId(civilId);
  if (!clean) return false;
  const users = getUsers();
  return users.some((u) => {
    if (excludeUserId && u.id === excludeUserId) return false;
    const uCivil = normalizeKuwaitCivilId(u.civilId || u.employeeNumber);
    return uCivil === clean;
  });
}

/**
 * Check if an Arabic normalized or trinomial (3-part) name conflicts with any registered user (except excludeUserId)
 */
export function isUserNameTaken(name: string | undefined | null, excludeUserId?: string): boolean {
  if (!name || !cleanExactFullName(name)) return false;
  const users = getUsers();
  return users.some((u) => {
    if (excludeUserId && u.id === excludeUserId) return false;
    return doIdentityNamesConflict(u.name, name);
  });
}

export function findUserByExactNameOrCivilId(
  name: string,
  civilId: string
): UserProfile | undefined {
  const cleanCivil = normalizeKuwaitCivilId(civilId);
  return getUsers().find((u) => {
    const uCivil = normalizeKuwaitCivilId(u.civilId || u.employeeNumber);
    return (cleanCivil && uCivil === cleanCivil) || doIdentityNamesConflict(u.name, name);
  });
}

export function generateUniqueKuwaitCivilId(extraExistingCivilIds: string[] = []): string {
  const usedSet = new Set<string>([
    ...getUsers().map((u) => normalizeKuwaitCivilId(u.civilId || u.employeeNumber)),
    ...extraExistingCivilIds.map((c) => normalizeKuwaitCivilId(c)),
  ]);
  for (let i = 0; i < 40; i++) {
    const candidate = `29${Math.floor(1000000000 + Math.random() * 8999999999)}`;
    if (!usedSet.has(candidate)) return candidate;
  }
  return `29${String(Date.now()).slice(-10)}`;
}

export interface UserUniquenessCheck {
  valid: boolean;
  field?: 'name' | 'civilId' | 'both';
  error?: string;
}

/**
 * Validates Kuwait Civil ID (12 digits) + Arabic trinomial uniqueness across all registered users
 */
export function checkUserUniqueness(
  name: string,
  civilId: string,
  excludeUserId?: string,
  options?: { allowShortLegacyName?: boolean }
): UserUniquenessCheck {
  const cleanName = cleanExactFullName(name);
  const cleanCivil = normalizeKuwaitCivilId(civilId);

  if (!isValidKuwaitCivilId(cleanCivil)) {
    return {
      valid: false,
      field: 'civilId',
      error: 'الرقم المدني الكويتي يجب أن يتكون من 12 رقماً إنجليزياً صحيحاً.',
    };
  }

  if (!options?.allowShortLegacyName && getNamePartCount(cleanName) < 3) {
    return {
      valid: false,
      field: 'name',
      error: 'يرجى كتابة الاسم الثلاثي على الأقل (مثال: فهد محمد العازمي) لمنع تشابه الأسماء.',
    };
  }

  const nameTaken = isUserNameTaken(cleanName, excludeUserId);
  const civilTaken = isCivilIdTaken(cleanCivil, excludeUserId);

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
}

export function addUserProfile(
  profile: Omit<UserProfile, 'id'> & { id?: string },
  options?: { linkCurrentGoogleAccount?: boolean; skipCloudPush?: boolean }
): UserProfile {
  const users = getUsers();
  const cleanCivil = normalizeKuwaitCivilId(profile.civilId);
  const cleanName = cleanExactFullName(profile.name);

  // Strictly block invalid Civil ID or duplicate/similar trinomial Arabic name
  const uniqueness = checkUserUniqueness(cleanName, cleanCivil);
  if (!uniqueness.valid) {
    throw new Error(uniqueness.error || 'الاسم الثلاثي أو الرقم المدني غير صالح أو مسجل مسبقاً بالمنظومة.');
  }

  const isDelegated = profile.isAuthorizedByAdmin === true;
  const activeGoogle = options?.linkCurrentGoogleAccount ? getActiveGoogleIdentity() : null;
  const newProfile: UserProfile = {
    ...profile,
    id: profile.id || `user_${Date.now()}`,
    name: cleanName,
    civilId: cleanCivil,
    employeeNumber: cleanCivil || profile.employeeNumber,
    firebaseUid: activeGoogle?.uid || profile.firebaseUid,
    role: isDelegated && profile.role === 'admin' ? 'admin' : 'employee',
    isAuthorizedByAdmin: isDelegated,
    delegatedBy: isDelegated ? (profile.delegatedBy || 'مدير النظام المعتمد') : undefined,
    delegatedAt: isDelegated ? (profile.delegatedAt || new Date().toISOString()) : undefined,
    permissions: isDelegated
      ? (profile.permissions || {})
      : {
          canManageUsers: false,
          canManageCirculars: false,
          canManageSchools: false,
          canExportBackup: false,
          canApproveTasks: false,
        },
  };
  users.push(newProfile);
  saveUsers(users);
  setActiveUserId(newProfile.id);
  if (!options?.skipCloudPush) {
    void pushCloudUser(newProfile, Boolean(options?.linkCurrentGoogleAccount));
  }
  return newProfile;
}

export function updateUserProfile(profile: UserProfile): UserProfile {
  const users = getUsers();
  const index = users.findIndex((u) => u.id === profile.id);
  if (index !== -1) {
    const isAhmed = isPermanentRootAdminIdentity(profile) || isPermanentRootAdminIdentity(users[index]);

    const isAuthorized = isAhmed || profile.isAuthorizedByAdmin === true;
    const finalRole: 'admin' | 'employee' = isAhmed
      ? 'admin'
      : isAuthorized && profile.role === 'admin'
      ? 'admin'
      : 'employee';

    const finalPermissions: UserPermissions =
      isAhmed || finalRole === 'admin'
        ? {
            canManageUsers: true,
            canManageCirculars: true,
            canManageSchools: true,
            canAccessSchoolsDb: true,
            canExportBackup: true,
            canApproveTasks: true,
          }
        : isAuthorized
        ? {
            canManageUsers: !!(profile.permissions ?? users[index].permissions)?.canManageUsers,
            canManageCirculars: !!(profile.permissions ?? users[index].permissions)?.canManageCirculars,
            canManageSchools: !!(profile.permissions ?? users[index].permissions)?.canManageSchools,
            canAccessSchoolsDb: !!(profile.permissions ?? users[index].permissions)?.canAccessSchoolsDb,
            canExportBackup: !!(profile.permissions ?? users[index].permissions)?.canExportBackup,
            canApproveTasks: !!(profile.permissions ?? users[index].permissions)?.canApproveTasks,
          }
        : {
            canManageUsers: false,
            canManageCirculars: false,
            canManageSchools: false,
            canAccessSchoolsDb: false,
            canExportBackup: false,
            canApproveTasks: false,
          };

    const targetName = isAhmed ? 'أحمد ناجي الحبيشي' : cleanExactFullName(profile.name);
    const cleanedProfileCivil = normalizeKuwaitCivilId(profile.civilId);
    const targetCivil = isRevokedDemoCivilId(cleanedProfileCivil) ? '' : cleanedProfileCivil;

    if (!isAhmed || targetCivil) {
      const uniqueness = checkUserUniqueness(targetName, targetCivil, profile.id, {
        allowShortLegacyName: isAhmed,
      });
      if (!uniqueness.valid) {
        throw new Error(uniqueness.error || 'عذراً، الاسم الثلاثي أو الرقم المدني مسجل مسبقاً لموظف آخر.');
      }
    }

    const updated: UserProfile = {
      ...users[index],
      ...profile,
      name: targetName,
      civilId: targetCivil,
      employeeNumber: targetCivil || users[index].employeeNumber || 'KW-48291',
      jobTitle: profile.jobTitle.trim(),
      department: profile.department.trim(),
      pin: profile.pin ? profile.pin.trim() : users[index].pin || '1234',
      role: finalRole,
      isAuthorizedByAdmin: isAuthorized,
      delegatedBy: isAhmed
        ? 'مدير النظام المعتمد'
        : isAuthorized
        ? profile.delegatedBy || users[index].delegatedBy || 'مدير النظام المعتمد'
        : undefined,
      delegatedAt: isAhmed
        ? '2026-11-05T06:00:00Z'
        : isAuthorized
        ? profile.delegatedAt || users[index].delegatedAt || new Date().toISOString()
        : undefined,
      delegationNote: isAuthorized ? profile.delegationNote || users[index].delegationNote : undefined,
      permissions: finalPermissions,
    };
    const activeIdBefore = getActiveUserId();
    const activeUserRecord = users.find((u) => u.id === activeIdBefore);
    if (activeUserRecord && activeUserRecord.civilId && activeUserRecord.pin) {
      setActiveCloudSessionCredentials({
        appUserId: activeUserRecord.id,
        civilId: activeUserRecord.civilId,
        pin: activeUserRecord.pin,
      });
    }
    users[index] = updated;
    saveUsers(users);
    void pushCloudUser(updated).finally(() => {
      if (updated.id === getActiveUserId()) {
        setActiveCloudSessionCredentials({
          appUserId: updated.id,
          civilId: updated.civilId,
          pin: updated.pin || undefined,
        });
      }
    });
    return updated;
  }

  const cleanName = cleanExactFullName(profile.name);
  const cleanCivil = normalizeKuwaitCivilId(profile.civilId);
  if (profile.id && cleanName && isValidKuwaitCivilId(cleanCivil)) {
    const uniqueness = checkUserUniqueness(cleanName, cleanCivil, profile.id, {
      allowShortLegacyName: isPermanentRootAdminIdentity(profile),
    });
    if (!uniqueness.valid) {
      throw new Error(uniqueness.error || 'الاسم الثلاثي أو الرقم المدني مسجل مسبقاً بالمنظومة.');
    }
    const hydrated: UserProfile = {
      ...profile,
      name: cleanName,
      civilId: cleanCivil,
      employeeNumber: cleanCivil,
    };
    users.push(hydrated);
    saveUsers(users);
    return hydrated;
  }

  return profile;
}

/**
 * Delegate or revoke system privileges for any user
 * Core Policy: "منع أي مستخدم من صلاحية النظام فقط إذا تم تفويض من مدير النظام"
 */
export function delegateUserByAdmin(
  userId: string,
  authorize: boolean,
  role: 'admin' | 'employee' = 'employee',
  permissions?: UserPermissions,
  delegationNote?: string
): UserProfile | null {
  const users = getUsers();
  const index = users.findIndex((u) => u.id === userId);
  if (index === -1) return null;

  // Protect root admin
  if (isPermanentRootAdminIdentity(users[index])) {
    users[index].name = 'أحمد ناجي الحبيشي';
    users[index].role = 'admin';
    users[index].isAuthorizedByAdmin = true;
    saveUsers(users);
    return users[index];
  }

  if (!authorize) {
    // Revoke all delegations and zero out permissions
    users[index].isAuthorizedByAdmin = false;
    users[index].role = 'employee';
    users[index].delegatedBy = undefined;
    users[index].delegatedAt = undefined;
    users[index].delegationNote = undefined;
    users[index].permissions = {
      canManageUsers: false,
      canManageCirculars: false,
      canManageSchools: false,
      canAccessSchoolsDb: false,
      canExportBackup: false,
      canApproveTasks: false,
    };
  } else {
    // Grant explicit system delegation from System Administrator
    users[index].isAuthorizedByAdmin = true;
    users[index].role = role;
    users[index].delegatedBy = 'مدير النظام المعتمد';
    users[index].delegatedAt = new Date().toISOString();
    users[index].delegationNote = delegationNote || 'تفويض رسمي معتمد صادر من مدير النظام';
    users[index].permissions =
      role === 'admin'
        ? {
            canManageUsers: true,
            canManageCirculars: true,
            canManageSchools: true,
            canAccessSchoolsDb: true,
            canExportBackup: true,
            canApproveTasks: true,
          }
        : permissions || {
            canManageUsers: false,
            canManageCirculars: true,
            canManageSchools: true,
            canAccessSchoolsDb: false,
            canExportBackup: false,
            canApproveTasks: true,
          };
  }

  saveUsers(users);
  void pushCloudUser(users[index]);
  return users[index];
}

// Employee Login & Session Persistence Gate (SessionStorage or Persistent Remember Me)
export function getIsLoggedIn(): boolean {
  try {
    if (sessionStorage.getItem('masari_session_is_logged_in_v1') === 'true') {
      return true;
    }
    if (
      localStorage.getItem(STORAGE_KEYS.IS_LOGGED_IN) === 'true' &&
      localStorage.getItem(STORAGE_KEYS.REMEMBER_LOGIN) === 'true'
    ) {
      sessionStorage.setItem('masari_session_is_logged_in_v1', 'true');
      return true;
    }
  } catch {
    // Ignore storage read errors
  }
  return false;
}

export function setIsLoggedIn(val: boolean, persist: boolean = false): void {
  try {
    localStorage.setItem('masari_auto_login_enabled_v1', persist ? 'true' : 'false');
    if (val) {
      sessionStorage.setItem('masari_session_is_logged_in_v1', 'true');
      if (persist) {
        localStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, 'true');
        localStorage.setItem(STORAGE_KEYS.REMEMBER_LOGIN, 'true');
      } else {
        localStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, 'false');
      }
    } else {
      localStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, 'false');
      sessionStorage.removeItem('masari_session_is_logged_in_v1');
    }
  } catch (err) {
    console.error('Error saving login state', err);
  }
}

/**
 * Saved Login Credentials for Employees & Users (Auto-Login Data)
 */
export function getSavedLoginCredentials(): SavedLoginCredential[] {
  try {
    const migrationKey = 'injaz_cleared_default_login_v2';
    const migrated = localStorage.getItem(migrationKey) === 'true';

    const raw = localStorage.getItem(STORAGE_KEYS.SAVED_CREDENTIALS);
    if (!raw) {
      if (!migrated) {
        localStorage.setItem('masari_auto_login_enabled_v1', 'false');
        localStorage.setItem(STORAGE_KEYS.REMEMBER_LOGIN, 'false');
        localStorage.setItem(migrationKey, 'true');
      }
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      if (!migrated) {
        localStorage.setItem(migrationKey, 'true');
      }
      return [];
    }

    const cleaned = parsed
      .filter((cred: SavedLoginCredential) => {
        const cleanCivil = normalizeKuwaitCivilId(cred?.civilId);
        if (!cleanCivil || isRevokedDemoCivilId(cleanCivil) || !isValidKuwaitCivilId(cleanCivil)) {
          return false;
        }
        // One-time cleanup of any pre-saved default admin credential so login fields start blank
        if (!migrated && (cleanCivil === '290031501234' || cred?.userId === 'user_1')) {
          return false;
        }
        return true;
      })
      .map((cred: SavedLoginCredential) => ({
        ...cred,
        autoLogin: false,
      }));

    if (cleaned.length !== parsed.length) {
      localStorage.setItem(STORAGE_KEYS.SAVED_CREDENTIALS, JSON.stringify(cleaned));
    }

    localStorage.setItem('masari_auto_login_enabled_v1', 'false');
    if (!migrated) {
      localStorage.setItem(STORAGE_KEYS.REMEMBER_LOGIN, 'false');
      localStorage.setItem(migrationKey, 'true');
    }

    return cleaned;
  } catch {
    return [];
  }
}

export function saveLoginCredentials(
  user: UserProfile,
  pin: string,
  _autoLogin: boolean = false
): void {
  try {
    const cleanCivil = normalizeKuwaitCivilId(user.civilId);
    // Never save revoked demo Civil IDs or incomplete Civil IDs
    if (!cleanCivil || isRevokedDemoCivilId(cleanCivil) || !isValidKuwaitCivilId(cleanCivil)) {
      return;
    }

    const existing = getSavedLoginCredentials();
    const cleanPin = pin.trim() || user.pin || '1234';
    const now = new Date().toISOString();

    const filtered = existing.filter(
      (c) => c.userId !== user.id && normalizeKuwaitCivilId(c.civilId) !== cleanCivil
    );

    const newCredential: SavedLoginCredential = {
      userId: user.id,
      name: user.name,
      civilId: cleanCivil,
      pin: cleanPin,
      jobTitle: user.jobTitle,
      department: user.department,
      avatarColor: user.avatarColor,
      role: user.role,
      savedAt: now,
      lastLoginAt: now,
      autoLogin: false,
      firebaseUid: user.firebaseUid,
    };

    const updated = [newCredential, ...filtered];
    localStorage.setItem(STORAGE_KEYS.SAVED_CREDENTIALS, JSON.stringify(updated));
    localStorage.setItem(STORAGE_KEYS.REMEMBER_LOGIN, 'true');
    setAutoLoginSetting(false);
  } catch (err) {
    console.error('Error saving login credentials', err);
  }
}

export function toggleAutoLoginForCredential(
  _civilIdOrUserId: string,
  _autoLogin: boolean
): SavedLoginCredential[] {
  try {
    const existing = getSavedLoginCredentials();
    const updated = existing.map((c) => ({ ...c, autoLogin: false }));
    localStorage.setItem(STORAGE_KEYS.SAVED_CREDENTIALS, JSON.stringify(updated));
    localStorage.setItem('masari_auto_login_enabled_v1', 'false');
    localStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, 'false');
    return updated;
  } catch (err) {
    console.error('Error updating saved credentials', err);
    return [];
  }
}

export function removeSavedLoginCredential(civilIdOrUserId: string): void {
  try {
    const existing = getSavedLoginCredentials();
    const updated = existing.filter(
      (c) => c.userId !== civilIdOrUserId && c.civilId !== civilIdOrUserId
    );
    localStorage.setItem(STORAGE_KEYS.SAVED_CREDENTIALS, JSON.stringify(updated));
  } catch (err) {
    console.error('Error removing saved credential', err);
  }
}

export function clearAllSavedLoginCredentials(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.SAVED_CREDENTIALS);
  } catch (err) {
    console.error('Error clearing saved credentials', err);
  }
}

export function getAutoLoginSetting(): boolean {
  try {
    localStorage.setItem('masari_auto_login_enabled_v1', 'false');
  } catch {
    // Ignore storage error
  }
  return false;
}

export function setAutoLoginSetting(_enabled: boolean): void {
  try {
    localStorage.setItem('masari_auto_login_enabled_v1', 'false');
  } catch (err) {
    console.error('Error setting auto login', err);
  }
}

/**
 * Explicitly cancel auto-login for Ahmed Naji Al-Hubaishi
 */
export function cancelAutoLoginForAhmed(): void {
  try {
    if (typeof window === 'undefined') return;
    const creds = getSavedLoginCredentials();
    const updated = creds.map((c) => {
      if (
        isPermanentRootAdminIdentity({
          id: c.userId,
          civilId: c.civilId,
          name: c.name,
        })
      ) {
        return { ...c, autoLogin: false };
      }
      return c;
    });
    localStorage.setItem(STORAGE_KEYS.SAVED_CREDENTIALS, JSON.stringify(updated));
    localStorage.setItem('masari_auto_login_enabled_v1', 'false');
    localStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, 'false');
    sessionStorage.removeItem('masari_session_is_logged_in_v1');
  } catch (err) {
    console.error('Error cancelling auto login for Ahmed', err);
  }
}

export interface LoginIdentifierResolution {
  user?: UserProfile;
  matchType?: 'civil_id' | 'email' | 'name';
  error?: string;
}

/**
 * Resolves an employee account by 12-digit Kuwait Civil ID, Employee Number, Email, or Full Arabic Name.
 */
export function findUserByLoginIdentifier(
  identifier: string,
  userList?: UserProfile[]
): LoginIdentifierResolution {
  const rawInput = (identifier || '').trim();
  if (!rawInput) {
    return { error: 'يرجى إدخال الرقم المدني أو الاسم الكامل للموظف.' };
  }

  const users = (userList && userList.length > 0 ? userList : getUsers()).filter(
    (u) => !isRevokedDemoCivilId(u.civilId)
  );
  const converted = convertArabicDigitsToEnglish(rawInput).trim();
  const cleanDigits = normalizeKuwaitCivilId(rawInput);

  // Numeric Civil ID / Employee Number input
  if (/^[\d\s-]+$/.test(converted)) {
    if (isRevokedDemoCivilId(cleanDigits)) {
      return {
        error:
          'تم إلغاء هذا الرقم المدني من تسجيل الدخول. يرجى الدخول برقمك المدني المسجل أو إنشاء حساب موظف جديد.',
      };
    }
    if (cleanDigits.length !== 12) {
      return {
        error:
          'يرجى إدخال الرقم المدني الكويتي المكون من 12 رقماً صحيحاً، أو كتابة الاسم الكامل للموظف.',
      };
    }
    const numericMatch = users.find((u) => {
      const uCivil = normalizeKuwaitCivilId(u.civilId);
      const uEmp = normalizeKuwaitCivilId(u.employeeNumber);
      return (uCivil && uCivil === cleanDigits) || (uEmp && uEmp === cleanDigits);
    });
    if (!numericMatch) {
      return {
        error: 'الرقم المدني غير مسجل في المنظومة. يرجى التأكد من الرقم أو إنشاء حساب موظف جديد.',
      };
    }
    return { user: numericMatch, matchType: 'civil_id' };
  }

  // Email input
  if (converted.includes('@')) {
    const emailLower = converted.toLowerCase();
    const emailMatch = users.find((u) => u.email && u.email.toLowerCase() === emailLower);
    if (!emailMatch) {
      return { error: 'البريد الإلكتروني غير مرتبط بأي حساب موظف مسجل في المنظومة.' };
    }
    return { user: emailMatch, matchType: 'email' };
  }

  // Full / Normalized Arabic Name input
  const cleanName = cleanExactFullName(rawInput);
  const normQuery = normalizeArabicIdentityName(cleanName);

  const exactMatches = users.filter(
    (u) =>
      normalizeArabicIdentityName(u.name) === normQuery || doIdentityNamesConflict(u.name, cleanName)
  );
  if (exactMatches.length === 1) {
    return { user: exactMatches[0], matchType: 'name' };
  }
  if (exactMatches.length > 1) {
    return {
      error: 'يوجد أكثر من موظف بنفس الاسم، يرجى الدخول بالرقم المدني الكويتي (12 رقماً).',
    };
  }

  if (normQuery.length >= 4) {
    const queryWords = normQuery.split(' ').filter(Boolean);
    const partialMatches = users.filter((u) => {
      const normUser = normalizeArabicIdentityName(u.name);
      return queryWords.every((w) => normUser.includes(w));
    });
    if (partialMatches.length === 1) {
      return { user: partialMatches[0], matchType: 'name' };
    }
    if (partialMatches.length > 1) {
      return {
        error: 'يوجد أكثر من موظف مطابق لهذا الاسم، يرجى كتابة الاسم الثلاثي الكامل أو الرقم المدني.',
      };
    }
  }

  return {
    error: 'لم يتم العثور على موظف مطابق للاسم أو الرقم المدني المدخل.',
  };
}

export function loginUser(
  identifier: string,
  pin: string,
  rememberProfile: boolean = true
): { success: boolean; user?: UserProfile; error?: string } {
  const cleanPin = convertArabicDigitsToEnglish(pin).trim();
  const resolution = findUserByLoginIdentifier(identifier);

  if (!resolution.user) {
    return {
      success: false,
      error: resolution.error || 'البيانات المدخلة غير مسجلة في المنظومة',
    };
  }

  const user = resolution.user;
  const expectedPin = user.pin || '1234';
  if (!cleanPin) {
    return { success: false, error: 'يرجى إدخال رمز المرور السري (PIN)' };
  }

  if (cleanPin !== expectedPin) {
    return { success: false, error: 'رمز الدخول السري غير مطابق للرقم السري المعتمد' };
  }

  setActiveUserId(user.id);
  setIsLoggedIn(true, rememberProfile);

  if (rememberProfile) {
    saveLoginCredentials(user, cleanPin, false);
  }

  return { success: true, user };
}

export function logoutUser(preserveSavedCredentials: boolean = true): void {
  setIsLoggedIn(false, false);
  setActiveCloudSessionCredentials(null);
  try {
    sessionStorage.removeItem('masari_session_is_logged_in_v1');
    localStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, 'false');
    // If not preserving, clear auto-login
    if (!preserveSavedCredentials) {
      clearAllSavedLoginCredentials();
    }
  } catch (err) {
    console.error('Error during logout', err);
  }
}

// Task Operations (User-isolated)
export function getTasks(userId?: string): Task[] {
  const allTasks = getStored<Task[]>(STORAGE_KEYS.TASKS, INITIAL_TASKS);
  if (!userId) return allTasks;
  return allTasks.filter((t) => t.userId === userId);
}

export function saveTasks(tasks: Task[]): void {
  setStored(STORAGE_KEYS.TASKS, tasks);
}

export function addTask(task: Omit<Task, 'id' | 'createdAt'>): Task {
  const allTasks = getStored<Task[]>(STORAGE_KEYS.TASKS, INITIAL_TASKS);
  const newTask: Task = {
    ...task,
    id: `task_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  allTasks.unshift(newTask);
  saveTasks(allTasks);
  void pushCloudTask(newTask);
  return newTask;
}

export function updateTask(task: Task): void {
  const allTasks = getStored<Task[]>(STORAGE_KEYS.TASKS, INITIAL_TASKS);
  const index = allTasks.findIndex((t) => t.id === task.id);
  if (index !== -1) {
    allTasks[index] = task;
    saveTasks(allTasks);
    void pushCloudTask(task);
  }
}

export function deleteTask(taskId: string): void {
  const allTasks = getStored<Task[]>(STORAGE_KEYS.TASKS, INITIAL_TASKS);
  const filtered = allTasks.filter((t) => t.id !== taskId);
  saveTasks(filtered);
  void removeCloudTask(taskId);
}

// Achievement Operations (User-isolated)
export function getAchievements(userId?: string): Achievement[] {
  const allAchievements = getStored<Achievement[]>(STORAGE_KEYS.ACHIEVEMENTS, INITIAL_ACHIEVEMENTS);
  if (!userId) return allAchievements;
  return allAchievements.filter((a) => a.userId === userId);
}

export function saveAchievements(achievements: Achievement[]): void {
  setStored(STORAGE_KEYS.ACHIEVEMENTS, achievements);
}

export function addAchievement(achievement: Omit<Achievement, 'id' | 'createdAt'>): Achievement {
  const allAchievements = getStored<Achievement[]>(STORAGE_KEYS.ACHIEVEMENTS, INITIAL_ACHIEVEMENTS);
  const newAchievement: Achievement = {
    ...achievement,
    id: `ach_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  allAchievements.unshift(newAchievement);
  saveAchievements(allAchievements);
  void pushCloudAchievement(newAchievement);
  return newAchievement;
}

export function deleteAchievement(achId: string): void {
  const allAchievements = getStored<Achievement[]>(STORAGE_KEYS.ACHIEVEMENTS, INITIAL_ACHIEVEMENTS);
  const filtered = allAchievements.filter((a) => a.id !== achId);
  saveAchievements(filtered);
  void removeCloudAchievement(achId);
}

/**
 * Arabic Text Normalizer for fuzzy search (Hamzas, Taa Marbouta, Alif Maqsura, Plurals)
 */
export function normalizeArabicText(str: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ة]/g, 'ه')
    .replace(/[ى]/g, 'ي')
    .replace(/[ؤ]/g, 'و')
    .replace(/[ئ]/g, 'ي')
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove diacritics / tashkeel
    .trim();
}

/**
 * Check if Arabic search query matches target text considering common plurals & variations
 */
export function matchesArabicQuery(target: string, query: string): boolean {
  if (!query.trim()) return true;
  const normTarget = normalizeArabicText(target);
  const normQuery = normalizeArabicText(query);
  
  if (normTarget.includes(normQuery)) return true;

  // Handle common ministerial Arabic singular/plural query stems
  const stems = [
    { plural: 'نشرات', singular: 'نشره' },
    { plural: 'قرارات', singular: 'قرار' },
    { plural: 'تعاميم', singular: 'تعميم' },
    { plural: 'لوائح', singular: 'لائحه' },
    { plural: 'اجازات', singular: 'اجازه' },
    { plural: 'استئذانات', singular: 'استئذان' },
    { plural: 'انصبه', singular: 'نصاب' },
    { plural: 'حصص', singular: 'حصه' },
    { plural: 'مدارس', singular: 'مدرسه' },
    { plural: 'معلمين', singular: 'معلم' },
    { plural: 'موظفين', singular: 'موظف' },
  ];

  for (const stem of stems) {
    if (normQuery.includes(stem.plural) && normTarget.includes(stem.singular)) {
      return true;
    }
    if (normQuery.includes(stem.singular) && normTarget.includes(stem.plural)) {
      return true;
    }
  }

  return false;
}

// Circulars Operations (Shared across entire organisation for all users)
export function getCirculars(): Circular[] {
  let stored = getStored<Circular[]>(STORAGE_KEYS.CIRCULARS, []);
  if (!Array.isArray(stored)) {
    stored = [];
  }

  let mutated = false;
  let updatedList = [...stored];

  const hasAdminFlexible = updatedList.some(
    (c) => c && (c.id === 'circ_flexible_hours_55' || c.decreeNumber?.includes('55'))
  );

  if (!hasAdminFlexible) {
    updatedList = [FLEXIBLE_HOURS_CIRCULAR, ...updatedList];
    mutated = true;
  } else {
    updatedList = updatedList.map((c) => {
      if (c && (c.id === 'circ_flexible_hours_55' || c.decreeNumber?.includes('55'))) {
        if (c.imageUrl !== '/assets/aistudio/images_17960ecd.jpeg' || !c.decisionArticles) {
          mutated = true;
          return {
            ...c,
            ...FLEXIBLE_HOURS_CIRCULAR,
            id: c.id,
            imageUrl: '/assets/aistudio/images_17960ecd.jpeg',
          };
        }
      }
      return c;
    });
  }

  const hasStagesFlexible = updatedList.some(
    (c) => c && c.id === 'circ_stages_flexible_work'
  );

  if (!hasStagesFlexible) {
    updatedList = [STAGES_FLEXIBLE_HOURS_CIRCULAR, ...updatedList];
    mutated = true;
  } else {
    updatedList = updatedList.map((c) => {
      if (c && c.id === 'circ_stages_flexible_work') {
        if (
          c.imageUrl !== STAGES_FLEXIBLE_HOURS_CIRCULAR.imageUrl ||
          !c.decisionArticles
        ) {
          mutated = true;
          return {
            ...c,
            ...STAGES_FLEXIBLE_HOURS_CIRCULAR,
            id: c.id,
            imageUrl: STAGES_FLEXIBLE_HOURS_CIRCULAR.imageUrl,
          };
        }
      }
      return c;
    });
  }

  if (mutated) {
    setStored(STORAGE_KEYS.CIRCULARS, updatedList);
  }

  // Make sure masari_circulars_cleared is reset now that circular is added
  if (localStorage.getItem('masari_circulars_cleared') === 'true') {
    localStorage.removeItem('masari_circulars_cleared');
  }

  return updatedList;
}

export function saveCirculars(circulars: Circular[]): void {
  setStored(STORAGE_KEYS.CIRCULARS, circulars);
}

export function hydrateCloudCircularsList(cloudCirculars: Circular[]): Circular[] {
  const localCirculars = getCirculars();
  const mapById = new Map<string, Circular>();
  for (const c of cloudCirculars) {
    mapById.set(c.id, c);
  }
  for (const lc of localCirculars) {
    if (!mapById.has(lc.id)) {
      mapById.set(lc.id, lc);
    }
  }
  const merged = Array.from(mapById.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
  saveCirculars(merged);
  return merged;
}

export function clearAllCirculars(): void {
  try {
    localStorage.setItem('masari_circulars_cleared', 'true');
    setStored(STORAGE_KEYS.CIRCULARS, []);
    void clearAllCloudCirculars();
  } catch (err) {
    console.error('Error clearing circulars', err);
  }
}

export function restoreDefaultCirculars(): Circular[] {
  try {
    localStorage.removeItem('masari_circulars_cleared');
    setStored(STORAGE_KEYS.CIRCULARS, INITIAL_CIRCULARS);
    return INITIAL_CIRCULARS;
  } catch {
    return INITIAL_CIRCULARS;
  }
}

export function addCircular(circular: Omit<Circular, 'id' | 'createdAt'>): Circular {
  localStorage.setItem('masari_circulars_cleared', 'false');
  const all = getCirculars();
  const newCircular: Circular = {
    ...circular,
    id: `circ_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  all.unshift(newCircular);
  saveCirculars(all);
  void pushCloudCircular(newCircular, true);
  return newCircular;
}

export function deleteCircular(circId: string): void {
  const all = getCirculars();
  const filtered = all.filter((c) => c.id !== circId);
  saveCirculars(filtered);
  void removeCloudCircular(circId);
}

// Notifications Operations
export function getNotifications(): AppNotification[] {
  const stored = getStored<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
  const storedIds = new Set(stored.map((n) => n.id));
  const missing = INITIAL_NOTIFICATIONS.filter((n) => !storedIds.has(n.id));
  if (missing.length > 0) {
    const merged = [...missing, ...stored];
    setStored(STORAGE_KEYS.NOTIFICATIONS, merged);
    return merged;
  }
  return stored;
}

export const NOTIFICATIONS_UPDATED_EVENT = 'injaz_notifications_updated';

export function saveNotifications(notifications: AppNotification[]): void {
  setStored(STORAGE_KEYS.NOTIFICATIONS, notifications);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT, { detail: notifications }));
  }
}

export function hydrateCloudNotificationsList(
  cloudNotifications: AppNotification[]
): { merged: AppNotification[]; newlyArrived: AppNotification[] } {
  const localList = getNotifications();
  const existingIds = new Set(localList.map((n) => n.id));
  const newlyArrived: AppNotification[] = [];

  const mapById = new Map<string, AppNotification>();
  for (const cn of cloudNotifications) {
    mapById.set(cn.id, cn);
    if (!existingIds.has(cn.id) && !cn.isRead) {
      newlyArrived.push(cn);
    }
  }
  for (const ln of localList) {
    if (!mapById.has(ln.id) && !ln.id.startsWith('cnotif_')) {
      mapById.set(ln.id, ln);
    }
  }

  const merged = Array.from(mapById.values());
  saveNotifications(merged);
  return { merged, newlyArrived };
}

export function markNotificationAsRead(notifId: string): AppNotification[] {
  const notifs = getNotifications().map((n) => (n.id === notifId ? { ...n, isRead: true } : n));
  saveNotifications(notifs);
  if (notifId.startsWith('cnotif_')) {
    void markCloudNotificationRead(notifId);
  }
  return notifs;
}

export function markAllNotificationsAsRead(): AppNotification[] {
  const notifs = getNotifications().map((n) => ({ ...n, isRead: true }));
  saveNotifications(notifs);
  void markAllCloudNotificationsRead();
  return notifs;
}

export function deleteNotification(notifId: string): AppNotification[] {
  const notifs = getNotifications().filter((n) => n.id !== notifId);
  saveNotifications(notifs);
  if (notifId.startsWith('cnotif_')) {
    void removeCloudNotification(notifId);
  }
  return notifs;
}

export function addNotification(notif: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>): AppNotification {
  const all = getNotifications();
  const newNotif: AppNotification = {
    ...notif,
    id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    timestamp: 'الآن',
    isRead: false,
  };
  all.unshift(newNotif);
  saveNotifications(all);
  return newNotif;
}

// Schools Directory (Directory grouped by stages: رياض أطفال، ابتدائي، متوسط، ثانوي)
export const DEFAULT_SCHOOLS: SchoolItem[] = [
  // رياض أطفال (Kindergarten)
  { id: 'sch_kg_1', name: 'روضة الشامية', stage: 'رياض أطفال', district: 'منطقة العاصمة التعليمية' },
  { id: 'sch_kg_2', name: 'روضة الأريج', stage: 'رياض أطفال', district: 'منطقة حولي التعليمية' },
  { id: 'sch_kg_3', name: 'روضة الدعية', stage: 'رياض أطفال', district: 'منطقة العاصمة التعليمية' },
  { id: 'sch_kg_4', name: 'روضة النوير', stage: 'رياض أطفال', district: 'منطقة الفروانية التعليمية' },
  { id: 'sch_kg_5', name: 'روضة الأمل', stage: 'رياض أطفال', district: 'منطقة الأحمدي التعليمية' },
  { id: 'sch_kg_6', name: 'روضة المنصور', stage: 'رياض أطفال', district: 'منطقة الجهراء التعليمية' },

  // الابتدائي (Elementary)
  { id: 'sch_p_1', name: 'مدرسة أم المرادم الابتدائية للبنات', stage: 'ابتدائي', district: 'منطقة الأحمدي التعليمية' },
  { id: 'sch_p_2', name: 'مدرسة سعد بن أبي وقاص الابتدائية للبنين', stage: 'ابتدائي', district: 'منطقة العاصمة التعليمية' },
  { id: 'sch_p_3', name: 'مدرسة عبدالمحسن البحر الابتدائية', stage: 'ابتدائي', district: 'منطقة حولي التعليمية' },
  { id: 'sch_p_4', name: 'مدرسة معاذة الغفارية الابتدائية للبنات', stage: 'ابتدائي', district: 'منطقة الفروانية التعليمية' },
  { id: 'sch_p_5', name: 'مدرسة كاظمة الابتدائية للبنين', stage: 'ابتدائي', district: 'منطقة الجهراء التعليمية' },
  { id: 'sch_p_6', name: 'مدرسة النبراس النموذجية الابتدائية', stage: 'ابتدائي', district: 'منطقة مبارك الكبير التعليمية' },

  // المتوسط (Middle School)
  { id: 'sch_m_1', name: 'مدرسة مشعان الخضير المشعان المتوسطة للبنين', stage: 'متوسط', district: 'منطقة حولي التعليمية' },
  { id: 'sch_m_2', name: 'مدرسة معن بن زائدة المتوسطة للبنين', stage: 'متوسط', district: 'منطقة العاصمة التعليمية' },
  { id: 'sch_m_3', name: 'مدرسة الفيحاء المتوسطة للبنات', stage: 'متوسط', district: 'منطقة العاصمة التعليمية' },
  { id: 'sch_m_4', name: 'مدرسة ابن رشد المتوسطة للبنين', stage: 'متوسط', district: 'منطقة الفروانية التعليمية' },
  { id: 'sch_m_5', name: 'مدرسة القادسية المتوسطة للبنات', stage: 'متوسط', district: 'منطقة العاصمة التعليمية' },
  { id: 'sch_m_6', name: 'مدرسة حولي المتوسطة للبنين', stage: 'متوسط', district: 'منطقة حولي التعليمية' },

  // الثانوي (High School)
  { id: 'sch_s_1', name: 'ثانوية الروضة للبنات', stage: 'ثانوي', district: 'منطقة العاصمة التعليمية' },
  { id: 'sch_s_2', name: 'ثانوية صالح الرويح للبنين', stage: 'ثانوي', district: 'منطقة العاصمة التعليمية' },
  { id: 'sch_s_3', name: 'ثانوية كيفان للبنين', stage: 'ثانوي', district: 'منطقة العاصمة التعليمية' },
  { id: 'sch_s_4', name: 'ثانوية الفروانية للبنات', stage: 'ثانوي', district: 'منطقة الفروانية التعليمية' },
  { id: 'sch_s_5', name: 'ثانوية صباح السالم للبنين', stage: 'ثانوي', district: 'منطقة مبارك الكبير التعليمية' },
  { id: 'sch_s_6', name: 'ثانوية يوسف بن عيسى للبنين', stage: 'ثانوي', district: 'منطقة العاصمة التعليمية' },
  { id: 'sch_s_7', name: 'ثانوية دسمان النموذجية', stage: 'ثانوي', district: 'منطقة العاصمة التعليمية' },
];

export function getSchools(): SchoolItem[] {
  const stored = getStored<SchoolItem[]>(STORAGE_KEYS.SCHOOLS, []);
  if (!stored || stored.length === 0) {
    setStored(STORAGE_KEYS.SCHOOLS, DEFAULT_SCHOOLS);
    return DEFAULT_SCHOOLS;
  }
  return stored;
}

export function saveSchools(schools: SchoolItem[]): void {
  setStored(STORAGE_KEYS.SCHOOLS, schools);
}

export function hydrateCloudSchoolsList(cloudSchools: SchoolItem[]): SchoolItem[] {
  const localSchools = getSchools();
  const mapById = new Map<string, SchoolItem>();
  for (const s of cloudSchools) {
    mapById.set(s.id, s);
  }
  for (const ls of localSchools) {
    if (!mapById.has(ls.id)) {
      mapById.set(ls.id, ls);
    }
  }
  const merged = Array.from(mapById.values());
  saveSchools(merged);
  return merged;
}

export function addSchool(name: string, stage: SchoolStageType, district?: string): SchoolItem {
  const all = getSchools();
  const newSchool: SchoolItem = {
    id: `sch_${Date.now()}`,
    name: name.trim(),
    stage,
    district: district || 'منطقة العاصمة التعليمية',
    createdAt: new Date().toISOString(),
  };
  all.push(newSchool);
  saveSchools(all);
  void pushCloudSchool(newSchool);
  return newSchool;
}

export function deleteSchool(id: string): void {
  const all = getSchools();
  const filtered = all.filter((s) => s.id !== id);
  saveSchools(filtered);
  void removeCloudSchool(id);
}

// Full Data Backup & Restore
export function exportAllData(): string {
  const data = {
    version: '1.0',
    exportDate: new Date().toISOString(),
    users: getUsers(),
    tasks: getTasks(),
    achievements: getAchievements(),
    circulars: getCirculars(),
    schools: getSchools(),
  };
  return JSON.stringify(data, null, 2);
}

export function importAllData(jsonStr: string): boolean {
  try {
    const data = JSON.parse(jsonStr);
    let mergedMap = new Map<string, string>();
    if (data.users && Array.isArray(data.users)) {
      const deduped = deduplicateUsersSafely(data.users);
      mergedMap = deduped.mergedIdMap;
      setStored(STORAGE_KEYS.USERS, deduped.users);
    }
    if (data.tasks && Array.isArray(data.tasks)) {
      const remappedTasks =
        mergedMap.size > 0
          ? data.tasks.map((t: Task) =>
              t.userId && mergedMap.has(t.userId) ? { ...t, userId: mergedMap.get(t.userId)! } : t
            )
          : data.tasks;
      saveTasks(remappedTasks);
    }
    if (data.achievements && Array.isArray(data.achievements)) {
      const remappedAch =
        mergedMap.size > 0
          ? data.achievements.map((a: Achievement) =>
              a.userId && mergedMap.has(a.userId) ? { ...a, userId: mergedMap.get(a.userId)! } : a
            )
          : data.achievements;
      saveAchievements(remappedAch);
    }
    if (data.circulars && Array.isArray(data.circulars)) saveCirculars(data.circulars);
    if (data.schools && Array.isArray(data.schools)) saveSchools(data.schools);
    return true;
  } catch (err) {
    console.error('Failed to import data', err);
    return false;
  }
}

export function resetToDefaults(): void {
  setStored(STORAGE_KEYS.USERS, DEFAULT_USERS);
  setStored(STORAGE_KEYS.TASKS, INITIAL_TASKS);
  setStored(STORAGE_KEYS.ACHIEVEMENTS, INITIAL_ACHIEVEMENTS);
  setStored(STORAGE_KEYS.CIRCULARS, INITIAL_CIRCULARS);
  setStored(STORAGE_KEYS.SCHOOLS, DEFAULT_SCHOOLS);
  setActiveUserId(DEFAULT_USERS[0].id);
}

// Biometric Phone Face ID Operations
export function saveFaceIdAuth(userId: string): void {
  const users = getUsers();
  const index = users.findIndex((u) => u.id === userId);
  if (index !== -1) {
    users[index].hasFaceIdEnabled = true;
    users[index].lastFaceIdAuthAt = new Date().toISOString();
    saveUsers(users);
  }
  localStorage.setItem('masari_face_id_last_user_id', userId);
}

export function getLastFaceIdUserId(): string | null {
  return localStorage.getItem('masari_face_id_last_user_id');
}

// ==========================================
// مهام المعلم الكويتي (Teacher Tasks & Duties)
// ==========================================

export const INITIAL_TEACHER_TASKS: TeacherTask[] = [
  {
    id: 'tt_1',
    userId: 'user_1',
    title: 'إعداد وتحضير درس نموذجي (المنهج الوطني الكويتي - الكفايات)',
    description: 'تجهيز أهداف الدرس ونواتج التعلم والوسائل التفاعلية وعروض تيمز للوحدة التعليمية.',
    category: 'تحضير الدروس والخطط',
    priority: 'high',
    subject: 'العلوم العامة',
    gradeLevel: 'الصف الثامن / 1',
    period: 'الحصة الثانية',
    dueDate: new Date(Date.now() + 86400000 * 1).toISOString().split('T')[0],
    status: 'in_progress',
    subtasks: [
      { id: 'st_1', title: 'صياغة نواتج التعلم المعرفية والمهارية والوجدانية', completed: true },
      { id: 'st_2', title: 'إعداد ورقة العمل التفاعلية والأنشطة الصفية', completed: true },
      { id: 'st_3', title: 'رفع المحتوى الإثرائي على منصة تيمز وبوابة الكويت التعليمية', completed: false },
    ],
    notes: 'مراجعة معايير الكفايات المعتمدة مع رئيس القسم قبل الحصة.',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'tt_2',
    userId: 'user_1',
    title: 'رصد وتدقيق درجات التقويم التكويني الثاني والاختبار القصير',
    description: 'تصحيح أوراق الاختبارات القصيرة ورصد الدرجات في سجل المعلم الإلكتروني للعاصمة.',
    category: 'التقويم ورصد الدرجات',
    priority: 'high',
    subject: 'العلوم العامة',
    gradeLevel: 'الصف التاسع / 2',
    period: 'الحصة الرابعة',
    dueDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    status: 'in_progress',
    subtasks: [
      { id: 'st_4', title: 'تصحيح أوراق إجابات الطلاب ومراجعة نماذج الإجابة', completed: true },
      { id: 'st_5', title: 'إدخال الدرجات بسجل التقويم المعتمد', completed: false },
      { id: 'st_6', title: 'إرسال إشعارات التغذية الراجعة لأولياء الأمور', completed: false },
    ],
    notes: 'التسليم لرئيس القسم لاعتماد النتائج النهائية.',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'tt_3',
    userId: 'user_1',
    title: 'مناوبة طابور الصباح وتنظيم دخول وخروج الطلبة',
    description: 'الإشراف على النظام المدرسي الصباحي، السلام الوطني، وتنظيم انسيابية حركة الطلبة.',
    category: 'المناوبة والإشراف',
    priority: 'medium',
    dutyLocation: 'الساحة المدرسية الرئيسية - البوابة رقم 1',
    dueDate: new Date().toISOString().split('T')[0],
    status: 'completed',
    subtasks: [
      { id: 'st_7', title: 'التواجد في ساحة الطابور الساعة 7:15 صباحاً', completed: true },
      { id: 'st_8', title: 'متابعة انتظام طابور الفصول وتحية العلم', completed: true },
      { id: 'st_9', title: 'الإشراف على صعود الفصول للأدوار بانتظام', completed: true },
    ],
    notes: 'تمت المناوبة بالتعاون مع فريق الإشراف اليومي.',
    createdAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
  },
  {
    id: 'tt_4',
    userId: 'user_1',
    title: 'تنفيذ الخطة العلاجية لمهارات الفهم والاستيعاب للطلبة المتعثرين',
    description: 'جلسة تدريب علاجي مكثف لمعالجة جوانب الضعف التراكمي وتوثيق التحسن في سجل المتابعة.',
    category: 'الخطط العلاجية والفائقين',
    priority: 'medium',
    subject: 'العلوم العامة',
    gradeLevel: 'الصف الثامن / 3',
    period: 'حصة النشاط الإثرائي',
    dueDate: new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0],
    status: 'in_progress',
    subtasks: [
      { id: 'st_10', title: 'حصر قائمة الطلاب المستهدفين بالخطة العلاجية', completed: true },
      { id: 'st_11', title: 'تقديم بطاقات تدريب مبسطة وأسئلة متدرجة الصعوبة', completed: false },
      { id: 'st_12', title: 'قياس الأثر وإرفاق نتائج التقويم في ملف الإنجاز', completed: false },
    ],
    notes: 'إعداد تقرير تقدم لعرضه على التوجيه الفني.',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'tt_5',
    userId: 'user_1',
    title: 'حضور اجتماع القسم الفني الأسبوعي ومناقشة تقرير الموجه الزائر',
    description: 'الاجتماع الفني لمناقشة خطة توزيع المنهج والدروس الريادية وتبادل الزيارات الميدانية.',
    category: 'الاجتماعات الفنية والتطوير',
    priority: 'high',
    dutyLocation: 'قاعة الاجتماعات الفنية للقسم',
    dueDate: new Date(Date.now() + 86400000 * 4).toISOString().split('T')[0],
    status: 'in_progress',
    subtasks: [
      { id: 'st_13', title: 'إعداد كشف متابعة خطة سير المنهج الأسبوعي', completed: false },
      { id: 'st_14', title: 'توثيق توصيات رئيس القسم والموجه الفني', completed: false },
    ],
    notes: 'عرض نتائج الاختبارات التكوينية ومقارنة أداء الفصول.',
    createdAt: new Date().toISOString(),
  },
];

export function getTeacherTasks(userId?: string): TeacherTask[] {
  let tasks = getStored<TeacherTask[]>(STORAGE_KEYS.TEACHER_TASKS, []);
  if (!tasks || tasks.length === 0) {
    tasks = INITIAL_TEACHER_TASKS;
    setStored(STORAGE_KEYS.TEACHER_TASKS, tasks);
  }
  if (userId) {
    return tasks.filter((t) => t.userId === userId || t.userId === 'user_1');
  }
  return tasks;
}

export function saveTeacherTasks(tasks: TeacherTask[]): void {
  setStored(STORAGE_KEYS.TEACHER_TASKS, tasks);
}

export function addTeacherTask(task: Omit<TeacherTask, 'id' | 'createdAt'>): TeacherTask {
  const tasks = getTeacherTasks();
  const newTask: TeacherTask = {
    ...task,
    id: `tt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  tasks.unshift(newTask);
  saveTeacherTasks(tasks);
  void pushCloudTeacherTask(newTask);
  return newTask;
}

export function updateTeacherTask(updatedTask: TeacherTask): void {
  const tasks = getTeacherTasks();
  const index = tasks.findIndex((t) => t.id === updatedTask.id);
  if (index !== -1) {
    tasks[index] = updatedTask;
    saveTeacherTasks(tasks);
    void pushCloudTeacherTask(updatedTask);
  }
}

export function deleteTeacherTask(id: string): void {
  const tasks = getTeacherTasks();
  const filtered = tasks.filter((t) => t.id !== id);
  saveTeacherTasks(filtered);
  void removeCloudTeacherTask(id);
}

export function toggleTeacherTaskStatus(id: string): void {
  const tasks = getTeacherTasks();
  const task = tasks.find((t) => t.id === id);
  if (task) {
    const isCompleted = task.status === 'completed';
    task.status = isCompleted ? 'in_progress' : 'completed';
    task.completedAt = isCompleted ? undefined : new Date().toISOString();
    saveTeacherTasks(tasks);
    void pushCloudTeacherTask(task);
  }
}

export function toggleTeacherSubtask(taskId: string, subtaskId: string): void {
  const tasks = getTeacherTasks();
  const task = tasks.find((t) => t.id === taskId);
  if (task) {
    task.subtasks = task.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, completed: !st.completed } : st
    );
    // If all subtasks completed, mark task completed
    if (task.subtasks.length > 0 && task.subtasks.every((st) => st.completed)) {
      task.status = 'completed';
      task.completedAt = new Date().toISOString();
    }
    saveTeacherTasks(tasks);
    void pushCloudTeacherTask(task);
  }
}

// ========================================================
// سجل جميع المعلمين وأنصبة الحصص المدرسية (Teacher Quotas)
// ========================================================

export const DEFAULT_TEACHERS_QUOTA: TeacherQuotaItem[] = [
  {
    id: 'tq_1',
    name: 'أحمد ناجي الحبيشي',
    civilId: '',
    employeeNumber: 'KW-48291',
    subject: 'العلوم العامة',
    department: 'قسم العلوم الطبيعية',
    stage: 'ثانوي',
    schoolName: 'ثانوية عبد الله المبارك الصباح للبنين',
    weeklyQuota: 14,
    actualClassesAssigned: 14,
    reserveClassesCount: 1,
    phone: '+965 9988 1234',
    avatarColor: 'bg-emerald-600',
    attendanceRate: 100,
    assignedClasses: [
      { grade: 'عاشر / 1', period: 'الحصة الأولى (07:35 - 08:20 ص)', room: 'مختبر الأحياء 1', dayOfWeek: 'الأحد' },
      { grade: 'عاشر / 2', period: 'الحصة الثالثة (09:15 - 10:00 ص)', room: 'مختبر الأحياء 1', dayOfWeek: 'الأحد' },
      { grade: 'حادي عشر علمي / 1', period: 'الحصة الخامسة (11:15 - 12:00 م)', room: 'قاعة 12', dayOfWeek: 'الإثنين' },
      { grade: 'حادي عشر علمي / 2', period: 'الحصة الثانية (08:25 - 09:10 ص)', room: 'قاعة 14', dayOfWeek: 'الثلاثاء' },
      { grade: 'ثاني عشر علمي / 1', period: 'الحصة الرابعة (10:25 - 11:10 ص)', room: 'مختبر الأحياء 1', dayOfWeek: 'الأربعاء' },
    ],
  },
  {
    id: 'tq_2',
    name: 'يوسف فهد الكندري',
    civilId: '289110203456',
    employeeNumber: 'KW-51029',
    subject: 'الرياضيات',
    department: 'قسم الرياضيات',
    stage: 'متوسط',
    schoolName: 'مدرسة سيف الدولة المتوسطة للبنين',
    weeklyQuota: 14,
    actualClassesAssigned: 15,
    reserveClassesCount: 2,
    phone: '+965 9772 3451',
    avatarColor: 'bg-blue-600',
    attendanceRate: 98,
    assignedClasses: [
      { grade: 'سابع / 1', period: 'الحصة الثانية', room: 'قاعة 8', dayOfWeek: 'الأحد' },
      { grade: 'سابع / 2', period: 'الحصة الرابعة', room: 'قاعة 9', dayOfWeek: 'الإثنين' },
      { grade: 'ثامن / 1', period: 'الحصة الأولى', room: 'قاعة 10', dayOfWeek: 'الثلاثاء' },
      { grade: 'تاسع / 3', period: 'الحصة الثالثة', room: 'قاعة 15', dayOfWeek: 'الأربعاء' },
    ],
  },
  {
    id: 'tq_3',
    name: 'عبد الله سالم المطيري',
    civilId: '292041509876',
    employeeNumber: 'KW-62810',
    subject: 'اللغة العربية',
    department: 'قسم اللغة العربية',
    stage: 'متوسط',
    schoolName: 'مدرسة سيف الدولة المتوسطة للبنين',
    weeklyQuota: 14,
    actualClassesAssigned: 14,
    reserveClassesCount: 1,
    phone: '+965 9441 8899',
    avatarColor: 'bg-teal-600',
    attendanceRate: 99,
    assignedClasses: [
      { grade: 'سابع / 3', period: 'الحصة الأولى', room: 'قاعة 7', dayOfWeek: 'الأحد' },
      { grade: 'ثامن / 2', period: 'الحصة الثالثة', room: 'قاعة 11', dayOfWeek: 'الإثنين' },
      { grade: 'تاسع / 1', period: 'الحصة الرابعة', room: 'قاعة 13', dayOfWeek: 'الخميس' },
    ],
  },
  {
    id: 'tq_4',
    name: 'مشاري خالد الرشيدي',
    civilId: '291072401928',
    employeeNumber: 'KW-55401',
    subject: 'اللغة الإنجليزية',
    department: 'قسم اللغة الإنجليزية',
    stage: 'متوسط',
    schoolName: 'مدرسة سيف الدولة المتوسطة للبنين',
    weeklyQuota: 14,
    actualClassesAssigned: 14,
    reserveClassesCount: 2,
    phone: '+965 9883 2190',
    avatarColor: 'bg-indigo-600',
    attendanceRate: 97,
    assignedClasses: [
      { grade: 'سابع / 2', period: 'الحصة الثالثة', room: 'مختبر اللغات', dayOfWeek: 'الأحد' },
      { grade: 'ثامن / 1', period: 'الحصة الثانية', room: 'قاعة 10', dayOfWeek: 'الثلاثاء' },
      { grade: 'تاسع / 2', period: 'الحصة الخامسة', room: 'قاعة 14', dayOfWeek: 'الأربعاء' },
    ],
  },
  {
    id: 'tq_5',
    name: 'فهد مبارك العازمي',
    civilId: '288091807765',
    employeeNumber: 'KW-43190',
    subject: 'التربية الإسلامية',
    department: 'قسم التربية الإسلامية والقرآن الكريم',
    stage: 'متوسط',
    schoolName: 'مدرسة سيف الدولة المتوسطة للبنين',
    weeklyQuota: 12,
    actualClassesAssigned: 12,
    reserveClassesCount: 1,
    phone: '+965 9901 4455',
    avatarColor: 'bg-amber-600',
    attendanceRate: 100,
    assignedClasses: [
      { grade: 'سابع / 1', period: 'الحصة الرابعة', room: 'مسجد المدرسة', dayOfWeek: 'الأحد' },
      { grade: 'ثامن / 3', period: 'الحصة الأولى', room: 'مسجد المدرسة', dayOfWeek: 'الثلاثاء' },
      { grade: 'تاسع / 1', period: 'الحصة الثانية', room: 'مسجد المدرسة', dayOfWeek: 'الخميس' },
    ],
  },
  {
    id: 'tq_6',
    name: 'جاسم محمد الشمري',
    civilId: '293021904432',
    employeeNumber: 'KW-70119',
    subject: 'الاجتماعيات والتاريخ',
    department: 'قسم الاجتماعيات',
    stage: 'متوسط',
    schoolName: 'مدرسة سيف الدولة المتوسطة للبنين',
    weeklyQuota: 14,
    actualClassesAssigned: 13,
    reserveClassesCount: 1,
    phone: '+965 9662 1100',
    avatarColor: 'bg-rose-600',
    attendanceRate: 96,
    assignedClasses: [
      { grade: 'سابع / 2', period: 'الحصة الخامسة', room: 'قاعة الاجتماعيات', dayOfWeek: 'الأحد' },
      { grade: 'ثامن / 2', period: 'الحصة الأولى', room: 'قاعة الاجتماعيات', dayOfWeek: 'الإثنين' },
      { grade: 'تاسع / 2', period: 'الحصة الثالثة', room: 'قاعة الاجتماعيات', dayOfWeek: 'الأربعاء' },
    ],
  },
  {
    id: 'tq_7',
    name: 'سعود عبد العزيز الدوسري',
    civilId: '294061208811',
    employeeNumber: 'KW-81203',
    subject: 'الحاسوب وتكنولوجيا المعلومات',
    department: 'قسم الحاسوب',
    stage: 'متوسط',
    schoolName: 'مدرسة سيف الدولة المتوسطة للبنين',
    weeklyQuota: 12,
    actualClassesAssigned: 12,
    reserveClassesCount: 2,
    phone: '+965 9002 9944',
    avatarColor: 'bg-cyan-600',
    attendanceRate: 99,
    assignedClasses: [
      { grade: 'سابع / 1', period: 'الحصة الأولى', room: 'مختبر الحاسوب 1', dayOfWeek: 'الإثنين' },
      { grade: 'ثامن / 1', period: 'الحصة الرابعة', room: 'مختبر الحاسوب 2', dayOfWeek: 'الثلاثاء' },
      { grade: 'تاسع / 1', period: 'الحصة الثانية', room: 'مختبر الحاسوب 1', dayOfWeek: 'الخميس' },
    ],
  },
  {
    id: 'tq_8',
    name: 'ناصر بدر الهاجري',
    civilId: '287121005544',
    employeeNumber: 'KW-38910',
    subject: 'التربية البدنية والصحية',
    department: 'قسم التربية البدنية',
    stage: 'متوسط',
    schoolName: 'مدرسة سيف الدولة المتوسطة للبنين',
    weeklyQuota: 14,
    actualClassesAssigned: 14,
    reserveClassesCount: 1,
    phone: '+965 9112 5566',
    avatarColor: 'bg-emerald-700',
    attendanceRate: 100,
    assignedClasses: [
      { grade: 'سابع / 3', period: 'الحصة الثانية', room: 'الصالة الرياضية', dayOfWeek: 'الأحد' },
      { grade: 'ثامن / 2', period: 'الحصة الخامسة', room: 'الملعب العشبي', dayOfWeek: 'الإثنين' },
      { grade: 'تاسع / 3', period: 'الحصة الأولى', room: 'الصالة الرياضية', dayOfWeek: 'الأربعاء' },
    ],
  },
  {
    id: 'tq_9',
    name: 'طلال إبراهيم الفيلكاوي',
    civilId: '290081403322',
    employeeNumber: 'KW-49912',
    subject: 'التربية الفنية',
    department: 'قسم التربية الفنية والموسيقية',
    stage: 'متوسط',
    schoolName: 'مدرسة سيف الدولة المتوسطة للبنين',
    weeklyQuota: 12,
    actualClassesAssigned: 12,
    reserveClassesCount: 1,
    phone: '+965 9553 7788',
    avatarColor: 'bg-purple-600',
    attendanceRate: 98,
    assignedClasses: [
      { grade: 'سابع / 1', period: 'الحصة الثالثة', room: 'مرسم الفنية', dayOfWeek: 'الإثنين' },
      { grade: 'ثامن / 3', period: 'الحصة الثانية', room: 'مرسم الفنية', dayOfWeek: 'الأربعاء' },
      { grade: 'تاسع / 1', period: 'الحصة الرابعة', room: 'مرسم الفنية', dayOfWeek: 'الخميس' },
    ],
  },
  {
    id: 'tq_10',
    name: 'د. حمد عيسى البلوشي',
    civilId: '285032109988',
    employeeNumber: 'KW-29001',
    subject: 'الكيمياء والفيزياء',
    department: 'قسم العلوم الطبيعية المتقدمة',
    stage: 'ثانوي',
    schoolName: 'ثانوية عبد الله المبارك الصباح',
    weeklyQuota: 12,
    actualClassesAssigned: 12,
    reserveClassesCount: 1,
    phone: '+965 9332 1199',
    avatarColor: 'bg-violet-600',
    attendanceRate: 100,
    assignedClasses: [
      { grade: 'عاشر / 1', period: 'الحصة الأولى', room: 'مختبر الكيمياء', dayOfWeek: 'الأحد' },
      { grade: 'حادي عشر علمي / 2', period: 'الحصة الثالثة', room: 'مختبر الفيزياء', dayOfWeek: 'الثلاثاء' },
      { grade: 'ثاني عشر علمي / 1', period: 'الحصة الرابعة', room: 'مختبر الكيمياء', dayOfWeek: 'الخميس' },
    ],
  },
];

export const DEFAULT_CLASS_ATTENDANCES: ClassBiometricAttendance[] = [
  {
    id: 'att_1',
    teacherId: 'tq_1',
    teacherName: 'أحمد ناجي الحبيشي',
    teacherCivilId: 'KW-48291',
    subject: 'العلوم العامة',
    gradeLevel: 'الصف الثامن / 1',
    period: 'الحصة الأولى',
    roomNumber: 'مختبر العلوم 1',
    schoolName: 'مدرسة سيف الدولة المتوسطة للبنين',
    verifiedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    verificationMethod: 'face_id',
    biometricConfidence: 99.8,
    deviceInfo: 'Apple iPhone 16 Pro (iOS Face ID)',
    deviceType: 'iphone',
    attendanceCode: 'KW-ATT-IPHONE-482109',
    gpsLocation: 'نطاق الحرم المدرسي - العاصمة (دقة 3 أمتار)',
    photoUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480"><rect width="480" height="480" fill="%230f172a"/><circle cx="240" cy="200" r="85" fill="%23059669"/><text x="240" y="222" font-size="55" font-family="sans-serif" font-weight="bold" fill="%23ffffff" text-anchor="middle">م</text><rect y="400" width="480" height="80" fill="%23020617" opacity="0.95"/><text x="460" y="430" font-size="14" font-family="sans-serif" font-weight="bold" fill="%2310b981" text-anchor="end">العاصمة</text><text x="460" y="455" font-size="12" font-family="sans-serif" fill="%23ffffff" text-anchor="end">مدير النظام · مختبر العلوم 1 · الحصة الأولى</text><circle cx="45" cy="440" r="20" fill="%2310b981"/><text x="45" y="446" font-size="16" font-family="sans-serif" font-weight="bold" fill="%23020617" text-anchor="middle">✓</text></svg>',
    status: 'present_verified',
    notes: 'تم التحقق من الحضور الصفي بنجاح عبر Face ID ومطابقة الجدول المدرسي.',
  },
  {
    id: 'att_2',
    teacherId: 'tq_2',
    teacherName: 'يوسف فهد الكندري',
    teacherCivilId: '289110203456',
    subject: 'الرياضيات',
    gradeLevel: 'الصف السابع / 1',
    period: 'الحصة الثانية',
    roomNumber: 'قاعة 8',
    schoolName: 'مدرسة سيف الدولة المتوسطة للبنين',
    verifiedAt: new Date(Date.now() - 3600000 * 1).toISOString(),
    verificationMethod: 'fingerprint',
    biometricConfidence: 99.5,
    deviceInfo: 'Samsung Galaxy S24 Ultra (Android Biometric)',
    deviceType: 'android',
    attendanceCode: 'KW-ATT-ANDROID-839201',
    gpsLocation: 'نطاق الحرم المدرسي - العاصمة (دقة 4 أمتار)',
    photoUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480"><rect width="480" height="480" fill="%230f172a"/><circle cx="240" cy="200" r="85" fill="%230284c7"/><text x="240" y="222" font-size="55" font-family="sans-serif" font-weight="bold" fill="%23ffffff" text-anchor="middle">ي</text><rect y="400" width="480" height="80" fill="%23020617" opacity="0.95"/><text x="460" y="430" font-size="14" font-family="sans-serif" font-weight="bold" fill="%2338bdf8" text-anchor="end">العاصمة</text><text x="460" y="455" font-size="12" font-family="sans-serif" fill="%23ffffff" text-anchor="end">يوسف فهد الكندري · قاعة 8 · الحصة الثانية</text><circle cx="45" cy="440" r="20" fill="%230284c7"/><text x="45" y="446" font-size="16" font-family="sans-serif" font-weight="bold" fill="%23020617" text-anchor="middle">✓</text></svg>',
    status: 'present_verified',
    notes: 'بصمة حضور معتمدة ومطابقة لجدول الحصص الأسبوعي بنظام أندرويد.',
  },
];

export function getTeachersQuota(): TeacherQuotaItem[] {
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(STORAGE_KEYS.TEACHERS_QUOTA);
    if (raw !== null) {
      const parsed = getStored<TeacherQuotaItem[] | null>(STORAGE_KEYS.TEACHERS_QUOTA, null);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  }
  const items = DEFAULT_TEACHERS_QUOTA;
  setStored(STORAGE_KEYS.TEACHERS_QUOTA, items);
  return items;
}

export function saveTeachersQuota(items: TeacherQuotaItem[]): void {
  setStored(STORAGE_KEYS.TEACHERS_QUOTA, items);
}

export function checkTeacherQuotaUniqueness(
  name: string,
  civilId: string,
  excludeId?: string
): UserUniquenessCheck {
  const cleanName = cleanExactFullName(name);
  const cleanCivil = normalizeKuwaitCivilId(civilId);
  if (!isValidKuwaitCivilId(cleanCivil)) {
    return {
      valid: false,
      field: 'civilId',
      error: 'الرقم المدني الكويتي للمعلم يجب أن يتكون من 12 رقماً إنجليزياً صحيحاً.',
    };
  }
  const items = getTeachersQuota();
  const nameTaken = items.some((t) => (!excludeId || t.id !== excludeId) && doIdentityNamesConflict(t.name, cleanName));
  const civilTaken = items.some(
    (t) => (!excludeId || t.id !== excludeId) && normalizeKuwaitCivilId(t.civilId) === cleanCivil
  );
  if (nameTaken && civilTaken) {
    return { valid: false, field: 'both', error: 'اسم المعلم والرقم المدني مسجلان مسبقاً في كشف الأنصبة.' };
  }
  if (civilTaken) {
    return { valid: false, field: 'civilId', error: 'الرقم المدني مسجل مسبقاً لمعلم آخر في كشف الأنصبة.' };
  }
  if (nameTaken) {
    return { valid: false, field: 'name', error: 'اسم المعلم متطابق أو متشابه ثلاثياً مع معلم مسجل مسبقاً.' };
  }
  return { valid: true };
}

export function addTeacherQuota(item: Omit<TeacherQuotaItem, 'id'>): TeacherQuotaItem {
  const items = getTeachersQuota();
  const cleanCivil = normalizeKuwaitCivilId(item.civilId);
  const cleanName = cleanExactFullName(item.name);
  const check = checkTeacherQuotaUniqueness(cleanName, cleanCivil);
  if (!check.valid) {
    throw new Error(check.error || 'بيانات المعلم مكررة أو غير صالحة.');
  }
  const newItem: TeacherQuotaItem = {
    ...item,
    name: cleanName,
    civilId: cleanCivil,
    id: `tq_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
  };
  items.unshift(newItem);
  saveTeachersQuota(items);
  return newItem;
}

export function updateTeacherQuota(updatedItem: TeacherQuotaItem): void {
  const items = getTeachersQuota();
  const index = items.findIndex((t) => t.id === updatedItem.id);
  if (index !== -1) {
    const cleanCivil = normalizeKuwaitCivilId(updatedItem.civilId);
    const cleanName = cleanExactFullName(updatedItem.name);
    const check = checkTeacherQuotaUniqueness(cleanName, cleanCivil, updatedItem.id);
    if (!check.valid) {
      throw new Error(check.error || 'بيانات المعلم مكررة أو غير صالحة.');
    }
    items[index] = {
      ...updatedItem,
      name: cleanName,
      civilId: cleanCivil,
    };
    saveTeachersQuota(items);
  }
}

export function deleteTeacherQuota(id: string): void {
  const items = getTeachersQuota();
  const filtered = items.filter((t) => t.id !== id);
  saveTeachersQuota(filtered);
}

export function getClassAttendances(): ClassBiometricAttendance[] {
  let items = getStored<ClassBiometricAttendance[]>(STORAGE_KEYS.CLASS_ATTENDANCE, []);
  if (!items || items.length === 0) {
    items = DEFAULT_CLASS_ATTENDANCES;
    setStored(STORAGE_KEYS.CLASS_ATTENDANCE, items);
  }
  return items;
}

export function saveClassAttendances(items: ClassBiometricAttendance[]): void {
  setStored(STORAGE_KEYS.CLASS_ATTENDANCE, items);
}

export function addClassAttendance(
  att: Omit<ClassBiometricAttendance, 'id' | 'verifiedAt'>
): ClassBiometricAttendance {
  const items = getClassAttendances();
  const newAtt: ClassBiometricAttendance = {
    ...att,
    id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    verifiedAt: new Date().toISOString(),
  };
  items.unshift(newAtt);
  saveClassAttendances(items);
  return newAtt;
}

// ========================================================
// Presence Biometric System (بصمة إثبات التواجد أثناء الدوام - ديوان الخدمة المدنية)
// ========================================================

export const DEFAULT_PRESENCE_SETTINGS: PresenceReminderSettings = {
  isEnabled: true,
  scheduledTime: '10:30',
  soundEnabled: true,
  browserNotificationsEnabled: true,
  repeatDaily: true,
};

export function getPresenceSettings(): PresenceReminderSettings {
  return getStored<PresenceReminderSettings>(STORAGE_KEYS.PRESENCE_SETTINGS, DEFAULT_PRESENCE_SETTINGS);
}

export function savePresenceSettings(settings: PresenceReminderSettings): void {
  setStored(STORAGE_KEYS.PRESENCE_SETTINGS, settings);
}

export const PRESENCE_LOGS_UPDATED_EVENT = 'masari:presence-logs-updated';

export function getPresenceLogs(userId?: string): PresenceAttendanceRecord[] {
  const items = getStored<PresenceAttendanceRecord[]>(STORAGE_KEYS.PRESENCE_LOGS, []);
  if (!userId) return items;
  return items.filter((rec) => rec.userId === userId);
}

export function savePresenceLogs(items: PresenceAttendanceRecord[]): void {
  setStored(STORAGE_KEYS.PRESENCE_LOGS, items);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PRESENCE_LOGS_UPDATED_EVENT, { detail: items }));
  }
}

export function deletePresenceRecord(
  recordId: string,
  userId?: string
): PresenceAttendanceRecord[] {
  const all = getStored<PresenceAttendanceRecord[]>(STORAGE_KEYS.PRESENCE_LOGS, []);
  const filtered = all.filter((item) => item.id !== recordId);
  savePresenceLogs(filtered);
  void removeCloudPresenceRecord(recordId);
  return userId ? filtered.filter((item) => item.userId === userId) : filtered;
}

function getPresenceRecordLocalDateKey(rec: Pick<PresenceAttendanceRecord, 'timestamp'>): string {
  const parsed = new Date(rec.timestamp);
  if (!isNaN(parsed.getTime())) {
    return getTodayDateKeyLocal(parsed);
  }
  return (rec.timestamp || '').split('T')[0] || getTodayDateKeyLocal();
}

function extractPresenceRecordCreatedMs(rec: Pick<PresenceAttendanceRecord, 'id' | 'timestamp'>): number {
  const idMatch = (rec.id || '').match(/^(?:pres|punch)_(\d{10,15})/);
  if (idMatch) {
    const ms = Number(idMatch[1]);
    if (Number.isFinite(ms)) return ms;
  }
  const ts = new Date(rec.timestamp).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function addPresenceRecord(
  record: Omit<PresenceAttendanceRecord, 'id' | 'timestamp'> & { timestamp?: string }
): PresenceAttendanceRecord {
  const items = getStored<PresenceAttendanceRecord[]>(STORAGE_KEYS.PRESENCE_LOGS, []);
  const now = new Date();
  const targetTimestamp = record.timestamp || now.toISOString();
  const targetDateKey = getPresenceRecordLocalDateKey({ timestamp: targetTimestamp });

  const supersededSameDay = items.filter(
    (item) =>
      item.userId === record.userId &&
      item.punchType === record.punchType &&
      getPresenceRecordLocalDateKey(item) === targetDateKey
  );
  const existingSame = supersededSameDay[0];

  const newRec: PresenceAttendanceRecord = {
    ...record,
    attendanceSheetImageUrl:
      record.attendanceSheetImageUrl !== undefined
        ? record.attendanceSheetImageUrl
        : existingSame?.attendanceSheetImageUrl,
    attendanceSheetImageName:
      record.attendanceSheetImageName !== undefined
        ? record.attendanceSheetImageName
        : existingSame?.attendanceSheetImageName,
    attendanceSheetAttachedAt:
      record.attendanceSheetAttachedAt !== undefined
        ? record.attendanceSheetAttachedAt
        : existingSame?.attendanceSheetAttachedAt,
    id: `pres_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    timestamp: targetTimestamp,
  };

  // Deduplicate previous punch of the same type for this user on this local day
  const filtered = items.filter(
    (item) =>
      !(
        item.userId === record.userId &&
        item.punchType === record.punchType &&
        getPresenceRecordLocalDateKey(item) === targetDateKey
      )
  );

  filtered.unshift(newRec);
  savePresenceLogs(filtered);
  for (const oldRec of supersededSameDay) {
    void removeCloudPresenceRecord(oldRec.id);
  }
  void pushCloudPresenceRecord(newRec);
  return newRec;
}

export function syncTodayCheckInSheetAttachment(
  userId: string,
  attachment: { imageUrl: string; fileName: string; attachedAt: string } | null
): void {
  const items = getStored<PresenceAttendanceRecord[]>(STORAGE_KEYS.PRESENCE_LOGS, []);
  const todayKey = getTodayDateKeyLocal();
  let updated = false;
  const next = items.map((item) => {
    if (
      item.userId === userId &&
      item.punchType === 'check_in' &&
      getPresenceRecordLocalDateKey(item) === todayKey
    ) {
      updated = true;
      return {
        ...item,
        attendanceSheetImageUrl: attachment?.imageUrl,
        attendanceSheetImageName: attachment?.fileName,
        attendanceSheetAttachedAt: attachment?.attachedAt,
      };
    }
    return item;
  });
  if (updated) {
    savePresenceLogs(next);
  }
}

export function getTodayPresenceRecord(userId?: string): PresenceAttendanceRecord | null {
  const logs = getPresenceLogs(userId);
  if (!logs || logs.length === 0) return null;
  const todayKey = getTodayDateKeyLocal();
  const found = logs.find((rec) => getPresenceRecordLocalDateKey(rec) === todayKey);
  return found || null;
}

export function getTodayPunchRecord(
  userId: string | undefined,
  punchType: WorkPunchType
): PresenceAttendanceRecord | null {
  const logs = getPresenceLogs(userId);
  if (!logs || logs.length === 0) return null;
  const todayKey = getTodayDateKeyLocal();
  const found = logs.find(
    (rec) =>
      getPresenceRecordLocalDateKey(rec) === todayKey &&
      (rec.punchType === punchType || (!rec.punchType && punchType === 'presence'))
  );
  return found || null;
}

export function getTodayAllPunches(userId?: string): {
  checkIn: PresenceAttendanceRecord | null;
  presence: PresenceAttendanceRecord | null;
  checkOut: PresenceAttendanceRecord | null;
} {
  return {
    checkIn: getTodayPunchRecord(userId, 'check_in'),
    presence: getTodayPunchRecord(userId, 'presence'),
    checkOut: getTodayPunchRecord(userId, 'check_out'),
  };
}

export const AUTO_EXEMPT_PRESENCE_CODE_PREFIX = 'KW-PR-EXEMPT-';

export function isAutoExemptPresenceRecord(
  record?: PresenceAttendanceRecord | null
): boolean {
  return Boolean(record?.verificationCode?.startsWith(AUTO_EXEMPT_PRESENCE_CODE_PREFIX));
}

/**
 * Automatically creates or updates today's exempt presence record when a qualifying
 * work permission is saved. Preserves any real user biometric punch if already recorded.
 */
export function syncAutoExemptPresenceRecord(params: {
  user: UserProfile;
  permissionStart24: string;
  hasMorningPermission: boolean;
  windowRange24: string;
  exemptionReason: string;
}): { synced: boolean; record: PresenceAttendanceRecord | null } {
  const existingToday = getTodayPunchRecord(params.user.id, 'presence');
  if (existingToday && !isAutoExemptPresenceRecord(existingToday)) {
    return { synced: false, record: existingToday };
  }

  const now = new Date();
  const timeFormatted = now.toLocaleTimeString('ar-KW', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const dateFormatted = now.toLocaleDateString('ar-KW');
  const dateStamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;

  const record = addPresenceRecord({
    userId: params.user.id,
    userName: params.user.name,
    civilId: params.user.civilId || params.user.employeeNumber || 'غير مسجل',
    department: params.user.department,
    jobTitle: params.user.jobTitle,
    punchType: 'presence',
    timeFormatted,
    dateFormatted,
    method: 'manual',
    deviceInfo: 'إعفاء تلقائي من بصمة التواجد بالاستئذان (نشرة 55)',
    gpsLocation: params.user.workplace || 'ديوان عام الوزارة / المنطقة التعليمية',
    verificationCode: `${AUTO_EXEMPT_PRESENCE_CODE_PREFIX}${dateStamp}-${Date.now()
      .toString()
      .slice(-4)}`,
    status: 'verified',
    hasMorningPermission: params.hasMorningPermission,
    permissionStartTime: params.hasMorningPermission ? params.permissionStart24 : undefined,
    isPresenceExempt: true,
    presenceExemptionReason: params.exemptionReason,
    allowedWindowRange: params.windowRange24,
    isWithinAllowedWindow: true,
    windowComplianceStatus: 'within_window',
    windowStatusNote: params.exemptionReason,
    notes: params.exemptionReason,
  });

  return { synced: true, record };
}

/**
 * Removes today's auto-generated exempt presence record when a permission is deleted
 * or updated to a non-exempt permission. Never removes real manual/biometric punches.
 */
export function removeAutoExemptPresenceRecord(userId: string): boolean {
  const existingToday = getTodayPunchRecord(userId, 'presence');
  if (!existingToday || !isAutoExemptPresenceRecord(existingToday)) {
    return false;
  }
  deletePresenceRecord(existingToday.id, userId);
  return true;
}

// ==========================================
// Smart AI Support & Issue Responder Storage
// ==========================================

export const DEFAULT_SUPPORT_TICKETS: SupportTicket[] = [
  {
    id: 'ticket_demo_1',
    referenceNumber: 'MOE-AI-2024-5501',
    userId: 'user_1',
    userName: 'أحمد ناجي الحبيشي',
    civilId: 'KW-48291',
    jobTitle: 'رئيس قسم متابعة المشاريع التعليمية والتطوير',
    department: 'إدارة الشؤون التعليمية والتخطيط الميداني',
    workplace: 'العاصمة',
    title: 'استفسار حول وقت انصراف الإناث والذكور في حال الحضور الساعة 7:15 صباحاً وفق الدوام المرن',
    category: 'دوام وبصمة والدوام المرن',
    priority: 'medium',
    description: 'أرجو الإفادة الرسمية عن موعد الانصراف المعتمد للإناث والذكور في ديوان عام الوزارة والمناطق التعليمية عند تسجيل بصمة الحضور في تمام الساعة 7:15 صباحاً، وما هي الضوابط المعمول بها؟',
    status: 'resolved_by_ai',
    aiDiagnostic: 'استفسار تنظيمي محدد بشأن تطبيق جدول مواعيد الحضور والانصراف وفق الدوام المرن المعتمد بالعاصمة.',
    aiLegalReference: 'النشرة التوضيحية المعتمدة رقم (55) لسنة 2024 الصادرة بتاريخ 31 أكتوبر 2024 تنفيذاً للتعميم الوزاري رقم (23) لسنة 2024 وقرارات ديوان الخدمة المدنية.',
    aiResponse: `سعادة الموظف أحمد ناجي الحبيشي المحترم،
تحية طيبة وبعد،،

إشارة إلى استفساركم المقيد برقم (MOE-AI-2024-5501) بشأن موعد انصراف الموظفين عند تسجيل بصمة الحضور في تمام الساعة (7:15) صباحاً، نفيدكم بالرد المعتمد الصادر بالذكاء الاصطناعي طبقاً للنشرة الرسمية:

🔍 [التشخيص والبيان المعتمد]:
استناداً إلى جدول الحضور والانصراف المعتمد قانوناً للعاملين بديوان عام الوزارة والمناطق التعليمية (النشرة التوضيحية رقم 55 لسنة 2024):
1. وقت انصراف الإناث: الساعة (01:30) ظهراً (بمعدل 6 ساعات وربع شاملاً ربع ساعة الإعفاء الممنوح للإناث، ولحضور 07:00 ص يكون الانصراف 01:15 م).
2. وقت انصراف الذكور: الساعة (01:45) ظهراً (بمعدل 6 ساعات ونصف، ولحضور 07:00 ص يكون الانصراف 01:30 م).

🛠️ [الضوابط والإجراءات الإلزامية]:
- الالتزام ببصمتي الحضور الصباحي والانصراف الرسمي بعد استيفاء ساعات العمل المقررة (6:15 س للإناث، 6:30 س للذكور).
- رصيد الاستئذان الشهري 12 ساعة بحد أقصى 4 مرات شهرياً وفق لوائح ديوان الخدمة المدنية.

📜 [المرجعية التنظيمية]:
- النشرة التوضيحية (الدوام المرن) رقم 55 المؤرخة في 31 OCT 2024 برقم صادر 1617854.
- التعميم الوزاري رقم (23) لسنة 2024 الصادر من إدارة العاصمة.

مع تمنياتنا لكم بدوام التوفيق والسداد،،
منظومة إنجاز - الرد الآلي بالذكاء الاصطناعي - العاصمة`,
    aiRespondedAt: new Date().toISOString(),
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    followUps: [
      {
        id: 'fu_1',
        sender: 'user',
        text: 'هل يسمح بالخروج قبل موعد 1:30 للإناث في حال عدم أخذ فترة سماح الصباح؟',
        timestamp: new Date(Date.now() - 40000000).toISOString(),
      },
      {
        id: 'fu_2',
        sender: 'ai',
        text: 'نفيدكم بأنه لا يجوز الانصراف قبل الساعة 1:30 ظهراً لأن فترة الإعفاء للإناث (15 دقيقة) مدمجة بالفعل في جدول النشرة رقم 55 المعتمد، وأي انصراف قبل ذلك يستلزم استئذاناً رسمياً معتمداً من المسؤول المباشر لتفادي احتساب انصراف مبكر.',
        timestamp: new Date(Date.now() - 39000000).toISOString(),
      },
    ],
  },
];

export function getSupportTickets(userId?: string): SupportTicket[] {
  const stored = getStored<SupportTicket[]>(STORAGE_KEYS.SUPPORT_TICKETS, DEFAULT_SUPPORT_TICKETS);
  if (!userId) return stored;
  const active = getUsers().find((u) => u.id === userId);
  if (active && isUserAdmin(active)) {
    return stored;
  }
  return stored.filter((t) => t.userId === userId);
}

export function saveSupportTickets(tickets: SupportTicket[]): void {
  setStored(STORAGE_KEYS.SUPPORT_TICKETS, tickets);
}

export function hydrateSupportTicketsList(cloudTickets: SupportTicket[]): SupportTicket[] {
  const localTickets = getStored<SupportTicket[]>(
    STORAGE_KEYS.SUPPORT_TICKETS,
    DEFAULT_SUPPORT_TICKETS
  );
  const mapById = new Map<string, SupportTicket>();
  for (const t of cloudTickets) {
    mapById.set(t.id, t);
  }
  for (const lt of localTickets) {
    const existing = mapById.get(lt.id);
    if (!existing) {
      mapById.set(lt.id, lt);
    } else if ((lt.followUps?.length || 0) > (existing.followUps?.length || 0)) {
      mapById.set(lt.id, lt);
    }
  }
  const merged = Array.from(mapById.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  saveSupportTickets(merged);
  return merged;
}

export function addSupportTicket(
  ticket: Omit<SupportTicket, 'id' | 'createdAt'>
): SupportTicket {
  const tickets = getStored<SupportTicket[]>(STORAGE_KEYS.SUPPORT_TICKETS, DEFAULT_SUPPORT_TICKETS);
  const newTicket: SupportTicket = {
    ...ticket,
    id: `ticket_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  tickets.unshift(newTicket);
  saveSupportTickets(tickets);
  void pushCloudSupportTicket(newTicket);
  return newTicket;
}

export function upsertSupportTicketFromServer(ticket: SupportTicket): SupportTicket {
  const tickets = getStored<SupportTicket[]>(STORAGE_KEYS.SUPPORT_TICKETS, DEFAULT_SUPPORT_TICKETS);
  const idx = tickets.findIndex((t) => t.id === ticket.id);
  if (idx !== -1) {
    tickets[idx] = ticket;
  } else {
    tickets.unshift(ticket);
  }
  saveSupportTickets(tickets);
  return ticket;
}

export function updateSupportTicket(ticket: SupportTicket): void {
  const tickets = getStored<SupportTicket[]>(STORAGE_KEYS.SUPPORT_TICKETS, DEFAULT_SUPPORT_TICKETS);
  const index = tickets.findIndex((t) => t.id === ticket.id);
  if (index !== -1) {
    tickets[index] = ticket;
    saveSupportTickets(tickets);
    void pushCloudSupportTicket(ticket);
  }
}

export function deleteSupportTicket(ticketId: string, userId?: string): void {
  const tickets = getStored<SupportTicket[]>(STORAGE_KEYS.SUPPORT_TICKETS, DEFAULT_SUPPORT_TICKETS);
  const filtered = tickets.filter((t) => t.id !== ticketId);
  saveSupportTickets(filtered);
  void removeCloudSupportTicket(ticketId, userId);
}

export function addTicketFollowUp(
  ticketId: string,
  text: string,
  sender: 'user' | 'ai' | 'admin',
  senderName?: string
): SupportTicket | null {
  const tickets = getStored<SupportTicket[]>(STORAGE_KEYS.SUPPORT_TICKETS, DEFAULT_SUPPORT_TICKETS);
  const ticket = tickets.find((t) => t.id === ticketId);
  if (!ticket) return null;

  const followUp: TicketFollowUp = {
    id: `fu_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    sender,
    ...(senderName ? { senderName } : {}),
    text,
    timestamp: new Date().toISOString(),
  };

  if (!ticket.followUps) {
    ticket.followUps = [];
  }
  ticket.followUps.push(followUp);
  saveSupportTickets(tickets);
  void pushCloudSupportTicket(ticket);
  return ticket;
}

// ========================================================
// Smart AI Chat Sessions & Server Action Hydration Storage
// ========================================================

export function createInitialWelcomeMessage(user: UserProfile): AiChatMessage {
  return {
    id: `welcome_${user.id}`,
    role: 'assistant',
    text: `مرحباً بك ${user.name}. أنا المستشار التنفيذي للوائح ديوان الخدمة المدنية الكويتي في منظومة إنجاز؛ اكتب سؤالك أو أرفق صورة قرار أو ملف للتحليل الفوري، أو اطلب صياغة كتاب رسمي أو تسجيل مهمة وموعد وبصمة مباشرة.`,
    timestamp: new Date().toLocaleTimeString('ar-KW', { hour: '2-digit', minute: '2-digit' }),
  };
}

export function getAiChatSessions(userId?: string): AiChatSession[] {
  const stored = getStored<AiChatSession[]>(STORAGE_KEYS.AI_CHAT_SESSIONS, []);
  const sorted = [...stored].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (!userId) return sorted;
  return sorted.filter((s) => s.userId === userId);
}

export function saveAiChatSessions(sessions: AiChatSession[]): void {
  setStored(STORAGE_KEYS.AI_CHAT_SESSIONS, sessions);
}

export function hydrateAiSessionsList(cloudSessions: AiChatSession[]): AiChatSession[] {
  const localSessions = getStored<AiChatSession[]>(STORAGE_KEYS.AI_CHAT_SESSIONS, []);
  const mapById = new Map<string, AiChatSession>();

  for (const cs of cloudSessions) {
    mapById.set(cs.id, cs);
  }
  for (const ls of localSessions) {
    const existing = mapById.get(ls.id);
    if (!existing) {
      mapById.set(ls.id, ls);
    } else if (ls.updatedAt > existing.updatedAt) {
      mapById.set(ls.id, ls);
    }
  }

  const merged = Array.from(mapById.values()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
  saveAiChatSessions(merged);
  return merged;
}

export function upsertAiChatSession(
  session: AiChatSession,
  syncToCloud = true
): AiChatSession {
  const sessions = getStored<AiChatSession[]>(STORAGE_KEYS.AI_CHAT_SESSIONS, []);
  const idx = sessions.findIndex((s) => s.id === session.id);
  const updatedSession: AiChatSession = {
    ...session,
    updatedAt: session.updatedAt || new Date().toISOString(),
  };
  if (idx !== -1) {
    sessions[idx] = updatedSession;
  } else {
    sessions.unshift(updatedSession);
  }
  sessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  saveAiChatSessions(sessions);
  if (syncToCloud) {
    void pushCloudAiSession(updatedSession);
  }
  return updatedSession;
}

export function deleteAiChatSession(sessionId: string, userId?: string): void {
  const sessions = getStored<AiChatSession[]>(STORAGE_KEYS.AI_CHAT_SESSIONS, []);
  const filtered = sessions.filter((s) => s.id !== sessionId);
  saveAiChatSessions(filtered);
  void removeCloudAiSession(sessionId, userId);
}

export function upsertTaskFromServer(task: Task): void {
  const allTasks = getStored<Task[]>(STORAGE_KEYS.TASKS, INITIAL_TASKS);
  const idx = allTasks.findIndex((t) => t.id === task.id);
  if (idx !== -1) {
    allTasks[idx] = task;
  } else {
    allTasks.unshift(task);
  }
  setStored(STORAGE_KEYS.TASKS, allTasks);
}

export function upsertTeacherTaskFromServer(task: TeacherTask): void {
  const allTasks = getStored<TeacherTask[]>(STORAGE_KEYS.TEACHER_TASKS, INITIAL_TEACHER_TASKS);
  const idx = allTasks.findIndex((t) => t.id === task.id);
  if (idx !== -1) {
    allTasks[idx] = task;
  } else {
    allTasks.unshift(task);
  }
  setStored(STORAGE_KEYS.TEACHER_TASKS, allTasks);
}

export function upsertPresenceRecordFromServer(record: PresenceAttendanceRecord): void {
  const items = getStored<PresenceAttendanceRecord[]>(STORAGE_KEYS.PRESENCE_LOGS, []);
  const targetDateStr = record.timestamp.split('T')[0];
  const filtered = items.filter(
    (item) =>
      !(
        item.userId === record.userId &&
        item.punchType === record.punchType &&
        item.timestamp.startsWith(targetDateStr)
      ) && item.id !== record.id
  );
  filtered.unshift(record);
  savePresenceLogs(filtered);
}

// ========================================================
// Teacher Presence Proof Records (بصمة التواجد للمعلمين - مع/بدون استئذان - جميع المراحل)
// ========================================================

export function getTeacherPresenceRecords(): TeacherPresenceRecord[] {
  return getStored<TeacherPresenceRecord[]>(STORAGE_KEYS.TEACHER_PRESENCE_LOGS, []);
}

export function saveTeacherPresenceRecords(records: TeacherPresenceRecord[]): void {
  setStored(STORAGE_KEYS.TEACHER_PRESENCE_LOGS, records);
}

export function addTeacherPresenceRecord(
  record: Omit<TeacherPresenceRecord, 'id' | 'recordedAt'> & { recordedAt?: string }
): TeacherPresenceRecord {
  const existing = getTeacherPresenceRecords();
  const now = new Date();
  const newRec: TeacherPresenceRecord = {
    ...record,
    id: `tch_pres_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    recordedAt: record.recordedAt || now.toISOString(),
  };
  const updated = [newRec, ...existing];
  saveTeacherPresenceRecords(updated);
  return newRec;
}

export function deleteTeacherPresenceRecord(id: string): TeacherPresenceRecord[] {
  const existing = getTeacherPresenceRecords();
  const updated = existing.filter((rec) => rec.id !== id);
  saveTeacherPresenceRecords(updated);
  return updated;
}

// ========================================================
// Stage Reduced Work Hours & Monthly Partial Absence Ledger
// ========================================================

export const STAGE_REDUCED_PREFS_EVENT = 'injaz_reduced_prefs_updated';

export function isEligiblePresenceExemptionReason(
  reason?: StageReducedHoursPreferences['reason'] | null
): boolean {
  return reason === 'disability' || reason === 'caregiver';
}

export function normalizeStageReducedHoursPrefs(
  prefs: StageReducedHoursPreferences
): StageReducedHoursPreferences {
  const eligible = isEligiblePresenceExemptionReason(prefs.reason);
  const presenceExemptionEnabled = eligible
    ? prefs.presenceExemptionEnabled !== false
    : false;
  return {
    ...prefs,
    presenceExemptionEnabled,
  };
}

export function getStageReducedHoursPrefs(): StageReducedHoursPreferences {
  const defaults: StageReducedHoursPreferences = {
    stage: 'متوسط',
    reductionMinutes: 0,
    placement: 'start',
    reason: 'none',
    presenceExemptionEnabled: false,
  };
  const raw = getStored<StageReducedHoursPreferences>(STORAGE_KEYS.STAGE_REDUCED_PREFS, defaults);
  return normalizeStageReducedHoursPrefs(raw);
}

export function saveStageReducedHoursPrefs(prefs: StageReducedHoursPreferences): void {
  const normalized = normalizeStageReducedHoursPrefs(prefs);
  setStored(STORAGE_KEYS.STAGE_REDUCED_PREFS, normalized);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(STAGE_REDUCED_PREFS_EVENT, { detail: normalized }));
  }
}

export function applyPresenceModeAndNotify(
  prefs: StageReducedHoursPreferences,
  meta?: {
    windowRange12Ar?: string;
    arrival12Ar?: string;
    hasMorningPermission?: boolean;
    permissionStart12Ar?: string;
  }
): StageReducedHoursPreferences {
  const normalized = normalizeStageReducedHoursPrefs(prefs);
  saveStageReducedHoursPrefs(normalized);

  const eligible = isEligiblePresenceExemptionReason(normalized.reason);
  const isExempt = eligible && normalized.presenceExemptionEnabled === true;

  const reasonName =
    normalized.reason === 'disability'
      ? 'ذوي الإعاقة (المعاق نفسه)'
      : normalized.reason === 'caregiver'
      ? 'مكلف برعاية معاق'
      : normalized.reason === 'maternity'
      ? 'تخفيف الرضاعة / الأمومة'
      : normalized.reason === 'medical'
      ? 'قرار مجلس طبي'
      : 'الدوام الاعتيادي';

  const title = isExempt
    ? `إعفاء معتمد من بصمة التواجد — ${reasonName}`
    : `تنبيه بصمة التواجد الإلزامية — ${reasonName} (${normalized.stage})`;

  const message = isExempt
    ? `تم تفعيل إعفاء بصمة إثبات التواجد لفئة (${reasonName}) في مرحلة (${normalized.stage}) لجميع المراحل. لا يُلزم الموظف ببصمة التواجد أثناء الدوام الرسمي.`
    : meta?.windowRange12Ar
    ? `تم اعتماد وضع (${reasonName}) لمرحلة (${normalized.stage}). ${
        eligible ? 'تم إيقاف خيار الإعفاء يدوياً — ' : 'فئة غير مشمولة بالإعفاء — '
      }موعد نافذة بصمة التواجد الإلزامية: (${meta.windowRange12Ar})${
        meta.hasMorningPermission && meta.permissionStart12Ar
          ? ` مع استئذان بداية ${meta.permissionStart12Ar}`
          : ''
      }.`
    : `تم تحديث وضع الدوام لفئة (${reasonName}) في مرحلة (${normalized.stage}). الموظف مطالب بإثبات بصمة التواجد خلال النافذة المعتمدة.`;

  const existing = getNotifications();
  const top = existing[0];
  if (!top || top.title !== title || top.message !== message) {
    addNotification({
      title,
      message,
      type: 'presence',
      priority: isExempt ? 'normal' : 'high',
      linkTab: 'home',
    });
  }

  return normalized;
}

export function setQuickReducedExemptionMode(
  mode: 'none' | 'disability' | 'caregiver',
  stage?: StageReducedHoursPreferences['stage'],
  presenceExemptionEnabled?: boolean
): StageReducedHoursPreferences {
  const current = getStageReducedHoursPrefs();
  const isExemptCategory = mode === 'disability' || mode === 'caregiver';
  const nextPrefs: StageReducedHoursPreferences = normalizeStageReducedHoursPrefs({
    stage: stage || current.stage || 'متوسط',
    reductionMinutes: mode === 'none' ? 0 : current.reductionMinutes > 0 ? current.reductionMinutes : 120,
    placement: current.placement || 'start',
    reason: mode,
    presenceExemptionEnabled: isExemptCategory ? presenceExemptionEnabled ?? true : false,
  });
  saveStageReducedHoursPrefs(nextPrefs);
  return nextPrefs;
}

export function getStagePartialAbsenceRecords(): StagePartialAbsenceRecord[] {
  return getStored<StagePartialAbsenceRecord[]>(STORAGE_KEYS.STAGE_PARTIAL_ABSENCE_LOGS, []);
}

export function saveStagePartialAbsenceRecords(records: StagePartialAbsenceRecord[]): void {
  setStored(STORAGE_KEYS.STAGE_PARTIAL_ABSENCE_LOGS, records);
}

export function addStagePartialAbsenceRecord(
  record: Omit<StagePartialAbsenceRecord, 'id' | 'createdAt'> & { createdAt?: string }
): StagePartialAbsenceRecord {
  const existing = getStagePartialAbsenceRecords();
  const newRec: StagePartialAbsenceRecord = {
    ...record,
    id: `part_abs_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    createdAt: record.createdAt || new Date().toISOString(),
  };
  const updated = [newRec, ...existing];
  saveStagePartialAbsenceRecords(updated);
  return newRec;
}

export function deleteStagePartialAbsenceRecord(id: string): StagePartialAbsenceRecord[] {
  const existing = getStagePartialAbsenceRecords();
  const updated = existing.filter((rec) => rec.id !== id);
  saveStagePartialAbsenceRecords(updated);
  return updated;
}

// ========================================================
// Excellent Work Actual Days Calculator Preferences & Ledger Link
// ========================================================

export function getExcellentWorkCalculatorState(): ExcellentWorkCalculatorState {
  const defaults: ExcellentWorkCalculatorState = {
    categoryId: 'primary_intermediate',
    totalWorkDays: 175,
    sickLeaveDays: 0,
    unexcusedAbsenceDays: 0,
    specialLeaveDays: 0,
    includePartialAbsenceDays: false,
  };
  return getStored<ExcellentWorkCalculatorState>(STORAGE_KEYS.EXCELLENT_WORK_PREFS, defaults);
}

export function saveExcellentWorkCalculatorState(state: ExcellentWorkCalculatorState): void {
  setStored(STORAGE_KEYS.EXCELLENT_WORK_PREFS, state);
}

export function getTotalPartialAbsenceSummary(userId?: string): {
  recordCount: number;
  totalMinutes: number;
  equivalentDays: number;
} {
  const all = getStagePartialAbsenceRecords();
  const filtered = userId ? all.filter((r) => !r.userId || r.userId === userId) : all;
  if (filtered.length === 0) {
    return { recordCount: 0, totalMinutes: 0, equivalentDays: 0 };
  }
  let totalMinutes = 0;
  let totalFractionDays = 0;
  for (const r of filtered) {
    totalMinutes += r.totalPartialAbsenceMinutes || 0;
    const dayThreshold = Math.max(60, r.requiredNetMinutes || 390);
    totalFractionDays += (r.totalPartialAbsenceMinutes || 0) / dayThreshold;
  }
  return {
    recordCount: filtered.length,
    totalMinutes,
    equivalentDays: Math.round(totalFractionDays * 100) / 100,
  };
}

// ========================================================
// 02. Presence Proof (2h 01m) Active Timer & Reminder State
// ========================================================

export const PRESENCE_2H01_UPDATED_EVENT = 'masari:presence-2h01-updated';
const PRESENCE_2H01_STORAGE_KEY = 'masari_presence_2h01_activation_v1';

export interface Presence2h01ActivationState {
  dateKey: string;
  isActive: boolean;
  activatedAtIso: string;
  targetOpenIso: string;
  targetCloseIso: string;
  windowLabel24: string;
  alertedOnOpen?: boolean;
  isManualOverride?: boolean;
}

function getTodayDateKeyLocal(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

export function getPresence2h01Activation(): Presence2h01ActivationState | null {
  try {
    const raw = localStorage.getItem(PRESENCE_2H01_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Presence2h01ActivationState;
    if (!parsed || parsed.dateKey !== getTodayDateKeyLocal()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function savePresence2h01Activation(
  state: Presence2h01ActivationState | null
): void {
  try {
    if (!state) {
      localStorage.removeItem(PRESENCE_2H01_STORAGE_KEY);
    } else {
      localStorage.setItem(PRESENCE_2H01_STORAGE_KEY, JSON.stringify(state));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(PRESENCE_2H01_UPDATED_EVENT, { detail: state }));
    }
  } catch {
    // Ignore storage errors
  }
}

export function activatePresence2h01Timer(options?: {
  anchorDate?: Date;
  windowStartDate?: Date;
  windowEndDate?: Date;
  isManualOverride?: boolean;
}): Presence2h01ActivationState {
  const anchor = options?.anchorDate ? new Date(options.anchorDate) : new Date();
  const openDate = options?.windowStartDate
    ? new Date(options.windowStartDate)
    : new Date(anchor.getTime() + 121 * 60 * 1000);
  const closeDate = options?.windowEndDate
    ? new Date(options.windowEndDate)
    : new Date(openDate.getTime() + 59 * 60 * 1000 + 59 * 1000);

  const openHH = String(openDate.getHours()).padStart(2, '0');
  const openMM = String(openDate.getMinutes()).padStart(2, '0');
  const closeHH = String(closeDate.getHours()).padStart(2, '0');
  const closeMM = String(closeDate.getMinutes()).padStart(2, '0');

  const nextState: Presence2h01ActivationState = {
    dateKey: getTodayDateKeyLocal(anchor),
    isActive: true,
    activatedAtIso: anchor.toISOString(),
    targetOpenIso: openDate.toISOString(),
    targetCloseIso: closeDate.toISOString(),
    windowLabel24: `${openHH}:${openMM} - ${closeHH}:${closeMM}`,
    alertedOnOpen: false,
    isManualOverride: Boolean(options?.isManualOverride),
  };

  savePresence2h01Activation(nextState);

  const currentSettings = getPresenceSettings();
  savePresenceSettings({
    ...currentSettings,
    isEnabled: true,
    scheduledTime: `${openHH}:${openMM}`,
  });

  return nextState;
}

export function deactivatePresence2h01Timer(): void {
  const current = getPresence2h01Activation();
  if (!current) return;
  savePresence2h01Activation({
    ...current,
    isActive: false,
  });
}

// ==========================================
// Teacher Preferred School Stage Persistence
// ==========================================

export const TEACHER_STAGE_PREF_UPDATED_EVENT = 'masari:teacher-stage-pref-updated';
const TEACHER_STAGE_PREFS_STORAGE_KEY = 'masari_teacher_stage_prefs_v1';

function inferDefaultStageFromProfile(user?: UserProfile | null): SchoolStageType {
  const text = `${user?.workplace || ''} ${user?.department || ''} ${user?.jobTitle || ''}`;
  if (text.includes('رياض')) return 'رياض أطفال';
  if (text.includes('ثانو')) return 'ثانوي';
  if (text.includes('متوسط')) return 'متوسط';
  if (text.includes('ابتدائ')) return 'ابتدائي';
  return 'ابتدائي';
}

export function getTeacherPreferredStage(user?: UserProfile | null): SchoolStageType {
  const validStages: ReadonlySet<SchoolStageType> = new Set([
    'رياض أطفال',
    'ابتدائي',
    'متوسط',
    'ثانوي',
  ]);
  try {
    const raw = localStorage.getItem(TEACHER_STAGE_PREFS_STORAGE_KEY);
    if (raw) {
      const map = JSON.parse(raw) as Record<string, string>;
      const key = user?.id || 'default';
      const candidate = (map[key] || map.default) as SchoolStageType | undefined;
      if (candidate && validStages.has(candidate)) {
        return candidate;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return inferDefaultStageFromProfile(user);
}

export function saveTeacherPreferredStage(stage: SchoolStageType, userId?: string): void {
  try {
    const raw = localStorage.getItem(TEACHER_STAGE_PREFS_STORAGE_KEY);
    const map: Record<string, string> = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    const key = userId || 'default';
    map[key] = stage;
    map.default = stage;
    localStorage.setItem(TEACHER_STAGE_PREFS_STORAGE_KEY, JSON.stringify(map));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(TEACHER_STAGE_PREF_UPDATED_EVENT, { detail: { stage, userId: key } })
      );
    }
  } catch {
    // Ignore storage write errors
  }
}

// ==========================================
// Work Permissions (الاستئذان - قواعد ديوان الخدمة المدنية)
// Max 12 hours / month, max 4 permissions / month, max 3 hours / day, 1 permission / day
// ==========================================

export const WORK_PERMISSIONS_UPDATED_EVENT = 'masari:work-permissions-updated';
const WORK_PERMISSIONS_STORAGE_KEY = 'masari_work_permissions_v1';
export const MAX_MONTHLY_PERMISSION_HOURS = 12;
export const MAX_MONTHLY_PERMISSION_COUNT = 4;

function getMonthKeyLocal(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getWorkPermissions(userId?: string): WorkPermissionRecord[] {
  try {
    const raw = localStorage.getItem(WORK_PERMISSIONS_STORAGE_KEY);
    const parsed: WorkPermissionRecord[] = raw ? (JSON.parse(raw) as WorkPermissionRecord[]) : [];
    const safeList = Array.isArray(parsed) ? parsed : [];
    const filtered = userId ? safeList.filter((item) => item.userId === userId) : safeList;
    return filtered.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return [];
  }
}

export function getTodayWorkPermission(
  userId: string,
  date: Date = new Date()
): WorkPermissionRecord | null {
  const todayKey = getTodayDateKeyLocal(date);
  const list = getWorkPermissions(userId);
  return list.find((item) => item.dateKey === todayKey) || null;
}

export function getMonthlyWorkPermissionStats(
  userId: string,
  date: Date = new Date()
): MonthlyWorkPermissionSummary {
  const monthKey = getMonthKeyLocal(date);
  const records = getWorkPermissions(userId).filter((item) => item.monthKey === monthKey);
  const usedHours = records.reduce((sum, item) => sum + (Number(item.durationHours) || 0), 0);
  const usedCount = records.length;

  return {
    monthKey,
    usedHours,
    remainingHours: Math.max(0, MAX_MONTHLY_PERMISSION_HOURS - usedHours),
    usedCount,
    remainingCount: Math.max(0, MAX_MONTHLY_PERMISSION_COUNT - usedCount),
    maxHours: MAX_MONTHLY_PERMISSION_HOURS,
    maxCount: MAX_MONTHLY_PERMISSION_COUNT,
    records,
  };
}

export function saveWorkPermission(input: {
  userId: string;
  userName: string;
  type: WorkPermissionType;
  startTime24: string;
  endTime24: string;
  durationHours: WorkPermissionDurationHours;
  reason: string;
  date?: Date;
  isPresenceExempt?: boolean;
  presenceWindowRange24?: string;
  presenceExemptionReason?: string;
}):
  | { ok: true; record: WorkPermissionRecord; replacedExisting: boolean }
  | { ok: false; error: string } {
  const targetDate = input.date ? new Date(input.date) : new Date();
  const dateKey = getTodayDateKeyLocal(targetDate);
  const monthKey = getMonthKeyLocal(targetDate);
  const dateFormatted = targetDate.toLocaleDateString('ar-KW', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const allRecords = getWorkPermissions();
  const existingSameDay = allRecords.find(
    (item) => item.userId === input.userId && item.dateKey === dateKey
  );

  // Compute monthly totals excluding any same-day permission being replaced (CSC: 1 permission per day)
  const monthRecordsOtherDays = allRecords.filter(
    (item) =>
      item.userId === input.userId &&
      item.monthKey === monthKey &&
      item.dateKey !== dateKey
  );
  const usedHoursOtherDays = monthRecordsOtherDays.reduce(
    (sum, item) => sum + (Number(item.durationHours) || 0),
    0
  );
  const usedCountOtherDays = monthRecordsOtherDays.length;

  if (usedCountOtherDays + 1 > MAX_MONTHLY_PERMISSION_COUNT) {
    return {
      ok: false,
      error: `تم استنفاد الحد الأقصى للاستئذان الشهري (${MAX_MONTHLY_PERMISSION_COUNT} مرات في الشهر).`,
    };
  }

  if (usedHoursOtherDays + input.durationHours > MAX_MONTHLY_PERMISSION_HOURS) {
    const avail = Math.max(0, MAX_MONTHLY_PERMISSION_HOURS - usedHoursOtherDays);
    return {
      ok: false,
      error:
        avail > 0
          ? `الرصيد المتبقي هذا الشهر ${avail} ${avail === 1 ? 'ساعة' : 'ساعات'} فقط (الحد الأقصى ${MAX_MONTHLY_PERMISSION_HOURS} ساعة).`
          : `تم استنفاد رصيد الساعات الشهري بالكامل (${MAX_MONTHLY_PERMISSION_HOURS} ساعة).`,
    };
  }

  const record: WorkPermissionRecord = {
    id: existingSameDay?.id || `perm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    userId: input.userId,
    userName: input.userName,
    dateKey,
    monthKey,
    dateFormatted,
    type: input.type,
    startTime24: input.startTime24,
    endTime24: input.endTime24,
    durationHours: input.durationHours,
    reason: input.reason.trim() || 'ظرف شخصي',
    createdAt: new Date().toISOString(),
    isPresenceExempt: Boolean(input.isPresenceExempt),
    presenceWindowRange24: input.presenceWindowRange24,
    presenceExemptionReason: input.presenceExemptionReason,
  };

  const nextAll = [
    record,
    ...allRecords.filter(
      (item) => !(item.userId === input.userId && item.dateKey === dateKey)
    ),
  ];

  try {
    localStorage.setItem(WORK_PERMISSIONS_STORAGE_KEY, JSON.stringify(nextAll));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(WORK_PERMISSIONS_UPDATED_EVENT, {
          detail: { userId: input.userId, record },
        })
      );
    }
  } catch {
    return { ok: false, error: 'تعذّر حفظ الاستئذان في الذاكرة المحلية.' };
  }

  return { ok: true, record, replacedExisting: Boolean(existingSameDay) };
}

export function deleteWorkPermission(id: string): void {
  const allRecords = getWorkPermissions();
  const nextAll = allRecords.filter((item) => item.id !== id);
  try {
    localStorage.setItem(WORK_PERMISSIONS_STORAGE_KEY, JSON.stringify(nextAll));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(WORK_PERMISSIONS_UPDATED_EVENT, { detail: { deletedId: id } })
      );
    }
  } catch {
    // Ignore storage errors
  }
}

// ==========================================
// Teachers' Flexible Stage Attendance & Permissions (بصمة المعلمين لجميع المراحل)
// Stored independently from Ministry Circular 55 records so schedules never collide
// ==========================================

export const TEACHER_STAGE_PUNCHES_UPDATED_EVENT = 'masari:teacher-stage-punches-updated';
export const TEACHER_STAGE_PERMISSIONS_UPDATED_EVENT = 'masari:teacher-stage-permissions-updated';

const TEACHER_STAGE_PUNCHES_STORAGE_KEY = 'masari_teacher_stage_punches_v1';
const TEACHER_STAGE_PERMISSIONS_STORAGE_KEY = 'masari_teacher_stage_permissions_v1';

export function getTeacherStagePunches(userId?: string): TeacherStagePunchRecord[] {
  try {
    const raw = localStorage.getItem(TEACHER_STAGE_PUNCHES_STORAGE_KEY);
    const parsed: TeacherStagePunchRecord[] = raw
      ? (JSON.parse(raw) as TeacherStagePunchRecord[])
      : [];
    const safeList = Array.isArray(parsed) ? parsed : [];
    const filtered = userId ? safeList.filter((r) => r.userId === userId) : safeList;
    return filtered.sort((a, b) => (b.recordedAt || '').localeCompare(a.recordedAt || ''));
  } catch {
    return [];
  }
}

export function getTodayTeacherStagePunches(
  userId: string,
  date: Date = new Date()
): {
  checkIn: TeacherStagePunchRecord | null;
  presence: TeacherStagePunchRecord | null;
  checkOut: TeacherStagePunchRecord | null;
} {
  const dateKey = getTodayDateKeyLocal(date);
  const todayList = getTeacherStagePunches(userId).filter((r) => r.dateKey === dateKey);
  return {
    checkIn: todayList.find((r) => r.punchType === 'check_in') || null,
    presence: todayList.find((r) => r.punchType === 'presence') || null,
    checkOut: todayList.find((r) => r.punchType === 'check_out') || null,
  };
}

export function saveTeacherStagePunch(
  input: Omit<TeacherStagePunchRecord, 'id' | 'dateKey' | 'dateFormatted' | 'recordedAt'> & {
    id?: string;
    date?: Date;
  }
): TeacherStagePunchRecord {
  const targetDate = input.date ? new Date(input.date) : new Date();
  const dateKey = getTodayDateKeyLocal(targetDate);
  const dateFormatted = targetDate.toLocaleDateString('ar-KW', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const all = getTeacherStagePunches();
  const existing = all.find(
    (r) => r.userId === input.userId && r.dateKey === dateKey && r.punchType === input.punchType
  );

  const record: TeacherStagePunchRecord = {
    id: input.id || existing?.id || `tsp_${input.punchType}_${Date.now()}`,
    userId: input.userId,
    userName: input.userName,
    stage: input.stage,
    punchType: input.punchType,
    dateKey,
    dateFormatted,
    time24: input.time24,
    time12Ar: input.time12Ar,
    recordedAt: new Date().toISOString(),
    method: input.method,
    graceStatus: input.graceStatus,
    allowedWindowRange24: input.allowedWindowRange24,
    isWithinAllowedWindow: input.isWithinAllowedWindow,
    isPresenceExempt: input.isPresenceExempt,
    presenceExemptionReason: input.presenceExemptionReason,
    notes: input.notes,
    attendanceSheetImageUrl:
      input.attendanceSheetImageUrl !== undefined
        ? input.attendanceSheetImageUrl
        : existing?.attendanceSheetImageUrl,
    attendanceSheetImageName:
      input.attendanceSheetImageName !== undefined
        ? input.attendanceSheetImageName
        : existing?.attendanceSheetImageName,
    attendanceSheetAttachedAt:
      input.attendanceSheetAttachedAt !== undefined
        ? input.attendanceSheetAttachedAt
        : existing?.attendanceSheetAttachedAt,
  };

  const nextAll = [
    record,
    ...all.filter(
      (r) => !(r.userId === input.userId && r.dateKey === dateKey && r.punchType === input.punchType)
    ),
  ];

  try {
    localStorage.setItem(TEACHER_STAGE_PUNCHES_STORAGE_KEY, JSON.stringify(nextAll));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(TEACHER_STAGE_PUNCHES_UPDATED_EVENT, {
          detail: { userId: input.userId, record },
        })
      );
    }
  } catch {
    // Ignore storage errors
  }

  return record;
}

export function syncTodayTeacherCheckInSheetAttachment(
  userId: string,
  attachment: { imageUrl: string; fileName: string; attachedAt: string } | null,
  date: Date = new Date()
): void {
  const dateKey = getTodayDateKeyLocal(date);
  const all = getTeacherStagePunches();
  let updated = false;
  const nextAll = all.map((r) => {
    if (r.userId === userId && r.dateKey === dateKey && r.punchType === 'check_in') {
      updated = true;
      return {
        ...r,
        attendanceSheetImageUrl: attachment?.imageUrl,
        attendanceSheetImageName: attachment?.fileName,
        attendanceSheetAttachedAt: attachment?.attachedAt,
      };
    }
    return r;
  });
  if (!updated) return;
  try {
    localStorage.setItem(TEACHER_STAGE_PUNCHES_STORAGE_KEY, JSON.stringify(nextAll));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(TEACHER_STAGE_PUNCHES_UPDATED_EVENT, {
          detail: { userId },
        })
      );
    }
  } catch {
    // Ignore storage errors
  }
}

export function deleteTeacherStagePunch(id: string): void {
  const all = getTeacherStagePunches();
  const nextAll = all.filter((r) => r.id !== id);
  try {
    localStorage.setItem(TEACHER_STAGE_PUNCHES_STORAGE_KEY, JSON.stringify(nextAll));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(TEACHER_STAGE_PUNCHES_UPDATED_EVENT, { detail: { deletedId: id } })
      );
    }
  } catch {
    // Ignore storage errors
  }
}

export function syncTeacherStageAutoExemptPresence(params: {
  userId: string;
  userName: string;
  stage: SchoolStageType;
  presenceWindowRange24: string;
  exemptionReason: string;
  date?: Date;
}): TeacherStagePunchRecord | null {
  const targetDate = params.date ? new Date(params.date) : new Date();
  const today = getTodayTeacherStagePunches(params.userId, targetDate);
  // Preserve manual or instant presence punch if user already logged one explicitly
  if (today.presence && today.presence.method !== 'auto_exempt') {
    return today.presence;
  }
  const winStart = (params.presenceWindowRange24 || '09:01 - 10:00').split('-')[0]?.trim() || '09:01';
  return saveTeacherStagePunch({
    userId: params.userId,
    userName: params.userName,
    stage: params.stage,
    punchType: 'presence',
    time24: winStart,
    time12Ar: 'معفي تلقائياً ✓',
    method: 'auto_exempt',
    allowedWindowRange24: params.presenceWindowRange24,
    isWithinAllowedWindow: true,
    isPresenceExempt: true,
    presenceExemptionReason: params.exemptionReason,
    notes: params.exemptionReason,
    date: targetDate,
  });
}

export function removeTeacherStageAutoExemptPresence(
  userId: string,
  date: Date = new Date()
): void {
  const today = getTodayTeacherStagePunches(userId, date);
  if (today.presence && today.presence.method === 'auto_exempt') {
    deleteTeacherStagePunch(today.presence.id);
  }
}

export function getTeacherStagePermissions(userId?: string): TeacherStageWorkPermissionRecord[] {
  try {
    const raw = localStorage.getItem(TEACHER_STAGE_PERMISSIONS_STORAGE_KEY);
    const parsed: TeacherStageWorkPermissionRecord[] = raw
      ? (JSON.parse(raw) as TeacherStageWorkPermissionRecord[])
      : [];
    const safeList = Array.isArray(parsed) ? parsed : [];
    const filtered = userId ? safeList.filter((r) => r.userId === userId) : safeList;
    return filtered.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return [];
  }
}

export function getTodayTeacherStagePermission(
  userId: string,
  date: Date = new Date()
): TeacherStageWorkPermissionRecord | null {
  const dateKey = getTodayDateKeyLocal(date);
  return getTeacherStagePermissions(userId).find((r) => r.dateKey === dateKey) || null;
}

export function getMonthlyTeacherStagePermissionStats(
  userId: string,
  date: Date = new Date()
): MonthlyTeacherStagePermissionSummary {
  const monthKey = getMonthKeyLocal(date);
  const records = getTeacherStagePermissions(userId).filter((r) => r.monthKey === monthKey);
  const usedHours =
    Math.round(records.reduce((sum, r) => sum + (Number(r.durationHours) || 0), 0) * 100) / 100;
  const usedCount = records.length;

  return {
    monthKey,
    usedHours,
    remainingHours: Math.max(0, Math.round((MAX_MONTHLY_PERMISSION_HOURS - usedHours) * 100) / 100),
    usedCount,
    remainingCount: Math.max(0, MAX_MONTHLY_PERMISSION_COUNT - usedCount),
    maxHours: MAX_MONTHLY_PERMISSION_HOURS,
    maxCount: MAX_MONTHLY_PERMISSION_COUNT,
    records,
  };
}

export function saveTeacherStagePermission(input: {
  id?: string;
  userId: string;
  userName: string;
  stage: SchoolStageType;
  type: WorkPermissionType;
  startTime24: string;
  endTime24: string;
  durationMinutes: number;
  reason: string;
  date?: Date;
  isPresenceExempt?: boolean;
  presenceWindowRange24?: string;
  presenceExemptionReason?: string;
}): {
  ok: true;
  record: TeacherStageWorkPermissionRecord;
  replacedExisting: boolean;
  policyWarning?: string;
} {
  const targetDate = input.date ? new Date(input.date) : new Date();
  const dateKey = getTodayDateKeyLocal(targetDate);
  const monthKey = getMonthKeyLocal(targetDate);
  const dateFormatted = targetDate.toLocaleDateString('ar-KW', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const durationHours = Math.max(
    0.25,
    Math.round((Math.max(1, input.durationMinutes) / 60) * 100) / 100
  );

  const all = getTeacherStagePermissions();
  const existing = input.id
    ? all.find((r) => r.id === input.id)
    : all.find((r) => r.userId === input.userId && r.dateKey === dateKey);

  const otherMonthRecords = all.filter(
    (r) =>
      r.userId === input.userId &&
      r.monthKey === monthKey &&
      r.id !== existing?.id &&
      r.dateKey !== dateKey
  );
  const otherHours = otherMonthRecords.reduce((s, r) => s + (Number(r.durationHours) || 0), 0);
  const otherCount = otherMonthRecords.length;

  const warnings: string[] = [];
  if (durationHours > 3) {
    warnings.push('تجاوز الحد اليومي المعتاد (3 ساعات)');
  }
  if (otherCount + 1 > MAX_MONTHLY_PERMISSION_COUNT) {
    warnings.push(`تجاوز عدد الاستئذانات الشهري (${MAX_MONTHLY_PERMISSION_COUNT} مرات)`);
  }
  if (otherHours + durationHours > MAX_MONTHLY_PERMISSION_HOURS) {
    warnings.push(`تجاوز الرصيد الشهري (${MAX_MONTHLY_PERMISSION_HOURS} ساعة)`);
  }

  const record: TeacherStageWorkPermissionRecord = {
    id: existing?.id || `tperm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId: input.userId,
    userName: input.userName,
    stage: input.stage,
    dateKey,
    monthKey,
    dateFormatted,
    type: input.type,
    startTime24: input.startTime24,
    endTime24: input.endTime24,
    durationHours,
    durationMinutes: Math.max(1, Math.round(input.durationMinutes)),
    reason: input.reason.trim() || 'ظرف شخصي',
    createdAt: existing?.createdAt || new Date().toISOString(),
    isPresenceExempt: Boolean(input.isPresenceExempt),
    presenceWindowRange24: input.presenceWindowRange24,
    presenceExemptionReason: input.presenceExemptionReason,
  };

  const nextAll = [
    record,
    ...all.filter(
      (r) => r.id !== record.id && !(r.userId === input.userId && r.dateKey === dateKey)
    ),
  ];

  try {
    localStorage.setItem(TEACHER_STAGE_PERMISSIONS_STORAGE_KEY, JSON.stringify(nextAll));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(TEACHER_STAGE_PERMISSIONS_UPDATED_EVENT, {
          detail: { userId: input.userId, record },
        })
      );
    }
  } catch {
    // Ignore storage errors
  }

  return {
    ok: true,
    record,
    replacedExisting: Boolean(existing),
    policyWarning: warnings.length > 0 ? warnings.join(' · ') : undefined,
  };
}

export function deleteTeacherStagePermission(id: string): void {
  const all = getTeacherStagePermissions();
  const nextAll = all.filter((r) => r.id !== id);
  try {
    localStorage.setItem(TEACHER_STAGE_PERMISSIONS_STORAGE_KEY, JSON.stringify(nextAll));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(TEACHER_STAGE_PERMISSIONS_UPDATED_EVENT, { detail: { deletedId: id } })
      );
    }
  } catch {
    // Ignore storage errors
  }
}


