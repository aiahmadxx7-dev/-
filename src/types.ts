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
}

export interface UserProfile {
  id: string;
  name: string;
  jobTitle: string; // المسمى الوظيفي
  department: string; // الإدارة / القسم
  civilId: string; // الرقم المدني (المعرف الأساسي للموظف)
  employeeNumber?: string; // الرقم الوظيفي (اختياري)
  pin?: string; // رمز الدخول السري / كلمة المرور
  avatarColor: string;
  email: string;
  phone: string;
  joinDate: string;
  role?: 'admin' | 'employee'; // رتبة وصلاحية المستخدم (حصرية لمدير النظام أحمد ناجي الحبيشي)
}

export interface KuwaitPrayerTimeItem {
  id: string;
  key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  nameAr: string;
  timeStr: string; // e.g. "04:52 ص"
  dateObj: Date;
  isPassed: boolean;
  isNext: boolean;
}

export interface KuwaitWeatherInfo {
  governorate: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  windDirection: string;
  conditionAr: string;
  conditionIcon: 'sun' | 'cloud' | 'rain' | 'wind';
  uvIndex: number;
  airQuality: string;
  advisory: string;
  lastUpdated: string;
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

// The 6 Employee Core Achievement Categories
export type CoreAchievementCategoryKey =
  | 'assignments' // 1- التكاليف
  | 'reduced_hours' // 2- تخفيف ساعات العمل
  | 'permissions' // 3- الاستئذانات
  | 'presence_punch' // 4- بصمة تواجد
  | 'teacher_linking' // 5- ربط المعلمين
  | 'teacher_transfers'; // 6- نقل المعلمين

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

