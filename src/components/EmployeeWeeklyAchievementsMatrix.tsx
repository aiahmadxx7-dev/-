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
  Printer,
  Sparkles,
  BarChart3,
  Calendar,
  CheckCircle2,
  TrendingUp,
  Download,
  Info,
  AlertCircle,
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
import { WeeklyAchievementsPrintModal } from './WeeklyAchievementsPrintModal.tsx';

interface EmployeeWeeklyAchievementsMatrixProps {
  activeUser: UserProfile;
}

// Initial Default Matrix Data for the 6 Core Categories
const DEFAULT_ACHIEVEMENTS_MATRIX: WeeklyAchievementItem[] = [
  {
    id: 'assignments',
    number: 1,
    name: 'التكاليف',
    shortDesc: 'المهام والتكليفات الإدارية والفنية الصادرة والمتابعة',
    counts: { sun: 3, mon: 4, tue: 2, wed: 5, thu: 3 },
    color: 'emerald',
    iconName: 'briefcase',
  },
  {
    id: 'reduced_hours',
    number: 2,
    name: 'تخفيف ساعات العمل',
    shortDesc: 'معاملات تخفيف العمل (المجلس الطبي، ذوي الإعاقة، ورعاية الأمومة)',
    counts: { sun: 2, mon: 1, tue: 3, wed: 2, thu: 1 },
    color: 'teal',
    iconName: 'clock',
  },
  {
    id: 'permissions',
    number: 3,
    name: 'الاستئذانات',
    shortDesc: 'استئذانات العمل الرسمية (صباحية، مسائية، ومهمات خارجية)',
    counts: { sun: 4, mon: 3, tue: 5, wed: 4, thu: 2 },
    color: 'blue',
    iconName: 'file-check',
  },
  {
    id: 'presence_punch',
    number: 4,
    name: 'بصمة تواجد',
    shortDesc: 'توثيق وتدقيق بصمة التواجد وإثبات الحضور والانصراف',
    counts: { sun: 5, mon: 5, tue: 5, wed: 5, thu: 5 },
    color: 'amber',
    iconName: 'fingerprint',
  },
  {
    id: 'teacher_linking',
    number: 5,
    name: 'ربط المعلمين',
    shortDesc: 'ربط المعلمين بالمدارس والمراحل وتوزيع النصاب والحصص',
    counts: { sun: 6, mon: 8, tue: 7, wed: 9, thu: 4 },
    color: 'indigo',
    iconName: 'users',
  },
  {
    id: 'teacher_transfers',
    number: 6,
    name: 'نقل المعلمين',
    shortDesc: 'قرارات وطلبات نقل المعلمين والندب بين المدارس والمناطق',
    counts: { sun: 2, mon: 3, tue: 4, wed: 2, thu: 3 },
    color: 'violet',
    iconName: 'arrow-left-right',
  },
];

export const EmployeeWeeklyAchievementsMatrix: React.FC<EmployeeWeeklyAchievementsMatrixProps> = ({
  activeUser,
}) => {
  const storageKey = `masari_weekly_achievements_${activeUser.id}`;

  const [matrixData, setMatrixData] = useState<WeeklyAchievementItem[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // fallback
    }
    return DEFAULT_ACHIEVEMENTS_MATRIX;
  });

  const [selectedQuickCategory, setSelectedQuickCategory] =
    useState<CoreAchievementCategoryKey>('assignments');
  const [selectedQuickDay, setSelectedQuickDay] = useState<WorkDayKey>('sun');
  const [quickAmount, setQuickAmount] = useState<number>(1);
  const [showChart, setShowChart] = useState<boolean>(true);
  const [justSavedNotification, setJustSavedNotification] = useState<boolean>(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [isConfirmingReset, setIsConfirmingReset] = useState<boolean>(false);
  const [isConfirmingDefault, setIsConfirmingDefault] = useState<boolean>(false);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);
  const [categoryToReset, setCategoryToReset] = useState<CoreAchievementCategoryKey | null>(null);

  // Sync to local storage
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(matrixData));
    } catch (err) {
      console.error('Failed to save weekly achievements:', err);
    }
  }, [matrixData, storageKey]);

  // When switching user, reload their specific matrix data
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        setMatrixData(JSON.parse(saved));
      } else {
        setMatrixData(DEFAULT_ACHIEVEMENTS_MATRIX);
      }
    } catch {
      setMatrixData(DEFAULT_ACHIEVEMENTS_MATRIX);
    }
  }, [activeUser.id, storageKey]);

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
    setResetSuccessMessage('تم تصفير جميع خانات عدد الإنجازات بالمجالات الستة بنجاح (0)');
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

  // Print Weekly Achievement Sheet
  const handlePrint = () => {
    setIsPrintModalOpen(true);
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
      case 'users':
        return <Users className={className} />;
      case 'arrow-left-right':
        return <ArrowLeftRight className={className} />;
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

  // Recharts Data for Daily Breakdown
  const chartData = KUWAIT_WORK_DAYS.map((day) => {
    const entry: Record<string, any> = { day: day.label };
    matrixData.forEach((item) => {
      entry[item.name] = item.counts[day.key] || 0;
    });
    entry['الإجمالي_اليومي'] = getDayTotal(day.key);
    return entry;
  });

  return (
    <section className="rounded-3xl border border-emerald-300/80 dark:border-emerald-800/80 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm space-y-6">
      {/* Section Title & Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900 text-white flex items-center justify-center shadow-md shadow-emerald-950/20 font-bold shrink-0">
            <Sparkles className="w-6 h-6 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                رصد إنجازات الموظف الأسبوعية (الأحد إلى الخميس)
              </h3>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800">
                رسمي 🇰🇼
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              توثيق البنود الستة المعتمدة لموظفي وزارة التربية والمناطق التعليمية
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowChart(!showChart)}
            type="button"
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="إظهار / إخفاء الرسم البياني"
          >
            <BarChart3 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden xs:inline">{showChart ? 'إخفاء الرسم' : 'عرض الرسم'}</span>
          </button>

          <button
            onClick={() => setIsPrintModalOpen(true)}
            type="button"
            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-emerald-950/20 transition-all cursor-pointer"
            title="طباعة كشف الإنجازات الأسبوعي الرسمي (A4)"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>طباعة الكشف الرسمي</span>
          </button>

          <button
            onClick={() => setIsConfirmingDefault(true)}
            type="button"
            className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
            title="استعادة البيانات النموذجية"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ZONE 1: خانات عدد الإنجازات بالمجالات الستة (الإجمالي الأسبوعي) */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-0.5">
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>خانات عدد الإنجازات بالمجالات الستة (الإجمالي الأسبوعي)</span>
              </h4>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                6 مجالات
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              إجمالي معاملات الأسبوع التراكمية لكل بند مع إمكانية التصفير السريع
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 rounded-xl border border-emerald-200 dark:border-emerald-800 font-mono">
              مجموع الإنجاز الكلي: {grandTotal} معاملة
            </span>

            {/* خانة تصفير خانات عدد الإنجازات بالمجالات الستة */}
            <button
              onClick={() => setIsConfirmingReset(true)}
              type="button"
              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
              title="تصفير خانات عدد الإنجازات بالمجالات الستة وإعادتها إلى الصفر (0)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تصفير خانات الإنجازات الستة (0)</span>
            </button>
          </div>
        </div>

        {/* Confirmation Banner for Resetting All 6 Categories */}
        {isConfirmingReset && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-150">
            <div className="flex items-center gap-2.5 text-rose-800 dark:text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="font-bold">
                هل أنت متأكد من تصفير كافة خانات عدد الإنجازات بالمجالات الستة لهذا الأسبوع وإعادتها إلى الصفر (0)؟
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

        {/* 6 Category Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {matrixData.map((item) => {
            const count = getItemTotal(item);
            const styling = getColorClasses(item.color);
            const percentage = grandTotal > 0 ? Math.round((count / grandTotal) * 100) : 0;

            return (
              <div
                key={item.id}
                className={`group relative p-3.5 rounded-2xl ${styling.bg} border ${styling.border} shadow-xs flex flex-col justify-between hover:scale-[1.01] transition-all`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-lg bg-white/80 dark:bg-slate-800/80 flex items-center justify-center text-xs font-bold font-mono text-slate-700 dark:text-slate-300">
                      {item.number}
                    </span>
                    <div className="flex items-center gap-1">
                      {/* Individual reset button per category */}
                      <button
                        type="button"
                        onClick={() => setCategoryToReset(item.id)}
                        className="opacity-70 sm:opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-rose-100 dark:hover:bg-rose-900/50 text-slate-400 hover:text-rose-600 transition-all cursor-pointer"
                        title={`تصفير عدادات ${item.name} فقط (0)`}
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                      <span className={`p-1 rounded-md ${styling.badge}`}>
                        {renderItemIcon(item.iconName, 'w-3.5 h-3.5')}
                      </span>
                    </div>
                  </div>
                  <h5 className="text-xs font-bold text-slate-900 dark:text-white leading-tight mt-1">
                    {item.name}
                  </h5>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-200/50 dark:border-slate-700/50 flex items-baseline justify-between">
                  <span className="text-2xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
                    {count}
                  </span>
                  <span className="text-[10px] font-bold font-mono text-slate-500 dark:text-slate-400">
                    {percentage}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ZONE 2: جدول أيام الأسبوع من الأحد إلى الخميس مع مجموع عدد الإنجاز */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-emerald-600" />
              جدول أيام الأسبوع (من الأحد إلى الخميس) مع مجموع عدد الإنجاز
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              يمكنك زيادة أو إنقاص الأعداد مباشرة عبر أزرار (+ / -) أو كتابة الرقم يدوياً في الخانة
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => setIsPrintModalOpen(true)}
              type="button"
              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="معاينة وطباعة جدول الإنجازات الأسبوعي"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>خيار الطباعة</span>
            </button>
            <button
              onClick={handleClearAll}
              type="button"
              className="px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
              title="تصفير عدادات الأسبوع للبنود الستة"
            >
              <RotateCcw className="w-3 h-3" />
              <span>تصفير عدادات الأسبوع (0)</span>
            </button>
          </div>
        </div>

        {/* The Matrix Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/90 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                <th className="py-3 px-3 sm:px-4 font-bold text-xs min-w-[150px]">
                  بند الإنجاز الوظيفي
                </th>
                {KUWAIT_WORK_DAYS.map((day) => (
                  <th
                    key={day.key}
                    className="py-3 px-2 sm:px-3 text-center font-bold text-xs min-w-[78px]"
                  >
                    <div>{day.label}</div>
                    <span className="text-[9px] font-normal text-slate-400">
                      ({day.shortLabel})
                    </span>
                  </th>
                ))}
                <th className="py-3 px-3 sm:px-4 text-center font-bold text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 min-w-[95px]">
                  مجموع الإنجاز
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
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    {/* Item Name & Number */}
                    <td className="py-2.5 px-3 sm:px-4">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold font-mono flex items-center justify-center shrink-0">
                          {item.number}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                            <span>{item.name}</span>
                          </div>
                          <p className="text-[10px] text-slate-400 leading-tight hidden sm:block max-w-[210px] truncate">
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

                    {/* Row Total (مجموع عدد إنجاز البند) */}
                    <td className="py-2.5 px-3 sm:px-4 text-center bg-emerald-50/50 dark:bg-emerald-950/20">
                      <span className="font-black font-mono text-emerald-700 dark:text-emerald-400 text-sm tabular-nums">
                        {rowTotal}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Table Footer: مجموع الإنجاز الكلي فقط دون مجاميع الأيام */}
            <tfoot>
              <tr className="bg-slate-100/80 dark:bg-slate-800/90 border-t-2 border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-white">
                <td colSpan={6} className="py-3 px-4 text-left text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center justify-end gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    المجموع الكلي للإنجازات:
                  </span>
                </td>

                {/* Grand Total Cell aligned with مجموع الإنجاز column */}
                <td className="py-3 px-3 sm:px-4 text-center bg-emerald-600 text-white">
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
                <Bar dataKey="التكاليف" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="تخفيف ساعات العمل" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="الاستئذانات" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="بصمة تواجد" fill="#d97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ربط المعلمين" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="نقل المعلمين" fill="#7c3aed" radius={[4, 4, 0, 0]} />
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
            يتم تحديث هذا الجدول تلقائياً في ملف الموظف ({activeUser.name}) ويدعم تقارير التقييم السنوي لديوان الخدمة المدنية ووزارة التربية.
          </span>
        </div>
        <span className="text-[10px] font-mono font-bold shrink-0 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
          معتمد 2026
        </span>
      </div>

      {/* Official Weekly Achievements Print Modal */}
      <WeeklyAchievementsPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        activeUser={activeUser}
        matrixData={matrixData}
        grandTotal={grandTotal}
      />
    </section>
  );
};
