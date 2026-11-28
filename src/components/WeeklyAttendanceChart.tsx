/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, ChevronLeft, ChevronRight, Users, User } from 'lucide-react';
import { PresenceAttendanceRecord, UserProfile } from '../types.ts';
import {
  PRESENCE_LOGS_UPDATED_EVENT,
  getPresenceLogs,
  getUsers,
} from '../utils/storage.ts';

interface WeeklyAttendanceChartProps {
  activeUser: UserProfile;
  onQuickPunch?: (punchType: 'check_in' | 'presence' | 'check_out') => void;
}

type ChartViewMode = 'daily' | 'by_employee';

interface DailyChartDatum {
  dayKey: string;
  dayLabel: string;
  dateShort: string;
  checkIn: number;
  presence: number;
  checkOut: number;
}

interface EmployeeChartDatum {
  userId: string;
  employeeName: string;
  fullName: string;
  checkIn: number;
  presence: number;
  checkOut: number;
  total: number;
}

const KUWAIT_WEEK_DAYS = [
  { offset: 0, label: 'الأحد' },
  { offset: 1, label: 'الإثنين' },
  { offset: 2, label: 'الثلاثاء' },
  { offset: 3, label: 'الأربعاء' },
  { offset: 4, label: 'الخميس' },
] as const;

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getRecordLocalDateKey(rec: PresenceAttendanceRecord): string | null {
  if (rec.timestamp) {
    const parsed = new Date(rec.timestamp);
    if (!isNaN(parsed.getTime())) {
      return toLocalDateKey(parsed);
    }
    const isoPart = rec.timestamp.split('T')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(isoPart)) return isoPart;
  }
  return null;
}

function getKuwaitWeekStartSunday(weekOffset: number): Date {
  const today = new Date();
  const sunday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dayOfWeek = sunday.getDay(); // 0 = Sunday
  sunday.setDate(sunday.getDate() - dayOfWeek + weekOffset * 7);
  return sunday;
}

function formatShortArabicDate(date: Date): string {
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

function shortenEmployeeName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return name.trim();
  return `${parts[0]} ${parts[1]}`;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    payload?: { fullName?: string; dateShort?: string };
  }>;
  label?: string;
}

const AttendanceTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const meta = payload[0]?.payload;
  return (
    <div
      dir="rtl"
      className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg px-3.5 py-2.5 text-xs space-y-1.5"
    >
      <div className="font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-1">
        {meta?.fullName || label}
        {meta?.dateShort ? (
          <span className="mr-1.5 font-mono tabular-nums font-normal text-slate-500 dark:text-slate-400">
            ({meta.dateShort})
          </span>
        ) : null}
      </div>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color || '#059669' }}
              />
              <span>{entry.name}</span>
            </span>
            <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
              {entry.value ?? 0}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
};

export const WeeklyAttendanceChart: React.FC<WeeklyAttendanceChartProps> = ({
  activeUser,
  onQuickPunch,
}) => {
  const [allLogs, setAllLogs] = useState<PresenceAttendanceRecord[]>(() => getPresenceLogs());
  const [allUsers, setAllUsers] = useState<UserProfile[]>(() => getUsers());
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [viewMode, setViewMode] = useState<ChartViewMode>('daily');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(activeUser.id);

  useEffect(() => {
    setSelectedEmployeeId(activeUser.id);
  }, [activeUser.id]);

  useEffect(() => {
    const syncData = () => {
      setAllLogs(getPresenceLogs());
      setAllUsers(getUsers());
    };
    syncData();
    window.addEventListener(PRESENCE_LOGS_UPDATED_EVENT, syncData);
    window.addEventListener('storage', syncData);
    return () => {
      window.removeEventListener(PRESENCE_LOGS_UPDATED_EVENT, syncData);
      window.removeEventListener('storage', syncData);
    };
  }, []);

  // Build unified employee directory from registered users + any employees present in logs
  const employeeList = useMemo(() => {
    const map = new Map<string, { id: string; name: string; department?: string }>();
    map.set(activeUser.id, {
      id: activeUser.id,
      name: activeUser.name,
      department: activeUser.department,
    });
    for (const u of allUsers) {
      if (!map.has(u.id)) {
        map.set(u.id, { id: u.id, name: u.name, department: u.department });
      }
    }
    for (const log of allLogs) {
      if (log.userId && !map.has(log.userId)) {
        map.set(log.userId, {
          id: log.userId,
          name: log.userName || 'موظف',
          department: log.department,
        });
      }
    }
    return Array.from(map.values());
  }, [activeUser, allUsers, allLogs]);

  const weekMeta = useMemo(() => {
    const sunday = getKuwaitWeekStartSunday(weekOffset);
    const days = KUWAIT_WEEK_DAYS.map((d) => {
      const dt = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + d.offset);
      return {
        key: toLocalDateKey(dt),
        label: d.label,
        dateShort: formatShortArabicDate(dt),
        date: dt,
      };
    });
    const thursday = days[days.length - 1].date;
    const rangeLabel = `${formatShortArabicDate(sunday)} – ${formatShortArabicDate(thursday)} (${sunday.getFullYear()})`;
    const dateKeySet = new Set(days.map((d) => d.key));
    return { days, rangeLabel, dateKeySet };
  }, [weekOffset]);

  // Filter logs belonging to the selected week
  const weekLogs = useMemo(() => {
    return allLogs.filter((log) => {
      const k = getRecordLocalDateKey(log);
      return Boolean(k && weekMeta.dateKeySet.has(k));
    });
  }, [allLogs, weekMeta.dateKeySet]);

  // Daily breakdown for selected employee (or all employees)
  const dailyData: DailyChartDatum[] = useMemo(() => {
    const scopedLogs =
      selectedEmployeeId === '__all__'
        ? weekLogs
        : weekLogs.filter((log) => log.userId === selectedEmployeeId);

    return weekMeta.days.map((day) => {
      let checkIn = 0;
      let presence = 0;
      let checkOut = 0;
      for (const rec of scopedLogs) {
        if (getRecordLocalDateKey(rec) !== day.key) continue;
        const pType = rec.punchType || 'presence';
        if (pType === 'check_in') checkIn += 1;
        else if (pType === 'check_out') checkOut += 1;
        else presence += 1;
      }
      return {
        dayKey: day.key,
        dayLabel: day.label,
        dateShort: day.dateShort,
        checkIn,
        presence,
        checkOut,
      };
    });
  }, [weekLogs, weekMeta.days, selectedEmployeeId]);

  // Per-employee weekly comparison across all employees
  const perEmployeeData: EmployeeChartDatum[] = useMemo(() => {
    const counts = new Map<string, { checkIn: number; presence: number; checkOut: number }>();
    for (const emp of employeeList) {
      counts.set(emp.id, { checkIn: 0, presence: 0, checkOut: 0 });
    }
    for (const rec of weekLogs) {
      const current = counts.get(rec.userId) || { checkIn: 0, presence: 0, checkOut: 0 };
      const pType = rec.punchType || 'presence';
      if (pType === 'check_in') current.checkIn += 1;
      else if (pType === 'check_out') current.checkOut += 1;
      else current.presence += 1;
      counts.set(rec.userId, current);
    }

    return employeeList
      .map((emp) => {
        const c = counts.get(emp.id) || { checkIn: 0, presence: 0, checkOut: 0 };
        return {
          userId: emp.id,
          employeeName: shortenEmployeeName(emp.name),
          fullName: emp.name,
          checkIn: c.checkIn,
          presence: c.presence,
          checkOut: c.checkOut,
          total: c.checkIn + c.presence + c.checkOut,
        };
      })
      .sort((a, b) => {
        if (a.userId === activeUser.id) return -1;
        if (b.userId === activeUser.id) return 1;
        return b.total - a.total;
      })
      .slice(0, 10);
  }, [employeeList, weekLogs, activeUser.id]);

  // KPI totals for active view
  const totals = useMemo(() => {
    if (viewMode === 'by_employee') {
      const checkIn = perEmployeeData.reduce((acc, r) => acc + r.checkIn, 0);
      const presence = perEmployeeData.reduce((acc, r) => acc + r.presence, 0);
      const checkOut = perEmployeeData.reduce((acc, r) => acc + r.checkOut, 0);
      const total = checkIn + presence + checkOut;
      const expected = Math.max(1, perEmployeeData.length * 15);
      return {
        checkIn,
        presence,
        checkOut,
        total,
        completionPct: Math.min(100, Math.round((total / expected) * 100)),
      };
    }

    const checkIn = dailyData.reduce((acc, r) => acc + r.checkIn, 0);
    const presence = dailyData.reduce((acc, r) => acc + r.presence, 0);
    const checkOut = dailyData.reduce((acc, r) => acc + r.checkOut, 0);
    const total = checkIn + presence + checkOut;
    const empCount = selectedEmployeeId === '__all__' ? Math.max(1, employeeList.length) : 1;
    const expected = empCount * 15; // 5 workdays * 3 punches
    return {
      checkIn,
      presence,
      checkOut,
      total,
      completionPct: Math.min(100, Math.round((total / expected) * 100)),
    };
  }, [viewMode, dailyData, perEmployeeData, selectedEmployeeId, employeeList.length]);

  const activeEmployeeLabel =
    selectedEmployeeId === '__all__'
      ? `جميع الموظفين (${employeeList.length})`
      : employeeList.find((e) => e.id === selectedEmployeeId)?.name || activeUser.name;

  return (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Header & View Controls */}
      <div className="px-4 py-3.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
            <span>إحصائيات الأسبوع (الأحد – الخميس)</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
              {weekMeta.rangeLabel}
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>الرسم البياني الأسبوعي للبصمات الثلاث (الحضور · التواجد · الانصراف)</span>
          </h3>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Chart View Switcher */}
          <div
            className="inline-flex items-center p-0.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold"
            role="tablist"
            aria-label="نوع عرض الرسم البياني الأسبوعي"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'daily'}
              onClick={() => setViewMode('daily')}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'daily'
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>أيام الأسبوع للموظف</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'by_employee'}
              onClick={() => setViewMode('by_employee')}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'by_employee'
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>مقارنة كل موظف</span>
            </button>
          </div>

          {/* Week Stepper */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="الأسبوع السابق"
              aria-label="الأسبوع السابق"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className={`min-h-[34px] px-2.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap ${
                weekOffset === 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              هذا الأسبوع
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
              disabled={weekOffset >= 0}
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              title="الأسبوع التالي"
              aria-label="الأسبوع التالي"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Employee Selector Row (when in Daily view) */}
      {viewMode === 'daily' && (
        <div className="px-4 py-2.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <label
            htmlFor="weekly-attendance-employee-select"
            className="text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            الموظف المعروض:
          </label>
          <select
            id="weekly-attendance-employee-select"
            value={selectedEmployeeId}
            onChange={(e) => setSelectedEmployeeId(e.target.value)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          >
            <option value={activeUser.id}>{activeUser.name} (الحساب الحالي)</option>
            {employeeList
              .filter((emp) => emp.id !== activeUser.id)
              .map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                  {emp.department ? ` — ${emp.department}` : ''}
                </option>
              ))}
            {employeeList.length > 1 && (
              <option value="__all__">جميع الموظفين ({employeeList.length})</option>
            )}
          </select>
        </div>
      )}

      {/* 4-Column Tabular KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800 text-xs">
        <div className="p-3.5 sm:px-4 space-y-0.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">بصمات الحضور</span>
          <strong className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 block">
            {totals.checkIn}
          </strong>
        </div>
        <div className="p-3.5 sm:px-4 space-y-0.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">بصمات التواجد</span>
          <strong className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 block">
            {totals.presence}
          </strong>
        </div>
        <div className="p-3.5 sm:px-4 space-y-0.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">بصمات الانصراف</span>
          <strong className="text-lg font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 block">
            {totals.checkOut}
          </strong>
        </div>
        <div className="p-3.5 sm:px-4 space-y-0.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
            إجمالي الأسبوع ({totals.completionPct}%)
          </span>
          <strong className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white block">
            {totals.total}
          </strong>
        </div>
      </div>

      {/* Recharts Interactive BarChart Container */}
      <div className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
          <span>
            {viewMode === 'daily'
              ? `توزيع البصمات الثلاث اليومية — ${activeEmployeeLabel}`
              : `مقارنة إحصائيات البصمات الثلاث لكل موظف خلال الأسبوع (${perEmployeeData.length} موظفين)`}
          </span>
          <span className="font-mono tabular-nums">
            إناث حتى 2:45 م · ذكور حتى 3:00 م · التواجد حتى 11:00 ص
          </span>
        </div>

        <div className="w-full h-[270px] sm:h-[300px]" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            {viewMode === 'daily' ? (
              <BarChart
                data={dailyData}
                margin={{ top: 12, right: 12, left: -12, bottom: 4 }}
                barGap={4}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={{ stroke: '#cbd5e1', strokeOpacity: 0.5 }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, (dataMax: number) => Math.max(1, dataMax)]}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<AttendanceTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }} />
                <Legend
                  wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                  iconType="square"
                />
                <Bar
                  dataKey="checkIn"
                  name="الحضور"
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="presence"
                  name="التواجد"
                  fill="#d97706"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="checkOut"
                  name="الانصراف"
                  fill="#e11d48"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            ) : (
              <BarChart
                data={perEmployeeData}
                margin={{ top: 12, right: 12, left: -12, bottom: 4 }}
                barGap={4}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                <XAxis
                  dataKey="employeeName"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={{ stroke: '#cbd5e1', strokeOpacity: 0.5 }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, (dataMax: number) => Math.max(5, dataMax)]}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<AttendanceTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }} />
                <Legend
                  wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                  iconType="square"
                />
                <Bar
                  dataKey="checkIn"
                  name="الحضور"
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="presence"
                  name="التواجد"
                  fill="#d97706"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="checkOut"
                  name="الانصراف"
                  fill="#e11d48"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Helpful Empty-State Action when 0 punches recorded in selected week */}
        {totals.total === 0 && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              لا توجد بصمات مسجلة خلال هذا الأسبوع بعد — يتحدث الرسم البياني فورياً عند تسجيل أي بصمة.
            </span>
            {onQuickPunch && weekOffset === 0 && (
              <button
                type="button"
                onClick={() => onQuickPunch('check_in')}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                تسجيل بصمة حضور اليوم
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
