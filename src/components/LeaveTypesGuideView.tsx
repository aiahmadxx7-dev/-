/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  FileText,
  FileDown,
  Copy,
  Check,
  Share2,
  X,
  LayoutGrid,
  Table2,
  Trash2,
  Loader2,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Info,
} from 'lucide-react';
import type { UserProfile } from '../types.ts';
import { matchesArabicQuery } from '../utils/storage.ts';
import { buildWhatsAppShareHref } from '../utils/appLinks.ts';
import {
  DISCRETIONARY_LEAVE_FOOTNOTE,
  DISCRETIONARY_LEAVE_NOTE_SHORT,
  LEAVE_GROUP_FILTERS,
  LEAVE_SALARY_FILTER_LABELS,
  LeaveGrantNature,
  LeaveSalaryTier,
  OFFICIAL_LEAVE_TYPES,
  OfficialLeaveTypeItem,
  PreparedLeaveRequest,
  addDaysToDateKey,
  buildLeaveTypeCopyText,
  buildOfficialLeaveRequestText,
  calculateInclusiveDaysBetween,
  downloadLeavesDirectoryPdf,
  downloadOfficialLeaveRequestPdf,
  formatGrantNatureDisplay,
  loadPreparedLeaveRequests,
  savePreparedLeaveRequests,
} from '../utils/leaveTypesGuide.ts';

interface LeaveTypesGuideViewProps {
  activeUser?: UserProfile | null;
}

type SalaryFilter = 'all' | LeaveSalaryTier;
type GrantFilter = 'all' | LeaveGrantNature;
type DisplayLayout = 'cards' | 'table';

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export const LeaveTypesGuideView: React.FC<LeaveTypesGuideViewProps> = ({ activeUser }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [salaryFilter, setSalaryFilter] = useState<SalaryFilter>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [grantFilter, setGrantFilter] = useState<GrantFilter>('all');
  const [displayLayout, setDisplayLayout] = useState<DisplayLayout>('cards');

  // Expanded conditions map for long items (keeps cards visually balanced)
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [copiedCardId, setCopiedCardId] = useState<string | null>(null);

  // Directory PDF export state
  const [isExportingDirectoryPdf, setIsExportingDirectoryPdf] = useState(false);

  // Direct Leave Request Form Modal State
  const [requestLeaveItem, setRequestLeaveItem] = useState<OfficialLeaveTypeItem | null>(null);
  const [formEmployeeName, setFormEmployeeName] = useState('');
  const [formCivilId, setFormCivilId] = useState('');
  const [formJobTitle, setFormJobTitle] = useState('');
  const [formDepartment, setFormDepartment] = useState('');
  const [formSupervisorName, setFormSupervisorName] = useState('');
  const [formStartDate, setFormStartDate] = useState(getTodayDateKey());
  const [formEndDate, setFormEndDate] = useState(getTodayDateKey());
  const [formReason, setFormReason] = useState('');
  const [formCheckedAttachments, setFormCheckedAttachments] = useState<string[]>([]);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [copiedRequest, setCopiedRequest] = useState(false);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  // Saved requests per user
  const [savedRequests, setSavedRequests] = useState<PreparedLeaveRequest[]>(() =>
    loadPreparedLeaveRequests(activeUser?.id)
  );
  const [showSavedRequests, setShowSavedRequests] = useState(false);

  useEffect(() => {
    setSavedRequests(loadPreparedLeaveRequests(activeUser?.id));
  }, [activeUser?.id]);

  const countsByTier = useMemo(() => {
    const counts: Record<SalaryFilter, number> = {
      all: OFFICIAL_LEAVE_TYPES.length,
      full_pay: 0,
      half_or_tiered: 0,
      unpaid: 0,
    };
    for (const item of OFFICIAL_LEAVE_TYPES) {
      counts[item.salaryTier] += 1;
    }
    return counts;
  }, []);

  const discretionaryCount = useMemo(
    () => OFFICIAL_LEAVE_TYPES.filter((item) => item.grantNature === 'جوازية').length,
    []
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    salaryFilter !== 'all' ||
    groupFilter !== 'all' ||
    grantFilter !== 'all';

  const filteredLeaves = useMemo(() => {
    const q = searchQuery.trim();
    return OFFICIAL_LEAVE_TYPES.filter((item) => {
      if (salaryFilter !== 'all' && item.salaryTier !== salaryFilter) return false;
      if (groupFilter !== 'all' && item.groupLabel !== groupFilter) return false;
      if (grantFilter !== 'all' && item.grantNature !== grantFilter) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.groupLabel,
        item.durationSummary,
        item.salaryLabelAr,
        item.grantNature,
        ...item.durationDetails,
        ...item.conditions,
        ...item.notesAndAttachments,
      ].join(' ');
      return matchesArabicQuery(haystack, q);
    });
  }, [searchQuery, salaryFilter, groupFilter, grantFilter]);

  const formDaysCount = useMemo(
    () => calculateInclusiveDaysBetween(formStartDate, formEndDate),
    [formStartDate, formEndDate]
  );

  const resetAllFilters = () => {
    setSearchQuery('');
    setSalaryFilter('all');
    setGroupFilter('all');
    setGrantFilter('all');
  };

  const toggleExpandCard = (id: string) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyLeaveSummary = async (item: OfficialLeaveTypeItem) => {
    try {
      await navigator.clipboard.writeText(buildLeaveTypeCopyText(item));
      setCopiedCardId(item.id);
      setTimeout(() => setCopiedCardId((cur) => (cur === item.id ? null : cur)), 2000);
    } catch {
      // Ignore clipboard failures gracefully
    }
  };

  const handleExportDirectoryPdf = async () => {
    if (filteredLeaves.length === 0 || isExportingDirectoryPdf) return;
    setIsExportingDirectoryPdf(true);
    try {
      const parts: string[] = [];
      if (salaryFilter !== 'all') parts.push(LEAVE_SALARY_FILTER_LABELS[salaryFilter]);
      if (groupFilter !== 'all') parts.push(groupFilter);
      if (grantFilter !== 'all') parts.push(`صفة: ${grantFilter}`);
      await downloadLeavesDirectoryPdf({
        items: filteredLeaves,
        filterSummary: parts.length > 0 ? parts.join(' · ') : 'الدليل الكامل لجميع الإجازات',
      });
    } finally {
      setIsExportingDirectoryPdf(false);
    }
  };

  const openLeaveRequestModal = (item: OfficialLeaveTypeItem) => {
    const today = getTodayDateKey();
    const suggestedEnd = addDaysToDateKey(today, Math.min(item.defaultDaysCount, 60));
    setRequestLeaveItem(item);
    setFormEmployeeName(activeUser?.name || '');
    setFormCivilId(activeUser?.civilId || '');
    setFormJobTitle(activeUser?.jobTitle || '');
    setFormDepartment(activeUser?.department || '');
    setFormSupervisorName('');
    setFormStartDate(today);
    setFormEndDate(suggestedEnd);
    setFormReason(item.defaultReason);
    setFormCheckedAttachments([...item.notesAndAttachments]);
    setCopiedRequest(false);
    setFormNotice(null);
  };

  const buildCurrentRequestPayload = (): PreparedLeaveRequest | null => {
    if (!requestLeaveItem) return null;
    return {
      id: `leave_req_${Date.now()}`,
      leaveTypeId: requestLeaveItem.id,
      leaveTitle: requestLeaveItem.title,
      salaryLabelAr: requestLeaveItem.salaryLabelAr,
      durationSummary: requestLeaveItem.durationSummary,
      employeeName: formEmployeeName.trim() || activeUser?.name || 'موظف',
      civilId: formCivilId.trim(),
      jobTitle: formJobTitle.trim(),
      department: formDepartment.trim(),
      supervisorName: formSupervisorName.trim(),
      startDate: formStartDate,
      endDate: formEndDate >= formStartDate ? formEndDate : formStartDate,
      daysCount: formDaysCount,
      reason: formReason.trim(),
      checkedAttachments: formCheckedAttachments,
      createdAt: new Date().toISOString(),
    };
  };

  const handleToggleAttachment = (note: string) => {
    setFormCheckedAttachments((prev) =>
      prev.includes(note) ? prev.filter((item) => item !== note) : [...prev, note]
    );
  };

  const handleSaveRequestOnly = () => {
    const payload = buildCurrentRequestPayload();
    if (!payload) return;
    const next = [payload, ...savedRequests].slice(0, 30);
    setSavedRequests(next);
    savePreparedLeaveRequests(activeUser?.id, next);
    setFormNotice('تم حفظ نموذج طلب الإجازة في سجل الطلبات المجهزة.');
  };

  const handleExportRequestPdf = async () => {
    const payload = buildCurrentRequestPayload();
    if (!payload || !requestLeaveItem) return;
    setIsExportingPdf(true);
    setFormNotice(null);
    try {
      const next = [payload, ...savedRequests].slice(0, 30);
      setSavedRequests(next);
      savePreparedLeaveRequests(activeUser?.id, next);
      await downloadOfficialLeaveRequestPdf(payload, requestLeaveItem, activeUser);
      setFormNotice('تم تصدير نموذج طلب الإجازة بصيغة PDF وحفظ نسخة منه في السجل.');
    } catch {
      setFormNotice('تعذر إنشاء ملف PDF حالياً، يمكنك نسخ النص الرسمي أو مشاركته عبر واتساب.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleCopyRequestText = async () => {
    const payload = buildCurrentRequestPayload();
    if (!payload) return;
    const text = buildOfficialLeaveRequestText(payload);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedRequest(true);
      setTimeout(() => setCopiedRequest(false), 2200);
    } catch {
      setFormNotice('تعذر النسخ التلقائي — يرجى استخدام تصدير PDF أو واتساب.');
    }
  };

  const handleDeleteSavedRequest = (id: string) => {
    const next = savedRequests.filter((r) => r.id !== id);
    setSavedRequests(next);
    savePreparedLeaveRequests(activeUser?.id, next);
  };

  const handleReExportSavedRequest = async (req: PreparedLeaveRequest) => {
    const matchedItem =
      OFFICIAL_LEAVE_TYPES.find((t) => t.id === req.leaveTypeId) || OFFICIAL_LEAVE_TYPES[0];
    await downloadOfficialLeaveRequestPdf(req, matchedItem, activeUser);
  };

  const getSalaryTextClass = (tier: LeaveSalaryTier): string => {
    if (tier === 'full_pay') return 'text-emerald-700 dark:text-emerald-400';
    if (tier === 'half_or_tiered') return 'text-amber-700 dark:text-amber-400';
    return 'text-rose-700 dark:text-rose-400';
  };

  const activeRequestWhatsappHref = useMemo(() => {
    const payload = buildCurrentRequestPayload();
    if (!payload) return '#';
    return buildWhatsAppShareHref(buildOfficialLeaveRequestText(payload));
  }, [
    requestLeaveItem,
    formEmployeeName,
    formCivilId,
    formJobTitle,
    formDepartment,
    formSupervisorName,
    formStartDate,
    formEndDate,
    formDaysCount,
    formReason,
    formCheckedAttachments,
  ]);

  return (
    <div className="space-y-6 pb-8" dir="rtl">
      {/* Executive Hero: Institutional Overview & KPI Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 flex flex-col justify-between gap-6">
          <div className="space-y-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                العاصمة · مرجع الإجازات المعتمدة (مجلة المعلم — العدد 1852)
              </p>
              <h1 className="text-xl sm:text-2xl lg:text-[28px] font-bold text-slate-900 dark:text-slate-50 tracking-tight leading-snug">
                دليل أنواع الإجازات ومدتها وشروطها
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                مرجع رقمي منظم ومطابق للنشرة الرسمية؛ يتيح البحث السريع والتصفية حسب نظام الراتب
                والصفة القانونية والتصنيف، مع تعبئة وتصدير نموذج طلب الإجازة الرسمي مباشرة.
              </p>
            </div>

            {/* 4-Column Tabular KPI Strip (Hairline Divided — Zero Nested Cards) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 border-y border-slate-200 dark:border-slate-800 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 dark:divide-slate-800">
              <button
                type="button"
                onClick={() => setSalaryFilter('all')}
                className={`py-3.5 px-3 text-right transition-colors cursor-pointer ${
                  salaryFilter === 'all'
                    ? 'bg-slate-50 dark:bg-slate-800/60'
                    : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                }`}
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  إجمالي الأنواع
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-0.5">
                  {countsByTier.all}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSalaryFilter('full_pay')}
                className={`py-3.5 px-3 text-right transition-colors cursor-pointer ${
                  salaryFilter === 'full_pay'
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                }`}
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  براتب كامل
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {countsByTier.full_pay}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSalaryFilter('half_or_tiered')}
                className={`py-3.5 px-3 text-right transition-colors cursor-pointer ${
                  salaryFilter === 'half_or_tiered'
                    ? 'bg-amber-50/70 dark:bg-amber-950/30'
                    : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                }`}
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  نصف راتب / متدرج
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
                  {countsByTier.half_or_tiered}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSalaryFilter('unpaid')}
                className={`py-3.5 px-3 text-right transition-colors cursor-pointer ${
                  salaryFilter === 'unpaid'
                    ? 'bg-rose-50/70 dark:bg-rose-950/30'
                    : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                }`}
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  بدون راتب
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400 mt-0.5">
                  {countsByTier.unpaid}
                </p>
              </button>
            </div>

          {/* Executive Action Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportDirectoryPdf}
              disabled={isExportingDirectoryPdf || filteredLeaves.length === 0}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold theme-brand-btn text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExportingDirectoryPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>تصدير الدليل PDF</span>
            </button>

            {savedRequests.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSavedRequests((prev) => !prev)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>
                  سجل طلباتي (<span className="font-mono tabular-nums">{savedRequests.length}</span>)
                </span>
              </button>
            )}
          </div>

          {/* Institutional Footnote Strip: Discretionary Leaves (ملاحظة جوازية) */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 px-4 py-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/60 border-r-[3px] border-r-amber-600 dark:border-r-amber-500">
            <div className="flex items-start gap-2.5 min-w-0">
              <Info
                className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-0.5 text-xs leading-relaxed">
                <p className="font-bold text-amber-900 dark:text-amber-200">
                  ملاحظة: {DISCRETIONARY_LEAVE_NOTE_SHORT}
                </p>
                <p className="text-amber-800/90 dark:text-amber-300/90">
                  تخضع الإجازات المصنّفة بصفة «جوازية» لتقدير وموافقة المسؤول المباشر وجهة الإدارة بما يتوافق مع مصلحة العمل والضوابط المعتمدة.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setGrantFilter((prev) => (prev === 'جوازية' ? 'all' : 'جوازية'))
              }
              className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border border-amber-300 dark:border-amber-700/80 bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {grantFilter === 'جوازية'
                  ? 'عرض جميع الإجازات'
                  : `تصفية الجوازية (${discretionaryCount})`}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Saved Prepared Leave Requests Drawer */}
      {showSavedRequests && savedRequests.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                سجل نماذج طلبات الإجازات المجهزة ({savedRequests.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                يمكنك إعادة تنزيل أي نموذج طلب أعددته سابقاً بصيغة PDF فوراً
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSavedRequests(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="إغلاق السجل"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {savedRequests.map((req) => (
              <div
                key={req.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900 dark:text-slate-100">{req.leaveTitle}</p>
                  <p className="text-slate-500 dark:text-slate-400">
                    من <span className="font-mono tabular-nums">{req.startDate}</span> إلى{' '}
                    <span className="font-mono tabular-nums">{req.endDate}</span>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums font-semibold">{req.daysCount}</span> يوماً
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    {req.salaryLabelAr}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleReExportSavedRequest(req)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>تنزيل PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedRequest(req.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    aria-label="حذف الطلب المحفوظ"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Professional Search, Multi-Filter & Layout Command Bar */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        {/* Row 1: Search + View Mode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بنوع الإجازة، المدة، الشرط، أو المستند المطلوب (مثال: مرضية، وضع، حج، طارئة، تعزية)..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pr-10 pl-9 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="مسح البحث"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Grant Nature Filter */}
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'وجوبية', label: 'وجوبية' },
                  { id: 'جوازية', label: 'جوازية', title: DISCRETIONARY_LEAVE_NOTE_SHORT },
                ] as Array<{ id: GrantFilter; label: string; title?: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.title}
                  onClick={() => setGrantFilter(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    grantFilter === opt.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Layout Switcher */}
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setDisplayLayout('cards')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  displayLayout === 'cards'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>بطاقات</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayLayout('table')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  displayLayout === 'table'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>جدول</span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Salary Tier Filter + Category Jump Bar */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-x-auto max-w-full">
              {(['all', 'full_pay', 'half_or_tiered', 'unpaid'] as SalaryFilter[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setSalaryFilter(tier)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    salaryFilter === tier
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {LEAVE_SALARY_FILTER_LABELS[tier]}{' '}
                  <span className="font-mono tabular-nums opacity-75">({countsByTier[tier]})</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>
                النتائج:{' '}
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {filteredLeaves.length}
                </strong>{' '}
                من <span className="font-mono tabular-nums">{OFFICIAL_LEAVE_TYPES.length}</span>
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>إعادة ضبط</span>
                </button>
              )}
            </div>
          </div>

          {/* Domain Group Quick Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {LEAVE_GROUP_FILTERS.map((grp) => {
              const isSelected = groupFilter === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setGroupFilter(grp.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {grp.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Content: Empty State / Executive Cards / Institutional Table */}
      {filteredLeaves.length === 0 ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-6 py-12 text-center space-y-3">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
            لا توجد إجازات مطابقة لمعايير البحث والتصفية الحالية
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            يمكنك إعادة ضبط الفلاتر لعرض كافة أنواع الإجازات الـ 17 المعتمدة في النشرة.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>عرض جميع أنواع الإجازات</span>
          </button>
        </section>
      ) : displayLayout === 'cards' ? (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {filteredLeaves.map((item) => {
            const isExpanded = Boolean(expandedCards[item.id]);
            const hasMoreConditions = item.conditions.length > 3;
            const visibleConditions =
              hasMoreConditions && !isExpanded ? item.conditions.slice(0, 3) : item.conditions;
            const isCopied = copiedCardId === item.id;

            return (
              <article
                key={item.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className="space-y-4">
                  {/* Top Metadata Row — Clean Unboxed Typography */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-200">
                          {String(item.order).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.groupLabel}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className={`font-bold ${getSalaryTextClass(item.salaryTier)}`}>
                          {item.salaryLabelAr}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={
                            item.grantNature === 'جوازية'
                              ? 'font-bold text-amber-700 dark:text-amber-400'
                              : 'font-semibold text-slate-700 dark:text-slate-300'
                          }
                          title={
                            item.grantNature === 'جوازية'
                              ? DISCRETIONARY_LEAVE_NOTE_SHORT
                              : undefined
                          }
                        >
                          {item.grantNature}
                        </span>
                      </div>
                    </div>

                    <h3 className="text-base sm:text-[17px] font-bold text-slate-900 dark:text-slate-50 leading-snug">
                      {item.title}
                    </h3>

                    {item.grantNature === 'جوازية' && (
                      <div className="flex items-center gap-1.5 pt-1 text-[11.5px] font-semibold text-amber-800 dark:text-amber-300">
                        <Info className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                        <span>{DISCRETIONARY_LEAVE_NOTE_SHORT}</span>
                      </div>
                    )}
                  </div>

                  {/* Structured Duration Readout */}
                  <div className="py-3 border-y border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>المدة المقررة</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-relaxed">
                      {item.durationSummary}
                    </p>
                    {item.durationDetails.length > 1 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 pt-1 text-xs text-slate-600 dark:text-slate-300">
                        {item.durationDetails.map((line, i) => (
                          <div key={i} className="leading-relaxed">
                            • {line}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Conditions with Smart Expand/Collapse for Long Policies */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      الشروط والضوابط ({item.conditions.length})
                    </p>
                    <ul className="space-y-1.5 text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                      {visibleConditions.map((cond, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-slate-400 mt-0.5 shrink-0" aria-hidden="true">
                            –
                          </span>
                          <span>{cond}</span>
                        </li>
                      ))}
                    </ul>
                    {hasMoreConditions && (
                      <button
                        type="button"
                        onClick={() => toggleExpandCard(item.id)}
                        className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            <span>طي الشروط الإضافية</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            <span>عرض جميع الشروط ({item.conditions.length})</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Notes & Required Documents */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      الملاحظات والمستندات المطلوبة
                    </p>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.notesAndAttachments.map((note, idx) => (
                        <li key={idx}>• {note}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Executive Action Footer */}
                <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyLeaveSummary(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ الضوابط</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => openLeaveRequestModal(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>تعبئة نموذج الطلب</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        /* Full Institutional Reference Table Matching Official Circular Structure */
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <th className="py-3.5 px-4 whitespace-nowrap w-48">نوع الإجازة</th>
                  <th className="py-3.5 px-4 whitespace-nowrap w-52">المدة</th>
                  <th className="py-3.5 px-4">الشروط والضوابط</th>
                  <th className="py-3.5 px-4 w-60">الملاحظات والمستندات</th>
                  <th className="py-3.5 px-4 whitespace-nowrap text-left">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs align-top">
                {filteredLeaves.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3.5 px-4 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums font-bold">
                          {String(item.order).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            item.grantNature === 'جوازية'
                              ? 'font-bold text-amber-700 dark:text-amber-400'
                              : undefined
                          }
                        >
                          {formatGrantNatureDisplay(item.grantNature)}
                        </span>
                      </div>
                      <p className="font-bold text-slate-900 dark:text-slate-100 text-sm leading-snug">
                        {item.title}
                      </p>
                      <p className={`text-[11px] font-bold ${getSalaryTextClass(item.salaryTier)}`}>
                        {item.salaryLabelAr}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-800 dark:text-slate-200 space-y-1">
                      {item.durationDetails.map((line, idx) => (
                        <p key={idx} className="leading-relaxed font-medium">
                          • {line}
                        </p>
                      ))}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 space-y-1 min-w-[260px]">
                      {item.conditions.map((cond, idx) => (
                        <p key={idx} className="leading-relaxed">
                          – {cond}
                        </p>
                      ))}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 space-y-1 min-w-[200px]">
                      {item.notesAndAttachments.map((note, idx) => (
                        <p key={idx} className="leading-relaxed">
                          • {note}
                        </p>
                      ))}
                    </td>
                    <td className="py-3.5 px-4 text-left whitespace-nowrap">
                      <div className="flex flex-col items-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openLeaveRequestModal(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>تعبئة النموذج</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyLeaveSummary(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                        >
                          {copiedCardId === item.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>تم النسخ</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>نسخ</span>
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-amber-50/50 dark:bg-amber-950/20 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
            <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span>{DISCRETIONARY_LEAVE_FOOTNOTE}</span>
          </div>
        </section>
      )}

      {/* Pre-Filled Official Leave Request Modal */}
      {requestLeaveItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`نموذج طلب إجازة: ${requestLeaveItem.title}`}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  نموذج طلب إجازة رسمي · {requestLeaveItem.salaryLabelAr} ·{' '}
                  <span
                    className={
                      requestLeaveItem.grantNature === 'جوازية'
                        ? 'font-bold text-amber-700 dark:text-amber-400'
                        : undefined
                    }
                  >
                    {formatGrantNatureDisplay(requestLeaveItem.grantNature)}
                  </span>
                </p>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                  {requestLeaveItem.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRequestLeaveItem(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="إغلاق النافذة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Policy Duration Reminder */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                <p className="font-bold text-slate-900 dark:text-slate-100">
                  المدة المقررة في النشرة: {requestLeaveItem.durationSummary}
                </p>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  {requestLeaveItem.conditions[0]}
                </p>
                {requestLeaveItem.grantNature === 'جوازية' && (
                  <p className="pt-1.5 border-t border-slate-200/80 dark:border-slate-800 font-semibold text-amber-800 dark:text-amber-300 flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>{DISCRETIONARY_LEAVE_FOOTNOTE}</span>
                  </p>
                )}
              </div>

              {/* Employee & Dates Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    اسم الموظف
                  </label>
                  <input
                    type="text"
                    value={formEmployeeName}
                    onChange={(e) => setFormEmployeeName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    الرقم المدني
                  </label>
                  <input
                    type="text"
                    value={formCivilId}
                    onChange={(e) => setFormCivilId(e.target.value)}
                    dir="ltr"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    المسمى الوظيفي
                  </label>
                  <input
                    type="text"
                    value={formJobTitle}
                    onChange={(e) => setFormJobTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    جهة العمل / المدرسة
                  </label>
                  <input
                    type="text"
                    value={formDepartment}
                    onChange={(e) => setFormDepartment(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    تاريخ بداية الإجازة
                  </label>
                  <input
                    type="date"
                    value={formStartDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormStartDate(val);
                      if (val && formEndDate < val) setFormEndDate(val);
                    }}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    تاريخ نهاية الإجازة (المدة:{' '}
                    <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formDaysCount}
                    </span>{' '}
                    يوماً)
                  </label>
                  <input
                    type="date"
                    value={formEndDate}
                    min={formStartDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    اسم الرئيس المباشر / مدير المدرسة (اختياري)
                  </label>
                  <input
                    type="text"
                    value={formSupervisorName}
                    onChange={(e) => setFormSupervisorName(e.target.value)}
                    placeholder="مثال: أ. مدير المدرسة / رئيس القسم"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    البيان / سبب الطلب
                  </label>
                  <textarea
                    rows={2}
                    value={formReason}
                    onChange={(e) => setFormReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              {/* Interactive Required Attachments Checklist */}
              <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  قائمة التحقق من المرفقات المطلوبة (من عمود ملاحظات النشرة):
                </p>
                <div className="space-y-2">
                  {requestLeaveItem.notesAndAttachments.map((note, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={formCheckedAttachments.includes(note)}
                        onChange={() => handleToggleAttachment(note)}
                        className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="leading-relaxed">{note}</span>
                    </label>
                  ))}
                </div>
              </div>

              {formNotice && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
                >
                  {formNotice}
                </div>
              )}

              {/* Modal Actions */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportRequestPdf}
                    disabled={isExportingPdf}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold theme-brand-btn text-white disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isExportingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileDown className="w-3.5 h-3.5" />
                    )}
                    <span>تصدير نموذج PDF رسمي</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyRequestText}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedRequest ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>تم نسخ النص</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ النص الرسمي</span>
                      </>
                    )}
                  </button>

                  <a
                    href={activeRequestWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>مشاركة واتساب</span>
                  </a>
                </div>

                <button
                  type="button"
                  onClick={handleSaveRequestOnly}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>حفظ بالسجل</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
