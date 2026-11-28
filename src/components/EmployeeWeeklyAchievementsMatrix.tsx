/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  UserProfile,
  KUWAIT_WORK_DAYS,
  WorkDayKey,
  CoreAchievementCategoryKey,
  WeeklyAchievementItem,
} from '../types.ts';
import {
  Briefcase,
  Clock,
  FileCheck2,
  Fingerprint,
  Users,
  ArrowLeftRight,
  Plus,
  Minus,
  RotateCcw,
  Sparkles,
  BarChart3,
  Calendar,
  CheckCircle2,
  TrendingUp,
  Download,
  Info,
  AlertCircle,
  AlertTriangle,
  Printer,
  FileDown,
  Eye,
  Loader2,
  Stethoscope,
  Plane,
  Wallet,
  Scale,
  ClipboardList,
  UserCheck,
  Building2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { AchievementMatrixPrintModal } from './AchievementMatrixPrintModal.tsx';
import {
  triggerAirPrintDocument,
  downloadAchievementPdf,
} from '../utils/printAndPdfHelper.ts';

interface EmployeeWeeklyAchievementsMatrixProps {
  activeUser: UserProfile;
}

const STAGE_PRESETS = [
  'قسم الإجازات والدوام',
  'رياض الأطفال',
  'الابتدائية',
  'المتوسطة',
  'الثانوية',
  'الشؤون الإدارية والتعليمية',
];

// Unified Weekly Achievement & Leave/Attendance Matrix (37 items: 8 core + 29 MOE Leave/Attendance items)
const DEFAULT_ACHIEVEMENTS_MATRIX: WeeklyAchievementItem[] = [
  {
    id: 'assignments',
    number: 1,
    name: 'التكاليف',
    shortDesc: 'المهام والتكليفات الإدارية والفنية الصادرة والمتابعة',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'emerald',
    iconName: 'briefcase',
  },
  {
    id: 'reduced_hours',
    number: 2,
    name: 'تخفيف ساعات العمل / تخفيف ساعات عمل',
    shortDesc: 'معاملات تخفيف العمل (المجلس الطبي، ذوي الإعاقة، رعاية الأمومة)',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'teal',
    iconName: 'clock',
  },
  {
    id: 'permissions',
    number: 3,
    name: 'الاستئذانات',
    shortDesc: 'استئذانات العمل الرسمية (صباحية، مسائية، ومهمات خارجية)',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'blue',
    iconName: 'file-check',
  },
  {
    id: 'presence_punch',
    number: 4,
    name: 'بصمة الحضور والانصراف',
    shortDesc: 'توثيق وتدقيق بصمة الحضور والانصراف اليومي',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'amber',
    iconName: 'fingerprint',
  },
  {
    id: 'tardiness_approvals',
    number: 5,
    name: 'اعتماد التأخيرات والاستقطاعات',
    shortDesc: 'متابعة وتدقيق واعتماد كشوف التأخيرات الصباحية والاستقطاعات الإدارية',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'rose',
    iconName: 'file-check',
  },
  {
    id: 'partial_absence',
    number: 6,
    name: 'تغيب جزئي من المرتب',
    shortDesc: 'رصد وتوثيق حالات التغيب الجزئي من المرتب وساعات الاستئذان المتجاوزة',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'orange',
    iconName: 'alert-triangle',
  },
  {
    id: 'teacher_linking',
    number: 7,
    name: 'ربط المعلمين',
    shortDesc: 'ربط المعلمين بالمدارس والمراحل وتوزيع النصاب والحصص',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'indigo',
    iconName: 'users',
  },
  {
    id: 'teacher_transfers',
    number: 8,
    name: 'نقل المعلمين',
    shortDesc: 'قرارات وطلبات نقل المعلمين والندب بين المدارس والمناطق',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'violet',
    iconName: 'arrow-left-right',
  },
  {
    id: 'medical_council',
    number: 9,
    name: 'المجلس الطبي',
    shortDesc: 'إحالات وكتب وتقارير المجلس الطبي العام والتخصصي',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'teal',
    iconName: 'stethoscope',
  },
  {
    id: 'maternity_leave',
    number: 10,
    name: 'اجازه وضع',
    shortDesc: 'معاملات وقرارات إجازة الوضع المعتمدة للموظفات والمعلمات',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'emerald',
    iconName: 'clipboard',
  },
  {
    id: 'motherhood_care_leave',
    number: 11,
    name: 'اجازه رعاية أمومة ( براتب / نصف )',
    shortDesc: 'طلبات وإقرارات إجازة رعاية الأمومة براتب كامل أو نصف راتب',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'emerald',
    iconName: 'clipboard',
  },
  {
    id: 'special_leave',
    number: 12,
    name: 'اجازه خاصه',
    shortDesc: 'الإجازات الخاصة بدون راتب أو وفق الضوابط المعتمدة',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'blue',
    iconName: 'file-check',
  },
  {
    id: 'unpaid_family_leave',
    number: 13,
    name: 'اجازه اسره بدون راتب',
    shortDesc: 'معاملات إجازة رعاية الأسرة بدون راتب وتمديداتها',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'blue',
    iconName: 'users',
  },
  {
    id: 'spouse_companion_leave',
    number: 14,
    name: 'اجازه مرافق زوج / زوجه',
    shortDesc: 'إجازات مرافقة الزوج أو الزوجة للعمل أو الدراسة بالخارج',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'indigo',
    iconName: 'plane',
  },
  {
    id: 'patient_companion_leave',
    number: 15,
    name: 'اجازه مرافق مريض /( معاق )',
    shortDesc: 'معاملات مرافقة مريض أو معاق داخل الدولة أو خارجها',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'teal',
    iconName: 'stethoscope',
  },
  {
    id: 'iddah_leave',
    number: 16,
    name: 'اجازه عده',
    shortDesc: 'معاملات إجازة العدة الشرعية وفق اللوائح المعتمدة',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'slate',
    iconName: 'clipboard',
  },
  {
    id: 'hajj_leave',
    number: 17,
    name: 'اجازه حج',
    shortDesc: 'طلبات واعتمادات إجازة أداء فريضة الحج',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'emerald',
    iconName: 'plane',
  },
  {
    id: 'childhood_care_leave',
    number: 18,
    name: 'اجازه رعاية طفوله',
    shortDesc: 'معاملات إجازة رعاية الطفولة ومتابعة استحقاقها',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'teal',
    iconName: 'clipboard',
  },
  {
    id: 'sports_leave',
    number: 19,
    name: 'اجازه تفرغ رياضي',
    shortDesc: 'تفرغات المشاركات والبطولات الرياضية الرسمية',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'blue',
    iconName: 'briefcase',
  },
  {
    id: 'private_study_leave',
    number: 20,
    name: 'تفرغ لحسابه الخاص',
    shortDesc: 'معاملات التفرغ الدراسي على الحساب الخاص',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'indigo',
    iconName: 'clipboard',
  },
  {
    id: 'bereavement_leave',
    number: 21,
    name: 'اجازه تعزيه',
    shortDesc: 'رصد واعتماد إجازات التعزية للوفاة وفق الدرجة الوظيفية',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'slate',
    iconName: 'file-check',
  },
  {
    id: 'abroad_treatment_leave',
    number: 22,
    name: 'اجازه علاج بالخارج /( معاق )',
    shortDesc: 'معاملات العلاج بالخارج وإجازات المعاق الموفد للعلاج',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'teal',
    iconName: 'plane',
  },
  {
    id: 'end_service_memo',
    number: 23,
    name: 'مذكره انهاء خدمه',
    shortDesc: 'إعداد ورفع مذكرات إنهاء الخدمة والمطابقة المالية والإدارية',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'rose',
    iconName: 'alert-triangle',
  },
  {
    id: 'emergency_leave',
    number: 24,
    name: 'الاجازات الطارئة',
    shortDesc: 'رصد وتدقيق الإجازات الطارئة الممنوحة خلال الأسبوع',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'amber',
    iconName: 'clock',
  },
  {
    id: 'periodic_leave',
    number: 25,
    name: 'اجازه دوريه',
    shortDesc: 'معاملات الإجازات الدورية والرصيد السنوي المستحق',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'emerald',
    iconName: 'clipboard',
  },
  {
    id: 'sick_leave_replacement',
    number: 26,
    name: 'استبدال المرضية',
    shortDesc: 'طلبات استبدال الإجازات المرضية من الرصيد الدوري',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'amber',
    iconName: 'arrow-left-right',
  },
  {
    id: 'sick_leaves',
    number: 27,
    name: 'المرضيات',
    shortDesc: 'تسجيل ومراجعة الشهادات والإجازات المرضية المعتمدة',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'teal',
    iconName: 'stethoscope',
  },
  {
    id: 'work_absence',
    number: 28,
    name: 'انقطاع عن العمل',
    shortDesc: 'حصر وإنذارات الانقطاع عن العمل واتخاذ الإجراء القانوني',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'rose',
    iconName: 'alert-triangle',
  },
  {
    id: 'recommendation_notice',
    number: 29,
    name: 'اشعار توصيه',
    shortDesc: 'تحرير ومتابعة إشعارات التوصية الخاصة بالدوام والإجازات',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'orange',
    iconName: 'file-check',
  },
  {
    id: 'salary_stop',
    number: 30,
    name: 'وقف راتب',
    shortDesc: 'قرارات وكتب وقف صرف الراتب للانقطاع أو الإجازات غير المدفوعة',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'rose',
    iconName: 'wallet',
  },
  {
    id: 'salary_release',
    number: 31,
    name: 'صرف راتب',
    shortDesc: 'إعادة صرف وإطلاق الراتب بعد المباشرة أو التسوية',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'emerald',
    iconName: 'wallet',
  },
  {
    id: 'legal_affairs_referral',
    number: 32,
    name: 'تحويل للشؤون القانونية',
    shortDesc: 'إحالة المخالفات والانقطاع والتجاوزات للشؤون القانونية',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'indigo',
    iconName: 'scale',
  },
  {
    id: 'leave_balance_statement',
    number: 33,
    name: 'بيان رصيد اجازات',
    shortDesc: 'إصدار وتدقيق كشوف وبيانات رصيد الإجازات للموظفين',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'blue',
    iconName: 'clipboard',
  },
  {
    id: 'return_to_work_after_leave',
    number: 34,
    name: 'مباشره عمل عقب اجازه',
    shortDesc: 'توثيق مباشرة العمل بعد انتهاء الإجازات بأنواعها',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'emerald',
    iconName: 'user-check',
  },
  {
    id: 'job_status_settlement',
    number: 35,
    name: 'تسويه وضع وظيفي',
    shortDesc: 'معاملات تسوية الوضع الوظيفي وتعديل السجلات الإدارية',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'violet',
    iconName: 'briefcase',
  },
  {
    id: 'service_termination',
    number: 36,
    name: 'انهاء خدمه',
    shortDesc: 'إجراءات وقرارات إنهاء الخدمة (استقالة / تقاعد / انتهاء عقد)',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'rose',
    iconName: 'alert-triangle',
  },
  {
    id: 'teacher_biometric_enrollment',
    number: 37,
    name: 'تبصيم المعلمين',
    shortDesc: 'تسجيل وتحديث بيانات بصمة المعلمين والهيئة التعليمية',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'amber',
    iconName: 'fingerprint',
  },
  {
    id: 'support_ticket_issue',
    number: 38,
    name: 'ابلاغ عن مشكله ( نظام دعم المستفيدين)',
    shortDesc: 'رفع ومتابعة بلاغات الأعطال والدعم الفني عبر نظام دعم المستفيدين',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'indigo',
    iconName: 'alert-triangle',
  },
  {
    id: 'official_agency_letters',
    number: 39,
    name: 'كتب المخاطبة للجهات',
    shortDesc: 'إعداد وتوجيه الكتب والمراسلات الرسمية للجهات والإدارات المختصة',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'blue',
    iconName: 'file-check',
  },
  {
    id: 'resignation_withdrawal_letter',
    number: 40,
    name: 'كتاب سحب استقالة',
    shortDesc: 'معاملات وكتب العدول وسحب طلب الاستقالة قبل الاعتماد النهائي',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'emerald',
    iconName: 'clipboard',
  },
  {
    id: 'biometric_transfer',
    number: 41,
    name: 'نقل البصمة',
    shortDesc: 'نقل ملف وسجل بصمة الموظف أو المعلم بين مراكز العمل والمدارس',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'teal',
    iconName: 'arrow-left-right',
  },
  {
    id: 'biometric_affidavits',
    number: 42,
    name: 'إفادات البصمة',
    shortDesc: 'متابعة وتدقيق إفادات البصمة ومبررات عدم التبصيم اليومي',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'amber',
    iconName: 'file-check',
  },
  {
    id: 'cancel_modify_leave_reduction',
    number: 43,
    name: 'الغاء أو تعديل (اجازه - تخفيف ساعات عمل )',
    shortDesc: 'إجراءات إلغاء أو تعديل فترات الإجازات وقرارات تخفيف ساعات العمل',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'orange',
    iconName: 'clock',
  },
  {
    id: 'define_biometric_numbers',
    number: 44,
    name: 'تعريف ارقام البصمة',
    shortDesc: 'إدراج وتعريف أرقام البصمة الجديدة للموظفين والمعلمين بالنظام',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'blue',
    iconName: 'fingerprint',
  },
  {
    id: 'modify_cancel_decisions',
    number: 45,
    name: 'تعديل أو الغاء القرارات',
    shortDesc: 'مراجعة وتحديث أو إلغاء القرارات الإدارية الصادرة مسبقاً',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'rose',
    iconName: 'file-check',
  },
  {
    id: 'annual_transfer_biometric_move',
    number: 46,
    name: 'نقل البصمة لجميع قرارات النقل بداية العام',
    shortDesc: 'معالجة نقل البصمات الجماعي لقرارات النقل السنوي مع بداية العام الدراسي',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'violet',
    iconName: 'arrow-left-right',
  },
  {
    id: 'staff_linking',
    number: 47,
    name: 'ربط العاملين',
    shortDesc: 'ربط الموظفين والعاملين الإداريين والفنيين بجهات ومراكز العمل',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'indigo',
    iconName: 'users',
  },
  {
    id: 'biometric_calibration',
    number: 48,
    name: 'ضبط البصمة',
    shortDesc: 'ضبط ومزامنة مواعيد وإعدادات أجهزة وسجلات البصمة',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'amber',
    iconName: 'fingerprint',
  },
  {
    id: 'residency_renewal',
    number: 49,
    name: 'تجديد الإقامة',
    shortDesc: 'معاملات وكتب تجديد الإقامة للهيئة التعليمية والإدارية غير الكويتية',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'teal',
    iconName: 'clipboard',
  },
  {
    id: 'data_transfer',
    number: 50,
    name: 'نقل البيانات',
    shortDesc: 'ترحيل ونقل البيانات الوظيفية وسجلات الدوام بين الإدارات والنظم',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'blue',
    iconName: 'arrow-left-right',
  },
  {
    id: 'data_update',
    number: 51,
    name: 'تحديث البيانات',
    shortDesc: 'تحديث البيانات الأساسية والمؤهلات وأرقام الهواتف ومراكز العمل',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'emerald',
    iconName: 'user-check',
  },
  {
    id: 'exit_permits',
    number: 52,
    name: 'الخروجيات',
    shortDesc: 'إصدار واعتماد خروجيات السفر والإجازات الدورية للموظفين',
    counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    color: 'violet',
    iconName: 'plane',
  },
];

export const EmployeeWeeklyAchievementsMatrix: React.FC<EmployeeWeeklyAchievementsMatrixProps> = ({
  activeUser,
}) => {
  const storageKey = `masari_weekly_achievements_${activeUser.id}`;
  const stageStorageKey = `masari_weekly_achievements_stage_${activeUser.id}`;

  // Helper to ensure saved data merges newly introduced categories with zeroed defaults
  const mergeSavedWithDefaults = (savedRaw: string | null): WeeklyAchievementItem[] => {
    // Check if the global weekly reset command has been executed
    const resetFlag = localStorage.getItem('masari_weekly_reset_zero_v2');
    if (!resetFlag) {
      localStorage.setItem('masari_weekly_reset_zero_v2', 'true');
      const zeroed = DEFAULT_ACHIEVEMENTS_MATRIX.map((item) => ({
        ...item,
        counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
      }));
      try {
        localStorage.setItem(storageKey, JSON.stringify(zeroed));
      } catch (err) {
        console.error(err);
      }
      return zeroed;
    }

    if (!savedRaw) return DEFAULT_ACHIEVEMENTS_MATRIX;
    try {
      const parsed: WeeklyAchievementItem[] = JSON.parse(savedRaw);
      const existingMap = new Map(parsed.map((item) => [item.id, item]));
      return DEFAULT_ACHIEVEMENTS_MATRIX.map((defItem) => {
        const found = existingMap.get(defItem.id);
        if (found) {
          return {
            ...defItem,
            counts: found.counts || defItem.counts,
            name: defItem.name,
            shortDesc: defItem.shortDesc,
            number: defItem.number,
          };
        }
        return defItem;
      });
    } catch {
      return DEFAULT_ACHIEVEMENTS_MATRIX;
    }
  };

  const [matrixData, setMatrixData] = useState<WeeklyAchievementItem[]>(() => {
    return mergeSavedWithDefaults(localStorage.getItem(storageKey));
  });

  const [stageLabel, setStageLabel] = useState<string>(() => {
    return (
      localStorage.getItem(stageStorageKey) ||
      activeUser.department ||
      'قسم الإجازات والدوام'
    );
  });

  const [selectedQuickCategory, setSelectedQuickCategory] =
    useState<CoreAchievementCategoryKey>('assignments');
  const [selectedQuickDay, setSelectedQuickDay] = useState<WorkDayKey>('sun');
  const [quickAmount, setQuickAmount] = useState<number>(1);
  const [showChart, setShowChart] = useState<boolean>(true);
  const [justSavedNotification, setJustSavedNotification] = useState<boolean>(false);
  const [isConfirmingReset, setIsConfirmingReset] = useState<boolean>(false);
  const [isConfirmingDefault, setIsConfirmingDefault] = useState<boolean>(false);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);
  const [categoryToReset, setCategoryToReset] = useState<CoreAchievementCategoryKey | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [printFeedbackToast, setPrintFeedbackToast] = useState<string | null>(null);

  // Sync matrix data & stage to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(matrixData));
    } catch (err) {
      console.error('Failed to save weekly achievements:', err);
    }
  }, [matrixData, storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(stageStorageKey, stageLabel);
    } catch (err) {
      console.error('Failed to save stage label:', err);
    }
  }, [stageLabel, stageStorageKey]);

  // When switching user, reload their specific matrix data and stage label
  useEffect(() => {
    setMatrixData(mergeSavedWithDefaults(localStorage.getItem(storageKey)));
    setStageLabel(
      localStorage.getItem(stageStorageKey) ||
        activeUser.department ||
        'قسم الإجازات والدوام'
    );
  }, [activeUser.id, activeUser.department, storageKey, stageStorageKey]);

  // Adjust cell count
  const handleUpdateCount = (
    categoryId: CoreAchievementCategoryKey,
    dayKey: WorkDayKey,
    delta: number
  ) => {
    setMatrixData((prev) =>
      prev.map((item) => {
        if (item.id === categoryId) {
          const currentVal = item.counts[dayKey] || 0;
          const newVal = Math.max(0, currentVal + delta);
          return {
            ...item,
            counts: {
              ...item.counts,
              [dayKey]: newVal,
            },
          };
        }
        return item;
      })
    );
  };

  // Direct cell numeric change
  const handleDirectCountChange = (
    categoryId: CoreAchievementCategoryKey,
    dayKey: WorkDayKey,
    valueStr: string
  ) => {
    const parsed = parseInt(valueStr, 10);
    const validVal = isNaN(parsed) ? 0 : Math.max(0, parsed);
    setMatrixData((prev) =>
      prev.map((item) => {
        if (item.id === categoryId) {
          return {
            ...item,
            counts: {
              ...item.counts,
              [dayKey]: validVal,
            },
          };
        }
        return item;
      })
    );
  };

  // Quick Log Submit
  const handleQuickLog = (e: React.FormEvent) => {
    e.preventDefault();
    handleUpdateCount(selectedQuickCategory, selectedQuickDay, quickAmount);
    setJustSavedNotification(true);
    setTimeout(() => setJustSavedNotification(false), 2000);
  };

  // Reset all 6 categories to 0 (Weekly Total Reset)
  const handleConfirmResetAll = () => {
    const cleared = matrixData.map((item) => ({
      ...item,
      counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
    }));
    setMatrixData(cleared);
    try {
      localStorage.setItem(storageKey, JSON.stringify(cleared));
    } catch (err) {
      console.error(err);
    }
    setIsConfirmingReset(false);
    setResetSuccessMessage('تم تصفير جميع خانات عدد الإنجازات بنجاح (0)');
    setTimeout(() => setResetSuccessMessage(null), 3500);
  };

  // Reset a specific category to 0
  const handleResetSingleCategory = (categoryId: CoreAchievementCategoryKey, categoryName: string) => {
    const updated = matrixData.map((item) => {
      if (item.id === categoryId) {
        return {
          ...item,
          counts: { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0 },
        };
      }
      return item;
    });
    setMatrixData(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
    setCategoryToReset(null);
    setResetSuccessMessage(`تم تصفير خانات بند (${categoryName}) بنجاح (0)`);
    setTimeout(() => setResetSuccessMessage(null), 3500);
  };

  // Reset to default sample values
  const handleConfirmResetToDefault = () => {
    setMatrixData(DEFAULT_ACHIEVEMENTS_MATRIX);
    try {
      localStorage.setItem(storageKey, JSON.stringify(DEFAULT_ACHIEVEMENTS_MATRIX));
    } catch (err) {
      console.error(err);
    }
    setIsConfirmingDefault(false);
    setResetSuccessMessage('تمت استعادة البيانات والأرقام النموذجية لجدول الإنجازات بنجاح');
    setTimeout(() => setResetSuccessMessage(null), 3500);
  };

  // Open reset confirmation dialog
  const handleClearAll = () => {
    setIsConfirmingReset(true);
  };


  // Calculations
  const getItemTotal = (item: WeeklyAchievementItem): number => {
    return (
      (item.counts.sun || 0) +
      (item.counts.mon || 0) +
      (item.counts.tue || 0) +
      (item.counts.wed || 0) +
      (item.counts.thu || 0)
    );
  };

  const getDayTotal = (dayKey: WorkDayKey): number => {
    return matrixData.reduce((acc, item) => acc + (item.counts[dayKey] || 0), 0);
  };

  const grandTotal = matrixData.reduce((acc, item) => acc + getItemTotal(item), 0);

  // AirPrint Trigger for iPhone, Android, and PC (completed items only > 0)
  const handleAirPrint = () => {
    setPrintFeedbackToast('جارٍ تجهيز التقرير الوزاري الرسمي للطباعة (A4)...');
    triggerAirPrintDocument({
      activeUser,
      matrixData,
      grandTotal,
      stageLabel,
      completedOnly: true,
    });
    setTimeout(() => setPrintFeedbackToast(null), 3500);
  };

  // Direct PDF Download Handler (official ministerial A4, completed items only > 0)
  const handleDirectDownloadPdf = async () => {
    setIsExportingPdf(true);
    await downloadAchievementPdf(
      {
        activeUser,
        matrixData,
        grandTotal,
        stageLabel,
        completedOnly: true,
      },
      (msg) => setPrintFeedbackToast(msg)
    );
    setIsExportingPdf(false);
    setTimeout(() => setPrintFeedbackToast(null), 4000);
  };

  // Icon Resolver
  const renderItemIcon = (iconName: string, className: string = 'w-4 h-4') => {
    switch (iconName) {
      case 'briefcase':
        return <Briefcase className={className} />;
      case 'clock':
        return <Clock className={className} />;
      case 'file-check':
        return <FileCheck2 className={className} />;
      case 'fingerprint':
        return <Fingerprint className={className} />;
      case 'alert-triangle':
        return <AlertTriangle className={className} />;
      case 'users':
        return <Users className={className} />;
      case 'arrow-left-right':
        return <ArrowLeftRight className={className} />;
      case 'stethoscope':
        return <Stethoscope className={className} />;
      case 'plane':
        return <Plane className={className} />;
      case 'wallet':
        return <Wallet className={className} />;
      case 'scale':
        return <Scale className={className} />;
      case 'clipboard':
        return <ClipboardList className={className} />;
      case 'user-check':
        return <UserCheck className={className} />;
      default:
        return <CheckCircle2 className={className} />;
    }
  };

  // Category Colors
  const getColorClasses = (color: string) => {
    switch (color) {
      case 'emerald':
        return {
          bg: 'bg-emerald-50 dark:bg-emerald-950/40',
          border: 'border-emerald-200 dark:border-emerald-800',
          badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300',
          text: 'text-emerald-700 dark:text-emerald-400',
          bar: '#059669',
        };
      case 'teal':
        return {
          bg: 'bg-teal-50 dark:bg-teal-950/40',
          border: 'border-teal-200 dark:border-teal-800',
          badge: 'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-300',
          text: 'text-teal-700 dark:text-teal-400',
          bar: '#0d9488',
        };
      case 'blue':
        return {
          bg: 'bg-blue-50 dark:bg-blue-950/40',
          border: 'border-blue-200 dark:border-blue-800',
          badge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300',
          text: 'text-blue-700 dark:text-blue-400',
          bar: '#2563eb',
        };
      case 'amber':
        return {
          bg: 'bg-amber-50 dark:bg-amber-950/40',
          border: 'border-amber-200 dark:border-amber-800',
          badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300',
          text: 'text-amber-700 dark:text-amber-400',
          bar: '#d97706',
        };
      case 'rose':
        return {
          bg: 'bg-rose-50 dark:bg-rose-950/40',
          border: 'border-rose-200 dark:border-rose-800',
          badge: 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300',
          text: 'text-rose-700 dark:text-rose-400',
          bar: '#e11d48',
        };
      case 'orange':
        return {
          bg: 'bg-orange-50 dark:bg-orange-950/40',
          border: 'border-orange-200 dark:border-orange-800',
          badge: 'bg-orange-100 text-orange-800 dark:bg-orange-900/60 dark:text-orange-300',
          text: 'text-orange-700 dark:text-orange-400',
          bar: '#ea580c',
        };
      case 'indigo':
        return {
          bg: 'bg-indigo-50 dark:bg-indigo-950/40',
          border: 'border-indigo-200 dark:border-indigo-800',
          badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-300',
          text: 'text-indigo-700 dark:text-indigo-400',
          bar: '#4f46e5',
        };
      case 'violet':
        return {
          bg: 'bg-violet-50 dark:bg-violet-950/40',
          border: 'border-violet-200 dark:border-violet-800',
          badge: 'bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-300',
          text: 'text-violet-700 dark:text-violet-400',
          bar: '#7c3aed',
        };
      default:
        return {
          bg: 'bg-slate-50 dark:bg-slate-800/40',
          border: 'border-slate-200 dark:border-slate-700',
          badge: 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-200',
          text: 'text-slate-700 dark:text-slate-300',
          bar: '#475569',
        };
    }
  };

  const activeItems = matrixData.filter((item) => getItemTotal(item) > 0);
  const sortedActiveItems = [...activeItems].sort((a, b) => getItemTotal(b) - getItemTotal(a));
  const chartCategories =
    sortedActiveItems.length > 0 ? sortedActiveItems.slice(0, 6) : matrixData.slice(0, 6);
  const topCategoryItem = sortedActiveItems[0] || matrixData[0];

  // Recharts Data for Daily Breakdown
  const chartData = KUWAIT_WORK_DAYS.map((day) => {
    const entry: Record<string, any> = { day: day.label };
    chartCategories.forEach((item) => {
      entry[item.name] = item.counts[day.key] || 0;
    });
    entry['الإجمالي_اليومي'] = getDayTotal(day.key);
    return entry;
  });

  return (
    <section className="rounded-3xl border border-emerald-300/80 dark:border-emerald-800/80 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm space-y-5">
      {/* Section Title & Header Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-950 border-2 border-amber-400 shadow-md flex items-center justify-center p-0.5 shrink-0 overflow-hidden">
            <img
              src="/moe-injaz-official-logo.jpeg"
              alt="شعار إنجاز المعتمد"
              className="w-full h-full object-contain rounded-xl select-none"
            />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              التقرير الأسبوعي لإنجازات قسم الإجازات والدوام وبنود الإنجاز الوظيفي
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              توثيق شامل لجميع البنود الأساسية والإجازات والدوام والبصمة والدعم الفني ({matrixData.length} بنداً)
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setIsPrintModalOpen(true)}
            type="button"
            className="whitespace-nowrap shrink-0 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="معاينة التقرير الوزاري الرسمي وإضافة ملاحظات قبل الطباعة"
          >
            <Eye className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
            <span>معاينة وطباعة احترافية</span>
          </button>

          <button
            onClick={handleAirPrint}
            type="button"
            className="whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="طباعة مباشرة مقاس A4 للبنود المنجزة فقط"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>طباعة مباشرة</span>
          </button>

          <button
            onClick={handleDirectDownloadPdf}
            disabled={isExportingPdf}
            type="button"
            className="whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            title="تصدير ملخص البنود المنجزة بصيغة PDF رسمية مقاس A4"
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تصدير PDF'}</span>
          </button>

          <button
            onClick={() => setShowChart(!showChart)}
            type="button"
            className="whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="إظهار / إخفاء الرسم البياني"
          >
            <BarChart3 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden md:inline">{showChart ? 'إخفاء الرسم' : 'عرض الرسم'}</span>
          </button>

          <button
            onClick={() => setIsConfirmingDefault(true)}
            type="button"
            className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            title="استعادة البيانات النموذجية"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Official Header Inputs Parity: الاسم + المرحلة */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80">
        <div className="md:col-span-5 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <UserCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">الاسم المعتمد في الكشف:</div>
            <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
              {activeUser.name}
            </div>
          </div>
        </div>

        <div className="md:col-span-7 flex flex-col sm:flex-row sm:items-center gap-2">
          <label
            htmlFor="achievement-stage-input"
            className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>المرحلة / القسم:</span>
          </label>
          <div className="flex-1 flex items-center gap-2">
            <input
              id="achievement-stage-input"
              type="text"
              value={stageLabel}
              onChange={(e) => setStageLabel(e.target.value)}
              list="achievement-stage-presets"
              placeholder="اكتب المرحلة (مثل: الابتدائية / قسم الإجازات والدوام)"
              className="w-full px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
            <datalist id="achievement-stage-presets">
              {STAGE_PRESETS.map((preset) => (
                <option key={preset} value={preset} />
              ))}
            </datalist>
            <select
              value={STAGE_PRESETS.includes(stageLabel) ? stageLabel : ''}
              onChange={(e) => {
                if (e.target.value) setStageLabel(e.target.value);
              }}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 shrink-0"
              title="اختيار سريع للمرحلة"
            >
              <option value="">اختيار سريع...</option>
              {STAGE_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ZONE 1: شريط ملخص المؤشرات السريع وأدوات الطباعة والتصفير */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-0.5">
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 flex-wrap">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>ملخص بنود الإنجاز الأسبوعي</span>
              <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                ({activeItems.length} منجز من أصل {matrixData.length})
              </span>
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              تقرير وزاري رسمي مقاس A4 يطبع البنود المنجزة فقط (&gt; 0) مع إمكانية إضافة ملاحظات وتصدير PDF
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsPrintModalOpen(true)}
              className="whitespace-nowrap shrink-0 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="معاينة التقرير الرسمي A4 وإضافة ملاحظات قبل الطباعة"
            >
              <Eye className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
              <span>معاينة وطباعة احترافية</span>
            </button>

            <button
              type="button"
              onClick={handleAirPrint}
              className="whitespace-nowrap shrink-0 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="طباعة مباشرة مقاس A4 عبر AirPrint أو الطابعة المحلية"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>طباعة مباشرة</span>
            </button>

            <button
              type="button"
              onClick={handleDirectDownloadPdf}
              disabled={isExportingPdf}
              className="whitespace-nowrap shrink-0 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              title="تصدير التقرير الرسمي للبنود المنجزة بصيغة PDF"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تصدير PDF'}</span>
            </button>

            <button
              onClick={() => setIsConfirmingReset(true)}
              type="button"
              className="whitespace-nowrap shrink-0 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="تصفير خانات عدد الإنجازات وإعادتها إلى الصفر (0)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تصفير الأسبوع (0)</span>
            </button>
          </div>
        </div>

        {/* تنبيه حالة الطباعة وتوليد الـ PDF */}
        {printFeedbackToast && (
          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{printFeedbackToast}</span>
          </div>
        )}

        {/* Confirmation Banner for Resetting All Categories */}
        {isConfirmingReset && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-150">
            <div className="flex items-center gap-2.5 text-rose-800 dark:text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="font-bold">
                هل أنت متأكد من تصفير كافة خانات عدد الإنجازات ببنود العمل لهذا الأسبوع وإعادتها إلى الصفر (0)؟
              </span>
            </div>
            <div className="flex items-center gap-2 justify-end shrink-0">
              <button
                type="button"
                onClick={() => setIsConfirmingReset(false)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                إلغاء التراجع
              </button>
              <button
                type="button"
                onClick={handleConfirmResetAll}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>نعم، تصفير الآن (0)</span>
              </button>
            </div>
          </div>
        )}

        {/* Confirmation Banner for Restoring Default Template */}
        {isConfirmingDefault && (
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-150">
            <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-200 text-xs">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="font-bold">
                هل ترغب في استعادة الأرقام والبيانات النموذجية الافتراضية لجدول الإنجازات؟
              </span>
            </div>
            <div className="flex items-center gap-2 justify-end shrink-0">
              <button
                type="button"
                onClick={() => setIsConfirmingDefault(false)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmResetToDefault}
                className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة البيانات النموذجية</span>
              </button>
            </div>
          </div>
        )}

        {/* Individual Category Reset Confirmation */}
        {categoryToReset && (() => {
          const item = matrixData.find((m) => m.id === categoryToReset);
          if (!item) return null;
          return (
            <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-in fade-in">
              <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 text-xs font-bold">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>تصفير خانات بند ({item.number}- {item.name}) فقط لهذا الأسبوع؟</span>
              </div>
              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setCategoryToReset(null)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => handleResetSingleCategory(item.id, item.name)}
                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>تصفير هذا البند (0)</span>
                </button>
              </div>
            </div>
          );
        })()}

        {/* Success Alert */}
        {resetSuccessMessage && (
          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{resetSuccessMessage}</span>
          </div>
        )}

        {/* Compact 4-Metric KPI Strip (Replaces bloated 37-card grid) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80">
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
              إجمالي المعاملات الأسبوعية
            </div>
            <div className="text-2xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
              {grandTotal}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
              البنود المفعّلة (غير الصفرية)
            </div>
            <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
              {activeItems.length} <span className="text-xs font-semibold text-slate-500">/ {matrixData.length}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
              متوسط الإنجاز اليومي
            </div>
            <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
              {(grandTotal / 5).toFixed(1)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
              أعلى بند إنجازاً هذا الأسبوع
            </div>
            <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-2 truncate" title={topCategoryItem?.name}>
              {grandTotal > 0 ? topCategoryItem?.name : 'لا توجد معاملات مسجلة بعد'}
            </div>
          </div>
        </div>

        {/* Active Non-Zero Summary Digest (Only shown when at least 1 category has counts) */}
        {sortedActiveItems.length > 0 && (
          <div className="p-3 rounded-2xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/60">
            <div className="text-[11px] font-bold text-emerald-900 dark:text-emerald-300 mb-2">
              البنود التي تم رصد معاملات بها ({sortedActiveItems.length}):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {sortedActiveItems.map((item) => {
                const count = getItemTotal(item);
                const styling = getColorClasses(item.color);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`p-1.5 rounded-lg shrink-0 ${styling.badge}`}>
                        {renderItemIcon(item.iconName, 'w-3.5 h-3.5')}
                      </span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                        {item.number}- {item.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-sm font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCategoryToReset(item.id)}
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                        title={`تصفير ${item.name}`}
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ZONE 2: الجدول الموحد المرقّم (جميع الخانات الـ 37 من الأحد إلى الخميس) */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-emerald-600" />
              <span>جدول بنود الإنجاز الوظيفي وقسم الإجازات والدوام (1 إلى {matrixData.length})</span>
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              يمكنك زيادة أو إنقاص الأعداد مباشرة عبر أزرار (+ / -) أو كتابة الرقم يدوياً في أي خانة
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={handleClearAll}
              type="button"
              className="whitespace-nowrap shrink-0 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
              title="تصفير عدادات الأسبوع لكافة بنود العمل"
            >
              <RotateCcw className="w-3 h-3" />
              <span>تصفير عدادات الأسبوع (0)</span>
            </button>
          </div>
        </div>

        {/* The Unified Numbered Matrix Table */}
        <div className="overflow-x-auto max-h-[680px] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <table className="w-full text-right border-collapse text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-2xs">
                <th className="py-3 px-3 sm:px-4 font-bold text-xs min-w-[210px]">
                  نوع الإجازة / بند الإنجاز الوظيفي
                </th>
                {KUWAIT_WORK_DAYS.map((day) => (
                  <th
                    key={day.key}
                    className="py-3 px-2 sm:px-3 text-center font-bold text-xs min-w-[84px]"
                  >
                    <div>{day.label}</div>
                    <span className="text-[9px] font-normal text-slate-400">
                      ({day.shortLabel})
                    </span>
                  </th>
                ))}
                <th className="py-3 px-3 sm:px-4 text-center font-bold text-xs bg-emerald-50 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 min-w-[105px]">
                  المجموع
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium text-slate-800 dark:text-slate-200">
              {matrixData.map((item) => {
                const rowTotal = getItemTotal(item);
                const styling = getColorClasses(item.color);

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      rowTotal > 0
                        ? 'bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/35'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {/* Item Name & Number */}
                    <td className="py-2 px-3 sm:px-4">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold font-mono tabular-nums flex items-center justify-center shrink-0">
                          {item.number}
                        </span>
                        <span className={`p-1 rounded-md shrink-0 hidden sm:inline-flex ${styling.badge}`}>
                          {renderItemIcon(item.iconName, 'w-3.5 h-3.5')}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white leading-snug">
                            {item.name}
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight hidden sm:block max-w-[250px] truncate">
                            {item.shortDesc}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* The 5 Workdays (Sun -> Thu) */}
                    {KUWAIT_WORK_DAYS.map((day) => {
                      const count = item.counts[day.key] || 0;
                      return (
                        <td key={day.key} className="py-2 px-1 text-center">
                          <div className="inline-flex items-center justify-center gap-0.5 bg-slate-50 dark:bg-slate-800/60 p-0.5 rounded-lg border border-slate-200/70 dark:border-slate-700/60">
                            <button
                              onClick={() => handleUpdateCount(item.id, day.key, -1)}
                              type="button"
                              disabled={count === 0}
                              className="w-5 h-5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 disabled:opacity-30 disabled:hover:bg-transparent flex items-center justify-center cursor-pointer transition-colors"
                              title="إنقاص"
                            >
                              <Minus className="w-2.5 h-2.5" />
                            </button>

                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              value={count}
                              onChange={(e) =>
                                handleDirectCountChange(item.id, day.key, e.target.value)
                              }
                              className="w-7 sm:w-8 text-center text-xs font-bold font-mono text-slate-900 dark:text-white bg-transparent focus:outline-none focus:bg-white dark:focus:bg-slate-900 rounded tabular-nums"
                            />

                            <button
                              onClick={() => handleUpdateCount(item.id, day.key, 1)}
                              type="button"
                              className="w-5 h-5 rounded hover:bg-emerald-100 dark:hover:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center justify-center cursor-pointer transition-colors"
                              title="زيادة"
                            >
                              <Plus className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        </td>
                      );
                    })}

                    {/* Row Total + Per-Row Reset */}
                    <td className="py-2 px-3 sm:px-4 text-center bg-emerald-50/50 dark:bg-emerald-950/20">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        <span className="font-black font-mono text-emerald-700 dark:text-emerald-400 text-sm tabular-nums">
                          {rowTotal}
                        </span>
                        {rowTotal > 0 && (
                          <button
                            type="button"
                            onClick={() => setCategoryToReset(item.id)}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                            title={`تصفير عدادات ${item.name} فقط (0)`}
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Table Footer: مجموع المعاملات اليومية لكل يوم + الإجمالي العام */}
            <tfoot>
              {/* Row 1: مجاميع الأيام الفردية (الأحد إلى الخميس) */}
              <tr className="bg-slate-100/90 dark:bg-slate-800/90 border-t-2 border-slate-300 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-200 text-xs">
                <td className="py-2.5 px-3 sm:px-4 text-right font-black text-slate-900 dark:text-white">
                  مجموع المعاملات اليومية:
                </td>
                {KUWAIT_WORK_DAYS.map((day) => {
                  const dayTotal = getDayTotal(day.key);
                  return (
                    <td
                      key={day.key}
                      className="py-2.5 px-1 text-center bg-slate-200/60 dark:bg-slate-800 font-mono font-black text-xs sm:text-sm text-slate-950 dark:text-white tabular-nums border-x border-slate-200 dark:border-slate-700/60"
                    >
                      {dayTotal}
                    </td>
                  );
                })}
                <td className="py-2.5 px-3 text-center bg-emerald-100/60 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 font-mono font-bold text-xs">
                  —
                </td>
              </tr>

              {/* Row 2: الإجمالي العام لجميع بنود الإنجاز */}
              <tr className="bg-slate-200/80 dark:bg-slate-800 border-t-2 border-slate-900 dark:border-slate-600 font-black text-slate-950 dark:text-white">
                <td colSpan={6} className="py-3 px-4 text-left text-xs font-black">
                  <span className="flex items-center justify-end gap-2 text-xs font-black text-slate-900 dark:text-white">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    المجموع الكلي للإنجازات الأسبوعية:
                  </span>
                </td>

                <td className="py-3 px-3 sm:px-4 text-center bg-emerald-600 text-white shadow-xs">
                  <div className="flex flex-col items-center justify-center">
                    <span className="text-[9px] uppercase tracking-wider text-emerald-100 font-bold">
                      مجموع الإنجاز
                    </span>
                    <span className="text-base sm:text-lg font-black font-mono tabular-nums leading-none mt-0.5">
                      {grandTotal}
                    </span>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* ZONE 3: نموذج التسجيل السريع لإنجاز اليوم (+ تسجيل إنجاز) */}
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-xs font-bold">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                إضافة إنجاز سريع لليوم
              </h5>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                أدخل المعاملات المنجزة مباشرة لتحديث الجدول التراكمي
              </p>
            </div>
          </div>
          {justSavedNotification && (
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 animate-pulse flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              تم تحديث الجدول بنجاح!
            </span>
          )}
        </div>

        <form
          onSubmit={handleQuickLog}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs"
        >
          <div>
            <label className="text-[10px] font-bold text-slate-500 block mb-1">
              بند الإنجاز:
            </label>
            <select
              value={selectedQuickCategory}
              onChange={(e) =>
                setSelectedQuickCategory(e.target.value as CoreAchievementCategoryKey)
              }
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-semibold text-xs focus:ring-2 focus:ring-emerald-500/30"
            >
              {matrixData.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.number}- {item.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 block mb-1">
              يوم العمل:
            </label>
            <select
              value={selectedQuickDay}
              onChange={(e) => setSelectedQuickDay(e.target.value as WorkDayKey)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-semibold text-xs focus:ring-2 focus:ring-emerald-500/30"
            >
              {KUWAIT_WORK_DAYS.map((day) => (
                <option key={day.key} value={day.key}>
                  {day.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 block mb-1">
              عدد المعاملات / الإنجاز:
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={quickAmount}
              onChange={(e) => setQuickAmount(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-bold font-mono text-xs focus:ring-2 focus:ring-emerald-500/30 text-center"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1 shadow-sm transition-all cursor-pointer h-[34px]"
            >
              <Plus className="w-3.5 h-3.5" />
              إضافة للإنجاز
            </button>
          </div>
        </form>
      </div>

      {/* ZONE 4: رسم بياني تفاعلي يوضح المقارنة الأسبوعية (Recharts BarChart) */}
      {showChart && (
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-emerald-600" />
              مخطط توزيع الإنجازات اليومية (الأحد - الخميس)
            </h5>
            <span className="text-[10px] text-slate-400 font-mono">
              مجموع الأسبوع: {grandTotal}
            </span>
          </div>

          <div className="h-56 sm:h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '11px',
                    textAlign: 'right',
                    direction: 'rtl',
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
                />
                {chartCategories.map((cat) => (
                  <Bar
                    key={cat.id}
                    dataKey={cat.name}
                    fill={getColorClasses(cat.color).bar}
                    radius={[4, 4, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Official Footnote / Metadata */}
      <div className="p-3 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/60 flex items-center justify-between text-xs text-emerald-900 dark:text-emerald-200">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-[11px] leading-snug">
            يتم تحديث هذا الجدول تلقائياً في ملف الموظف ({activeUser.name}) ضمن مرحلة ({stageLabel || 'قسم الإجازات والدوام'}) ويدعم تقارير التقييم والطباعة متعددة الصفحات.
          </span>
        </div>
        <span className="text-[10px] font-mono font-bold shrink-0 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
          معتمد 2026
        </span>
      </div>

      {/* Preview & Print Modal for AirPrint & PDF */}
      <AchievementMatrixPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        activeUser={activeUser}
        matrixData={matrixData}
        grandTotal={grandTotal}
        stageLabel={stageLabel}
      />
    </section>
  );
};
