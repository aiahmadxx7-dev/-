/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  ExcellentWorkCalculatorState,
  ExcellentWorkCategoryId,
  SchoolStageType,
} from '../types.ts';

export const EXCELLENT_WORK_REFERENCE_IMAGE_URL =
  '/assets/aistudio/WhatsApp_Image_2026-11-14_at_9.15.14_PM_3ebbe0ee.jpeg';

export interface ExcellentWorkCategoryRule {
  id: ExcellentWorkCategoryId;
  requiredDays: number;
  shortTitle: string;
  officialLabel: string;
  scopeDescription: string;
  defaultAcademicDays: number;
  accentKey: 'emerald' | 'blue' | 'amber' | 'violet';
}

export const EXCELLENT_WORK_CATEGORIES: ExcellentWorkCategoryRule[] = [
  {
    id: 'kindergarten',
    requiredDays: 128,
    shortTitle: 'رياض الأطفال',
    officialLabel: 'العاملون في مرحلة (رياض الأطفال)',
    scopeDescription: 'المعلمات والإدارات التربوية في مرحلة رياض الأطفال',
    defaultAcademicDays: 170,
    accentKey: 'emerald',
  },
  {
    id: 'primary_intermediate',
    requiredDays: 131,
    shortTitle: 'الابتدائية والمتوسطة',
    officialLabel: 'العاملون في المراحل (الابتدائية والمتوسطة)',
    scopeDescription: 'الهيئة التعليمية والإشرافية بالمرحلتين الابتدائية والمتوسطة',
    defaultAcademicDays: 175,
    accentKey: 'blue',
  },
  {
    id: 'secondary',
    requiredDays: 141,
    shortTitle: 'المرحلة الثانوية',
    officialLabel: 'العاملون في المرحلة (الثانوية)',
    scopeDescription: 'الهيئة التعليمية والإشرافية بالمرحلة الثانوية',
    defaultAcademicDays: 180,
    accentKey: 'amber',
  },
  {
    id: 'technical_supervisor',
    requiredDays: 144,
    shortTitle: 'الموجهون الفنيون',
    officialLabel: 'الموجهون الفنيون',
    scopeDescription: 'التوجيه الفني العام والموجهون الأوائل والموجهون الفنيون بالمناطق',
    defaultAcademicDays: 185,
    accentKey: 'violet',
  },
];

export const WORK_DAYS_PRESETS = [165, 170, 175, 180, 185];

export interface ExcellentWorkCalculationInput extends ExcellentWorkCalculatorState {
  partialAbsenceEquivalentDays?: number;
}

export type ExcellentWorkEligibilityStatus =
  | 'eligible'
  | 'borderline'
  | 'below_threshold';

export interface ExcellentWorkComparisonRow {
  category: ExcellentWorkCategoryRule;
  difference: number;
  isEligible: boolean;
  coveragePercent: number;
}

export interface ExcellentWorkCalculationResult {
  category: ExcellentWorkCategoryRule;
  totalWorkDays: number;
  sickLeaveDays: number;
  unexcusedAbsenceDays: number;
  specialLeaveDays: number;
  appliedPartialAbsenceDays: number;
  totalDeductedDays: number;
  netActualDays: number;
  requiredDays: number;
  differenceFromRequired: number;
  coveragePercent: number;
  status: ExcellentWorkEligibilityStatus;
  statusLabel: string;
  statusDescription: string;
  comparisonRows: ExcellentWorkComparisonRow[];
}

export function getExcellentWorkCategoryRule(
  categoryId: ExcellentWorkCategoryId
): ExcellentWorkCategoryRule {
  return (
    EXCELLENT_WORK_CATEGORIES.find((c) => c.id === categoryId) ||
    EXCELLENT_WORK_CATEGORIES[1]
  );
}

export function mapSchoolStageToExcellentCategory(
  stage?: SchoolStageType
): ExcellentWorkCategoryId {
  if (stage === 'رياض أطفال') return 'kindergarten';
  if (stage === 'ثانوي') return 'secondary';
  return 'primary_intermediate';
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function sanitizeNonNegative(value: number, max = 365): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(max, value);
}

export function calculateExcellentWorkEligibility(
  input: ExcellentWorkCalculationInput
): ExcellentWorkCalculationResult {
  const category = getExcellentWorkCategoryRule(input.categoryId);
  const totalWorkDays = Math.max(100, Math.min(260, sanitizeNonNegative(input.totalWorkDays, 260)));
  const sickLeaveDays = sanitizeNonNegative(input.sickLeaveDays, 260);
  const unexcusedAbsenceDays = sanitizeNonNegative(input.unexcusedAbsenceDays, 260);
  const specialLeaveDays = sanitizeNonNegative(input.specialLeaveDays, 260);
  const appliedPartialAbsenceDays = input.includePartialAbsenceDays
    ? roundTwo(sanitizeNonNegative(input.partialAbsenceEquivalentDays || 0, 260))
    : 0;

  const totalDeductedDays = roundTwo(
    sickLeaveDays + unexcusedAbsenceDays + specialLeaveDays + appliedPartialAbsenceDays
  );

  const netActualDays = roundTwo(Math.max(0, totalWorkDays - totalDeductedDays));
  const requiredDays = category.requiredDays;
  const differenceFromRequired = roundTwo(netActualDays - requiredDays);
  const coveragePercent = Math.min(
    100,
    Math.max(0, Math.round((netActualDays / requiredDays) * 100))
  );

  let status: ExcellentWorkEligibilityStatus;
  let statusLabel: string;
  let statusDescription: string;

  if (differenceFromRequired < 0) {
    status = 'below_threshold';
    statusLabel = 'دون الحد الفعلي المطلوب';
    statusDescription = `ينقصك ${Math.abs(differenceFromRequired)} يوماً فعلياً للوصول إلى نصاب (${requiredDays}) يوماً المعتمد لفئة ${category.shortTitle}.`;
  } else if (differenceFromRequired < 5) {
    status = 'borderline';
    statusLabel = 'مستحق بهامش ضيق';
    statusDescription = `صافي أيامك (${netActualDays}) يحقق الحد الأدنى (${requiredDays}) يوماً بفارق ${differenceFromRequired} يوماً فقط — يوصى بتجنب أي غياب إضافي.`;
  } else {
    status = 'eligible';
    statusLabel = 'مستحق للأعمال الممتازة';
    statusDescription = `صافي أيامك الفعلية (${netActualDays}) يغطي الحد الأدنى المعتمد (${requiredDays}) يوماً بفائض قدره ${differenceFromRequired} يوماً.`;
  }

  const comparisonRows: ExcellentWorkComparisonRow[] = EXCELLENT_WORK_CATEGORIES.map((cat) => {
    const diff = roundTwo(netActualDays - cat.requiredDays);
    return {
      category: cat,
      difference: diff,
      isEligible: diff >= 0,
      coveragePercent: Math.min(100, Math.max(0, Math.round((netActualDays / cat.requiredDays) * 100))),
    };
  });

  return {
    category,
    totalWorkDays,
    sickLeaveDays,
    unexcusedAbsenceDays,
    specialLeaveDays,
    appliedPartialAbsenceDays,
    totalDeductedDays,
    netActualDays,
    requiredDays,
    differenceFromRequired,
    coveragePercent,
    status,
    statusLabel,
    statusDescription,
    comparisonRows,
  };
}

export function buildExcellentWorkWhatsAppSummary(
  result: ExcellentWorkCalculationResult,
  userName?: string
): string {
  const headerName = userName ? `الموظف: ${userName}\n` : '';
  const diffLabel =
    result.differenceFromRequired >= 0
      ? `فائض +${result.differenceFromRequired} يوماً`
      : `نقص -${Math.abs(result.differenceFromRequired)} يوماً`;

  return [
    'العاصمة | حاسبة الأيام الفعلية للأعمال الممتازة',
    `${headerName}الفئة: ${result.category.officialLabel}`,
    `الحد الفعلي المعتمد: ${result.requiredDays} يوماً`,
    `إجمالي أيام الدوام المتوقعة: ${result.totalWorkDays} يوماً`,
    `إجمالي الأيام المخصومة (مرضية / غياب / إجازات / جزئي): ${result.totalDeductedDays} يوماً`,
    `صافي الأيام الفعلية المحسوبة: ${result.netActualDays} يوماً (${diffLabel})`,
    `النتيجة: ${result.statusLabel}`,
  ].join('\n');
}
