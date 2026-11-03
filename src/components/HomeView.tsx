/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { UserProfile, Task, Achievement, Circular, KuwaitPrayerTimeItem } from '../types.ts';
import { TabType } from './Navigation.tsx';
import {
  CheckCircle2,
  Clock,
  Award,
  FileText,
  Plus,
  ChevronLeft,
  Calendar,
  Sparkles,
  Shield,
  Crown,
  Briefcase,
} from 'lucide-react';
import { getKuwaitHijriDate, getKuwaitGregorianDate } from '../utils/prayerTimes.ts';
import { isUserAdmin } from '../utils/storage.ts';
import { WeatherWidget } from './WeatherWidget.tsx';

interface HomeViewProps {
  activeUser: UserProfile;
  tasks: Task[];
  achievements: Achievement[];
  circulars: Circular[];
  prayerTimes: KuwaitPrayerTimeItem[];
  nextPrayer: KuwaitPrayerTimeItem;
  timeToNext: string;
  onNavigate: (tab: TabType) => void;
  onOpenTaskModal: () => void;
  onOpenCircularModal: () => void;
  onToggleTaskStatus?: (taskId: string) => void;
  onSelectCircular: (circular: Circular) => void;
  onOpenCertificate: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  activeUser,
  tasks,
  achievements,
  circulars,
  prayerTimes,
  nextPrayer,
  timeToNext,
  onNavigate,
  onOpenTaskModal,
  onOpenCircularModal,
  onToggleTaskStatus,
  onSelectCircular,
  onOpenCertificate,
}) => {
  const today = new Date();
  const hijriDate = getKuwaitHijriDate(today);
  const gregorianDate = getKuwaitGregorianDate(today);

  // Statistics
  const pendingTasks = tasks.filter((t) => t.status !== 'completed');
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const completionRate =
    tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0;

  // Latest circulars
  const latestCirculars = circulars.slice(0, 3);

  return (
    <div className="space-y-5 pb-24">
      {/* Hero Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-900 text-white shadow-xl">
        <img
          src="/src/assets/images/kuwait_workplace_banner_1793636435056.jpg"
          alt="مكتب العمل الحديث في الكويت"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
          referrerPolicy="no-referrer"
        />
        <div className="relative p-5 sm:p-6 z-10 space-y-3">
          <div className="flex items-center justify-between text-xs text-emerald-300 font-medium">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              {gregorianDate}
            </span>
            <span className="text-slate-300">{hijriDate}</span>
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                طاب يومك، {activeUser.name}
              </h2>
              {isUserAdmin(activeUser) ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-xs shadow-md">
                  <Crown className="w-3.5 h-3.5" />
                  مدير النظام (Admin)
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/20 text-white font-medium text-xs backdrop-blur-xs">
                  حساب موظف
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl line-clamp-1">
              {activeUser.jobTitle} · {activeUser.department}
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-2">
            <button
              onClick={onOpenTaskModal}
              type="button"
              className="px-4 py-2 rounded-xl theme-brand-btn font-medium text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إضافة مهمة جديدة
            </button>
            <button
              onClick={onOpenCertificate}
              type="button"
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs flex items-center gap-1.5 backdrop-blur-sm border border-white/20 active:scale-95 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              شهادة الإنجاز والتميز
            </button>
          </div>
        </div>
      </section>

      {/* Kuwait Prayer Widget */}
      <section className="rounded-2xl pro-card bg-white dark:bg-slate-900 p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm transition-colors">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                مواقيت الصلاة في دولة الكويت
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                الأذان القادم: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{nextPrayer.nameAr}</span> ({nextPrayer.timeStr})
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('prayer')}
            type="button"
            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-medium flex items-center gap-0.5 cursor-pointer"
          >
            الجدول الكامل
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 6 Prayers Bar */}
        <div className="grid grid-cols-6 gap-1.5 pt-1">
          {prayerTimes.map((item) => (
            <div
              key={item.id}
              className={`p-2 rounded-xl text-center border transition-all ${
                item.isNext
                  ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-500 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20'
                  : item.isPassed
                  ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              <p className="text-[11px] font-bold">{item.nameAr}</p>
              <p className="text-[10px] font-mono mt-0.5 tabular-nums font-medium">
                {item.timeStr.replace(' ص', '').replace(' م', '')}
              </p>
              <span className="text-[9px] text-slate-400 block -mt-0.5">
                {item.timeStr.includes('م') ? 'م' : 'ص'}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 px-3 py-1.5 rounded-lg">
          <span>الوقت المتبقي للأذان:</span>
          <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
            {timeToNext}
          </span>
        </div>
      </section>

      {/* Kuwait Weather Widget */}
      <WeatherWidget />

      {/* Overview Metrics Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div
          onClick={() => onNavigate('tasks')}
          className="p-4 rounded-2xl pro-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>المهام المعلقة</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-2 tabular-nums">
            {pendingTasks.length}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">من أصل {tasks.length} مهمة</p>
        </div>

        <div
          onClick={() => onNavigate('tasks')}
          className="p-4 rounded-2xl pro-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>نسبة الإنجاز</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold font-mono theme-brand-text mt-2 tabular-nums">
            {completionRate}%
          </p>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="theme-brand-btn h-full rounded-full transition-all duration-500"
              style={{ width: `${completionRate}%` }}
            />
          </div>
        </div>

        <div
          onClick={() => onNavigate('achievements')}
          className="p-4 rounded-2xl pro-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>سجل الإنجازات</span>
            <Award className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-2 tabular-nums">
            {achievements.length}
          </p>
          <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-0.5 font-medium">
            إنجازات موثقة
          </p>
        </div>

        <div
          onClick={() => onNavigate('circulars')}
          className="p-4 rounded-2xl pro-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer hover:border-slate-400 dark:hover:border-slate-600 transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>نشرات وقرارات</span>
            <FileText className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-2 tabular-nums">
            {circulars.length}
          </p>
          <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-0.5 font-medium">
            تعاميم رسمية
          </p>
        </div>
      </section>

      {/* Quick Services Bar */}
      <section
        onClick={() => onNavigate('services')}
        className="p-3.5 sm:p-4 rounded-2xl theme-brand-gradient text-white shadow-md flex items-center justify-between gap-3 cursor-pointer hover:shadow-lg hover:scale-[1.005] transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center text-emerald-300 shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-xs sm:text-sm">خانة خدمات الموظف والمعلم</span>
              <span className="text-[10px] bg-emerald-500/30 text-emerald-200 px-2 py-0.2 rounded-full border border-emerald-400/20 font-bold">
                جديد
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/80 mt-0.5 line-clamp-1">
              نماذج الاستئذان والإجازات، حاسبة الأنصبة، منصات سهل والخدمة المدنية، ودليل مدارس الكويت
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 text-xs font-bold text-emerald-200 shrink-0">
          <span>فتح الخدمات</span>
          <ChevronLeft className="w-4 h-4" />
        </div>
      </section>

      {/* Official Circulars / Decisions Highlights */}
      <section className="rounded-2xl pro-card bg-white dark:bg-slate-900 p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              أحدث النشرات والقرارات الإدارية
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              اضغط على صورة أي قرار لمعاينته بالحجم الكامل
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isUserAdmin(activeUser) && (
              <button
                onClick={onOpenCircularModal}
                type="button"
                className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-bold flex items-center gap-0.5 cursor-pointer"
              >
                + إضافة نشرة
              </button>
            )}
            <button
              onClick={() => onNavigate('circulars')}
              type="button"
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white font-medium flex items-center gap-0.5 cursor-pointer"
            >
              عرض الكل
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {latestCirculars.map((circ) => (
            <div
              key={circ.id}
              onClick={() => onSelectCircular(circ)}
              className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 overflow-hidden hover:border-emerald-500/50 hover:shadow-md transition-all cursor-pointer flex flex-col"
            >
              <div className="relative h-32 bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <img
                  src={circ.imageUrl}
                  alt={circ.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  referrerPolicy="no-referrer"
                />
                <span className="absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/70 text-white backdrop-blur-sm">
                  {circ.category}
                </span>
              </div>
              <div className="p-3 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold font-mono">
                    {circ.decreeNumber}
                  </p>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-2 mt-1 leading-snug">
                    {circ.title}
                  </h4>
                </div>
                <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[10px] text-slate-400">
                  <span>{circ.issuer}</span>
                  <span className="font-mono tabular-nums">{circ.issueDate}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Memory & Multi-user isolation banner */}
      <section className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-emerald-600 shrink-0" />
          <div>
            <p className="font-bold flex items-center gap-1.5 flex-wrap">
              <span>ذاكرة البيانات: {activeUser.name}</span>
              {isUserAdmin(activeUser) ? (
                <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 shadow-xs">
                  مدير النظام
                </span>
              ) : (
                <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300">
                  موظف
                </span>
              )}
              <span>·</span>
              <span className="font-mono text-emerald-800 dark:text-emerald-300">الرقم المدني: {activeUser.civilId || activeUser.employeeNumber}</span>
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
              جميع مهامك وإنجازاتك محفوظة بشكل خاص ودائم في جهازك وتتزامن مع ملفك.
            </p>
          </div>
        </div>
        <button
          onClick={() => onNavigate('tasks')}
          type="button"
          className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium text-xs hover:bg-emerald-500 transition-colors cursor-pointer"
        >
          ابدأ يومك
        </button>
      </section>
    </div>
  );
};
