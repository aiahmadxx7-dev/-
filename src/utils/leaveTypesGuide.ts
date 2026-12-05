/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import type { UserProfile } from '../types.ts';
import { escapeHtml } from './printAndPdfHelper.ts';

export const LEAVE_TYPES_CIRCULAR_IMAGE_URL =
  '/assets/aistudio/WhatsApp_Image_2026-11-21_at_12.52.39_AM_70edb69f.jpeg';

export type LeaveSalaryTier = 'full_pay' | 'half_or_tiered' | 'unpaid';

export type LeaveGrantNature = 'وجوبية' | 'جوازية' | 'حسب الضوابط';

export interface OfficialLeaveTypeItem {
  id: string;
  order: number;
  title: string;
  groupLabel: string;
  durationSummary: string;
  durationDetails: string[];
  salaryTier: LeaveSalaryTier;
  salaryLabelAr: string;
  grantNature: LeaveGrantNature;
  conditions: string[];
  notesAndAttachments: string[];
  defaultDaysCount: number;
  defaultReason: string;
}

export interface PreparedLeaveRequest {
  id: string;
  leaveTypeId: string;
  leaveTitle: string;
  salaryLabelAr: string;
  durationSummary: string;
  employeeName: string;
  civilId: string;
  jobTitle: string;
  department: string;
  supervisorName: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  reason: string;
  checkedAttachments: string[];
  createdAt: string;
}

export const LEAVE_SALARY_FILTER_LABELS: Record<'all' | LeaveSalaryTier, string> = {
  all: 'الكل',
  full_pay: 'براتب كامل',
  half_or_tiered: 'بنصف راتب / متدرج',
  unpaid: 'بدون راتب',
};

export const DISCRETIONARY_LEAVE_NOTE_SHORT = 'جوازية (موافقة المسؤول المباشر)';

export const DISCRETIONARY_LEAVE_FOOTNOTE =
  'جوازية (موافقة المسؤول المباشر): تخضع الإجازات الجوازية لتقدير وموافقة المسؤول المباشر وجهة الإدارة بما يتوافق مع مصلحة العمل واللوائح المعتمدة.';

export function formatGrantNatureDisplay(grantNature: LeaveGrantNature): string {
  return grantNature === 'جوازية' ? DISCRETIONARY_LEAVE_NOTE_SHORT : grantNature;
}

/**
 * Authoritative 17 Official Kuwait MOE / CSC Leave Types transcribed faithfully from:
 * «أنواع الإجازات ومدتها وشروطها» — هدية مجلة المعلم (العدد 1852 · 2 نوفمبر 2019)
 */
export const OFFICIAL_LEAVE_TYPES: OfficialLeaveTypeItem[] = [
  {
    id: 'sick_short_60',
    order: 1,
    title: 'المرضية (لا تزيد على 7 أيام في المرة الواحدة ولا تتجاوز 60 يوماً)',
    groupLabel: 'الإجازات المرضية',
    durationSummary: 'حتى 60 يوماً (15 كامل · 15 نصف · 15 ربع · 15 بدون راتب)',
    durationDetails: [
      '15 يوماً براتب كامل',
      '15 يوماً بنصف راتب',
      '15 يوماً بربع راتب',
      '15 يوماً بدون راتب',
    ],
    salaryTier: 'half_or_tiered',
    salaryLabelAr: 'متدرج (كامل ← نصف ← ربع ← بدون)',
    grantNature: 'وجوبية',
    conditions: [
      'تمنح الإجازات المرضية من مراكز الرعاية الصحية الحكومية والمستوصفات التابعة لوزارة الصحة.',
      'ألا تزيد مدة الإجازة على (7) أيام في المرة الواحدة ولا تتجاوز (60) يوماً في السنة.',
    ],
    notesAndAttachments: [
      'اعتماد التقرير الطبي وختمه من المركز الصحي.',
      'لا يجوز أن يحصل عليها الموظف من طبيب خاص.',
    ],
    defaultDaysCount: 3,
    defaultReason: 'إجازة مرضية معتمدة من مركز الرعاية الصحية الحكومي',
  },
  {
    id: 'sick_hospital_120',
    order: 2,
    title: 'المرضية (تزيد على 7 أيام ولا تتجاوز 120 يوماً)',
    groupLabel: 'الإجازات المرضية',
    durationSummary: 'حتى 120 يوماً (30 كامل · 30 نصف · 30 ربع · 30 بدون راتب)',
    durationDetails: [
      '30 يوماً براتب كامل',
      '30 يوماً بنصف راتب',
      '30 يوماً بربع راتب',
      '30 يوماً من دون راتب',
    ],
    salaryTier: 'half_or_tiered',
    salaryLabelAr: 'متدرج (كامل ← نصف ← ربع ← بدون)',
    grantNature: 'وجوبية',
    conditions: [
      'تمنح الإجازات المرضية من المستشفيات الحكومية والخاصة والمراكز الصحية المتخصصة التابعة لوزارة الصحة.',
      'تزيد مدتها على (7) أيام ولا تتجاوز (120) يوماً.',
    ],
    notesAndAttachments: [
      'اعتماد التقرير الطبي من مدير المستشفى.',
      'لا يجوز أن يحصل عليها الموظف من طبيب خاص.',
    ],
    defaultDaysCount: 10,
    defaultReason: 'إجازة مرضية صادرة من مستشفى / مركز صحي متخصص ومعتمدة من مدير المستشفى',
  },
  {
    id: 'bereavement',
    order: 3,
    title: 'تعزية',
    groupLabel: 'إجازات عائلية واجتماعية',
    durationSummary: '4 أيام براتب كامل',
    durationDetails: ['4 أيام بمرتب كامل'],
    salaryTier: 'full_pay',
    salaryLabelAr: 'براتب كامل',
    grantNature: 'وجوبية',
    conditions: [
      'تمنح للموظف في حالة وفاة الأقارب من الدرجة الأولى والثانية وهم على سبيل الحصر (الأم - الأب - الأبناء - الجد - الجدة - الأخ - الأخت - أبناء الابن - أبناء البنت - الزوجة) وتكون بمرتب كامل.',
      'تحتسب من تاريخ الوفاة أو تاريخ وصول الجثمان إلى الكويت إذا كانت الوفاة خارج الكويت (وإذا كان الدفن خارج الكويت تبدأ من تاريخ علم الموظف وهي إجازة وجوبية).',
    ],
    notesAndAttachments: [
      'تقديم صورة عن شهادة الوفاة.',
      'تقديم ما يثبت صلة القرابة.',
    ],
    defaultDaysCount: 4,
    defaultReason: 'طلب إجازة تعزية لوفاة أحد الأقارب من الدرجة الأولى أو الثانية',
  },
  {
    id: 'maternity_delivery',
    order: 4,
    title: 'الوضع',
    groupLabel: 'إجازات الأمومة والأسرة',
    durationSummary: 'شهران للكويتية · 60 يوماً للخليجية · 30 يوماً لغير الكويتية',
    durationDetails: [
      'شهران للموظفة الكويتية',
      '60 يوماً للموظفة الخليجية',
      '30 يوماً للموظفة غير الكويتية',
    ],
    salaryTier: 'full_pay',
    salaryLabelAr: 'براتب كامل',
    grantNature: 'وجوبية',
    conditions: [
      'تقديم تقرير من المركز الطبي عن الوضع.',
      'تبدأ مدة الإجازة من تاريخ انقطاع الموظفة عن العمل حتى ولو كان ببضعة أيام بمدة لا تتجاوز (9) أيام.',
    ],
    notesAndAttachments: [
      'تقديم تقرير طبي مصدق من وزارة الصحة (وهي إجازة وجوبية لا سلطة لجهة الإدارة في منحها للموظفة).',
    ],
    defaultDaysCount: 60,
    defaultReason: 'طلب إجازة وضع وفق التقرير الطبي المصدق من وزارة الصحة',
  },
  {
    id: 'special_unpaid',
    order: 5,
    title: 'خاصة',
    groupLabel: 'إجازات خاصة وطارئة',
    durationSummary: 'من يوم وحتى 15 يوماً خلال السنة',
    durationDetails: ['من يوم وحتى 15 يوماً خلال السنة'],
    salaryTier: 'unpaid',
    salaryLabelAr: 'بدون راتب',
    grantNature: 'جوازية',
    conditions: [
      'الإجازة بدون راتب وهي جوازية للوزير ويجب أن تكون هناك أسباب مقبولة تبررها.',
    ],
    notesAndAttachments: [
      'تقديم طلب إجازة ويعتمد من رئيس العمل والذي يليه.',
    ],
    defaultDaysCount: 5,
    defaultReason: 'طلب إجازة خاصة بدون راتب لظروف شخصية مبررة',
  },
  {
    id: 'emergency',
    order: 6,
    title: 'طارئة',
    groupLabel: 'إجازات خاصة وطارئة',
    durationSummary: '4 أيام في السنة (بحد أقصى يوم واحد في كل مرة)',
    durationDetails: ['4 أيام في السنة'],
    salaryTier: 'full_pay',
    salaryLabelAr: 'براتب كامل',
    grantNature: 'جوازية',
    conditions: [
      'لا تحسب طارئة إذا كان الموظف خارج البلاد.',
      'تمنح للعاملين بالمدارس يومين في الفصل الأول ويومين في الفصل الثاني.',
      'يجب أن لا تتجاوز يوماً واحداً في كل مرة وألا تكون قبل أو بعد إجازة أو عطلة رسمية باستثناء يومي الراحة والعطلة الأسبوعية.',
      'يسقط حق الموظف فيها بانتهاء السنة الميلادية أو التعاقدية بالنسبة للمتعاقدين.',
    ],
    notesAndAttachments: [
      'يشترط قبول رئيس العمل عذر الغياب.',
    ],
    defaultDaysCount: 1,
    defaultReason: 'طلب إجازة طارئة لظرف مفاجئ داخل البلاد',
  },
  {
    id: 'family_motherhood_care',
    order: 7,
    title: 'رعاية الأسرة والأمومة',
    groupLabel: 'إجازات الأمومة والأسرة',
    durationSummary: '6 أشهر – 4 سنوات (للمعلمة: عام دراسي – 4 أعوام دراسية)',
    durationDetails: [
      'لا تقل عن 6 أشهر ولا تزيد على 4 سنوات',
      'بالنسبة للمعلمة لا تقل عن عام دراسي ولا تزيد على 4 أعوام دراسية',
    ],
    salaryTier: 'unpaid',
    salaryLabelAr: 'بدون راتب',
    grantNature: 'جوازية',
    conditions: [
      'تمنح للموظفة التي قضت في خدمة الدولة مدة لا تقل عن (سنة).',
      'يجوز قطع الإجازة بعد مرور (3) أشهر على الأقل.',
      'تمنح للكويتية المتزوجة سواء الزوج كويتي أو غير كويتي.',
      'تمنح للكويتية الأرملة أو المطلقة ولها أولاد.',
      'تمنح لغير الكويتية الأرملة أو المطلقة ولها أولاد كويتيون.',
    ],
    notesAndAttachments: [
      'طلب إجازة معتمد من رئيس العمل والذي يليه.',
      'مرفق شهادة ميلاد الطفل أو صورة من عقد الزواج.',
    ],
    defaultDaysCount: 180,
    defaultReason: 'طلب إجازة رعاية الأسرة والأمومة وفق ضوابط الخدمة المدنية',
  },
  {
    id: 'motherhood_half_pay',
    order: 8,
    title: 'رعاية أمومة',
    groupLabel: 'إجازات الأمومة والأسرة',
    durationSummary: '4 أشهر بنصف راتب',
    durationDetails: ['4 أشهر'],
    salaryTier: 'half_or_tiered',
    salaryLabelAr: 'بنصف راتب',
    grantNature: 'جوازية',
    conditions: [
      'تحتسب مدتها بعد تاريخ نهاية إجازة الوضع مباشرة وهي إجازة جوازية لجهة الإدارة.',
      'للموظفة الكويتية أو غير الكويتية متزوجة من كويتي.',
      'الإجازة بنصف راتب.',
    ],
    notesAndAttachments: [
      'طلب إجازة معتمد من رئيس العمل والذي يليه.',
      'مرفق شهادة ميلاد الطفل أو صورة من عقد الزواج.',
    ],
    defaultDaysCount: 120,
    defaultReason: 'طلب إجازة رعاية أمومة بنصف راتب عقب انتهاء إجازة الوضع مباشرة',
  },
  {
    id: 'sports_sabbatical',
    order: 9,
    title: 'تفرغ رياضي',
    groupLabel: 'إجازات التفرغ والمهمات',
    durationSummary: 'تحدد على حسب متطلباتها',
    durationDetails: ['تحدد على حسب متطلباتها'],
    salaryTier: 'full_pay',
    salaryLabelAr: 'براتب كامل',
    grantNature: 'وجوبية',
    conditions: [
      'هي وجوبية وتمنح بناءً على كتاب من الهيئة العامة للشباب والرياضة.',
      'إجازة بمرتب كامل فإذا لم يقم الموظف بالعمل الذي مُنح الإجازة من أجله جاز للإدارة استرداد المرتبات التي صُرفت له وخصم هذه المدة من رصيد إجازاته.',
    ],
    notesAndAttachments: [
      'إرفاق كتاب رسمي من الهيئة العامة للرياضة يحدد مدة التفرغ.',
    ],
    defaultDaysCount: 14,
    defaultReason: 'طلب إجازة تفرغ رياضي بناءً على كتاب الهيئة العامة للرياضة',
  },
  {
    id: 'iddah',
    order: 10,
    title: 'العدة',
    groupLabel: 'إجازات عائلية واجتماعية',
    durationSummary: '4 أشهر و10 أيام براتب كامل',
    durationDetails: ['4 أشهر و10 أيام'],
    salaryTier: 'full_pay',
    salaryLabelAr: 'براتب كامل',
    grantNature: 'وجوبية',
    conditions: [
      'تمنح للموظفة المسلمة التي يتوفى زوجها بمرتب كامل.',
      'يجب أن تكون الزوجية قائمة وقت الوفاة.',
      'يجب أن تكون الزوجة مسلمة وقت الوفاة ولا تستحق هذه الإجازة إذا كانت غير مسلمة ثم أسلمت بعد واقعة الوفاة.',
    ],
    notesAndAttachments: [
      'تقديم صورة عن شهادة الوفاة.',
      'تقديم صورة عن عقد الزواج.',
    ],
    defaultDaysCount: 130,
    defaultReason: 'طلب إجازة عدة شرعية لوفاة الزوج بمرتب كامل',
  },
  {
    id: 'accompany_husband',
    order: 11,
    title: 'مرافقة زوج',
    groupLabel: 'إجازات المرافقة بالخارج',
    durationSummary: 'غير محددة (طيلة مهمة الزوج بالخارج)',
    durationDetails: ['غير محددة'],
    salaryTier: 'half_or_tiered',
    salaryLabelAr: 'بنصف راتب (أو بدون راتب لغير الخارجية)',
    grantNature: 'حسب الضوابط',
    conditions: [
      'تمنح الموظفة إجازة بنصف راتب لمرافقة زوجها الذي يعمل بوزارة الخارجية.',
      'لا يجوز منح هذه الإجازة للموظفة التي يعمل زوجها بالقطاع الأهلي.',
      'أن يوفد زوج الموظفة للخارج في بعثة علمية أو إجازة دراسية أو مهمة رسمية.',
      'تقطع في حالة انتهاء مهمة الزوج في الخارج.',
      'لا تقطع بإجازة الوضع أثناء المرافقة.',
      'تقطع الإجازة إذا عادت الزوجة إلى الكويت لعدم رغبتها في المواصلة.',
      'إجازة وجوبية في حالة تحقق شروطها وتكون من دون راتب وجوازية للوزير إذا كان زوج الموظفة من غير العاملين بوزارة الخارجية وتم إيفاده في بعثة علمية أو إجازة دراسية أو مهمة رسمية أو إعارة.',
    ],
    notesAndAttachments: [
      'تقديم طلب الإجازة واعتماده من رئيس العمل والرئيس الذي يليه.',
      'مرفق صورة من عقد الزواج وما يثبت إيفاد الزوج للخارج.',
    ],
    defaultDaysCount: 90,
    defaultReason: 'طلب إجازة مرافقة زوج موفد للخارج وفق اللوائح المعتمدة',
  },
  {
    id: 'accompany_wife',
    order: 12,
    title: 'مرافقة زوجة',
    groupLabel: 'إجازات المرافقة بالخارج',
    durationSummary: 'غير محددة (طيلة تواجد الزوجة بالخارج)',
    durationDetails: ['غير محددة'],
    salaryTier: 'half_or_tiered',
    salaryLabelAr: 'بنصف راتب',
    grantNature: 'وجوبية',
    conditions: [
      'تمنح للموظف طيلة تواجد الزوجة في الخارج وهي بنصف راتب.',
      'وجوبية إذا كانت الزوجة تعمل بوزارة الخارجية أو جهة أخرى وتم إيفادها للخارج للعمل في البعثة الدبلوماسية.',
    ],
    notesAndAttachments: [
      'طلب إجازة معتمد من رئيس العمل والذي يليه.',
      'صورة من عقد الزواج وكتاب إيفاد الزوجة للخارج.',
    ],
    defaultDaysCount: 90,
    defaultReason: 'طلب إجازة مرافقة زوجة موفدة للخارج في بعثة دبلوماسية',
  },
  {
    id: 'arts_literature_sabbatical',
    order: 13,
    title: 'تفرغ للإنتاج الفني والأدبي',
    groupLabel: 'إجازات التفرغ والمهمات',
    durationSummary: 'لا يزيد على سنتين كل 5 سنوات متتالية',
    durationDetails: ['لا يزيد على سنتين كل 5 سنوات متتالية'],
    salaryTier: 'full_pay',
    salaryLabelAr: 'براتب كامل',
    grantNature: 'حسب الضوابط',
    conditions: [
      'لا تمنح إلا بناءً على طلب من الأمانة العامة للمجلس الوطني للثقافة والفنون والآداب.',
      'إجازة بمرتب كامل ولا يجوز قطعها إلا لأسباب صحية أو أسباب تقبلها الأمانة العامة للمجلس الوطني للثقافة والفنون والآداب، وفي حالة مخالفة ذلك يتم استرداد المرتبات التي تم صرفها وخصم هذه المدة من رصيد الإجازات.',
    ],
    notesAndAttachments: [
      'طلب إجازة معتمد من رئيس العمل والذي يليه.',
      'كتاب رسمي من الأمانة العامة للمجلس الوطني للثقافة والفنون والآداب.',
    ],
    defaultDaysCount: 90,
    defaultReason: 'طلب إجازة تفرغ للإنتاج الفني والأدبي بناءً على كتاب المجلس الوطني للثقافة والفنون والآداب',
  },
  {
    id: 'elections_candidate',
    order: 14,
    title: 'الإجازة الرسمية لمرشحي مجلس الأمة أو المجلس البلدي',
    groupLabel: 'إجازات التفرغ والمهمات',
    durationSummary: 'حتى انتهاء الانتخابات',
    durationDetails: ['من اليوم التالي لقفل باب الترشيح وحتى انتهاء العملية الانتخابية'],
    salaryTier: 'full_pay',
    salaryLabelAr: 'براتب كامل',
    grantNature: 'وجوبية',
    conditions: [
      'تمنح للموظف سواء كان له رصيد من الإجازات الدورية أو لم يكن له رصيد.',
      'تمنح براتب كامل وتبدأ من اليوم التالي لقفل باب الترشيح وحتى انتهاء العملية الانتخابية.',
    ],
    notesAndAttachments: [
      'إرفاق كتاب رسمي يؤكد الترشيح لانتخابات مجلس الأمة أو المجلس البلدي.',
    ],
    defaultDaysCount: 30,
    defaultReason: 'طلب إجازة رسمية لمرشح انتخابات مجلس الأمة / المجلس البلدي',
  },
  {
    id: 'annual_regular',
    order: 15,
    title: 'الدورية',
    groupLabel: 'الإجازة الدورية والحج',
    durationSummary: '35 يوماً (أقل من 15 سنة) · 45 يوماً (15 سنة فأكثر)',
    durationDetails: [
      '35 يوماً للموظف الذي قضى مدة تقل عن 15 سنة',
      '45 يوماً للموظف الذي قضى في خدمة الدولة مدة لا تقل عن 15 سنة',
    ],
    salaryTier: 'full_pay',
    salaryLabelAr: 'براتب كامل',
    grantNature: 'حسب الضوابط',
    conditions: [
      'لا تمنح إلا بعد مرور 6 أشهر من تاريخ التعيين ولا تزيد على 15 يوماً في البداية.',
      'تقطع الإجازة في الحالات التالية: إجازة الوضع / الإجازة المرضية / إجازة العدة.',
      'لا تزيد على 90 يوماً في السنة بما فيها العطل.',
      'تقطع في حالة الوقف عن العمل بقوة القانون للحبس احتياطياً أو لتنفيذ حكم.',
    ],
    notesAndAttachments: [
      'تقديم طلب إجازة دورية.',
      'تقديم إقرار عودة من الإجازة عند مباشرة العمل.',
    ],
    defaultDaysCount: 15,
    defaultReason: 'طلب إجازة دورية اعتيادية من الرصيد السنوي المستحق',
  },
  {
    id: 'hajj',
    order: 16,
    title: 'الحج',
    groupLabel: 'الإجازة الدورية والحج',
    durationSummary: '30 يوماً براتب كامل (مرة واحدة طوال الخدمة)',
    durationDetails: ['30 يوماً'],
    salaryTier: 'full_pay',
    salaryLabelAr: 'براتب كامل',
    grantNature: 'وجوبية',
    conditions: [
      'تمنح للموظف المسلم بمرتب كامل ولمرة واحدة طوال مدة الخدمة بالدولة.',
      'لا تحسب من ضمن إجازات الموظف الأخرى.',
    ],
    notesAndAttachments: [
      'تقديم شهادة الحملة مصدقة من وزارة الأوقاف.',
      'تقديم صورة عن جواز السفر بعد العودة.',
    ],
    defaultDaysCount: 30,
    defaultReason: 'طلب إجازة حج لأداء فريضة الحج (مرة واحدة طوال مدة الخدمة)',
  },
  {
    id: 'child_care_sick_hospital',
    order: 17,
    title: 'رعاية طفولة لمرافقة طفل مريض',
    groupLabel: 'إجازات الأمومة والأسرة',
    durationSummary: 'مدة محدودة يجيزها القرار 93/1',
    durationDetails: [
      'بمرتب كامل طوال مدة وجود الطفل في المستشفى',
      'بنصف راتب لرعاية الابن المريض بالمنزل لمدة 3 أشهر',
      'بدون مرتب للسنة التالية بناءً على شهادة من المجلس الطبي العام',
    ],
    salaryTier: 'half_or_tiered',
    salaryLabelAr: 'متدرج (كامل بالمستشفى ← نصف ← بدون)',
    grantNature: 'حسب الضوابط',
    conditions: [
      'تمنح للموظفة الكويتية وغير الكويتية.',
      'تقديم تقرير طبي معتمد باسم الطفل المريض واسم الأم.',
      'تكون طوال مدة وجود الطفل بالمستشفى بمرتب كامل متى كانت حالته تستدعي ذلك.',
      'تكون بنصف راتب لرعاية الابن المريض بالمنزل لمدة ثلاثة أشهر، ومن دون مرتب للسنة التالية لتلك المدة بناءً على شهادة من المجلس الطبي العام.',
    ],
    notesAndAttachments: [
      'تقرير طبي معتمد من الطبيب ومدير المستشفى باسم الطفل المريض واسم الأم.',
      'مرفق شهادة ميلاد الطفل.',
    ],
    defaultDaysCount: 14,
    defaultReason: 'طلب إجازة رعاية طفولة لمرافقة طفل مريض وفق القرار رقم 93/1',
  },
];

const SAVED_LEAVE_REQUESTS_KEY_PREFIX = 'masari_prepared_leave_requests_v1_';

export function loadPreparedLeaveRequests(userId?: string): PreparedLeaveRequest[] {
  try {
    const raw = localStorage.getItem(`${SAVED_LEAVE_REQUESTS_KEY_PREFIX}${userId || 'default'}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePreparedLeaveRequests(
  userId: string | undefined,
  items: PreparedLeaveRequest[]
): void {
  try {
    localStorage.setItem(
      `${SAVED_LEAVE_REQUESTS_KEY_PREFIX}${userId || 'default'}`,
      JSON.stringify(items.slice(0, 30))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function calculateInclusiveDaysBetween(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 1;
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T00:00:00`);
  if (isNaN(s.getTime()) || isNaN(e.getTime()) || e < s) return 1;
  const diffMs = e.getTime() - s.getTime();
  return Math.max(1, Math.round(diffMs / 86_400_000) + 1);
}

export function addDaysToDateKey(startDate: string, daysToAdd: number): string {
  const s = new Date(`${startDate}T00:00:00`);
  if (isNaN(s.getTime())) return startDate;
  s.setDate(s.getDate() + Math.max(0, daysToAdd - 1));
  return `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}-${String(
    s.getDate()
  ).padStart(2, '0')}`;
}

export function buildOfficialLeaveRequestText(req: PreparedLeaveRequest): string {
  const attachmentsSection =
    req.checkedAttachments.length > 0
      ? `المرفقات المجهزة:\n${req.checkedAttachments.map((a) => `- ${a}`).join('\n')}`
      : '';

  return [
    'العاصمة',
    `نموذج طلب إجازة: ${req.leaveTitle}`,
    '────────────────────',
    `السيد / ${req.supervisorName || 'مدير المدرسة / الرئيس المباشر'} المحترم،`,
    'تحية طيبة وبعد،،',
    `أرجو التفضل بالموافقة على منحي إجازة (${req.leaveTitle}) وفق ضوابط ديوان الخدمة المدنية:`,
    `• الاسم: ${req.employeeName || '—'}`,
    req.civilId ? `• الرقم المدني: ${req.civilId}` : '',
    req.jobTitle ? `• المسمى الوظيفي: ${req.jobTitle}` : '',
    req.department ? `• جهة العمل: ${req.department}` : '',
    `• تاريخ البداية: ${req.startDate} · تاريخ النهاية: ${req.endDate} (المدة: ${req.daysCount} يوماً)`,
    `• نظام الراتب المقرر: ${req.salaryLabelAr}`,
    req.reason ? `• السبب / البيان: ${req.reason}` : '',
    attachmentsSection,
    'وتفضلوا بقبول فائق الاحترام والتقدير،،',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function downloadOfficialLeaveRequestPdf(
  req: PreparedLeaveRequest,
  leaveItem: OfficialLeaveTypeItem,
  activeUser?: UserProfile | null
): Promise<void> {
  const container = document.createElement('div');
  container.dir = 'rtl';
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.background = '#ffffff';
  container.style.color = '#0f172a';
  container.style.padding = '34px';
  container.style.fontFamily = "'Cairo', 'Tajawal', 'Segoe UI', sans-serif";

  const attachmentsHtml = leaveItem.notesAndAttachments
    .map((note) => {
      const checked = req.checkedAttachments.includes(note);
      return `<li style="margin-bottom:5px;color:${checked ? '#0f172a' : '#64748b'};">${
        checked ? '☑' : '☐'
      } ${escapeHtml(note)}</li>`;
    })
    .join('');

  const conditionsHtml = leaveItem.conditions
    .slice(0, 5)
    .map((cond) => `<li style="margin-bottom:4px;">${escapeHtml(cond)}</li>`)
    .join('');

  container.innerHTML = `
    <div style="border-bottom:2px solid #0f172a;padding-bottom:14px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:flex-start;">
      <div>
        <div style="font-size:12px;color:#475569;margin-bottom:4px;">العاصمة · الشؤون الإدارية</div>
        <div style="font-size:20px;font-weight:800;color:#0f172a;">نموذج طلب إجازة رسمي</div>
        <div style="font-size:13px;font-weight:700;color:#047857;margin-top:4px;">نوع الإجازة: ${escapeHtml(req.leaveTitle)}</div>
      </div>
      <div style="text-align:left;font-size:11px;color:#475569;">
        <div>تاريخ الطلب: ${escapeHtml(new Date().toLocaleDateString('ar-KW'))}</div>
        <div>نظام الراتب: <strong>${escapeHtml(req.salaryLabelAr)}</strong></div>
        <div>الصفة: <strong style="color:${leaveItem.grantNature === 'جوازية' ? '#b45309' : '#0f172a'};">${escapeHtml(formatGrantNatureDisplay(leaveItem.grantNature))}</strong></div>
      </div>
    </div>

    <div style="margin-bottom:18px;font-size:13px;line-height:1.8;">
      <div>السيد / <strong>${escapeHtml(req.supervisorName || 'مدير المدرسة / الرئيس المباشر')}</strong> المحترم،،</div>
      <div style="color:#475569;">تحية طيبة وبعد،، أرجو التفضل بالموافقة على منحي الإجازة الموضحة بياناتها أدناه وفق لوائح ديوان الخدمة المدنية:</div>
    </div>

    <table style="width:100%;border-collapse:collapse;border:1px solid #cbd5e1;font-size:12px;margin-bottom:18px;">
      <tbody>
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:9px 12px;background:#f8fafc;width:24%;font-weight:700;color:#475569;">اسم الموظف</td>
          <td style="padding:9px 12px;width:26%;font-weight:700;">${escapeHtml(req.employeeName || activeUser?.name || '—')}</td>
          <td style="padding:9px 12px;background:#f8fafc;width:24%;font-weight:700;color:#475569;">الرقم المدني</td>
          <td style="padding:9px 12px;width:26%;font-family:monospace;font-weight:700;">${escapeHtml(req.civilId || activeUser?.civilId || '—')}</td>
        </tr>
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:9px 12px;background:#f8fafc;font-weight:700;color:#475569;">المسمى الوظيفي</td>
          <td style="padding:9px 12px;">${escapeHtml(req.jobTitle || activeUser?.jobTitle || '—')}</td>
          <td style="padding:9px 12px;background:#f8fafc;font-weight:700;color:#475569;">جهة العمل / المدرسة</td>
          <td style="padding:9px 12px;">${escapeHtml(req.department || activeUser?.department || '—')}</td>
        </tr>
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:9px 12px;background:#f8fafc;font-weight:700;color:#475569;">تاريخ بداية الإجازة</td>
          <td style="padding:9px 12px;font-family:monospace;font-weight:700;">${escapeHtml(req.startDate)}</td>
          <td style="padding:9px 12px;background:#f8fafc;font-weight:700;color:#475569;">تاريخ نهاية الإجازة</td>
          <td style="padding:9px 12px;font-family:monospace;font-weight:700;">${escapeHtml(req.endDate)}</td>
        </tr>
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:9px 12px;background:#f8fafc;font-weight:700;color:#475569;">المدة المطلوبة</td>
          <td style="padding:9px 12px;font-family:monospace;font-weight:800;color:#047857;">${req.daysCount} يوماً</td>
          <td style="padding:9px 12px;background:#f8fafc;font-weight:700;color:#475569;">المدة المقررة باللائحة</td>
          <td style="padding:9px 12px;">${escapeHtml(leaveItem.durationSummary)}</td>
        </tr>
        <tr>
          <td style="padding:9px 12px;background:#f8fafc;font-weight:700;color:#475569;">السبب / الملاحظات</td>
          <td colspan="3" style="padding:9px 12px;">${escapeHtml(req.reason || '—')}</td>
        </tr>
      </tbody>
    </table>

    <div style="border:1px solid #cbd5e1;border-radius:8px;padding:12px 16px;margin-bottom:16px;background:#f8fafc;">
      <div style="font-size:12px;font-weight:800;color:#0f172a;margin-bottom:6px;">المستندات والمرفقات المطلوبة (وفق النشرة المعتمدة):</div>
      <ul style="margin:0;padding-right:16px;font-size:11.5px;list-style:none;">
        ${attachmentsHtml}
      </ul>
    </div>

    <div style="border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;margin-bottom:${leaveItem.grantNature === 'جوازية' ? '14px' : '28px'};">
      <div style="font-size:11.5px;font-weight:700;color:#475569;margin-bottom:6px;">الضوابط المرجعية لهذا النوع من الإجازات:</div>
      <ul style="margin:0;padding-right:18px;font-size:11px;color:#475569;line-height:1.6;">
        ${conditionsHtml}
      </ul>
    </div>

    ${
      leaveItem.grantNature === 'جوازية'
        ? `<div style="border:1px solid #fde68a;border-right:3px solid #d97706;border-radius:8px;padding:10px 14px;margin-bottom:22px;background:#fffbeb;font-size:11px;color:#92400e;line-height:1.6;">
            <strong>ملاحظة:</strong> ${escapeHtml(DISCRETIONARY_LEAVE_FOOTNOTE)}
          </div>`
        : ''
    }

    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;margin-top:30px;padding-top:14px;border-top:1px dashed #cbd5e1;font-size:12px;text-align:center;">
      <div>
        <div style="font-weight:700;margin-bottom:28px;">توقيع مقدم الطلب</div>
        <div style="color:#64748b;">............................</div>
      </div>
      <div>
        <div style="font-weight:700;margin-bottom:28px;">اعتماد الرئيس المباشر</div>
        <div style="color:#64748b;">............................</div>
      </div>
      <div>
        <div style="font-weight:700;margin-bottom:28px;">اعتماد الرئيس الذي يليه / الإدارة</div>
        <div style="color:#64748b;">............................</div>
      </div>
    </div>
  `;

  document.body.appendChild(container);
  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const margin = 8;
    const usableWidth = pageWidth - margin * 2;
    const imgHeight = (canvas.height * usableWidth) / canvas.width;
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', margin, margin, usableWidth, imgHeight);
    pdf.save(`نموذج-إجازة-${leaveItem.id}-${new Date().toISOString().slice(0, 10)}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}

export const LEAVE_GROUP_FILTERS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'جميع التصنيفات' },
  { id: 'الإجازات المرضية', label: 'المرضية' },
  { id: 'إجازات الأمومة والأسرة', label: 'الأمومة والأسرة' },
  { id: 'الإجازة الدورية والحج', label: 'الدورية والحج' },
  { id: 'إجازات عائلية واجتماعية', label: 'عائلية واجتماعية' },
  { id: 'إجازات خاصة وطارئة', label: 'خاصة وطارئة' },
  { id: 'إجازات المرافقة بالخارج', label: 'المرافقة بالخارج' },
  { id: 'إجازات التفرغ والمهمات', label: 'التفرغ والانتخابات' },
];

export function buildLeaveTypeCopyText(item: OfficialLeaveTypeItem): string {
  return [
    `دليل أنواع الإجازات (العاصمة)`,
    `• نوع الإجازة: ${item.title}`,
    `• التصنيف: ${item.groupLabel} | الصفة: ${formatGrantNatureDisplay(item.grantNature)}`,
    `• نظام الراتب: ${item.salaryLabelAr}`,
    `• المدة المقررة: ${item.durationSummary}`,
    `• الشروط:`,
    ...item.conditions.map((c) => `  - ${c}`),
    `• الملاحظات والمستندات المطلوبة:`,
    ...item.notesAndAttachments.map((n) => `  - ${n}`),
    ...(item.grantNature === 'جوازية' ? [DISCRETIONARY_LEAVE_FOOTNOTE] : []),
  ].join('\n');
}

export async function downloadLeavesDirectoryPdf(params: {
  items: OfficialLeaveTypeItem[];
  filterSummary?: string;
}): Promise<void> {
  const { items, filterSummary } = params;
  const container = document.createElement('div');
  container.dir = 'rtl';
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.background = '#ffffff';
  container.style.color = '#0f172a';
  container.style.padding = '26px';
  container.style.fontFamily = "'Cairo', 'Tajawal', 'Segoe UI', sans-serif";

  const rowsHtml = items
    .map((item) => {
      const salaryColor =
        item.salaryTier === 'full_pay'
          ? '#047857'
          : item.salaryTier === 'half_or_tiered'
          ? '#b45309'
          : '#be123c';

      return `
        <tr style="border-bottom:1px solid #e2e8f0;vertical-align:top;">
          <td style="padding:8px;width:18%;">
            <div style="font-weight:800;font-size:11px;color:#0f172a;">${escapeHtml(item.title)}</div>
            <div style="font-size:9.5px;font-weight:700;color:${salaryColor};margin-top:3px;">${escapeHtml(item.salaryLabelAr)} · ${escapeHtml(formatGrantNatureDisplay(item.grantNature))}</div>
          </td>
          <td style="padding:8px;width:20%;font-size:10px;color:#1e293b;">
            ${item.durationDetails.map((d) => `<div style="margin-bottom:2px;">• ${escapeHtml(d)}</div>`).join('')}
          </td>
          <td style="padding:8px;width:40%;font-size:10px;color:#334155;line-height:1.5;">
            ${item.conditions.map((c) => `<div style="margin-bottom:2px;">– ${escapeHtml(c)}</div>`).join('')}
          </td>
          <td style="padding:8px;width:22%;font-size:10px;color:#475569;line-height:1.5;">
            ${item.notesAndAttachments.map((n) => `<div style="margin-bottom:2px;">• ${escapeHtml(n)}</div>`).join('')}
          </td>
        </tr>
      `;
    })
    .join('');

  container.innerHTML = `
    <div style="border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-start;">
      <div>
        <div style="font-size:10.5px;color:#475569;margin-bottom:3px;">العاصمة · هدية مجلة المعلم (العدد 1852)</div>
        <div style="font-size:18px;font-weight:800;color:#0f172a;">دليل أنواع الإجازات ومدتها وشروطها</div>
        ${filterSummary ? `<div style="font-size:10.5px;color:#047857;margin-top:3px;">نطاق العرض: ${escapeHtml(filterSummary)} (${items.length} نوع)</div>` : ''}
      </div>
      <div style="text-align:left;font-size:10.5px;color:#475569;">
        <div>تاريخ الطباعة: ${escapeHtml(new Date().toLocaleDateString('ar-KW'))}</div>
        <div>عدد البنود: <strong style="font-family:monospace;">${items.length}</strong></div>
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;border:1px solid #cbd5e1;">
      <thead>
        <tr style="background:#0f172a;color:#ffffff;text-align:right;font-size:10.5px;">
          <th style="padding:8px;">نوع الإجازة</th>
          <th style="padding:8px;">المدة</th>
          <th style="padding:8px;">الشروط والضوابط</th>
          <th style="padding:8px;">الملاحظات والمستندات</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div style="margin-top:12px;padding:9px 12px;border:1px solid #fde68a;border-right:3px solid #d97706;border-radius:6px;background:#fffbeb;font-size:10px;color:#92400e;line-height:1.6;">
      ${escapeHtml(DISCRETIONARY_LEAVE_FOOTNOTE)}
    </div>
  `;

  document.body.appendChild(container);
  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const usableWidth = pageWidth - margin * 2;
    const imgHeight = (canvas.height * usableWidth) / canvas.width;
    const imgData = canvas.toDataURL('image/png');

    let heightLeft = imgHeight;
    let position = margin;

    pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
    heightLeft -= pageHeight - margin * 2;

    while (heightLeft > 1) {
      position = heightLeft - imgHeight + margin;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imgHeight);
      heightLeft -= pageHeight - margin * 2;
    }

    pdf.save(`دليل-أنواع-الإجازات-${new Date().toISOString().slice(0, 10)}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}

