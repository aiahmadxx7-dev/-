/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Check,
  Download,
  ExternalLink,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  X,
  CalendarPlus,
  Printer,
  ArrowUpLeft,
  Flag,
} from 'lucide-react';
import {
  CALENDAR_CATEGORY_META,
  CalendarEventCategory,
  OFFICIAL_CALENDAR_FALLBACK_EVENTS,
  OFFICIAL_CALENDAR_SOURCE_URL,
  OFFICIAL_PUBLIC_HOLIDAY_EVENTS,
  OfficialCalendarEvent,
  classifyCalendarEvent,
} from '../data/officialCalendarFallback.ts';

type CalendarViewMode = 'month' | 'monthList' | 'timeline';
type InspectorTab = 'day' | 'milestones';

interface CalendarApiResponse {
  ok: boolean;
  sourceUrl?: string;
  syncedAt?: string;
  isLive?: boolean;
  events?: OfficialCalendarEvent[];
}

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_WEEKDAYS_SHORT = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const CATEGORY_CELL_BG: Record<CalendarEventCategory, string> = {
  attendance: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200',
  exams: 'bg-amber-50 dark:bg-amber-950/55 text-amber-900 dark:text-amber-200',
  holidays: 'bg-rose-50 dark:bg-rose-950/55 text-rose-900 dark:text-rose-200',
  registration: 'bg-sky-50 dark:bg-sky-950/55 text-sky-900 dark:text-sky-200',
  courses: 'bg-indigo-50 dark:bg-indigo-950/55 text-indigo-900 dark:text-indigo-200',
  general: 'bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, monthZeroBased: number, day: number): string {
  return `${year}-${pad2(monthZeroBased + 1)}-${pad2(day)}`;
}

function getTodayIsoInKuwait(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kuwait',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback below
  }
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

function diffDaysInclusive(fromIso: string, toIso: string): number {
  const start = parseIsoDate(fromIso).getTime();
  const end = parseIsoDate(toIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 1;
  return Math.round((end - start) / 86400000) + 1;
}

function diffDaysBetween(fromIso: string, toIso: string): number {
  const start = parseIsoDate(fromIso).getTime();
  const end = parseIsoDate(toIso).getTime();
  return Math.round((end - start) / 86400000);
}

function formatArabicDateFull(iso: string): string {
  const d = parseIsoDate(iso);
  const weekday = ARABIC_WEEKDAYS[d.getDay()] || '';
  return `${weekday}، ${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function formatArabicShortDate(iso: string): string {
  const d = parseIsoDate(iso);
  return `${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function formatRelativeDayLabel(targetIso: string, todayIso: string): string {
  const diff = diffDaysBetween(todayIso, targetIso);
  if (diff === 0) return 'اليوم';
  if (diff === 1) return 'غداً';
  if (diff === 2) return 'بعد يومين';
  if (diff === -1) return 'أمس';
  if (diff > 2 && diff <= 10) return `بعد ${diff} أيام`;
  if (diff > 10) return `بعد ${diff} يوماً`;
  const abs = Math.abs(diff);
  if (abs <= 10) return `قبل ${abs} أيام`;
  return `قبل ${abs} يوماً`;
}

function formatHijriDate(iso: string): string {
  try {
    const d = parseIsoDate(iso);
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    return '';
  }
}

function formatHijriDayNumber(iso: string): string {
  try {
    const d = parseIsoDate(iso);
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      day: 'numeric',
    }).format(d);
  } catch {
    return '';
  }
}

function formatHijriMonthHeader(year: number, monthZeroBased: number): string {
  try {
    const start = new Date(year, monthZeroBased, 1, 12, 0, 0);
    const end = new Date(year, monthZeroBased + 1, 0, 12, 0, 0);
    const fmt = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      month: 'long',
      year: 'numeric',
    });
    const m1 = fmt.format(start);
    const m2 = fmt.format(end);
    return m1 === m2 ? m1 : `${m1} – ${m2}`;
  } catch {
    return '';
  }
}

function escapeIcsText(input: string): string {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function addOneDayIcs(iso: string): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
}

function downloadEventsAsIcs(events: OfficialCalendarEvent[], filename: string): void {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Al-Asima Injaz//Official Academic Calendar//AR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:الرزنامة والتقويم الدراسي الرسمي',
  ];

  for (const ev of events) {
    const dtStart = ev.fromDate.replace(/-/g, '');
    const dtEnd = addOneDayIcs(ev.toDate || ev.fromDate);
    const cat =
      CALENDAR_CATEGORY_META[ev.category || classifyCalendarEvent(ev.title, ev.isPublicHoliday)]
        .label;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${ev.id}@injaz-calendar`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${escapeIcsText(ev.title)}`,
      `DESCRIPTION:${escapeIcsText(`${cat} — المصدر: ${OFFICIAL_CALENDAR_SOURCE_URL}`)}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function mergeAndNormalizeEvents(rawList: OfficialCalendarEvent[]): OfficialCalendarEvent[] {
  const seen = new Set<string>();
  const combined: OfficialCalendarEvent[] = [];

  const pushUnique = (item: OfficialCalendarEvent) => {
    const fromDate = (item.fromDate || '').trim();
    const toDate = (item.toDate || fromDate).trim();
    const title = (item.title || '').replace(/\s+/g, ' ').trim();
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) return;
    const safeTo = /^\d{4}-\d{2}-\d{2}$/.test(toDate) && toDate >= fromDate ? toDate : fromDate;
    const dedupeKey = `${fromDate}|${safeTo}|${title}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    combined.push({
      id: item.id || `ev-${combined.length + 1}-${fromDate}`,
      title,
      fromDate,
      toDate: safeTo,
      isPublicHoliday: Boolean(item.isPublicHoliday),
      category: item.category || classifyCalendarEvent(title, item.isPublicHoliday),
    });
  };

  for (const h of OFFICIAL_PUBLIC_HOLIDAY_EVENTS) {
    pushUnique(h);
  }
  for (const ev of rawList) {
    pushUnique(ev);
  }

  return combined.sort((a, b) => {
    if (a.fromDate !== b.fromDate) return a.fromDate.localeCompare(b.fromDate);
    if (a.toDate !== b.toDate) return a.toDate.localeCompare(b.toDate);
    return a.title.localeCompare(b.title, 'ar');
  });
}

const LOCAL_CACHE_KEY = 'injaz_official_calendar_cache_v1';

export const OfficialCalendarView: React.FC = () => {
  const todayIso = useMemo(() => getTodayIsoInKuwait(), []);
  const todayDate = useMemo(() => parseIsoDate(todayIso), [todayIso]);

  const [events, setEvents] = useState<OfficialCalendarEvent[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_CACHE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { events?: OfficialCalendarEvent[] };
        if (Array.isArray(parsed?.events) && parsed.events.length > 0) {
          return mergeAndNormalizeEvents(parsed.events);
        }
      }
    } catch {
      // ignore cache read error
    }
    return mergeAndNormalizeEvents(OFFICIAL_CALENDAR_FALLBACK_EVENTS);
  });

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMeta, setSyncMeta] = useState<{ isLive: boolean; syncedAt: string | null }>({
    isLive: false,
    syncedAt: null,
  });

  const [viewYear, setViewYear] = useState<number>(() => todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => todayDate.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(() => todayIso);

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('day');
  const [selectedCategory, setSelectedCategory] = useState<CalendarEventCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const syncFromOfficialSource = useCallback(async (forceRefresh = false) => {
    setIsSyncing(true);
    try {
      const res = await fetch(
        `/api/official-calendar${forceRefresh ? '?refresh=1' : ''}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return;
      const payload = (await res.json()) as CalendarApiResponse;
      if (payload?.ok && Array.isArray(payload.events) && payload.events.length > 0) {
        const normalized = mergeAndNormalizeEvents(payload.events);
        setEvents(normalized);
        setSyncMeta({
          isLive: Boolean(payload.isLive),
          syncedAt: payload.syncedAt || new Date().toISOString(),
        });
        try {
          localStorage.setItem(
            LOCAL_CACHE_KEY,
            JSON.stringify({ events: payload.events, syncedAt: payload.syncedAt })
          );
        } catch {
          // ignore storage quota errors
        }
      }
    } catch {
      // keep fallback/cached dataset seamlessly
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    void syncFromOfficialSource(false);
  }, [syncFromOfficialSource]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      const cat = ev.category || classifyCalendarEvent(ev.title, ev.isPublicHoliday);
      if (selectedCategory !== 'all' && cat !== selectedCategory) return false;
      if (normalizedQuery) {
        const haystack = `${ev.title} ${ev.fromDate} ${ev.toDate} ${CALENDAR_CATEGORY_META[cat].label}`.toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [events, selectedCategory, normalizedQuery]);

  // All months with events across the academic year (for the Quick Months Ribbon)
  const availableMonths = useMemo(() => {
    const map = new Map<string, { year: number; month: number; count: number }>();
    for (const ev of filteredEvents) {
      const [fy, fm] = ev.fromDate.split('-').map(Number);
      if (!fy || !fm) continue;
      const key = `${fy}-${pad2(fm)}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { year: fy, month: fm - 1, count: 1 });
      }
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, val]) => ({ key, ...val }));
  }, [filteredEvents]);

  // Category counts respecting active search query
  const categoryCounts = useMemo(() => {
    const counts: Record<CalendarEventCategory | 'all', number> = {
      all: 0,
      attendance: 0,
      exams: 0,
      holidays: 0,
      registration: 0,
      courses: 0,
      general: 0,
    };
    for (const ev of events) {
      const cat = ev.category || classifyCalendarEvent(ev.title, ev.isPublicHoliday);
      if (normalizedQuery) {
        const haystack = `${ev.title} ${ev.fromDate} ${ev.toDate} ${CALENDAR_CATEGORY_META[cat].label}`.toLowerCase();
        if (!haystack.includes(normalizedQuery)) continue;
      }
      counts.all += 1;
      counts[cat] += 1;
    }
    return counts;
  }, [events, normalizedQuery]);

  // Key academic milestones extracted cleanly for 1-click navigation
  const keyMilestones = useMemo(() => {
    const specs: Array<{ label: string; test: (ev: OfficialCalendarEvent) => boolean }> = [
      {
        label: 'بدء دوام العاملين',
        test: (ev) => ev.fromDate.startsWith('2026-09') && ev.title.includes('بدء دوام الموجهين'),
      },
      {
        label: 'بدء دوام المتعلمين',
        test: (ev) => ev.fromDate.startsWith('2026-09') && ev.title.includes('الأول الابتدائي'),
      },
      {
        label: 'عطلة منتصف العام',
        test: (ev) =>
          ev.title.includes('إجازة منتصف العام') || ev.title.includes('عطلة منتصف العام'),
      },
      {
        label: 'الأعياد الوطنية',
        test: (ev) => ev.fromDate === '2027-02-25',
      },
      {
        label: 'امتحانات نهاية العام',
        test: (ev) => ev.fromDate >= '2027-05-01' && ev.title.includes('امتحان'),
      },
      {
        label: 'العام الدراسي 2027/2028',
        test: (ev) => ev.fromDate >= '2027-09-01' && ev.title.includes('2027-2028'),
      },
    ];
    return specs
      .map((s) => {
        const match = events.find(s.test);
        return match ? { label: s.label, event: match } : null;
      })
      .filter((item): item is { label: string; event: OfficialCalendarEvent } => Boolean(item));
  }, [events]);

  const getEventsForDate = useCallback(
    (iso: string) => {
      return filteredEvents.filter((ev) => ev.fromDate <= iso && ev.toDate >= iso);
    },
    [filteredEvents]
  );

  const monthStartIso = toIsoDate(viewYear, viewMonth, 1);
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const monthEndIso = toIsoDate(viewYear, viewMonth, daysInMonth);
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();

  const currentMonthEvents = useMemo(() => {
    return filteredEvents.filter((ev) => ev.fromDate <= monthEndIso && ev.toDate >= monthStartIso);
  }, [filteredEvents, monthStartIso, monthEndIso]);

  const selectedDayEvents = useMemo(
    () => getEventsForDate(selectedDate),
    [getEventsForDate, selectedDate]
  );

  const nextUpcomingEvent = useMemo(() => {
    const ongoingOrNext = events.find((ev) => ev.toDate >= todayIso);
    return ongoingOrNext || events[0] || null;
  }, [events, todayIso]);

  const upcomingFeed = useMemo(() => {
    const anchor = selectedDate >= todayIso ? selectedDate : todayIso;
    const list = filteredEvents.filter((ev) => ev.fromDate > anchor).slice(0, 6);
    if (list.length > 0) return list;
    return filteredEvents.filter((ev) => ev.toDate >= todayIso).slice(0, 6);
  }, [filteredEvents, selectedDate, todayIso]);

  const timelineGroups = useMemo(() => {
    const groups = new Map<
      string,
      { year: number; month: number; label: string; hijri: string; items: OfficialCalendarEvent[] }
    >();
    for (const ev of filteredEvents) {
      const [y, m] = ev.fromDate.split('-').map(Number);
      const key = `${y}-${pad2(m)}`;
      if (!groups.has(key)) {
        groups.set(key, {
          year: y,
          month: (m || 1) - 1,
          label: `${ARABIC_MONTHS[(m || 1) - 1]} ${y}`,
          hijri: formatHijriMonthHeader(y, (m || 1) - 1),
          items: [],
        });
      }
      groups.get(key)!.items.push(ev);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, g]) => ({ key, ...g }));
  }, [filteredEvents]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
      setSelectedDate(toIsoDate(viewYear - 1, 11, 1));
    } else {
      setViewMonth((m) => m - 1);
      setSelectedDate(toIsoDate(viewYear, viewMonth - 1, 1));
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
      setSelectedDate(toIsoDate(viewYear + 1, 0, 1));
    } else {
      setViewMonth((m) => m + 1);
      setSelectedDate(toIsoDate(viewYear, viewMonth + 1, 1));
    }
  };

  const jumpToDate = (iso: string, switchToGrid = true) => {
    const d = parseIsoDate(iso);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setSelectedDate(iso);
    setInspectorTab('day');
    if (switchToGrid) setViewMode('month');
  };

  const handleSelectMonth = (year: number, monthZeroBased: number, switchToGrid = false) => {
    setViewYear(year);
    setViewMonth(monthZeroBased);
    const firstEventInMonth = filteredEvents.find((ev) =>
      ev.fromDate.startsWith(`${year}-${pad2(monthZeroBased + 1)}`)
    );
    setSelectedDate(
      firstEventInMonth ? firstEventInMonth.fromDate : toIsoDate(year, monthZeroBased, 1)
    );
    setInspectorTab('day');
    if (switchToGrid) setViewMode('month');
  };

  const handleCopyEvent = (ev: OfficialCalendarEvent) => {
    const rangeText =
      ev.fromDate === ev.toDate
        ? formatArabicDateFull(ev.fromDate)
        : `من ${formatArabicShortDate(ev.fromDate)} إلى ${formatArabicShortDate(ev.toDate)}`;
    const text = `${ev.title}\nالتاريخ: ${rangeText}\nالمصدر: ${OFFICIAL_CALENDAR_SOURCE_URL}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text).then(() => {
        setCopiedId(ev.id);
        setTimeout(() => setCopiedId((prev) => (prev === ev.id ? null : prev)), 2000);
      });
    }
  };

  const countdownLabel = useMemo(() => {
    if (!nextUpcomingEvent) return '';
    if (nextUpcomingEvent.fromDate <= todayIso && nextUpcomingEvent.toDate >= todayIso) {
      return 'جارية اليوم';
    }
    return formatRelativeDayLabel(nextUpcomingEvent.fromDate, todayIso);
  }, [nextUpcomingEvent, todayIso]);

  const syncedTimeFormatted = useMemo(() => {
    if (!syncMeta.syncedAt) return null;
    try {
      return new Date(syncMeta.syncedAt).toLocaleTimeString('ar-KW', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return null;
    }
  }, [syncMeta.syncedAt]);

  const selectedDateObj = useMemo(() => parseIsoDate(selectedDate), [selectedDate]);
  const selectedDayRelative = useMemo(
    () => formatRelativeDayLabel(selectedDate, todayIso),
    [selectedDate, todayIso]
  );

  return (
    <div className="space-y-4 pb-20" dir="rtl">
      {/* 1. Unified Executive Header + View Tabs + Search & Quick Months */}
      <section
        aria-label="الرزنامة الدراسية المعتمدة"
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        {/* Top Row: Title, Dual Date & Primary Actions */}
        <div className="px-4 py-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
                الرزنامة الدراسية
              </h1>
              <span className="text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                · 2026 / 2027 ({events.length} موعد)
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {formatArabicDateFull(todayIso)} · {formatHijriDate(todayIso)}
              {syncMeta.isLive && syncedTimeFormatted ? ` · محدّث ${syncedTimeFormatted}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0 print:hidden">
            <button
              type="button"
              onClick={() => jumpToDate(todayIso)}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>اليوم</span>
            </button>

            <button
              type="button"
              onClick={() => void syncFromOfficialSource(true)}
              disabled={isSyncing}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'تحديث...' : 'مزامنة'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadEventsAsIcs(
                  filteredEvents,
                  selectedCategory === 'all'
                    ? 'official-academic-calendar-2026-2027.ics'
                    : `official-calendar-${selectedCategory}.ics`
                )
              }
              title="حفظ المواعيد بصيغة ICS لاستيرادها في تقويم الهاتف"
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>.ics</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              title="طباعة الرزنامة الدراسية"
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hidden sm:flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>طباعة</span>
            </button>

            <a
              href={OFFICIAL_CALENDAR_SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="فتح صفحة الرزنامة في الموقع الرسمي"
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>المصدر</span>
            </a>
          </div>
        </div>

        {/* Row 2: View Switcher + Instant Search */}
        <div className="px-4 py-2.5 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col md:flex-row md:items-center justify-between gap-2.5 print:hidden">
          <div
            role="tablist"
            aria-label="طريقة عرض الرزنامة"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/90 overflow-x-auto no-scrollbar w-full md:w-auto"
          >
            {(
              [
                { id: 'month', label: 'الشبكة الشهرية', icon: LayoutGrid },
                { id: 'monthList', label: `أحداث الشهر (${currentMonthEvents.length})`, icon: CalendarIcon },
                { id: 'timeline', label: `كل العام (${filteredEvents.length})`, icon: List },
              ] as Array<{ id: CalendarViewMode; label: string; icon: React.ElementType }>
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setViewMode(tab.id)}
                  className={`flex-1 md:flex-initial min-h-[34px] px-3.5 py-1 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 md:max-w-sm w-full">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث فوري: امتحانات، عطلة، دوام، ابتدائي..."
              className="w-full min-h-[36px] pr-9 pl-8 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Row 3: Category Filter Tabs */}
        <div className="px-4 py-2 sm:px-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar print:hidden">
          {(['all', 'attendance', 'exams', 'holidays', 'registration', 'courses', 'general'] as const).map(
            (catKey) => {
              const isActive = selectedCategory === catKey;
              const label =
                catKey === 'all' ? 'الكل' : CALENDAR_CATEGORY_META[catKey].shortLabel;
              const count = categoryCounts[catKey];
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setSelectedCategory(catKey)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      isActive ? 'text-white/80' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            }
          )}
        </div>

        {/* Row 4: Slim Nearest Upcoming Event Banner + Quick Academic Months Jump */}
        <div className="px-4 py-2.5 sm:px-6 bg-slate-50/50 dark:bg-slate-950/25 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {nextUpcomingEvent ? (
            <button
              type="button"
              onClick={() => jumpToDate(nextUpcomingEvent.fromDate)}
              className="text-right flex items-center gap-2 min-w-0 group cursor-pointer"
            >
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                أقرب موعد ({countdownLabel}):
              </span>
              <span className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                {nextUpcomingEvent.title}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0 hidden sm:inline">
                · {formatArabicShortDate(nextUpcomingEvent.fromDate)}
              </span>
              <ArrowUpLeft className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0" />
            </button>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              لا توجد فعاليات قادمة مسجلة
            </span>
          )}

          {availableMonths.length > 0 && (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0 print:hidden">
              {availableMonths.map((m) => {
                const isActiveMonth = m.year === viewYear && m.month === viewMonth;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => handleSelectMonth(m.year, m.month)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActiveMonth
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border border-slate-200 dark:border-slate-700 font-bold'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {ARABIC_MONTHS[m.month]} {String(m.year).slice(-2)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 2. VIEW 1: Monthly Calendar Grid + Unified Side Inspector */}
      {viewMode === 'month' && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Right 8 Columns: Clean Monthly Calendar Grid */}
          <div className="xl:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Month Navigator Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    aria-label="الشهر السابق"
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    aria-label="الشهر التالي"
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                    {ARABIC_MONTHS[viewMonth]}{' '}
                    <span className="font-mono tabular-nums">{viewYear}</span>
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatHijriMonthHeader(viewYear, viewMonth)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span className="font-sans">فعاليات الشهر:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {currentMonthEvents.length}
                </span>
              </div>
            </div>

            {/* Weekday Header Row */}
            <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
              {ARABIC_WEEKDAYS.map((dayName, idx) => {
                const isWeekend = idx === 5 || idx === 6;
                return (
                  <div
                    key={dayName}
                    className={`py-2.5 text-center text-[11px] sm:text-xs font-bold ${
                      isWeekend
                        ? 'text-slate-400 dark:text-slate-500'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="hidden sm:inline">{dayName}</span>
                    <span className="sm:hidden">{ARABIC_WEEKDAYS_SHORT[idx]}</span>
                  </div>
                );
              })}
            </div>

            {/* Days Matrix */}
            <div className="grid grid-cols-7">
              {Array.from({ length: firstWeekday }).map((_, i) => (
                <div
                  key={`empty-${i}`}
                  className="min-h-[60px] sm:min-h-[88px] md:min-h-[98px] border-b border-l border-slate-100 dark:border-slate-800/70 bg-slate-50/40 dark:bg-slate-950/35"
                />
              ))}

              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const iso = toIsoDate(viewYear, viewMonth, day);
                const weekdayIdx = (firstWeekday + idx) % 7;
                const isWeekend = weekdayIdx === 5 || weekdayIdx === 6;
                const isToday = iso === todayIso;
                const isSelected = iso === selectedDate;
                const dayEvents = getEventsForDate(iso);
                const startingEvents = dayEvents.filter((ev) => ev.fromDate === iso);
                const ongoingOnlyEvents = dayEvents.filter((ev) => ev.fromDate < iso);
                const previewEvents =
                  startingEvents.length > 0
                    ? startingEvents.slice(0, 2)
                    : ongoingOnlyEvents.slice(0, 1);
                const hiddenCount = Math.max(0, dayEvents.length - previewEvents.length);
                const hijriDay = formatHijriDayNumber(iso);

                const distinctCategories = Array.from(
                  new Set(
                    dayEvents.map(
                      (ev) => ev.category || classifyCalendarEvent(ev.title, ev.isPublicHoliday)
                    )
                  )
                ).slice(0, 4);

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      setSelectedDate(iso);
                      setInspectorTab('day');
                    }}
                    className={`min-h-[60px] sm:min-h-[88px] md:min-h-[98px] p-1.5 sm:p-2 border-b border-l border-slate-100 dark:border-slate-800/80 text-right flex flex-col justify-between transition-colors cursor-pointer relative ${
                      isSelected
                        ? 'bg-emerald-50/75 dark:bg-emerald-950/40 ring-2 ring-inset ring-emerald-600 dark:ring-emerald-400 z-10'
                        : isWeekend
                        ? 'bg-slate-50/70 dark:bg-slate-950/45 hover:bg-slate-100/80 dark:hover:bg-slate-800/50'
                        : 'bg-white dark:bg-slate-900 hover:bg-slate-50/90 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {/* Top Row: Gregorian Day + Subtle Hijri Day */}
                    <div className="flex items-start justify-between gap-1 w-full">
                      <span
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-xs sm:text-[13px] font-mono tabular-nums font-bold shrink-0 ${
                          isToday
                            ? 'bg-emerald-600 text-white'
                            : isSelected
                            ? 'text-emerald-800 dark:text-emerald-200'
                            : isWeekend
                            ? 'text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {day}
                      </span>

                      <span className="text-[9.5px] sm:text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500 pt-0.5 leading-none select-none">
                        {hijriDay}
                      </span>
                    </div>

                    {/* Desktop/Tablet Inline Event Labels */}
                    {previewEvents.length > 0 && (
                      <div className="hidden md:flex flex-col gap-1 mt-1.5 w-full">
                        {previewEvents.map((ev) => {
                          const cat =
                            ev.category || classifyCalendarEvent(ev.title, ev.isPublicHoliday);
                          const isContinuation = ev.fromDate < iso;
                          return (
                            <div
                              key={ev.id}
                              className={`text-[10px] leading-tight font-semibold px-1.5 py-0.5 rounded-md truncate ${
                                isContinuation
                                  ? 'bg-slate-100/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                                  : CATEGORY_CELL_BG[cat]
                              }`}
                              title={ev.title}
                            >
                              {ev.title}
                            </div>
                          );
                        })}
                        {hiddenCount > 0 && (
                          <span className="text-[9.5px] font-bold text-emerald-700 dark:text-emerald-400 px-1 font-mono tabular-nums">
                            +{hiddenCount} أخرى
                          </span>
                        )}
                      </div>
                    )}

                    {/* Mobile Compact Category Markers */}
                    <div className="flex md:hidden items-center justify-between gap-1 mt-auto pt-1 w-full">
                      <div className="flex items-center gap-0.5">
                        {distinctCategories.map((cat) => (
                          <span
                            key={cat}
                            className={`w-1.5 h-1.5 rounded-full ${CALENDAR_CATEGORY_META[cat].dotClass}`}
                          />
                        ))}
                      </div>
                      {dayEvents.length > 0 && (
                        <span className="text-[9.5px] font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400">
                          {dayEvents.length}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quiet 1-Line Legend Footer */}
            <div className="px-4 sm:px-5 py-2.5 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-3 flex-wrap">
                {(['attendance', 'exams', 'holidays', 'registration', 'courses'] as CalendarEventCategory[]).map(
                  (cat) => (
                    <span key={cat} className="inline-flex items-center gap-1.5 font-medium">
                      <span className={`w-2 h-2 rounded-full ${CALENDAR_CATEGORY_META[cat].dotClass}`} />
                      <span>{CALENDAR_CATEGORY_META[cat].shortLabel}</span>
                    </span>
                  )
                )}
              </div>
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                الرقم الأيسر يوضح اليوم الهجري
              </span>
            </div>
          </div>

          {/* Left 4 Columns: Single Clean Unified Inspector Panel (2 Tabs: Day Details | Milestones & Upcoming) */}
          <div className="xl:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden xl:sticky xl:top-[76px]">
            {/* Inspector Mini Tab Switcher */}
            <div className="p-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setInspectorTab('day')}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  inspectorTab === 'day'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
                <span>تفاصيل اليوم ({selectedDayEvents.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('milestones')}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  inspectorTab === 'milestones'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Flag className="w-3.5 h-3.5 shrink-0" />
                <span>المحطات والقادم</span>
              </button>
            </div>

            {inspectorTab === 'day' ? (
              <>
                {/* Selected Day Masthead */}
                <div className="px-4 py-3.5 sm:px-5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex flex-col items-center justify-center shrink-0">
                    <span className="text-lg font-extrabold font-mono tabular-nums leading-none">
                      {selectedDateObj.getDate()}
                    </span>
                    <span className="text-[10px] font-semibold text-white/90 mt-0.5">
                      {ARABIC_MONTHS[selectedDateObj.getMonth()]}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {selectedDayRelative}
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">{selectedDate}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                      {ARABIC_WEEKDAYS[selectedDateObj.getDay()]}، {selectedDateObj.getDate()}{' '}
                      {ARABIC_MONTHS[selectedDateObj.getMonth()]} {selectedDateObj.getFullYear()}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {formatHijriDate(selectedDate)}
                    </p>
                  </div>
                </div>

                {/* Selected Day Events List */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[460px] overflow-y-auto no-scrollbar">
                  {selectedDayEvents.length === 0 ? (
                    <div className="px-4 py-8 text-center space-y-2.5">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        لا توجد فعاليات رسمية مسجلة في هذا اليوم
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        اختر يوماً مميزاً في الشبكة الشهرية أو انتقل إلى تبويب «المحطات والقادم».
                      </p>
                      {currentMonthEvents.length === 0 && availableMonths.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const firstActive = availableMonths[0];
                            handleSelectMonth(firstActive.year, firstActive.month, true);
                          }}
                          className="mt-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer transition-colors"
                        >
                          الانتقال إلى {ARABIC_MONTHS[availableMonths[0].month]}{' '}
                          {availableMonths[0].year}
                        </button>
                      )}
                    </div>
                  ) : (
                    selectedDayEvents.map((ev) => {
                      const cat = ev.category || classifyCalendarEvent(ev.title, ev.isPublicHoliday);
                      const meta = CALENDAR_CATEGORY_META[cat];
                      const durationDays = diffDaysInclusive(ev.fromDate, ev.toDate);
                      const isOngoing = ev.fromDate < selectedDate;

                      return (
                        <article key={ev.id} className="p-4 sm:px-5 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className={`font-bold ${meta.textClass}`}>{meta.label}</span>
                            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {durationDays > 1
                                ? isOngoing
                                  ? `مستمر · ${durationDays} يوماً`
                                  : `${durationDays} يوماً`
                                : 'يوم واحد'}
                            </span>
                          </div>

                          <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-relaxed">
                            {ev.title}
                          </h4>

                          {ev.fromDate !== ev.toDate && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                              {formatArabicShortDate(ev.fromDate)} — {formatArabicShortDate(ev.toDate)}
                            </p>
                          )}

                          <div className="pt-1 flex items-center gap-4 text-[11px] font-semibold print:hidden">
                            <button
                              type="button"
                              onClick={() => handleCopyEvent(ev)}
                              className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              {copiedId === ev.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{copiedId === ev.id ? 'تم النسخ' : 'نسخ'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => downloadEventsAsIcs([ev], `event-${ev.fromDate}.ics`)}
                              className="text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                              <span>حفظ في تقويمي</span>
                            </button>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[540px] overflow-y-auto no-scrollbar">
                {/* Key Academic Milestones */}
                {keyMilestones.length > 0 && (
                  <div className="p-4 space-y-2.5">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      أبرز محطات العام الدراسي
                    </h3>
                    <div className="grid grid-cols-2 gap-1.5">
                      {keyMilestones.map((m) => (
                        <button
                          key={m.label}
                          type="button"
                          onClick={() => jumpToDate(m.event.fromDate)}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 hover:border-emerald-400 dark:hover:border-emerald-700 text-right transition-colors cursor-pointer"
                        >
                          <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                            {m.label}
                          </p>
                          <p className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                            {formatArabicShortDate(m.event.fromDate)}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Upcoming Events Feed */}
                {upcomingFeed.length > 0 && (
                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                        المواعيد التالية
                      </h3>
                      <button
                        type="button"
                        onClick={() => setViewMode('timeline')}
                        className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        عرض كل العام
                      </button>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {upcomingFeed.map((ev) => {
                        const cat = ev.category || classifyCalendarEvent(ev.title, ev.isPublicHoliday);
                        const meta = CALENDAR_CATEGORY_META[cat];
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => jumpToDate(ev.fromDate)}
                            className="w-full py-2.5 first:pt-0 last:pb-0 text-right flex items-start justify-between gap-2 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 rounded-lg px-1.5 -mx-1.5 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">
                                {ev.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                                {formatArabicShortDate(ev.fromDate)} ·{' '}
                                <span className={`font-sans font-semibold ${meta.textClass}`}>
                                  {meta.shortLabel}
                                </span>
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 3. VIEW 2: Active Month Agenda List */}
      {viewMode === 'monthList' && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1 print:hidden">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="الشهر السابق"
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="الشهر التالي"
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  أحداث {ARABIC_MONTHS[viewMonth]} {viewYear}{' '}
                  <span className="font-mono tabular-nums text-slate-400 font-semibold">
                    ({currentMonthEvents.length})
                  </span>
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {formatHijriMonthHeader(viewYear, viewMonth)}
                </p>
              </div>
            </div>

            {currentMonthEvents.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  downloadEventsAsIcs(
                    currentMonthEvents,
                    `calendar-${viewYear}-${pad2(viewMonth + 1)}.ics`
                  )
                }
                className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer print:hidden"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تصدير أحداث الشهر (.ics)</span>
              </button>
            )}
          </div>

          {currentMonthEvents.length === 0 ? (
            <div className="p-10 text-center space-y-2.5">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                لا توجد فعاليات مطابقة في شهر {ARABIC_MONTHS[viewMonth]} {viewYear}.
              </p>
              {availableMonths.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleSelectMonth(availableMonths[0].year, availableMonths[0].month)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer"
                >
                  الانتقال إلى {ARABIC_MONTHS[availableMonths[0].month]} {availableMonths[0].year}
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {currentMonthEvents.map((ev) => {
                const cat = ev.category || classifyCalendarEvent(ev.title, ev.isPublicHoliday);
                const meta = CALENDAR_CATEGORY_META[cat];
                const duration = diffDaysInclusive(ev.fromDate, ev.toDate);
                const d = parseIsoDate(ev.fromDate);
                return (
                  <div
                    key={ev.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => jumpToDate(ev.fromDate)}
                        className="w-11 h-11 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center shrink-0 cursor-pointer hover:border-emerald-500 transition-colors"
                      >
                        <span className="text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
                          {d.getDate()}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {ARABIC_MONTHS[d.getMonth()]}
                        </span>
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] flex-wrap">
                          <span className={`font-bold ${meta.textClass}`}>{meta.label}</span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {ev.fromDate === ev.toDate
                              ? formatArabicDateFull(ev.fromDate)
                              : `${formatArabicShortDate(ev.fromDate)} — ${formatArabicShortDate(ev.toDate)} (${duration} يوماً)`}
                          </span>
                        </div>
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-1 leading-relaxed">
                          {ev.title}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center print:hidden">
                      <button
                        type="button"
                        onClick={() => handleCopyEvent(ev)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === ev.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId === ev.id ? 'نُسخ' : 'نسخ'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadEventsAsIcs([ev], `event-${ev.fromDate}.ics`)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>.ics</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 4. VIEW 3: Full Chronological Timeline Grouped by Month */}
      {viewMode === 'timeline' && (
        <section className="space-y-4">
          {timelineGroups.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              لا توجد فعاليات مطابقة لخيارات البحث الحالية.
            </div>
          ) : (
            timelineGroups.map((group) => (
              <div
                key={group.key}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <div className="px-4 sm:px-6 py-3 bg-slate-50/80 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      {group.label}
                    </h2>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      ·
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {group.hijri}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      ·
                    </span>
                    <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {group.items.length} فعالية
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectMonth(group.year, group.month, true)}
                    className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer print:hidden"
                  >
                    عرض في الشبكة
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {group.items.map((ev) => {
                    const cat = ev.category || classifyCalendarEvent(ev.title, ev.isPublicHoliday);
                    const meta = CALENDAR_CATEGORY_META[cat];
                    const duration = diffDaysInclusive(ev.fromDate, ev.toDate);
                    return (
                      <div
                        key={ev.id}
                        className="px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-[11px] flex-wrap">
                            <span className="font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                              {ev.fromDate === ev.toDate
                                ? formatArabicShortDate(ev.fromDate)
                                : `${formatArabicShortDate(ev.fromDate)} — ${formatArabicShortDate(ev.toDate)}`}
                            </span>
                            {duration > 1 && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-slate-300 dark:text-slate-700"
                                >
                                  ·
                                </span>
                                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                  {duration} يوماً
                                </span>
                              </>
                            )}
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                              ·
                            </span>
                            <span className={`font-semibold ${meta.textClass}`}>
                              {meta.shortLabel}
                            </span>
                          </div>
                          <p className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white mt-1 leading-relaxed">
                            {ev.title}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 print:hidden">
                          <button
                            type="button"
                            onClick={() => jumpToDate(ev.fromDate)}
                            className="min-h-[30px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            في الشبكة
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadEventsAsIcs([ev], `event-${ev.fromDate}.ics`)}
                            className="min-h-[30px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            title="حفظ في تقويم الجهاز"
                          >
                            .ics
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
};
