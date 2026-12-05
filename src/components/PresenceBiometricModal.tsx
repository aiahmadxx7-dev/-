/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Fingerprint,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Building,
  Sparkles,
  MapPin,
  Check,
  Smartphone,
  Printer,
  Copy,
  AlertCircle,
  Bell,
  Volume2,
  Sliders,
  Calendar,
  LogIn,
  LogOut,
  Calculator,
  Lock,
  Unlock,
  Square,
} from 'lucide-react';
import {
  UserProfile,
  PresenceAttendanceRecord,
  PresenceReminderSettings,
  WorkPunchType,
  WorkPermissionRecord,
  SchoolStageType,
  ReducedHoursReason,
  ReducedHoursAmount,
  ReducedHoursPlacement,
  StageReducedHoursPreferences,
} from '../types.ts';
import {
  getPresenceSettings,
  savePresenceSettings,
  getStageReducedHoursPrefs,
  saveStageReducedHoursPrefs,
  applyPresenceModeAndNotify,
  STAGE_REDUCED_PREFS_EVENT,
  WORK_PERMISSIONS_UPDATED_EVENT,
  getTodayWorkPermission,
  isEligiblePresenceExemptionReason,
} from '../utils/storage.ts';
import {
  getPresenceProofStatusFromRecord,
  calculatePresenceProofTime,
  calculateFlexibleDeparture,
  evaluateWorkPermissionPresenceExemption,
  clampCheckOutTimeHHMM,
  clampMorningCheckInTimeHHMM,
  getCheckOutQuickPresets,
  getMaxCheckOutCutoff,
  MORNING_PERMISSION_BRACKETS,
  PRESENCE_PERMISSION_WINDOW_OPTIONS,
  evaluateManualPresencePunch,
  extractArrivalHHMMFromRecord,
  formatTimeHHMM12Ar,
  parseHHMMToMinutes,
  EVENING_DEPARTURE_PREVIEW_PRESETS,
  isReducedHoursPresenceExempt,
  calculateStageReducedScheduleAndAbsence,
  STAGE_FLEXIBLE_GRACE_CONFIGS,
  STAGE_PRESENCE_CONFIGS,
  REDUCED_HOURS_REASONS,
  type OptionalPresencePermissionTime,
} from '../utils/flexibleWorkHours.ts';
import { QuickWorkPermissionPanel } from './QuickWorkPermissionPanel.tsx';
import {
  AttendanceSirenSettings,
  AttendanceSirenTone,
  ATTENDANCE_SIREN_UPDATED_EVENT,
  SIREN_TONE_OPTIONS,
  attendanceSirenEngine,
  clearFiredSirenKeysForKindToday,
  getAttendanceSirenSettings,
  saveAttendanceSirenSettings,
} from '../utils/attendanceSiren.ts';

const STAGE_ORDER: SchoolStageType[] = ['رياض أطفال', 'ابتدائي', 'متوسط', 'ثانوي'];

interface PresenceBiometricModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUser: UserProfile;
  onSavePresence: (record: Omit<PresenceAttendanceRecord, 'id' | 'timestamp'> & { timestamp?: string }) => void;
  todayRecord?: PresenceAttendanceRecord | null;
  initialPunchType?: WorkPunchType;
  initialTab?: 'verify' | 'manual' | 'calculator' | 'settings';
  todayPunches?: {
    checkIn: PresenceAttendanceRecord | null;
    presence: PresenceAttendanceRecord | null;
    checkOut: PresenceAttendanceRecord | null;
  };
  shiftGender?: 'female' | 'male';
  onChangeShiftGender?: (gender: 'female' | 'male') => void;
  previewArrivalTime?: string;
  onChangePreviewArrivalTime?: (timeHHMM: string) => void;
}

export const PresenceBiometricModal: React.FC<PresenceBiometricModalProps> = ({
  isOpen,
  onClose,
  activeUser,
  onSavePresence,
  todayRecord,
  initialPunchType = 'check_in',
  initialTab = 'verify',
  todayPunches,
  shiftGender,
  onChangeShiftGender,
  previewArrivalTime,
  onChangePreviewArrivalTime,
}) => {
  // Device mode detection (iPhone vs Android)
  const [deviceMode] = useState<'iphone' | 'android'>(() => {
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent || '';
      if (/Android/i.test(ua)) return 'android';
      if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
        return 'iphone';
      }
    }
    return 'iphone';
  });

  // Current punch type being recorded or viewed (Check-In, Presence Proof, or Check-Out)
  const [selectedPunchType, setSelectedPunchType] = useState<WorkPunchType>(
    initialPunchType === 'check_out'
      ? 'check_out'
      : initialPunchType === 'presence'
      ? 'presence'
      : 'check_in'
  );

  // GPS school/ministry verification
  const [gpsLocationText, setGpsLocationText] = useState<string>(
    'نطاق مقر العمل المعتمد - العاصمة (دقة 3 أمتار)'
  );
  const [isCheckingGps, setIsCheckingGps] = useState<boolean>(false);

  // Verification states
  const [scanStatus, setScanStatus] = useState<'idle' | 'scanning' | 'success'>('idle');
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [verifiedRecord, setVerifiedRecord] = useState<PresenceAttendanceRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Tabs: Instant punch verification vs Manual check-in vs Presence Mode Calculator vs Reminder settings
  const [activeTab, setActiveTab] = useState<'verify' | 'manual' | 'calculator' | 'settings'>(initialTab);
  const [reminderSettings, setReminderSettings] = useState<PresenceReminderSettings>(getPresenceSettings);
  const [settingsSavedToast, setSettingsSavedToast] = useState<boolean>(false);
  const [sirenSettings, setSirenSettings] = useState<AttendanceSirenSettings>(() =>
    getAttendanceSirenSettings(activeUser.id)
  );
  const [sirenPlayback, setSirenPlayback] = useState(() => attendanceSirenEngine.getState());

  useEffect(() => {
    setSirenSettings(getAttendanceSirenSettings(activeUser.id));
    const onSync = () => setSirenSettings(getAttendanceSirenSettings(activeUser.id));
    window.addEventListener(ATTENDANCE_SIREN_UPDATED_EVENT, onSync);
    const unsub = attendanceSirenEngine.subscribe(setSirenPlayback);
    return () => {
      window.removeEventListener(ATTENDANCE_SIREN_UPDATED_EVENT, onSync);
      unsub();
    };
  }, [activeUser.id]);

  // Manual Check-In state with auto-calculation & Morning Permission (07:00 / 07:30 / 08:00) support
  const [manualTime, setManualTime] = useState<string>('07:15');
  const [manualCheckInClampNotice, setManualCheckInClampNotice] = useState<string | null>(null);
  const handleChangeManualCheckInTime = (nextRaw: string) => {
    const clamped = clampMorningCheckInTimeHHMM(nextRaw, '08:30');
    setManualTime(clamped.clampedTime24);
    setManualCheckInClampNotice(clamped.wasClamped ? clamped.clampNoticeAr : null);
  };
  const [manualHasPermission, setManualHasPermission] = useState<boolean>(
    () => Boolean(todayPunches?.checkIn?.hasMorningPermission)
  );
  const [manualPermissionStart, setManualPermissionStart] = useState<'07:00' | '07:30' | '08:00'>(() => {
    const saved = todayPunches?.checkIn?.permissionStartTime;
    if (saved === '07:30' || saved === '08:00') return saved;
    return '07:00';
  });
  const [manualGender, setManualGender] = useState<'female' | 'male'>(() => {
    const isMale = activeUser.gender === 'male' || activeUser.gender === 'ذكر';
    return isMale ? 'male' : 'female';
  });
  const [manualReason, setManualReason] = useState<string>('بصمة جهاز المدرسة / ديوان الوزارة المعتمد');
  const [manualCustomNote, setManualCustomNote] = useState<string>('');

  const activeManualBracket = React.useMemo(
    () =>
      MORNING_PERMISSION_BRACKETS.find((b) => b.start === manualPermissionStart) ||
      MORNING_PERMISSION_BRACKETS[0],
    [manualPermissionStart]
  );

  const handleToggleManualPermission = (enabled: boolean) => {
    setManualHasPermission(enabled);
    if (enabled) {
      setManualReason(`استئذان صباحي رسمي (بداية الاستئذان الساعة ${manualPermissionStart} ص)`);
      setManualTime(activeManualBracket.defaultReturnTime);
    } else {
      setManualReason('بصمة جهاز المدرسة / ديوان الوزارة المعتمد');
      if (manualTime > '08:30') {
        setManualTime('07:15');
      }
    }
  };

  const handleSelectManualPermissionStart = (start: '07:00' | '07:30' | '08:00') => {
    setManualHasPermission(true);
    setManualPermissionStart(start);
    setManualReason(`استئذان صباحي رسمي (بداية الاستئذان الساعة ${start} ص)`);
    const bracket = MORNING_PERMISSION_BRACKETS.find((b) => b.start === start);
    if (bracket) {
      setManualTime(bracket.defaultReturnTime);
    }
  };

  // Dedicated Manual Presence Proof ('إثبات التواجد') state with Optional Employee Permission Time (07:00, 07:30, 08:00)
  const [presenceOptionalPermission, setPresenceOptionalPermission] =
    useState<OptionalPresencePermissionTime>(() => {
      const savedPresPerm = todayPunches?.presence?.permissionStartTime;
      if (savedPresPerm === '07:00' || savedPresPerm === '07:30' || savedPresPerm === '08:00') {
        return savedPresPerm;
      }
      const savedCheckInPerm = todayPunches?.checkIn?.permissionStartTime;
      if (
        todayPunches?.checkIn?.hasMorningPermission &&
        (savedCheckInPerm === '07:00' || savedCheckInPerm === '07:30' || savedCheckInPerm === '08:00')
      ) {
        return savedCheckInPerm;
      }
      return '';
    });

  const [presencePunchTime, setPresencePunchTime] = useState<string>('09:15');
  const [presenceManualReason, setPresenceManualReason] = useState<string>(
    'توثيق بصمة إثبات التواجد بجهاز المدرسة / ديوان الوزارة'
  );
  const [presenceManualNote, setPresenceManualNote] = useState<string>('');

  const activePresencePermOption = React.useMemo(
    () =>
      PRESENCE_PERMISSION_WINDOW_OPTIONS.find(
        (opt) => opt.permissionStart === presenceOptionalPermission
      ) || null,
    [presenceOptionalPermission]
  );

  const handleSelectPresencePermission = (perm: OptionalPresencePermissionTime) => {
    setPresenceOptionalPermission(perm);
    if (perm === '07:00' || perm === '07:30' || perm === '08:00') {
      const opt = PRESENCE_PERMISSION_WINDOW_OPTIONS.find((o) => o.permissionStart === perm);
      if (opt) {
        setPresencePunchTime(opt.defaultPunchTime);
      }
      setPresenceManualReason(`إثبات تواجد مع استئذان صباحي رسمي (موعد الاستئذان ${perm})`);
    } else {
      setPresenceManualReason('توثيق بصمة إثبات التواجد بجهاز المدرسة / ديوان الوزارة');
    }
  };

  const [reducedPrefs, setReducedPrefs] = useState<StageReducedHoursPreferences>(() =>
    getStageReducedHoursPrefs()
  );
  const [todayPermission, setTodayPermission] = useState<WorkPermissionRecord | null>(() =>
    getTodayWorkPermission(activeUser.id)
  );
  const [isQuickPermOpen, setIsQuickPermOpen] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setReducedPrefs(getStageReducedHoursPrefs());
      setTodayPermission(getTodayWorkPermission(activeUser.id));
    }
    const handlePrefsUpdate = () => setReducedPrefs(getStageReducedHoursPrefs());
    const handlePermUpdate = () => setTodayPermission(getTodayWorkPermission(activeUser.id));
    window.addEventListener(STAGE_REDUCED_PREFS_EVENT, handlePrefsUpdate);
    window.addEventListener(WORK_PERMISSIONS_UPDATED_EVENT, handlePermUpdate);
    return () => {
      window.removeEventListener(STAGE_REDUCED_PREFS_EVENT, handlePrefsUpdate);
      window.removeEventListener(WORK_PERMISSIONS_UPDATED_EVENT, handlePermUpdate);
    };
  }, [isOpen, activeUser.id]);

  const isReducedPresenceExempt = isReducedHoursPresenceExempt(
    reducedPrefs.reason,
    reducedPrefs.reductionMinutes,
    reducedPrefs.presenceExemptionEnabled
  );

  // Presence Biometric Mode & Exemption Calculator Tab State
  const [calcReason, setCalcReason] = useState<ReducedHoursReason>(() => reducedPrefs.reason);
  const [calcStage, setCalcStage] = useState<SchoolStageType>(() => reducedPrefs.stage);
  const [calcReductionMinutes, setCalcReductionMinutes] = useState<ReducedHoursAmount>(
    () => reducedPrefs.reductionMinutes
  );
  const [calcPlacement, setCalcPlacement] = useState<ReducedHoursPlacement>(() => reducedPrefs.placement);
  const [calcExemptionEnabled, setCalcExemptionEnabled] = useState<boolean>(() =>
    isEligiblePresenceExemptionReason(reducedPrefs.reason)
      ? reducedPrefs.presenceExemptionEnabled !== false
      : false
  );
  const [calcArrivalTime, setCalcArrivalTime] = useState<string>(() =>
    STAGE_PRESENCE_CONFIGS[reducedPrefs.stage]?.officialStart24 || '07:15'
  );
  const [calcHasMorningPermission, setCalcHasMorningPermission] = useState<boolean>(false);
  const [calcPermissionStart, setCalcPermissionStart] = useState<'07:00' | '07:30' | '08:00'>('07:00');
  const [calcSavedNotice, setCalcSavedNotice] = useState<string | null>(null);

  const isCalcCategoryEligible = isEligiblePresenceExemptionReason(calcReason);
  const effectiveCalcExemption = isCalcCategoryEligible && calcExemptionEnabled;

  const handleSelectCalcReason = (reason: ReducedHoursReason) => {
    setCalcReason(reason);
    const eligible = isEligiblePresenceExemptionReason(reason);
    if (reason === 'none') {
      setCalcReductionMinutes(0);
      setCalcExemptionEnabled(false);
    } else {
      setCalcReductionMinutes((prev) => (prev === 0 ? 120 : prev));
      // Enforce strict rule: lock & exclude exemption for maternity/medical; auto-enable toggle for disability/caregiver
      setCalcExemptionEnabled(eligible);
    }
    setCalcSavedNotice(null);
  };

  const handleSelectCalcStage = (stage: SchoolStageType) => {
    setCalcStage(stage);
    setCalcArrivalTime(STAGE_PRESENCE_CONFIGS[stage]?.officialStart24 || '07:15');
    setCalcSavedNotice(null);
  };

  const calcScheduleResult = React.useMemo(
    () =>
      calculateStageReducedScheduleAndAbsence({
        stage: calcStage,
        reductionMinutes: calcReason === 'none' ? 0 : calcReductionMinutes,
        placement: calcPlacement,
        reason: calcReason,
        presenceExemptionEnabled: effectiveCalcExemption,
        actualArrival24: calcArrivalTime,
        hasMorningPermission: calcHasMorningPermission,
        permissionStartTime24: calcPermissionStart,
      }),
    [
      calcStage,
      calcReason,
      calcReductionMinutes,
      calcPlacement,
      effectiveCalcExemption,
      calcArrivalTime,
      calcHasMorningPermission,
      calcPermissionStart,
    ]
  );

  const handleSaveAndLinkPresenceMode = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const nextPrefs: StageReducedHoursPreferences = {
      stage: calcStage,
      reductionMinutes: calcReason === 'none' ? 0 : calcReductionMinutes,
      placement: calcPlacement,
      reason: calcReason,
      presenceExemptionEnabled: isCalcCategoryEligible ? calcExemptionEnabled : false,
    };
    const permStart12 =
      calcPermissionStart === '07:00'
        ? '07:00 ص'
        : calcPermissionStart === '07:30'
        ? '07:30 ص'
        : '08:00 ص';

    const saved = applyPresenceModeAndNotify(nextPrefs, {
      windowRange12Ar: calcScheduleResult.presenceWindowRange12Ar,
      arrival12Ar: calcScheduleResult.actualArrival12Ar,
      hasMorningPermission: calcHasMorningPermission,
      permissionStart12Ar: permStart12,
    });
    setReducedPrefs(saved);
    setCalcSavedNotice(
      effectiveCalcExemption
        ? 'تم اعتماد وضع «معفي من بصمة التواجد» وتحديث بطاقة الدوام وحاسبة المراحل ومركز الإشعارات ✓'
        : `تم اعتماد وضع البصمة الإلزامية (${calcScheduleResult.presenceWindowRange12Ar}) وإرسال التنبيه للنظام ✓`
    );
    playChime(deviceMode, true);
    setTimeout(() => setCalcSavedNotice(null), 5000);
  };

  const presenceManualEval = React.useMemo(
    () =>
      evaluateManualPresencePunch(
        presencePunchTime,
        presenceOptionalPermission,
        todayPunches?.checkIn,
        reducedPrefs
      ),
    [presencePunchTime, presenceOptionalPermission, todayPunches?.checkIn, reducedPrefs]
  );

  const manualPresenceCalc = React.useMemo(
    () =>
      calculatePresenceProofTime(manualTime, {
        hasMorningPermission: manualHasPermission,
        permissionStart: manualPermissionStart,
        reducedHoursReason: reducedPrefs.reason,
        reductionMinutes: reducedPrefs.reductionMinutes,
        presenceExemptionEnabled: reducedPrefs.presenceExemptionEnabled,
      }),
    [manualTime, manualHasPermission, manualPermissionStart, reducedPrefs]
  );
  const manualDepartureCalc = React.useMemo(
    () =>
      calculateFlexibleDeparture(manualTime, manualGender, {
        hasMorningPermission: manualHasPermission,
        permissionStart: manualPermissionStart,
        reducedHoursReason: reducedPrefs.reason,
        reductionMinutes: reducedPrefs.reductionMinutes,
        presenceExemptionEnabled: reducedPrefs.presenceExemptionEnabled,
      }),
    [manualTime, manualGender, manualHasPermission, manualPermissionStart, reducedPrefs]
  );

  // Metadata helper based on punch type
  const getPunchMeta = (type: WorkPunchType) => {
    switch (type) {
      case 'check_in':
        return {
          title: 'بصمة تسجيل دخول الدوام (الحضور الصباحي)',
          shortTitle: 'تسجيل الدخول (الحضور)',
          badge: 'الحضور الصباحي 🟢',
          headerStamp: 'بصمة تسجيل دخول الدوام الرسمي - الحضور الصباحي (معتمدة)',
          codePrefix: 'KW-IN',
          btnText: 'توثيق تسجيل دخول الدوام',
          desc: 'تسجيل الحضور الصباحي المعتمد بديوان الخدمة المدنية والعاصمة',
          timeWindow: '7:00 ص – 8:30 ص',
          successTitle: 'تم تسجيل حضور ودخول الدوام بنجاح ✓',
          statusText: 'حاضر بالدوام الرسمي',
          borderClass: 'border-emerald-500',
          bgGradient: 'from-emerald-500 to-teal-500',
          activeBg: 'bg-emerald-600',
          textColor: 'text-emerald-400',
        };
      case 'check_out':
        return {
          title: 'بصمة تسجيل خروج الدوام (الانصراف المسائي)',
          shortTitle: 'تسجيل الخروج (الانصراف)',
          badge: 'الانصراف المسائي 🔴',
          headerStamp: 'بصمة تسجيل خروج الدوام الرسمي - الانصراف المسائي (معتمدة)',
          codePrefix: 'KW-OUT',
          btnText: 'توثيق تسجيل خروج الدوام',
          desc: 'تسجيل الانصراف والخروج المعتمد بديوان الخدمة المدنية والعاصمة',
          timeWindow: 'إناث: 1:15 – 2:45 م · ذكور: 1:30 – 3:00 م',
          successTitle: 'تم تسجيل انصراف وخروج الدوام بنجاح ✓',
          statusText: 'منصرف ومغادر رسمياً',
          borderClass: 'border-rose-500',
          bgGradient: 'from-rose-500 to-red-600',
          activeBg: 'bg-rose-600',
          textColor: 'text-rose-400',
        };
      case 'presence':
      default:
        return {
          title: 'بصمة إثبات التواجد أثناء الدوام (البصمة الثالثة)',
          shortTitle: 'إثبات التواجد (ساعتين ودقيقة)',
          badge: 'البصمة الثالثة 🟡 (+2:01)',
          headerStamp: 'بصمة إثبات التواجد اليومي أثناء الدوام الرسمي (معتمدة)',
          codePrefix: 'KW-PRES',
          btnText: 'توثيق بصمة إثبات التواجد',
          desc: 'إثبات التواجد الإلزامي بعد مرور ساعتين ودقيقة واحدة من تسجيل الحضور الصباحي (+121 دقيقة)',
          timeWindow: 'بعد ساعتين ودقيقة من الحضور',
          successTitle: 'تم إثبات بصمة التواجد بنجاح اليوم ✓',
          statusText: 'متواجد أثناء الدوام (مطابق لنشرة 55)',
          borderClass: 'border-amber-500',
          bgGradient: 'from-amber-500 to-orange-500',
          activeBg: 'bg-amber-600',
          textColor: 'text-amber-400',
        };
    }
  };

  const punchMeta = getPunchMeta(selectedPunchType);

  const checkInArrivalHHMM = React.useMemo(
    () => extractArrivalHHMMFromRecord(todayPunches?.checkIn),
    [todayPunches?.checkIn]
  );

  const todayPermissionEval = React.useMemo(() => {
    if (!todayPermission) return null;
    return evaluateWorkPermissionPresenceExemption({
      type: todayPermission.type,
      startTime24: todayPermission.startTime24,
      endTime24: todayPermission.endTime24,
      arrivalTime24:
        todayPermission.type === 'morning'
          ? checkInArrivalHHMM
          : checkInArrivalHHMM || '07:00',
    });
  }, [todayPermission, checkInArrivalHHMM]);

  // Live presence proof calculation based on today's check-in, saved work permission, & reduced hours exemption
  const presenceStatus = React.useMemo(() => {
    const base = getPresenceProofStatusFromRecord(
      todayPunches?.checkIn?.timestamp || null,
      new Date(),
      todayPunches?.checkIn,
      reducedPrefs
    );

    if (todayPermission && todayPermissionEval) {
      if (todayPermissionEval.isExemptFromPresence) {
        return {
          ...base,
          presenceTargetTimeFormatted: `${todayPermissionEval.presenceWindowRange12Ar} (غير ملزوم)`,
          presenceWindowRange24: todayPermissionEval.presenceWindowRange24,
          permissionStart24: todayPermission.startTime24,
          isReadyForPresence: false,
          isExemptFromPresence: true,
          hasMorningPermission: todayPermission.type === 'morning',
          exemptionReason: todayPermissionEval.reasonAr,
          remainingMinutes: 0,
          remainingFormatted: todayPermissionEval.reasonAr,
          statusBadge: 'غير ملزوم ببصمة التواجد (معفي) ✓',
          statusColor: 'green' as const,
        };
      }

      return {
        ...base,
        presenceTargetTimeFormatted: todayPermissionEval.presenceWindowRange12Ar,
        presenceWindowRange24: todayPermissionEval.presenceWindowRange24,
        permissionStart24:
          todayPermission.type === 'morning' ? todayPermission.startTime24 : base.permissionStart24,
        hasMorningPermission:
          todayPermission.type === 'morning' ? true : base.hasMorningPermission,
        statusBadge: base.hasCheckedIn ? base.statusBadge : 'ملزوم ببصمة التواجد',
      };
    }

    return base;
  }, [todayPunches?.checkIn, reducedPrefs, todayPermission, todayPermissionEval]);

  // Check-Out Evening Departure calculation synced with Home card (female/male + check-in punch / smart preview)
  const [localCheckOutGender, setLocalCheckOutGender] = useState<'female' | 'male'>(() =>
    activeUser.gender === 'male' || activeUser.gender === 'ذكر' ? 'male' : 'female'
  );
  const [localPreviewArrivalTime, setLocalPreviewArrivalTime] = useState<string>('07:15');

  const currentCheckOutGender = shiftGender ?? localCheckOutGender;
  const manualCheckOutCutoff = React.useMemo(
    () => getMaxCheckOutCutoff(currentCheckOutGender),
    [currentCheckOutGender]
  );

  const handleSelectCheckOutGender = (gender: 'female' | 'male') => {
    setManualGender(gender);
    setManualCheckOutTime((prev) => {
      const clamped = clampCheckOutTimeHHMM(prev, gender);
      setManualCheckOutClampNotice(clamped.wasClamped ? clamped.clampNoticeAr : null);
      return clamped.clampedTime24;
    });
    if (onChangeShiftGender) {
      onChangeShiftGender(gender);
    } else {
      setLocalCheckOutGender(gender);
    }
  };

  const currentPreviewArrivalTime = previewArrivalTime ?? localPreviewArrivalTime;
  const handleSelectPreviewArrivalTime = (timeHHMM: string) => {
    if (!timeHHMM) return;
    if (onChangePreviewArrivalTime) {
      onChangePreviewArrivalTime(timeHHMM);
    } else {
      setLocalPreviewArrivalTime(timeHHMM);
    }
  };

  const effectiveCheckOutArrivalHHMM =
    checkInArrivalHHMM ||
    (todayPermission?.type === 'morning' ? todayPermission.endTime24 : currentPreviewArrivalTime);

  const checkOutDepartureCalc = React.useMemo(() => {
    const base = calculateFlexibleDeparture(effectiveCheckOutArrivalHHMM, currentCheckOutGender, {
      hasMorningPermission:
        todayPermission?.type === 'morning' || todayPunches?.checkIn?.hasMorningPermission,
      permissionStart:
        todayPermission?.type === 'morning'
          ? todayPermission.startTime24
          : todayPunches?.checkIn?.permissionStartTime || '07:00',
      permissionEnd:
        todayPermission?.type === 'morning' ? todayPermission.endTime24 : undefined,
      middayPermissionStart:
        todayPermission?.type === 'midday' ? todayPermission.startTime24 : undefined,
      middayPermissionEnd:
        todayPermission?.type === 'midday' ? todayPermission.endTime24 : undefined,
      eveningPermissionStart:
        todayPermission?.type === 'evening' ? todayPermission.startTime24 : undefined,
      eveningPermissionEnd:
        todayPermission?.type === 'evening' ? todayPermission.endTime24 : undefined,
    });

    if (todayPermission?.type === 'evening') {
      const startMin = parseHHMMToMinutes(todayPermission.startTime24, 0);
      const endMin = parseHHMMToMinutes(todayPermission.endTime24, 0);
      const deductMin = endMin > startMin ? endMin - startMin : todayPermission.durationHours * 60;
      if (deductMin > 0) {
        const baseDepMin = parseHHMMToMinutes(base.departureTime24, 13 * 60 + 15);
        const adjustedMin = Math.max(9 * 60, baseDepMin - deductMin);
        const adj24 = `${String(Math.floor(adjustedMin / 60)).padStart(2, '0')}:${String(
          adjustedMin % 60
        ).padStart(2, '0')}`;
        return {
          ...base,
          departureTime24: adj24,
          departureTime12: formatTimeHHMM12Ar(adj24),
          statusNote: `انصراف مبكر معدّل بسبب استئذان نهاية الدوام (${formatTimeHHMM12Ar(
            todayPermission.startTime24
          )} – ${formatTimeHHMM12Ar(todayPermission.endTime24)})`,
        };
      }
    }

    return base;
  }, [
    effectiveCheckOutArrivalHHMM,
    currentCheckOutGender,
    todayPermission,
    todayPunches?.checkIn?.hasMorningPermission,
    todayPunches?.checkIn?.permissionStartTime,
  ]);

  // Manual Check-Out ('تسجيل الخروج والانصراف يدوياً') state & compliance evaluation
  const [manualCheckOutTime, setManualCheckOutTime] = useState<string>(
    () => clampCheckOutTimeHHMM(checkOutDepartureCalc.departureTime24 || '13:30', currentCheckOutGender).clampedTime24
  );

  React.useEffect(() => {
    if (!todayPunches?.checkOut && checkOutDepartureCalc.departureTime24) {
      setManualCheckOutTime(
        clampCheckOutTimeHHMM(checkOutDepartureCalc.departureTime24, currentCheckOutGender)
          .clampedTime24
      );
    }
  }, [todayPunches?.checkOut, checkOutDepartureCalc.departureTime24, currentCheckOutGender]);
  const [manualCheckOutClampNotice, setManualCheckOutClampNotice] = useState<string | null>(null);
  const [manualCheckOutReason, setManualCheckOutReason] = useState<string>(
    'بصمة جهاز المدرسة / ديوان الوزارة المعتمد للانصراف'
  );
  const [manualCheckOutNote, setManualCheckOutNote] = useState<string>('');

  const handleChangeManualCheckOutTime = (nextRaw: string) => {
    const clamped = clampCheckOutTimeHHMM(nextRaw, currentCheckOutGender);
    setManualCheckOutTime(clamped.clampedTime24);
    setManualCheckOutClampNotice(clamped.wasClamped ? clamped.clampNoticeAr : null);
  };

  const manualCheckOutQuickPresets = React.useMemo(
    () =>
      getCheckOutQuickPresets(
        currentCheckOutGender,
        checkOutDepartureCalc.departureTime24,
        checkOutDepartureCalc.departureTime12
      ),
    [currentCheckOutGender, checkOutDepartureCalc.departureTime24, checkOutDepartureCalc.departureTime12]
  );

  const manualCheckOutEval = React.useMemo(() => {
    const parseHHMM = (raw: string): number => {
      const [h, m] = (raw || '13:30').split(':').map((n) => parseInt(n, 10));
      return (isNaN(h) ? 13 : h) * 60 + (isNaN(m) ? 30 : m);
    };
    const clamped = clampCheckOutTimeHHMM(manualCheckOutTime, currentCheckOutGender);
    const selectedMin = parseHHMM(clamped.clampedTime24);
    const requiredMin = parseHHMM(checkOutDepartureCalc.departureTime24 || '13:30');
    const diffMin = selectedMin - requiredMin;
    const isCompliant = diffMin >= 0;
    const isAtMaxCutoff = clamped.clampedTime24 === manualCheckOutCutoff.maxTime24;
    const absDiff = Math.abs(diffMin);
    return {
      isCompliant,
      isAtMaxCutoff,
      diffMin,
      punchTime12: clamped.clampedTime12Ar,
      requiredTime12: checkOutDepartureCalc.departureTime12,
      requiredTime24: checkOutDepartureCalc.departureTime24,
      statusTitle: isCompliant
        ? isAtMaxCutoff
          ? `مكتمل النصاب · عند السقف الرسمي (${manualCheckOutCutoff.maxTime12Ar}) ✓`
          : 'مكتمل ساعات الدوام المقررة ✓'
        : `انصراف مبكر قبل الموعد بـ ${absDiff} دقيقة`,
      statusMessage: isCompliant
        ? `توقيت الانصراف (${clamped.clampedTime12Ar}) مطابق لساعات الدوام المقررة (${checkOutDepartureCalc.departureTime12}) ضمن السقف الرسمي (${manualCheckOutCutoff.maxTime12Ar} لفئة ${manualCheckOutCutoff.genderLabel}).`
        : `الموعد المقرر للانصراف هو ${checkOutDepartureCalc.departureTime12} (والسقف الرسمي ${manualCheckOutCutoff.maxTime12Ar})؛ سيتم توثيق الانصراف مع ملاحظة الخروج المبكر.`,
    };
  }, [manualCheckOutTime, currentCheckOutGender, checkOutDepartureCalc, manualCheckOutCutoff]);

  // Audio feedback
  const playChime = (device: 'iphone' | 'android', success: boolean) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (device === 'iphone') {
        osc.type = 'sine';
        if (success) {
          osc.frequency.setValueAtTime(587.33, ctx.currentTime);
          osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
        } else {
          osc.frequency.setValueAtTime(260, ctx.currentTime);
        }
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      } else {
        osc.type = 'triangle';
        if (success) {
          osc.frequency.setValueAtTime(520, ctx.currentTime);
          osc.frequency.exponentialRampToValueAtTime(740, ctx.currentTime + 0.12);
        } else {
          osc.frequency.setValueAtTime(220, ctx.currentTime);
        }
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      }

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (device === 'iphone' ? 0.35 : 0.25));
    } catch {}
  };

  const triggerHaptic = (pattern: number[]) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {}
    }
  };

  // Find record for the selected punch type
  const getRecordForSelectedType = (pType: WorkPunchType): PresenceAttendanceRecord | null => {
    if (todayPunches) {
      if (pType === 'check_in') return todayPunches.checkIn;
      if (pType === 'check_out') return todayPunches.checkOut;
      if (pType === 'presence') return todayPunches.presence;
    }
    if (todayRecord && (todayRecord.punchType === pType || (!todayRecord.punchType && pType === 'presence'))) {
      return todayRecord;
    }
    return null;
  };

  // Handle punch type tab change
  const handleChangePunchType = (pType: WorkPunchType) => {
    const normalizedType: WorkPunchType =
      pType === 'check_out'
        ? 'check_out'
        : pType === 'presence'
        ? 'presence'
        : 'check_in';
    setSelectedPunchType(normalizedType);
    setScanStatus('idle');
    setScanProgress(0);
    const existing = getRecordForSelectedType(normalizedType);
    setVerifiedRecord(existing || null);
  };

  useEffect(() => {
    if (isOpen) {
      if (initialTab) {
        setActiveTab(initialTab);
      }
      const targetType: WorkPunchType =
        initialPunchType === 'check_out'
          ? 'check_out'
          : initialPunchType === 'presence'
          ? 'presence'
          : 'check_in';
      setSelectedPunchType(targetType);
      setScanStatus('idle');
      setScanProgress(0);
      const existing = getRecordForSelectedType(targetType);
      const latestReduced = getStageReducedHoursPrefs();
      setReducedPrefs(latestReduced);
      setCalcReason(latestReduced.reason);
      setCalcStage(latestReduced.stage);
      setCalcReductionMinutes(latestReduced.reductionMinutes);
      setCalcPlacement(latestReduced.placement);
      setCalcExemptionEnabled(
        isEligiblePresenceExemptionReason(latestReduced.reason)
          ? latestReduced.presenceExemptionEnabled !== false
          : false
      );
      setCalcArrivalTime(STAGE_PRESENCE_CONFIGS[latestReduced.stage]?.officialStart24 || '07:15');
      setCalcSavedNotice(null);

      if (existing && initialTab !== 'manual' && initialTab !== 'calculator') {
        setVerifiedRecord(existing);
      } else {
        setVerifiedRecord(null);
      }
      if (todayPunches?.checkIn) {
        setManualHasPermission(Boolean(todayPunches.checkIn.hasMorningPermission));
        const savedStart = todayPunches.checkIn.permissionStartTime;
        if (savedStart === '07:00' || savedStart === '07:30' || savedStart === '08:00') {
          setManualPermissionStart(savedStart);
        }
        const d = new Date(todayPunches.checkIn.timestamp);
        if (!isNaN(d.getTime())) {
          setManualTime(`${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`);
        } else if (todayPunches.checkIn.timeFormatted) {
          const match = todayPunches.checkIn.timeFormatted.match(/(\d{1,2}):(\d{2})/);
          if (match) {
            setManualTime(`${match[1].padStart(2, '0')}:${match[2]}`);
          }
        }
      }

      // Sync optional permission & punch time for Manual Presence Proof screen
      if (todayPunches?.presence) {
        const savedPresPerm = todayPunches.presence.permissionStartTime;
        if (savedPresPerm === '07:00' || savedPresPerm === '07:30' || savedPresPerm === '08:00') {
          setPresenceOptionalPermission(savedPresPerm);
        } else {
          setPresenceOptionalPermission('');
        }
        const pd = new Date(todayPunches.presence.timestamp);
        if (!isNaN(pd.getTime())) {
          setPresencePunchTime(
            `${pd.getHours().toString().padStart(2, '0')}:${pd.getMinutes().toString().padStart(2, '0')}`
          );
        }
      } else if (
        todayPunches?.checkIn?.hasMorningPermission &&
        (todayPunches.checkIn.permissionStartTime === '07:00' ||
          todayPunches.checkIn.permissionStartTime === '07:30' ||
          todayPunches.checkIn.permissionStartTime === '08:00')
      ) {
        const inheritedPerm = todayPunches.checkIn.permissionStartTime;
        setPresenceOptionalPermission(inheritedPerm);
        const opt = PRESENCE_PERMISSION_WINDOW_OPTIONS.find((o) => o.permissionStart === inheritedPerm);
        if (opt) {
          setPresencePunchTime(opt.defaultPunchTime);
        }
      } else {
        setPresenceOptionalPermission('');
        const defaultEval = evaluateManualPresencePunch('09:15', '', todayPunches?.checkIn);
        setPresencePunchTime(defaultEval.windowStart24);
      }

      // Sync manual check-out time from saved punch or calculated target departure (clamped to gender cutoff)
      setManualCheckOutClampNotice(null);
      if (todayPunches?.checkOut) {
        const od = new Date(todayPunches.checkOut.timestamp);
        if (!isNaN(od.getTime())) {
          const hhmm = `${od.getHours().toString().padStart(2, '0')}:${od.getMinutes().toString().padStart(2, '0')}`;
          setManualCheckOutTime(clampCheckOutTimeHHMM(hhmm, shiftGender ?? currentCheckOutGender).clampedTime24);
        }
      } else {
        setManualCheckOutTime(
          clampCheckOutTimeHHMM(checkOutDepartureCalc.departureTime24 || '13:30', shiftGender ?? currentCheckOutGender).clampedTime24
        );
      }

      if (shiftGender) {
        setManualGender(shiftGender);
      }

      setReminderSettings(getPresenceSettings());
    }
  }, [isOpen, initialPunchType, initialTab]);

  const handleCheckGps = () => {
    setIsCheckingGps(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setIsCheckingGps(false);
          setGpsLocationText(
            `العاصمة (خط عرض ${pos.coords.latitude.toFixed(4)}, خط طول ${pos.coords.longitude.toFixed(4)}) - دقة عالية`
          );
        },
        () => {
          setIsCheckingGps(false);
          setGpsLocationText('نطاق مقر العمل المعتمد - العاصمة (شبكة العمل الحكومية)');
        },
        { timeout: 4000 }
      );
    } else {
      setIsCheckingGps(false);
      setGpsLocationText('نطاق مقر العمل المعتمد - العاصمة (شبكة العمل الحكومية)');
    }
  };

  // Instant Verification & Recording (without camera)
  const handleStartVerification = () => {
    setScanStatus('scanning');
    setScanProgress(25);

    if (deviceMode === 'android') {
      triggerHaptic([40]);
    }

    let progress = 25;
    const interval = setInterval(() => {
      progress += 35;
      if (progress < 95) {
        setScanProgress(progress);
        if (deviceMode === 'android') {
          triggerHaptic([25]);
        }
      } else {
        clearInterval(interval);
        setScanProgress(100);
        setScanStatus('success');

        playChime(deviceMode, true);
        if (deviceMode === 'android') {
          triggerHaptic([50, 70, 50]);
        }

        const now = new Date();
        const prefix = punchMeta.codePrefix;
        const verificationCode = `${prefix}-${now.getFullYear()}${(now.getMonth() + 1)
          .toString()
          .padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}-${Date.now().toString().slice(-4)}`;

        const newRecord: Omit<PresenceAttendanceRecord, 'id' | 'timestamp'> = {
          userId: activeUser.id,
          userName: activeUser.name,
          civilId: activeUser.civilId || activeUser.employeeNumber || 'غير مسجل',
          department: activeUser.department,
          jobTitle: activeUser.jobTitle,
          timeFormatted: now.toLocaleTimeString('ar-KW', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          dateFormatted: now.toLocaleDateString('ar-KW'),
          method: 'fingerprint',
          deviceInfo:
            deviceMode === 'iphone'
              ? 'توثيق بصمة رقمي معتمد (iOS)'
              : 'توثيق بصمة رقمي معتمد (Android)',
          gpsLocation: gpsLocationText,
          verificationCode,
          status: 'verified',
          punchType: selectedPunchType,
          isPresenceExempt: Boolean(presenceStatus.isExemptFromPresence),
          presenceExemptionReason: presenceStatus.exemptionReason,
          notes:
            selectedPunchType === 'check_out'
              ? `${punchMeta.title} (${currentCheckOutGender === 'female' ? 'إناث · 6:15 س' : 'ذكور · 6:30 س'}) — الموعد المحدد ${checkOutDepartureCalc.departureTime12} وفق الحضور (${formatTimeHHMM12Ar(effectiveCheckOutArrivalHHMM)})`
              : presenceStatus.isExemptFromPresence && selectedPunchType === 'presence'
              ? `${punchMeta.title} · ${presenceStatus.exemptionReason || 'معفي من بصمة التواجد ✓'}`
              : `${punchMeta.title} معتمد ومطابق لقرارات ديوان الخدمة المدنية`,
        };

        const fullRecord: PresenceAttendanceRecord = {
          ...newRecord,
          id: `punch_${Date.now()}`,
          timestamp: now.toISOString(),
        };

        setVerifiedRecord(fullRecord);
        onSavePresence(newRecord);
      }
    }, 180);
  };

  const handleCopyCode = (code: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  const handleSaveReminderSettings = (e: React.FormEvent) => {
    e.preventDefault();
    savePresenceSettings(reminderSettings);
    setSettingsSavedToast(true);
    setTimeout(() => setSettingsSavedToast(false), 3000);
  };

  const handleSaveManualCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    const clampedMorning = clampMorningCheckInTimeHHMM(manualTime, '08:30');
    const [hStr, mStr] = clampedMorning.clampedTime24.split(':');
    const hour = Math.min(11, Math.max(6, parseInt(hStr || '7', 10)));
    const minute = Math.min(59, Math.max(0, parseInt(mStr || '15', 10)));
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

    const presenceSummaryText = manualPresenceCalc.isExemptFromPresence
      ? manualHasPermission && !isReducedPresenceExempt
        ? `غير ملزم ببصمة تواجد (بصمة خلال ${manualPresenceCalc.presenceWindowRange24} مع استئذان ${manualPermissionStart})`
        : manualPresenceCalc.exemptionReason || 'غير ملزم ببصمة تواجد ✓'
      : `فترة التواجد (${manualPresenceCalc.presenceWindowRange24})`;

    const fullNotes = manualCustomNote.trim()
      ? `${manualReason} - ${manualCustomNote.trim()} · ${presenceSummaryText}`
      : `${manualReason} · ${presenceSummaryText} · الانصراف (${manualDepartureCalc.departureTime12})`;

    const newRecord: Omit<PresenceAttendanceRecord, 'id' | 'timestamp'> & { timestamp: string } = {
      userId: activeUser.id,
      userName: activeUser.name,
      civilId: activeUser.civilId || activeUser.employeeNumber || 'غير مسجل',
      department: activeUser.department,
      jobTitle: activeUser.jobTitle,
      timeFormatted,
      dateFormatted,
      method: 'manual',
      deviceInfo: manualHasPermission
        ? `تسجيل يدوي معتمد (استئذان بداية الدوام ${manualPermissionStart} ص)`
        : 'تسجيل يدوي معتمد (بصمة الدوام المرن)',
      gpsLocation: 'مقر العمل المعتمد - العاصمة (توثيق إداري)',
      verificationCode,
      status: 'verified',
      punchType: 'check_in',
      notes: fullNotes,
      hasMorningPermission: manualHasPermission,
      permissionStartTime: manualHasPermission ? manualPermissionStart : undefined,
      isPresenceExempt: Boolean(manualPresenceCalc.isExemptFromPresence),
      presenceExemptionReason: manualPresenceCalc.exemptionReason,
      timestamp: punchDate.toISOString(),
    };

    const fullRecord: PresenceAttendanceRecord = {
      ...newRecord,
      id: `punch_${Date.now()}`,
    };

    setVerifiedRecord(fullRecord);
    onSavePresence(newRecord);
    setActiveTab('verify');
    playChime(deviceMode, true);
  };

  const handleSaveManualPresence = (e: React.FormEvent) => {
    e.preventDefault();
    const [hStr, mStr] = presencePunchTime.split(':');
    const hour = parseInt(hStr || '9', 10);
    const minute = parseInt(mStr || '15', 10);
    const now = new Date();
    const punchDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0);

    const timeFormatted = punchDate.toLocaleTimeString('ar-KW', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const dateFormatted = punchDate.toLocaleDateString('ar-KW');
    const verificationCode = `KW-MANUAL-PRES-${punchDate.getFullYear()}${(punchDate.getMonth() + 1)
      .toString()
      .padStart(2, '0')}${punchDate.getDate().toString().padStart(2, '0')}-${Date.now().toString().slice(-4)}`;

    const fullNotes = presenceManualNote.trim()
      ? `${presenceManualReason} - ${presenceManualNote.trim()} · ${presenceManualEval.recordStatusNote}`
      : `${presenceManualReason} · ${presenceManualEval.recordStatusNote}`;

    const newRecord: Omit<PresenceAttendanceRecord, 'id' | 'timestamp'> & { timestamp: string } = {
      userId: activeUser.id,
      userName: activeUser.name,
      civilId: activeUser.civilId || activeUser.employeeNumber || 'غير مسجل',
      department: activeUser.department,
      jobTitle: activeUser.jobTitle,
      timeFormatted,
      dateFormatted,
      method: 'manual',
      deviceInfo: presenceManualEval.hasPermissionSelected
        ? `تسجيل تواجد يدوي (استئذان ${presenceManualEval.permissionStart24} · الفترة ${presenceManualEval.windowRange24})`
        : `تسجيل تواجد يدوي (الفترة ${presenceManualEval.windowRange24})`,
      gpsLocation: 'مقر العمل المعتمد - العاصمة (توثيق إداري)',
      verificationCode,
      status: 'verified',
      punchType: 'presence',
      notes: fullNotes,
      hasMorningPermission: presenceManualEval.hasPermissionSelected,
      permissionStartTime: presenceManualEval.permissionStart24,
      allowedWindowRange: presenceManualEval.windowRange24,
      isWithinAllowedWindow: presenceManualEval.isWithinAllowedWindow,
      windowComplianceStatus: presenceManualEval.complianceStatus,
      windowStatusNote: presenceManualEval.recordStatusNote,
      timestamp: punchDate.toISOString(),
    };

    const fullRecord: PresenceAttendanceRecord = {
      ...newRecord,
      id: `punch_${Date.now()}`,
    };

    setSelectedPunchType('presence');
    setVerifiedRecord(fullRecord);
    onSavePresence(newRecord);
    setActiveTab('verify');
    playChime(deviceMode, true);
  };

  const handleSaveManualCheckOut = (e: React.FormEvent) => {
    e.preventDefault();
    const [hStr, mStr] = (manualCheckOutTime || '').split(':');
    const now = new Date();
    const parsedH = parseInt(hStr || '', 10);
    const parsedM = parseInt(mStr || '', 10);
    const hour = isNaN(parsedH) ? now.getHours() : Math.min(23, Math.max(0, parsedH));
    const minute = isNaN(parsedM) ? now.getMinutes() : Math.min(59, Math.max(0, parsedM));
    const punchDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0);

    const timeFormatted = formatTimeHHMM12Ar(
      `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    );
    const dateFormatted = punchDate.toLocaleDateString('ar-KW');
    const verificationCode = `KW-MANUAL-OUT-${punchDate.getFullYear()}${(punchDate.getMonth() + 1)
      .toString()
      .padStart(2, '0')}${punchDate.getDate().toString().padStart(2, '0')}-${Date.now().toString().slice(-4)}`;

    const shiftSummary = `${manualCheckOutCutoff.genderLabel} · ${manualCheckOutCutoff.shiftDurationLabel} — الموعد المقرر ${checkOutDepartureCalc.departureTime12} (السقف ${manualCheckOutCutoff.maxTime12Ar})`;
    const fullNotes = manualCheckOutNote.trim()
      ? `${manualCheckOutReason} - ${manualCheckOutNote.trim()} · ${shiftSummary} · ${manualCheckOutEval.statusTitle}`
      : `${manualCheckOutReason} · ${shiftSummary} · ${manualCheckOutEval.statusTitle}`;

    const newRecord: Omit<PresenceAttendanceRecord, 'id' | 'timestamp'> & { timestamp: string } = {
      userId: activeUser.id,
      userName: activeUser.name,
      civilId: activeUser.civilId || activeUser.employeeNumber || 'غير مسجل',
      department: activeUser.department,
      jobTitle: activeUser.jobTitle,
      timeFormatted,
      dateFormatted,
      method: 'manual',
      deviceInfo: `تسجيل انصراف يدوي (${currentCheckOutGender === 'female' ? 'إناث 6:15 س' : 'ذكور 6:30 س'})`,
      gpsLocation: 'مقر العمل المعتمد - العاصمة (توثيق إداري)',
      verificationCode,
      status: 'verified',
      punchType: 'check_out',
      notes: fullNotes,
      timestamp: punchDate.toISOString(),
    };

    const fullRecord: PresenceAttendanceRecord = {
      ...newRecord,
      id: `punch_${Date.now()}`,
    };

    setSelectedPunchType('check_out');
    setVerifiedRecord(fullRecord);
    onSavePresence(newRecord);
    setActiveTab('verify');
    playChime(deviceMode, true);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-fade-in overflow-y-auto">
      <div className="bg-slate-950 w-full max-w-3xl rounded-2xl border border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col text-white my-4 max-h-[92vh]">
        {/* Executive Modal Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
              {selectedPunchType === 'check_in' ? (
                <LogIn className="w-5 h-5 text-emerald-400" />
              ) : selectedPunchType === 'check_out' ? (
                <LogOut className="w-5 h-5 text-rose-400" />
              ) : (
                <Fingerprint className="w-5 h-5 text-amber-400" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                <span>قسم الحضور والدوام المرن</span>
                <span aria-hidden="true">·</span>
                <span>ديوان الخدمة المدنية</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-300 font-medium">{punchMeta.shortTitle}</span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
                نافذة البصمة وإثبات التواجد
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent hover:border-slate-800 transition-colors cursor-pointer shrink-0"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Streamlined Single-Row Stage Target & Mode Switcher */}
        <div className="px-4 py-2.5 sm:px-5 bg-slate-900/60 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-2.5 shrink-0">
          {/* Active Punch Type Selector for Direct Verification / Manual Form */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => handleChangePunchType('check_in')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                selectedPunchType === 'check_in'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>01. الحضور</span>
            </button>
            <button
              type="button"
              onClick={() => handleChangePunchType('presence')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                selectedPunchType === 'presence'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Fingerprint className="w-3.5 h-3.5 shrink-0" />
              <span>02. التواجد</span>
            </button>
            <button
              type="button"
              onClick={() => handleChangePunchType('check_out')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                selectedPunchType === 'check_out'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>03. الانصراف</span>
            </button>
          </div>

          {/* Mode Switcher */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => {
                setActiveTab('verify');
                const existing = getRecordForSelectedType(selectedPunchType);
                setVerifiedRecord(existing || null);
              }}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === 'verify'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Fingerprint className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>توثيق البصمة</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('manual')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === 'manual'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>تسجيل يدوي</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('calculator')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === 'calculator'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Calculator className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>الإعفاء والمراحل</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === 'settings'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Bell className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>التنبيهات</span>
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-5 flex-1">
          {activeTab === 'calculator' ? (
            /* Presence Mode & Exemption Calculator Sub-Panel */
            <form onSubmit={handleSaveAndLinkPresenceMode} className="space-y-4 animate-in fade-in">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-cyan-400 font-bold text-xs">
                    <Calculator className="w-4 h-4 shrink-0" />
                    <span>حاسبة وتحديد وضع بصمة التواجد والإعفاء</span>
                  </div>
                  <span
                    className={`text-[10.5px] font-bold px-2 py-0.5 rounded-lg border whitespace-nowrap ${
                      effectiveCalcExemption
                        ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                        : 'bg-amber-950/70 border-amber-500/40 text-amber-300'
                    }`}
                  >
                    {effectiveCalcExemption ? 'معفي من بصمة التواجد ✓' : 'مطالب ببصمة التواجد'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  حدّد فئة الموظف والمرحلة لحساب موعد بصمة التواجد بدقة (+2:01 ساعة ولمدة 60 دقيقة) أو تفعيل إعفاء التواجد. خيارات الإعفاء متاحة حصراً لفئة المعاق نفسه أو المكلف برعاية معاق.
                </p>
              </div>

              {calcSavedNotice && (
                <div className="p-3 rounded-2xl bg-emerald-950/70 border border-emerald-500/60 text-emerald-200 text-xs flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="font-bold">{calcSavedNotice}</span>
                </div>
              )}

              {/* 1. Category Selector */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>1. اختر الفئة الوظيفية وحالة التخفيف:</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {REDUCED_HOURS_REASONS.map((item) => {
                    const isEligible = isEligiblePresenceExemptionReason(item.id);
                    const isSelected = calcReason === item.id;
                    const shortLabel =
                      item.id === 'none'
                        ? 'دوام اعتيادي (بدون تخفيف)'
                        : item.id === 'maternity'
                        ? 'ساعتين رضاعة / أمومة'
                        : item.id === 'medical'
                        ? 'قرار مجلس طبي'
                        : item.id === 'disability'
                        ? 'المعاق نفسه (معفي)'
                        : 'مكلف برعاية معاق (معفي)';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectCalcReason(item.id)}
                        className={`p-2.5 rounded-xl border text-right transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? isEligible
                              ? 'bg-emerald-950/60 border-emerald-500 text-white'
                              : 'bg-cyan-950/60 border-cyan-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-bold block truncate">{shortLabel}</span>
                          <span className="text-[10px] text-slate-400 block">
                            {isEligible ? 'مؤهل لخيار الإعفاء' : 'بصمة التواجد إلزامية'}
                          </span>
                        </div>
                        {isEligible ? (
                          <Unlock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Strict Exemption Switch Section */}
              <div
                className={`p-3.5 rounded-2xl border space-y-2.5 transition-colors ${
                  isCalcCategoryEligible
                    ? 'bg-emerald-950/25 border-emerald-500/40'
                    : 'bg-slate-950/70 border-slate-800 opacity-85'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isCalcCategoryEligible ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className="text-xs font-bold text-white">
                      2. خيارات تبديل «إعفاء من بصمة التواجد»
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-bold whitespace-nowrap ${
                      isCalcCategoryEligible ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {isCalcCategoryEligible ? 'متاح للفئة المختارة' : 'مقفل لغير المشمولين'}
                  </span>
                </div>

                {isCalcCategoryEligible ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCalcExemptionEnabled(true);
                        setCalcSavedNotice(null);
                      }}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        calcExemptionEnabled
                          ? 'bg-emerald-600 border-emerald-400 text-white shadow-sm'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>معفي من بصمة التواجد</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCalcExemptionEnabled(false);
                        setCalcSavedNotice(null);
                      }}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        !calcExemptionEnabled
                          ? 'bg-amber-600 border-amber-400 text-white shadow-sm'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>تطبيق البصمة العادية (+2:01)</span>
                    </button>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <div className="flex items-center gap-2 min-w-0">
                      <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="leading-relaxed">
                        تم استبعاد وقفل خيارات الإعفاء — متاحة فقط لفئة «المعاق نفسه» أو «المكلف برعاية معاق».
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-500 text-[10px] font-bold border border-slate-700 cursor-not-allowed shrink-0 whitespace-nowrap"
                    >
                      مقفل 🔒
                    </button>
                  </div>
                )}
              </div>

              {/* 3. Stage, Reduction & Arrival / Permission Parameters */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-white">3. المرحلة التعليمية وتوقيت الدوام:</span>
                  <span className="text-[10.5px] font-mono tabular-nums text-cyan-300">
                    السماح المعدل: {calcScheduleResult.adjustedGraceStartBandAr}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {STAGE_ORDER.map((stg) => (
                    <button
                      key={stg}
                      type="button"
                      onClick={() => handleSelectCalcStage(stg)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap border ${
                        calcStage === stg
                          ? 'bg-cyan-600 border-cyan-400 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {stg}
                    </button>
                  ))}
                </div>

                {calcReason !== 'none' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div className="space-y-1">
                      <span className="text-[10.5px] text-slate-400 block">مقدار التخفيف:</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {([60, 120] as ReducedHoursAmount[]).map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setCalcReductionMinutes(amt)}
                            className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer border whitespace-nowrap ${
                              calcReductionMinutes === amt
                                ? 'bg-slate-800 border-cyan-500 text-cyan-300'
                                : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                          >
                            {amt === 60 ? 'ساعة (60 د)' : 'ساعتان (120 د)'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[10.5px] text-slate-400 block">موضع التخفيف:</span>
                      <div className="grid grid-cols-3 gap-1">
                        {([
                          { id: 'start', label: 'أول' },
                          { id: 'end', label: 'آخر' },
                          { id: 'split', label: 'مقسم' },
                        ] as Array<{ id: ReducedHoursPlacement; label: string }>).map((pl) => (
                          <button
                            key={pl.id}
                            type="button"
                            onClick={() => setCalcPlacement(pl.id)}
                            className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer border whitespace-nowrap ${
                              calcPlacement === pl.id
                                ? 'bg-slate-800 border-cyan-500 text-cyan-300'
                                : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                          >
                            {pl.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="text-[10.5px] text-slate-400 block mb-1">وقت الحضور المتوقع:</label>
                    <input
                      type="time"
                      value={calcArrivalTime}
                      onChange={(e) => setCalcArrivalTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 font-mono tabular-nums text-white text-sm text-center focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10.5px] text-slate-400 block mb-1">استئذان بداية الدوام:</label>
                    <div className="grid grid-cols-4 gap-1">
                      <button
                        type="button"
                        onClick={() => setCalcHasMorningPermission(false)}
                        className={`py-2 rounded-lg text-[10.5px] font-bold border cursor-pointer whitespace-nowrap ${
                          !calcHasMorningPermission
                            ? 'bg-slate-800 border-slate-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-400'
                        }`}
                      >
                        لا يوجد
                      </button>
                      {(['07:00', '07:30', '08:00'] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            setCalcHasMorningPermission(true);
                            setCalcPermissionStart(p);
                          }}
                          className={`py-2 rounded-lg text-[10.5px] font-mono tabular-nums font-bold border cursor-pointer whitespace-nowrap ${
                            calcHasMorningPermission && calcPermissionStart === p
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Live KPI & Attendance Alert Preview */}
              <div
                className={`p-3.5 rounded-2xl border space-y-2.5 ${
                  effectiveCalcExemption
                    ? 'bg-emerald-950/45 border-emerald-500/50 text-emerald-100'
                    : 'bg-amber-950/40 border-amber-500/50 text-amber-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {effectiveCalcExemption ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <span className="text-xs font-black text-white">
                      {effectiveCalcExemption
                        ? 'حالة بصمة التواجد: معفي · غير مطالب ببصمة التواجد ✓'
                        : 'حالة بصمة التواجد: نافذة إلزامية (+2:01 · 60 دقيقة)'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">نافذة بصمة التواجد:</span>
                    <span
                      className={`font-bold text-xs sm:text-sm font-mono tabular-nums ${
                        effectiveCalcExemption ? 'text-emerald-300 font-sans' : 'text-amber-300'
                      }`}
                    >
                      {effectiveCalcExemption
                        ? 'معفي · غير مطالب ✓'
                        : calcScheduleResult.presenceWindowRange12Ar}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">موعد الانصراف المقرر:</span>
                    <span className="font-mono tabular-nums font-bold text-white text-xs sm:text-sm">
                      {calcScheduleResult.requiredDeparture12Ar}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] opacity-90 leading-relaxed">
                  {effectiveCalcExemption
                    ? `بموجب فئة (${calcScheduleResult.reasonLabelAr}) لمرحلة ${calcStage}، لا يُطلب تسجيل البصمة الثالثة ويتم عكس الإعفاء في بطاقة الدوام وحاسبة المراحل والإشعارات.`
                    : `بصمة التواجد إلزامية لمرحلة ${calcStage} خلال (${calcScheduleResult.presenceWindowRange12Ar}) قبل الانصراف (${calcScheduleResult.requiredDeparture12Ar}).`}
                </p>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>اعتماد وضع بصمة التواجد وربطه بالتنبيهات ✓</span>
              </button>
            </form>
          ) : activeTab === 'settings' ? (
            /* Reminder Settings Sub-Panel */
            <form onSubmit={handleSaveReminderSettings} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                  <Bell className="w-4 h-4" />
                  <span>تذكير بصمات الدوام (الحضور · التواجد · الانصراف)</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  وفق لوائح ديوان الخدمة المدنية، يُفعّل التذكير لتسجيل بصمة الحضور الصباحي، وبصمة إثبات التواجد (+2:01 ولمدة 60 دقيقة)، وبصمة الانصراف المسائي لتفادي التأخير أو الخروج المبكر.
                </p>
              </div>

              {settingsSavedToast && (
                <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/60 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>تم حفظ وتفعيل إعدادات التذكير والتنبيه اليومي بنجاح!</span>
                </div>
              )}

              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-800/60 border border-slate-700">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-emerald-400" />
                    <div>
                      <span className="text-xs font-bold block text-white">تفعيل التنبيه والتذكير اليومي</span>
                      <span className="text-[10px] text-slate-400">إظهار إشعار تذكيري عند حلول مواعيد البصمة</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={reminderSettings.isEnabled}
                    onChange={(e) =>
                      setReminderSettings({ ...reminderSettings, isEnabled: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    توقيت التذكير بالدوام وبصمة الانصراف:
                  </label>
                  <select
                    value={reminderSettings.scheduledTime}
                    onChange={(e) =>
                      setReminderSettings({ ...reminderSettings, scheduledTime: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-xs text-white font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    <option value="07:30">07:30 صباحاً (فترة الحضور المرن)</option>
                    <option value="08:15">08:15 صباحاً (تنبيه قبل نهاية السماح الصباحي)</option>
                    <option value="13:15">01:15 ظهراً (بداية فترة الانصراف)</option>
                    <option value="13:45">01:45 ظهراً (موعد الانصراف الشائع)</option>
                    <option value="14:15">02:15 ظهراً (نهاية الدوام المرن)</option>
                  </select>
                </div>

                <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-800/60 border border-slate-700">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-cyan-400" />
                    <div>
                      <span className="text-xs font-bold block text-white">الصوت والنغمة التنبيهية</span>
                      <span className="text-[10px] text-slate-400">تشغيل نغمة صوتية مميزة عند التذكير</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={reminderSettings.soundEnabled}
                    onChange={(e) =>
                      setReminderSettings({ ...reminderSettings, soundEnabled: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                </div>

                {/* Professional Attendance Alert Tone Control */}
                <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold block text-white truncate">
                          نغمة تنبيه بصمة التواجد والانصراف
                        </span>
                        <span className="text-[10.5px] text-slate-400 block truncate">
                          اختر نغمة مهنية هادئة لتذكيرك في موعد البصمة
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={sirenSettings.presenceEnabled || sirenSettings.checkOutEnabled}
                      onChange={(e) => {
                        const enabled = e.target.checked;
                        attendanceSirenEngine.unlockAudio();
                        const next = saveAttendanceSirenSettings(activeUser.id, {
                          ...sirenSettings,
                          presenceEnabled: enabled,
                          checkOutEnabled: enabled,
                        });
                        setSirenSettings(next);
                        if (enabled) {
                          clearFiredSirenKeysForKindToday(activeUser.id, 'presence');
                          clearFiredSirenKeysForKindToday(activeUser.id, 'checkout');
                        }
                      }}
                      className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 shrink-0"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <select
                      aria-label="اختيار نغمة تنبيه البصمة"
                      value={sirenSettings.presenceTone}
                      onChange={(e) => {
                        const tone = e.target.value as AttendanceSirenTone;
                        const next = saveAttendanceSirenSettings(activeUser.id, {
                          ...sirenSettings,
                          presenceTone: tone,
                          checkOutTone: tone,
                        });
                        setSirenSettings(next);
                      }}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-xs text-white font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      {SIREN_TONE_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label} — {t.desc}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        attendanceSirenEngine.unlockAudio();
                        if (sirenPlayback.playing) {
                          attendanceSirenEngine.stop();
                        } else {
                          attendanceSirenEngine.start(
                            sirenSettings.presenceTone,
                            sirenSettings.volume,
                            'test',
                            'presence'
                          );
                        }
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                        sirenPlayback.playing
                          ? 'bg-rose-600 hover:bg-rose-500 text-white'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      }`}
                    >
                      {sirenPlayback.playing ? (
                        <>
                          <Square className="w-3 h-3 fill-current shrink-0" />
                          <span>إيقاف الصوت</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5 shrink-0" />
                          <span>تجربة النغمة</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition-colors cursor-pointer shadow-md"
              >
                حفظ إعدادات التذكير والتنبيه 💾
              </button>
            </form>
          ) : activeTab === 'manual' && selectedPunchType === 'presence' ? (
            /* Dedicated Manual Presence Proof ('إثبات التواجد') Sub-Panel with Optional Permission Time (07:00, 07:30, 08:00) */
            <form onSubmit={handleSaveManualPresence} className="space-y-4 animate-in fade-in">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                  <Fingerprint className="w-4 h-4" />
                  <span>تسجيل يدوي لبصمة إثبات التواجد</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  يمكنك اختيار وقت استئذان الموظف (اختياري) ليقوم النظام بتعديل الفترة المسموح بها للبصمة تلقائياً لتبدأ بعد ساعتين من موعد الاستئذان.
                </p>
              </div>

              {/* Optional Employee Permission Time Selector (بدون استئذان | 07:00 | 07:30 | 08:00) */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    <span>وقت استئذان الموظف (اختياري):</span>
                  </label>
                  <span className="text-[10px] text-amber-300 font-mono tabular-nums whitespace-nowrap">
                    {presenceOptionalPermission
                      ? `استئذان ${presenceOptionalPermission} ⬅️ (${presenceManualEval.windowRange24})`
                      : 'بدون استئذان صباحي'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectPresencePermission('')}
                    className={`py-2 px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex flex-col items-center justify-center whitespace-nowrap ${
                      presenceOptionalPermission === ''
                        ? 'bg-slate-800 text-white border border-slate-600 shadow-xs'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    <span>بدون استئذان</span>
                    <span className="text-[9px] opacity-80 font-sans">الوضع الافتراضي</span>
                  </button>

                  {PRESENCE_PERMISSION_WINDOW_OPTIONS.map((opt) => (
                    <button
                      key={opt.permissionStart}
                      type="button"
                      onClick={() => handleSelectPresencePermission(opt.permissionStart)}
                      className={`py-2 px-2 rounded-xl text-xs font-mono tabular-nums transition-colors cursor-pointer flex flex-col items-center justify-center whitespace-nowrap ${
                        presenceOptionalPermission === opt.permissionStart
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-400 font-black shadow-xs'
                          : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                      }`}
                    >
                      <span>{opt.permissionStart}</span>
                      <span className="text-[9px] opacity-85">({opt.windowRange24})</span>
                    </button>
                  ))}
                </div>

                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-300">الفترة المسموح بها للبصمة:</span>
                  <div className="text-left">
                    <span className="font-mono tabular-nums font-black text-amber-300 text-xs sm:text-sm block">
                      {presenceManualEval.windowRange24}
                    </span>
                    <span className="text-[9.5px] text-slate-400 block">
                      {presenceManualEval.windowBasisLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Presence Punch Time Input & Dynamic Quick Presets */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-400" />
                    <span>وقت بصمة إثبات التواجد :</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono tabular-nums whitespace-nowrap">
                    المسموح: {presenceManualEval.windowRange24}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="time"
                    value={presencePunchTime}
                    onChange={(e) => setPresencePunchTime(e.target.value)}
                    required
                    className={`flex-1 px-4 py-3 rounded-xl border bg-slate-900 font-mono tabular-nums font-black text-xl text-center focus:ring-2 focus:outline-none ${
                      presenceManualEval.isWithinAllowedWindow
                        ? 'border-emerald-500/60 text-emerald-300 focus:ring-emerald-400'
                        : 'border-amber-500/70 text-amber-300 focus:ring-amber-400'
                    }`}
                  />
                  <div className="text-right text-xs">
                    <span className="text-[10px] text-slate-400 block">التوقيت المختار:</span>
                    <strong className="text-white text-sm font-bold font-mono tabular-nums">
                      {presenceManualEval.punchTime24}
                    </strong>
                  </div>
                </div>

                <div>
                  <span className="text-[10.5px] text-slate-400 block mb-1.5">
                    {activePresencePermOption
                      ? `أوقات سريعة بعد ساعتين من استئذان ${activePresencePermOption.permissionStart}:`
                      : 'أوقات سريعة لبصمة إثبات التواجد:'}
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {(activePresencePermOption
                      ? activePresencePermOption.presets
                      : [
                          { label: '09:05 ص', value: '09:05', desc: 'بداية الفترة' },
                          { label: '09:30 ص', value: '09:30', desc: 'ضمن الفترة' },
                          { label: '10:01 ص', value: '10:01', desc: 'آخر فترة' },
                          { label: '10:15 ص', value: '10:15', desc: 'ضمن الفترة' },
                          { label: '10:30 ص', value: '10:30', desc: 'ضمن الفترة' },
                          { label: '11:00 ص', value: '11:00', desc: 'آخر موعد' },
                        ]
                    ).map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => setPresencePunchTime(p.value)}
                        className={`py-1.5 px-1 rounded-xl text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer flex flex-col items-center whitespace-nowrap ${
                          presencePunchTime === p.value
                            ? 'bg-amber-500 text-slate-950 font-black shadow-md border border-amber-300'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                        }`}
                      >
                        <span>{p.label}</span>
                        <span className="text-[8.5px] opacity-80 font-sans">{p.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Window Compliance & Non-Blocking Warning Box */}
              <div
                className={`p-3.5 rounded-2xl border space-y-1.5 transition-colors ${
                  presenceManualEval.isWithinAllowedWindow
                    ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                    : 'bg-amber-950/60 border-amber-500/60 text-amber-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {presenceManualEval.isWithinAllowedWindow ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <span className="text-xs font-black text-white">
                      {presenceManualEval.statusTitle}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-bold whitespace-nowrap ${
                      presenceManualEval.isWithinAllowedWindow ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {presenceManualEval.statusBadge}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  {presenceManualEval.statusMessage}
                </p>
              </div>

              {/* Official Reason & Note */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300">
                  سبب أو مرجع توثيق إثبات التواجد:
                </label>
                <select
                  value={presenceManualReason}
                  onChange={(e) => setPresenceManualReason(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-xs text-white font-bold focus:ring-2 focus:ring-amber-500 focus:outline-none"
                >
                  <option value="توثيق بصمة إثبات التواجد بجهاز المدرسة / ديوان الوزارة">
                    توثيق بصمة إثبات التواجد بجهاز المدرسة / ديوان الوزارة
                  </option>
                  <option value="إثبات تواجد مع استئذان صباحي رسمي (موعد الاستئذان 07:00)">
                    إثبات تواجد مع استئذان صباحي رسمي (موعد الاستئذان 07:00)
                  </option>
                  <option value="إثبات تواجد مع استئذان صباحي رسمي (موعد الاستئذان 07:30)">
                    إثبات تواجد مع استئذان صباحي رسمي (موعد الاستئذان 07:30)
                  </option>
                  <option value="إثبات تواجد مع استئذان صباحي رسمي (موعد الاستئذان 08:00)">
                    إثبات تواجد مع استئذان صباحي رسمي (موعد الاستئذان 08:00)
                  </option>
                  <option value="عطل فني مؤقت في جهاز البصمة البيومترية">
                    عطل فني مؤقت في جهاز البصمة البيومترية
                  </option>
                  <option value="تكليف إداري / مهمة عمل رسمية معتمدة">
                    تكليف إداري / مهمة عمل رسمية معتمدة
                  </option>
                </select>

                <input
                  type="text"
                  placeholder="ملاحظة إضافية (اختياري)"
                  value={presenceManualNote}
                  onChange={(e) => setPresenceManualNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-950 text-xs text-white placeholder-slate-500 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition-all cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4 text-slate-950" />
                <span>
                  {presenceManualEval.isWithinAllowedWindow
                    ? 'اعتماد وحفظ بصمة إثبات التواجد ✓'
                    : 'توثيق وحفظ بصمة إثبات التواجد مع الحالة ✓'}
                </span>
              </button>
            </form>
          ) : activeTab === 'manual' && selectedPunchType === 'check_out' ? (
            /* Dedicated Manual Check-Out ('تسجيل الخروج والانصراف المسائي') Sub-Panel */
            <form onSubmit={handleSaveManualCheckOut} className="space-y-4 animate-in fade-in">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2 text-rose-400 font-bold text-xs">
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل يدوي لبصمة الانصراف المسائي</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  سجّل توقيت الخروج الفعلي مع مطابقة فورية لساعات الدوام المقررة ({currentCheckOutGender === 'female' ? '6:15 س إناث · آخر موعد 2:45 م' : '6:30 س ذكور · آخر موعد 03:00 م'}).
                </p>
              </div>

              {/* Shift Gender Selector Synced with Check-Out Calculator */}
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300">ساعات الدوام المقررة:</span>
                  <span className="text-[11px] text-rose-300 font-mono tabular-nums font-bold">
                    الموعد المقرر: {checkOutDepartureCalc.departureTime12}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectCheckOutGender('female')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      currentCheckOutGender === 'female'
                        ? 'bg-rose-600 text-white shadow-md'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    <span>إناث (6:15 س)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectCheckOutGender('male')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      currentCheckOutGender === 'male'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    <span>ذكور (6:30 س)</span>
                  </button>
                </div>
              </div>

              {/* Manual Departure Time Picker & Presets */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-rose-400" />
                    <span>وقت تسجيل الانصراف الفعلي:</span>
                  </label>
                  <span className="text-[10.5px] text-slate-400 font-mono tabular-nums">
                    المقرر: {checkOutDepartureCalc.departureTime12} · السقف: {manualCheckOutCutoff.maxTime12Ar}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="time"
                    max={manualCheckOutCutoff.maxTime24}
                    value={manualCheckOutTime}
                    onChange={(e) => handleChangeManualCheckOutTime(e.target.value)}
                    required
                    className="flex-1 px-4 py-3 rounded-xl border border-rose-500/60 bg-slate-900 text-rose-300 font-mono tabular-nums font-black text-xl text-center focus:ring-2 focus:ring-rose-400 focus:outline-none"
                  />
                  <div className="text-right text-xs">
                    <span className="text-[10px] text-slate-400 block">التوقيت المعتمد:</span>
                    <strong className="text-white text-sm font-bold font-mono tabular-nums">
                      {manualCheckOutEval.punchTime12}
                    </strong>
                  </div>
                </div>

                {manualCheckOutClampNotice && (
                  <div className="px-3 py-2 rounded-xl bg-amber-950/60 border border-amber-500/60 text-amber-200 text-[11px] font-semibold flex items-start gap-2 leading-relaxed">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{manualCheckOutClampNotice}</span>
                  </div>
                )}

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {manualCheckOutQuickPresets.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => handleChangeManualCheckOutTime(p.value)}
                      className={`py-1.5 px-1 rounded-xl text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer flex flex-col items-center whitespace-nowrap ${
                        manualCheckOutTime === p.value
                          ? 'bg-rose-600 text-white shadow-md border border-rose-400'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                      }`}
                    >
                      <span>{p.label}</span>
                      <span className="text-[8.5px] opacity-80 font-sans">{p.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Check-Out Compliance Feedback */}
              <div
                className={`p-3.5 rounded-2xl border space-y-1 transition-colors ${
                  manualCheckOutEval.isCompliant
                    ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                    : 'bg-amber-950/60 border-amber-500/60 text-amber-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  {manualCheckOutEval.isCompliant ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                  <span className="text-xs font-black text-white">
                    {manualCheckOutEval.statusTitle}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed">{manualCheckOutEval.statusMessage}</p>
              </div>

              {/* Reason & Optional Note */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300">
                  سبب أو مرجع توثيق الانصراف:
                </label>
                <select
                  value={manualCheckOutReason}
                  onChange={(e) => setManualCheckOutReason(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-xs text-white font-bold focus:ring-2 focus:ring-rose-500 focus:outline-none"
                >
                  <option value="بصمة جهاز المدرسة / ديوان الوزارة المعتمد للانصراف">
                    بصمة جهاز المدرسة / ديوان الوزارة المعتمد للانصراف
                  </option>
                  <option value="استئذان نهاية الدوام المعتمد">
                    استئذان نهاية الدوام المعتمد
                  </option>
                  <option value="عطل فني مؤقت في جهاز البصمة عند الخروج">
                    عطل فني مؤقت في جهاز البصمة عند الخروج
                  </option>
                  <option value="تكليف إداري أو مهمة رسمية حتى نهاية الدوام">
                    تكليف إداري أو مهمة رسمية حتى نهاية الدوام
                  </option>
                </select>
                <input
                  type="text"
                  placeholder="ملاحظة إضافية (اختياري)"
                  value={manualCheckOutNote}
                  onChange={(e) => setManualCheckOutNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-950 text-xs text-white placeholder-slate-500 focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-600 via-pink-600 to-rose-600 hover:from-rose-500 hover:to-pink-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>اعتماد وحفظ بصمة الانصراف المسائي ✓</span>
              </button>
            </form>
          ) : activeTab === 'manual' ? (
            /* Manual Check-In Sub-Panel with Live Auto-Calculation */
            <form onSubmit={handleSaveManualCheckIn} className="space-y-4 animate-in fade-in">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                  <LogIn className="w-4 h-4" />
                  <span>تسجيل دخول وحضور يدوي للبصمة (الدوام المرن)</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  أدخل وقت تسجيل حضورك الصباحي الفعلي، وسيقوم النظام باحتساب موعد الانصراف الرسمي فورياً وحفظ السجل المعتمد.
                </p>
              </div>

              {/* Morning Permission Toggle & Start Time Selector (07:00 / 07:30 / 08:00) */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    <span>نوع الحضور الصباحي اليوم:</span>
                  </span>
                  {manualHasPermission && (
                    <span className="text-[10.5px] text-amber-300 font-mono tabular-nums">
                      استئذان بداية {manualPermissionStart}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleManualPermission(false)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      !manualHasPermission
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    حضور مرن اعتيادي
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleManualPermission(true)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      manualHasPermission
                        ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    استئذان بداية الدوام
                  </button>
                </div>
                {manualHasPermission && (
                  <div className="space-y-2 pt-1">
                    <span className="text-[10.5px] text-slate-300 font-bold block">
                      اختر توقيت بداية الاستئذان الصباحي:
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {MORNING_PERMISSION_BRACKETS.map((b) => (
                        <button
                          key={b.start}
                          type="button"
                          onClick={() => handleSelectManualPermissionStart(b.start)}
                          className={`py-1.5 px-2 rounded-xl text-[11px] font-mono tabular-nums transition-colors cursor-pointer flex flex-col items-center ${
                            manualPermissionStart === b.start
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

              {/* Time selection */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-emerald-400" />
                    <span>
                      {manualHasPermission
                        ? 'وقت بصمة الدخول الفعلية :'
                        : 'وقت تسجيل الحضور الفعلي:'}
                    </span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                    {manualHasPermission
                      ? `بداية الاستئذان: ${manualPermissionStart}`
                      : '07:00 – 08:30 ص'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="time"
                    min="06:00"
                    max="11:59"
                    value={manualTime}
                    onChange={(e) => handleChangeManualCheckInTime(e.target.value)}
                    required
                    className="flex-1 px-4 py-3 rounded-xl border border-emerald-500/60 bg-slate-900 text-emerald-300 font-mono tabular-nums font-black text-xl text-center focus:ring-2 focus:ring-emerald-400 focus:outline-none"
                  />
                  <div className="text-right text-xs">
                    <span className="text-[10px] text-slate-400 block">التوقيت الصباحي:</span>
                    <strong className="text-white text-sm font-bold font-mono tabular-nums">
                      {formatTimeHHMM12Ar(manualTime)}
                    </strong>
                  </div>
                </div>

                {manualCheckInClampNotice && (
                  <div className="px-3 py-2 rounded-xl bg-amber-950/60 border border-amber-500/60 text-amber-200 text-[11px] font-semibold flex items-start gap-2 leading-relaxed">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{manualCheckInClampNotice}</span>
                  </div>
                )}

                {/* Quick Presets */}
                <div>
                  <span className="text-[10.5px] text-slate-400 block mb-1.5">
                    {manualHasPermission
                      ? 'أوقات سريعة لبصمة الدخول الفعلية :'
                      : 'خيارات سريعة وفق الدوام المرن:'}
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {(manualHasPermission
                      ? activeManualBracket.presets
                      : [
                          { label: '07:00 ص', value: '07:00', desc: 'بداية المرونة' },
                          { label: '07:15 ص', value: '07:15', desc: 'دوام مبكر' },
                          { label: '07:30 ص', value: '07:30', desc: 'منتصف المرونة' },
                          { label: '07:45 ص', value: '07:45', desc: 'مرونة اعتيادية' },
                          { label: '08:00 ص', value: '08:00', desc: 'نهاية المرونة' },
                          { label: '08:30 ص', value: '08:30', desc: 'نهاية السماح' },
                        ]
                    ).map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => handleChangeManualCheckInTime(p.value)}
                        className={`py-1.5 px-1 rounded-xl text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer flex flex-col items-center ${
                          manualTime === p.value
                            ? 'bg-emerald-600 text-white shadow-md border border-emerald-400'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                        }`}
                      >
                        <span>{p.label}</span>
                        <span className="text-[8.5px] opacity-80 font-sans">{p.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Gender toggle */}
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300">ساعات الدوام المقررة:</span>
                  <span className="text-[10.5px] text-slate-400">
                    {manualGender === 'female' ? '6:15 ساعات (إناث)' : '6:30 ساعات (ذكور)'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectCheckOutGender('female')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      manualGender === 'female'
                        ? 'bg-pink-600 text-white shadow-md'
                        : 'bg-slate-900 text-slate-400 border border-slate-800'
                    }`}
                  >
                    <span>إناث (6:15 س)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectCheckOutGender('male')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      manualGender === 'male'
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-slate-900 text-slate-400 border border-slate-800'
                    }`}
                  >
                    <span>ذكور (6:30 س)</span>
                  </button>
                </div>
              </div>

              {/* Live Auto-Calculation Box */}
              <div className="p-4 rounded-3xl bg-slate-950 border border-emerald-500/35 space-y-3 shadow-xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-black text-white">
                      النتيجة المحسوبة فورياً (ضوابط الدوام المرن والتواجد)
                    </span>
                  </div>
                  <span className="text-[10px] text-emerald-300 font-medium">حساب آلي</span>
                </div>

                {/* Presence Proof (+2:01, 60-min window) Output */}
                <div
                  className={`p-3 rounded-2xl border space-y-1 ${
                    manualPresenceCalc.isExemptFromPresence
                      ? 'bg-emerald-950/40 border-emerald-500/40'
                      : 'bg-amber-950/35 border-amber-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10.5px] font-bold flex items-center gap-1 ${
                        manualPresenceCalc.isExemptFromPresence ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      <Fingerprint className="w-3.5 h-3.5 shrink-0" />
                      <span>نافذة بصمة إثبات التواجد (+2:01 · 60 دقيقة):</span>
                    </span>
                    <span className="text-[9.5px] text-slate-300 font-mono tabular-nums">
                      {manualPresenceCalc.isExemptFromPresence ? 'معفى ✓' : '60 دقيقة'}
                    </span>
                  </div>
                  <p
                    className={`text-base sm:text-lg font-black font-mono tabular-nums ${
                      manualPresenceCalc.isExemptFromPresence ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {manualPresenceCalc.isExemptFromPresence
                      ? 'غير ملزم ببصمة تواجد ✓'
                      : `${manualPresenceCalc.presenceProofTime12} – ${manualPresenceCalc.presenceWindowEnd12}`}
                  </p>
                  <p className="text-[10px] text-slate-300/90 leading-relaxed">
                    {manualPresenceCalc.ruleText}
                  </p>
                </div>

                {/* Departure Output */}
                <div className="p-3 rounded-2xl bg-rose-950/40 border border-rose-500/40 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] text-rose-300 font-bold flex items-center gap-1">
                      <LogOut className="w-3.5 h-3.5 text-rose-400" />
                      <span>بصمة الانصراف والخروج المقررة:</span>
                    </span>
                    <span className="text-[9.5px] text-rose-200">
                      {manualDepartureCalc.workDurationHours}
                    </span>
                  </div>
                  <p className="text-lg font-black font-mono tabular-nums text-rose-400">
                    {manualDepartureCalc.departureTime12}
                  </p>
                  <p className="text-[10px] text-rose-200/80">
                    {manualDepartureCalc.statusNote}
                  </p>
                </div>
              </div>

              {/* Reason */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300">
                  سبب أو مرجع التسجيل اليدوي:
                </label>
                <select
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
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
                  placeholder="ملاحظة إضافية (اختياري)"
                  value={manualCustomNote}
                  onChange={(e) => setManualCustomNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-950 text-xs text-white placeholder-slate-500 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-600 to-emerald-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-slate-950" />
                <span>اعتماد وحفظ تسجيل الدخول للبصمة ✓</span>
              </button>
            </form>
          ) : verifiedRecord ? (
            /* Success Verified Certificate Card for this punch type */
            <div className={`p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-2 ${punchMeta.borderClass} text-white space-y-4 animate-in zoom-in-95 duration-300 shadow-2xl`}>
              {/* Emblem Header */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className={`w-10 h-10 rounded-2xl bg-gradient-to-tr ${punchMeta.bgGradient} text-slate-950 flex items-center justify-center font-bold shadow-lg`}>
                    <CheckCircle2 className="w-6 h-6 text-slate-950" />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-black text-white">
                      {punchMeta.successTitle}
                    </h4>
                    <span className="text-[10px] font-mono text-emerald-400/90">
                      كود الاعتماد: {verifiedRecord.verificationCode}
                    </span>
                  </div>
                </div>
                <span className="text-[9px] bg-emerald-900/90 text-emerald-200 border border-emerald-500/50 font-black px-2 py-0.5 rounded-full">
                  معتمد رسمياً
                </span>
              </div>

              {/* Details Grid */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-950/70 p-3 rounded-2xl border border-slate-800">
                  <span className="text-[10.5px] text-slate-400 block mb-0.5">اسم الموظف:</span>
                  <span className="font-bold text-white text-xs sm:text-sm">{verifiedRecord.userName}</span>
                  <span className="text-[10px] font-mono text-emerald-400 block mt-0.5">
                    المدني: {verifiedRecord.civilId}
                  </span>
                </div>
                <div className="bg-slate-950/70 p-3 rounded-2xl border border-slate-800">
                  <span className="text-[10.5px] text-slate-400 block mb-0.5">نوع البصمة:</span>
                  <span className={`font-bold text-xs sm:text-sm block ${punchMeta.textColor}`}>
                    {punchMeta.shortTitle}
                  </span>
                  <span className="text-[10px] text-slate-300 block mt-0.5">{verifiedRecord.department}</span>
                </div>
                <div className="bg-slate-950/70 p-3 rounded-2xl border border-slate-800">
                  <span className="text-[10.5px] text-slate-400 block mb-0.5">توقيت البصمة المعتمد:</span>
                  <span className="font-mono text-xs sm:text-sm font-bold text-amber-300 block">
                    {verifiedRecord.timeFormatted}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">{verifiedRecord.dateFormatted}</span>
                </div>
                <div className="bg-slate-950/70 p-3 rounded-2xl border border-slate-800">
                  <span className="text-[10.5px] text-slate-400 block mb-0.5">حالة السجل:</span>
                  {verifiedRecord.isWithinAllowedWindow === false ? (
                    <span className="font-bold text-amber-400 text-xs sm:text-sm flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>مسجل خارج الفترة المسموحة</span>
                    </span>
                  ) : (
                    <span className="font-bold text-emerald-400 text-xs sm:text-sm flex items-center gap-1">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>
                        {verifiedRecord.allowedWindowRange
                          ? 'ضمن الفترة المسموح بها'
                          : punchMeta.statusText}
                      </span>
                    </span>
                  )}
                  <span className="text-[10px] text-slate-400">ديوان الخدمة المدنية</span>
                </div>
              </div>

              {/* Saved Permission & Allowed Window Summary (for Presence Proof records) */}
              {(verifiedRecord.allowedWindowRange || verifiedRecord.windowStatusNote) && (
                <div
                  className={`p-3 rounded-2xl border text-[11px] space-y-1 ${
                    verifiedRecord.isWithinAllowedWindow === false
                      ? 'bg-amber-950/50 border-amber-500/50 text-amber-200'
                      : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-300">
                      {verifiedRecord.permissionStartTime
                        ? `وقت استئذان الموظف: ${verifiedRecord.permissionStartTime}`
                        : 'الفترة المرجعية للبصمة:'}
                    </span>
                    {verifiedRecord.allowedWindowRange && (
                      <span className="font-mono tabular-nums font-bold text-white">
                        الفترة المسموح بها: {verifiedRecord.allowedWindowRange}
                      </span>
                    )}
                  </div>
                  {verifiedRecord.windowStatusNote && (
                    <p className="font-bold text-[10.5px]">
                      الحالة المحفوظة: {verifiedRecord.windowStatusNote}
                    </p>
                  )}
                </div>
              )}

              {/* Device and GPS */}
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">الجهاز والمنظومة:</span>
                  <span className="font-bold text-emerald-300 flex items-center gap-1">
                    <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{verifiedRecord.deviceInfo}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">النطاق الجغرافي:</span>
                  <span className="font-bold text-cyan-300 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="truncate max-w-[200px]">{verifiedRecord.gpsLocation}</span>
                  </span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleCopyCode(verifiedRecord.verificationCode)}
                  className="flex-1 py-2.5 rounded-xl border border-emerald-500/50 bg-slate-950/80 hover:bg-slate-800 text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'تم النسخ ✓' : 'نسخ كود الإثبات'}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintReceipt}
                  className="flex-1 py-2.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-300" />
                  <span>طباعة الشهادة</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const wasManual = verifiedRecord.method === 'manual';
                    setVerifiedRecord(null);
                    setScanStatus('idle');
                    setScanProgress(0);
                    if (wasManual) {
                      setActiveTab('manual');
                    }
                  }}
                  className="flex-1 py-2.5 rounded-2xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors cursor-pointer"
                >
                  {verifiedRecord.method === 'manual' ? 'تعديل التسجيل اليدوي' : 'إعادة تسجيل البصمة'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className={`flex-1 py-2.5 rounded-2xl ${punchMeta.activeBg} hover:opacity-95 text-white font-black text-xs transition-colors cursor-pointer shadow-lg`}
                >
                  تم الاعتماد · إغلاق ✓
                </button>
              </div>
            </div>
          ) : (
            /* Live Verification Mode */
            <>
              {/* Employee Header Strip */}
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl ${
                      activeUser.avatarColor || 'bg-emerald-600'
                    } text-white font-bold flex items-center justify-center text-xs shrink-0`}
                  >
                    {activeUser.name.slice(0, 1)}
                  </div>
                  <div>
                    <p className="font-bold text-white text-xs">{activeUser.name}</p>
                    <p className="text-[10px] text-slate-400 font-mono">
                      الرقم المدني: {activeUser.civilId || activeUser.employeeNumber}
                    </p>
                  </div>
                </div>
                <div className="text-left font-mono">
                  <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950/70 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    {activeUser.department}
                  </span>
                </div>
              </div>

              {/* Quick Permissions & Presence Fingerprint Obligation Strip */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden">
                <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2 text-xs">
                    {presenceStatus.isExemptFromPresence ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <span
                        className={`font-extrabold ${
                          presenceStatus.isExemptFromPresence ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {presenceStatus.isExemptFromPresence
                          ? 'غير ملزوم ببصمة التواجد (معفي)'
                          : 'ملزوم ببصمة التواجد'}
                      </span>
                      {todayPermission ? (
                        <span className="text-[11px] text-slate-300 mr-2 font-mono tabular-nums">
                          · إذن ({formatTimeHHMM12Ar(todayPermission.startTime24)} –{' '}
                          {formatTimeHHMM12Ar(todayPermission.endTime24)})
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400 mr-2">
                          · لا يوجد إذن مسجّل اليوم
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsQuickPermOpen((prev) => !prev)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isQuickPermOpen
                      ? 'إخفاء الأذونات'
                      : todayPermission
                      ? 'تعديل الإذن'
                      : '+ إضافة إذن للبصمة'}
                  </button>
                </div>

                {isQuickPermOpen && (
                  <div className="px-3 pb-3">
                    <QuickWorkPermissionPanel
                      userId={activeUser.id}
                      userName={activeUser.name}
                      shiftGender={currentCheckOutGender}
                      arrivalTime24={checkInArrivalHHMM}
                      existingPermission={todayPermission}
                      variant="dark"
                      onSaved={() => setTodayPermission(getTodayWorkPermission(activeUser.id))}
                      onDeleted={() => setTodayPermission(getTodayWorkPermission(activeUser.id))}
                      onClose={() => setIsQuickPermOpen(false)}
                    />
                  </div>
                )}
              </div>

              {/* Explicit Check-In vs Presence Proof Separation Summary */}
              {selectedPunchType === 'check_in' && (
                <div className="p-3.5 rounded-2xl border bg-emerald-950/35 border-emerald-500/40 text-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                    <div className="flex items-center gap-2">
                      <LogIn className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-xs font-bold text-white">
                        الحضور الصباحي (مسار مستقل عن بصمة التواجد)
                      </span>
                    </div>
                    <span className="text-[10.5px] font-mono tabular-nums text-emerald-300 font-bold">
                      07:00 – 08:30 ص
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    تُثبت هذه البصمة وقت دخولك الصباحي فقط، وبعدها تفتح تلقائياً نافذة{' '}
                    <strong className="text-amber-300">بصمة إثبات التواجد (+2:01 ساعة ولمدة 60 دقيقة)</strong>{' '}
                    ثم موعد الانصراف المقرر.
                  </p>
                </div>
              )}

              {/* Kuwait Civil Service Presence Timing & Morning Permission 07:00 Exemption Card */}
              {selectedPunchType === 'presence' && (
                <div
                  className={`p-3.5 rounded-2xl border transition-all space-y-2.5 ${
                    presenceStatus.isExemptFromPresence || presenceStatus.isReadyForPresence
                      ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200'
                      : presenceStatus.hasCheckedIn
                      ? 'bg-amber-950/60 border-amber-500/60 text-amber-200'
                      : 'bg-slate-950/80 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <div className="flex items-center gap-2">
                      {presenceStatus.isExemptFromPresence ? (
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <span className="text-xs font-black text-white">
                        {presenceStatus.isExemptFromPresence
                          ? presenceStatus.hasMorningPermission
                            ? `إعفاء إثبات التواجد (استئذان بداية ${presenceStatus.permissionStart24 || '07:00'})`
                            : 'إعفاء إثبات التواجد (تخفيف ساعات العمل)'
                          : 'قاعدة إثبات التواجد (ساعتين ودقيقة - نشرة 55)'}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-bold ${
                        presenceStatus.isExemptFromPresence || presenceStatus.isReadyForPresence
                          ? 'text-emerald-300'
                          : presenceStatus.hasCheckedIn
                          ? 'text-amber-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {presenceStatus.statusBadge}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80">
                      <span className="text-[10px] text-slate-400 block mb-0.5">بصمة الدخول المسجلة:</span>
                      <span className="font-mono tabular-nums font-bold text-white text-xs sm:text-sm">
                        {presenceStatus.checkInTimeFormatted}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/80">
                      <span className="text-[10px] text-slate-400 block mb-0.5">
                        فترة إثبات التواجد:
                      </span>
                      <span
                        className={`font-bold text-xs sm:text-sm ${
                          presenceStatus.isExemptFromPresence
                            ? 'text-emerald-300'
                            : 'font-mono tabular-nums text-amber-300'
                        }`}
                      >
                        {presenceStatus.presenceTargetTimeFormatted}
                      </span>
                    </div>
                  </div>

                  {presenceStatus.isExemptFromPresence ? (
                    <div className="space-y-1 text-[11px] pt-0.5">
                      <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>غير ملزم ببصمة تواجد اليوم ✓</span>
                      </p>
                      {presenceStatus.hasMorningPermission ? (
                        <p className="text-[10.5px] text-emerald-200/90 leading-relaxed">
                          وفق ضوابط ديوان الخدمة المدنية: عند وجود استئذان بداية الدوام الساعة{' '}
                          <span className="font-mono tabular-nums font-bold">{presenceStatus.permissionStart24 || '07:00'}</span>، تكون فترة التواجد{' '}
                          <span className="font-mono tabular-nums font-bold">({presenceStatus.presenceWindowRange24 || '09:01 - 10:00'})</span>، وحيث إن بصمة الدخول تمت خلال هذه الفترة فلا يُلزم الموظف ببصمة تواجد إضافية.
                        </p>
                      ) : (
                        <p className="text-[10.5px] text-emerald-200/90 leading-relaxed">
                          {presenceStatus.exemptionReason ||
                            'وفق ضوابط ديوان الخدمة المدنية: تخفيف ذوي الإعاقة (المعاق نفسه) والمكلف برعاية معاق معفى من بصمة إثبات التواجد.'}
                        </p>
                      )}
                    </div>
                  ) : !presenceStatus.hasCheckedIn ? (
                    <div className="flex items-center justify-between gap-2 text-[11px] pt-1">
                      <span className="text-slate-300">
                        يلزم تسجيل الحضور الصباحي أولاً لبدء احتساب وقت إثبات التواجد.
                      </span>
                      <button
                        type="button"
                        onClick={() => handleChangePunchType('check_in')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10.5px] shrink-0 cursor-pointer transition-colors"
                      >
                        تسجيل الحضور
                      </button>
                    </div>
                  ) : !presenceStatus.isReadyForPresence ? (
                    <div className="space-y-1 text-[11px] pt-0.5">
                      <p className="font-bold text-amber-300 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{presenceStatus.remainingFormatted}</span>
                      </p>
                      <p className="text-[10px] text-amber-200/80 leading-relaxed">
                        تنبيه ديوان الخدمة المدنية: بصمة إثبات التواجد قبل بداية الفترة المحددة ({presenceStatus.presenceTargetTimeFormatted}) تُرفض بالنظام آلياً.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1 text-[11px] pt-0.5">
                      <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{presenceStatus.remainingFormatted}</span>
                      </p>
                      <p className="text-[10px] text-emerald-200/85">
                        تم استيفاء شرط الساعتين ودقيقة واحدة (+121 دقيقة) بنجاح. يمكنك التوثيق فوراً.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Check-Out Evening Departure Calculation from Check-In Punch with Female/Male Toggle */}
              {selectedPunchType === 'check_out' && (
                <div className="p-3.5 rounded-2xl border bg-rose-950/35 border-rose-500/40 text-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                    <div className="flex items-center gap-2">
                      <LogOut className="w-4 h-4 text-rose-400 shrink-0" />
                      <span className="text-xs font-black text-white">
                        تحديد الانصراف المسائي من بصمة الحضور
                      </span>
                    </div>
                    <span className="text-[10px] font-mono tabular-nums text-rose-300 font-bold whitespace-nowrap">
                      {checkOutDepartureCalc.workDurationHours}
                    </span>
                  </div>

                  {/* Instant Female / Male Segmented Toggle */}
                  <div
                    role="group"
                    aria-label="اختيار فئة الدوام إناث أو ذكور"
                    className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectCheckOutGender('female')}
                      aria-pressed={currentCheckOutGender === 'female'}
                      className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
                        currentCheckOutGender === 'female'
                          ? 'bg-rose-600 text-white shadow-sm'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span>إناث</span>
                      <span className="text-[10.5px] font-mono tabular-nums opacity-90">(6:15 س)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectCheckOutGender('male')}
                      aria-pressed={currentCheckOutGender === 'male'}
                      className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
                        currentCheckOutGender === 'male'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span>ذكور</span>
                      <span className="text-[10.5px] font-mono tabular-nums opacity-90">(6:30 س)</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block mb-0.5">
                        {checkInArrivalHHMM ? 'بصمة الحضور الصباحية:' : 'معاينة ذكية للحضور:'}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-white text-xs sm:text-sm block">
                        {formatTimeHHMM12Ar(effectiveCheckOutArrivalHHMM)}
                      </span>
                      {checkInArrivalHHMM && checkOutDepartureCalc.hasMorningPermission && (
                        <span className="text-[9.5px] font-mono tabular-nums text-amber-300 block mt-0.5">
                          استئذان {checkOutDepartureCalc.permissionStart24 || '07:00'}
                        </span>
                      )}
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-900/80 border border-rose-500/30">
                      <span className="text-[10px] text-slate-400 block mb-0.5">
                        موعد الانصراف المحدد:
                      </span>
                      <span className="font-mono tabular-nums font-black text-rose-300 text-sm sm:text-base block">
                        {checkOutDepartureCalc.departureTime12}
                      </span>
                    </div>
                  </div>

                  {!checkInArrivalHHMM && (
                    <div className="space-y-1.5 pt-0.5">
                      <span className="text-[10px] text-slate-300 block">
                        اختر وقت الحضور الافتراضي للمعاينة الذكية قبل البصمة:
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {EVENING_DEPARTURE_PREVIEW_PRESETS.map((preset) => (
                          <button
                            key={preset.value}
                            type="button"
                            onClick={() => handleSelectPreviewArrivalTime(preset.value)}
                            className={`px-2 py-1 rounded-lg text-[10.5px] font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                              effectiveCheckOutArrivalHHMM === preset.value
                                ? 'bg-rose-600 border-rose-500 text-white font-bold'
                                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-rose-400'
                            }`}
                          >
                            {preset.value}
                          </button>
                        ))}
                        <input
                          type="time"
                          value={effectiveCheckOutArrivalHHMM}
                          onChange={(e) => handleSelectPreviewArrivalTime(e.target.value)}
                          aria-label="توقيت الحضور للمعاينة الذكية"
                          className="h-7 px-2 rounded-lg border border-slate-700 bg-slate-900 text-[11px] font-mono tabular-nums text-white focus:outline-none focus:ring-1 focus:ring-rose-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* GPS Range Indicator */}
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-emerald-950 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-200">نطاق العمل الحكومي:</span>
                      <span className="text-[9.5px] font-bold text-emerald-400 bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-500/30">
                        داخل النطاق ✓
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate">{gpsLocationText}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCheckGps}
                  disabled={isCheckingGps}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10.5px] font-bold shrink-0 transition-colors cursor-pointer"
                >
                  {isCheckingGps ? 'جاري الفحص...' : 'تحديث GPS'}
                </button>
              </div>

              {scanStatus === 'scanning' && (
                <div className="w-full p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-300 font-bold">
                    <span>جاري توثيق {punchMeta.shortTitle}...</span>
                    <span className="font-mono text-emerald-400">{scanProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300 bg-gradient-to-r from-teal-400 to-emerald-400"
                      style={{ width: `${scanProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Direct Punch Documentation Action Row */}
              {scanStatus !== 'scanning' && (
                <div className="flex flex-col sm:flex-row items-stretch gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleStartVerification}
                    className={`flex-1 py-3.5 px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl active:scale-95 transition-all cursor-pointer ${
                      selectedPunchType === 'check_in'
                        ? 'bg-gradient-to-r from-emerald-500 via-teal-600 to-emerald-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 shadow-emerald-950/50'
                        : selectedPunchType === 'check_out'
                        ? 'bg-gradient-to-r from-rose-500 via-pink-600 to-red-600 hover:from-rose-400 hover:to-pink-500 text-white shadow-rose-950/50'
                        : 'bg-gradient-to-r from-amber-500 via-orange-600 to-amber-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 shadow-amber-950/50'
                    }`}
                  >
                    {selectedPunchType === 'check_in' ? (
                      <LogIn className="w-5 h-5" />
                    ) : selectedPunchType === 'check_out' ? (
                      <LogOut className="w-5 h-5" />
                    ) : (
                      <Fingerprint className="w-5 h-5" />
                    )}
                    <span>{punchMeta.btnText}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('manual')}
                    className="sm:w-auto py-3 px-4 rounded-2xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Clock className="w-4 h-4 text-sky-400" />
                    <span>تعديل الوقت يدوياً</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
