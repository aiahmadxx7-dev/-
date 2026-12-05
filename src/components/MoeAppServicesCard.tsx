/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Smartphone,
  ExternalLink,
  Mail,
  FileText,
  Users,
  GraduationCap,
  Calendar,
  Check,
  Copy,
  ShieldCheck,
  Clock,
  Award,
  Search,
  BookOpen,
  Building2,
  Pin,
  PinOff,
  Fingerprint,
  FileCheck2,
  Bot,
  Building,
  Stethoscope,
  BadgeDollarSign,
  RotateCcw,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';

export type MoeInternalAction =
  | 'presence'
  | 'circulars'
  | 'schoolsDb'
  | 'leaveForm'
  | 'academicCalendar'
  | 'aiAssistant'
  | 'excellentWorkDays';

export interface MoeAppServicesCardProps {
  className?: string;
  activeUserId?: string;
  externalSearchQuery?: string;
  onOpenPresence?: () => void;
  onNavigateCirculars?: () => void;
  onOpenSchoolsDbModal?: () => void;
  onOpenLeaveForm?: () => void;
  onOpenAiSupport?: () => void;
  onNavigateExcellentWorkDays?: () => void;
}

interface MoeServiceItem {
  id: string;
  title: string;
  desc: string;
  category: 'teacher' | 'admin' | 'student';
  categoryLabel: string;
  metaTag: string;
  url: string;
  portalDomain: string;
  icon: React.ComponentType<{ className?: string }>;
  priority: boolean;
  internalAction?: MoeInternalAction;
  internalActionLabel?: string;
}

const DEFAULT_PINNED_IDS = [
  'work_attendance_record',
  'teacher_record',
  'moe_email',
  'correspondence',
];

const ACADEMIC_CALENDAR_ROWS = [
  {
    phase: 'بداية دوام الهيئات الإدارية والتعليمية',
    stage: 'جميع المراحل التعليمية',
    dateRange: 'سبتمبر — الأسبوع الثاني',
    note: 'استقبال المعلمين وتوزيع الأنصبة والجداول',
  },
  {
    phase: 'اختبارات الفترة الدراسية الأولى',
    stage: 'المتوسط والثانوي',
    dateRange: 'ديسمبر — نهاية الشهر',
    note: 'رصد الدرجات عبر سجل الطالب والمربع الإلكتروني',
  },
  {
    phase: 'إجازة منتصف العام الدراسي',
    stage: 'جميع المراحل التعليمية',
    dateRange: 'يناير — أسبوعان',
    note: 'وفق التقويم السنوي المعتمد للعاصمة',
  },
  {
    phase: 'بداية الفصل الدراسي الثاني',
    stage: 'رياض الأطفال حتى الثانوي',
    dateRange: 'فبراير — الأسبوع الأول',
    note: 'استئناف الدوام الرسمي وتحديث خطط التوجيه',
  },
  {
    phase: 'اختبارات نهاية العام الدراسي والدور الثاني',
    stage: 'الابتدائي والمتوسط والثانوي',
    dateRange: 'مايو — يونيو',
    note: 'اعتماد النتائج والشهادات الإلكترونية الرسمية',
  },
];

export const MoeAppServicesCard: React.FC<MoeAppServicesCardProps> = ({
  className = '',
  activeUserId = 'default',
  externalSearchQuery,
  onOpenPresence,
  onNavigateCirculars,
  onOpenSchoolsDbModal,
  onOpenLeaveForm,
  onOpenAiSupport,
  onNavigateExcellentWorkDays,
}) => {
  const [activeCategory, setActiveCategory] = useState<
    'all' | 'teacher' | 'admin' | 'student' | 'pinned'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [showCalendarPanel, setShowCalendarPanel] = useState(false);
  const isSearchExternallyControlled = externalSearchQuery !== undefined;
  const effectiveSearchQuery = isSearchExternallyControlled
    ? externalSearchQuery
    : searchQuery;

  const storageKey = `injaz_moe_pinned_services_${activeUserId}`;

  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string');
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PINNED_IDS;
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setPinnedIds(parsed.filter((id): id is string => typeof id === 'string'));
          return;
        }
      }
      setPinnedIds(DEFAULT_PINNED_IDS);
    } catch {
      setPinnedIds(DEFAULT_PINNED_IDS);
    }
  }, [storageKey]);

  const togglePinService = (id: string) => {
    setPinnedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const moeOfficialUrl = 'https://www.moe.edu.kw';

  const handleCopyLink = (url: string, id: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(url).catch(() => undefined);
      }
    } catch {
      // ignore clipboard errors
    }
    setCopiedUrl(id);
    setTimeout(() => setCopiedUrl(null), 2200);
  };

  const moeServices: MoeServiceItem[] = useMemo(
    () => [
      {
        id: 'work_attendance_record',
        title: 'سجل البصمة والدوام الرسمي (الحضور والانصراف · CSC)',
        desc: 'متابعة بصمات الحضور الصباحي والانصراف، ومواعيد الدوام المرن المعتمدة عبر النظم المتكاملة.',
        category: 'teacher',
        categoryLabel: 'خدمات المعلم والدوام',
        metaTag: 'الدوام الرسمي · أولوية',
        url: 'https://portal.csc.gov.kw',
        portalDomain: 'portal.csc.gov.kw',
        icon: Fingerprint,
        priority: true,
        internalAction: 'presence',
        internalActionLabel: 'تسجيل ومراجعة البصمة',
      },
      {
        id: 'school_transfers',
        title: 'بوابة النقل الداخلي والخارجي والندب',
        desc: 'تقديم ومتابعة طلبات النقل بين المدارس والمناطق التعليمية وإصدار نماذج الاستئذان والتكليف.',
        category: 'teacher',
        categoryLabel: 'خدمات المعلم والدوام',
        metaTag: 'النقل والندب · أولوية',
        url: 'https://www.moe.edu.kw',
        portalDomain: 'moe.edu.kw',
        icon: Building2,
        priority: true,
        internalAction: 'leaveForm',
        internalActionLabel: 'إعداد نموذج طلب',
      },
      {
        id: 'promotions',
        title: 'بوابة الترقيات والوظائف الإشرافية',
        desc: 'متابعة الترشح والاختبارات والمقابلات للوظائف الإشرافية (رئيس قسم، موجه فني، مدير مساعد، مدير).',
        category: 'teacher',
        categoryLabel: 'خدمات المعلم والدوام',
        metaTag: 'التطوير الإشرافي · أولوية',
        url: 'https://www.moe.edu.kw',
        portalDomain: 'moe.edu.kw',
        icon: Award,
        priority: true,
        internalAction: 'aiAssistant',
        internalActionLabel: 'استشارة المساعد الذكي',
      },
      {
        id: 'moe_email',
        title: 'البريد الوزاري ومنصة Teams (Office 365)',
        desc: 'الدخول المباشر لحساب الموظف والمعلم الوزاري (@moe.edu.kw) لإدارة المراسلات والفصول الافتراضية.',
        category: 'teacher',
        categoryLabel: 'خدمات المعلم والدوام',
        metaTag: 'Microsoft 365',
        url: 'https://outlook.office.com',
        portalDomain: 'outlook.office.com',
        icon: Mail,
        priority: false,
      },
      {
        id: 'excellent_service_payroll',
        title: 'الأعمال الممتازة وكشوف الرواتب والبدلات',
        desc: 'الاستعلام عن مكافأة الأعمال الممتازة والأيام الفعلية المطلوبة (128/131/141/144) عبر الخدمة المدنية.',
        category: 'teacher',
        categoryLabel: 'خدمات المعلم والدوام',
        metaTag: 'الشؤون المالية · CSC',
        url: 'https://portal.csc.gov.kw',
        portalDomain: 'portal.csc.gov.kw',
        icon: BadgeDollarSign,
        priority: false,
        internalAction: 'excellentWorkDays',
        internalActionLabel: 'حاسبة الأعمال الممتازة',
      },
      {
        id: 'medical_council_leave',
        title: 'خدمات المجلس الطبي وتخفيف العمل والإجازات',
        desc: 'إجراءات الإجازات المرضية والطبية الدورية ومواعيد اللجان الطبية وإعداد مسودة الطلب الإداري.',
        category: 'teacher',
        categoryLabel: 'خدمات المعلم والدوام',
        metaTag: 'الإجازات والمجلس الطبي',
        url: 'https://portal.csc.gov.kw',
        portalDomain: 'portal.csc.gov.kw',
        icon: Stethoscope,
        priority: false,
        internalAction: 'leaveForm',
        internalActionLabel: 'تعبئة طلب إجازة',
      },
      {
        id: 'correspondence',
        title: 'نظام التراسل الإلكتروني والقرارات الوزارية',
        desc: 'استعراض النشرات والتعاميم الرسمية والقرارات المنظمة للدوام والعمل الإداري الصادرة من الوزارة.',
        category: 'admin',
        categoryLabel: 'الشؤون الإدارية',
        metaTag: 'القرارات والتعاميم · أولوية',
        url: 'https://www.moe.edu.kw',
        portalDomain: 'moe.edu.kw',
        icon: FileText,
        priority: true,
        internalAction: 'circulars',
        internalActionLabel: 'استعراض النشرات المعتمدة',
      },
      {
        id: 'academic_calendar',
        title: 'التقويم الدراسي الرسمي للوزارة',
        desc: 'عرض الرزنامة السنوية المعتمدة بالعاصمة: بدء الدوام، فترات الاختبارات، والإجازات الرسمية.',
        category: 'admin',
        categoryLabel: 'الشؤون الإدارية',
        metaTag: 'أداة تفاعلية · الرزنامة',
        url: 'https://www.moe.edu.kw',
        portalDomain: 'moe.edu.kw',
        icon: Clock,
        priority: true,
        internalAction: 'academicCalendar',
        internalActionLabel: showCalendarPanel
          ? 'إخفاء التقويم الدراسي'
          : 'عرض التقويم التفاعلي',
      },
      {
        id: 'meta_appointments',
        title: 'حجز مواعيد المراجعين (منصة متى · هويتي)',
        desc: 'حجز مواعيد مراجعة ديوان عام الوزارة والمناطق التعليمية وتفعيل المصادقة عبر تطبيق هويتي.',
        category: 'admin',
        categoryLabel: 'الشؤون الإدارية',
        metaTag: 'منصة متى المركزية',
        url: 'https://meta.e.gov.kw',
        portalDomain: 'meta.e.gov.kw',
        icon: Calendar,
        priority: false,
      },
      ...(onOpenSchoolsDbModal
        ? [
            {
              id: 'schools_db_directory',
              title: 'دليل المدارس وأرقام القواعد الرسمية (DB_No)',
              desc: 'البحث الفوري عن مدارس الكويت بمراحلها وأرقام القواعد المعتمدة لتوثيق المعاملات والزيارات (للمدير والمفوضين فقط).',
              category: 'admin' as const,
              categoryLabel: 'الشؤون الإدارية',
              metaTag: 'قاعدة المدارس',
              url: 'https://www.moe.edu.kw',
              portalDomain: 'moe.edu.kw',
              icon: Building,
              priority: false,
              internalAction: 'schoolsDb' as const,
              internalActionLabel: 'فتح أرقام القواعد',
            },
          ]
        : []),
      {
        id: 'student_grades',
        title: 'بوابة المربع الإلكتروني ونتائج الطلبة',
        desc: 'الاستعلام عن نتائج امتحانات الفترات الدراسية، أرقام الجلوس للثانوية العامة، وشهادات النقل.',
        category: 'student',
        categoryLabel: 'الطلبة وأولياء الأمور',
        metaTag: 'النتائج والشهادات',
        url: 'https://www.moe.edu.kw',
        portalDomain: 'moe.edu.kw',
        icon: GraduationCap,
        priority: false,
      },
      {
        id: 'curriculum',
        title: 'المكتبة الرقمية وبوابة المناهج التفاعلية',
        desc: 'تصفح وتحميل الكتب الدراسية الرقمية وأدلة المعلم وبنوك الأسئلة المعتمدة لجميع الصفوف.',
        category: 'student',
        categoryLabel: 'الطلبة وأولياء الأمور',
        metaTag: 'المناهج والكتب',
        url: 'https://www.moe.edu.kw',
        portalDomain: 'moe.edu.kw',
        icon: BookOpen,
        priority: false,
      },
      {
        id: 'parents_portal',
        title: 'بوابة ولي الأمر والتسجيل ومتابعة الغياب',
        desc: 'متابعة حضور وغياب الأبناء، تسجيل المستجدين (رياض الأطفال والابتدائي)، وإدارة حسابات الطلبة.',
        category: 'student',
        categoryLabel: 'الطلبة وأولياء الأمور',
        metaTag: 'خدمات ولي الأمر',
        url: 'https://www.moe.edu.kw',
        portalDomain: 'moe.edu.kw',
        icon: ShieldCheck,
        priority: false,
      },
    ],
    [showCalendarPanel, onOpenSchoolsDbModal]
  );

  const runInternalAction = (svc: MoeServiceItem) => {
    switch (svc.internalAction) {
      case 'presence':
        onOpenPresence?.();
        return;
      case 'circulars':
        onNavigateCirculars?.();
        return;
      case 'schoolsDb':
        onOpenSchoolsDbModal?.();
        return;
      case 'leaveForm':
        onOpenLeaveForm?.();
        return;
      case 'aiAssistant':
        onOpenAiSupport?.();
        return;
      case 'excellentWorkDays':
        onNavigateExcellentWorkDays?.();
        return;
      case 'academicCalendar':
        setShowCalendarPanel((prev) => !prev);
        return;
      default:
        return;
    }
  };

  const canRunInternalAction = (action?: MoeInternalAction): boolean => {
    if (!action) return false;
    if (action === 'academicCalendar') return true;
    if (action === 'presence') return Boolean(onOpenPresence);
    if (action === 'circulars') return Boolean(onNavigateCirculars);
    if (action === 'schoolsDb') return Boolean(onOpenSchoolsDbModal);
    if (action === 'leaveForm') return Boolean(onOpenLeaveForm);
    if (action === 'aiAssistant') return Boolean(onOpenAiSupport);
    if (action === 'excellentWorkDays') return Boolean(onNavigateExcellentWorkDays);
    return false;
  };

  const pinnedServices = useMemo(
    () => moeServices.filter((svc) => pinnedIds.includes(svc.id)),
    [moeServices, pinnedIds]
  );

  const categoryCounts = useMemo(
    () => ({
      all: moeServices.length,
      teacher: moeServices.filter((s) => s.category === 'teacher').length,
      admin: moeServices.filter((s) => s.category === 'admin').length,
      student: moeServices.filter((s) => s.category === 'student').length,
      pinned: pinnedServices.length,
    }),
    [moeServices, pinnedServices.length]
  );

  const filteredServices = useMemo(() => {
    const q = effectiveSearchQuery.trim().toLowerCase();
    return moeServices
      .filter((svc) => {
        const matchCategory =
          activeCategory === 'all'
            ? true
            : activeCategory === 'pinned'
            ? pinnedIds.includes(svc.id)
            : svc.category === activeCategory;
        const matchSearch =
          !q ||
          svc.title.toLowerCase().includes(q) ||
          svc.desc.toLowerCase().includes(q) ||
          svc.metaTag.toLowerCase().includes(q) ||
          svc.portalDomain.toLowerCase().includes(q);
        return matchCategory && matchSearch;
      })
      .sort((a, b) => Number(b.priority) - Number(a.priority));
  }, [moeServices, activeCategory, pinnedIds, effectiveSearchQuery]);

  return (
    <section
      id="moe-app-services-section"
      className={`rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors ${className}`}
    >
      {/* Clean Executive Light/Dark Adaptive Header */}
      <div className="px-4 sm:px-6 py-5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0">
              <img
                src="/assets/aistudio/______________50906eb8.jpeg"
                alt="شعار العاصمة"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover block"
              />
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                  العاصمة · منظومة إنجاز
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {moeServices.length} خدمة وأداة مرجعية
                </span>
              </div>

              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                دليل الروابط والخدمات السريعة — العاصمة
              </h3>

              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                أداة تنظيمية مستقلة تجمع الأدوات الداخلية لحساب الدوام والنماذج مع روابط مرجعية سريعة للبوابات الإلكترونية العامة، ولا تمثل جهة حكومية رسمية.
              </p>
            </div>
          </div>

          {/* Independent Reference Portal Link */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={moeOfficialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="فتح البوابة الإلكترونية الخارجية"
            >
              <span>زيارة البوابة الخارجية</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Quick Pinned Favorites Strip */}
      <div className="px-4 sm:px-6 py-3 bg-emerald-50/50 dark:bg-emerald-950/20 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 shrink-0">
          <Pin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>المفضلة السريعة</span>
          <span className="text-slate-400 font-normal tabular-nums">
            ({pinnedServices.length})
          </span>
        </div>

        {pinnedServices.length > 0 ? (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {pinnedServices.map((svc) => {
              const IconComp = svc.icon;
              const useInternal = canRunInternalAction(svc.internalAction);
              return useInternal ? (
                <button
                  key={`pin-${svc.id}`}
                  type="button"
                  onClick={() => runInternalAction(svc)}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <IconComp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{svc.title.split('(')[0].trim()}</span>
                </button>
              ) : (
                <a
                  key={`pin-${svc.id}`}
                  href={svc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <IconComp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{svc.title.split('(')[0].trim()}</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            اضغط على أيقونة التثبيت في أي بطاقة لإضافتها إلى شريط الوصول السريع.
          </p>
        )}
      </div>

      {/* Category Filter Tabs & Search Bar */}
      <div className="p-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 overflow-x-auto scrollbar-none">
          {[
            { id: 'all', label: `الكل (${categoryCounts.all})` },
            {
              id: 'teacher',
              label: `المعلم والدوام (${categoryCounts.teacher})`,
            },
            {
              id: 'admin',
              label: `الشؤون الإدارية (${categoryCounts.admin})`,
            },
            {
              id: 'student',
              label: `الطلبة وأولياء الأمور (${categoryCounts.student})`,
            },
            { id: 'pinned', label: `المثبتة (${categoryCounts.pinned})` },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id as typeof activeCategory)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                activeCategory === cat.id
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCalendarPanel((prev) => !prev)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              showCalendarPanel
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>التقويم الدراسي</span>
            {showCalendarPanel ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {!isSearchExternallyControlled && (
            <div className="relative min-w-[200px] flex-1 md:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث في خدمات الوزارة..."
                className="w-full pl-3 pr-9 py-2 text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          )}
        </div>
      </div>

      {/* Expandable Interactive Kuwait Academic Calendar Table */}
      {showCalendarPanel && (
        <div className="p-4 sm:px-6 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                محطات التقويم الدراسي الرسمي — العاصمة
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                جدول مرجعي سريع لمواعيد الدوام والاختبارات والإجازات لجميع المراحل الدراسية بالعاصمة.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCalendarPanel(false)}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer whitespace-nowrap shrink-0"
            >
              إغلاق الجدول
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-bold">المحطة الدراسية</th>
                  <th className="py-2.5 px-3 font-bold">المرحلة المشمولة</th>
                  <th className="py-2.5 px-3 font-bold">التوقيت المعتمد</th>
                  <th className="py-2.5 px-3 font-bold">الإجراء المرتبط</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {ACADEMIC_CALENDAR_ROWS.map((row) => (
                  <tr
                    key={row.phase}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                      {row.phase}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                      {row.stage}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      {row.dateRange}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">
                      {row.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Services Grid or Clean Empty State */}
      {filteredServices.length === 0 ? (
        <div className="p-8 text-center space-y-3">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
            لا توجد خدمات مطابقة لعوامل البحث والتصفية الحالية
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            يمكنك إعادة ضبط الفلاتر لعرض جميع خدمات المعلمين والإداريين والطلبة.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('all');
              setSearchQuery('');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>عرض جميع الخدمات</span>
          </button>
        </div>
      ) : (
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredServices.map((svc) => {
            const IconComp = svc.icon;
            const isPinned = pinnedIds.includes(svc.id);
            const hasInternal = canRunInternalAction(svc.internalAction);

            return (
              <div
                key={svc.id}
                className={`p-4 rounded-2xl border transition-colors flex flex-col justify-between gap-3 ${
                  svc.priority
                    ? 'bg-emerald-50/35 dark:bg-emerald-950/15 border-emerald-200 dark:border-emerald-900/60 hover:border-emerald-500'
                    : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-emerald-500'
                }`}
              >
                <div className="space-y-2">
                  {/* Top row: Icon + quiet typographic metadata + pin toggle */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          svc.priority
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <IconComp className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          <span
                            className={
                              svc.priority
                                ? 'font-bold text-emerald-700 dark:text-emerald-400'
                                : 'font-medium'
                            }
                          >
                            {svc.metaTag}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[10px] truncate">
                            {svc.portalDomain}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => togglePinService(svc.id)}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                        isPinned
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                      title={
                        isPinned
                          ? 'إزالة من المفضلة السريعة'
                          : 'تثبيت في المفضلة السريعة'
                      }
                      aria-label={
                        isPinned
                          ? 'إزالة من المفضلة السريعة'
                          : 'تثبيت في المفضلة السريعة'
                      }
                    >
                      {isPinned ? (
                        <PinOff className="w-3.5 h-3.5" />
                      ) : (
                        <Pin className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {svc.title}
                  </h4>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {svc.desc}
                  </p>
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyLink(svc.url, svc.id)}
                      className="text-[11px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      title="نسخ الرابط الرسمي"
                    >
                      {copiedUrl === svc.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedUrl === svc.id ? 'تم النسخ' : 'نسخ الرابط'}</span>
                    </button>

                    <a
                      href={svc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>البوابة</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  {hasInternal ? (
                    <button
                      type="button"
                      onClick={() => runInternalAction(svc)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {svc.internalActionLabel}
                    </button>
                  ) : (
                    <a
                      href={svc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>دخول الخدمة</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Unified Sign-On Info Bar */}
      <div className="px-4 sm:px-6 py-3.5 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-right">
          <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="text-xs">
            <p className="font-bold text-slate-900 dark:text-white">
              بوابة الدخول الموحد · المصادقة عبر «هويتي» والرقم المدني
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              روابط رسمية محدثة متوافقة مع حسابات المعلمين والإداريين والطلبة في العاصمة.
            </p>
          </div>
        </div>

        <a
          href={moeOfficialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>زيارة moe.edu.kw</span>
        </a>
      </div>
    </section>
  );
};
