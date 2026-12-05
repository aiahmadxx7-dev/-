/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DistrictDeptCategory =
  | 'leadership'
  | 'hr_leaves'
  | 'educational'
  | 'services_finance';

export interface CapitalFloorEntry {
  id: string;
  floorCode: string;
  floorNameAr: string;
  /** Hex color matching the physical directory board (used for A4 print & spine accent) */
  accentHex: string;
  /** Tailwind classes for the circular floor medallion matching the physical building board */
  badgeBgClass: string;
  badgeRingClass: string;
  /** Right wing offices/departments (exact wording from the official board) */
  rightWing: string[];
  /** Left wing offices/departments (exact wording from the official board) */
  leftWing: string[];
  /** True when the entire floor serves a single unit across both wings */
  isFullFloor: boolean;
  categories: DistrictDeptCategory[];
  categoryLabelAr: string;
  summaryAr: string;
  keywords: string;
  /** Highlighted in the quick-access destinations strip */
  quickShortcutLabel?: string;
}

export const CAPITAL_DISTRICT_BOARD_IMAGE =
  '/assets/aistudio/WhatsApp_Image_2026-12-03_at_10.43.55_AM_1a88d450.jpeg';

export const CAPITAL_DISTRICT_TITLE = 'الإدارة العامة لمنطقة العاصمة التعليمية';
export const CAPITAL_DISTRICT_FOOTER_NOTE = 'مع تحيات مراقبة الخدمات العامة';

export const CAPITAL_DISTRICT_FLOORS: CapitalFloorEntry[] = [
  {
    id: 'floor-14',
    floorCode: '14',
    floorNameAr: 'الدور الرابع عشر',
    accentHex: '#e11d48',
    badgeBgClass: 'bg-rose-600 text-white',
    badgeRingClass: 'ring-rose-200/80 dark:ring-rose-900/60',
    rightWing: ['مكتب المدير العام'],
    leftWing: ['مكتب المدير العام'],
    isFullFloor: true,
    categories: ['leadership'],
    categoryLabelAr: 'الإدارة العليا',
    summaryAr: 'الإدارة العليا والاعتمادات الرسمية والكتب الصادرة عن المدير العام.',
    keywords: 'مكتب المدير العام الادارة العليا اعتماد مدير عام الدور 14 الرابع عشر',
    quickShortcutLabel: 'مكتب المدير العام',
  },
  {
    id: 'floor-13',
    floorCode: '13',
    floorNameAr: 'الدور الثالث عشر',
    accentHex: '#f59e0b',
    badgeBgClass: 'bg-amber-500 text-white',
    badgeRingClass: 'ring-amber-200/80 dark:ring-amber-900/60',
    rightWing: ['قسم الشئون القانونية'],
    leftWing: ['قسم الشئون القانونية'],
    isFullFloor: true,
    categories: ['leadership'],
    categoryLabelAr: 'الشئون القانونية',
    summaryAr: 'التحقيقات الإدارية، التظلمات، والفتاوى والاستشارات القانونية.',
    keywords: 'الشئون القانونية الشؤون القانونية تحقيقات تظلم قانوني الدور 13 الثالث عشر',
    quickShortcutLabel: 'الشئون القانونية',
  },
  {
    id: 'floor-12',
    floorCode: '12',
    floorNameAr: 'الدور الثاني عشر',
    accentHex: '#059669',
    badgeBgClass: 'bg-emerald-600 text-white',
    badgeRingClass: 'ring-emerald-200/80 dark:ring-emerald-900/60',
    rightWing: ['مدير إدارة الشئون الإدارية والفنية'],
    leftWing: ['قسم التخطيط والمعلومات'],
    isFullFloor: false,
    categories: ['leadership', 'services_finance'],
    categoryLabelAr: 'الإدارية والتخطيط',
    summaryAr: 'إدارة الشئون الإدارية والفنية إلى جانب التخطيط والإحصاء والمعلومات.',
    keywords:
      'مدير ادارة الشئون الادارية والفنية الشؤون الادارية التخطيط والمعلومات احصاء بيانات الدور 12 الثاني عشر',
  },
  {
    id: 'floor-11',
    floorCode: '11',
    floorNameAr: 'الدور الحادي عشر',
    accentHex: '#0284c7',
    badgeBgClass: 'bg-sky-600 text-white',
    badgeRingClass: 'ring-sky-200/80 dark:ring-sky-900/60',
    rightWing: ['مراقب التعليم الثانوي'],
    leftWing: ['مراقب التعليم المتوسط'],
    isFullFloor: false,
    categories: ['educational'],
    categoryLabelAr: 'الثانوي والمتوسط',
    summaryAr: 'متابعة مدارس التعليم الثانوي والتعليم المتوسط في محافظة العاصمة.',
    keywords: 'مراقب التعليم الثانوي مراقب التعليم المتوسط مدارس ثانوي متوسط الدور 11 الحادي عشر',
  },
  {
    id: 'floor-10',
    floorCode: '10',
    floorNameAr: 'الدور العاشر',
    accentHex: '#eab308',
    badgeBgClass: 'bg-yellow-500 text-slate-950',
    badgeRingClass: 'ring-yellow-200/80 dark:ring-yellow-900/60',
    rightWing: ['مدير إدارة الأنشطة التربوية'],
    leftWing: ['مراقب الأنشطة المدرسية', 'قسم الأنشطة الفنية والثقافية'],
    isFullFloor: false,
    categories: ['educational'],
    categoryLabelAr: 'الأنشطة التربوية',
    summaryAr: 'إدارة الأنشطة التربوية والمدرسية والمسابقات والفعاليات الفنية والثقافية.',
    keywords:
      'مدير ادارة الانشطة التربوية مراقب الانشطة المدرسية قسم الانشطة الفنية والثقافية فعاليات الدور 10 العاشر',
  },
  {
    id: 'floor-9',
    floorCode: '9',
    floorNameAr: 'الدور التاسع',
    accentHex: '#f97316',
    badgeBgClass: 'bg-orange-500 text-white',
    badgeRingClass: 'ring-orange-200/80 dark:ring-orange-900/60',
    rightWing: ['مراقب الخدمة الاجتماعية والنفسية'],
    leftWing: ['التوجيه الفني للخدمة الاجتماعية والنفسية'],
    isFullFloor: false,
    categories: ['educational'],
    categoryLabelAr: 'الخدمة الاجتماعية',
    summaryAr: 'مراقبة وتوجيه الخدمة الاجتماعية والنفسية ورعاية الطلبة بالمدارس.',
    keywords:
      'مراقب الخدمة الاجتماعية والنفسية التوجيه الفني للخدمة الاجتماعية والنفسية اخصائي اجتماعي نفسي الدور 9 التاسع',
  },
  {
    id: 'floor-8',
    floorCode: '8',
    floorNameAr: 'الدور الثامن',
    accentHex: '#f59e0b',
    badgeBgClass: 'bg-amber-400 text-slate-950',
    badgeRingClass: 'ring-amber-200/80 dark:ring-amber-900/60',
    rightWing: ['مراقب رياض الأطفال'],
    leftWing: ['مراقب التعليم الابتدائي'],
    isFullFloor: false,
    categories: ['educational'],
    categoryLabelAr: 'الرياض والابتدائي',
    summaryAr: 'الإشراف الإداري والتعليمي على رياض الأطفال ومدارس المرحلة الابتدائية.',
    keywords: 'مراقب رياض الاطفال مراقب التعليم الابتدائي روضة ابتدائي الدور 8 الثامن',
  },
  {
    id: 'floor-7',
    floorCode: '7',
    floorNameAr: 'الدور السابع',
    accentHex: '#1d4ed8',
    badgeBgClass: 'bg-blue-700 text-white',
    badgeRingClass: 'ring-blue-200/80 dark:ring-blue-900/60',
    rightWing: ['مدير إدارة الشئون التعليمية'],
    leftWing: ['مراقب الموارد البشرية'],
    isFullFloor: false,
    categories: ['leadership', 'educational', 'hr_leaves'],
    categoryLabelAr: 'التعليمية والموارد البشرية',
    summaryAr: 'إدارة الشئون التعليمية ومراقبة الموارد البشرية وشئون الموظفين.',
    keywords:
      'مدير ادارة الشئون التعليمية الشؤون التعليمية مراقب الموارد البشرية موظفين hr الدور 7 السابع',
    quickShortcutLabel: 'الموارد البشرية',
  },
  {
    id: 'floor-6',
    floorCode: '6',
    floorNameAr: 'الدور السادس',
    accentHex: '#047857',
    badgeBgClass: 'bg-emerald-700 text-white',
    badgeRingClass: 'ring-emerald-200/80 dark:ring-emerald-900/60',
    rightWing: ['مراقب التقنيات التربوية والمكتبات'],
    leftWing: ['قسم الخدمات العامة'],
    isFullFloor: false,
    categories: ['educational', 'services_finance'],
    categoryLabelAr: 'التقنيات والخدمات',
    summaryAr: 'التقنيات التربوية والمكتبات المدرسية إلى جانب قسم الخدمات العامة.',
    keywords: 'مراقب التقنيات التربوية والمكتبات قسم الخدمات العامة مكتبة تقنيات الدور 6 السادس',
  },
  {
    id: 'floor-5',
    floorCode: '5',
    floorNameAr: 'الدور الخامس',
    accentHex: '#ea580c',
    badgeBgClass: 'bg-orange-600 text-white',
    badgeRingClass: 'ring-orange-200/80 dark:ring-orange-900/60',
    rightWing: ['قسم العهد المخزنية'],
    leftWing: ['قسم المحاسبة'],
    isFullFloor: false,
    categories: ['services_finance'],
    categoryLabelAr: 'المحاسبة والعهد',
    summaryAr: 'متابعة العهد المخزنية وإخلاء العهد وقسم المحاسبة والمعاملات المالية.',
    keywords: 'قسم العهد المخزنية قسم المحاسبة مالية رواتب عهدة مخازن الدور 5 الخامس',
  },
  {
    id: 'floor-3',
    floorCode: '3',
    floorNameAr: 'الدور الثالث',
    accentHex: '#57534e',
    badgeBgClass: 'bg-stone-600 text-white',
    badgeRingClass: 'ring-stone-300/80 dark:ring-stone-700',
    rightWing: ['المسرح'],
    leftWing: ['المسرح'],
    isFullFloor: true,
    categories: ['services_finance'],
    categoryLabelAr: 'المسرح والفعاليات',
    summaryAr: 'مسرح المنطقة للندوات والاجتماعات والفعاليات والدورات الرسمية.',
    keywords: 'المسرح قاعة احتفالات ندوات اجتماعات الدور 3 الثالث',
  },
  {
    id: 'floor-2',
    floorCode: '2',
    floorNameAr: 'الدور الثاني',
    accentHex: '#115e59',
    badgeBgClass: 'bg-teal-800 text-white',
    badgeRingClass: 'ring-teal-200/80 dark:ring-teal-900/60',
    rightWing: ['قسم الإجازات والدوام'],
    leftWing: ['قسم الإجازات والدوام'],
    isFullFloor: true,
    categories: ['hr_leaves'],
    categoryLabelAr: 'الإجازات والدوام',
    summaryAr: 'إجراءات الإجازات بجميع أنواعها، البصمة، الاستئذانات، وتخفيف ساعات العمل.',
    keywords:
      'قسم الاجازات والدوام اجازات دوام بصمة استئذان مرضية دورية امومة وضع تخفيف الدور 2 الثاني',
    quickShortcutLabel: 'الإجازات والدوام',
  },
  {
    id: 'floor-m2',
    floorCode: 'M2',
    floorNameAr: 'الميزانين الثاني',
    accentHex: '#1e3a8a',
    badgeBgClass: 'bg-blue-900 text-white',
    badgeRingClass: 'ring-blue-200/80 dark:ring-blue-900/60',
    rightWing: ['مراقب الخدمات العامة', 'دعم المستفيدين'],
    leftWing: ['قسم التعيين', 'قسم الشئون الوظيفية'],
    isFullFloor: false,
    categories: ['hr_leaves', 'services_finance'],
    categoryLabelAr: 'التعيين ودعم المستفيدين',
    summaryAr: 'مراقب الخدمات العامة ودعم المستفيدين، وقسما التعيين والشئون الوظيفية.',
    keywords:
      'مراقب الخدمات العامة دعم المستفيدين قسم التعيين قسم الشئون الوظيفية الشؤون الوظيفية تعيينات نقل ميزانين M2',
    quickShortcutLabel: 'التعيين والوظيفية',
  },
  {
    id: 'floor-m1',
    floorCode: 'M1',
    floorNameAr: 'الميزانين الأول',
    accentHex: '#9f1239',
    badgeBgClass: 'bg-rose-800 text-white',
    badgeRingClass: 'ring-rose-200/80 dark:ring-rose-900/60',
    rightWing: ['مراقب الامتحانات وشئون الطلبة', 'قسم شئون الطلبة'],
    leftWing: ['قسم الملفات وإنهاء الخدمة'],
    isFullFloor: false,
    categories: ['educational', 'hr_leaves'],
    categoryLabelAr: 'شئون الطلبة والملفات',
    summaryAr: 'الامتحانات وتصديق الشهادات وشئون الطلبة، بالإضافة إلى الملفات وإنهاء الخدمة.',
    keywords:
      'مراقب الامتحانات وشئون الطلبة قسم شئون الطلبة شؤون الطلبة شهادات قسم الملفات وانهاء الخدمة تقاعد استقالة ميزانين M1',
    quickShortcutLabel: 'شئون الطلبة',
  },
  {
    id: 'floor-g',
    floorCode: 'G',
    floorNameAr: 'الدور الأرضي',
    accentHex: '#312e81',
    badgeBgClass: 'bg-indigo-900 text-white',
    badgeRingClass: 'ring-indigo-200/80 dark:ring-indigo-900/60',
    rightWing: ['قسم العلاقات العامة والإعلام التربوي', 'صالة المراجعين'],
    leftWing: ['قسم السكرتارية والسجل'],
    isFullFloor: false,
    categories: ['services_finance'],
    categoryLabelAr: 'الاستقبال والسجل',
    summaryAr: 'استقبال المراجعين، العلاقات العامة والإعلام التربوي، والسكرتارية والسجل العام.',
    keywords:
      'قسم العلاقات العامة والاعلام التربوي صالة المراجعين استقبال قسم السكرتارية والسجل صادر وارد الدور الارضي G',
    quickShortcutLabel: 'صالة المراجعين',
  },
];

export const DISTRICT_CATEGORY_TABS: Array<{
  id: 'all' | DistrictDeptCategory;
  label: string;
}> = [
  { id: 'all', label: 'جميع الأدوار' },
  { id: 'leadership', label: 'الإدارة العليا والقانونية' },
  { id: 'hr_leaves', label: 'الإجازات والموارد البشرية' },
  { id: 'educational', label: 'الشئون التعليمية والطلبة' },
  { id: 'services_finance', label: 'الخدمات والمالية والمراجعين' },
];

export function normalizeDirectoryArabic(value: string): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ئؤ]/g, 'ء')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .trim();
}

export function getFloorDepartmentsSummary(floor: CapitalFloorEntry): string {
  if (floor.isFullFloor) {
    return floor.rightWing.join(' · ');
  }
  const rightText = floor.rightWing.join(' / ');
  const leftText = floor.leftWing.join(' / ');
  return `${rightText}  |  ${leftText}`;
}
