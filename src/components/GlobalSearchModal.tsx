/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  X,
  Home,
  Fingerprint,
  GraduationCap,
  Clock,
  BookOpen,
  Calendar,
  CheckSquare,
  Award,
  Briefcase,
  Bot,
  FileText,
  MessageSquareText,
  Building2,
  FileBarChart2,
  Bell,
  ShieldCheck,
  Database,
  CornerDownLeft,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { Achievement, Circular, SchoolItem, Task } from '../types.ts';
import { TabType } from './Navigation.tsx';
import { OFFICIAL_LEAVE_TYPES } from '../utils/leaveTypesGuide.ts';
import {
  CAPITAL_DISTRICT_FLOORS,
  getFloorDepartmentsSummary,
} from '../data/capitalDistrictDirectory.ts';

type SearchCategory =
  | 'all'
  | 'sections'
  | 'leaves'
  | 'circulars'
  | 'tasks'
  | 'achievements'
  | 'schools';

interface SearchResultItem {
  id: string;
  category: Exclude<SearchCategory, 'all'>;
  categoryLabel: string;
  title: string;
  subtitle: string;
  meta?: string;
  keywords: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  circulars: Circular[];
  tasks: Task[];
  achievements: Achievement[];
  schools: SchoolItem[];
  canAccessSchoolsDb: boolean;
  onNavigateTab: (tab: TabType) => void;
  onSelectCircular: (circular: Circular) => void;
  onOpenMonthlyReport: () => void;
  onOpenNotifications: () => void;
  onOpenBackup: () => void;
  onOpenSchoolsDirectory: () => void;
  onOpenSchoolsDbModal?: () => void;
}

const normalizeArabic = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .trim();

const CATEGORY_TABS: { id: SearchCategory; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'sections', label: 'الأقسام والأدوات' },
  { id: 'leaves', label: 'الإجازات' },
  { id: 'circulars', label: 'النشرات' },
  { id: 'tasks', label: 'المهام' },
  { id: 'achievements', label: 'الإنجازات' },
  { id: 'schools', label: 'المدارس' },
];

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  circulars,
  tasks,
  achievements,
  schools,
  canAccessSchoolsDb,
  onNavigateTab,
  onSelectCircular,
  onOpenMonthlyReport,
  onOpenNotifications,
  onOpenBackup,
  onOpenSchoolsDirectory,
  onOpenSchoolsDbModal,
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<SearchCategory>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveCategory('all');
    setSelectedIndex(0);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const allItems = useMemo<SearchResultItem[]>(() => {
    const items: SearchResultItem[] = [
      // Sections & Executive Tools
      {
        id: 'tool-monthly-report',
        category: 'sections',
        categoryLabel: 'أداة تنفيذية',
        title: 'التقرير الشهري الشامل',
        subtitle: 'ملخص البصمات والاستئذانات والمهام والإنجازات والتصدير إلى Excel و PDF',
        meta: 'تصدير وطباعة',
        keywords: 'تقرير شهري excel pdf طباعة كشف استئذان حضور إنجازات مهام',
        icon: <FileBarChart2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        onSelect: () => {
          onClose();
          onOpenMonthlyReport();
        },
      },
      {
        id: 'tab-home',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'الرئيسية ولوحة المتابعة',
        subtitle: 'نظرة شاملة على البصمة اليومية والمهام والتنبيهات الحديثة',
        keywords: 'الرئيسية لوحة القيادة home dashboard',
        icon: <Home className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
        onSelect: () => {
          onNavigateTab('home');
          onClose();
        },
      },
      {
        id: 'tab-attendance',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'البصمة والدوام المرن والاستئذانات',
        subtitle: 'تسجيل الحضور والانصراف، إثبات التواجد، وسجل الاستئذانات الشهرية',
        keywords: 'بصمة دوام مرن حضور انصراف تواجد استئذان ديوان الخدمة',
        icon: <Fingerprint className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        onSelect: () => {
          onNavigateTab('attendance');
          onClose();
        },
      },
      {
        id: 'tab-teacher-attendance',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'بصمة المعلمين والمراحل التعليمية',
        subtitle: 'حاسبة دوام المدارس والمراحل وساعات التخفيف والأيام الفعلية',
        keywords: 'معلمين مدارس مراحل رياض أطفال ابتدائي متوسط ثانوي تخفيف',
        icon: <GraduationCap className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
        onSelect: () => {
          onNavigateTab('teacherAttendance');
          onClose();
        },
      },
      {
        id: 'tab-overtime',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'الأعمال الإضافية وقراءة كشوف البصمة',
        subtitle: 'حساب ساعات العمل الإضافي (ساعتان فأكثر) وقراءة كشف الحضور والانصراف',
        keywords: 'أعمال إضافية ساعات عمل إضافي كشف بصمة ساعتين',
        icon: <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
        onSelect: () => {
          onNavigateTab('overtime');
          onClose();
        },
      },
      {
        id: 'tab-leaves',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'دليل الإجازات الرسمية واللوائح',
        subtitle: 'الدليل الكامل لأنواع الإجازات ومددها وضوابطها وحاسبة التواريخ',
        keywords: 'إجازات دورية مرضية طارئة أمومة وضع مرافق حج دراسية خاصة',
        icon: <BookOpen className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
        onSelect: () => {
          onNavigateTab('leaves');
          onClose();
        },
      },
      {
        id: 'tab-calendar',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'الرزنامة والتقويم الدراسي والعطل الرسمية',
        subtitle: 'مواعيد الفصول الدراسية والاختبارات والإجازات الرسمية المعتمدة',
        keywords: 'رزنامة تقويم دراسي عطل رسمية اختبارات فصل دراسي',
        icon: <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
        onSelect: () => {
          onNavigateTab('calendar');
          onClose();
        },
      },
      {
        id: 'tab-tasks',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'المهام اليومية والتكليفات',
        subtitle: 'إدارة المهام الفردية والمهام الفرعية ومواعيد الاستحقاق',
        keywords: 'مهام يومية تكليفات متابعة إنجاز',
        icon: <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        onSelect: () => {
          onNavigateTab('tasks');
          onClose();
        },
      },
      {
        id: 'tab-achievements',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'سجل الإنجازات والشهادات',
        subtitle: 'توثيق الإنجازات الوظيفية وإصدار شهادة التوثيق الرسمية',
        keywords: 'إنجازات شهادة توثيق سجل مهني',
        icon: <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
        onSelect: () => {
          onNavigateTab('achievements');
          onClose();
        },
      },
      {
        id: 'tab-circulars',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'النشرات والقرارات الإدارية',
        subtitle: 'تصفح التعاميم الرسمية ومعاينة ملفات PDF',
        keywords: 'نشرات تعاميم قرارات إدارية pdf',
        icon: <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
        onSelect: () => {
          onNavigateTab('circulars');
          onClose();
        },
      },
      {
        id: 'tab-suggestions',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'الاقتراحات والاستفسارات',
        subtitle: 'إرسال مقترح أو استفسار مع الرد الآلي الفوري ومتابعة الإدارة',
        keywords: 'اقتراحات استفسارات شكاوى دعم فني رد آلي تذاكر',
        icon: <MessageSquareText className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
        onSelect: () => {
          onNavigateTab('suggestions');
          onClose();
        },
      },
      {
        id: 'tab-ai',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'المساعد الذكي التنفيذي',
        subtitle: 'محادثة ذكية للوائح الدوام والإجازات وصياغة الكتب الرسمية',
        keywords: 'مساعد ذكي ذكاء اصطناعي صياغة كتب استشارات',
        icon: <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
        onSelect: () => {
          onNavigateTab('aiAssistant');
          onClose();
        },
      },
      {
        id: 'tab-services',
        category: 'sections',
        categoryLabel: 'قسم رئيسي',
        title: 'الخدمات الإدارية ودليل أقسام العاصمة',
        subtitle: 'دليل أقسام منطقة العاصمة التعليمية (G–14) والنماذج والأدوات والمنصات',
        keywords: 'خدمات إدارية أدوات سريعة دليل أقسام منطقة العاصمة التعليمية أدوار',
        icon: <Briefcase className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
        onSelect: () => {
          onNavigateTab('services');
          onClose();
        },
      },
      {
        id: 'tool-notifications',
        category: 'sections',
        categoryLabel: 'أداة تنفيذية',
        title: 'مركز الإشعارات وتنبيهات المتصفح',
        subtitle: 'عرض التنبيهات المتبادلة وتفعيل إشعارات المتصفح الفورية',
        keywords: 'إشعارات تنبيهات جرس متصفح',
        icon: <Bell className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
        onSelect: () => {
          onClose();
          onOpenNotifications();
        },
      },
      {
        id: 'tool-schools-dir',
        category: 'sections',
        categoryLabel: 'أداة تنفيذية',
        title: 'دليل المدارس الرسمية',
        subtitle: 'استعراض المدارس بحسب المرحلة والمنطقة التعليمية',
        keywords: 'دليل مدارس مناطق مراحل',
        icon: <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
        onSelect: () => {
          onClose();
          onOpenSchoolsDirectory();
        },
      },
      {
        id: 'tool-backup',
        category: 'sections',
        categoryLabel: 'أداة تنفيذية',
        title: 'النسخ الاحتياطي والمزامنة السحابية',
        subtitle: 'استعادة البيانات وتصدير النسخ الاحتياطية الآمنة',
        keywords: 'نسخ احتياطي سحابة مزامنة استعادة',
        icon: <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        onSelect: () => {
          onClose();
          onOpenBackup();
        },
      },
    ];

    if (canAccessSchoolsDb && onOpenSchoolsDbModal) {
      items.push({
        id: 'tool-schools-db',
        category: 'sections',
        categoryLabel: 'صلاحية خاصة',
        title: 'دليل أرقام القواعد المدرسية (DB_No)',
        subtitle: 'البحث بأرقام القواعد المدرسية الرسمية للمدير والمفوضين',
        keywords: 'أرقام القواعد المدرسية db_no قاعدة بيانات مدارس',
        icon: <Database className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
        onSelect: () => {
          onClose();
          onOpenSchoolsDbModal();
        },
      });
    }

    // Capital Educational District Building Floors Directory (G - 14)
    for (const floor of CAPITAL_DISTRICT_FLOORS) {
      items.push({
        id: `capital-dept-${floor.id}`,
        category: 'sections',
        categoryLabel: 'دليل أقسام العاصمة',
        title: getFloorDepartmentsSummary(floor),
        subtitle: `${floor.floorNameAr} · ${floor.summaryAr}`,
        meta: `دور ${floor.floorCode}`,
        keywords: `دليل الاقسام منطقة العاصمة التعليمية ${floor.floorCode} ${floor.floorNameAr} ${floor.keywords}`,
        icon: <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        onSelect: () => {
          onNavigateTab('services');
          onClose();
        },
      });
    }

    // Official Leave Types (17 items)
    for (const leave of OFFICIAL_LEAVE_TYPES) {
      items.push({
        id: `leave-${leave.id}`,
        category: 'leaves',
        categoryLabel: 'دليل الإجازات',
        title: leave.title,
        subtitle: `${leave.durationSummary} · ${leave.salaryLabelAr}`,
        meta: leave.groupLabel,
        keywords: `${leave.title} ${leave.groupLabel} ${leave.durationSummary} ${leave.salaryLabelAr} ${leave.grantNature} ${leave.conditions.join(' ')}`,
        icon: <BookOpen className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
        onSelect: () => {
          onNavigateTab('leaves');
          onClose();
        },
      });
    }

    // Circulars
    for (const circ of circulars) {
      items.push({
        id: `circ-${circ.id}`,
        category: 'circulars',
        categoryLabel: 'نشرة وتعميم',
        title: circ.title,
        subtitle: circ.summary || circ.category || 'نشرة رسمية معتمدة',
        meta: circ.decreeNumber || circ.issueDate,
        keywords: `${circ.title} ${circ.decreeNumber} ${circ.category} ${circ.summary || ''} ${circ.issueDate}`,
        icon: <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
        onSelect: () => {
          onSelectCircular(circ);
          onClose();
        },
      });
    }

    // Tasks
    for (const task of tasks) {
      items.push({
        id: `task-${task.id}`,
        category: 'tasks',
        categoryLabel: 'مهمة يومية',
        title: task.title,
        subtitle: task.description || `الحالة: ${task.status === 'completed' ? 'مكتملة' : 'قيد المتابعة'}`,
        meta: task.dueDate,
        keywords: `${task.title} ${task.description} ${task.category} ${task.priority}`,
        icon: <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        onSelect: () => {
          onNavigateTab('tasks');
          onClose();
        },
      });
    }

    // Achievements
    for (const ach of achievements) {
      items.push({
        id: `ach-${ach.id}`,
        category: 'achievements',
        categoryLabel: 'سجل الإنجازات',
        title: ach.title,
        subtitle: ach.description || ach.category,
        meta: ach.date,
        keywords: `${ach.title} ${ach.description} ${ach.category} ${ach.date}`,
        icon: <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
        onSelect: () => {
          onNavigateTab('achievements');
          onClose();
        },
      });
    }

    // Schools Directory
    for (const school of schools) {
      const dbTag = canAccessSchoolsDb && school.dbNo ? `DB: ${school.dbNo}` : school.stage;
      items.push({
        id: `school-${school.id}`,
        category: 'schools',
        categoryLabel: 'دليل المدارس',
        title: school.name,
        subtitle: `${school.stage} · ${school.district}${school.gender ? ` · ${school.gender}` : ''}`,
        meta: dbTag,
        keywords: `${school.name} ${school.stage} ${school.district} ${school.area || ''} ${canAccessSchoolsDb && school.dbNo ? school.dbNo : ''}`,
        icon: <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
        onSelect: () => {
          onClose();
          if (canAccessSchoolsDb && onOpenSchoolsDbModal && school.dbNo) {
            onOpenSchoolsDbModal();
          } else {
            onOpenSchoolsDirectory();
          }
        },
      });
    }

    return items;
  }, [
    circulars,
    tasks,
    achievements,
    schools,
    canAccessSchoolsDb,
    onNavigateTab,
    onSelectCircular,
    onOpenMonthlyReport,
    onOpenNotifications,
    onOpenBackup,
    onOpenSchoolsDirectory,
    onOpenSchoolsDbModal,
    onClose,
  ]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = normalizeArabic(query);
    const terms = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

    const matched = allItems.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (terms.length === 0) return true;
      const haystack = normalizeArabic(`${item.title} ${item.subtitle} ${item.meta || ''} ${item.keywords}`);
      return terms.every((term) => haystack.includes(term));
    });

    return matched.slice(0, normalizedQuery ? 40 : 18);
  }, [allItems, query, activeCategory]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, activeCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredItems.length > 0 ? (prev - 1 + filteredItems.length) % filteredItems.length : 0
        );
      } else if (e.key === 'Enter' && filteredItems[selectedIndex]) {
        e.preventDefault();
        filteredItems[selectedIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredItems, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-xs flex items-start justify-center pt-10 sm:pt-16 px-3 sm:px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="البحث الشامل السريع"
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث في الأقسام، دليل الإجازات، النشرات، المهام، الإنجازات، أو المدارس..."
            className="flex-1 bg-transparent text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              مسح
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="إغلاق البحث"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Strip */}
        <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/40 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {CATEGORY_TABS.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {filteredItems.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                لا توجد نتائج مطابقة لعبارة البحث
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                جرّب البحث بكلمات أقصر مثل: إجازة، بصمة، تقرير، تعميم، أو اسم مدرسة.
              </p>
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.onSelect}
                  className={`w-full px-4 py-3 text-right flex items-center gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-slate-100 dark:bg-slate-800/90'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                        {item.categoryLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.subtitle}
                    </p>
                  </div>
                  {item.meta && (
                    <span className="hidden sm:inline-block text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                      {item.meta}
                    </span>
                  )}
                  <CornerDownLeft
                    className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                      isSelected ? 'opacity-100 text-slate-600 dark:text-slate-300' : 'opacity-0'
                    }`}
                  />
                </button>
              );
            })
          )}
        </div>

        {/* Keyboard Hints Footer */}
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <ArrowUp className="w-3 h-3" />
              <ArrowDown className="w-3 h-3" />
              <span>للتنقل</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="w-3 h-3" />
              <span>للفتح</span>
            </span>
            <span className="font-mono">Esc للإغلاق</span>
          </div>
          <span className="font-mono tabular-nums">
            {filteredItems.length} نتيجة
          </span>
        </div>
      </div>
    </div>
  );
};
