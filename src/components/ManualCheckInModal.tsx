/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  X,
  Clock,
  CheckCircle2,
  AlertCircle,
  LogIn,
  Fingerprint,
  LogOut,
  Sparkles,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { UserProfile, PresenceAttendanceRecord } from '../types.ts';
import {
  calculatePresenceProofTime,
  calculateFlexibleDeparture,
  MORNING_PERMISSION_BRACKETS,
  isReducedHoursPresenceExempt,
} from '../utils/flexibleWorkHours.ts';
import { getStageReducedHoursPrefs } from '../utils/storage.ts';

interface ManualCheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUser: UserProfile;
  onSaveCheckIn: (record: Omit<PresenceAttendanceRecord, 'id' | 'timestamp'> & { timestamp?: string }) => void;
  currentCheckIn?: PresenceAttendanceRecord | null;
}

export const ManualCheckInModal: React.FC<ManualCheckInModalProps> = ({
  isOpen,
  onClose,
  activeUser,
  onSaveCheckIn,
  currentCheckIn,
}) => {
  // Preset time initial value: extract safely from ISO timestamp first, then fallback
  const initialTime = useMemo(() => {
    if (currentCheckIn?.timestamp) {
      const d = new Date(currentCheckIn.timestamp);
      if (!isNaN(d.getTime())) {
        return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
      }
    }
    if (currentCheckIn?.timeFormatted) {
      const match = currentCheckIn.timeFormatted.match(/(\d{1,2}):(\d{2})/);
      if (match) {
        const h = match[1].padStart(2, '0');
        const m = match[2];
        return `${h}:${m}`;
      }
    }
    return '07:15';
  }, [currentCheckIn]);

  const [selectedTime, setSelectedTime] = useState<string>(initialTime);
  const [hasMorningPermission, setHasMorningPermission] = useState<boolean>(
    () => Boolean(currentCheckIn?.hasMorningPermission)
  );
  const [permissionStart, setPermissionStart] = useState<'07:00' | '07:30' | '08:00'>(() => {
    const saved = currentCheckIn?.permissionStartTime;
    if (saved === '07:30' || saved === '08:00') return saved;
    return '07:00';
  });
  const [selectedGender, setSelectedGender] = useState<'female' | 'male'>(() => {
    const isMale = activeUser.gender === 'male' || activeUser.gender === 'ذكر';
    return isMale ? 'male' : 'female';
  });

  const [reason, setReason] = useState<string>('بصمة جهاز المدرسة / ديوان الوزارة المعتمد');
  const [customNote, setCustomNote] = useState<string>('');
  const [isSavedSuccess, setIsSavedSuccess] = useState<boolean>(false);

  const activeBracket = useMemo(
    () => MORNING_PERMISSION_BRACKETS.find((b) => b.start === permissionStart) || MORNING_PERMISSION_BRACKETS[0],
    [permissionStart]
  );

  const handleToggleMorningPermission = (enabled: boolean) => {
    setHasMorningPermission(enabled);
    if (enabled) {
      setReason(`استئذان صباحي رسمي (بداية الاستئذان الساعة ${permissionStart} ص)`);
      setSelectedTime(activeBracket.defaultReturnTime);
    } else {
      setReason('بصمة جهاز المدرسة / ديوان الوزارة المعتمد');
      if (selectedTime > '08:30') {
        setSelectedTime('07:15');
      }
    }
  };

  const handleSelectPermissionStart = (start: '07:00' | '07:30' | '08:00') => {
    setHasMorningPermission(true);
    setPermissionStart(start);
    setReason(`استئذان صباحي رسمي (بداية الاستئذان الساعة ${start} ص)`);
    const bracket = MORNING_PERMISSION_BRACKETS.find((b) => b.start === start);
    if (bracket) {
      setSelectedTime(bracket.defaultReturnTime);
    }
  };

  // Quick preset arrival times (adapts to normal flexible window vs selected morning permission bracket)
  const quickPresets = hasMorningPermission
    ? activeBracket.presets
    : [
        { label: '07:00 ص', value: '07:00', desc: 'بداية المرونة' },
        { label: '07:15 ص', value: '07:15', desc: 'دوام مبكر' },
        { label: '07:30 ص', value: '07:30', desc: 'منتصف المرونة' },
        { label: '07:45 ص', value: '07:45', desc: 'مرونة اعتيادية' },
        { label: '08:00 ص', value: '08:00', desc: 'نهاية المرونة' },
        { label: '08:30 ص', value: '08:30', desc: 'نهاية السماح' },
      ];

  const reducedPrefs = useMemo(() => getStageReducedHoursPrefs(), [isOpen]);
  const isReducedPresenceExempt = isReducedHoursPresenceExempt(
    reducedPrefs.reason,
    reducedPrefs.reductionMinutes,
    reducedPrefs.presenceExemptionEnabled
  );

  // Auto-calculate presence proof time & exemption status
  const presenceCalc = useMemo(() => {
    return calculatePresenceProofTime(selectedTime, {
      hasMorningPermission,
      permissionStart,
      reducedHoursReason: reducedPrefs.reason,
      reductionMinutes: reducedPrefs.reductionMinutes,
      presenceExemptionEnabled: reducedPrefs.presenceExemptionEnabled,
    });
  }, [selectedTime, hasMorningPermission, permissionStart, reducedPrefs]);

  // Auto-calculate check-out departure time
  const departureCalc = useMemo(() => {
    return calculateFlexibleDeparture(selectedTime, selectedGender, {
      hasMorningPermission,
      permissionStart,
      reducedHoursReason: reducedPrefs.reason,
      reductionMinutes: reducedPrefs.reductionMinutes,
      presenceExemptionEnabled: reducedPrefs.presenceExemptionEnabled,
    });
  }, [selectedTime, selectedGender, hasMorningPermission, permissionStart, reducedPrefs]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const [hStr, mStr] = selectedTime.split(':');
    const hour = parseInt(hStr || '7', 10);
    const minute = parseInt(mStr || '15', 10);

    // Build timestamp for today at the selected hour & minute
    const now = new Date();
    const punchDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0);

    const timeFormatted = punchDate.toLocaleTimeString('ar-KW', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const dateFormatted = punchDate.toLocaleDateString('ar-KW');
    const verificationCode = `KW-MANUAL-IN-${punchDate.getFullYear()}${(punchDate.getMonth() + 1)
      .toString()
      .padStart(2, '0')}${punchDate.getDate().toString().padStart(2, '0')}-${Date.now().toString().slice(-4)}`;

    const presenceSummaryText = presenceCalc.isExemptFromPresence
      ? hasMorningPermission && !isReducedPresenceExempt
        ? `غير ملزم ببصمة تواجد (بصمة خلال ${presenceCalc.presenceWindowRange24} مع استئذان ${permissionStart})`
        : presenceCalc.exemptionReason || 'غير ملزم ببصمة تواجد ✓'
      : `فترة التواجد (${presenceCalc.presenceWindowRange24})`;

    const fullNotes = customNote.trim()
      ? `${reason} - ${customNote.trim()} · ${presenceSummaryText}`
      : `${reason} · ${presenceSummaryText} · الانصراف (${departureCalc.departureTime12})`;

    const newRecord: Omit<PresenceAttendanceRecord, 'id' | 'timestamp'> & { timestamp: string } = {
      userId: activeUser.id,
      userName: activeUser.name,
      civilId: activeUser.civilId || activeUser.employeeNumber || 'غير مسجل',
      department: activeUser.department,
      jobTitle: activeUser.jobTitle,
      timeFormatted,
      dateFormatted,
      method: 'manual',
      deviceInfo: hasMorningPermission
        ? `تسجيل يدوي معتمد (استئذان بداية الدوام ${permissionStart} ص)`
        : 'تسجيل يدوي معتمد (بصمة الدوام المرن)',
      gpsLocation: 'مقر العمل المعتمد - العاصمة (توثيق إداري)',
      verificationCode,
      status: 'verified',
      punchType: 'check_in',
      notes: fullNotes,
      hasMorningPermission,
      permissionStartTime: hasMorningPermission ? permissionStart : undefined,
      isPresenceExempt: Boolean(presenceCalc.isExemptFromPresence),
      presenceExemptionReason: presenceCalc.exemptionReason,
      timestamp: punchDate.toISOString(),
    };

    onSaveCheckIn(newRecord);
    setIsSavedSuccess(true);
    setTimeout(() => {
      setIsSavedSuccess(false);
      onClose();
    }, 1200);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-fade-in overflow-y-auto">
      <div className="bg-slate-900 w-full max-w-lg rounded-[32px] border border-emerald-500/60 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col text-white my-4 max-h-[92vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-amber-500 p-0.5 shadow-md flex items-center justify-center shrink-0">
              <div className="w-full h-full rounded-[14px] bg-slate-950 flex items-center justify-center">
                <LogIn className="w-5 h-5 text-emerald-400" />
              </div>
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-white">
                تسجيل دخول وحضور يدوي للبصمة
              </h3>
              <p className="text-[11px] text-slate-300">
                احتساب نافذة التواجد واستئذان بداية الدوام (07:00 / 07:30 / 08:00) والانصراف فورياً
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4 flex-1">
          {isSavedSuccess ? (
            <div className="p-6 rounded-3xl bg-emerald-950/80 border border-emerald-500 text-center space-y-3 animate-in zoom-in-95 duration-200">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-slate-950 flex items-center justify-center mx-auto shadow-lg">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>
              <h4 className="text-base font-black text-white">
                تم اعتماد وحفظ تسجيل الدخول بنجاح!
              </h4>
              <div className="space-y-1 text-xs text-emerald-200">
                <p>
                  وقت بصمة الدخول المسجل: <strong className="font-mono tabular-nums">{selectedTime}</strong>
                </p>
                <p>
                  موعد الانصراف المسائي:{' '}
                  <strong className="font-mono tabular-nums">{departureCalc.departureTime12}</strong>
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              {/* Employee Summary Row */}
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
                    {activeUser.name.slice(0, 1)}
                  </div>
                  <div>
                    <span className="font-bold text-white block">{activeUser.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                      المدني: {activeUser.civilId || activeUser.employeeNumber}
                    </span>
                  </div>
                </div>
                <span className="text-[11px] text-emerald-400 font-medium">
                  {activeUser.department}
                </span>
              </div>

              {/* Morning Permission Toggle & Start Time Selector (07:00 / 07:30 / 08:00) */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    <span>نوع الحضور الصباحي اليوم:</span>
                  </span>
                  {hasMorningPermission && (
                    <span className="text-[10.5px] text-amber-300 font-mono tabular-nums">
                      استئذان بداية {permissionStart}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleMorningPermission(false)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      !hasMorningPermission
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    حضور مرن اعتيادي
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleMorningPermission(true)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      hasMorningPermission
                        ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    استئذان بداية الدوام
                  </button>
                </div>

                {hasMorningPermission && (
                  <div className="space-y-2 pt-1">
                    <span className="text-[10.5px] text-slate-300 font-bold block">
                      اختر توقيت بداية الاستئذان الصباحي:
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {MORNING_PERMISSION_BRACKETS.map((b) => (
                        <button
                          key={b.start}
                          type="button"
                          onClick={() => handleSelectPermissionStart(b.start)}
                          className={`py-1.5 px-2 rounded-xl text-[11px] font-mono tabular-nums transition-colors cursor-pointer flex flex-col items-center ${
                            permissionStart === b.start
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-400 font-black'
                              : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                          }`}
                        >
                          <span>{b.start}</span>
                          <span className="text-[9px] opacity-85">بداية الاستئذان</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Time Selection Box */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-emerald-400" />
                    <span>
                      {hasMorningPermission
                        ? 'وقت بصمة الدخول الفعلية :'
                        : 'وقت تسجيل الحضور الصباحي الفعلي:'}
                    </span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                    {hasMorningPermission
                      ? `استئذان بداية: ${permissionStart}`
                      : 'المرونة: 07:00 – 08:30 ص'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="time"
                    value={selectedTime}
                    onChange={(e) => setSelectedTime(e.target.value)}
                    required
                    className="flex-1 px-4 py-3 rounded-xl border border-emerald-500/60 bg-slate-900 text-emerald-300 font-mono tabular-nums font-black text-xl text-center focus:ring-2 focus:ring-emerald-400 focus:outline-none"
                  />
                  <div className="text-right text-xs">
                    <span className="text-[10px] text-slate-400 block">التوقيت المحدد:</span>
                    <strong className="text-white text-sm font-bold font-mono tabular-nums">
                      {selectedTime}
                    </strong>
                  </div>
                </div>

                {/* Quick Presets Buttons */}
                <div>
                  <span className="text-[10.5px] text-slate-400 block mb-1.5">
                    {hasMorningPermission
                      ? 'أوقات سريعة لبصمة الدخول الفعلية :'
                      : 'أوقات سريعة شائعة وفق الدوام المرن:'}
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {quickPresets.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setSelectedTime(preset.value)}
                        className={`py-1.5 px-1 rounded-xl text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer flex flex-col items-center ${
                          selectedTime === preset.value
                            ? 'bg-emerald-600 text-white shadow-md border border-emerald-400'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                        }`}
                      >
                        <span>{preset.label}</span>
                        <span className="text-[8.5px] opacity-80 font-sans">{preset.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Gender Toggle for Exact Work Duration */}
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300">ساعات الدوام المقررة:</span>
                  <span className="text-[10.5px] text-slate-400">
                    {selectedGender === 'female' ? '6 ساعات و15 دقيقة (إناث)' : '6 ساعات و30 دقيقة (ذكور)'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedGender('female')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      selectedGender === 'female'
                        ? 'bg-pink-600 text-white shadow-md'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    <span>إناث (6:15 ساعات)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedGender('male')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      selectedGender === 'male'
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    <span>ذكور (6:30 ساعات)</span>
                  </button>
                </div>
              </div>

              {/* LIVE AUTO-CALCULATION DISPLAY BOX (الاحتساب الفوري) */}
              <div className="p-4 rounded-3xl bg-slate-950 border border-emerald-500/35 space-y-3 shadow-xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-black text-white">
                      النتيجة المحسوبة فورياً (ضوابط الدوام المرن)
                    </span>
                  </div>
                  <span className="text-[10px] text-emerald-300 font-medium">حساب آلي</span>
                </div>

                {/* Departure Target Box */}
                <div className="p-3 rounded-2xl bg-rose-950/40 border border-rose-500/40 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] text-rose-300 font-bold flex items-center gap-1">
                      <LogOut className="w-3.5 h-3.5 text-rose-400" />
                      <span>بصمة الانصراف والخروج المقررة:</span>
                    </span>
                    <span className="text-[9.5px] text-rose-200">{departureCalc.workDurationHours}</span>
                  </div>
                  <p className="text-lg font-black font-mono tabular-nums text-rose-400">
                    {departureCalc.departureTime12}
                  </p>
                  <p className="text-[10px] text-rose-200/80">{departureCalc.statusNote}</p>
                </div>
              </div>

              {/* Reason / Official Note */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300">
                  سبب أو مرجع التسجيل اليدوي:
                </label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-xs text-white font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="بصمة جهاز المدرسة / ديوان الوزارة المعتمد">
                    بصمة جهاز المدرسة / ديوان الوزارة المعتمد
                  </option>
                  <option value="استئذان صباحي رسمي (بداية الاستئذان الساعة 07:00 ص)">
                    استئذان صباحي رسمي (بداية الاستئذان الساعة 07:00 ص)
                  </option>
                  <option value="استئذان صباحي رسمي (بداية الاستئذان الساعة 07:30 ص)">
                    استئذان صباحي رسمي (بداية الاستئذان الساعة 07:30 ص)
                  </option>
                  <option value="استئذان صباحي رسمي (بداية الاستئذان الساعة 08:00 ص)">
                    استئذان صباحي رسمي (بداية الاستئذان الساعة 08:00 ص)
                  </option>
                  <option value="إذن عمل رسمي / تكليف إداري معتمد">
                    إذن عمل رسمي / تكليف إداري معتمد
                  </option>
                  <option value="عطل فني مؤقت في جهاز البصمة البيومترية">
                    عطل فني مؤقت في جهاز البصمة البيومترية
                  </option>
                  <option value="مهمة عمل خارجية معتمدة من الإدارة">
                    مهمة عمل خارجية معتمدة من الإدارة
                  </option>
                  <option value="تسجيل وتوثيق يدوي معتمد من رئيس القسم">
                    تسجيل وتوثيق يدوي معتمد من رئيس القسم
                  </option>
                </select>

                <input
                  type="text"
                  placeholder="ملاحظة إضافية (اختياري، مثلاً: رقم الاستئذان أو اسم المدرسة)"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-950 text-xs text-white placeholder-slate-500 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 rounded-2xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-[2] py-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-emerald-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4 text-slate-950" />
                  <span>اعتماد وحفظ تسجيل الدخول للبصمة ✓</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
