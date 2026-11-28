/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Clock,
  School,
  ChevronDown,
  ChevronUp,
  Timer,
  Sun,
  Layers,
  CheckCircle2,
  Sliders,
  ShieldCheck,
  Image as ImageIcon,
  Fingerprint,
  Camera,
  Lock,
  Calculator,
  Bell,
} from 'lucide-react';
import {
  ReducedHoursReason,
  SchoolStageType,
  StageReducedHoursPreferences,
  TeacherPermissionMode,
  WorkPunchType,
} from '../types.ts';
import { FlexibleWorkHoursTable } from './FlexibleWorkHoursTable.tsx';
import { StageFlexibleCircularModal } from './StageFlexibleCircularModal.tsx';
import {
  calculateStageGraceSchedule,
  STAGE_FLEXIBLE_GRACE_CONFIGS,
  STAGE_PRESENCE_CONFIGS,
  formatTimeHHMM12Ar,
  isReducedHoursPresenceExempt,
  getReducedHoursPresenceExemptionReasonAr,
} from '../utils/flexibleWorkHours.ts';
import {
  getStageReducedHoursPrefs,
  STAGE_REDUCED_PREFS_EVENT,
  isEligiblePresenceExemptionReason,
  applyPresenceModeAndNotify,
} from '../utils/storage.ts';

export type TimetableTabType = SchoolStageType | 'flexible' | 'compare';

export interface StagePeriodItem {
  id: string;
  periodName: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  type: 'assembly' | 'class' | 'break' | 'prayer' | 'activity' | 'dismissal';
  description: string;
}

export interface StageScheduleMeta {
  stage: SchoolStageType;
  title: string;
  shortTitle: string;
  startLabel: string;
  endLabel: string;
  dismissalNote: string;
  periodsCountLabel: string;
  periodDurationLabel: string;
  breaksSummary: string;
  morningLineupLabel: string;
  startMinutes: number;
  endMinutes: number;
  schedule: StagePeriodItem[];
}

export const ALL_STAGES_TIMETABLES: Record<SchoolStageType, StageScheduleMeta> = {
  'رياض أطفال': {
    stage: 'رياض أطفال',
    title: 'توقيت الدوام المدرسي — مرحلة رياض الأطفال',
    shortTitle: 'رياض الأطفال',
    startLabel: '07:15 ص',
    endLabel: '12:05 م',
    dismissalNote:
      'فترة السماح لبداية الدوام (06:45 – 07:30 ص) ونهايته (11:35 ص – 12:20 م) · مدة الدوام 4 ساعات و50 دقيقة',
    periodsCountLabel: '6 فترات تربوية وأركان',
    periodDurationLabel: '30 – 60 دقيقة للنشاط',
    breaksSummary: 'الوجبة الغذائية (30 د) + الفرصة الحرة (40 د)',
    morningLineupLabel: '07:15 – 08:05 ص (استقبال ونشاط صباحي)',
    startMinutes: 7 * 60 + 15,
    endMinutes: 12 * 60 + 5,
    schedule: [
      {
        id: 'kg_reception',
        periodName: 'استقبال الأطفال الصباحي',
        startTime: '07:15 ص',
        endTime: '07:35 ص',
        startMinutes: 7 * 60 + 15,
        endMinutes: 7 * 60 + 35,
        durationMinutes: 20,
        type: 'assembly',
        description: 'استقبال أطفال المستوى الأول والثاني وتنظيم الدخول للقاعات',
      },
      {
        id: 'kg_morning_act',
        periodName: 'النشاط الصباحي وتحية العلم',
        startTime: '07:35 ص',
        endTime: '08:05 ص',
        startMinutes: 7 * 60 + 35,
        endMinutes: 8 * 60 + 5,
        durationMinutes: 30,
        type: 'assembly',
        description: 'النشيد الوطني الكويتي، التمارين الحركية الصباحية، والتهيئة الذهنية',
      },
      {
        id: 'kg_circle',
        periodName: 'فترة الحلقة الرئيسية',
        startTime: '08:05 ص',
        endTime: '08:40 ص',
        startMinutes: 8 * 60 + 5,
        endMinutes: 8 * 60 + 40,
        durationMinutes: 35,
        type: 'class',
        description: 'تقديم المفهوم التربوي والخبرة اليومية والقصة التعليمية',
      },
      {
        id: 'kg_corners',
        periodName: 'فترة الأركان التعليمية',
        startTime: '08:40 ص',
        endTime: '09:40 ص',
        startMinutes: 8 * 60 + 40,
        endMinutes: 9 * 60 + 40,
        durationMinutes: 60,
        type: 'class',
        description: 'التعلم باللعب في الأركان (العلوم، المكتبة، الرياضيات، التعبير الفني)',
      },
      {
        id: 'kg_meal',
        periodName: 'فترة الوجبة الغذائية',
        startTime: '09:40 ص',
        endTime: '10:10 ص',
        startMinutes: 9 * 60 + 40,
        endMinutes: 10 * 60 + 10,
        durationMinutes: 30,
        type: 'break',
        description: 'تناول الوجبة الصحية وتعزيز آداب الطعام والنظافة بإشراف المعلمات',
      },
      {
        id: 'kg_play',
        periodName: 'الفرصة الحرة واللعب الخارجي',
        startTime: '10:10 ص',
        endTime: '10:50 ص',
        startMinutes: 10 * 60 + 10,
        endMinutes: 10 * 60 + 50,
        durationMinutes: 40,
        type: 'break',
        description: 'الأنشطة الحركية في الساحة والألعاب التربوية الحرة',
      },
      {
        id: 'kg_extra',
        periodName: 'النشاط اللاصفي والموسيقى',
        startTime: '10:50 ص',
        endTime: '11:40 ص',
        startMinutes: 10 * 60 + 50,
        endMinutes: 11 * 60 + 40,
        durationMinutes: 50,
        type: 'activity',
        description: 'المرسم، المكتبة، الأناشيد، والمسرح التربوي التفاعلي',
      },
      {
        id: 'kg_dismiss',
        periodName: 'الاستعداد للانصراف وتسليم الأطفال',
        startTime: '11:40 ص',
        endTime: '12:05 م',
        startMinutes: 11 * 60 + 40,
        endMinutes: 12 * 60 + 5,
        durationMinutes: 25,
        type: 'dismissal',
        description: 'تجهيز الأطفال وتسليمهم لأولياء الأمور وفق الضوابط المعتمدة',
      },
    ],
  },
  'ابتدائي': {
    stage: 'ابتدائي',
    title: 'توقيت الدوام المدرسي — المرحلة الابتدائية',
    shortTitle: 'الابتدائي',
    startLabel: '07:15 ص',
    endLabel: '01:25 م',
    dismissalNote: 'نهاية الحصة السادسة الساعة 01:15 م وانصراف الطلبة حتى 01:25 م',
    periodsCountLabel: '6 حصص دراسية يومياً',
    periodDurationLabel: '45 دقيقة للحصة',
    breaksSummary: 'الفرصة الأولى (30 د) + فرصة الصلاة والراحة (30 د)',
    morningLineupLabel: '07:15 – 07:30 ص (طابور الصباح)',
    startMinutes: 7 * 60 + 15,
    endMinutes: 13 * 60 + 25,
    schedule: [
      {
        id: 'pr_assembly',
        periodName: 'طابور الصباح وتحية العلم',
        startTime: '07:15 ص',
        endTime: '07:30 ص',
        startMinutes: 7 * 60 + 15,
        endMinutes: 7 * 60 + 30,
        durationMinutes: 15,
        type: 'assembly',
        description: 'النشيد الوطني، تحية العلم الكويتي، والإذاعة المدرسية',
      },
      {
        id: 'pr_1',
        periodName: 'الحصة الأولى',
        startTime: '07:30 ص',
        endTime: '08:15 ص',
        startMinutes: 7 * 60 + 30,
        endMinutes: 8 * 60 + 15,
        durationMinutes: 45,
        type: 'class',
        description: 'بداية الدروس الأساسية للمنهج الوطني (45 دقيقة)',
      },
      {
        id: 'pr_2',
        periodName: 'الحصة الثانية',
        startTime: '08:20 ص',
        endTime: '09:05 ص',
        startMinutes: 8 * 60 + 20,
        endMinutes: 9 * 60 + 5,
        durationMinutes: 45,
        type: 'class',
        description: 'استكمال الحصص الصباحية والتدريبات الصفية',
      },
      {
        id: 'pr_break_1',
        periodName: 'الفرصة الأولى',
        startTime: '09:05 ص',
        endTime: '09:35 ص',
        startMinutes: 9 * 60 + 5,
        endMinutes: 9 * 60 + 35,
        durationMinutes: 30,
        type: 'break',
        description: 'استراحة التلاميذ وتناول الوجبة الغذائية بإشراف المناوبين',
      },
      {
        id: 'pr_3',
        periodName: 'الحصة الثالثة',
        startTime: '09:35 ص',
        endTime: '10:20 ص',
        startMinutes: 9 * 60 + 35,
        endMinutes: 10 * 60 + 20,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة الثالثة والأنشطة التطبيقية والعملية',
      },
      {
        id: 'pr_4',
        periodName: 'الحصة الرابعة',
        startTime: '10:25 ص',
        endTime: '11:10 ص',
        startMinutes: 10 * 60 + 25,
        endMinutes: 11 * 60 + 10,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة الرابعة ومتابعة المهارات الأساسية',
      },
      {
        id: 'pr_5',
        periodName: 'الحصة الخامسة',
        startTime: '11:15 ص',
        endTime: '12:00 م',
        startMinutes: 11 * 60 + 15,
        endMinutes: 12 * 60 + 0,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة الخامسة والتقويم التكويني للتلاميذ',
      },
      {
        id: 'pr_prayer',
        periodName: 'فرصة الصلاة والراحة الثانية',
        startTime: '12:00 م',
        endTime: '12:30 م',
        startMinutes: 12 * 60 + 0,
        endMinutes: 12 * 60 + 30,
        durationMinutes: 30,
        type: 'prayer',
        description: 'أداء صلاة الظهر جماعة واستراحة الظهيرة للتلاميذ',
      },
      {
        id: 'pr_6',
        periodName: 'الحصة السادسة',
        startTime: '12:30 م',
        endTime: '01:15 م',
        startMinutes: 12 * 60 + 30,
        endMinutes: 13 * 60 + 15,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة الختامية لليوم الدراسي بالمرحلة الابتدائية',
      },
      {
        id: 'pr_dismiss',
        periodName: 'انصراف التلاميذ',
        startTime: '01:15 م',
        endTime: '01:25 م',
        startMinutes: 13 * 60 + 15,
        endMinutes: 13 * 60 + 25,
        durationMinutes: 10,
        type: 'dismissal',
        description: 'تنظيم خروج التلاميذ عبر البوابات المخصصة بإشراف المناوبين',
      },
    ],
  },
  'متوسط': {
    stage: 'متوسط',
    title: 'توقيت الدوام المدرسي — المرحلة المتوسطة',
    shortTitle: 'المتوسط',
    startLabel: '07:30 ص',
    endLabel: '01:40 م',
    dismissalNote: 'نهاية الحصة السابعة الساعة 01:35 م وانصراف الطلبة الساعة 01:40 م',
    periodsCountLabel: '7 حصص دراسية يومياً',
    periodDurationLabel: '45 دقيقة للحصة',
    breaksSummary: 'الفرصة الأولى (15 د) + فرصة الصلاة (10 د)',
    morningLineupLabel: '07:30 – 07:40 ص (لقاء الصباح والطابور)',
    startMinutes: 7 * 60 + 30,
    endMinutes: 13 * 60 + 40,
    schedule: [
      {
        id: 'mid_assembly',
        periodName: 'لقاء الصباح وتحية العلم',
        startTime: '07:30 ص',
        endTime: '07:40 ص',
        startMinutes: 7 * 60 + 30,
        endMinutes: 7 * 60 + 40,
        durationMinutes: 10,
        type: 'assembly',
        description: 'تجمع الطلبة الصباحي، تحية العلم، والإذاعة المدرسية (10 دقائق)',
      },
      {
        id: 'mid_1',
        periodName: 'الحصة الأولى',
        startTime: '07:40 ص',
        endTime: '08:25 ص',
        startMinutes: 7 * 60 + 40,
        endMinutes: 8 * 60 + 25,
        durationMinutes: 45,
        type: 'class',
        description: 'بداية التدريس الفعلي للحصة الأولى (سادس إلى تاسع)',
      },
      {
        id: 'mid_2',
        periodName: 'الحصة الثانية',
        startTime: '08:30 ص',
        endTime: '09:15 ص',
        startMinutes: 8 * 60 + 30,
        endMinutes: 9 * 60 + 15,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة التعليمية الثانية وتطبيقات الكفايات',
      },
      {
        id: 'mid_break_1',
        periodName: 'الفرصة الأولى',
        startTime: '09:15 ص',
        endTime: '09:30 ص',
        startMinutes: 9 * 60 + 15,
        endMinutes: 9 * 60 + 30,
        durationMinutes: 15,
        type: 'break',
        description: 'استراحة الطلبة وتناول الإفطار ومناوبة الساحات (15 دقيقة)',
      },
      {
        id: 'mid_3',
        periodName: 'الحصة الثالثة',
        startTime: '09:30 ص',
        endTime: '10:15 ص',
        startMinutes: 9 * 60 + 30,
        endMinutes: 10 * 60 + 15,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة التعليمية الثالثة والمختبرات العلمية',
      },
      {
        id: 'mid_4',
        periodName: 'الحصة الرابعة',
        startTime: '10:20 ص',
        endTime: '11:05 ص',
        startMinutes: 10 * 60 + 20,
        endMinutes: 11 * 60 + 5,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة التعليمية الرابعة ومتابعة الأعمال الصفية',
      },
      {
        id: 'mid_5',
        periodName: 'الحصة الخامسة',
        startTime: '11:10 ص',
        endTime: '11:55 ص',
        startMinutes: 11 * 60 + 10,
        endMinutes: 11 * 60 + 55,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة التعليمية الخامسة والأنشطة المساندة',
      },
      {
        id: 'mid_prayer',
        periodName: 'فرصة الصلاة والراحة الثانية',
        startTime: '11:55 ص',
        endTime: '12:05 م',
        startMinutes: 11 * 60 + 55,
        endMinutes: 12 * 60 + 5,
        durationMinutes: 10,
        type: 'prayer',
        description: 'أداء صلاة الظهر جماعة في مصلى المدرسة (10 دقائق)',
      },
      {
        id: 'mid_6',
        periodName: 'الحصة السادسة',
        startTime: '12:05 م',
        endTime: '12:50 م',
        startMinutes: 12 * 60 + 5,
        endMinutes: 12 * 60 + 50,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة التعليمية السادسة والتقييم التكويني',
      },
      {
        id: 'mid_7',
        periodName: 'الحصة السابعة',
        startTime: '12:50 م',
        endTime: '01:35 م',
        startMinutes: 12 * 60 + 50,
        endMinutes: 13 * 60 + 35,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة الختامية بالمرحلة المتوسطة قبل الانصراف (01:40 م)',
      },
    ],
  },
  'ثانوي': {
    stage: 'ثانوي',
    title: 'توقيت الدوام المدرسي — المرحلة الثانوية',
    shortTitle: 'الثانوي',
    startLabel: '07:45 ص',
    endLabel: '01:55 م',
    dismissalNote:
      'انصراف المرحلة الثانوية الساعة 01:55 م (ومدارس نظام المقررات من 07:30 ص حتى 02:15 م)',
    periodsCountLabel: '7 حصص دراسية يومياً',
    periodDurationLabel: '45 دقيقة للحصة',
    breaksSummary: 'الفرصة الأولى (15 د) + فرصة الصلاة (10 د)',
    morningLineupLabel: '07:45 – 07:55 ص (لقاء الصباح والطابور)',
    startMinutes: 7 * 60 + 45,
    endMinutes: 13 * 60 + 55,
    schedule: [
      {
        id: 'sec_assembly',
        periodName: 'لقاء الصباح وتحية العلم',
        startTime: '07:45 ص',
        endTime: '07:55 ص',
        startMinutes: 7 * 60 + 45,
        endMinutes: 7 * 60 + 55,
        durationMinutes: 10,
        type: 'assembly',
        description: 'تجمع الصباح، تحية العلم الكويتي، والإذاعة الطلابية (10 دقائق)',
      },
      {
        id: 'sec_1',
        periodName: 'الحصة الأولى',
        startTime: '07:55 ص',
        endTime: '08:40 ص',
        startMinutes: 7 * 60 + 55,
        endMinutes: 8 * 60 + 40,
        durationMinutes: 45,
        type: 'class',
        description: 'بداية الحصص الدراسية للصفوف العاشر والحادي عشر والثاني عشر',
      },
      {
        id: 'sec_2',
        periodName: 'الحصة الثانية',
        startTime: '08:45 ص',
        endTime: '09:30 ص',
        startMinutes: 8 * 60 + 45,
        endMinutes: 9 * 60 + 30,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة التعليمية الثانية وتدريس المواد العلمية والأدبية',
      },
      {
        id: 'sec_break_1',
        periodName: 'الفرصة الأولى',
        startTime: '09:30 ص',
        endTime: '09:45 ص',
        startMinutes: 9 * 60 + 30,
        endMinutes: 9 * 60 + 45,
        durationMinutes: 15,
        type: 'break',
        description: 'استراحة الطلبة وتناول الإفطار ومناوبة الإشراف (15 دقيقة)',
      },
      {
        id: 'sec_3',
        periodName: 'الحصة الثالثة',
        startTime: '09:45 ص',
        endTime: '10:30 ص',
        startMinutes: 9 * 60 + 45,
        endMinutes: 10 * 60 + 30,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة التعليمية الثالثة والمختبرات العملية',
      },
      {
        id: 'sec_4',
        periodName: 'الحصة الرابعة',
        startTime: '10:35 ص',
        endTime: '11:20 ص',
        startMinutes: 10 * 60 + 35,
        endMinutes: 11 * 60 + 20,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة التعليمية الرابعة ومتابعة الخطط الفصلية',
      },
      {
        id: 'sec_5',
        periodName: 'الحصة الخامسة',
        startTime: '11:25 ص',
        endTime: '12:10 م',
        startMinutes: 11 * 60 + 25,
        endMinutes: 12 * 60 + 10,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة التعليمية الخامسة والاختبارات القصيرة',
      },
      {
        id: 'sec_prayer',
        periodName: 'فرصة الصلاة والراحة الثانية',
        startTime: '12:10 م',
        endTime: '12:20 م',
        startMinutes: 12 * 60 + 10,
        endMinutes: 12 * 60 + 20,
        durationMinutes: 10,
        type: 'prayer',
        description: 'أداء صلاة الظهر جماعة في مصلى المدرسة (10 دقائق)',
      },
      {
        id: 'sec_6',
        periodName: 'الحصة السادسة',
        startTime: '12:20 م',
        endTime: '01:05 م',
        startMinutes: 12 * 60 + 20,
        endMinutes: 13 * 60 + 5,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة التعليمية السادسة والمراجعات التخصصية',
      },
      {
        id: 'sec_7',
        periodName: 'الحصة السابعة',
        startTime: '01:10 م',
        endTime: '01:55 م',
        startMinutes: 13 * 60 + 10,
        endMinutes: 13 * 60 + 55,
        durationMinutes: 45,
        type: 'class',
        description: 'الحصة الختامية وانصراف طلبة المرحلة الثانوية الساعة 01:55 م',
      },
    ],
  },
};

export const STAGE_ORDER: SchoolStageType[] = ['رياض أطفال', 'ابتدائي', 'متوسط', 'ثانوي'];

export interface AllStagesSchoolTimetableProps {
  defaultStage?: TimetableTabType;
  defaultExpanded?: boolean;
  selectedStage?: TimetableTabType;
  onChangeStage?: (stage: TimetableTabType) => void;
  onOpenOriginalFlexibleImage?: () => void;
  onOpenPresenceModal?: (
    punchType?: WorkPunchType,
    initialTab?: 'verify' | 'manual' | 'calculator' | 'settings'
  ) => void;
}

export const AllStagesSchoolTimetable: React.FC<AllStagesSchoolTimetableProps> = ({
  defaultStage = 'متوسط',
  defaultExpanded = true,
  selectedStage,
  onChangeStage,
  onOpenOriginalFlexibleImage,
  onOpenPresenceModal,
}) => {
  const [internalStage, setInternalStage] = useState<TimetableTabType>(defaultStage);
  const [compareFocusStage, setCompareFocusStage] = useState<SchoolStageType>('ابتدائي');
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const [showCircularModal, setShowCircularModal] = useState<boolean>(false);
  const [stageArrivals24, setStageArrivals24] = useState<Record<SchoolStageType, string>>({
    'رياض أطفال': '07:15',
    'ابتدائي': '07:15',
    'متوسط': '07:30',
    'ثانوي': '07:45',
  });
  const [stagePermMode, setStagePermMode] = useState<TeacherPermissionMode>('without_permission');
  const [stagePermStart24, setStagePermStart24] = useState<Record<SchoolStageType, string>>({
    'رياض أطفال': '07:30',
    'ابتدائي': '07:30',
    'متوسط': '07:45',
    'ثانوي': '08:00',
  });
  const [currentMinutes, setCurrentMinutes] = useState<number>(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });
  const [reducedPrefs, setReducedPrefs] = useState<StageReducedHoursPreferences>(() =>
    getStageReducedHoursPrefs()
  );

  useEffect(() => {
    setInternalStage(defaultStage);
  }, [defaultStage]);

  useEffect(() => {
    const syncPrefs = () => setReducedPrefs(getStageReducedHoursPrefs());
    window.addEventListener(STAGE_REDUCED_PREFS_EVENT, syncPrefs);
    return () => window.removeEventListener(STAGE_REDUCED_PREFS_EVENT, syncPrefs);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentMinutes(now.getHours() * 60 + now.getMinutes());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const isEligibleExemptionCategory = isEligiblePresenceExemptionReason(reducedPrefs.reason);
  const isGlobalPresenceExempt = isReducedHoursPresenceExempt(
    reducedPrefs.reason,
    reducedPrefs.reductionMinutes,
    reducedPrefs.presenceExemptionEnabled
  );

  const activeStage = selectedStage ?? internalStage;
  const handleSelectStage = (tab: TimetableTabType) => {
    if (tab !== 'compare' && tab !== 'flexible') {
      setCompareFocusStage(tab);
    }
    if (onChangeStage) {
      onChangeStage(tab);
    } else {
      setInternalStage(tab);
    }
  };

  const handlePreviewOfficialImage = () => {
    if (onOpenOriginalFlexibleImage) {
      onOpenOriginalFlexibleImage();
    } else {
      setShowCircularModal(true);
    }
  };

  const stageMeta =
    activeStage !== 'compare' && activeStage !== 'flexible'
      ? ALL_STAGES_TIMETABLES[activeStage]
      : null;

  const calculatorStage: SchoolStageType = stageMeta ? stageMeta.stage : compareFocusStage;

  const activeGraceCalc = calculateStageGraceSchedule({
    stage: calculatorStage,
    arrivalTime24: stageArrivals24[calculatorStage],
    permissionMode: stagePermMode,
    permissionStartTime24: stagePermStart24[calculatorStage],
    reducedHoursReason: reducedPrefs.reason,
    reductionMinutes: reducedPrefs.reductionMinutes,
    presenceExemptionEnabled: reducedPrefs.presenceExemptionEnabled,
  });

  const handleQuickCategorySwitch = (nextReason: ReducedHoursReason) => {
    const eligible = isEligiblePresenceExemptionReason(nextReason);
    const nextPrefs: StageReducedHoursPreferences = {
      stage: calculatorStage,
      reductionMinutes:
        nextReason === 'none'
          ? 0
          : reducedPrefs.reductionMinutes > 0
          ? reducedPrefs.reductionMinutes
          : 120,
      placement: reducedPrefs.placement || 'start',
      reason: nextReason,
      presenceExemptionEnabled: eligible,
    };
    const nextCalc = calculateStageGraceSchedule({
      stage: calculatorStage,
      arrivalTime24: stageArrivals24[calculatorStage],
      permissionMode: stagePermMode,
      permissionStartTime24: stagePermStart24[calculatorStage],
      reducedHoursReason: nextPrefs.reason,
      reductionMinutes: nextPrefs.reductionMinutes,
      presenceExemptionEnabled: nextPrefs.presenceExemptionEnabled,
    });
    const updated = applyPresenceModeAndNotify(nextPrefs, {
      windowRange12Ar: nextCalc.presenceWindow.windowRange12Ar,
      hasMorningPermission: stagePermMode === 'with_permission',
      permissionStart12Ar: formatTimeHHMM12Ar(stagePermStart24[calculatorStage]),
    });
    setReducedPrefs(updated);
  };

  const handleToggleQuickExemption = () => {
    if (!isEligibleExemptionCategory) return;
    const nextEnabled = !reducedPrefs.presenceExemptionEnabled;
    const nextPrefs: StageReducedHoursPreferences = {
      ...reducedPrefs,
      stage: calculatorStage,
      presenceExemptionEnabled: nextEnabled,
    };
    const updated = applyPresenceModeAndNotify(nextPrefs, {
      windowRange12Ar: activeGraceCalc.presenceWindow.windowRange12Ar,
      hasMorningPermission: stagePermMode === 'with_permission',
      permissionStart12Ar: formatTimeHHMM12Ar(stagePermStart24[calculatorStage]),
    });
    setReducedPrefs(updated);
  };

  const activePeriod = stageMeta
    ? stageMeta.schedule.find(
        (p) => currentMinutes >= p.startMinutes && currentMinutes < p.endMinutes
      )
    : undefined;

  const nextPeriod =
    stageMeta && !activePeriod
      ? stageMeta.schedule.find((p) => currentMinutes < p.startMinutes)
      : undefined;

  const isSchoolDayActive = stageMeta
    ? currentMinutes >= stageMeta.startMinutes && currentMinutes <= stageMeta.endMinutes
    : false;

  const getTypeLabel = (type: StagePeriodItem['type']) => {
    switch (type) {
      case 'assembly':
        return 'طابور الصباح';
      case 'class':
        return 'حصة دراسية';
      case 'break':
        return 'فرصة راحة';
      case 'prayer':
        return 'صلاة الظهر';
      case 'activity':
        return 'نشاط تربوي';
      case 'dismissal':
        return 'انصراف';
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden transition-colors">
      {/* Header */}
      <div className="p-4 sm:p-5 bg-slate-900 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium flex-wrap">
              <span>العاصمة</span>
              <span aria-hidden="true">·</span>
              <span>التوقيت المدرسي المعتمد لجميع المراحل والدوام المرن</span>
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white mt-0.5">
              {stageMeta
                ? stageMeta.title
                : activeStage === 'flexible'
                ? 'توقيت الدوام المرن المعتمد (نشرة 55) لجميع العاملين'
                : 'مقارنة تواقيت الدوام المدرسي لجميع المراحل الأربع مع الدوام المرن'}
            </h3>
          </div>
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-2">
          {stageMeta ? (
            <div className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1.5 whitespace-nowrap">
              {activePeriod ? (
                <>
                  <span className="text-emerald-400">الحالية:</span>
                  <span>{activePeriod.periodName}</span>
                </>
              ) : isSchoolDayActive && nextPeriod ? (
                <>
                  <span className="text-cyan-400">التالية:</span>
                  <span>{nextPeriod.periodName}</span>
                  <span className="font-mono tabular-nums text-slate-400">
                    ({nextPeriod.startTime})
                  </span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>خارج أوقات الدوام الرسمي</span>
                </>
              )}
            </div>
          ) : activeStage === 'flexible' ? (
            <div className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300 flex items-center gap-1.5 whitespace-nowrap font-mono tabular-nums">
              <span>07:00 – 08:30 ص · 6:15 س إناث / 6:30 س ذكور</span>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer shrink-0"
            title={isExpanded ? 'طي الجدول' : 'توسيع الجدول'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Interactive 4-Stage Segmented Control + Comparison Mode */}
      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
        <div
          role="tablist"
          aria-label="اختيار المرحلة التعليمية"
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/80 dark:bg-slate-800 overflow-x-auto scrollbar-none max-w-full"
        >
          {STAGE_ORDER.map((stg) => {
            const meta = ALL_STAGES_TIMETABLES[stg];
            const graceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stg];
            const isSelected = activeStage === stg;
            return (
              <button
                key={stg}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleSelectStage(stg)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{meta.shortTitle}</span>
                <span className="text-[10px] font-mono tabular-nums opacity-80">
                  {graceCfg.graceStartBandAr}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            role="tab"
            aria-selected={activeStage === 'flexible'}
            onClick={() => handleSelectStage('flexible')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeStage === 'flexible'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span>الدوام المرن</span>
            <span className="text-[10px] font-mono tabular-nums opacity-80">
              07:00 – 08:30 ص
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeStage === 'compare'}
            onClick={() => handleSelectStage('compare')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              activeStage === 'compare'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>مقارنة المراحل + المرن</span>
          </button>
        </div>

        {activeStage === 'flexible' ? (
          <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2 flex-wrap">
            <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
              نشرة وت / و / 55
            </span>
            <span aria-hidden="true">·</span>
            <span>الحضور المرن: 07:00 – 08:30 ص</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handlePreviewOfficialImage}
              className="px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 hover:border-emerald-500 text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span>معاينة الصورة الرسمية المرفقة</span>
            </button>
          </div>
        )}
      </div>

      {/* Quick Presence Exemption & Reduced Hours Sync Strip (All 4 Stages + Flexible) */}
      <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            {isGlobalPresenceExempt ? (
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <span>حالة بصمة التواجد للمراحل الأربع:</span>
          </span>

          <div
            role="group"
            aria-label="اختيار وضع التخفيف والإعفاء السريع"
            className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          >
            {(
              [
                { id: 'none', label: 'عادي (مطالب)' },
                { id: 'disability', label: 'المعاق نفسه (معفي)' },
                { id: 'caregiver', label: 'مكلف برعاية معاق (معفي)' },
              ] as { id: ReducedHoursReason; label: string }[]
            ).map((opt) => {
              const selected = reducedPrefs.reason === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleQuickCategorySwitch(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selected
                      ? opt.id === 'none'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {isEligibleExemptionCategory ? (
            <button
              type="button"
              onClick={handleToggleQuickExemption}
              aria-pressed={Boolean(reducedPrefs.presenceExemptionEnabled)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                reducedPrefs.presenceExemptionEnabled
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                  : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                {reducedPrefs.presenceExemptionEnabled
                  ? 'الإعفاء مفعّل (زر تبديل سريع)'
                  : 'تم إيقاف الإعفاء (تفعيل)'}
              </span>
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 whitespace-nowrap shrink-0">
              <Lock className="w-3 h-3 shrink-0" />
              <span>الإعفاء مقفل لغير الإعاقة ورعاية المعاق</span>
            </span>
          )}

          {onOpenPresenceModal && (
            <button
              type="button"
              onClick={() => onOpenPresenceModal('presence', 'calculator')}
              className="px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 hover:border-emerald-500 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Calculator className="w-3.5 h-3.5 shrink-0" />
              <span>حاسبة التواجد والإعفاء</span>
            </button>
          )}
        </div>
      </div>

      {/* Official Stage Parameters + Infographic Flexible Grace Strip */}
      {stageMeta && activeGraceCalc && (
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
          {/* Row 1: Official School Stage KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 p-3.5 text-xs">
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  فترة السماح المرن ({STAGE_FLEXIBLE_GRACE_CONFIGS[stageMeta.stage].workDurationLabelAr})
                </span>
                <strong className="text-slate-900 dark:text-white font-mono tabular-nums text-[11.5px] block">
                  {STAGE_FLEXIBLE_GRACE_CONFIGS[stageMeta.stage].graceStartBandAr} · {STAGE_FLEXIBLE_GRACE_CONFIGS[stageMeta.stage].graceEndBandAr}
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <Timer className="w-4 h-4 text-cyan-600 shrink-0" />
              <div className="min-w-0">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  الزمن المعتمد
                </span>
                <strong className="text-slate-900 dark:text-white truncate block">
                  {stageMeta.periodDurationLabel}
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <School className="w-4 h-4 text-indigo-600 shrink-0" />
              <div className="min-w-0">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  الهيكل اليومي
                </span>
                <strong className="text-slate-900 dark:text-white truncate block">
                  {stageMeta.periodsCountLabel}
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
              <div className="min-w-0">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  الفرص والراحة
                </span>
                <strong className="text-slate-900 dark:text-white truncate block">
                  {stageMeta.breaksSummary}
                </strong>
              </div>
            </div>
          </div>

          {/* Row 2: Circular Flexible Grace Window Calculator */}
          <div className="p-3.5 sm:p-4 bg-slate-50/70 dark:bg-slate-900/60 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {activeGraceCalc.graceConfig.orderTitle}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                    · مدة البقاء: {activeGraceCalc.graceConfig.workDurationLabelAr}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  اختر وقت الحضور ضمن فترة السماح أو حدد الاستئذان الصباحي لاحتساب موعد انصرافك المعتمد
                </p>
              </div>

              {/* Permission Mode Toggle */}
              <div
                role="group"
                aria-label="حالة الاستئذان الصباحي"
                className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-xs font-bold shrink-0 self-start lg:self-auto"
              >
                <button
                  type="button"
                  onClick={() => setStagePermMode('without_permission')}
                  aria-pressed={stagePermMode === 'without_permission'}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    stagePermMode === 'without_permission'
                      ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  بدون استئذان
                </button>
                <button
                  type="button"
                  onClick={() => setStagePermMode('with_permission')}
                  aria-pressed={stagePermMode === 'with_permission'}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1 ${
                    stagePermMode === 'with_permission'
                      ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>مع استئذان</span>
                </button>
              </div>
            </div>

            {/* Interactive Time Presets Bar */}
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 ml-1">
                {stagePermMode === 'without_permission'
                  ? 'وقت الحضور ضمن السماح:'
                  : 'وقت الاستئذان الصباحي:'}
              </span>
              {(stagePermMode === 'without_permission'
                ? STAGE_FLEXIBLE_GRACE_CONFIGS[stageMeta.stage].quickPresets24
                : STAGE_PRESENCE_CONFIGS[stageMeta.stage].permissionStartPresets
              ).map((preset24) => {
                const isSelected =
                  stagePermMode === 'without_permission'
                    ? stageArrivals24[stageMeta.stage] === preset24
                    : stagePermStart24[stageMeta.stage] === preset24;
                const isOfficialStart =
                  preset24 === STAGE_PRESENCE_CONFIGS[stageMeta.stage].officialStart24;
                return (
                  <button
                    key={preset24}
                    type="button"
                    onClick={() => {
                      if (stagePermMode === 'without_permission') {
                        setStageArrivals24((prev) => ({ ...prev, [stageMeta.stage]: preset24 }));
                      } else {
                        setStagePermStart24((prev) => ({ ...prev, [stageMeta.stage]: preset24 }));
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono tabular-nums font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? stagePermMode === 'without_permission'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500'
                    }`}
                  >
                    {formatTimeHHMM12Ar(preset24)}
                    {isOfficialStart ? ' · رسمي' : ''}
                  </button>
                );
              })}

              <input
                type="time"
                value={
                  stagePermMode === 'without_permission'
                    ? stageArrivals24[stageMeta.stage]
                    : stagePermStart24[stageMeta.stage]
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  if (stagePermMode === 'without_permission') {
                    setStageArrivals24((prev) => ({ ...prev, [stageMeta.stage]: val }));
                  } else {
                    setStagePermStart24((prev) => ({ ...prev, [stageMeta.stage]: val }));
                  }
                }}
                aria-label="تحديد وقت الحضور أو الاستئذان"
                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            {/* 4-Card Calculated Readout (including Presence Proof +2:01 · 60 min) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  فترة السماح لبداية الدوام
                </span>
                <strong className="text-sm sm:text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 block mt-0.5">
                  {activeGraceCalc.graceConfig.graceStartBandAr}
                </strong>
                <span
                  className={`text-[10.5px] font-medium block mt-0.5 ${
                    activeGraceCalc.graceStatus === 'within_grace'
                      ? 'text-slate-500 dark:text-slate-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  حضورك: {activeGraceCalc.arrivalTime12Ar} · {activeGraceCalc.graceStatusLabelAr}
                </span>
              </div>

              <div
                className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                  activeGraceCalc.isPresenceExempt
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700/70'
                    : 'bg-amber-50/60 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/70'
                }`}
              >
                <div>
                  <span
                    className={`text-[11px] font-bold flex items-center gap-1 ${
                      activeGraceCalc.isPresenceExempt
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {activeGraceCalc.isPresenceExempt ? (
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Fingerprint className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>نافذة بصمة التواجد (+2:01 · 60 د)</span>
                  </span>
                  <strong
                    className={`text-sm sm:text-base font-bold block mt-0.5 ${
                      activeGraceCalc.isPresenceExempt
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'font-mono tabular-nums text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {activeGraceCalc.isPresenceExempt
                      ? 'معفي · غير مطالب ببصمة تواجد ✓'
                      : activeGraceCalc.presenceWindow.windowRange12Ar}
                  </strong>
                  <span className="text-[10px] text-slate-600 dark:text-slate-300 block mt-0.5">
                    {activeGraceCalc.isPresenceExempt
                      ? getReducedHoursPresenceExemptionReasonAr(reducedPrefs.reason)
                      : activeGraceCalc.presenceWindow.exemptionRuleAr}
                  </span>
                </div>
                {onOpenPresenceModal && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onOpenPresenceModal('presence', 'calculator')}
                      className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Calculator className="w-3 h-3 shrink-0" />
                      <span>حاسبة التواجد</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPresenceModal('presence', 'verify')}
                      className="py-1 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10.5px] font-black flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Camera className="w-3 h-3 shrink-0" />
                      <span>كاميرا</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPresenceModal('presence', 'manual')}
                      className="py-1 px-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      يدوي ✍️
                    </button>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  فترة السماح لنهاية الدوام
                </span>
                <strong className="text-sm sm:text-base font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 block mt-0.5">
                  {activeGraceCalc.graceConfig.graceEndBandAr}
                </strong>
                <span className="text-[10.5px] font-mono tabular-nums text-slate-600 dark:text-slate-300 block mt-0.5">
                  انصرافك المحسوب: {activeGraceCalc.departureTime12Ar}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  {stagePermMode === 'with_permission' ? 'بداية الاستئذان الصباحي' : 'الحضور المرجعي للمرحلة'}
                </span>
                <strong className="text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white block mt-0.5">
                  {activeGraceCalc.presenceWindow.referenceStartTime12Ar}
                </strong>
                <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block mt-0.5">
                  {stagePermMode === 'with_permission'
                    ? 'مع استئذان صباحي معتمد'
                    : 'بدون استئذان · دوام المرحلة'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Content Area: Selected Stage Schedule OR Flexible Work Hours OR All-Stages + Flexible Comparison Matrix */}
      {isExpanded && (
        <div className="p-4 sm:p-5 space-y-4">
          {activeStage === 'flexible' ? (
            <div className="space-y-4">
              {/* Quick Reference Strip Linking the 4 School Stages with Flexible Work Hours */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">
                    مقارنة سريعة: مواعيد الدوام المدرسي للمراحل الأربع أمام الدوام المرن (07:00 – 08:30 ص)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectStage('compare')}
                    className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    عرض جدول المقارنة الشامل ←
                  </button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  {STAGE_ORDER.map((stg) => {
                    const m = ALL_STAGES_TIMETABLES[stg];
                    const graceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stg];
                    return (
                      <button
                        key={stg}
                        type="button"
                        onClick={() => handleSelectStage(stg)}
                        className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-right transition-colors cursor-pointer space-y-0.5"
                      >
                        <span className="block text-xs font-bold text-slate-900 dark:text-white">
                          {m.shortTitle}
                        </span>
                        <span className="block text-[11px] font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                          {graceCfg.graceStartBandAr} · {graceCfg.graceEndBandAr}
                        </span>
                        <span className="block text-[10.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          مدة الدوام: {graceCfg.workDurationLabelAr}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <FlexibleWorkHoursTable
                onOpenOriginalImage={onOpenOriginalFlexibleImage}
                onOpenPresenceModal={onOpenPresenceModal}
              />
            </div>
          ) : activeStage === 'compare' ? (
            <div className="space-y-4">
              {/* Digital 4-Stage Official Cards Grid (Extracted from Official Infographic) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {STAGE_ORDER.map((stg, idx) => {
                  const meta = ALL_STAGES_TIMETABLES[stg];
                  const graceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stg];
                  const isFocused = compareFocusStage === stg;
                  const orderLabel =
                    idx === 0 ? 'أولاً' : idx === 1 ? 'ثانياً' : idx === 2 ? 'ثالثاً' : 'رابعاً';

                  return (
                    <div
                      key={stg}
                      role="button"
                      tabIndex={0}
                      onClick={() => setCompareFocusStage(stg)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setCompareFocusStage(stg);
                        }
                      }}
                      className={`p-3.5 rounded-xl border text-right transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                        isFocused
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/25 border-emerald-600 dark:border-emerald-500 ring-1 ring-emerald-500/30'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 block">
                              {orderLabel}
                            </span>
                            <h4 className="text-sm font-black text-slate-900 dark:text-white">
                              {graceCfg.shortTitle}
                            </h4>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {graceCfg.workDurationLabelAr}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                          <div>
                            <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block">
                              بداية الدوام (من — إلى)
                            </span>
                            <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold block mt-0.5">
                              {graceCfg.graceStartBandAr}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block">
                              نهاية الدوام (من — إلى)
                            </span>
                            <strong className="font-mono tabular-nums text-rose-600 dark:text-rose-400 font-bold block mt-0.5">
                              {graceCfg.graceEndBandAr}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={`font-semibold truncate ${
                            isGlobalPresenceExempt
                              ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                              : 'font-mono tabular-nums text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {isGlobalPresenceExempt ? 'التواجد: معفي (غير مطالب) ✓' : `تواجد: ${graceCfg.presenceSpanAr}`}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectStage(stg);
                          }}
                          className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          جدول الحصص ←
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Interactive All-Stages Attendance, Presence Proof & Departure Calculator */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-slate-900 dark:text-white">
                        حاسبة الحضور والانصراف وبصمة التواجد — {activeGraceCalc.graceConfig.shortTitle}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold">
                        · {activeGraceCalc.graceConfig.workDurationLabelAr}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      اضغط على أي بطاقة مرحلة بالأعلى أو بدّل المرحلة أدناه لحساب موعد بصمة التواجد (+2:01 · 60 د) والانصراف
                    </p>
                  </div>

                  {/* Permission Mode Toggle */}
                  <div
                    role="group"
                    aria-label="حالة الاستئذان الصباحي في المقارنة"
                    className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-xs font-bold shrink-0 self-start lg:self-auto"
                  >
                    <button
                      type="button"
                      onClick={() => setStagePermMode('without_permission')}
                      aria-pressed={stagePermMode === 'without_permission'}
                      className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        stagePermMode === 'without_permission'
                          ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      بدون استئذان
                    </button>
                    <button
                      type="button"
                      onClick={() => setStagePermMode('with_permission')}
                      aria-pressed={stagePermMode === 'with_permission'}
                      className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1 ${
                        stagePermMode === 'with_permission'
                          ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>مع استئذان</span>
                    </button>
                  </div>
                </div>

                {/* Stage Switcher + Quick Time Presets */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 ml-1">
                      {stagePermMode === 'without_permission'
                        ? 'وقت الحضور:'
                        : 'بداية الاستئذان الصباحي:'}
                    </span>
                    {(stagePermMode === 'without_permission'
                      ? STAGE_FLEXIBLE_GRACE_CONFIGS[compareFocusStage].quickPresets24
                      : STAGE_PRESENCE_CONFIGS[compareFocusStage].permissionStartPresets
                    ).map((preset24) => {
                      const isSelected =
                        stagePermMode === 'without_permission'
                          ? stageArrivals24[compareFocusStage] === preset24
                          : stagePermStart24[compareFocusStage] === preset24;
                      const isOfficialStart =
                        preset24 === STAGE_PRESENCE_CONFIGS[compareFocusStage].officialStart24;
                      return (
                        <button
                          key={preset24}
                          type="button"
                          onClick={() => {
                            if (stagePermMode === 'without_permission') {
                              setStageArrivals24((prev) => ({
                                ...prev,
                                [compareFocusStage]: preset24,
                              }));
                            } else {
                              setStagePermStart24((prev) => ({
                                ...prev,
                                [compareFocusStage]: preset24,
                              }));
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-mono tabular-nums font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isSelected
                              ? stagePermMode === 'without_permission'
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-amber-600 border-amber-600 text-white'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500'
                          }`}
                        >
                          {formatTimeHHMM12Ar(preset24)}
                          {isOfficialStart ? ' · رسمي' : ''}
                        </button>
                      );
                    })}

                    <input
                      type="time"
                      value={
                        stagePermMode === 'without_permission'
                          ? stageArrivals24[compareFocusStage]
                          : stagePermStart24[compareFocusStage]
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        if (stagePermMode === 'without_permission') {
                          setStageArrivals24((prev) => ({ ...prev, [compareFocusStage]: val }));
                        } else {
                          setStagePermStart24((prev) => ({ ...prev, [compareFocusStage]: val }));
                        }
                      }}
                      aria-label="إدخال وقت الحضور أو الاستئذان في المقارنة"
                      className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>

                {/* 4 KPI Results for Selected Compare Stage */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      حالة الحضور الصباحي
                    </span>
                    <strong className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 block mt-0.5">
                      {activeGraceCalc.arrivalTime12Ar}
                    </strong>
                    <span
                      className={`text-[10.5px] font-medium block mt-0.5 ${
                        activeGraceCalc.graceStatus === 'within_grace'
                          ? 'text-slate-500 dark:text-slate-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {activeGraceCalc.graceStatusLabelAr}
                    </span>
                  </div>

                  <div
                    className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                      activeGraceCalc.isPresenceExempt
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700/70'
                        : 'bg-amber-50/60 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/70'
                    }`}
                  >
                    <div>
                      <span
                        className={`text-[11px] font-bold flex items-center gap-1 ${
                          activeGraceCalc.isPresenceExempt
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {activeGraceCalc.isPresenceExempt ? (
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Fingerprint className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>بصمة التواجد (+2:01 · 60 د)</span>
                      </span>
                      <strong
                        className={`text-sm font-bold block mt-0.5 ${
                          activeGraceCalc.isPresenceExempt
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'font-mono tabular-nums text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {activeGraceCalc.isPresenceExempt
                          ? 'معفي · غير مطالب ببصمة تواجد ✓'
                          : activeGraceCalc.presenceWindow.windowRange12Ar}
                      </strong>
                      <span className="text-[10px] text-slate-600 dark:text-slate-300 block mt-0.5">
                        {activeGraceCalc.isPresenceExempt
                          ? getReducedHoursPresenceExemptionReasonAr(reducedPrefs.reason)
                          : activeGraceCalc.presenceWindow.exemptionRuleAr}
                      </span>
                    </div>
                    {onOpenPresenceModal && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenPresenceModal('presence', 'calculator')}
                          className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Calculator className="w-3 h-3 shrink-0" />
                          <span>حاسبة التواجد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPresenceModal('presence', 'verify')}
                          className="py-1 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10.5px] font-black flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Camera className="w-3 h-3 shrink-0" />
                          <span>كاميرا</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPresenceModal('presence', 'manual')}
                          className="py-1 px-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          يدوي ✍️
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      موعد الانصراف المحسوب
                    </span>
                    <strong className="text-sm font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 block mt-0.5">
                      {activeGraceCalc.departureTime12Ar}
                    </strong>
                    <span className="text-[10.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400 block mt-0.5">
                      نطاق النهاية: {activeGraceCalc.graceConfig.graceEndBandAr}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      مدة البقاء والهيكل اليومي
                    </span>
                    <strong className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white block mt-0.5">
                      {activeGraceCalc.graceConfig.workDurationLabelAr}
                    </strong>
                    <span className="text-[10.5px] text-slate-500 dark:text-slate-400 block mt-0.5">
                      {ALL_STAGES_TIMETABLES[compareFocusStage].periodsCountLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* 4-Stage Official + Infographic Flexible Grace Comparison Matrix */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-right text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 font-bold">
                      <th className="py-3 px-3 whitespace-nowrap">المرحلة / النظام</th>
                      <th className="py-3 px-3 whitespace-nowrap">سماح بداية الدوام</th>
                      <th className="py-3 px-3 whitespace-nowrap">بصمة التواجد (+2:01 · 60 د)</th>
                      <th className="py-3 px-3 whitespace-nowrap">سماح نهاية الدوام</th>
                      <th className="py-3 px-3 whitespace-nowrap">البقاء الفعلي والحصص</th>
                      <th className="py-3 px-3 whitespace-nowrap text-center">التفاصيل</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {STAGE_ORDER.map((stg) => {
                      const meta = ALL_STAGES_TIMETABLES[stg];
                      const graceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stg];
                      const isRowFocused = compareFocusStage === stg;
                      return (
                        <tr
                          key={stg}
                          className={`transition-colors ${
                            isRowFocused
                              ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-3 px-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {meta.shortTitle}
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                            <span className="block">
                              من {graceCfg.graceStartMin12Ar} إلى {graceCfg.graceStartMax12Ar}
                            </span>
                            <span className="block text-[10px] font-normal text-slate-500">
                              طابور رسمي: {meta.startLabel}
                            </span>
                          </td>
                          <td
                            className={`py-3 px-3 font-bold whitespace-nowrap ${
                              isGlobalPresenceExempt
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'font-mono tabular-nums text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {isGlobalPresenceExempt ? (
                              <>
                                <span className="block">معفي · غير مطالب ✓</span>
                                <span className="block text-[10px] font-normal text-slate-500">
                                  تخفيف معاق / رعاية معاق
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="block">{graceCfg.presenceSpanAr}</span>
                                <span className="block text-[10px] font-normal text-slate-500">
                                  60 دقيقة بعد +2:01
                                </span>
                              </>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                            <span className="block">
                              من {graceCfg.graceEndMin12Ar} إلى {graceCfg.graceEndMax12Ar}
                            </span>
                            <span className="block text-[10px] font-normal text-slate-500">
                              رسمي: {meta.endLabel}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-800 dark:text-slate-200 font-medium">
                            {graceCfg.workDurationLabelAr} · {meta.periodsCountLabel}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleSelectStage(stg)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-xs font-semibold text-emerald-700 dark:text-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              عرض الجدول
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                    {/* General Administrative Flexible Work Hours Row */}
                    <tr className="bg-amber-50/60 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/35 transition-colors">
                      <td className="py-3 px-3 font-bold text-amber-900 dark:text-amber-300 whitespace-nowrap">
                        الدوام المرن الإداري (نشرة 55)
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        07:00 – 08:30 ص
                      </td>
                      <td
                        className={`py-3 px-3 font-bold whitespace-nowrap ${
                          isGlobalPresenceExempt
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'font-mono tabular-nums text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {isGlobalPresenceExempt ? 'معفي · غير مطالب ✓' : '09:01 – 11:00 ص'}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                        01:15 – 03:00 م
                      </td>
                      <td className="py-3 px-3 text-slate-800 dark:text-slate-200 font-medium">
                        إناث 6:15 س / ذكور 6:30 س
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleSelectStage('flexible')}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          عرض الدوام المرن
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  ملاحظة: الأوقات المذكورة تطابق النشرة الرسمية المرفقة للدوام المرن للمراحل التعليمية الأربع إلى جانب الدوام الإداري المرن (وت / و / 55).
                </span>
                <button
                  type="button"
                  onClick={handlePreviewOfficialImage}
                  className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  معاينة الصورة الرسمية المرفقة ←
                </button>
              </div>
            </div>
          ) : (
            stageMeta && (
              <>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold bg-slate-50 dark:bg-slate-800/50">
                        <th className="py-2.5 px-3 whitespace-nowrap">الفترة / الحصة</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">التصنيف</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">وقت البداية</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">وقت النهاية</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">المدة</th>
                        <th className="py-2.5 px-3">البيان التربوي</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {stageMeta.schedule.map((item) => {
                        const isActive =
                          currentMinutes >= item.startMinutes &&
                          currentMinutes < item.endMinutes;
                        const isBreakOrPrayer =
                          item.type === 'break' || item.type === 'prayer';
                        const isAssemblyOrDismissal =
                          item.type === 'assembly' || item.type === 'dismissal';

                        let rowBg =
                          'hover:bg-slate-50 dark:hover:bg-slate-800/40';
                        if (isActive) {
                          rowBg =
                            'bg-emerald-50 dark:bg-emerald-950/35';
                        } else if (isBreakOrPrayer) {
                          rowBg =
                            'bg-amber-50/40 dark:bg-amber-950/15';
                        } else if (isAssemblyOrDismissal) {
                          rowBg =
                            'bg-slate-50/70 dark:bg-slate-800/30';
                        }

                        return (
                          <tr key={item.id} className={`transition-colors ${rowBg}`}>
                            <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              <span
                                className={
                                  isActive
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : ''
                                }
                              >
                                {item.periodName}
                              </span>
                              {isActive && (
                                <span className="mr-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  (الآن)
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {getTypeLabel(item.type)}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {item.startTime}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {item.endTime}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {item.durationMinutes} دقيقة
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                              {item.description}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Clean Dismissal Footer Notice */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{stageMeta.dismissalNote}</span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    توقيت العاصمة المعتمد · العاصمة
                  </span>
                </div>
              </>
            )
          )}
        </div>
      )}

      {showCircularModal && (
        <StageFlexibleCircularModal
          highlightedStage={stageMeta?.stage}
          onClose={() => setShowCircularModal(false)}
        />
      )}
    </section>
  );
};
