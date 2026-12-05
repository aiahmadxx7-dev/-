/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Priority = 'high' | 'medium' | 'low';
export type TaskStatus = 'in_progress' | 'completed' | 'deferred';
export type TaskCategory = 'مراسلات' | 'تقارير' | 'اجتماعات' | 'مشاريع' | 'متابعة' | 'المدارس' | 'أخرى';

export const KUWAIT_EDUCATIONAL_DISTRICTS = [
  'منطقة العاصمة التعليمية',
  'منطقة حولي التعليمية',
  'منطقة الفروانية التعليمية',
  'منطقة الأحمدي التعليمية',
  'منطقة الجهراء التعليمية',
  'منطقة مبارك الكبير التعليمية',
  'إدارة التعليم الخاص والنوعي',
] as const;

export const SCHOOL_STAGES = [
  'رياض أطفال',
  'ابتدائي',
  'متوسط',
  'ثانوي',
] as const;

export type SchoolStageType = 'رياض أطفال' | 'ابتدائي' | 'متوسط' | 'ثانوي';

export interface SchoolItem {
  id: string;
  name: string;
  stage: SchoolStageType;
  district?: string;
  dbNo?: string; // رقم القاعدة المدرسية الإحصائي (DB_No)
  gender?: 'بنين' | 'بنات' | 'مشترك'; // نوع المدرسة
  area?: string; // المنطقة السكنية
  sequenceNo?: number; // الرقم التسلسلي في الملف الرسمي
  pdfSource?: string; // مسار الملف الرسمي المرفق
  createdAt?: string;
}



export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: TaskCategory;
  priority: Priority;
  dueDate: string; // YYYY-MM-DD
  status: TaskStatus;
  subtasks: SubTask[];
  schoolName?: string; // اسم المدرسة أو المنشأة التعليمية
  educationalDistrict?: string; // المنطقة التعليمية بالكويت
  schoolStage?: string; // المرحلة التعليمية (ابتدائي، متوسط، ثانوي، رياض أطفال)
  notes?: string;
  createdAt: string;
  completedAt?: string;
}

export type TeacherTaskCategory =
  | 'تحضير الدروس والخطط'
  | 'التقويم ورصد الدرجات'
  | 'الجدول المدرسي والحصص'
  | 'المناوبة والإشراف'
  | 'الخطط العلاجية والفائقين'
  | 'الاجتماعات الفنية والتطوير'
  | 'الأنشطة واللجان المدرسية';

export interface TeacherTask {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: TeacherTaskCategory;
  priority: Priority;
  subject?: string; // المادة الدراسية
  gradeLevel?: string; // الصف والشعبة (مثال: سابع/2، ثامن/1)
  period?: string; // الحصة الدراسية (الحصة الأولى، الثانية...)
  dutyLocation?: string; // موقع المناوبة أو الإشراف
  dueDate: string; // YYYY-MM-DD
  status: TaskStatus;
  subtasks: SubTask[];
  notes?: string;
  createdAt: string;
  completedAt?: string;
}

export interface TeacherAssignedClass {
  id?: string;
  grade: string; // مثال: سابع / 1
  period: string; // مثال: الحصة الأولى
  room: string; // مثال: مختبر 1 أو قاعة 14
  dayOfWeek: 'الأحد' | 'الإثنين' | 'الثلاثاء' | 'الأربعاء' | 'الخميس';
}

export interface TeacherQuotaItem {
  id: string;
  name: string;
  civilId: string;
  employeeNumber?: string;
  subject: string; // المادة الدراسية الأساسية
  department: string; // القسم (اللغة العربية، الرياضيات، العلوم...)
  stage: SchoolStageType; // ابتدائي، متوسط، ثانوي، رياض أطفال
  schoolName: string;
  weeklyQuota: number; // النصاب الأسبوعي للحصص (مثال: 14 حصة)
  actualClassesAssigned: number; // الحصص المسندة فعلياً
  reserveClassesCount: number; // حصص الاحتياط المكلّف بها
  assignedClasses: TeacherAssignedClass[];
  phone?: string;
  avatarColor?: string;
  attendanceRate?: number; // نسبة الحضور الصفي 98%
}

export interface ClassBiometricAttendance {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherCivilId: string;
  subject: string;
  gradeLevel: string; // الصف والشعبة (مثال: تاسع / 2)
  period: string; // الحصة (الحصة الأولى إلى السابعة)
  roomNumber: string; // رقم القاعة أو المختبر
  schoolName: string;
  verifiedAt: string; // ISO string
  verificationMethod: 'face_id' | 'fingerprint';
  biometricConfidence: number; // e.g. 99.4%
  deviceInfo?: string;
  deviceType?: 'iphone' | 'android' | 'web';
  gpsLocation?: string;
  attendanceCode?: string;
  photoUrl?: string; // صورة التوثيق الحية للحضور الصفي
  watermarkInfo?: string;
  notes?: string;
  status: 'present_verified' | 'delayed_verified' | 'substituted';
  adminNotified?: boolean; // تم إرسال إشعار فوري لمدير النظام
  adminNotifiedAt?: string; // توقيت استلام مدير النظام للإشعار
  lessonTopic?: string; // عنوان الدرس أو الموضوع التعليمي
}

export type TeacherPermissionMode = 'without_permission' | 'with_permission';
export type TeacherPresenceMethod = 'camera' | 'manual';
export type TeacherPresenceComplianceStatus =
  | 'within_window'
  | 'exempt_by_permission'
  | 'exempt_by_reduced_hours'
  | 'before_window'
  | 'after_window';

export interface TeacherPresenceRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherCivilId?: string;
  schoolName?: string;
  stage: SchoolStageType;
  permissionMode: TeacherPermissionMode;
  stageStartTime24: string; // وقت بداية الدوام الرسمي للمرحلة (مثال: 07:15)
  referenceStartTime24: string; // وقت المرجع المحتسب منه (الحضور أو الاستئذان)
  permissionStartTime24?: string; // وقت الاستئذان الصباحي عند اختيار مع استئذان
  allowedWindowStart24: string; // بداية نافذة التواجد المحسوبة آلياً
  allowedWindowEnd24: string; // نهاية نافذة التواجد المحسوبة آلياً
  allowedWindowRange24: string; // مثال: "09:16 - 10:15"
  allowedWindowRange12Ar: string; // مثال: "09:16 ص – 10:15 ص"
  punchTime24: string; // وقت البصمة الفعلي 24 ساعة
  punchTime12Ar: string; // وقت البصمة الفعلي 12 ساعة
  method: TeacherPresenceMethod;
  biometricType?: 'face_id' | 'fingerprint';
  photoUrl?: string;
  verificationCode: string;
  isWithinAllowedWindow: boolean;
  isPresenceExempt: boolean;
  complianceStatus: TeacherPresenceComplianceStatus;
  statusBadge: string;
  statusNote: string;
  notes?: string;
  dateKey: string; // YYYY-MM-DD (تاريخ اليوم المحلي)
  dateFormatted: string; // YYYY/MM/DD
  recordedAt: string; // ISO string
}

export type AchievementCategory = 'إنجاز وظيفي' | 'مشروع نوعي' | 'تكريم وشكر' | 'تطوير وتسريع' | 'شهادة مهنية';

export interface Achievement {
  id: string;
  userId: string;
  title: string;
  category: AchievementCategory;
  date: string;
  impact: string; // الأثر المحقق
  description: string;
  metrics?: string; // إحصائية رقمية مثل "+25% إنجاز أسرع" أو "300 معاملة"
  certificateImageUrl?: string;
  createdAt: string;
}

export type CircularCategory = 'قرارات وزارية' | 'لوائح وإجازات' | 'شؤون إدارية' | 'نشرات دورية' | 'تعاميم مالية';

export interface Circular {
  id: string;
  decreeNumber: string; // رقم القرار أو التعميم
  title: string;
  issuer: string; // الجهة المصدرة
  issueDate: string; // تاريخ الصدور
  category: CircularCategory;
  imageUrl: string;
  summary: string;
  tags: string[];
  isImportant: boolean;
  uploadedBy?: string;
  createdAt: string;
  fileType?: 'image' | 'pdf' | 'document'; // نوع الملف
  pdfUrl?: string; // رابط أو DataURL لملف PDF
  fileName?: string; // اسم ملف PDF أو الوثيقة
  fileSize?: string; // حجم الملف (مثال: 1.2 MB)
  fullText?: string; // النص الرسمي الكامل للنشرة / القرار لتسهيل القراءة على الهاتف
  decisionArticles?: string[]; // مواد وبنود القرار الرسمية
  signatoryTitle?: string; // صفة الموقع (وكيل الوزارة / وزير التربية)
}

export interface UserPermissions {
  canManageUsers?: boolean; // إدارة المستخدمين وتعديل الصلاحيات
  canManageCirculars?: boolean; // إدارة ونشر القرارات والتعاميم الوزارية
  canManageSchools?: boolean; // إضافة وتعديل دليل مدارس الكويت
  canAccessSchoolsDb?: boolean; // قاعدة المدارس — الاطلاع والبحث في أرقام القواعد المدرسية الرسمية (DB_No)
  canExportBackup?: boolean; // تصدير ونسخ واسترجاع قاعدة البيانات
  canApproveTasks?: boolean; // اعتماد وتوثيق المهام والإنجازات
}

export interface UserProfile {
  id: string;
  name: string;
  jobTitle: string; // المسمى الوظيفي
  title?: string; // alias for jobTitle
  department: string; // الإدارة / القسم
  workplace?: string; // مركز العمل / المدرسة
  zone?: string; // المنطقة التعليمية
  civilId: string; // الرقم المدني (المعرف الأساسي للموظف)
  employeeNumber?: string; // الرقم الوظيفي (اختياري)
  pin?: string; // رمز الدخول السري / كلمة المرور
  avatarColor: string;
  email: string;
  phone: string;
  joinDate: string;
  role?: 'admin' | 'employee'; // رتبة وصلاحية المستخدم (مدير النظام أو موظف)
  permissions?: UserPermissions; // الصلاحيات التفصيلية الممنوحة للحساب
  isAuthorizedByAdmin?: boolean; // هل تم تفويض الحساب وصلاحيات النظام من قبل مدير النظام؟
  delegatedBy?: string; // جهة أو صفة مدير النظام المفوض (مثال: مدير النظام المعتمد)
  delegatedAt?: string; // تاريخ ووقت تفويض صلاحيات النظام
  delegationNote?: string; // بيان أو رقم كتاب التفويض الرسمي
  hasFaceIdEnabled?: boolean; // مفعل لبصمة الوجه للهاتف (Face ID / Biometric)
  lastFaceIdAuthAt?: string; // تاريخ ووقت آخر تسجيل دخول ناجح ببصمة الوجه
  gender?: 'female' | 'male' | 'أنثى' | 'ذكر'; // الجنس (لحساب دوام الإناث 6:15 والذكور 6:30)
  firebaseUid?: string; // معرف حساب Google المرتبط بالمصادقة السحابية
}

// Weekly Work Days in Kuwait Official Government Schedule (Sunday to Thursday)
export type WorkDayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu';

export interface WorkDayDef {
  key: WorkDayKey;
  label: string;
  shortLabel: string;
  dayIndex: number;
}

export const KUWAIT_WORK_DAYS: WorkDayDef[] = [
  { key: 'sun', label: 'الأحد', shortLabel: 'أحد', dayIndex: 0 },
  { key: 'mon', label: 'الإثنين', shortLabel: 'إثنين', dayIndex: 1 },
  { key: 'tue', label: 'الثلاثاء', shortLabel: 'ثلاثاء', dayIndex: 2 },
  { key: 'wed', label: 'الأربعاء', shortLabel: 'أربعاء', dayIndex: 3 },
  { key: 'thu', label: 'الخميس', shortLabel: 'خميس', dayIndex: 4 },
];

// Employee Core Achievement & Leave/Attendance Categories (Unified 37 items)
export type CoreAchievementCategoryKey =
  | 'assignments' // 1- التكاليف
  | 'reduced_hours' // 2- تخفيف ساعات العمل / تخفيف ساعات عمل
  | 'permissions' // 3- الاستئذانات
  | 'presence_punch' // 4- بصمة الحضور والانصراف
  | 'tardiness_approvals' // 5- اعتماد التأخيرات والاستقطاعات
  | 'partial_absence' // 6- تغيب جزئي من المرتب
  | 'teacher_linking' // 7- ربط المعلمين
  | 'teacher_transfers' // 8- نقل المعلمين
  | 'medical_council' // 9- المجلس الطبي
  | 'maternity_leave' // 10- اجازه وضع
  | 'motherhood_care_leave' // 11- اجازه رعاية أمومة ( براتب / نصف )
  | 'special_leave' // 12- اجازه خاصه
  | 'unpaid_family_leave' // 13- اجازه اسره بدون راتب
  | 'spouse_companion_leave' // 14- اجازه مرافق زوج / زوجه
  | 'patient_companion_leave' // 15- اجازه مرافق مريض /( معاق )
  | 'iddah_leave' // 16- اجازه عده
  | 'hajj_leave' // 17- اجازه حج
  | 'childhood_care_leave' // 18- اجازه رعاية طفوله
  | 'sports_leave' // 19- اجازه تفرغ رياضي
  | 'private_study_leave' // 20- تفرغ لحسابه الخاص
  | 'bereavement_leave' // 21- اجازه تعزيه
  | 'abroad_treatment_leave' // 22- اجازه علاج بالخارج /( معاق )
  | 'end_service_memo' // 23- مذكره انهاء خدمه
  | 'emergency_leave' // 24- الاجازات الطارئة
  | 'periodic_leave' // 25- اجازه دوريه
  | 'sick_leave_replacement' // 26- استبدال المرضية
  | 'sick_leaves' // 27- المرضيات
  | 'work_absence' // 28- انقطاع عن العمل
  | 'recommendation_notice' // 29- اشعار توصيه
  | 'salary_stop' // 30- وقف راتب
  | 'salary_release' // 31- صرف راتب
  | 'legal_affairs_referral' // 32- تحويل للشؤون القانونية
  | 'leave_balance_statement' // 33- بيان رصيد اجازات
  | 'return_to_work_after_leave' // 34- مباشره عمل عقب اجازه
  | 'job_status_settlement' // 35- تسويه وضع وظيفي
  | 'service_termination' // 36- انهاء خدمه
  | 'teacher_biometric_enrollment' // 37- تبصيم المعلمين
  | 'support_ticket_issue' // 38- ابلاغ عن مشكله ( نظام دعم المستفيدين)
  | 'official_agency_letters' // 39- كتب المخاطبة للجهات
  | 'resignation_withdrawal_letter' // 40- كتاب سحب استقالة
  | 'biometric_transfer' // 41- نقل البصمة
  | 'biometric_affidavits' // 42- إفادات البصمة
  | 'presence_biometric_punch' // 43- بصمه التواجد
  | 'cancel_modify_leave_reduction' // 44- الغاء أو تعديل (اجازه - تخفيف ساعات عمل )
  | 'define_biometric_numbers' // 45- تعريف ارقام البصمة
  | 'modify_cancel_decisions' // 46- تعديل أو الغاء القرارات
  | 'annual_transfer_biometric_move' // 47- نقل البصمة لجميع قرارات النقل بداية العام
  | 'staff_linking' // 48- ربط العاملين
  | 'biometric_calibration' // 49- ضبط البصمة
  | 'residency_renewal' // 50- تجديد الإقامة
  | 'data_transfer' // 51- نقل البيانات
  | 'data_update' // 52- تحديث البيانات
  | 'exit_permits'; // 53- الخروجيات

export interface DailyAchievementRecord {
  sun: number;
  mon: number;
  tue: number;
  wed: number;
  thu: number;
}

export interface WeeklyAchievementItem {
  id: CoreAchievementCategoryKey;
  number: number;
  name: string;
  shortDesc: string;
  counts: DailyAchievementRecord;
  color: string;
  iconName: string;
}

// App Notifications System
export type NotificationType = 'circular' | 'task' | 'presence' | 'achievement' | 'teacherTask' | 'system';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  timestamp: string;
  isRead: boolean;
  linkTab?: string;
  priority?: 'high' | 'normal' | 'low';
}

// Work Biometric Punch Type (بصمة تسجيل دخول، إثبات تواجد، بصمة تسجيل خروج)
export type WorkPunchType = 'check_in' | 'presence' | 'check_out';

// Presence & Daily Biometric Attendance Record (بصمة الدوام الرسمي - ديوان الخدمة المدنية)
export interface PresenceAttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  civilId: string;
  department: string;
  jobTitle?: string;
  punchType?: WorkPunchType; // 'check_in' (دخول) | 'presence' (تواجد) | 'check_out' (خروج)
  timestamp: string; // ISO date
  timeFormatted: string; // e.g. "10:45 ص"
  dateFormatted: string; // e.g. "2026/11/08"
  method: 'face_id' | 'fingerprint' | 'manual';
  deviceInfo: string;
  gpsLocation: string;
  verificationCode: string; // e.g. "KW-IN-20261108-9481" | "KW-OUT-..." | "KW-PRES-..."
  status: 'verified';
  photoUrl?: string;
  notes?: string;
  hasMorningPermission?: boolean; // استئذان الموظف الصباحي (07:00، 07:30، 08:00)
  permissionStartTime?: string; // وقت بداية الاستئذان الاختياري ("07:00" | "07:30" | "08:00")
  isPresenceExempt?: boolean; // غير ملزم ببصمة تواجد (بصمة دخول خلال فترة التواجد)
  presenceExemptionReason?: string; // سبب الإعفاء الرسمي وفق ضوابط ديوان الخدمة المدنية
  allowedWindowRange?: string; // الفترة المسموح بها لبصمة إثبات التواجد (مثال: "09:00 - 10:00")
  isWithinAllowedWindow?: boolean; // هل تمت البصمة داخل الفترة المسموح بها؟
  windowComplianceStatus?: 'within_window' | 'before_window' | 'after_window'; // حالة الالتزام بالفترة
  windowStatusNote?: string; // توصيف حالة البصمة المحفوظ (ضمن الفترة أو خارجها)
  attendanceSheetImageUrl?: string; // صورة كشف الحضور الصباحي المرفقة
  attendanceSheetImageName?: string; // اسم ملف صورة كشف الحضور
  attendanceSheetAttachedAt?: string; // وقت إرفاق صورة كشف الحضور (ISO)
}

// Settings for Presence Reminder
export interface PresenceReminderSettings {
  isEnabled: boolean;
  scheduledTime: string; // e.g. "10:30"
  soundEnabled: boolean;
  browserNotificationsEnabled: boolean;
  repeatDaily: boolean;
}

// Saved Login Credentials for Employees & Users
export interface SavedLoginCredential {
  userId: string;
  name: string;
  civilId: string;
  pin: string;
  jobTitle?: string;
  department?: string;
  avatarColor?: string;
  role?: 'admin' | 'employee';
  savedAt: string;
  lastLoginAt: string;
  autoLogin?: boolean;
  firebaseUid?: string;
}

// Support, Suggestions & Inquiries Ticket
export type IssueCategory =
  | 'دوام وبصمة والدوام المرن'
  | 'الأعمال الإضافية والإجازات'
  | 'مشاكل فنية وتقنية بالمنظومة'
  | 'استفسارات إدارية ولوائح الخدمة'
  | 'الميدان التربوي والمدارس والأنصبة'
  | 'مقترح تطويري للمنظومة'
  | 'مقترحات وملاحظات عامة';

export interface TicketFollowUp {
  id: string;
  sender: 'user' | 'ai' | 'admin';
  senderName?: string;
  text: string;
  timestamp: string;
}

export interface SupportTicket {
  id: string;
  referenceNumber: string;
  userId: string;
  userName: string;
  civilId?: string;
  jobTitle?: string;
  department?: string;
  workplace?: string;
  title: string;
  category: IssueCategory;
  priority: 'high' | 'medium' | 'low';
  description: string;
  status: 'pending_review' | 'in_progress' | 'answered' | 'resolved_by_ai' | 'closed';
  aiResponse: string;
  aiDiagnostic?: string;
  aiLegalReference?: string;
  aiRespondedAt: string;
  createdAt: string;
  followUps?: TicketFollowUp[];
  satisfactionRating?: number; // 1..5
  satisfactionHelpful?: 'helpful' | 'needs_followup';
  ratedAt?: string;
}

export type PersonalDocumentCategory =
  | 'دورات تدريبية'
  | 'قرارات وترقيات'
  | 'تقارير الكفاءة'
  | 'مرفقات الإجازات'
  | 'كتب رسمية'
  | 'مستندات أخرى';

export interface PersonalDocument {
  id: string;
  userId: string;
  title: string;
  category: PersonalDocumentCategory;
  year: number;
  docDate: string;
  issuer?: string;
  notes?: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  fileDataUrl: string;
  createdAt: string;
}

export type AiExecutedActionType =
  | 'create_task'
  | 'complete_task'
  | 'create_teacher_task'
  | 'complete_teacher_task'
  | 'log_presence_punch'
  | 'calculate_schedule'
  | 'create_support_ticket';

export interface AiExecutedAction {
  id: string;
  type: AiExecutedActionType;
  title: string;
  summary: string;
  targetTab?: 'tasks' | 'teacherTasks' | 'home' | 'aiAssistant';
  timestamp: string;
  task?: Task;
  teacherTask?: TeacherTask;
  presenceRecord?: PresenceAttendanceRecord;
  supportTicket?: SupportTicket;
  scheduleDetails?: {
    checkInTime: string;
    permissionTime?: string;
    allowedPresenceWindow: string;
    femaleDepartureTime: string;
    maleDepartureTime: string;
    userDepartureTime: string;
  };
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  suggestedPrompts?: string[];
  executedActions?: AiExecutedAction[];
  attachmentMeta?: {
    fileName: string;
    mimeType: string;
    sizeBytes?: number;
  };
  isError?: boolean;
  retryPrompt?: string;
}

export interface AiChatSession {
  id: string;
  userId: string;
  civilId?: string;
  title: string;
  messages: AiChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AppDepartmentStat {
  department: string;
  count: number;
  percentage: number;
}

export type AppLoginMethod =
  | 'google'
  | 'civil_pin'
  | 'otp'
  | 'quick_login'
  | 'auto_login'
  | 'session_restore'
  | 'register'
  | 'face_id';

export type AppActivityEventType =
  | 'login'
  | 'section_visit'
  | 'session_restore'
  | 'register'
  | 'viewer_visit'
  | 'viewer_section';

export interface AppSectionUsageStat {
  section: string;
  visits: number;
  percentage: number;
}

export interface AppActivityEventEntry {
  id: string;
  appUserId: string;
  userName: string;
  civilId?: string;
  eventType: AppActivityEventType;
  section?: string;
  loginMethod?: string;
  deviceSummary?: string;
  details?: string;
  occurredAt: string;
}

export interface AppViewerEntry {
  visitorId: string;
  label: string;
  viewerType: 'guest' | 'registered';
  civilId?: string;
  role?: 'admin' | 'employee';
  firstSeenAt: string;
  lastSeenAt: string;
  totalViews: number;
  lastSection?: string;
  visitedSections: Array<{ section: string; count: number }>;
  deviceSummary?: string;
  isOnlineNow: boolean;
}

export interface AppViewerSummary {
  onlineNowCount: number;
  guestViewersCount: number;
  guestViewsTodayCount: number;
  registeredViewersTodayCount: number;
  totalPageViews: number;
}

export interface AppUserStatsSummary {
  totalUsers: number;
  adminCount: number;
  employeeCount: number;
  authorizedCount: number;
  googleLinkedCount: number;
  faceIdEnabledCount: number;
  departmentsCount: number;
  byDepartment: AppDepartmentStat[];
  activeTodayCount?: number;
  activeLast7DaysCount?: number;
  totalLoginSessions?: number;
  totalSectionVisits?: number;
  topAppSections?: AppSectionUsageStat[];
  source: 'database' | 'local';
  updatedAt: string;
}

export interface AppUserRecentEntry {
  id: string;
  name: string;
  civilId?: string;
  phone?: string;
  email?: string;
  jobTitle: string;
  department: string;
  workplace?: string;
  zone?: string;
  role: 'admin' | 'employee';
  isAuthorizedByAdmin: boolean;
  hasGoogleLinked: boolean;
  hasFaceIdEnabled: boolean;
  joinDate: string;
  createdAtIso?: string;
  avatarColor: string;
  loginCount?: number;
  lastLoginAt?: string;
  lastActiveAt?: string;
  lastLoginMethod?: string;
  lastSection?: string;
  sectionUsage?: Record<string, number>;
  topSections?: Array<{ section: string; count: number }>;
  lastDeviceSummary?: string;
}

export interface AppUserAdminAnalytics {
  stats: AppUserStatsSummary;
  recentUsers: AppUserRecentEntry[];
  recentActivities?: AppActivityEventEntry[];
  viewerSummary?: AppViewerSummary;
  viewers?: AppViewerEntry[];
}

export type ReducedHoursAmount = 0 | 60 | 120;

export type ReducedHoursPlacement = 'start' | 'end' | 'split';

export type ReducedHoursReason =
  | 'none'
  | 'maternity'
  | 'medical'
  | 'disability'
  | 'caregiver';

export interface StageReducedHoursPreferences {
  stage: SchoolStageType;
  reductionMinutes: ReducedHoursAmount;
  placement: ReducedHoursPlacement;
  reason: ReducedHoursReason;
  presenceExemptionEnabled?: boolean;
}

export interface StagePartialAbsenceRecord {
  id: string;
  userId?: string;
  userName?: string;
  dateKey: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  stage: SchoolStageType;
  reductionMinutes: ReducedHoursAmount;
  placement: ReducedHoursPlacement;
  reason: ReducedHoursReason;
  actualArrival24: string;
  actualDeparture24: string;
  midDayAbsenceMinutes: number;
  morningLateMinutes: number;
  earlyDepartureMinutes: number;
  totalPartialAbsenceMinutes: number;
  netWorkedMinutes: number;
  requiredNetMinutes: number;
  presenceWindowRange24: string;
  presenceWindowRange12Ar: string;
  notes?: string;
  createdAt: string;
}

export type ExcellentWorkCategoryId =
  | 'kindergarten'
  | 'primary_intermediate'
  | 'secondary'
  | 'technical_supervisor';

export interface ExcellentWorkCalculatorState {
  categoryId: ExcellentWorkCategoryId;
  totalWorkDays: number;
  sickLeaveDays: number;
  unexcusedAbsenceDays: number;
  specialLeaveDays: number;
  includePartialAbsenceDays: boolean;
}

export type BackupScope = 'personal' | 'full_system';
export type BackupTriggerType = 'manual' | 'auto' | 'pre_restore';
export type BackupStorageLocation = 'local' | 'cloud' | 'both';

export interface BackupCountsSummary {
  usersCount: number;
  tasksCount: number;
  teacherTasksCount: number;
  achievementsCount: number;
  presenceCount: number;
  circularsCount: number;
  schoolsCount: number;
  aiSessionsCount: number;
  supportTicketsCount: number;
}

export interface BackupPayloadData {
  version: string;
  scope: BackupScope;
  exportDate: string;
  ownerUserId: string;
  ownerCivilId?: string;
  ownerName?: string;
  users?: UserProfile[];
  tasks?: Task[];
  teacherTasks?: TeacherTask[];
  achievements?: Achievement[];
  circulars?: Circular[];
  schools?: SchoolItem[];
  presenceLogs?: PresenceAttendanceRecord[];
  teacherPresenceRecords?: TeacherPresenceRecord[];
  aiChatSessions?: AiChatSession[];
  supportTickets?: SupportTicket[];
  notifications?: AppNotification[];
  presenceSettings?: PresenceReminderSettings;
  stageReducedPrefs?: StageReducedHoursPreferences;
  stagePartialAbsenceLogs?: StagePartialAbsenceRecord[];
  excellentWorkPrefs?: ExcellentWorkCalculatorState;
}

export interface BackupSnapshot {
  id: string;
  ownerUserId: string;
  ownerCivilId?: string;
  ownerName?: string;
  scope: BackupScope;
  trigger: BackupTriggerType;
  label: string;
  contentHash: string;
  countsSummary: BackupCountsSummary;
  sizeBytes: number;
  storageTarget: BackupStorageLocation;
  createdAt: string;
  payload?: BackupPayloadData;
}

export interface BackupPreferences {
  autoBackupEnabled: boolean;
  autoBackupIntervalMinutes: number;
  maxLocalSnapshots: number;
  syncAutoSnapshotsToCloud: boolean;
  lastAutoCheckAt?: string;
  lastAutoBackupAt?: string;
  lastAutoHash?: string;
  lastCloudSyncAt?: string;
}

export type WorkPermissionType = 'morning' | 'midday' | 'evening';

export type WorkPermissionDurationHours = 1 | 2 | 3;

export interface WorkPermissionRecord {
  id: string;
  userId: string;
  userName: string;
  dateKey: string; // YYYY-MM-DD (local)
  monthKey: string; // YYYY-MM (local)
  dateFormatted: string;
  type: WorkPermissionType;
  startTime24: string; // HH:MM
  endTime24: string; // HH:MM
  durationHours: WorkPermissionDurationHours;
  reason: string;
  createdAt: string;
  isPresenceExempt?: boolean;
  presenceWindowRange24?: string;
  presenceExemptionReason?: string;
}

export interface MonthlyWorkPermissionSummary {
  monthKey: string;
  usedHours: number;
  remainingHours: number;
  usedCount: number;
  remainingCount: number;
  maxHours: number;
  maxCount: number;
  records: WorkPermissionRecord[];
}

export interface TeacherStagePunchRecord {
  id: string;
  userId: string;
  userName: string;
  stage: SchoolStageType;
  punchType: WorkPunchType; // 'check_in' | 'presence' | 'check_out'
  dateKey: string; // YYYY-MM-DD (local)
  dateFormatted: string;
  time24: string; // HH:MM
  time12Ar: string;
  recordedAt: string; // ISO
  method: 'instant' | 'manual' | 'auto_exempt';
  graceStatus?: 'within_grace' | 'before_grace' | 'after_grace';
  allowedWindowRange24?: string;
  isWithinAllowedWindow?: boolean;
  isPresenceExempt?: boolean;
  presenceExemptionReason?: string;
  notes?: string;
  attendanceSheetImageUrl?: string; // صورة كشف الحضور الصباحي المرفقة
  attendanceSheetImageName?: string; // اسم ملف صورة كشف الحضور
  attendanceSheetAttachedAt?: string; // وقت إرفاق صورة كشف الحضور (ISO)
}

export interface TeacherStageWorkPermissionRecord {
  id: string;
  userId: string;
  userName: string;
  stage: SchoolStageType;
  dateKey: string; // YYYY-MM-DD (local)
  monthKey: string; // YYYY-MM (local)
  dateFormatted: string;
  type: WorkPermissionType;
  startTime24: string;
  endTime24: string;
  durationHours: number; // e.g. 1, 1.5, 2, 3
  durationMinutes: number;
  reason: string;
  createdAt: string;
  isPresenceExempt?: boolean;
  presenceWindowRange24?: string;
  presenceExemptionReason?: string;
}

export interface MonthlyTeacherStagePermissionSummary {
  monthKey: string;
  usedHours: number;
  remainingHours: number;
  usedCount: number;
  remainingCount: number;
  maxHours: number;
  maxCount: number;
  records: TeacherStageWorkPermissionRecord[];
}

export interface EmployeeDirectoryItem {
  id: string;
  name: string;
  civilId: string;
  isCivilIdMasked: boolean;
  employeeNumber?: string;
  jobTitle: string;
  department: string;
  workplace?: string;
  zone?: string;
  email?: string;
  phone?: string;
  joinDate: string;
  role: 'admin' | 'employee';
  isAuthorizedByAdmin: boolean;
  avatarColor: string;
  loginCount?: number;
  lastActiveAt?: string;
  isSelf: boolean;
}

export interface EmployeeDirectoryResponse {
  isSupervisor: boolean;
  totalCount: number;
  supervisorCount: number;
  employeeCount: number;
  departments: string[];
  employees: EmployeeDirectoryItem[];
  generatedAt: string;
}




