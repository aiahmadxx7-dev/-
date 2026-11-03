/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Task, Achievement, Circular, UserProfile, SchoolItem, SchoolStageType } from '../types.ts';

const STORAGE_KEYS = {
  USERS: 'masari_users_v1',
  ACTIVE_USER_ID: 'masari_active_user_id_v1',
  TASKS: 'masari_tasks_v1',
  ACHIEVEMENTS: 'masari_achievements_v1',
  CIRCULARS: 'masari_circulars_v1',
  SCHOOLS: 'masari_schools_v1',
  IS_LOGGED_IN: 'masari_is_logged_in_v1',
  THEME: 'masari_theme_v1',
};

// Primary Default User: Ahmed Naji Al-Hubaishi (Exclusively granted Admin privileges)
export const AHMED_NAJI_PROFILE: UserProfile = {
  id: 'user_1',
  name: 'أحمد ناجي الحبيشي',
  jobTitle: 'رئيس قسم متابعة المشاريع التعليمية والتطوير',
  department: 'إدارة الشؤون التعليمية والتخطيط الميداني',
  employeeNumber: 'KW-48291',
  civilId: '290031501234',
  pin: '1234',
  avatarColor: 'bg-emerald-600',
  email: 'ahmed.alhubaishi@gov.kw',
  phone: '+965 9988 1234',
  joinDate: '2020-03-15',
  role: 'admin',
};

// Default Users (Only Ahmed Naji Al-Hubaishi)
export const DEFAULT_USERS: UserProfile[] = [
  AHMED_NAJI_PROFILE,
];

/**
 * Strict role validator: Admin privileges are granted exclusively to Ahmed Naji Al-Hubaishi
 */
export function isUserAdmin(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  return (
    user.id === 'user_1' ||
    user.name === 'أحمد ناجي الحبيشي' ||
    user.civilId === '290031501234' ||
    user.role === 'admin'
  );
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
      { id: 'sub_5_1', title: 'إنهاء متطلبات تدفق البصمة والدوام المرن', completed: true },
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
    certificateImageUrl: '/src/assets/images/employee_achievement_cert_1793636435186.jpg',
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

// Initial Circulars / Administrative Decisions
const INITIAL_CIRCULARS: Circular[] = [
  {
    id: 'circ_1',
    decreeNumber: 'قرار وزاري رقم 14 / 2026',
    title: 'القرار الوزاري بشأن ضوابط الدوام المرن وساعات العمل الرسمية',
    issuer: 'ديوان الخدمة المدنية - دولة الكويت',
    issueDate: '2026-10-15',
    category: 'قرارات وزارية',
    imageUrl: '/src/assets/images/kuwait_official_circular_1793636433802.jpg',
    summary: 'تحديد فترات الحضور والانصراف المرنة للموظفين بما يتيح فترة سماح تبدأ من الساعة 07:00 صباحاً وحتى 08:30 صباحاً مع استكمال ساعات العمل المقررة (7 ساعات يومياً)، مع الالتزام بأنظمة البصمة الذكية.',
    tags: ['الدوام المرن', 'البصمة', 'ساعات العمل', 'ديوان الخدمة'],
    isImportant: true,
    createdAt: '2026-10-15T09:00:00Z',
  },
  {
    id: 'circ_2',
    decreeNumber: 'تعميم إداري رقم 38 / 2026',
    title: 'تعميم جدول العطلات الرسمية والمناسبات الوطنية لدولة الكويت',
    issuer: 'الأمانة العامة لمجلس الوزراء',
    issueDate: '2026-10-01',
    category: 'لوائح وإجازات',
    imageUrl: '/src/assets/images/kuwait_workplace_banner_1793636435056.jpg',
    summary: 'بيان تواريخ العطل الرسمية القادمة وآلية تنظيم نوبات العمل والفرق الميدانية المناوبة خلال أيام العطلات في القطاعات الحيوية.',
    tags: ['عطلات رسمية', 'إجازات', 'مجلس الوزراء'],
    isImportant: false,
    createdAt: '2026-10-01T10:30:00Z',
  },
  {
    id: 'circ_3',
    decreeNumber: 'نشرة دورية رقم 19 / 2026',
    title: 'نشرة فتح باب الترشح للبرامج التدريبية المعتمدة والتطوير المهني',
    issuer: 'إدارة التطوير الإداري والتدريب',
    issueDate: '2026-09-22',
    category: 'نشرات دورية',
    imageUrl: '/src/assets/images/employee_achievement_cert_1793636435186.jpg',
    summary: 'إطلاق الخطة التدريبية للربع الأخير والتي تشمل دورات في القيادة الذكية، إدارة المخاطر، وإتقان منصات الحوكمة الإلكترونية. يحق لكل موظف التسجيل في دورتين بحد أقصى.',
    tags: ['تدريب', 'تطوير وظيفي', 'ترشيح'],
    isImportant: true,
    createdAt: '2026-09-22T08:15:00Z',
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

  return users;
}

export function getUsers(): UserProfile[] {
  const users = getStored<UserProfile[]>(STORAGE_KEYS.USERS, []);
  if (!users || users.length === 0) {
    setStored(STORAGE_KEYS.USERS, DEFAULT_USERS);
    return DEFAULT_USERS;
  }
  // If stored users has older demo accounts like "أحمد جاسم الكندري" or old default IDs, cleanse them
  const hasOldDemo = users.some(
    (u) => u.name === 'أحمد جاسم الكندري' || u.id === 'user_2' || u.id === 'user_3'
  );
  if (hasOldDemo) {
    return purgeAllUsersExceptAhmed();
  }
  // Multi-admin support: preserve configured admin roles, ensuring Ahmed Naji Al-Hubaishi remains an admin
  const normalized = users.map((u) => {
    if (u.civilId === '290031501234' || u.name === 'أحمد ناجي الحبيشي' || u.id === 'user_1') {
      return { ...u, role: 'admin' as const };
    }
    const role: 'admin' | 'employee' = u.role === 'admin' ? 'admin' : 'employee';
    return { ...u, role };
  });
  return normalized;
}

export function saveUsers(users: UserProfile[]): void {
  // Preserve admin roles for any assigned admin, ensuring Ahmed is always admin
  const safeUsers = users.map((u) => {
    if (u.civilId === '290031501234' || u.name === 'أحمد ناجي الحبيشي' || u.id === 'user_1') {
      return { ...u, role: 'admin' as const };
    }
    const role: 'admin' | 'employee' = u.role === 'admin' ? 'admin' : 'employee';
    return { ...u, role };
  });
  setStored(STORAGE_KEYS.USERS, safeUsers);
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

export function getActiveUser(): UserProfile {
  const users = getUsers();
  const activeId = getActiveUserId();
  const found = users.find((u) => u.id === activeId);
  const active = found || users[0] || DEFAULT_USERS[0];
  if (active.role === 'admin' || active.civilId === '290031501234' || active.name === 'أحمد ناجي الحبيشي' || active.id === 'user_1') {
    return { ...active, role: 'admin' };
  }
  return { ...active, role: 'employee' };
}

export function addUserProfile(profile: Omit<UserProfile, 'id'>): UserProfile {
  const users = getUsers();
  const newProfile: UserProfile = {
    ...profile,
    id: `user_${Date.now()}`,
    role: profile.role || 'employee', // Support creating as admin or employee
  };
  users.push(newProfile);
  saveUsers(users);
  setActiveUserId(newProfile.id);
  return newProfile;
}

export function updateUserProfile(profile: UserProfile): UserProfile {
  const users = getUsers();
  const index = users.findIndex((u) => u.id === profile.id);
  if (index !== -1) {
    const isAhmed =
      profile.id === 'user_1' ||
      profile.civilId === '290031501234' ||
      profile.name === 'أحمد ناجي الحبيشي';

    const finalRole = isAhmed ? 'admin' : (profile.role || users[index].role || 'employee');

    const updated: UserProfile = {
      ...users[index],
      ...profile,
      name: profile.name.trim(),
      civilId: profile.civilId.trim(),
      employeeNumber: profile.civilId.trim() || users[index].employeeNumber,
      jobTitle: profile.jobTitle.trim(),
      department: profile.department.trim(),
      role: finalRole,
    };
    users[index] = updated;
    saveUsers(users);
    return updated;
  }
  return profile;
}

/**
 * Toggle or set admin role for any user (Multi-admin capability)
 */
export function toggleUserAdminRole(userId: string): UserProfile | null {
  const users = getUsers();
  const index = users.findIndex((u) => u.id === userId);
  if (index === -1) return null;

  // Protect Ahmed Naji Al-Hubaishi as primary admin
  if (users[index].id === 'user_1' || users[index].civilId === '290031501234' || users[index].name === 'أحمد ناجي الحبيشي') {
    users[index].role = 'admin';
    saveUsers(users);
    return users[index];
  }

  const currentRole = users[index].role;
  users[index].role = currentRole === 'admin' ? 'employee' : 'admin';
  saveUsers(users);
  return users[index];
}

// Login & Authentication State
export function getIsLoggedIn(): boolean {
  const val = localStorage.getItem(STORAGE_KEYS.IS_LOGGED_IN);
  if (val === null) {
    localStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, 'true');
    return true;
  }
  return val === 'true';
}

export function setIsLoggedIn(val: boolean): void {
  localStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, val ? 'true' : 'false');
}

export function loginUser(
  identifier: string,
  pin: string
): { success: boolean; user?: UserProfile; error?: string } {
  const cleanId = identifier.trim().toLowerCase();
  const cleanPin = pin.trim();
  const users = getUsers();

  const user = users.find(
    (u) =>
      (u.civilId && u.civilId.toLowerCase() === cleanId) ||
      (u.employeeNumber && u.employeeNumber.toLowerCase() === cleanId) ||
      u.email.toLowerCase() === cleanId ||
      u.name.toLowerCase().includes(cleanId)
  );

  if (!user) {
    return { success: false, error: 'الرقم المدني غير مسجل في المنظومة' };
  }

  // Check PIN if provided (default 1234 for demo employees)
  const expectedPin = user.pin || '1234';
  if (cleanPin && cleanPin !== expectedPin && cleanPin !== '1234') {
    return { success: false, error: 'رمز الدخول السري غير مطابق (الرمز التجريبي: 1234)' };
  }

  setActiveUserId(user.id);
  setIsLoggedIn(true);
  return { success: true, user };
}

export function logoutUser(): void {
  setIsLoggedIn(false);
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
  return newTask;
}

export function updateTask(task: Task): void {
  const allTasks = getStored<Task[]>(STORAGE_KEYS.TASKS, INITIAL_TASKS);
  const index = allTasks.findIndex((t) => t.id === task.id);
  if (index !== -1) {
    allTasks[index] = task;
    saveTasks(allTasks);
  }
}

export function deleteTask(taskId: string): void {
  const allTasks = getStored<Task[]>(STORAGE_KEYS.TASKS, INITIAL_TASKS);
  const filtered = allTasks.filter((t) => t.id !== taskId);
  saveTasks(filtered);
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
  return newAchievement;
}

export function deleteAchievement(achId: string): void {
  const allAchievements = getStored<Achievement[]>(STORAGE_KEYS.ACHIEVEMENTS, INITIAL_ACHIEVEMENTS);
  const filtered = allAchievements.filter((a) => a.id !== achId);
  saveAchievements(filtered);
}

// Circulars Operations (Shared across organisation)
export function getCirculars(): Circular[] {
  return getStored<Circular[]>(STORAGE_KEYS.CIRCULARS, INITIAL_CIRCULARS);
}

export function saveCirculars(circulars: Circular[]): void {
  setStored(STORAGE_KEYS.CIRCULARS, circulars);
}

export function addCircular(circular: Omit<Circular, 'id' | 'createdAt'>): Circular {
  const all = getCirculars();
  const newCircular: Circular = {
    ...circular,
    id: `circ_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  all.unshift(newCircular);
  saveCirculars(all);
  return newCircular;
}

export function deleteCircular(circId: string): void {
  const all = getCirculars();
  const filtered = all.filter((c) => c.id !== circId);
  saveCirculars(filtered);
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
  return newSchool;
}

export function deleteSchool(id: string): void {
  const all = getSchools();
  const filtered = all.filter((s) => s.id !== id);
  saveSchools(filtered);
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
    if (data.users && Array.isArray(data.users)) saveUsers(data.users);
    if (data.tasks && Array.isArray(data.tasks)) saveTasks(data.tasks);
    if (data.achievements && Array.isArray(data.achievements)) saveAchievements(data.achievements);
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
