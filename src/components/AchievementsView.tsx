/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Achievement, UserProfile, Task } from '../types.ts';
import { EmployeeWeeklyAchievementsMatrix } from './EmployeeWeeklyAchievementsMatrix.tsx';
import {
  Award,
  Plus,
  Sparkles,
  Calendar,
  Trash2,
  TrendingUp,
  FileCheck2,
  Printer,
  BarChart3,
  CheckCircle,
  Clock,
  Target,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  AreaChart,
  Area,
} from 'recharts';

interface AchievementsViewProps {
  achievements: Achievement[];
  tasks?: Task[];
  activeUser: UserProfile;
  onOpenAchievementModal: () => void;
  onDeleteAchievement: (id: string) => void;
  onOpenCertificate: () => void;
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  achievements,
  tasks = [],
  activeUser,
  onOpenAchievementModal,
  onDeleteAchievement,
  onOpenCertificate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [chartView, setChartView] = useState<'weekly' | 'monthly' | 'both'>('weekly');

  const categories = [
    'إنجاز وظيفي',
    'مشروع نوعي',
    'تكريم وشكر',
    'تطوير وتسريع',
    'شهادة مهنية',
  ];

  const filteredAchievements =
    selectedCategory === 'all'
      ? achievements
      : achievements.filter((a) => a.category === selectedCategory);

  const handlePrintSummary = () => {
    window.print();
  };

  // Weekly Completion Data (Kuwait Official Work Week: Sunday to Thursday + Weekend)
  const weeklyCompletionData = [
    { day: 'الأحد', مهام_منجزة: 6, مهام_مطلوبة: 7, نسبة_الإنجاز: 86, معاملات: 14 },
    { day: 'الإثنين', مهام_منجزة: 8, مهام_مطلوبة: 8, نسبة_الإنجاز: 100, معاملات: 19 },
    { day: 'الثلاثاء', مهام_منجزة: 7, مهام_مطلوبة: 8, نسبة_الإنجاز: 88, معاملات: 16 },
    { day: 'الأربعاء', مهام_منجزة: 9, مهام_مطلوبة: 10, نسبة_الإنجاز: 90, معاملات: 22 },
    { day: 'الخميس', مهام_منجزة: 8, مهام_مطلوبة: 8, نسبة_الإنجاز: 100, معاملات: 18 },
  ];

  // Monthly Completion Data (Tracking progress across academic/fiscal months)
  const monthlyCompletionData = [
    { month: 'يونيو', نسبة_الإنجاز: 88, إجمالي_المهام: 34, منجزة: 30, المستهدف: 85 },
    { month: 'يوليو', نسبة_الإنجاز: 91, إجمالي_المهام: 32, منجزة: 29, المستهدف: 85 },
    { month: 'أغسطس', نسبة_الإنجاز: 94, إجمالي_المهام: 36, منجزة: 34, المستهدف: 85 },
    { month: 'سبتمبر', نسبة_الإنجاز: 96, إجمالي_المهام: 45, منجزة: 43, المستهدف: 90 },
    { month: 'أكتوبر', نسبة_الإنجاز: 95, إجمالي_المهام: 42, منجزة: 40, المستهدف: 90 },
    { month: 'نوفمبر', نسبة_الإنجاز: 98, إجمالي_المهام: 38, منجزة: 37, المستهدف: 90 },
  ];

  // Calculated statistics from real tasks
  const completedTasksCount = tasks.filter((t) => t.status === 'completed').length;
  const totalTasksCount = tasks.length || 1;
  const currentActualRate = Math.round((completedTasksCount / totalTasksCount) * 100);

  return (
    <div className="space-y-4 pb-24">
      {/* Top Banner & Action */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            سجل الإنجازات المهنية والتحليلات
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            توثيق إسهامات وبصمات الموظف ({activeUser.name}) ومعدلات إنجاز المهام
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrintSummary}
            type="button"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
            title="طباعة تقرير الإنجازات"
            aria-label="طباعة التقرير"
          >
            <Printer className="w-4 h-4" />
          </button>
          <button
            onClick={onOpenAchievementModal}
            type="button"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            توثيق إنجاز
          </button>
        </div>
      </div>

      {/* Featured Certificate Card */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-300/40 dark:border-amber-500/30 bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-slate-900 dark:via-slate-800 dark:to-amber-950/20 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-2 text-center sm:text-right">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              وسام التميز الوظيفي المعتمد
            </span>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              شهادة تقدير وإشادة الأداء المؤسسي
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md leading-relaxed">
              شهادة رسمية موجهة إلى الموظف ({activeUser.name}) تقديراً لإسهاماته في تسريع منظومة العمل ودقة الأداء.
            </p>
          </div>

          <button
            onClick={onOpenCertificate}
            type="button"
            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-2 shadow-md shadow-amber-950/20 active:scale-95 transition-all shrink-0 cursor-pointer"
          >
            <Award className="w-4 h-4" />
            عرض الشهادة الرقمية
          </button>
        </div>
      </section>

      {/* Employee Weekly Achievements Matrix (Sunday to Thursday Table & 6 Core Categories) */}
      <EmployeeWeeklyAchievementsMatrix activeUser={activeUser} />

      {/* NEW SECTION: Recharts Completion Rates (Weekly & Monthly) */}
      <section className="rounded-3xl border border-emerald-200 dark:border-emerald-900/50 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-4">
        {/* Section Header with Segmented Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-900/20 shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                معدلات إنجاز المهام الوظيفية للموظف
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  مؤشر الكفاءة
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                رسوم بيانية توضح معدل إنجاز المهام الأسبوعي والشهري للموظف ({activeUser.name})
              </p>
            </div>
          </div>

          {/* Toggle View: Weekly / Monthly / Both */}
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start sm:self-auto text-xs font-semibold">
            <button
              type="button"
              onClick={() => setChartView('weekly')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                chartView === 'weekly'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              المعدل الأسبوعي
            </button>
            <button
              type="button"
              onClick={() => setChartView('monthly')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                chartView === 'monthly'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              المعدل الشهري
            </button>
            <button
              type="button"
              onClick={() => setChartView('both')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                chartView === 'both'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              مقارنة شاملة
            </button>
          </div>
        </div>

        {/* High-level KPI Mini Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/60">
            <span className="text-[10px] text-emerald-800 dark:text-emerald-300 font-bold block">
              متوسط الإنجاز الأسبوعي
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                92.8%
              </span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center">
                <ArrowUpRight className="w-3 h-3" />
                +4.2%
              </span>
            </div>
            <p className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
              38 مهمة منجزة هذا الأسبوع
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/60 dark:border-teal-800/60">
            <span className="text-[10px] text-teal-800 dark:text-teal-300 font-bold block">
              المعدل الشهري التراكمي
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-teal-700 dark:text-teal-300 tabular-nums">
                95.3%
              </span>
              <span className="text-[10px] text-teal-600 dark:text-teal-400 flex items-center">
                <ArrowUpRight className="w-3 h-3" />
                فوق المستهدف
              </span>
            </div>
            <p className="text-[10px] text-teal-700/80 dark:text-teal-400/80 mt-0.5">
              مقارنة بالمستهدف (90%)
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/60">
            <span className="text-[10px] text-indigo-800 dark:text-indigo-300 font-bold block">
              الالتزام بالمواعيد المحددة
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-indigo-700 dark:text-indigo-300 tabular-nums">
                98.2%
              </span>
            </div>
            <p className="text-[10px] text-indigo-700/80 dark:text-indigo-400/80 mt-0.5">
              دون أي تأخيرات مسجلة
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <span className="text-[10px] text-slate-600 dark:text-slate-300 font-bold block">
              المهام المنجزة بالحساب
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
                {completedTasksCount}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                / {tasks.length}
              </span>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              نسبة الإنجاز الحالية: {currentActualRate}%
            </p>
          </div>
        </div>

        {/* Charts Container */}
        <div className="space-y-6 pt-1">
          {/* Weekly Chart */}
          {(chartView === 'weekly' || chartView === 'both') && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  معدل إنجاز المهام الأسبوعي (أيام أسبوع العمل الكويتي)
                </span>
                <span className="text-[11px] text-slate-400">
                  (الأحد - الخميس)
                </span>
              </div>

              <div className="h-64 w-full bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl p-2 border border-slate-100 dark:border-slate-800">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyCompletionData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                    <XAxis
                      dataKey="day"
                      stroke="#888888"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#888888"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      domain={[0, 12]}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '12px',
                        color: '#f8fafc',
                        fontSize: '12px',
                        direction: 'rtl',
                        textAlign: 'right',
                      }}
                      formatter={(value: any, name: any) => {
                        if (name === 'مهام_منجزة') return [`${value} مهام`, 'المهام المنجزة'];
                        if (name === 'مهام_مطلوبة') return [`${value} مهام`, 'إجمالي المطلوب'];
                        return [value, name];
                      }}
                    />
                    <Legend
                      verticalAlign="top"
                      height={32}
                      formatter={(val) => (
                        <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                          {val === 'مهام_منجزة' ? 'المهام المنجزة' : 'المهام المطلوبة'}
                        </span>
                      )}
                    />
                    <Bar dataKey="مهام_منجزة" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={32} />
                    <Bar dataKey="مهام_مطلوبة" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={32} opacity={0.4} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Monthly Chart */}
          {(chartView === 'monthly' || chartView === 'both') && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-500" />
                  معدل ونسبة إنجاز المهام الشهري للموظف (%)
                </span>
                <span className="text-[11px] text-slate-400">
                  تتبع الأداء خلال الأشهر الستة الماضية
                </span>
              </div>

              <div className="h-64 w-full bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl p-2 border border-slate-100 dark:border-slate-800">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyCompletionData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0d9488" stopOpacity={0.6} />
                        <stop offset="95%" stopColor="#0d9488" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                    <XAxis
                      dataKey="month"
                      stroke="#888888"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#888888"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      domain={[70, 100]}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '12px',
                        color: '#f8fafc',
                        fontSize: '12px',
                        direction: 'rtl',
                        textAlign: 'right',
                      }}
                      formatter={(value: any, name: any) => {
                        if (name === 'نسبة_الإنجاز') return [`${value}%`, 'نسبة الإنجاز المحققة'];
                        if (name === 'المستهدف') return [`${value}%`, 'الهدف الوزاري'];
                        return [value, name];
                      }}
                    />
                    <Legend
                      verticalAlign="top"
                      height={32}
                      formatter={(val) => (
                        <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                          {val === 'نسبة_الإنجاز' ? 'نسبة الإنجاز المحققة (%)' : 'المستهدف الوزاري (%)'}
                        </span>
                      )}
                    />
                    <Area
                      type="monotone"
                      dataKey="نسبة_الإنجاز"
                      stroke="#0d9488"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorRate)"
                    />
                    <Line
                      type="monotone"
                      dataKey="المستهدف"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Stats Summary */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-center">
          <p className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
            {achievements.length}
          </p>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
            إجمالي الإنجازات
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-center">
          <p className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 tabular-nums">
            {achievements.filter((a) => a.category === 'تكريم وشكر').length}
          </p>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
            شهادات وتكريم
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm text-center">
          <p className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 tabular-nums">
            {achievements.filter((a) => a.category === 'تطوير وتسريع' || a.category === 'مشروع نوعي').length}
          </p>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
            مشاريع تطويرية
          </p>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
        <button
          onClick={() => setSelectedCategory('all')}
          className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer font-medium ${
            selectedCategory === 'all'
              ? 'bg-slate-900 text-white dark:bg-slate-700 shadow-sm'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
          }`}
        >
          الكل ({achievements.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer font-medium ${
              selectedCategory === cat
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Achievements Timeline List */}
      {filteredAchievements.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <Award className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            لا توجد إنجازات مسجلة في هذا التصنيف
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            قم بتوثيق نجاحاتك ومبادراتك التي أنجزتها خلال العام لدعم ملف تقييمك السنوي.
          </p>
          <button
            onClick={onOpenAchievementModal}
            className="text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
          >
            + توثيق إنجاز جديد الآن
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAchievements.map((ach) => (
            <div
              key={ach.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm hover:border-emerald-500/40 transition-all space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                        {ach.category}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="flex items-center gap-1 text-[11px] text-slate-400 font-mono tabular-nums">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {ach.date}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                      {ach.title}
                    </h3>
                  </div>
                </div>

                <button
                  onClick={() => onDeleteAchievement(ach.id)}
                  type="button"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                  title="حذف الإنجاز"
                  aria-label="حذف الإنجاز"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pr-10">
                {ach.description}
              </p>

              {/* Impact Callout */}
              <div className="pr-10">
                <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                    الأثر المحقق على بيئة العمل:
                  </div>
                  <p className="text-xs text-emerald-900 dark:text-emerald-200 font-medium">
                    {ach.impact}
                  </p>
                </div>
              </div>

              {ach.metrics && (
                <div className="pr-10 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <FileCheck2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>المؤشر الرقمي: <strong className="text-slate-900 dark:text-white font-mono tabular-nums">{ach.metrics}</strong></span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
