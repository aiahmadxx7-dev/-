/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Eye,
  Fingerprint,
  Info,
  RefreshCw,
  RotateCw,
  ScanFace,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
  AlertTriangle,
  Calendar,
  Layers,
  Image as ImageIcon,
  Lock,
  Bell,
} from 'lucide-react';
import {
  ReducedHoursReason,
  SchoolStageType,
  StageReducedHoursPreferences,
  TeacherPermissionMode,
  TeacherPresenceRecord,
  TeacherQuotaItem,
  UserProfile,
} from '../types.ts';
import { STAGE_ORDER } from './AllStagesSchoolTimetable.tsx';
import { StageFlexibleCircularModal } from './StageFlexibleCircularModal.tsx';
import {
  STAGE_PRESENCE_CONFIGS,
  STAGE_FLEXIBLE_GRACE_CONFIGS,
  calculateStagePresenceWindow,
  calculateStageGraceSchedule,
  evaluateStagePresencePunch,
  formatTimeHHMM12Ar,
  getCurrentTime24,
  getLocalDateKey,
  getStagePresencePresets,
  isReducedHoursPresenceExempt,
  getReducedHoursPresenceExemptionReasonAr,
} from '../utils/flexibleWorkHours.ts';
import {
  addTeacherPresenceRecord,
  deleteTeacherPresenceRecord,
  getTeacherPresenceRecords,
  getStageReducedHoursPrefs,
  STAGE_REDUCED_PREFS_EVENT,
  isEligiblePresenceExemptionReason,
  applyPresenceModeAndNotify,
} from '../utils/storage.ts';

interface TeacherPresenceSectionProps {
  teachers: TeacherQuotaItem[];
  activeUser?: UserProfile | null;
  selectedStage?: SchoolStageType;
  onStageChange?: (stage: SchoolStageType) => void;
  onRecordsCountChange?: (todayCount: number) => void;
}

export const TeacherPresenceSection: React.FC<TeacherPresenceSectionProps> = ({
  teachers,
  activeUser,
  selectedStage: externalStage,
  onStageChange,
  onRecordsCountChange,
}) => {
  const [internalStage, setInternalStage] = useState<SchoolStageType>(externalStage || 'متوسط');
  const activeStage = externalStage || internalStage;

  const handleSelectStage = (stage: SchoolStageType) => {
    setInternalStage(stage);
    onStageChange?.(stage);
    const cfg = STAGE_PRESENCE_CONFIGS[stage];
    setCustomArrival24(cfg.officialStart24);
    setPermissionStart24(cfg.defaultPermissionStart24);
    const nextWin = calculateStagePresenceWindow({
      stage,
      permissionMode,
      customArrivalTime24: cfg.officialStart24,
      permissionStartTime24: cfg.defaultPermissionStart24,
      reducedHoursReason: activeReducedPrefs.reason,
      reductionMinutes: activeReducedPrefs.reductionMinutes,
      presenceExemptionEnabled: activeReducedPrefs.presenceExemptionEnabled,
    });
    const defaultMidMin = nextWin.windowStartMin + 15;
    const hh = String(Math.floor(defaultMidMin / 60)).padStart(2, '0');
    const mm = String(defaultMidMin % 60).padStart(2, '0');
    setManualPunchTime24(`${hh}:${mm}`);
  };

  // Permission mode & time state
  const [permissionMode, setPermissionMode] = useState<TeacherPermissionMode>('without_permission');
  const [customArrival24, setCustomArrival24] = useState<string>(
    () => STAGE_PRESENCE_CONFIGS[activeStage].officialStart24
  );
  const [permissionStart24, setPermissionStart24] = useState<string>(
    () => STAGE_PRESENCE_CONFIGS[activeStage].defaultPermissionStart24
  );

  // Selected teacher or active user
  const [selectedAssigneeKey, setSelectedAssigneeKey] = useState<string>(() =>
    activeUser ? `user:${activeUser.id}` : teachers[0] ? `teacher:${teachers[0].id}` : ''
  );

  // Documentation method & inputs
  const [docMethod, setDocMethod] = useState<'manual' | 'camera'>('manual');
  const [manualPunchTime24, setManualPunchTime24] = useState<string>('09:46');
  const [noteInput, setNoteInput] = useState<string>('');

  // Camera state
  const [biometricType, setBiometricType] = useState<'face_id' | 'fingerprint'>('face_id');
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraLoading, setCameraLoading] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraTimeSource, setCameraTimeSource] = useState<'live' | 'window_sample'>('window_sample');
  const [cameraSampleTime24, setCameraSampleTime24] = useState<string>('09:46');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Records & UI state
  const [records, setRecords] = useState<TeacherPresenceRecord[]>(() => getTeacherPresenceRecords());
  const [logStageFilter, setLogStageFilter] = useState<'all' | SchoolStageType>('all');
  const [logPermissionFilter, setLogPermissionFilter] = useState<'all' | TeacherPermissionMode>('all');
  const [showTodayOnly, setShowTodayOnly] = useState<boolean>(true);
  const [showCompareTable, setShowCompareTable] = useState<boolean>(false);
  const [savedToast, setSavedToast] = useState<TeacherPresenceRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewPhotoRecord, setPreviewPhotoRecord] = useState<TeacherPresenceRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showCircularModal, setShowCircularModal] = useState<boolean>(false);

  const [activeReducedPrefs, setActiveReducedPrefs] = useState<StageReducedHoursPreferences>(() =>
    getStageReducedHoursPrefs()
  );

  useEffect(() => {
    const syncPrefs = () => setActiveReducedPrefs(getStageReducedHoursPrefs());
    window.addEventListener(STAGE_REDUCED_PREFS_EVENT, syncPrefs);
    return () => window.removeEventListener(STAGE_REDUCED_PREFS_EVENT, syncPrefs);
  }, []);

  const isEligibleExemptCategory = isEligiblePresenceExemptionReason(activeReducedPrefs.reason);
  const isReducedHoursExempt = isReducedHoursPresenceExempt(
    activeReducedPrefs.reason,
    activeReducedPrefs.reductionMinutes,
    activeReducedPrefs.presenceExemptionEnabled
  );

  const stageConfig = STAGE_PRESENCE_CONFIGS[activeStage];

  // Calculate live stage presence window & circular grace schedule
  const windowInfo = useMemo(
    () =>
      calculateStagePresenceWindow({
        stage: activeStage,
        permissionMode,
        customArrivalTime24: customArrival24,
        permissionStartTime24: permissionStart24,
        reducedHoursReason: activeReducedPrefs.reason,
        reductionMinutes: activeReducedPrefs.reductionMinutes,
        presenceExemptionEnabled: activeReducedPrefs.presenceExemptionEnabled,
      }),
    [activeStage, permissionMode, customArrival24, permissionStart24, activeReducedPrefs]
  );

  const graceScheduleInfo = useMemo(
    () =>
      calculateStageGraceSchedule({
        stage: activeStage,
        arrivalTime24: customArrival24,
        permissionMode,
        permissionStartTime24: permissionStart24,
        reducedHoursReason: activeReducedPrefs.reason,
        reductionMinutes: activeReducedPrefs.reductionMinutes,
        presenceExemptionEnabled: activeReducedPrefs.presenceExemptionEnabled,
      }),
    [activeStage, customArrival24, permissionMode, permissionStart24, activeReducedPrefs]
  );

  const handleQuickCategorySelect = (nextReason: ReducedHoursReason) => {
    const eligible = isEligiblePresenceExemptionReason(nextReason);
    const nextPrefs: StageReducedHoursPreferences = {
      stage: activeStage,
      reductionMinutes:
        nextReason === 'none'
          ? 0
          : activeReducedPrefs.reductionMinutes > 0
          ? activeReducedPrefs.reductionMinutes
          : 120,
      placement: activeReducedPrefs.placement || 'start',
      reason: nextReason,
      presenceExemptionEnabled: eligible,
    };
    const nextWin = calculateStagePresenceWindow({
      stage: activeStage,
      permissionMode,
      customArrivalTime24: customArrival24,
      permissionStartTime24: permissionStart24,
      reducedHoursReason: nextPrefs.reason,
      reductionMinutes: nextPrefs.reductionMinutes,
      presenceExemptionEnabled: nextPrefs.presenceExemptionEnabled,
    });
    const updated = applyPresenceModeAndNotify(nextPrefs, {
      windowRange12Ar: nextWin.windowRange12Ar,
      hasMorningPermission: permissionMode === 'with_permission',
      permissionStart12Ar: formatTimeHHMM12Ar(permissionStart24),
    });
    setActiveReducedPrefs(updated);
  };

  const handleToggleQuickExemption = () => {
    if (!isEligibleExemptCategory) return;
    const nextEnabled = !activeReducedPrefs.presenceExemptionEnabled;
    const nextPrefs: StageReducedHoursPreferences = {
      ...activeReducedPrefs,
      stage: activeStage,
      presenceExemptionEnabled: nextEnabled,
    };
    const nextWin = calculateStagePresenceWindow({
      stage: activeStage,
      permissionMode,
      customArrivalTime24: customArrival24,
      permissionStartTime24: permissionStart24,
      reducedHoursReason: nextPrefs.reason,
      reductionMinutes: nextPrefs.reductionMinutes,
      presenceExemptionEnabled: nextEnabled,
    });
    const updated = applyPresenceModeAndNotify(nextPrefs, {
      windowRange12Ar: nextWin.windowRange12Ar,
      hasMorningPermission: permissionMode === 'with_permission',
      permissionStart12Ar: formatTimeHHMM12Ar(permissionStart24),
    });
    setActiveReducedPrefs(updated);
  };

  // Sync sample camera time whenever window shifts significantly
  useEffect(() => {
    const midMin = windowInfo.windowStartMin + 15;
    const hh = String(Math.floor(midMin / 60)).padStart(2, '0');
    const mm = String(midMin % 60).padStart(2, '0');
    setCameraSampleTime24(`${hh}:${mm}`);
  }, [windowInfo.windowStartMin]);

  // Dynamic presets for manual entry
  const manualPresets = useMemo(() => getStagePresencePresets(windowInfo), [windowInfo]);

  // Selected person metadata
  const selectedPerson = useMemo(() => {
    if (selectedAssigneeKey.startsWith('teacher:')) {
      const id = selectedAssigneeKey.replace('teacher:', '');
      const t = teachers.find((item) => item.id === id);
      if (t) {
        return {
          id: t.id,
          name: t.name,
          civilId: t.civilId,
          schoolName: t.schoolName,
          stage: t.stage,
        };
      }
    }
    if (activeUser) {
      return {
        id: activeUser.id,
        name: activeUser.name,
        civilId: activeUser.civilId,
        schoolName: activeUser.workplace || activeUser.department,
        stage: activeStage,
      };
    }
    if (teachers[0]) {
      return {
        id: teachers[0].id,
        name: teachers[0].name,
        civilId: teachers[0].civilId,
        schoolName: teachers[0].schoolName,
        stage: teachers[0].stage,
      };
    }
    return {
      id: 'teacher_default',
      name: 'معلم المرحلة الدراسية',
      civilId: '',
      schoolName: 'العاصمة',
      stage: activeStage,
    };
  }, [selectedAssigneeKey, teachers, activeUser, activeStage]);

  const handlePermissionModeChange = (mode: TeacherPermissionMode) => {
    setPermissionMode(mode);
    const nextWin = calculateStagePresenceWindow({
      stage: activeStage,
      permissionMode: mode,
      customArrivalTime24: customArrival24,
      permissionStartTime24: permissionStart24,
      reducedHoursReason: activeReducedPrefs.reason,
      reductionMinutes: activeReducedPrefs.reductionMinutes,
      presenceExemptionEnabled: activeReducedPrefs.presenceExemptionEnabled,
    });
    const midMin = nextWin.windowStartMin + 15;
    const hh = String(Math.floor(midMin / 60)).padStart(2, '0');
    const mm = String(midMin % 60).padStart(2, '0');
    setManualPunchTime24(`${hh}:${mm}`);
  };

  // Live evaluation for current punch input
  const activePunchTime24 =
    docMethod === 'manual'
      ? manualPunchTime24
      : cameraTimeSource === 'live'
      ? getCurrentTime24()
      : cameraSampleTime24;

  const punchEvaluation = useMemo(
    () =>
      evaluateStagePresencePunch({
        stage: activeStage,
        permissionMode,
        punchTime24: activePunchTime24,
        customArrivalTime24: customArrival24,
        permissionStartTime24: permissionStart24,
        reducedHoursReason: activeReducedPrefs.reason,
        reductionMinutes: activeReducedPrefs.reductionMinutes,
        presenceExemptionEnabled: activeReducedPrefs.presenceExemptionEnabled,
      }),
    [activeStage, permissionMode, activePunchTime24, customArrival24, permissionStart24, activeReducedPrefs]
  );

  // Stop camera helper
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraLoading(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  useEffect(() => {
    if (docMethod !== 'camera') {
      stopCamera();
    }
  }, [docMethod]);

  const startCamera = async (facing: 'user' | 'environment' = cameraFacing) => {
    setCameraError(null);
    setCameraLoading(true);
    stopCamera();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraLoading(false);
      setCameraError('المتصفح الحالي لا يدعم الكاميرا المباشرة — يمكنك التوثيق عبر البطاقة الحيوية الرقمية مباشرة.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setCameraLoading(false);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraLoading(false);
      setCameraError(
        'تعذر الوصول إلى الكاميرا (تم رفض الإذن أو لا توجد كاميرا متاحة) — يمكنك الضغط على "التقاط وتوثيق البصمة" لإصدار شهادة تحقق رقمية مباشرة.'
      );
    }
  };

  const generateVerificationCode = (stg: SchoolStageType, mode: TeacherPermissionMode) => {
    const stgCode =
      stg === 'رياض أطفال' ? 'KG' : stg === 'ابتدائي' ? 'PRI' : stg === 'متوسط' ? 'INT' : 'SEC';
    const permCode = mode === 'with_permission' ? 'PRM' : 'REG';
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `KW-${stgCode}-${permCode}-${rand}`;
  };

  const renderWatermarkedPhoto = (
    evalRes: ReturnType<typeof evaluateStagePresencePunch>,
    verificationCode: string
  ): string => {
    const canvas = document.createElement('canvas');
    const width = 640;
    const height = 420;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const video = videoRef.current;
    if (cameraActive && video && video.readyState >= 2 && video.videoWidth > 0) {
      if (cameraFacing === 'user') {
        ctx.save();
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, width, height);
        ctx.restore();
      } else {
        ctx.drawImage(video, 0, 0, width, height);
      }
    } else {
      // Crisp digital biometric frame fallback
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#064e3b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, width - 48, height - 48);

      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.beginPath();
      ctx.arc(width / 2, 165, 62, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        biometricType === 'face_id' ? 'توثيق بصمة الوجه الرقمية ✓' : 'توثيق البصمة الحيوية المعتمد ✓',
        width / 2,
        172
      );
    }

    // Bottom dark RTL metadata strip
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(0, height - 115, width, 115);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(
      `بصمة التواجد (${evalRes.windowInfo.stageConfig.shortTitle}) — ${
        permissionMode === 'with_permission' ? 'مع استئذان' : 'بدون استئذان'
      }`,
      width - 20,
      height - 84
    );

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`${selectedPerson.name} · الوقت: ${evalRes.punchTime12Ar}`, width - 20, height - 56);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px monospace';
    ctx.fillText(
      `النافذة: ${evalRes.windowInfo.windowRange24} | الرمز: ${verificationCode}`,
      width - 20,
      height - 26
    );

    return canvas.toDataURL('image/jpeg', 0.88);
  };

  const todayDateKey = getLocalDateKey(new Date());

  const notifyCountChange = (list: TeacherPresenceRecord[]) => {
    const count = list.filter((r) => r.dateKey === getLocalDateKey(new Date())).length;
    onRecordsCountChange?.(count);
  };

  const handleSaveRecord = (method: 'manual' | 'camera') => {
    const evalNow = evaluateStagePresencePunch({
      stage: activeStage,
      permissionMode,
      punchTime24:
        method === 'manual'
          ? manualPunchTime24
          : cameraTimeSource === 'live'
          ? getCurrentTime24()
          : cameraSampleTime24,
      customArrivalTime24: customArrival24,
      permissionStartTime24: permissionStart24,
      reducedHoursReason: activeReducedPrefs.reason,
      reductionMinutes: activeReducedPrefs.reductionMinutes,
      presenceExemptionEnabled: activeReducedPrefs.presenceExemptionEnabled,
    });

    const verificationCode = generateVerificationCode(activeStage, permissionMode);
    const photoUrl = method === 'camera' ? renderWatermarkedPhoto(evalNow, verificationCode) : undefined;
    const now = new Date();
    const dateKey = getLocalDateKey(now);
    const dateFormatted = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(
      now.getDate()
    ).padStart(2, '0')}`;

    const created = addTeacherPresenceRecord({
      teacherId: selectedPerson.id,
      teacherName: selectedPerson.name,
      teacherCivilId: selectedPerson.civilId || undefined,
      schoolName: selectedPerson.schoolName || undefined,
      stage: activeStage,
      permissionMode,
      stageStartTime24: evalNow.windowInfo.stageStartTime24,
      referenceStartTime24: evalNow.windowInfo.referenceStartTime24,
      permissionStartTime24: evalNow.windowInfo.permissionStartTime24,
      allowedWindowStart24: evalNow.windowInfo.windowStart24,
      allowedWindowEnd24: evalNow.windowInfo.windowEnd24,
      allowedWindowRange24: evalNow.windowInfo.windowRange24,
      allowedWindowRange12Ar: evalNow.windowInfo.windowRange12Ar,
      punchTime24: evalNow.punchTime24,
      punchTime12Ar: evalNow.punchTime12Ar,
      method,
      biometricType: method === 'camera' ? biometricType : undefined,
      photoUrl,
      verificationCode,
      isWithinAllowedWindow: evalNow.isWithinAllowedWindow,
      isPresenceExempt: evalNow.isPresenceExempt,
      complianceStatus: evalNow.complianceStatus,
      statusBadge: evalNow.statusBadge,
      statusNote: evalNow.statusNote,
      notes: noteInput.trim() || undefined,
      dateKey,
      dateFormatted,
    });

    const updated = getTeacherPresenceRecords();
    setRecords(updated);
    notifyCountChange(updated);
    setSavedToast(created);
    setNoteInput('');
    if (method === 'camera' && cameraActive) {
      stopCamera();
    }
  };

  const handleDeleteRecord = (id: string) => {
    const updated = deleteTeacherPresenceRecord(id);
    setRecords(updated);
    notifyCountChange(updated);
    setConfirmDeleteId(null);
    if (savedToast?.id === id) {
      setSavedToast(null);
    }
  };

  const handleCopySummary = (rec: TeacherPresenceRecord) => {
    const permText =
      rec.permissionMode === 'with_permission'
        ? `مع استئذان (${formatTimeHHMM12Ar(rec.permissionStartTime24 || rec.referenceStartTime24)})`
        : 'بدون استئذان';
    const text = `توثيق بصمة التواجد — العاصمة
المعلم: ${rec.teacherName}
المرحلة: ${STAGE_PRESENCE_CONFIGS[rec.stage].shortTitle}
الحالة: ${permText}
وقت البصمة: ${rec.punchTime12Ar} (${rec.punchTime24})
نافذة التواجد: ${rec.allowedWindowRange12Ar}
النتيجة: ${rec.statusBadge}
الرمز المرجعي: ${rec.verificationCode}`;

    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(rec.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Filtered log records
  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      if (showTodayOnly && rec.dateKey !== todayDateKey) return false;
      if (logStageFilter !== 'all' && rec.stage !== logStageFilter) return false;
      if (logPermissionFilter !== 'all' && rec.permissionMode !== logPermissionFilter) return false;
      return true;
    });
  }, [records, showTodayOnly, todayDateKey, logStageFilter, logPermissionFilter]);

  const logStats = useMemo(() => {
    const base = showTodayOnly ? records.filter((r) => r.dateKey === todayDateKey) : records;
    return {
      total: base.length,
      withoutPerm: base.filter((r) => r.permissionMode === 'without_permission').length,
      withPerm: base.filter((r) => r.permissionMode === 'with_permission').length,
      compliant: base.filter((r) => r.isWithinAllowedWindow || r.isPresenceExempt).length,
    };
  }, [records, showTodayOnly, todayDateKey]);

  return (
    <div className="space-y-5">
      {/* 1. 4-Stage Segmented Selector with Live Start & Default Presence Window */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Fingerprint className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>بصمة التواجد للمعلمين (مع استئذان وبدون استئذان) — جميع المراحل الأربع</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              اختر المرحلة التعليمية وحدد حالة الاستئذان لاحتساب نافذة التواجد (60 دقيقة بعد ساعتين ودقيقة) وتوثيقها بالكاميرا أو يدوياً
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setShowCircularModal(true)}
              className="px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 hover:border-emerald-500 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>التعميم المصور للدوام المرن</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCompareTable((prev) => !prev)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{showCompareTable ? 'إخفاء مقارنة المراحل' : 'مقارنة نوافذ المراحل الأربع'}</span>
            </button>
          </div>
        </div>

        {/* Exemption Status + Quick Mode & Toggle Bar (Strict Gating for Disability / Caregiver) */}
        <div
          className={`p-3 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs ${
            isReducedHoursExempt
              ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200'
              : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {isReducedHoursExempt ? (
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <div className="min-w-0">
              <strong className="font-bold">
                {isReducedHoursExempt ? 'إعفاء مفعّل في ملف التخفيف:' : 'وضع بصمة التواجد الحالي:'}
              </strong>{' '}
              <span>
                {isReducedHoursExempt
                  ? getReducedHoursPresenceExemptionReasonAr(activeReducedPrefs.reason)
                  : 'الموظف مطالب بإثبات بصمة التواجد خلال النافذة المعتمدة لجميع المراحل.'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            {(
              [
                { id: 'none', label: 'عادي' },
                { id: 'disability', label: 'المعاق نفسه' },
                { id: 'caregiver', label: 'رعاية معاق' },
              ] as { id: ReducedHoursReason; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleQuickCategorySelect(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  activeReducedPrefs.reason === opt.id
                    ? opt.id === 'none'
                      ? 'bg-slate-900 dark:bg-slate-700 border-slate-900 text-white'
                      : 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}

            {isEligibleExemptCategory ? (
              <button
                type="button"
                onClick={handleToggleQuickExemption}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  activeReducedPrefs.presenceExemptionEnabled
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-amber-500 border-amber-500 text-slate-950'
                }`}
              >
                {activeReducedPrefs.presenceExemptionEnabled ? 'الإعفاء مفعّل ✓' : 'تفعيل الإعفاء'}
              </button>
            ) : (
              <span className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10.5px] text-slate-500 dark:text-slate-400 flex items-center gap-1 whitespace-nowrap">
                <Lock className="w-3 h-3 shrink-0" />
                <span>الإعفاء مقفل</span>
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {STAGE_ORDER.map((stg) => {
            const cfg = STAGE_PRESENCE_CONFIGS[stg];
            const graceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stg];
            const stgWin = calculateStagePresenceWindow({
              stage: stg,
              permissionMode,
              customArrivalTime24: stg === activeStage ? customArrival24 : cfg.officialStart24,
              permissionStartTime24: permissionStart24,
              reducedHoursReason: activeReducedPrefs.reason,
              reductionMinutes: activeReducedPrefs.reductionMinutes,
              presenceExemptionEnabled: activeReducedPrefs.presenceExemptionEnabled,
            });
            const isSelected = activeStage === stg;
            return (
              <button
                key={stg}
                type="button"
                onClick={() => handleSelectStage(stg)}
                className={`p-3 rounded-xl border text-right transition-colors cursor-pointer space-y-1 ${
                  isSelected
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-600 dark:border-emerald-500'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`text-xs font-bold whitespace-nowrap shrink-0 ${
                      isSelected ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {cfg.shortTitle}
                  </span>
                  <span className="text-[10.5px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {graceCfg.graceStartBandAr}
                  </span>
                </div>
                <p
                  className={`text-[11px] font-bold ${
                    isReducedHoursExempt
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'font-mono tabular-nums text-sky-700 dark:text-sky-400'
                  }`}
                >
                  {isReducedHoursExempt ? 'التواجد: معفي · غير ملزم ✓' : `التواجد: ${stgWin.windowRange12Ar}`}
                </p>
                <p className="text-[10.5px] font-mono tabular-nums text-amber-700 dark:text-amber-300">
                  الانصراف: {graceCfg.graceEndBandAr}
                </p>
              </button>
            );
          })}
        </div>

        {/* All-4-Stages Comparison Matrix (Collapsible) */}
        {showCompareTable && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <tr>
                  <th className="py-2.5 px-3 font-bold">المرحلة التعليمية</th>
                  <th className="py-2.5 px-3 font-bold">سماح بداية الدوام</th>
                  <th className="py-2.5 px-3 font-bold">سماح نهاية الدوام</th>
                  <th className="py-2.5 px-3 font-bold">نافذة التواجد (بدون استئذان)</th>
                  <th className="py-2.5 px-3 font-bold">نافذة التواجد (مع استئذان {formatTimeHHMM12Ar(permissionStart24)})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {STAGE_ORDER.map((stg) => {
                  const cfg = STAGE_PRESENCE_CONFIGS[stg];
                  const graceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stg];
                  const noPermWin = calculateStagePresenceWindow({
                    stage: stg,
                    permissionMode: 'without_permission',
                    reducedHoursReason: activeReducedPrefs.reason,
                    reductionMinutes: activeReducedPrefs.reductionMinutes,
                    presenceExemptionEnabled: activeReducedPrefs.presenceExemptionEnabled,
                  });
                  const withPermWin = calculateStagePresenceWindow({
                    stage: stg,
                    permissionMode: 'with_permission',
                    permissionStartTime24: permissionStart24,
                    reducedHoursReason: activeReducedPrefs.reason,
                    reductionMinutes: activeReducedPrefs.reductionMinutes,
                    presenceExemptionEnabled: activeReducedPrefs.presenceExemptionEnabled,
                  });
                  const isCurrent = stg === activeStage;
                  return (
                    <tr
                      key={stg}
                      onClick={() => handleSelectStage(stg)}
                      className={`cursor-pointer transition-colors ${
                        isCurrent
                          ? 'bg-emerald-50/50 dark:bg-emerald-950/20'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {cfg.shortTitle}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {graceCfg.graceStartBandAr}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {graceCfg.graceEndBandAr}
                      </td>
                      <td
                        className={`py-2.5 px-3 font-bold whitespace-nowrap ${
                          noPermWin.isPresenceExempt
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'font-mono tabular-nums text-sky-700 dark:text-sky-400'
                        }`}
                      >
                        {noPermWin.isPresenceExempt ? 'معفي · غير مطالب ✓' : noPermWin.windowRange12Ar}
                      </td>
                      <td
                        className={`py-2.5 px-3 font-bold whitespace-nowrap ${
                          withPermWin.isPresenceExempt
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'font-mono tabular-nums text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {withPermWin.isPresenceExempt ? 'معفي · غير مطالب ✓' : withPermWin.windowRange12Ar}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 2. Main Interactive Grid: Calculation Engine (Left 7 cols) + Documentation Form (Right 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Permission Mode & Automatic Presence Calculation */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              إعدادات الاحتساب الآلي — {stageConfig.shortTitle}
            </h4>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              الدوام الرسمي: {stageConfig.officialStart12Ar} – {stageConfig.officialEnd12Ar}
            </span>
          </div>

          {/* Toggle: Without Permission vs With Permission */}
          <div
            role="group"
            aria-label="اختيار حالة الاستئذان لبصمة التواجد"
            className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800"
          >
            <button
              type="button"
              onClick={() => handlePermissionModeChange('without_permission')}
              aria-pressed={permissionMode === 'without_permission'}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                permissionMode === 'without_permission'
                  ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>بدون استئذان (دوام المرحلة)</span>
            </button>

            <button
              type="button"
              onClick={() => handlePermissionModeChange('with_permission')}
              aria-pressed={permissionMode === 'with_permission'}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                permissionMode === 'with_permission'
                  ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>مع استئذان (حساب وقت الاستئذان)</span>
            </button>
          </div>

          {/* Conditional Time Basis Input */}
          {permissionMode === 'without_permission' ? (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  توقيت بداية الدوام / بصمة الحضور الصباحية (بدون استئذان):
                </label>
                <button
                  type="button"
                  onClick={() => setCustomArrival24(stageConfig.officialStart24)}
                  className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  ضبط تلقائي لبداية المرحلة ({stageConfig.officialStart12Ar})
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {stageConfig.defaultArrivalPresets.map((preset24) => (
                  <button
                    key={preset24}
                    type="button"
                    onClick={() => setCustomArrival24(preset24)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      customArrival24 === preset24
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-400'
                    }`}
                  >
                    {formatTimeHHMM12Ar(preset24)}
                    {preset24 === stageConfig.officialStart24 ? ' · رسمي' : ''}
                  </button>
                ))}

                <input
                  type="time"
                  value={customArrival24}
                  onChange={(e) => e.target.value && setCustomArrival24(e.target.value)}
                  aria-label="وقت بداية الدوام أو الحضور المخصص"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-xs font-bold text-amber-900 dark:text-amber-300">
                  اختر وقت الاستئذان الصباحي المعتمد لمرحلة {stageConfig.shortTitle}:
                </label>
                <span className="text-[11px] font-mono tabular-nums text-amber-800 dark:text-amber-400">
                  +2:01 ساعة ◄ 60 دقيقة
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {stageConfig.permissionStartPresets.map((preset24) => (
                  <button
                    key={preset24}
                    type="button"
                    onClick={() => setPermissionStart24(preset24)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      permissionStart24 === preset24
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-amber-200 dark:border-amber-800/60 text-slate-800 dark:text-slate-200 hover:border-amber-500'
                    }`}
                  >
                    {formatTimeHHMM12Ar(preset24)}
                  </button>
                ))}

                <input
                  type="time"
                  value={permissionStart24}
                  onChange={(e) => e.target.value && setPermissionStart24(e.target.value)}
                  aria-label="وقت بداية الاستئذان المخصص"
                  className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                />
              </div>

              <div className="flex items-start gap-2 text-[11.5px] text-amber-900 dark:text-amber-200 leading-relaxed pt-0.5">
                <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>{windowInfo.exemptionRuleAr}</span>
              </div>
            </div>
          )}

          {/* Calculated Window 4-KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                {permissionMode === 'with_permission' ? 'بداية الاستئذان' : 'المرجع الصباحي'}
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5 block">
                {windowInfo.referenceStartTime12Ar}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60">
              <span className="text-[11px] text-emerald-800 dark:text-emerald-400 block">
                بداية نافذة التواجد
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5 block">
                {windowInfo.windowStart12Ar}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/60">
              <span className="text-[11px] text-emerald-800 dark:text-emerald-400 block">
                نهاية نافذة التواجد
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5 block">
                {windowInfo.windowEnd12Ar}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                الانصراف بالسماح المرن
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300 mt-0.5 block">
                {graceScheduleInfo.departureTime12Ar}
              </span>
              <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 block">
                السماح: {graceScheduleInfo.graceConfig.graceEndBandAr}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 rounded-xl px-3.5 py-2.5 border border-slate-200 dark:border-slate-800">
            {windowInfo.calculationBasisAr} · الفترة الكاملة:{' '}
            <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
              {windowInfo.windowRange12Ar}
            </strong>
            {' '}· {graceScheduleInfo.graceStatusLabelAr}
          </p>
        </section>

        {/* Right: Verify & Persist (Camera or Manual) */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>توثيق وحفظ بصمة التواجد</span>
            </h4>
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
              {stageConfig.shortTitle}
            </span>
          </div>

          {/* Teacher / Employee Selector */}
          <div>
            <label
              htmlFor="teacher-presence-assignee"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
            >
              المعلم / الموظف الموثق له البصمة:
            </label>
            <select
              id="teacher-presence-assignee"
              value={selectedAssigneeKey}
              onChange={(e) => setSelectedAssigneeKey(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer"
            >
              {activeUser && (
                <option value={`user:${activeUser.id}`}>
                  {activeUser.name} (الحساب النشط)
                </option>
              )}
              {teachers.map((t) => (
                <option key={t.id} value={`teacher:${t.id}`}>
                  {t.name} — {t.subject} ({STAGE_PRESENCE_CONFIGS[t.stage].shortTitle})
                </option>
              ))}
            </select>
          </div>

          {/* Documentation Method Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setDocMethod('manual')}
              className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                docMethod === 'manual'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5 text-emerald-600" />
              <span>توثيق يدوي</span>
            </button>
            <button
              type="button"
              onClick={() => setDocMethod('camera')}
              className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                docMethod === 'camera'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Camera className="w-3.5 h-3.5 text-emerald-600" />
              <span>توثيق بالكاميرا</span>
            </button>
          </div>

          {docMethod === 'manual' ? (
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    اختر توقيت البصمة الفعلي:
                  </label>
                  <button
                    type="button"
                    onClick={() => setManualPunchTime24(getCurrentTime24())}
                    className="text-[11px] font-bold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    استخدام الساعة الآن ({formatTimeHHMM12Ar(getCurrentTime24())})
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5 mb-2">
                  {manualPresets.map((preset) => (
                    <button
                      key={`${preset.value24}_${preset.desc}`}
                      type="button"
                      onClick={() => setManualPunchTime24(preset.value24)}
                      className={`p-2 rounded-lg border text-right transition-colors cursor-pointer ${
                        manualPunchTime24 === preset.value24
                          ? preset.isWithinWindow
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-rose-600 border-rose-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      <span className="block text-[11px] font-bold font-mono tabular-nums">
                        {preset.label}
                      </span>
                      <span
                        className={`block text-[10px] truncate ${
                          manualPunchTime24 === preset.value24
                            ? 'text-white/90'
                            : preset.isWithinWindow
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {preset.desc}
                      </span>
                    </button>
                  ))}
                </div>

                <input
                  type="time"
                  value={manualPunchTime24}
                  onChange={(e) => e.target.value && setManualPunchTime24(e.target.value)}
                  aria-label="توقيت بصمة التواجد اليدوي"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Camera / Biometric Controls */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBiometricType('face_id')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
                      biometricType === 'face_id'
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <ScanFace className="w-3.5 h-3.5" />
                    <span>بصمة الوجه</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBiometricType('fingerprint')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
                      biometricType === 'fingerprint'
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Fingerprint className="w-3.5 h-3.5" />
                    <span>البصمة الحيوية</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {cameraActive ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const next = cameraFacing === 'user' ? 'environment' : 'user';
                          setCameraFacing(next);
                          void startCamera(next);
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="تبديل الكاميرا"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] font-bold cursor-pointer"
                      >
                        إيقاف الكاميرا
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startCamera(cameraFacing)}
                      disabled={cameraLoading}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${cameraLoading ? 'animate-spin' : ''}`} />
                      <span>{cameraLoading ? 'جاري التشغيل...' : 'تشغيل الكاميرا الحية'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Camera Viewport Frame */}
              <div className="relative h-44 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden flex flex-col items-center justify-center text-center p-3">
                {cameraActive ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${cameraFacing === 'user' ? 'scale-x-[-1]' : ''}`}
                  />
                ) : (
                  <div className="space-y-2">
                    {biometricType === 'face_id' ? (
                      <ScanFace className="w-10 h-10 text-emerald-400 mx-auto" />
                    ) : (
                      <Fingerprint className="w-10 h-10 text-emerald-400 mx-auto" />
                    )}
                    <p className="text-xs font-bold text-white">
                      {cameraError || 'اضغط "تشغيل الكاميرا الحية" أو وثّق مباشرة بإطار التحقق الرقمي المعتمد'}
                    </p>
                  </div>
                )}

                <div className="absolute bottom-2 right-2 left-2 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/70 flex items-center justify-between text-[10.5px] text-slate-200 font-mono tabular-nums">
                  <span>{stageConfig.shortTitle}</span>
                  <span>{windowInfo.windowRange24}</span>
                </div>
              </div>

              {/* Camera Time Selection */}
              <div className="flex items-center justify-between gap-2 text-[11px] flex-wrap">
                <span className="font-bold text-slate-700 dark:text-slate-300">توقيت الالتقاط:</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCameraTimeSource('window_sample')}
                    className={`px-2 py-1 rounded-md border font-mono tabular-nums cursor-pointer ${
                      cameraTimeSource === 'window_sample'
                        ? 'bg-emerald-600 border-emerald-600 text-white font-bold'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    وقت النافذة ({formatTimeHHMM12Ar(cameraSampleTime24)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraTimeSource('live')}
                    className={`px-2 py-1 rounded-md border font-mono tabular-nums cursor-pointer ${
                      cameraTimeSource === 'live'
                        ? 'bg-emerald-600 border-emerald-600 text-white font-bold'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    الساعة الآن ({formatTimeHHMM12Ar(getCurrentTime24())})
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Optional Notes */}
          <div>
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={
                permissionMode === 'with_permission'
                  ? 'ملاحظة أو رقم نموذج الاستئذان (اختياري)...'
                  : 'ملاحظة إضافية على التوثيق (اختياري)...'
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          {/* Live Compliance Banner Before Save */}
          <div
            className={`p-3 rounded-xl border text-xs space-y-1 ${
              punchEvaluation.isWithinAllowedWindow
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold flex items-center gap-1.5">
                {punchEvaluation.isWithinAllowedWindow ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                )}
                <span>{punchEvaluation.statusBadge}</span>
              </span>
              <span className="font-mono tabular-nums font-bold">
                {punchEvaluation.punchTime12Ar}
              </span>
            </div>
            <p className="text-[11px] opacity-90 leading-relaxed">{punchEvaluation.statusNote}</p>
          </div>

          {/* Save Action Button */}
          <button
            type="button"
            onClick={() => handleSaveRecord(docMethod)}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {docMethod === 'camera' ? <Camera className="w-4 h-4" /> : <Check className="w-4 h-4" />}
            <span>
              {docMethod === 'camera'
                ? 'التقاط وحفظ توثيق بصمة التواجد'
                : 'حفظ وتوثيق بصمة التواجد في السجل'}
            </span>
          </button>

          {savedToast && (
            <div className="p-2.5 rounded-xl bg-emerald-600/10 border border-emerald-500/40 text-xs flex items-center justify-between gap-2 text-emerald-800 dark:text-emerald-300">
              <span className="font-bold">
                تم حفظ التوثيق بنجاح ({STAGE_PRESENCE_CONFIGS[savedToast.stage].shortTitle} ·{' '}
                {savedToast.punchTime12Ar})
              </span>
              <button
                type="button"
                onClick={() => setSavedToast(null)}
                className="p-0.5 hover:opacity-70 cursor-pointer"
                aria-label="إغلاق التنبيه"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* 3. Daily Saved Records Log & Filters */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>سجل بصمات التواجد للمعلمين ({filteredRecords.length})</span>
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
              الإجمالي: {logStats.total} · بدون استئذان: {logStats.withoutPerm} · مع استئذان: {logStats.withPerm} · مطابق/معفى: {logStats.compliant}
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            <button
              type="button"
              onClick={() => setShowTodayOnly((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                showTodayOnly
                  ? 'bg-slate-900 dark:bg-emerald-600 border-slate-900 dark:border-emerald-600 text-white'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {showTodayOnly ? 'سجل اليوم فقط' : 'كافة التواريخ'}
            </button>

            <select
              value={logStageFilter}
              onChange={(e) => setLogStageFilter(e.target.value as 'all' | SchoolStageType)}
              aria-label="تصفية السجل حسب المرحلة"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">جميع المراحل</option>
              {STAGE_ORDER.map((stg) => (
                <option key={stg} value={stg}>
                  {STAGE_PRESENCE_CONFIGS[stg].shortTitle}
                </option>
              ))}
            </select>

            <select
              value={logPermissionFilter}
              onChange={(e) =>
                setLogPermissionFilter(e.target.value as 'all' | TeacherPermissionMode)
              }
              aria-label="تصفية السجل حسب حالة الاستئذان"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">الكل (مع/بدون استئذان)</option>
              <option value="without_permission">بدون استئذان فقط</option>
              <option value="with_permission">مع استئذان فقط</option>
            </select>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-1.5">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              لا توجد بصمات تواجد مسجلة ضمن عوامل التصفية المحددة
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              اختر المرحلة وحالة الاستئذان أعلاه ثم وثّق بالطريقة اليدوية أو الكاميرا ليظهر السجل هنا فوراً
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredRecords.map((rec) => {
              const isCompliant = rec.isWithinAllowedWindow || rec.isPresenceExempt;
              const isWithPerm = rec.permissionMode === 'with_permission';

              return (
                <div
                  key={rec.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {rec.teacherName}
                      </span>
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        · {STAGE_PRESENCE_CONFIGS[rec.stage].shortTitle}
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          isWithPerm
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-sky-700 dark:text-sky-400'
                        }`}
                      >
                        · {isWithPerm ? `مع استئذان (${formatTimeHHMM12Ar(rec.permissionStartTime24 || rec.referenceStartTime24)})` : 'بدون استئذان'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                      <span>
                        وقت البصمة: <strong className="text-slate-900 dark:text-white">{rec.punchTime12Ar}</strong>
                      </span>
                      <span>
                        النافذة: <strong className="text-slate-800 dark:text-slate-200">{rec.allowedWindowRange12Ar}</strong>
                      </span>
                      <span className="font-sans">
                        الأسلوب: {rec.method === 'camera' ? 'كاميرا موثقة' : 'تسجيل يدوي'}
                      </span>
                      <span>{rec.dateFormatted}</span>
                    </div>

                    <p
                      className={`text-[11px] font-bold ${
                        isCompliant
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {rec.statusBadge}
                      {rec.notes ? ` · ${rec.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    {rec.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewPhotoRecord(rec)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                        title="معاينة الصورة الموثقة"
                      >
                        <Eye className="w-3.5 h-3.5 text-emerald-600" />
                        <span>الصورة</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopySummary(rec)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                      title="نسخ بيان التوثيق"
                    >
                      {copiedId === rec.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                          <span>نسخ</span>
                        </>
                      )}
                    </button>

                    {confirmDeleteId === rec.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(rec.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          تأكيد الحذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(rec.id)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="حذف السجل"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Photo Watermark Preview Modal */}
      {previewPhotoRecord && previewPhotoRecord.photoUrl && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full overflow-hidden space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                توثيق الكاميرا — {previewPhotoRecord.teacherName}
              </h5>
              <button
                type="button"
                onClick={() => setPreviewPhotoRecord(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewPhotoRecord.photoUrl}
              alt="توثيق بصمة التواجد"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700"
            />
            <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between font-mono tabular-nums">
              <span>{previewPhotoRecord.verificationCode}</span>
              <span>{previewPhotoRecord.punchTime12Ar}</span>
            </div>
          </div>
        </div>
      )}

      {showCircularModal && (
        <StageFlexibleCircularModal
          highlightedStage={activeStage}
          onClose={() => setShowCircularModal(false)}
        />
      )}
    </div>
  );
};
