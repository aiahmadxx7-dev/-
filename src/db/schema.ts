import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID (or civil:<civilId> prior to linking)
  appUserId: text('app_user_id').notNull().unique(), // Matches UserProfile.id
  name: text('name').notNull().unique(), // Exact trimmed full-name unique constraint
  normalizedNameKey: text('normalized_name_key').unique(), // Unified Arabic normalized full name
  trinomialNameKey: text('trinomial_name_key').unique(), // Unified Arabic trinomial (3-part) unique key
  civilId: text('civil_id').notNull().unique(), // Unique 12-digit Kuwait Civil ID
  employeeNumber: text('employee_number'),
  jobTitle: text('job_title').notNull(),
  department: text('department').notNull(),
  workplace: text('workplace'),
  zone: text('zone'),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  pin: text('pin').notNull().default('1234'),
  avatarColor: text('avatar_color').notNull().default('bg-emerald-600'),
  joinDate: text('join_date').notNull(),
  gender: text('gender'),
  role: text('role').notNull().default('employee'),
  isAuthorizedByAdmin: boolean('is_authorized_by_admin').notNull().default(false),
  delegatedBy: text('delegated_by'),
  delegatedAt: text('delegated_at'),
  delegationNote: text('delegation_note'),
  permissionsJson: text('permissions_json').notNull().default('{}'),
  hasFaceIdEnabled: boolean('has_face_id_enabled').default(false),
  lastFaceIdAuthAt: text('last_face_id_auth_at'),
  loginCount: integer('login_count').notNull().default(0),
  lastLoginAt: timestamp('last_login_at'),
  lastActiveAt: timestamp('last_active_at'),
  lastLoginMethod: text('last_login_method'),
  lastSection: text('last_section'),
  sectionUsageJson: text('section_usage_json').notNull().default('{}'),
  lastDeviceSummary: text('last_device_summary'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const userActivityLogs = pgTable('user_activity_logs', {
  id: serial('id').primaryKey(),
  eventId: text('event_id').notNull().unique(),
  appUserId: text('app_user_id').notNull(),
  userName: text('user_name').notNull(),
  civilId: text('civil_id'),
  eventType: text('event_type').notNull(), // 'login' | 'section_visit' | 'session_restore' | 'register'
  section: text('section'),
  loginMethod: text('login_method'),
  deviceSummary: text('device_summary'),
  details: text('details'),
  occurredAt: timestamp('occurred_at').defaultNow().notNull(),
});

export const presenceLogs = pgTable('presence_logs', {
  id: serial('id').primaryKey(),
  recordId: text('record_id').notNull().unique(),
  userUid: text('user_uid').notNull(),
  appUserId: text('app_user_id').notNull(),
  userName: text('user_name').notNull(),
  civilId: text('civil_id').notNull(),
  department: text('department').notNull(),
  jobTitle: text('job_title'),
  punchType: text('punch_type').notNull().default('presence'),
  punchTimestamp: text('punch_timestamp').notNull(),
  timeFormatted: text('time_formatted').notNull(),
  dateFormatted: text('date_formatted').notNull(),
  method: text('method').notNull(),
  deviceInfo: text('device_info').notNull(),
  gpsLocation: text('gps_location').notNull(),
  verificationCode: text('verification_code').notNull(),
  photoUrl: text('photo_url'),
  notes: text('notes'),
  hasMorningPermission: boolean('has_morning_permission').default(false),
  permissionStartTime: text('permission_start_time'),
  isPresenceExempt: boolean('is_presence_exempt').default(false),
  presenceExemptionReason: text('presence_exemption_reason'),
  allowedWindowRange: text('allowed_window_range'),
  isWithinAllowedWindow: boolean('is_within_allowed_window'),
  windowComplianceStatus: text('window_compliance_status'),
  windowStatusNote: text('window_status_note'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  taskId: text('task_id').notNull().unique(),
  userUid: text('user_uid').notNull(),
  appUserId: text('app_user_id').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  priority: text('priority').notNull(),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull(),
  subtasksJson: text('subtasks_json').notNull().default('[]'),
  schoolName: text('school_name'),
  educationalDistrict: text('educational_district'),
  schoolStage: text('school_stage'),
  notes: text('notes'),
  taskCreatedAt: text('task_created_at').notNull(),
  completedAt: text('completed_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const teacherTasks = pgTable('teacher_tasks', {
  id: serial('id').primaryKey(),
  teacherTaskId: text('teacher_task_id').notNull().unique(),
  userUid: text('user_uid').notNull(),
  appUserId: text('app_user_id').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  priority: text('priority').notNull(),
  subject: text('subject'),
  gradeLevel: text('grade_level'),
  period: text('period'),
  dutyLocation: text('duty_location'),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull(),
  subtasksJson: text('subtasks_json').notNull().default('[]'),
  notes: text('notes'),
  taskCreatedAt: text('task_created_at').notNull(),
  completedAt: text('completed_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const pinResetOtps = pgTable('pin_reset_otps', {
  id: serial('id').primaryKey(),
  challengeId: text('challenge_id').notNull().unique(),
  appUserId: text('app_user_id').notNull(),
  civilId: text('civil_id').notNull(),
  whatsappPhone: text('whatsapp_phone').notNull(),
  otpHash: text('otp_hash').notNull(),
  purpose: text('purpose').notNull().default('forgot_pin'),
  channel: text('channel').notNull().default('whatsapp'),
  deliveryStatus: text('delivery_status').notNull().default('direct_link'),
  attempts: integer('attempts').notNull().default(0),
  verifiedResetToken: text('verified_reset_token'),
  isConsumed: boolean('is_consumed').notNull().default(false),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const aiChatSessions = pgTable('ai_chat_sessions', {
  id: serial('id').primaryKey(),
  sessionId: text('session_id').notNull().unique(),
  userUid: text('user_uid').notNull(),
  appUserId: text('app_user_id').notNull(),
  civilId: text('civil_id'),
  title: text('title').notNull(),
  messagesJson: text('messages_json').notNull().default('[]'),
  sessionCreatedAt: text('session_created_at').notNull(),
  sessionUpdatedAt: text('session_updated_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const aiSupportTickets = pgTable('ai_support_tickets', {
  id: serial('id').primaryKey(),
  ticketId: text('ticket_id').notNull().unique(),
  referenceNumber: text('reference_number').notNull(),
  userUid: text('user_uid').notNull(),
  appUserId: text('app_user_id').notNull(),
  userName: text('user_name').notNull(),
  civilId: text('civil_id'),
  jobTitle: text('job_title'),
  department: text('department'),
  workplace: text('workplace'),
  title: text('title').notNull(),
  category: text('category').notNull(),
  priority: text('priority').notNull().default('medium'),
  description: text('description').notNull(),
  status: text('status').notNull().default('resolved_by_ai'),
  aiResponse: text('ai_response').notNull(),
  aiDiagnostic: text('ai_diagnostic'),
  aiLegalReference: text('ai_legal_reference'),
  aiRespondedAt: text('ai_responded_at').notNull(),
  ticketCreatedAt: text('ticket_created_at').notNull(),
  followUpsJson: text('follow_ups_json').notNull().default('[]'),
  satisfactionRating: integer('satisfaction_rating'),
  satisfactionHelpful: text('satisfaction_helpful'),
  ratedAt: text('rated_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const backupSnapshots = pgTable('backup_snapshots', {
  id: serial('id').primaryKey(),
  snapshotId: text('snapshot_id').notNull().unique(),
  ownerAppUserId: text('owner_app_user_id').notNull(),
  ownerCivilId: text('owner_civil_id'),
  ownerName: text('owner_name'),
  scope: text('scope').notNull().default('personal'), // 'personal' | 'full_system'
  trigger: text('trigger').notNull().default('manual'), // 'manual' | 'auto' | 'pre_restore'
  label: text('label').notNull(),
  contentHash: text('content_hash').notNull(),
  countsSummaryJson: text('counts_summary_json').notNull().default('{}'),
  sizeBytes: integer('size_bytes').notNull().default(0),
  payloadJson: text('payload_json').notNull(),
  snapshotCreatedAt: text('snapshot_created_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const achievements = pgTable('achievements', {
  id: serial('id').primaryKey(),
  achievementId: text('achievement_id').notNull().unique(),
  userUid: text('user_uid').notNull(),
  appUserId: text('app_user_id').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  date: text('date').notNull(),
  impact: text('impact').notNull(),
  description: text('description').notNull(),
  metrics: text('metrics'),
  certificateImageUrl: text('certificate_image_url'),
  achievementCreatedAt: text('achievement_created_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const circulars = pgTable('circulars', {
  id: serial('id').primaryKey(),
  circularId: text('circular_id').notNull().unique(),
  decreeNumber: text('decree_number').notNull(),
  title: text('title').notNull(),
  issuer: text('issuer').notNull(),
  issueDate: text('issue_date').notNull(),
  category: text('category').notNull(),
  imageUrl: text('image_url').notNull().default(''),
  summary: text('summary').notNull().default(''),
  tagsJson: text('tags_json').notNull().default('[]'),
  isImportant: boolean('is_important').notNull().default(false),
  uploadedBy: text('uploaded_by'),
  fileType: text('file_type'),
  pdfUrl: text('pdf_url'),
  fileName: text('file_name'),
  fileSize: text('file_size'),
  fullText: text('full_text'),
  decisionArticlesJson: text('decision_articles_json'),
  signatoryTitle: text('signatory_title'),
  circularCreatedAt: text('circular_created_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const schools = pgTable('schools', {
  id: serial('id').primaryKey(),
  schoolId: text('school_id').notNull().unique(),
  name: text('name').notNull(),
  stage: text('stage').notNull(),
  district: text('district'),
  dbNo: text('db_no'),
  gender: text('gender'),
  area: text('area'),
  sequenceNo: integer('sequence_no'),
  pdfSource: text('pdf_source'),
  schoolCreatedAt: text('school_created_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const appNotifications = pgTable('app_notifications', {
  id: serial('id').primaryKey(),
  notificationId: text('notification_id').notNull().unique(),
  targetAppUserId: text('target_app_user_id'), // null = all users, '__admins__' = all admins, else specific appUserId
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('system'),
  priority: text('priority').notNull().default('normal'),
  linkTab: text('link_tab'),
  readByJson: text('read_by_json').notNull().default('[]'),
  deletedByJson: text('deleted_by_json').notNull().default('[]'),
  createdByAppUserId: text('created_by_app_user_id'),
  notificationTimestamp: text('notification_timestamp').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const personalDocuments = pgTable('personal_documents', {
  id: serial('id').primaryKey(),
  docId: text('doc_id').notNull().unique(),
  userUid: text('user_uid').notNull(),
  appUserId: text('app_user_id').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  docYear: integer('doc_year').notNull(),
  docDate: text('doc_date').notNull(),
  issuer: text('issuer'),
  notes: text('notes'),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSize: integer('file_size').notNull().default(0),
  fileDataUrl: text('file_data_url').notNull(),
  docCreatedAt: text('doc_created_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const smartwatchPushSubscriptions = pgTable('smartwatch_push_subscriptions', {
  id: serial('id').primaryKey(),
  endpoint: text('endpoint').notNull().unique(),
  appUserId: text('app_user_id').notNull().default('default'),
  p256dh: text('p256dh').notNull(),
  authKey: text('auth_key').notNull(),
  expirationTime: text('expiration_time'),
  scheduleJson: text('schedule_json').notNull().default('{}'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const smartwatchPushConfig = pgTable('smartwatch_push_config', {
  id: serial('id').primaryKey(),
  configKey: text('config_key').notNull().unique(),
  valueJson: text('value_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  presenceLogs: many(presenceLogs),
  tasks: many(tasks),
  teacherTasks: many(teacherTasks),
  achievements: many(achievements),
  pinResetOtps: many(pinResetOtps),
  aiChatSessions: many(aiChatSessions),
  aiSupportTickets: many(aiSupportTickets),
  userActivityLogs: many(userActivityLogs),
  backupSnapshots: many(backupSnapshots),
  personalDocuments: many(personalDocuments),
}));

export const personalDocumentsRelations = relations(personalDocuments, ({ one }) => ({
  user: one(users, {
    fields: [personalDocuments.appUserId],
    references: [users.appUserId],
  }),
}));

export const achievementsRelations = relations(achievements, ({ one }) => ({
  user: one(users, {
    fields: [achievements.appUserId],
    references: [users.appUserId],
  }),
}));

export const backupSnapshotsRelations = relations(backupSnapshots, ({ one }) => ({
  user: one(users, {
    fields: [backupSnapshots.ownerAppUserId],
    references: [users.appUserId],
  }),
}));

export const userActivityLogsRelations = relations(userActivityLogs, ({ one }) => ({
  user: one(users, {
    fields: [userActivityLogs.appUserId],
    references: [users.appUserId],
  }),
}));

export const aiChatSessionsRelations = relations(aiChatSessions, ({ one }) => ({
  user: one(users, {
    fields: [aiChatSessions.appUserId],
    references: [users.appUserId],
  }),
}));

export const aiSupportTicketsRelations = relations(aiSupportTickets, ({ one }) => ({
  user: one(users, {
    fields: [aiSupportTickets.appUserId],
    references: [users.appUserId],
  }),
}));

export const pinResetOtpsRelations = relations(pinResetOtps, ({ one }) => ({
  user: one(users, {
    fields: [pinResetOtps.appUserId],
    references: [users.appUserId],
  }),
}));

export const presenceLogsRelations = relations(presenceLogs, ({ one }) => ({
  user: one(users, {
    fields: [presenceLogs.appUserId],
    references: [users.appUserId],
  }),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  user: one(users, {
    fields: [tasks.appUserId],
    references: [users.appUserId],
  }),
}));

export const teacherTasksRelations = relations(teacherTasks, ({ one }) => ({
  user: one(users, {
    fields: [teacherTasks.appUserId],
    references: [users.appUserId],
  }),
}));

