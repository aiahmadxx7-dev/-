/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  Clock,
  Search,
  UserCheck,
  FileText,
  Info,
  CheckCircle2,
  Eye,
  X,
  ShieldCheck,
  Fingerprint,
  Camera,
  Calculator,
} from 'lucide-react';
import { StageReducedHoursPreferences, WorkPunchType } from '../types.ts';
import {
  getFlexibleHoursTable,
  calculateFlexibleDeparture,
  MORNING_PERMISSION_BRACKETS,
} from '../utils/flexibleWorkHours.ts';
import {
  getStageReducedHoursPrefs,
  STAGE_REDUCED_PREFS_EVENT,
} from '../utils/storage.ts';

interface FlexibleWorkHoursTableProps {
  onOpenOriginalImage?: () => void;
  onOpenPresenceModal?: (
    punchType?: WorkPunchType,
    initialTab?: 'verify' | 'manual' | 'calculator' | 'settings'
  ) => void;
  className?: string;
}

export const FlexibleWorkHoursTable: React.FC<FlexibleWorkHoursTableProps> = ({
  onOpenOriginalImage,
  onOpenPresenceModal,
  className = '',
}) => {
  const [selectedGender, setSelectedGender] = useState<'female' | 'male'>('female');
  const [hasMorningPermission, setHasMorningPermission] = useState<boolean>(false);
  const [permissionStart, setPermissionStart] = useState<'07:00' | '07:30' | '08:00'>('07:00');
  const [inputArrival, setInputArrival] = useState<string>('07:15');
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [isImageModalOpen, setIsImageModalOpen] = useState<boolean>(false);
  const [reducedPrefs, setReducedPrefs] = useState<StageReducedHoursPreferences>(() =>
    getStageReducedHoursPrefs()
  );

  useEffect(() => {
    const syncPrefs = () => setReducedPrefs(getStageReducedHoursPrefs());
    window.addEventListener(STAGE_REDUCED_PREFS_EVENT, syncPrefs);
    return () => window.removeEventListener(STAGE_REDUCED_PREFS_EVENT, syncPrefs);
  }, []);

  const tableRows = useMemo(() => getFlexibleHoursTable(), []);

  // Split into 2 columns like official paper
  const firstHalf = useMemo(() => tableRows.slice(0, 31), [tableRows]); // 7:00 to 7:30
  const secondHalf = useMemo(() => tableRows.slice(31), [tableRows]); // 7:31 to 8:00 and 8:01-8:30

  const activeBracket = useMemo(
    () => MORNING_PERMISSION_BRACKETS.find((b) => b.start === permissionStart) || MORNING_PERMISSION_BRACKETS[0],
    [permissionStart]
  );

  // Calculation result (Departure + Presence Proof Time + Morning Permission 07:00 / 07:30 / 08:00 rule)
  const calcResult = useMemo(() => {
    return calculateFlexibleDeparture(inputArrival, selectedGender, {
      hasMorningPermission,
      permissionStart,
      reducedHoursReason: reducedPrefs.reason,
      reductionMinutes: reducedPrefs.reductionMinutes,
      presenceExemptionEnabled: reducedPrefs.presenceExemptionEnabled,
    });
  }, [inputArrival, selectedGender, hasMorningPermission, permissionStart, reducedPrefs]);

  // Filtered rows for fast search
  const filteredRows = useMemo(() => {
    if (!searchFilter.trim()) return null;
    const q = searchFilter.trim();
    return tableRows.filter(
      (r) =>
        r.arrivalTime.includes(q) ||
        r.presenceProofTime.includes(q) ||
        r.femaleDeparture.includes(q) ||
        r.maleDeparture.includes(q)
    );
  }, [tableRows, searchFilter]);

  const handleTogglePermission = (enablePermission: boolean) => {
    setHasMorningPermission(enablePermission);
    if (enablePermission) {
      setInputArrival(activeBracket.defaultReturnTime);
    } else {
      if (inputArrival > '08:30') {
        setInputArrival('07:15');
      }
    }
  };

  const handleSelectPermissionBracket = (start: '07:00' | '07:30' | '08:00') => {
    setHasMorningPermission(true);
    setPermissionStart(start);
    const target = MORNING_PERMISSION_BRACKETS.find((b) => b.start === start);
    if (target) {
      setInputArrival(target.defaultReturnTime);
    }
  };

  const handleOpenImage = () => {
    if (onOpenOriginalImage) {
      onOpenOriginalImage();
    } else {
      setIsImageModalOpen(true);
    }
  };

  const normalizedInputForRow = inputArrival.replace(/^0/, '');

  const timePresets = hasMorningPermission
    ? activeBracket.presets.map((p) => p.value)
    : ['07:00', '07:15', '07:30', '07:45', '08:00', '08:15', '08:30'];

  const [winStart24, winEnd24] = activeBracket.windowRange24.split(' - ');

  return (
    <div className={`space-y-4 text-right select-text ${className}`}>
      {/* Official Header Card */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950 via-teal-950 to-slate-900 text-white shadow-lg border border-emerald-500/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium flex-wrap">
              <span className="font-bold text-amber-300">نشرة توضيحية رقم وت / و / 55</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">التعميم الوزاري رقم (23) لسنة 2024</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-emerald-200">مرونة الحضور 07:00 – 08:30 ص</span>
            </div>
            <h3 className="text-base sm:text-lg font-black mt-1 leading-snug">
              جدول توضيح الحضور والانصراف والاستئذان الصباحي وفقاً لقانون الدوام المرن
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              للعاملين بالعاصمة والمناطق التعليمية الست بالعاصمة
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenImage}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-white/15 self-start sm:self-auto shrink-0 whitespace-nowrap"
            title="معاينة الصورة الأصلية للنشرة الممسوحة ضوئياً"
          >
            <Eye className="w-3.5 h-3.5 text-amber-300" />
            <span>الصورة الأصلية المعتمدة</span>
          </button>
        </div>

        {/* Essential Rules Summary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3 text-[11px]">
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <span className="text-slate-400 block text-[10px]">فترة مرونة الحضور:</span>
              <span className="font-bold text-white font-mono tabular-nums">07:00 ص – 08:30 ص</span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
            <div>
              <span className="text-emerald-300 block text-[10px] font-bold">استئذان بداية (07:00 / 07:30 / 08:00):</span>
              <span className="font-black text-emerald-100">
                يُحسب الانصراف الرسمي من بداية الاستئذان
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <span className="text-slate-400 block text-[10px]">ساعات العمل الرسمية:</span>
              <span className="font-bold text-white font-mono tabular-nums">إناث 6:15 س · ذكور 6:30 س</span>
            </div>
          </div>
        </div>
      </div>

      {/* Official Morning Permission Departure Table (07:00 / 07:30 / 08:00) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <h4 className="font-black text-sm text-slate-900 dark:text-white">
                مواعيد الانصراف مع استئذان بداية الدوام الرسمي (07:00 · 07:30 · 08:00)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                اضغط على أي فترة استئذان لتطبيقها مباشرة في الحاسبة الذكية بالأسفل
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs text-center border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white font-bold text-[11px]">
                <th className="p-2.5 border-l border-slate-800">بداية الاستئذان الصباحي</th>
                <th className="p-2.5 border-l border-slate-800">انصراف الإناث (6:15)</th>
                <th className="p-2.5">انصراف الذكور (6:30)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-[11.5px]">
              {MORNING_PERMISSION_BRACKETS.map((b) => {
                const isSelected = hasMorningPermission && permissionStart === b.start;
                return (
                  <tr
                    key={b.start}
                    onClick={() => handleSelectPermissionBracket(b.start)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 font-black'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="p-2.5 border-l border-slate-200 dark:border-slate-800 font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                      الساعة {b.start}
                    </td>
                    <td className="p-2.5 border-l border-slate-200 dark:border-slate-800 font-mono tabular-nums font-bold text-pink-700 dark:text-pink-300">
                      {b.femaleDeparture12}
                    </td>
                    <td className="p-2.5 font-mono tabular-nums font-bold text-sky-700 dark:text-sky-300">
                      {b.maleDeparture12}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Time Calculator (حاسبة الدوام المرن ووقت الانصراف الذكية) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center font-bold shadow-sm shrink-0">
              <Clock className="w-5 h-5" />
            </span>
            <div>
              <h4 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                حاسبة الدوام المرن واستئذان بداية الدوام والانصراف
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                اختر وقت الحضور أو بداية الاستئذان الصباحي (07:00 / 07:30 / 08:00) لحساب موعد الانصراف بدقة
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Selector: Normal vs Morning Permission */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
              <button
                type="button"
                onClick={() => handleTogglePermission(false)}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  !hasMorningPermission
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                دوام اعتيادي مرن
              </button>
              <button
                type="button"
                onClick={() => handleTogglePermission(true)}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  hasMorningPermission
                    ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                استئذان بداية الدوام
              </button>
            </div>

            {/* Gender Selector Toggle */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">
              <button
                type="button"
                onClick={() => setSelectedGender('female')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedGender === 'female'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                موظفة (6:15 س)
              </button>
              <button
                type="button"
                onClick={() => setSelectedGender('male')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedGender === 'male'
                    ? 'bg-slate-900 dark:bg-slate-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                موظف (6:30 س)
              </button>
            </div>
          </div>
        </div>

        {/* Permission Start Bracket Selector (when Morning Permission is enabled) */}
        {hasMorningPermission && (
          <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="text-xs font-bold text-amber-950 dark:text-amber-200">
              توقيت بداية الاستئذان الصباحي:
            </span>
            <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
              {MORNING_PERMISSION_BRACKETS.map((b) => (
                <button
                  key={b.start}
                  type="button"
                  onClick={() => handleSelectPermissionBracket(b.start)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                    permissionStart === b.start
                      ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-amber-200 dark:border-slate-700 hover:bg-amber-100/50'
                  }`}
                >
                  الساعة {b.start}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input & Result Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          {/* Arrival Input with Presets (6 cols) */}
          <div className="lg:col-span-6 space-y-2 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col justify-between">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {hasMorningPermission
                  ? 'وقت بصمة الدخول الفعلية :'
                  : 'وقت بصمة الحضور الصباحي:'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={inputArrival}
                  onChange={(e) => setInputArrival(e.target.value)}
                  min="06:30"
                  max="11:30"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono tabular-nums font-bold text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>
              {hasMorningPermission && (
                <p className="text-[10.5px] text-amber-700 dark:text-amber-300 mt-1.5 font-medium">
                  بداية الاستئذان الصباحي الساعة <span className="font-mono tabular-nums font-bold">{permissionStart}</span>
                </p>
              )}
            </div>

            {/* Quick Time Preset Buttons */}
            <div className="pt-2">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block mb-1">
                أوقات الحضور الشائعة:
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {timePresets.map((t) => {
                  const isInsideExemptWindow =
                    hasMorningPermission && t >= winStart24 && t <= winEnd24;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setInputArrival(t)}
                      className={`text-[10px] font-mono tabular-nums px-2 py-0.5 rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        inputArrival === t
                          ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                          : isInsideExemptWindow
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Result: Departure Time & Presence Proof (+2:01) Card (6 cols) */}
          <div className="lg:col-span-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-center">
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center justify-center gap-1 mb-1">
                  <Fingerprint className="w-3.5 h-3.5 shrink-0" />
                  <span>بصمة التواجد (+2:01 · 60 د):</span>
                </span>
                <div className="text-lg sm:text-xl font-black font-mono tabular-nums text-amber-700 dark:text-amber-300 tracking-tight">
                  {calcResult.isExemptFromPresence
                    ? 'غير ملزم ✓'
                    : `${calcResult.presenceProofTime12} – ${calcResult.presenceWindowEnd12}`}
                </div>
                <p className="text-[10px] text-slate-600 dark:text-slate-400 font-medium mt-1 line-clamp-2">
                  {calcResult.presenceRuleLabel}
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 block mb-1">
                  موعد الانصراف ({calcResult.genderLabel}):
                </span>
                <div className="text-xl sm:text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                  {calcResult.departureTime12}
                </div>
                <p className="text-[10px] text-slate-600 dark:text-slate-400 font-medium mt-1">
                  مدة الدوام: <strong className="text-slate-800 dark:text-slate-200">{calcResult.workDurationHours}</strong>
                </p>
              </div>
            </div>

            {onOpenPresenceModal && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => onOpenPresenceModal('presence', 'calculator')}
                  className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <Calculator className="w-3.5 h-3.5 shrink-0" />
                  <span>حاسبة التواجد والإعفاء</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPresenceModal('presence', 'verify')}
                  className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <Camera className="w-3.5 h-3.5 shrink-0" />
                  <span>تسجيل بالكاميرا 📸</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPresenceModal('presence', 'manual')}
                  className="py-2 px-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-amber-50 dark:hover:bg-slate-800 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>تسجيل يدوي ✍️</span>
                </button>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-[10px] text-emerald-700 dark:text-emerald-300 font-bold flex items-center justify-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
              <span className="truncate" title={calcResult.statusNote}>
                {calcResult.statusNote}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Official Table Search & Display Section */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-600" />
            <div>
              <h4 className="font-black text-sm text-slate-900 dark:text-white">
                جدول الدوام المرن المعتمد (الحضور والانصراف)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                دقيقة بدقيقة وفق النشرة التوضيحية رقم 55 وضوابط ديوان الخدمة المدنية
              </p>
            </div>
          </div>

          {/* Quick Filter */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute right-3 top-2.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="ابحث عن وقت (مثال: 7:30 أو 1:45)..."
              className="w-full pr-8 pl-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
            {searchFilter && (
              <button
                type="button"
                onClick={() => setSearchFilter('')}
                className="absolute left-2.5 top-2 text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* When Filtered by User Search */}
        {filteredRows ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-center border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white font-bold">
                  <th className="p-2.5 border border-slate-800">وقت الحضور</th>
                  <th className="p-2.5 border border-slate-800 bg-amber-900/70 text-amber-100">
                    بصمة التواجد (+2:01 · 60 د)
                  </th>
                  <th className="p-2.5 border border-slate-800 bg-pink-900/70 text-pink-100">
                    وقت الانصراف (الإناث 6:15)
                  </th>
                  <th className="p-2.5 border border-slate-800 bg-sky-900/70 text-sky-100">
                    وقت الانصراف (الذكور 6:30)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums text-[11px]">
                {filteredRows.map((r, i) => (
                  <tr
                    key={i}
                    className={`hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors ${
                      r.isGracePeriodEnd ? 'bg-amber-100 dark:bg-amber-950/60 font-black' : ''
                    }`}
                  >
                    <td className="p-2 font-bold text-slate-900 dark:text-white border-l border-slate-200 dark:border-slate-800">
                      {r.arrivalTime}
                    </td>
                    <td className="p-2 text-amber-700 dark:text-amber-300 font-bold bg-amber-50/40 dark:bg-amber-950/20 border-l border-slate-200 dark:border-slate-800 whitespace-nowrap">
                      {r.presenceProofTime}
                    </td>
                    <td className="p-2 text-pink-700 dark:text-pink-300 font-bold bg-pink-50/30 dark:bg-pink-950/20 border-l border-slate-200 dark:border-slate-800">
                      {r.femaleDeparture}
                    </td>
                    <td className="p-2 text-sky-700 dark:text-sky-300 font-bold bg-sky-50/30 dark:bg-sky-950/20">
                      {r.maleDeparture}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          /* Side-by-Side Dual Column Official Representation */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* First Column: 07:00 to 07:30 */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs text-center border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold text-[10.5px]">
                    <th className="p-2 border border-slate-800">الحضور</th>
                    <th className="p-2 border border-slate-800 bg-amber-900/70 text-amber-100">
                      التواجد (+2:01)
                    </th>
                    <th className="p-2 border border-slate-800 bg-pink-900/70 text-pink-100">
                      الإناث (6:15)
                    </th>
                    <th className="p-2 border border-slate-800 bg-sky-900/70 text-sky-100">
                      الذكور (6:30)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums text-[11px]">
                  {firstHalf.map((r, idx) => {
                    const isMatched = !hasMorningPermission && normalizedInputForRow === r.arrivalTime;
                    return (
                      <tr
                        key={idx}
                        className={`hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors ${
                          isMatched
                            ? 'bg-amber-200 dark:bg-amber-900/80 font-black text-slate-950 dark:text-amber-100'
                            : idx % 2 === 0
                            ? 'bg-slate-50/50 dark:bg-slate-800/20'
                            : ''
                        }`}
                      >
                        <td className="p-1.5 border-l border-slate-200 dark:border-slate-800 font-bold text-slate-900 dark:text-slate-100">
                          {r.arrivalTime}
                        </td>
                        <td className="p-1.5 border-l border-slate-200 dark:border-slate-800 text-amber-700 dark:text-amber-300 font-bold whitespace-nowrap">
                          {r.presenceProofTime}
                        </td>
                        <td className="p-1.5 border-l border-slate-200 dark:border-slate-800 text-pink-700 dark:text-pink-300 font-bold">
                          {r.femaleDeparture}
                        </td>
                        <td className="p-1.5 text-sky-700 dark:text-sky-300 font-bold">
                          {r.maleDeparture}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Second Column: 07:31 to 08:00 & 08:01-08:30 */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs text-center border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold text-[10.5px]">
                    <th className="p-2 border border-slate-800">الحضور</th>
                    <th className="p-2 border border-slate-800 bg-amber-900/70 text-amber-100">
                      التواجد (+2:01)
                    </th>
                    <th className="p-2 border border-slate-800 bg-pink-900/70 text-pink-100">
                      الإناث (6:15)
                    </th>
                    <th className="p-2 border border-slate-800 bg-sky-900/70 text-sky-100">
                      الذكور (6:30)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums text-[11px]">
                  {secondHalf.map((r, idx) => {
                    const isMatched = !hasMorningPermission && normalizedInputForRow === r.arrivalTime;
                    return (
                      <tr
                        key={idx}
                        className={`hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors ${
                          r.isGracePeriodEnd
                            ? 'bg-amber-100 dark:bg-amber-950/60 font-black text-slate-900 dark:text-amber-200'
                            : isMatched
                            ? 'bg-amber-200 dark:bg-amber-900/80 font-black text-slate-950 dark:text-amber-100'
                            : idx % 2 === 0
                            ? 'bg-slate-50/50 dark:bg-slate-800/20'
                            : ''
                        }`}
                      >
                        <td className="p-1.5 border-l border-slate-200 dark:border-slate-800 font-bold text-slate-900 dark:text-slate-100">
                          {r.arrivalTime}
                        </td>
                        <td className="p-1.5 border-l border-slate-200 dark:border-slate-800 text-amber-700 dark:text-amber-300 font-bold whitespace-nowrap">
                          {r.presenceProofTime}
                        </td>
                        <td className="p-1.5 border-l border-slate-200 dark:border-slate-800 text-pink-700 dark:text-pink-300 font-bold">
                          {r.femaleDeparture}
                        </td>
                        <td className="p-1.5 text-sky-700 dark:text-sky-300 font-bold">
                          {r.maleDeparture}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Note from Circular & Civil Service Commission Regulation */}
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-300 leading-relaxed flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">
              ضوابط الدوام المرن وبصمة التواجد والاستئذان الصباحي (ديوان الخدمة المدنية):
            </p>
            <p className="text-[10.5px] opacity-95">
              - الفترة المرنة المعتمدة للحضور الصباحي: من <span className="font-mono tabular-nums font-bold">07:00 ص</span> إلى <span className="font-mono tabular-nums font-bold">08:30 ص</span> (انصراف 6:15 س للإناث و6:30 س للذكور).
              <br />
              - بصمة إثبات التواجد اليومية: تبدأ بعد مرور <strong>ساعتين ودقيقة (+2:01)</strong> من بصمة الحضور الصباحي ولمدة <strong>60 دقيقة</strong> (أو من 10:01 إلى 11:00 ص للحضور بعد 08:00 ص).
              <br />
              - الحضور في الساعة <span className="font-mono tabular-nums">08:00 ص</span> أو خلالها (<span className="font-mono tabular-nums">08:01 – 08:30 ص</span>): الانصراف الساعة <strong>02:45 م (إناث)</strong> أو <strong>03:00 م (ذكور)</strong>.
              <br />
              - عند الاستئذان الصباحي (07:00 / 07:30 / 08:00): يُحتسب الانصراف الرسمي انطلاقاً من وقت بداية الاستئذان المعتمد.
            </p>
          </div>
        </div>
      </div>

      {/* Built-in Original Scanned Image Modal Viewer */}
      {isImageModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-400" />
                <span className="font-bold text-xs sm:text-sm">
                  النشرة التوضيحية رقم 55 - التعميم الوزاري 23 لسنة 2024 (الدوام المرن)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsImageModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-2 bg-slate-950/50 flex items-center justify-center">
              <img
                src="/assets/aistudio/images_17960ecd.jpeg"
                alt="النشرة التوضيحية رقم 55 - التعميم الوزاري رقم 23 لسنة 2024 - الدوام المرن العاصمة"
                referrerPolicy="no-referrer"
                className="max-w-full max-h-full object-contain rounded-lg shadow-md"
              />
            </div>
            <div className="p-2.5 bg-slate-950 border-t border-slate-800 text-center text-xs text-slate-400">
              صورة أصلية معتمدة من وكيل العاصمة
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
