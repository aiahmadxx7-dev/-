/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import { lazyWithRetry } from '../utils/lazyWithRetry.ts';
import {
  UserProfile,
  SchoolStageType,
  TeacherStagePunchRecord,
  TeacherStageWorkPermissionRecord,
  MonthlyTeacherStagePermissionSummary,
  WorkPermissionType,
  WorkPermissionDurationHours,
} from '../types.ts';
import {
  getTeacherPreferredStage,
  saveTeacherPreferredStage,
  getTeacherStagePunches,
  getTodayTeacherStagePunches,
  saveTeacherStagePunch,
  deleteTeacherStagePunch,
  syncTeacherStageAutoExemptPresence,
  removeTeacherStageAutoExemptPresence,
  getTeacherStagePermissions,
  getTodayTeacherStagePermission,
  getMonthlyTeacherStagePermissionStats,
  saveTeacherStagePermission,
  deleteTeacherStagePermission,
  addNotification,
  TEACHER_STAGE_PUNCHES_UPDATED_EVENT,
  TEACHER_STAGE_PERMISSIONS_UPDATED_EVENT,
} from '../utils/storage.ts';
import {
  STAGE_FLEXIBLE_CIRCULAR_IMAGE_URL,
  STAGE_FLEXIBLE_GRACE_CONFIGS,
  STAGE_PRESENCE_CONFIGS,
  KINDERGARTEN_STAGE_WORK_SYSTEMS,
  PRIMARY_STAGE_WORK_SYSTEMS,
  MIDDLE_STAGE_WORK_SYSTEMS,
  HIGH_STAGE_WORK_SYSTEMS,
  PrimaryStageWorkMode,
  StageWorkMode,
  calculateStageGraceSchedule,
  getStageFlexibleMinutesTable,
  evaluateTeacherStagePermissionExemption,
  formatTimeHHMM12Ar,
  parseHHMMToMinutes,
} from '../utils/flexibleWorkHours.ts';
import {
  computeTeacherMonthlyCompliance,
  getMonthKeyFromDate,
  shiftMonthKey,
  formatMinutesAsHoursMinsAr,
} from '../utils/teacherStageAttendanceReport.ts';
import {
  EXCELLENT_WORK_CATEGORIES,
  EXCELLENT_WORK_REFERENCE_IMAGE_URL,
  mapSchoolStageToExcellentCategory,
} from '../utils/excellentWorkDays.ts';
const ProfessionalImageViewer = lazyWithRetry(() =>
  import('./ProfessionalImageViewer.tsx').then((m) => ({ default: m.ProfessionalImageViewer }))
);
const TeacherMonthlySheetModal = lazyWithRetry(() =>
  import('./TeacherMonthlySheetModal.tsx').then((m) => ({ default: m.TeacherMonthlySheetModal }))
);
const AttendanceSheetActualDaysReader = lazyWithRetry(() =>
  import('./AttendanceSheetActualDaysReader.tsx').then((m) => ({
    default: m.AttendanceSheetActualDaysReader,
  }))
);
import { MorningAttendanceSheetAttachment } from './MorningAttendanceSheetAttachment.tsx';
import { MonthlyPermissionsSummaryCard } from './MonthlyPermissionsSummaryCard.tsx';
import { SmartwatchAlertsCard } from './SmartwatchAlertsCard.tsx';
import { AttendanceSirenCard } from './AttendanceSirenCard.tsx';
import { TeacherPermissionPresenceCalculator } from './TeacherPermissionPresenceCalculator.tsx';
import {
  KindergartenStageSystemsComparison,
  KindergartenStageRamadanReferenceTable,
} from './KindergartenStageSystemsComparison.tsx';
import {
  PrimaryStageSystemsComparison,
  PrimaryStageRamadanReferenceTable,
} from './PrimaryStageSystemsComparison.tsx';
import {
  MiddleStageSystemsComparison,
  MiddleStageRamadanReferenceTable,
} from './MiddleStageSystemsComparison.tsx';
import {
  HighStageSystemsComparison,
  HighStageRamadanReferenceTable,
} from './HighStageSystemsComparison.tsx';
import { getTodayMorningSheetAttachment } from '../utils/attendanceSheetPhoto.ts';
import {
  GraduationCap,
  Fingerprint,
  Clock,
  LogOut,
  Check,
  CheckCircle2,
  X,
  CalendarClock,
  ShieldCheck,
  Table2,
  Image as ImageIcon,
  Search,
  ZoomIn,
  Layers,
  ImageOff,
  Pencil,
  FileDown,
  FileSearch,
  FileText,
  ChevronRight,
  ChevronLeft,
  Copy,
  ArrowLeft,
  RotateCcw,
  Award,
  Calculator,
  Bell,
} from 'lucide-react';

interface TeacherAttendanceSystemViewProps {
  activeUser: UserProfile;
  initialStage?: SchoolStageType;
  onDataMutated?: () => void;
  isActive?: boolean;
}

const STAGE_ORDER: SchoolStageType[] = ['رياض أطفال', 'ابتدائي', 'متوسط', 'ثانوي'];

const STAGE_LABELS: Record<SchoolStageType, { full: string; compact: string }> = {
  'رياض أطفال': { full: 'رياض الأطفال', compact: 'رياض أطفال' },
  'ابتدائي': { full: 'المرحلة الابتدائية', compact: 'الابتدائية' },
  'متوسط': { full: 'المرحلة المتوسطة', compact: 'المتوسطة' },
  'ثانوي': { full: 'المرحلة الثانوية', compact: 'الثانوية' },
};

const PERMISSION_REASON_PRESETS: string[] = [
  'مراجعة طبية',
  'ظرف عائلي',
  'مراجعة حكومية',
  'ظرف شخصي',
];

function formatHHMM(totalMinutes: number): string {
  const safe = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function addMinutesHHMM(
  hhmm: string,
  deltaMinutes: number,
  minBound = 0,
  maxBound = 23 * 60 + 59
): string {
  const base = parseHHMMToMinutes(hhmm, 7 * 60);
  const next = Math.max(minBound, Math.min(maxBound, base + deltaMinutes));
  return formatHHMM(next);
}

function formatDurationMinutesAr(totalMinutes: number): string {
  const safe = Math.max(1, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} د`;
  return m > 0 ? `${h} س ${m} د` : `${h} س`;
}

function formatPermissionDurationAr(hours: WorkPermissionDurationHours): string {
  if (hours === 1) return 'ساعة واحدة';
  if (hours === 2) return 'ساعتان';
  return '3 ساعات';
}

function getPermissionTypeLabelAr(type: WorkPermissionType): string {
  if (type === 'morning') return 'بداية الدوام';
  if (type === 'midday') return 'أثناء الدوام';
  return 'نهاية الدوام';
}

function getNowHHMM(date: Date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export const TeacherAttendanceSystemView: React.FC<TeacherAttendanceSystemViewProps> = ({
  activeUser,
  initialStage,
  onDataMutated,
  isActive = true,
}) => {
  const [selectedStage, setSelectedStage] = useState<SchoolStageType>(() => {
    if (initialStage && STAGE_ORDER.includes(initialStage)) {
      return initialStage;
    }
    return getTeacherPreferredStage(activeUser);
  });

  const primaryModeStorageKey = `injaz_primary_work_mode_${activeUser.id}`;
  const [primaryWorkMode, setPrimaryWorkMode] = useState<PrimaryStageWorkMode>(() => {
    try {
      const saved = localStorage.getItem(`injaz_primary_work_mode_${activeUser.id}`);
      if (saved === 'regular' || saved === 'flexible') return saved;
    } catch {
      // ignore storage errors
    }
    return 'flexible';
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(primaryModeStorageKey);
      if (saved === 'regular' || saved === 'flexible') {
        setPrimaryWorkMode(saved);
      } else {
        setPrimaryWorkMode('flexible');
      }
    } catch {
      setPrimaryWorkMode('flexible');
    }
  }, [primaryModeStorageKey]);

  const middleModeStorageKey = `injaz_middle_work_mode_${activeUser.id}`;
  const [middleWorkMode, setMiddleWorkMode] = useState<StageWorkMode>(() => {
    try {
      const saved = localStorage.getItem(`injaz_middle_work_mode_${activeUser.id}`);
      if (saved === 'regular' || saved === 'flexible') return saved;
    } catch {
      // ignore storage errors
    }
    return 'flexible';
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(middleModeStorageKey);
      if (saved === 'regular' || saved === 'flexible') {
        setMiddleWorkMode(saved);
      } else {
        setMiddleWorkMode('flexible');
      }
    } catch {
      setMiddleWorkMode('flexible');
    }
  }, [middleModeStorageKey]);

  const highModeStorageKey = `injaz_high_work_mode_${activeUser.id}`;
  const [highWorkMode, setHighWorkMode] = useState<StageWorkMode>(() => {
    try {
      const saved = localStorage.getItem(`injaz_high_work_mode_${activeUser.id}`);
      if (saved === 'regular' || saved === 'flexible') return saved;
    } catch {
      // ignore storage errors
    }
    return 'flexible';
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(highModeStorageKey);
      if (saved === 'regular' || saved === 'flexible') {
        setHighWorkMode(saved);
      } else {
        setHighWorkMode('flexible');
      }
    } catch {
      setHighWorkMode('flexible');
    }
  }, [highModeStorageKey]);

  const kindergartenModeStorageKey = `injaz_kindergarten_work_mode_${activeUser.id}`;
  const [kindergartenWorkMode, setKindergartenWorkMode] = useState<StageWorkMode>(() => {
    try {
      const saved = localStorage.getItem(`injaz_kindergarten_work_mode_${activeUser.id}`);
      if (saved === 'regular' || saved === 'flexible') return saved;
    } catch {
      // ignore storage errors
    }
    return 'flexible';
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(kindergartenModeStorageKey);
      if (saved === 'regular' || saved === 'flexible') {
        setKindergartenWorkMode(saved);
      } else {
        setKindergartenWorkMode('flexible');
      }
    } catch {
      setKindergartenWorkMode('flexible');
    }
  }, [kindergartenModeStorageKey]);

  const [now, setNow] = useState<Date>(() => new Date());
  const [punches, setPunches] = useState<{
    checkIn: TeacherStagePunchRecord | null;
    presence: TeacherStagePunchRecord | null;
    checkOut: TeacherStagePunchRecord | null;
  }>(() => getTodayTeacherStagePunches(activeUser.id));

  const [todayPermission, setTodayPermission] = useState<TeacherStageWorkPermissionRecord | null>(
    () => getTodayTeacherStagePermission(activeUser.id)
  );
  const [monthlyPermissions, setMonthlyPermissions] =
    useState<MonthlyTeacherStagePermissionSummary>(() =>
      getMonthlyTeacherStagePermissionStats(activeUser.id)
    );
  const [allUserPunches, setAllUserPunches] = useState<TeacherStagePunchRecord[]>(() =>
    getTeacherStagePunches(activeUser.id)
  );
  const [allUserPermissions, setAllUserPermissions] = useState<
    TeacherStageWorkPermissionRecord[]
  >(() => getTeacherStagePermissions(activeUser.id));

  // Monthly Compliance, Modals & Reference Hub State
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() => getMonthKeyFromDate());
  const [isMonthlySheetOpen, setIsMonthlySheetOpen] = useState<boolean>(false);
  const [isActualDaysReaderOpen, setIsActualDaysReaderOpen] = useState<boolean>(false);
  const [isReferenceModalOpen, setIsReferenceModalOpen] = useState<boolean>(false);
  const [referenceTab, setReferenceTab] = useState<'minutes' | 'compare' | 'circular' | 'actualDays'>(
    'minutes'
  );
  const [minuteSearch, setMinuteSearch] = useState<string>('');
  const [circularImgError, setCircularImgError] = useState<boolean>(false);
  const [schoolActualDaysImgError, setSchoolActualDaysImgError] = useState<boolean>(false);
  const [middleDocImgErrors, setMiddleDocImgErrors] = useState<Record<StageWorkMode, boolean>>({
    regular: false,
    flexible: false,
  });
  const [isCircularViewerOpen, setIsCircularViewerOpen] = useState<boolean>(false);
  const [isSchoolActualDaysViewerOpen, setIsSchoolActualDaysViewerOpen] = useState<boolean>(false);
  const [activeMiddleDocViewer, setActiveMiddleDocViewer] = useState<StageWorkMode | null>(null);

  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<
    'today' | 'permissions' | 'calculator' | 'alerts' | 'systems'
  >('today');

  // Inline editors inside the 3 punch cards
  const [isCheckInEditOpen, setIsCheckInEditOpen] = useState(false);
  const [isPresenceEditOpen, setIsPresenceEditOpen] = useState(false);
  const [isCheckOutEditOpen, setIsCheckOutEditOpen] = useState(false);

  const stageGraceCfg = STAGE_FLEXIBLE_GRACE_CONFIGS[selectedStage];
  const stagePresenceCfg = STAGE_PRESENCE_CONFIGS[selectedStage];
  const isKindergartenStage = selectedStage === 'رياض أطفال';
  const isKindergartenRegularMode = isKindergartenStage && kindergartenWorkMode === 'regular';
  const activeKindergartenSystem = KINDERGARTEN_STAGE_WORK_SYSTEMS[kindergartenWorkMode];
  const isPrimaryStage = selectedStage === 'ابتدائي';
  const isPrimaryRegularMode = isPrimaryStage && primaryWorkMode === 'regular';
  const activePrimarySystem = PRIMARY_STAGE_WORK_SYSTEMS[primaryWorkMode];
  const isMiddleStage = selectedStage === 'متوسط';
  const isMiddleRegularMode = isMiddleStage && middleWorkMode === 'regular';
  const activeMiddleSystem = MIDDLE_STAGE_WORK_SYSTEMS[middleWorkMode];
  const isHighStage = selectedStage === 'ثانوي';
  const isHighRegularMode = isHighStage && highWorkMode === 'regular';
  const activeHighSystem = HIGH_STAGE_WORK_SYSTEMS[highWorkMode];
  const isStageRegularMode =
    isKindergartenRegularMode || isPrimaryRegularMode || isMiddleRegularMode || isHighRegularMode;
  const activeStageWorkMode: StageWorkMode | undefined = isKindergartenStage
    ? kindergartenWorkMode
    : isPrimaryStage
    ? primaryWorkMode
    : isMiddleStage
    ? middleWorkMode
    : isHighStage
    ? highWorkMode
    : undefined;

  const activeActualDaysCategory = useMemo(() => {
    const id = mapSchoolStageToExcellentCategory(selectedStage);
    return EXCELLENT_WORK_CATEGORIES.find((c) => c.id === id) || EXCELLENT_WORK_CATEGORIES[1];
  }, [selectedStage]);

  const [draftCheckIn24, setDraftCheckIn24] = useState<string>(
    () => punches.checkIn?.time24 || stagePresenceCfg.officialStart24
  );
  const [draftPresence24, setDraftPresence24] = useState<string>(() => {
    if (punches.presence && punches.presence.method !== 'auto_exempt') {
      return punches.presence.time24;
    }
    const baseMin = parseHHMMToMinutes(
      punches.checkIn?.time24 || stagePresenceCfg.officialStart24,
      7 * 60 + 15
    );
    return formatHHMM(baseMin + 121);
  });
  const [draftCheckOut24, setDraftCheckOut24] = useState<string>(
    () => punches.checkOut?.time24 || stageGraceCfg.graceEndMin24
  );

  // Work permission drawer state
  const [isPermissionPanelOpen, setIsPermissionPanelOpen] = useState<boolean>(false);
  const [editingPermissionId, setEditingPermissionId] = useState<string | null>(null);
  const [permType, setPermType] = useState<WorkPermissionType>('morning');
  const [permStart24, setPermStart24] = useState<string>(stageGraceCfg.graceStartMin24);
  const [permEnd24, setPermEnd24] = useState<string>(
    addMinutesHHMM(stageGraceCfg.graceStartMin24, 120)
  );
  const [permReason, setPermReason] = useState<string>('مراجعة طبية');

  const showToast = useCallback((text: string, type: 'success' | 'warning' = 'success') => {
    setToast({ text, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Live 1-second clock for accurate countdown (runs only while tab is active & visible)
  useEffect(() => {
    if (!isActive) return;
    setNow(new Date());
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setNow(new Date());
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isActive]);

  // ESC closes reference modal when fullscreen viewer is not open
  useEffect(() => {
    if (
      !isReferenceModalOpen ||
      isCircularViewerOpen ||
      isSchoolActualDaysViewerOpen ||
      activeMiddleDocViewer !== null
    )
      return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsReferenceModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    isReferenceModalOpen,
    isCircularViewerOpen,
    isSchoolActualDaysViewerOpen,
    activeMiddleDocViewer,
  ]);

  const refreshTeacherData = useCallback(() => {
    setPunches(getTodayTeacherStagePunches(activeUser.id));
    setTodayPermission(getTodayTeacherStagePermission(activeUser.id));
    setMonthlyPermissions(getMonthlyTeacherStagePermissionStats(activeUser.id));
    setAllUserPunches(getTeacherStagePunches(activeUser.id));
    setAllUserPermissions(getTeacherStagePermissions(activeUser.id));
  }, [activeUser.id]);

  useEffect(() => {
    refreshTeacherData();
    const handleEvent = () => refreshTeacherData();
    window.addEventListener(TEACHER_STAGE_PUNCHES_UPDATED_EVENT, handleEvent);
    window.addEventListener(TEACHER_STAGE_PERMISSIONS_UPDATED_EVENT, handleEvent);
    return () => {
      window.removeEventListener(TEACHER_STAGE_PUNCHES_UPDATED_EVENT, handleEvent);
      window.removeEventListener(TEACHER_STAGE_PERMISSIONS_UPDATED_EVENT, handleEvent);
    };
  }, [refreshTeacherData]);

  useEffect(() => {
    if (initialStage && STAGE_ORDER.includes(initialStage)) {
      setSelectedStage(initialStage);
    }
  }, [initialStage]);

  const handleSelectStage = (stage: SchoolStageType) => {
    setSelectedStage(stage);
    saveTeacherPreferredStage(stage, activeUser.id);
    const nextGrace = STAGE_FLEXIBLE_GRACE_CONFIGS[stage];
    const nextPres = STAGE_PRESENCE_CONFIGS[stage];
    if (!punches.checkIn) {
      setDraftCheckIn24(nextPres.officialStart24);
    }
    if (!punches.checkOut) {
      const nextStageMode: StageWorkMode | undefined =
        stage === 'رياض أطفال'
          ? kindergartenWorkMode
          : stage === 'ابتدائي'
          ? primaryWorkMode
          : stage === 'متوسط'
          ? middleWorkMode
          : stage === 'ثانوي'
          ? highWorkMode
          : undefined;
      const calc = calculateStageGraceSchedule({
        stage,
        arrivalTime24: punches.checkIn?.time24 || nextPres.officialStart24,
        stageWorkMode: nextStageMode,
        primaryWorkMode: stage === 'ابتدائي' ? primaryWorkMode : undefined,
      });
      setDraftCheckOut24(calc.departureTime24);
    }
    if (!editingPermissionId && permType === 'morning') {
      setPermStart24(nextGrace.graceStartMin24);
      setPermEnd24(addMinutesHHMM(nextGrace.graceStartMin24, 120));
    }
  };

  const handleSelectPrimaryWorkMode = (mode: PrimaryStageWorkMode) => {
    setPrimaryWorkMode(mode);
    try {
      localStorage.setItem(primaryModeStorageKey, mode);
    } catch {
      // ignore storage errors
    }
    const sys = PRIMARY_STAGE_WORK_SYSTEMS[mode];
    if (!punches.checkOut) {
      const calc = calculateStageGraceSchedule({
        stage: 'ابتدائي',
        arrivalTime24: punches.checkIn?.time24 || STAGE_PRESENCE_CONFIGS['ابتدائي'].officialStart24,
        permissionMode: todayPermission?.type === 'morning' ? 'with_permission' : 'without_permission',
        permissionStartTime24:
          todayPermission?.type === 'morning' ? todayPermission.startTime24 : undefined,
        stageWorkMode: mode,
        primaryWorkMode: mode,
      });
      setDraftCheckOut24(calc.departureTime24);
    }
    showToast(
      `تم تفعيل ${sys.shortLabelAr} للمرحلة الابتدائية (نظام ${sys.systemCode} · ${sys.start12Ar} – ${sys.end12Ar})`,
      'success'
    );
  };

  const handleSelectMiddleWorkMode = (mode: StageWorkMode) => {
    setMiddleWorkMode(mode);
    try {
      localStorage.setItem(middleModeStorageKey, mode);
    } catch {
      // ignore storage errors
    }
    const sys = MIDDLE_STAGE_WORK_SYSTEMS[mode];
    if (!punches.checkOut) {
      const calc = calculateStageGraceSchedule({
        stage: 'متوسط',
        arrivalTime24: punches.checkIn?.time24 || STAGE_PRESENCE_CONFIGS['متوسط'].officialStart24,
        permissionMode: todayPermission?.type === 'morning' ? 'with_permission' : 'without_permission',
        permissionStartTime24:
          todayPermission?.type === 'morning' ? todayPermission.startTime24 : undefined,
        stageWorkMode: mode,
      });
      setDraftCheckOut24(calc.departureTime24);
    }
    showToast(
      `تم تفعيل ${sys.shortLabelAr} للمرحلة المتوسطة (نظام ${sys.systemCode} · ${sys.start12Ar} – ${sys.end12Ar})`,
      'success'
    );
  };

  const handleSelectHighWorkMode = (mode: StageWorkMode) => {
    setHighWorkMode(mode);
    try {
      localStorage.setItem(highModeStorageKey, mode);
    } catch {
      // ignore storage errors
    }
    const sys = HIGH_STAGE_WORK_SYSTEMS[mode];
    if (!punches.checkOut) {
      const calc = calculateStageGraceSchedule({
        stage: 'ثانوي',
        arrivalTime24: punches.checkIn?.time24 || STAGE_PRESENCE_CONFIGS['ثانوي'].officialStart24,
        permissionMode: todayPermission?.type === 'morning' ? 'with_permission' : 'without_permission',
        permissionStartTime24:
          todayPermission?.type === 'morning' ? todayPermission.startTime24 : undefined,
        stageWorkMode: mode,
      });
      setDraftCheckOut24(calc.departureTime24);
    }
    showToast(
      `تم تفعيل ${sys.shortLabelAr} للمرحلة الثانوية (نظام ${sys.systemCode} · ${sys.start12Ar} – ${sys.end12Ar})`,
      'success'
    );
  };

  const handleSelectKindergartenWorkMode = (mode: StageWorkMode) => {
    setKindergartenWorkMode(mode);
    try {
      localStorage.setItem(kindergartenModeStorageKey, mode);
    } catch {
      // ignore storage errors
    }
    const sys = KINDERGARTEN_STAGE_WORK_SYSTEMS[mode];
    if (!punches.checkOut) {
      const calc = calculateStageGraceSchedule({
        stage: 'رياض أطفال',
        arrivalTime24:
          punches.checkIn?.time24 || STAGE_PRESENCE_CONFIGS['رياض أطفال'].officialStart24,
        permissionMode:
          todayPermission?.type === 'morning' ? 'with_permission' : 'without_permission',
        permissionStartTime24:
          todayPermission?.type === 'morning' ? todayPermission.startTime24 : undefined,
        stageWorkMode: mode,
      });
      setDraftCheckOut24(calc.departureTime24);
    }
    showToast(
      `تم تفعيل ${sys.shortLabelAr} لمرحلة رياض الأطفال (نظام ${sys.systemCode} · ${sys.start12Ar} – ${sys.end12Ar})`,
      'success'
    );
  };

  const handleSelectActiveStageWorkMode = (mode: StageWorkMode) => {
    if (isKindergartenStage) {
      handleSelectKindergartenWorkMode(mode);
    } else if (isPrimaryStage) {
      handleSelectPrimaryWorkMode(mode);
    } else if (isMiddleStage) {
      handleSelectMiddleWorkMode(mode);
    } else if (isHighStage) {
      handleSelectHighWorkMode(mode);
    }
  };

  // Effective arrival time for live calculations
  const activeArrival24 = punches.checkIn?.time24 || stagePresenceCfg.officialStart24;

  // Evaluate today's saved permission against current stage, work mode & check-in
  const activePermissionEval = useMemo(() => {
    if (!todayPermission) return null;
    return evaluateTeacherStagePermissionExemption({
      stage: selectedStage,
      stageWorkMode: activeStageWorkMode,
      type: todayPermission.type,
      startTime24: todayPermission.startTime24,
      endTime24: todayPermission.endTime24,
      arrivalTime24: punches.checkIn?.time24 || null,
    });
  }, [todayPermission, selectedStage, activeStageWorkMode, punches.checkIn?.time24]);

  // Main live stage schedule calculation
  const stageSchedule = useMemo(() => {
    const isMorningPerm = todayPermission?.type === 'morning';
    return calculateStageGraceSchedule({
      stage: selectedStage,
      arrivalTime24: activeArrival24,
      permissionMode: isMorningPerm ? 'with_permission' : 'without_permission',
      permissionStartTime24: isMorningPerm ? todayPermission.startTime24 : undefined,
      stageWorkMode: activeStageWorkMode,
      primaryWorkMode: selectedStage === 'ابتدائي' ? primaryWorkMode : undefined,
    });
  }, [selectedStage, activeArrival24, todayPermission, activeStageWorkMode, primaryWorkMode]);

  // Effective Presence window (takes permission into account)
  const effectivePresenceWindow = useMemo(() => {
    if (activePermissionEval) {
      return {
        start24: activePermissionEval.presenceWindowStart24,
        end24: activePermissionEval.presenceWindowEnd24,
        range24: activePermissionEval.presenceWindowRange24,
        range12Ar: activePermissionEval.presenceWindowRange12Ar,
        isExempt: activePermissionEval.isExemptFromPresence,
        exemptionReason: activePermissionEval.isExemptFromPresence
          ? activePermissionEval.reasonAr
          : undefined,
      };
    }
    return {
      start24: stageSchedule.presenceWindow.windowStart24,
      end24: stageSchedule.presenceWindow.windowEnd24,
      range24: stageSchedule.presenceWindow.windowRange24,
      range12Ar: stageSchedule.presenceWindow.windowRange12Ar,
      isExempt: false,
      exemptionReason: undefined,
    };
  }, [activePermissionEval, stageSchedule]);

  const isPresenceSatisfied = Boolean(punches.presence || effectivePresenceWindow.isExempt);

  // Keep draft inputs synced when inline editors are closed
  useEffect(() => {
    if (!isCheckInEditOpen) {
      setDraftCheckIn24(punches.checkIn?.time24 || stagePresenceCfg.officialStart24);
    }
  }, [punches.checkIn?.time24, stagePresenceCfg.officialStart24, isCheckInEditOpen]);

  useEffect(() => {
    if (!isPresenceEditOpen) {
      if (punches.presence && punches.presence.method !== 'auto_exempt') {
        setDraftPresence24(punches.presence.time24);
      } else {
        setDraftPresence24(effectivePresenceWindow.start24);
      }
    }
  }, [punches.presence, effectivePresenceWindow.start24, isPresenceEditOpen]);

  useEffect(() => {
    if (!isCheckOutEditOpen) {
      setDraftCheckOut24(punches.checkOut?.time24 || stageSchedule.departureTime24);
    }
  }, [punches.checkOut?.time24, stageSchedule.departureTime24, isCheckOutEditOpen]);

  // Live status of Presence Proof window relative to `now`
  const livePresenceStatus = useMemo(() => {
    if (effectivePresenceWindow.isExempt) {
      return {
        state: 'exempt' as const,
        label: 'غير ملزم (معفي) ✓',
        detail: effectivePresenceWindow.exemptionReason || 'تم تغطية نافذة التواجد بالاستئذان.',
      };
    }

    const startMin = parseHHMMToMinutes(effectivePresenceWindow.start24, 9 * 60 + 1);
    const endMin = parseHHMMToMinutes(effectivePresenceWindow.end24, 10 * 60);
    const nowMin = now.getHours() * 60 + now.getMinutes();

    if (nowMin < startMin) {
      const rem = startMin - nowMin;
      return {
        state: 'waiting' as const,
        label: `تفتح الساعة ${formatTimeHHMM12Ar(effectivePresenceWindow.start24)} · بعد ${formatDurationMinutesAr(
          rem
        )}`,
        detail: `النافذة الرسمية (${effectivePresenceWindow.range12Ar})`,
      };
    }

    if (nowMin <= endMin) {
      const left = Math.max(1, endMin - nowMin);
      return {
        state: 'active' as const,
        label: `النافذة مفتوحة الآن · متبقي ${formatDurationMinutesAr(left)}`,
        detail: `تغلق الساعة ${formatTimeHHMM12Ar(effectivePresenceWindow.end24)}`,
      };
    }

    return {
      state: 'expired' as const,
      label: `أُغلقت النافذة الساعة ${formatTimeHHMM12Ar(effectivePresenceWindow.end24)}`,
      detail: 'يمكنك تسجيل أو تعديل وقت التواجد يدوياً إن كنت قد بصمت خلالها.',
    };
  }, [effectivePresenceWindow, now]);

  // Live draft previews inside inline editors
  const checkInDraftPreview = useMemo(() => {
    const isMorningPerm = todayPermission?.type === 'morning';
    return calculateStageGraceSchedule({
      stage: selectedStage,
      arrivalTime24: draftCheckIn24,
      permissionMode: isMorningPerm ? 'with_permission' : 'without_permission',
      permissionStartTime24: isMorningPerm ? todayPermission.startTime24 : undefined,
      stageWorkMode: activeStageWorkMode,
      primaryWorkMode: selectedStage === 'ابتدائي' ? primaryWorkMode : undefined,
    });
  }, [selectedStage, draftCheckIn24, todayPermission, activeStageWorkMode, primaryWorkMode]);

  const presenceDraftIsWithin = useMemo(() => {
    const draftMin = parseHHMMToMinutes(draftPresence24, 9 * 60 + 15);
    const startMin = parseHHMMToMinutes(effectivePresenceWindow.start24, 9 * 60 + 1);
    const endMin = parseHHMMToMinutes(effectivePresenceWindow.end24, 10 * 60);
    return draftMin >= startMin && draftMin <= endMin;
  }, [draftPresence24, effectivePresenceWindow]);

  const checkOutDraftEarlyDiff = useMemo(() => {
    const outMin = parseHHMMToMinutes(draftCheckOut24, stageSchedule.departureMinutes);
    return Math.max(0, stageSchedule.departureMinutes - outMin);
  }, [draftCheckOut24, stageSchedule.departureMinutes]);

  // Live evaluation inside Work Permission form
  const formPermissionEval = useMemo(() => {
    return evaluateTeacherStagePermissionExemption({
      stage: selectedStage,
      stageWorkMode: activeStageWorkMode,
      type: permType,
      startTime24: permStart24,
      endTime24: permEnd24,
      arrivalTime24: punches.checkIn?.time24 || null,
    });
  }, [selectedStage, activeStageWorkMode, permType, permStart24, permEnd24, punches.checkIn?.time24]);

  // Helper to re-sync auto-exempt presence whenever check-in or permission changes
  const resyncAutoExemptForToday = useCallback(
    (
      nextCheckIn24: string | null,
      nextPerm: TeacherStageWorkPermissionRecord | null,
      stage: SchoolStageType
    ) => {
      if (!nextPerm) {
        removeTeacherStageAutoExemptPresence(activeUser.id);
        return;
      }
      const ev = evaluateTeacherStagePermissionExemption({
        stage,
        stageWorkMode: activeStageWorkMode,
        type: nextPerm.type,
        startTime24: nextPerm.startTime24,
        endTime24: nextPerm.endTime24,
        arrivalTime24: nextCheckIn24,
      });
      if (ev.isExemptFromPresence) {
        syncTeacherStageAutoExemptPresence({
          userId: activeUser.id,
          userName: activeUser.name,
          stage,
          presenceWindowRange24: ev.presenceWindowRange24,
          exemptionReason: ev.reasonAr,
        });
      } else {
        removeTeacherStageAutoExemptPresence(activeUser.id);
      }
    },
    [activeUser.id, activeUser.name, activeStageWorkMode]
  );

  // ==================== Punch Actions ====================
  const commitCheckInTime = (rawTime24: string, method: 'instant' | 'manual') => {
    const clampedMin = Math.max(6 * 60, Math.min(12 * 60, parseHHMMToMinutes(rawTime24, 7 * 60)));
    const time24 = formatHHMM(clampedMin);
    const sched = calculateStageGraceSchedule({
      stage: selectedStage,
      arrivalTime24: time24,
      permissionMode: todayPermission?.type === 'morning' ? 'with_permission' : 'without_permission',
      permissionStartTime24:
        todayPermission?.type === 'morning' ? todayPermission.startTime24 : undefined,
      stageWorkMode: activeStageWorkMode,
      primaryWorkMode: selectedStage === 'ابتدائي' ? primaryWorkMode : undefined,
    });

    saveTeacherStagePunch({
      userId: activeUser.id,
      userName: activeUser.name,
      stage: selectedStage,
      punchType: 'check_in',
      time24,
      time12Ar: formatTimeHHMM12Ar(time24),
      method,
      graceStatus: sched.graceStatus,
      allowedWindowRange24: sched.presenceWindow.windowRange24,
      notes: sched.graceStatusLabelAr,
      ...(() => {
        const sheet = getTodayMorningSheetAttachment('teacher', activeUser.id);
        return sheet
          ? {
              attendanceSheetImageUrl: sheet.imageUrl,
              attendanceSheetImageName: sheet.fileName,
              attendanceSheetAttachedAt: sheet.attachedAt,
            }
          : {};
      })(),
    });

    resyncAutoExemptForToday(time24, todayPermission, selectedStage);
    setDraftCheckIn24(time24);
    setIsCheckInEditOpen(false);
    refreshTeacherData();
    onDataMutated?.();

    addNotification({
      title: `بصمة حضور المعلمين (${STAGE_LABELS[selectedStage].full})`,
      message: `تم تسجيل الحضور الساعة ${formatTimeHHMM12Ar(time24)} · الانصراف المتوقع ${sched.departureTime12Ar}`,
      type: 'presence',
      linkTab: 'teacherAttendance',
      priority: 'normal',
    });

    showToast(
      `تم حفظ حضور ${STAGE_LABELS[selectedStage].full} (${formatTimeHHMM12Ar(time24)}) ✓ · الانصراف المقرر ${sched.departureTime12Ar}`,
      sched.graceStatus === 'after_grace' ? 'warning' : 'success'
    );
  };

  const handleInstantCheckIn = () => {
    const now24 = getNowHHMM(new Date());
    const nowMin = parseHHMMToMinutes(now24, 7 * 60);
    const target24 =
      nowMin >= 6 * 60 && nowMin <= 12 * 60 ? now24 : stagePresenceCfg.officialStart24;
    commitCheckInTime(target24, 'instant');
  };

  const handleClearCheckIn = () => {
    if (!punches.checkIn) return;
    deleteTeacherStagePunch(punches.checkIn.id);
    resyncAutoExemptForToday(null, todayPermission, selectedStage);
    setIsCheckInEditOpen(false);
    refreshTeacherData();
    onDataMutated?.();
    showToast('تم مسح بصمة حضور اليوم.', 'warning');
  };

  const commitPresenceTime = (rawTime24: string, method: 'instant' | 'manual') => {
    const clampedMin = Math.max(
      7 * 60,
      Math.min(14 * 60, parseHHMMToMinutes(rawTime24, 9 * 60 + 15))
    );
    const time24 = formatHHMM(clampedMin);
    const winStartMin = parseHHMMToMinutes(effectivePresenceWindow.start24, 9 * 60 + 1);
    const winEndMin = parseHHMMToMinutes(effectivePresenceWindow.end24, 10 * 60);
    const isWithin = clampedMin >= winStartMin && clampedMin <= winEndMin;

    saveTeacherStagePunch({
      userId: activeUser.id,
      userName: activeUser.name,
      stage: selectedStage,
      punchType: 'presence',
      time24,
      time12Ar: formatTimeHHMM12Ar(time24),
      method,
      allowedWindowRange24: effectivePresenceWindow.range24,
      isWithinAllowedWindow: isWithin,
      isPresenceExempt: false,
      notes: isWithin
        ? `ضمن النافذة المعتمدة (${effectivePresenceWindow.range24})`
        : `خارج نافذة التواجد (${effectivePresenceWindow.range24})`,
    });

    setDraftPresence24(time24);
    setIsPresenceEditOpen(false);
    refreshTeacherData();
    onDataMutated?.();

    showToast(
      isWithin
        ? `تم توثيق بصمة التواجد الساعة ${formatTimeHHMM12Ar(time24)} ضمن النافذة المعتمدة ✓`
        : `تم تسجيل التواجد الساعة ${formatTimeHHMM12Ar(time24)} — النافذة الرسمية (${effectivePresenceWindow.range12Ar})`,
      isWithin ? 'success' : 'warning'
    );
  };

  const handleInstantPresence = () => {
    const now24 = getNowHHMM(new Date());
    commitPresenceTime(now24, 'instant');
  };

  const handleClearPresence = () => {
    if (!punches.presence || punches.presence.method === 'auto_exempt') return;
    deleteTeacherStagePunch(punches.presence.id);
    setIsPresenceEditOpen(false);
    refreshTeacherData();
    onDataMutated?.();
    showToast('تم مسح بصمة التواجد المسجّلة.', 'warning');
  };

  const commitCheckOutTime = (rawTime24: string, method: 'instant' | 'manual') => {
    const clampedMin = Math.max(
      0,
      Math.min(23 * 60 + 59, parseHHMMToMinutes(rawTime24, parseHHMMToMinutes(getNowHHMM(new Date()), 13 * 60)))
    );
    const time24 = formatHHMM(clampedMin);
    const requiredDepMin = stageSchedule.departureMinutes;
    const earlyDiff = Math.max(0, requiredDepMin - clampedMin);

    saveTeacherStagePunch({
      userId: activeUser.id,
      userName: activeUser.name,
      stage: selectedStage,
      punchType: 'check_out',
      time24,
      time12Ar: formatTimeHHMM12Ar(time24),
      method,
      notes:
        earlyDiff > 0
          ? `انصراف موثّق (${formatTimeHHMM12Ar(time24)}) · مبكر قبل الموعد بـ ${earlyDiff} دقيقة (المطلوب ${stageSchedule.departureTime12Ar})`
          : isStageRegularMode
          ? `انصراف موثّق (${formatTimeHHMM12Ar(time24)}) · مطابق للموعد الرسمي (${stageSchedule.departureTime12Ar})`
          : `انصراف موثّق (${formatTimeHHMM12Ar(time24)}) · مطابق للموعد المرن (${stageSchedule.departureTime12Ar})`,
    });

    setDraftCheckOut24(time24);
    setIsCheckOutEditOpen(false);
    refreshTeacherData();
    onDataMutated?.();

    showToast(
      earlyDiff > 0
        ? `تم توثيق الانصراف (${formatTimeHHMM12Ar(time24)}) — مبكر بـ ${earlyDiff} دقيقة عن ${stageSchedule.departureTime12Ar}`
        : `تم توثيق انصراف ${STAGE_LABELS[selectedStage].full} (${formatTimeHHMM12Ar(time24)}) ✓`,
      earlyDiff > 0 ? 'warning' : 'success'
    );
  };

  const handleInstantCheckOut = () => {
    const now24 = getNowHHMM(new Date());
    commitCheckOutTime(now24, 'instant');
  };

  const handleClearCheckOut = () => {
    if (!punches.checkOut) return;
    deleteTeacherStagePunch(punches.checkOut.id);
    setIsCheckOutEditOpen(false);
    refreshTeacherData();
    onDataMutated?.();
    showToast('تم مسح بصمة انصراف اليوم.', 'warning');
  };

  // ==================== Work Permission Actions ====================
  const handleTogglePermissionPanel = () => {
    const shouldOpen = workspaceTab !== 'permissions' ? true : !isPermissionPanelOpen;
    if (workspaceTab !== 'permissions') {
      setWorkspaceTab('permissions');
    }
    if (shouldOpen) {
      setIsCheckInEditOpen(false);
      setIsPresenceEditOpen(false);
      setIsCheckOutEditOpen(false);
      if (todayPermission && !editingPermissionId) {
        setEditingPermissionId(todayPermission.id);
        setPermType(todayPermission.type);
        setPermStart24(todayPermission.startTime24);
        setPermEnd24(todayPermission.endTime24);
        setPermReason(todayPermission.reason || 'مراجعة طبية');
      }
    }
    setIsPermissionPanelOpen(shouldOpen);
  };

  const handleChangePermType = (nextType: WorkPermissionType) => {
    setPermType(nextType);
    if (nextType === 'morning') {
      setPermStart24(stageGraceCfg.graceStartMin24);
      setPermEnd24(addMinutesHHMM(stageGraceCfg.graceStartMin24, 120));
    } else if (nextType === 'midday') {
      const winStart = effectivePresenceWindow.start24 || '09:00';
      setPermStart24(winStart);
      setPermEnd24(addMinutesHHMM(winStart, 120));
    } else {
      const endTarget = stageSchedule.departureTime24;
      setPermEnd24(endTarget);
      setPermStart24(addMinutesHHMM(endTarget, -120));
    }
  };

  const handleApplyPermQuickDuration = (hours: WorkPermissionDurationHours) => {
    if (permType === 'evening') {
      setPermStart24(addMinutesHHMM(permEnd24, -hours * 60, 6 * 60, 17 * 60));
    } else {
      setPermEnd24(addMinutesHHMM(permStart24, hours * 60, 6 * 60, 18 * 60));
    }
  };

  const handleSavePermission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPermissionEval.isValidRange) {
      showToast('يجب أن يكون وقت نهاية الاستئذان بعد وقت البداية.', 'warning');
      return;
    }

    const res = saveTeacherStagePermission({
      id: editingPermissionId || undefined,
      userId: activeUser.id,
      userName: activeUser.name,
      stage: selectedStage,
      type: permType,
      startTime24: formPermissionEval.startTime24,
      endTime24: formPermissionEval.endTime24,
      durationMinutes: formPermissionEval.durationMinutes,
      reason: permReason,
      isPresenceExempt: formPermissionEval.isExemptFromPresence,
      presenceWindowRange24: formPermissionEval.presenceWindowRange24,
      presenceExemptionReason: formPermissionEval.isExemptFromPresence
        ? formPermissionEval.reasonAr
        : undefined,
    });

    const todayRec = getTodayTeacherStagePermission(activeUser.id);
    if (todayRec && todayRec.id === res.record.id) {
      resyncAutoExemptForToday(punches.checkIn?.time24 || null, res.record, selectedStage);
    }

    setEditingPermissionId(null);
    setIsPermissionPanelOpen(false);
    refreshTeacherData();
    onDataMutated?.();

    const exemptSuffix = formPermissionEval.isExemptFromPresence
      ? ' · تم توثيق الإعفاء التلقائي من التواجد ✓'
      : '';
    const warnSuffix = res.policyWarning ? ` (${res.policyWarning})` : '';
    showToast(
      `تم حفظ الاستئذان (${formatTimeHHMM12Ar(res.record.startTime24)} – ${formatTimeHHMM12Ar(
        res.record.endTime24
      )})${exemptSuffix}${warnSuffix}`,
      res.policyWarning ? 'warning' : 'success'
    );
  };

  const handleEditPermissionRow = (rec: TeacherStageWorkPermissionRecord) => {
    setWorkspaceTab('permissions');
    setIsPermissionPanelOpen(true);
    setEditingPermissionId(rec.id);
    setPermType(rec.type);
    setPermStart24(rec.startTime24);
    setPermEnd24(rec.endTime24);
    setPermReason(rec.reason || 'مراجعة طبية');
  };

  const handleDeletePermissionRow = (rec: TeacherStageWorkPermissionRecord) => {
    deleteTeacherStagePermission(rec.id);
    if (todayPermission?.id === rec.id) {
      removeTeacherStageAutoExemptPresence(activeUser.id);
    }
    if (editingPermissionId === rec.id) {
      setEditingPermissionId(null);
    }
    refreshTeacherData();
    onDataMutated?.();
    showToast('تم حذف سجل الاستئذان وتحديث حالة التواجد.', 'warning');
  };

  const handleSelectMinuteRow = (arrivalTime24: string) => {
    setDraftCheckIn24(arrivalTime24);
    setWorkspaceTab('today');
    setIsReferenceModalOpen(false);
    setIsPermissionPanelOpen(false);
    setIsPresenceEditOpen(false);
    setIsCheckOutEditOpen(false);
    setIsCheckInEditOpen(true);
    showToast(
      `تم اختيار وقت الحضور (${formatTimeHHMM12Ar(arrivalTime24)}) من جدول الدقائق — اضغط «حفظ الحضور» لتثبيته.`,
      'success'
    );
  };

  // ==================== Tables, Presets & Analytics ====================
  const stageMinuteRows = useMemo(
    () => getStageFlexibleMinutesTable(selectedStage),
    [selectedStage]
  );

  const filteredMinuteRows = useMemo(() => {
    const q = minuteSearch.trim();
    if (!q) return stageMinuteRows;
    return stageMinuteRows.filter(
      (row) =>
        row.arrivalTime24.includes(q) ||
        row.arrivalTime12Ar.includes(q) ||
        row.presenceRange24.includes(q) ||
        row.departureTime24.includes(q) ||
        row.departureTime12Ar.includes(q)
    );
  }, [stageMinuteRows, minuteSearch]);

  const checkOutQuickPresets = useMemo(() => {
    const startMin = parseHHMMToMinutes(stageGraceCfg.graceEndMin24, 12 * 60 + 45);
    const endMin = parseHHMMToMinutes(stageGraceCfg.graceEndMax24, 13 * 60 + 30);
    const midMin = Math.round((startMin + endMin) / 2);
    const list: Array<{ label: string; value: string; note: string }> = [
      {
        label: stageSchedule.departureTime12Ar,
        value: stageSchedule.departureTime24,
        note: 'المقرر',
      },
      { label: stageGraceCfg.graceEndMin12Ar, value: stageGraceCfg.graceEndMin24, note: 'بداية' },
      { label: formatTimeHHMM12Ar(formatHHMM(midMin)), value: formatHHMM(midMin), note: 'منتصف' },
      { label: stageGraceCfg.graceEndMax12Ar, value: stageGraceCfg.graceEndMax24, note: 'نهاية' },
    ];
    return list.filter((item, idx, arr) => arr.findIndex((x) => x.value === item.value) === idx);
  }, [stageGraceCfg, stageSchedule]);

  const presenceQuickPresets = useMemo(() => {
    const s = parseHHMMToMinutes(effectivePresenceWindow.start24, 9 * 60 + 1);
    const e = parseHHMMToMinutes(effectivePresenceWindow.end24, 10 * 60);
    const mid = Math.round((s + e) / 2);
    return [
      { label: formatTimeHHMM12Ar(formatHHMM(s)), value: formatHHMM(s), note: 'بداية' },
      { label: formatTimeHHMM12Ar(formatHHMM(mid)), value: formatHHMM(mid), note: 'منتصف' },
      { label: formatTimeHHMM12Ar(formatHHMM(e)), value: formatHHMM(e), note: 'نهاية' },
    ];
  }, [effectivePresenceWindow]);

  const arabicDateLabel = useMemo(() => {
    return now.toLocaleDateString('ar-KW', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }, [now]);

  const liveClockLabel = useMemo(() => {
    return now.toLocaleTimeString('ar-KW', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  }, [now]);

  const earlyDepartureMinutes = useMemo(() => {
    if (!punches.checkOut) return 0;
    const outMin = parseHHMMToMinutes(punches.checkOut.time24, stageSchedule.departureMinutes);
    return Math.max(0, stageSchedule.departureMinutes - outMin);
  }, [punches.checkOut, stageSchedule.departureMinutes]);

  const monthlyComplianceReport = useMemo(() => {
    return computeTeacherMonthlyCompliance({
      punches: allUserPunches,
      permissions: allUserPermissions,
      monthKey: selectedMonthKey,
      defaultStage: selectedStage,
    });
  }, [allUserPunches, allUserPermissions, selectedMonthKey, selectedStage]);

  // ==================== Smart Next-Step + Live Shift Timeline ====================
  const liveShift = useMemo(() => {
    const activeRegularStart24 = isKindergartenRegularMode
      ? activeKindergartenSystem.start24
      : isPrimaryRegularMode
      ? activePrimarySystem.start24
      : isMiddleRegularMode
      ? activeMiddleSystem.start24
      : isHighRegularMode
      ? activeHighSystem.start24
      : stageGraceCfg.graceStartMin24;
    const activeRegularStart12Ar = isKindergartenRegularMode
      ? activeKindergartenSystem.start12Ar
      : isPrimaryRegularMode
      ? activePrimarySystem.start12Ar
      : isMiddleRegularMode
      ? activeMiddleSystem.start12Ar
      : isHighRegularMode
      ? activeHighSystem.start12Ar
      : stageGraceCfg.graceStartMin12Ar;
    const activeRegularGraceLimit24 = isKindergartenRegularMode
      ? activeKindergartenSystem.arrivalGraceLimit24
      : isPrimaryRegularMode
      ? activePrimarySystem.arrivalGraceLimit24
      : isMiddleRegularMode
      ? activeMiddleSystem.arrivalGraceLimit24
      : isHighRegularMode
      ? activeHighSystem.arrivalGraceLimit24
      : stageGraceCfg.graceStartMax24;
    const activeRegularGraceLimit12Ar = isKindergartenRegularMode
      ? activeKindergartenSystem.arrivalGraceLimit12Ar
      : isPrimaryRegularMode
      ? activePrimarySystem.arrivalGraceLimit12Ar
      : isMiddleRegularMode
      ? activeMiddleSystem.arrivalGraceLimit12Ar
      : isHighRegularMode
      ? activeHighSystem.arrivalGraceLimit12Ar
      : stageGraceCfg.graceStartMax12Ar;
    const activeDurationLabelAr = isKindergartenRegularMode
      ? activeKindergartenSystem.durationLabelAr
      : isPrimaryRegularMode
      ? activePrimarySystem.durationLabelAr
      : isMiddleRegularMode
      ? activeMiddleSystem.durationLabelAr
      : isHighRegularMode
      ? activeHighSystem.durationLabelAr
      : stageGraceCfg.workDurationLabelAr;

    const graceStartMin = parseHHMMToMinutes(activeRegularStart24, 6 * 60 + 45);
    const graceMaxMin = parseHHMMToMinutes(activeRegularGraceLimit24, 7 * 60 + 30);
    const presStartMin = parseHHMMToMinutes(effectivePresenceWindow.start24, 9 * 60 + 1);
    const presEndMin = parseHHMMToMinutes(effectivePresenceWindow.end24, 10 * 60);
    const arrivalMin = parseHHMMToMinutes(activeArrival24, graceStartMin);
    const requiredDepMin = Math.max(arrivalMin + 60, stageSchedule.departureMinutes);

    const axisStartMin = Math.min(graceStartMin, arrivalMin);
    const axisSpan = Math.max(60, requiredDepMin - axisStartMin);
    const toPct = (m: number) => Math.max(0, Math.min(100, ((m - axisStartMin) / axisSpan) * 100));

    const nowTotalSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const nowMinFloat = nowTotalSec / 60;
    const nowPct = toPct(nowMinFloat);
    const isNowDuringShift = nowMinFloat >= axisStartMin && nowMinFloat <= requiredDepMin;

    const formatCountdown = (diffSec: number) => {
      const safe = Math.max(0, Math.floor(diffSec));
      const hh = String(Math.floor(safe / 3600)).padStart(2, '0');
      const mm = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
      const ss = String(safe % 60).padStart(2, '0');
      return `${hh}:${mm}:${ss}`;
    };

    const completedCount =
      (punches.checkIn ? 1 : 0) + (isPresenceSatisfied ? 1 : 0) + (punches.checkOut ? 1 : 0);

    const minsUntilDeparture = Math.max(0, Math.ceil(requiredDepMin - nowMinFloat));
    const isDepartureReached = nowTotalSec >= requiredDepMin * 60;

    let nextStep: 'check_in' | 'presence' | 'check_out' | 'done';
    let nextStepTitle: string;
    let nextStepHint: string;
    let nextStepActionLabel: string;
    let countdownValue: string | null = null;
    let countdownCaption: string | null = null;

    if (!punches.checkIn) {
      nextStep = 'check_in';
      nextStepTitle = 'الخطوة التالية: تسجيل بصمة الحضور الصباحي';
      nextStepHint = isKindergartenRegularMode
        ? `الدوام العادي (3094) لـ${STAGE_LABELS[selectedStage].full}: الحضور 06:45 ص مع سماحية 30 دقيقة (حتى 07:15 ص) · الانصراف الثابت ${stageSchedule.departureTime12Ar}.`
        : isPrimaryRegularMode
        ? `الدوام العادي (3095) لـ${STAGE_LABELS[selectedStage].full}: الحضور 06:45 ص مع سماحية 30 دقيقة (حتى 07:15 ص) · الانصراف الثابت ${stageSchedule.departureTime12Ar}.`
        : isMiddleRegularMode
        ? `الدوام العادي (3096) لـ${STAGE_LABELS[selectedStage].full}: الحضور 07:00 ص مع سماحية 30 دقيقة (حتى 07:30 ص) · الانصراف الثابت ${stageSchedule.departureTime12Ar}.`
        : isHighRegularMode
        ? `الدوام العادي (3097) لـ${STAGE_LABELS[selectedStage].full}: الحضور 07:15 ص مع سماحية 30 دقيقة (حتى 07:45 ص) · الانصراف الثابت ${stageSchedule.departureTime12Ar}.`
        : `فترة السماح المرن لـ${STAGE_LABELS[selectedStage].full}: ${stageGraceCfg.graceStartBandAr} · الانصراف المقابل ${stageSchedule.departureTime12Ar}.`;
      nextStepActionLabel = 'تسجيل الحضور الآن';
      if (nowTotalSec < graceStartMin * 60) {
        countdownValue = formatCountdown(graceStartMin * 60 - nowTotalSec);
        countdownCaption = `لبداية الدوام (${activeRegularStart12Ar})`;
      } else if (nowTotalSec <= graceMaxMin * 60) {
        countdownValue = formatCountdown(graceMaxMin * 60 - nowTotalSec);
        countdownCaption = `لنهاية السماح (${activeRegularGraceLimit12Ar})`;
      }
    } else if (!isPresenceSatisfied) {
      nextStep = 'presence';
      if (nowTotalSec < presStartMin * 60) {
        nextStepTitle = `الخطوة القادمة: بصمة التواجد الساعة ${formatTimeHHMM12Ar(
          effectivePresenceWindow.start24
        )}`;
        nextStepHint = `النافذة الرسمية (${effectivePresenceWindow.range12Ar}) · بعد ساعتين ودقيقة من الحضور.`;
        countdownValue = formatCountdown(presStartMin * 60 - nowTotalSec);
        countdownCaption = 'لفتح نافذة التواجد';
      } else if (nowTotalSec <= presEndMin * 60 + 59) {
        nextStepTitle = 'الخطوة التالية: حان وقت بصمة التواجد الآن';
        nextStepHint = `النافذة مفتوحة الآن (${effectivePresenceWindow.range12Ar}) — يمكنك التوثيق بضغطة واحدة.`;
        countdownValue = formatCountdown(presEndMin * 60 + 59 - nowTotalSec);
        countdownCaption = 'قبل إغلاق النافذة';
      } else {
        nextStepTitle = 'الخطوة التالية: توثيق بصمة التواجد';
        nextStepHint = `النافذة الرسمية كانت (${effectivePresenceWindow.range12Ar}) — يمكنك التوثيق الآن أو تعديل الوقت يدوياً.`;
      }
      nextStepActionLabel = 'تسجيل بصمة التواجد';
    } else if (!punches.checkOut) {
      nextStep = 'check_out';
      if (isDepartureReached) {
        nextStepTitle = 'الخطوة التالية: اكتمل النصاب — سجّل الانصراف الآن';
        nextStepHint = isStageRegularMode
          ? `موعد الانصراف الرسمي الثابت (${stageSchedule.departureTime12Ar}) · مدة الدوام (${activeDurationLabelAr}).`
          : `موعد الانصراف المرن المقرر (${stageSchedule.departureTime12Ar}) · مدة العمل (${activeDurationLabelAr}).`;
        countdownValue = 'جاهز ✓';
        countdownCaption = 'للانصراف الآن';
      } else {
        nextStepTitle = `الخطوة القادمة: الوقت المطلوب في الانصراف الساعة ${stageSchedule.departureTime12Ar}`;
        nextStepHint = isStageRegularMode
          ? `موعد الانصراف الثابت (${stageSchedule.departureTime12Ar} · سماحية 0 د) · مدة البقاء (${activeDurationLabelAr}).`
          : `نطاق الانصراف للمرحلة: ${stageGraceCfg.graceEndBandAr} · مدة البقاء (${activeDurationLabelAr}).`;
        countdownValue = formatCountdown(requiredDepMin * 60 - nowTotalSec);
        countdownCaption = 'على موعد الانصراف';
      }
      nextStepActionLabel = 'تسجيل الانصراف الآن';
    } else {
      nextStep = 'done';
      nextStepTitle = 'اكتملت بصمات اليوم بالكامل (3 / 3)';
      nextStepHint = `الحضور ${punches.checkIn.time12Ar} · التواجد ${
        effectivePresenceWindow.isExempt
          ? 'معفي ✓'
          : punches.presence?.time12Ar || 'موثّق'
      } · الانصراف ${punches.checkOut.time12Ar}`;
      nextStepActionLabel = 'مكتمل';
    }

    return {
      graceBandRightPct: toPct(graceStartMin),
      graceBandWidthPct: Math.max(3, toPct(graceMaxMin) - toPct(graceStartMin)),
      presenceBandRightPct: toPct(presStartMin),
      presenceBandWidthPct: Math.max(4, toPct(presEndMin) - toPct(presStartMin)),
      nowPct,
      isNowDuringShift,
      completedCount,
      minsUntilDeparture,
      isDepartureReached,
      nextStep,
      nextStepTitle,
      nextStepHint,
      nextStepActionLabel,
      countdownValue,
      countdownCaption,
    };
  }, [
    stageGraceCfg,
    effectivePresenceWindow,
    activeArrival24,
    stageSchedule.departureMinutes,
    stageSchedule.departureTime12Ar,
    now,
    punches.checkIn,
    punches.presence,
    punches.checkOut,
    isPresenceSatisfied,
    selectedStage,
    isKindergartenRegularMode,
    isPrimaryRegularMode,
    isMiddleRegularMode,
    isHighRegularMode,
    isStageRegularMode,
    activeKindergartenSystem,
    activePrimarySystem,
    activeMiddleSystem,
    activeHighSystem,
  ]);

  const handleSmartNextStepAction = () => {
    if (liveShift.nextStep === 'check_in') {
      handleInstantCheckIn();
    } else if (liveShift.nextStep === 'presence') {
      handleInstantPresence();
    } else if (liveShift.nextStep === 'check_out') {
      handleInstantCheckOut();
    }
  };

  const handleCopyTodaySummary = async () => {
    const stageSystemTag = isKindergartenStage
      ? ` · ${activeKindergartenSystem.shortLabelAr} (نظام ${activeKindergartenSystem.systemCode})`
      : isPrimaryStage
      ? ` · ${activePrimarySystem.shortLabelAr} (نظام ${activePrimarySystem.systemCode})`
      : isMiddleStage
      ? ` · ${activeMiddleSystem.shortLabelAr} (نظام ${activeMiddleSystem.systemCode})`
      : isHighStage
      ? ` · ${activeHighSystem.shortLabelAr} (نظام ${activeHighSystem.systemCode})`
      : '';
    const lines = [
      `ملخص بصمة المعلمين — ${arabicDateLabel}`,
      `المعلم/ة: ${activeUser.name} · ${STAGE_LABELS[selectedStage].full}${stageSystemTag}`,
      `1) الحضور: ${
        punches.checkIn
          ? `${punches.checkIn.time12Ar} (${stageSchedule.graceStatusLabelAr})`
          : `${formatTimeHHMM12Ar(activeArrival24)} (غير مسجّل بعد)`
      }`,
      `2) التواجد: ${
        effectivePresenceWindow.isExempt
          ? 'غير ملزم — معفي بالاستئذان ✓'
          : punches.presence
          ? `${punches.presence.time12Ar} (النافذة ${effectivePresenceWindow.range12Ar})`
          : `النافذة ${effectivePresenceWindow.range12Ar}`
      }`,
      `3) الانصراف: ${
        punches.checkOut
          ? `${punches.checkOut.time12Ar} (مسجّل)`
          : `المقرر ${stageSchedule.departureTime12Ar}`
      }`,
    ];
    if (todayPermission) {
      lines.push(
        `الاستئذان: ${getPermissionTypeLabelAr(todayPermission.type)} (${formatTimeHHMM12Ar(
          todayPermission.startTime24
        )} – ${formatTimeHHMM12Ar(todayPermission.endTime24)})`
      );
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      showToast('تم نسخ ملخص بصمة اليوم بنجاح ✓', 'success');
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      showToast('تعذّر النسخ التلقائي إلى الحافظة.', 'warning');
    }
  };

  return (
    <div className="space-y-4 pb-24" dir="rtl">
      {/* Unified Executive Header + 4-Tab Workspace Navigation */}
      <section
        aria-label="بصمة المعلمين والدوام المرن للمراحل التعليمية الأربع"
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
      >
        {/* Top Header Row: Title, 4-Stage Selector, Work Mode Switch & Live Clock */}
        <div className="px-4 py-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
                بصمة المعلمين
              </h1>
              <span className="text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                · {liveShift.completedCount}/3 موثّقة
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {arabicDateLabel} · {STAGE_LABELS[selectedStage].full} ·{' '}
              <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                {isKindergartenStage
                  ? `${activeKindergartenSystem.shortLabelAr} (${activeKindergartenSystem.systemCode})`
                  : isPrimaryStage
                  ? `${activePrimarySystem.shortLabelAr} (${activePrimarySystem.systemCode})`
                  : isMiddleStage
                  ? `${activeMiddleSystem.shortLabelAr} (${activeMiddleSystem.systemCode})`
                  : `${activeHighSystem.shortLabelAr} (${activeHighSystem.systemCode})`}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* 4-Stage Segmented Switcher */}
            <div
              role="group"
              aria-label="اختيار المرحلة التعليمية"
              className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-x-auto no-scrollbar max-w-full"
            >
              {STAGE_ORDER.map((stg) => {
                const isSelected = selectedStage === stg;
                return (
                  <button
                    key={stg}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectStage(stg)}
                    className={`min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {STAGE_LABELS[stg].compact}
                  </button>
                );
              })}
            </div>

            {/* Compact Flexible / Regular Work Mode Switch */}
            <div
              role="group"
              aria-label="نظام الدوام: مرن أو عادي"
              className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <button
                type="button"
                aria-pressed={activeStageWorkMode === 'flexible'}
                onClick={() => handleSelectActiveStageWorkMode('flexible')}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeStageWorkMode === 'flexible'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                مرن
              </button>
              <button
                type="button"
                aria-pressed={activeStageWorkMode === 'regular'}
                onClick={() => handleSelectActiveStageWorkMode('regular')}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeStageWorkMode === 'regular'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                عادي
              </button>
            </div>

            {/* Live Clock */}
            <div className="flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono tabular-nums text-sm font-bold shrink-0">
              <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{liveClockLabel}</span>
            </div>
          </div>
        </div>

        {/* Clean 4-Tab Workspace Bar + Quiet Utility Links */}
        <div className="px-4 py-2.5 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div
            role="tablist"
            aria-label="أقسام بصمة المعلمين"
            className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/90 overflow-x-auto no-scrollbar"
          >
            {(
              [
                { id: 'today', label: 'بصمة اليوم', icon: Fingerprint },
                {
                  id: 'permissions',
                  label: `الاستئذانات (${monthlyPermissions.usedCount}/${monthlyPermissions.maxCount})`,
                  icon: CalendarClock,
                },
                { id: 'calculator', label: 'حاسبة الاستئذان', icon: Calculator },
                { id: 'alerts', label: 'التنبيهات والصفارة', icon: Bell },
                { id: 'systems', label: 'الأنظمة والالتزام', icon: Layers },
              ] as Array<{
                id: 'today' | 'permissions' | 'calculator' | 'alerts' | 'systems';
                label: string;
                icon: React.ElementType;
              }>
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = workspaceTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setWorkspaceTab(tab.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setReferenceTab('minutes');
                setIsReferenceModalOpen(true);
              }}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>المرجع والنشرات</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMonthlySheetOpen(true)}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5 shrink-0" />
              <span>كشف PDF</span>
            </button>

            <button
              type="button"
              onClick={() => setIsActualDaysReaderOpen(true)}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSearch className="w-3.5 h-3.5 shrink-0" />
              <span>الأيام الفعلية</span>
            </button>

            <button
              type="button"
              onClick={handleCopyTodaySummary}
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedSummary ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{copiedSummary ? 'تم النسخ' : 'نسخ الملخص'}</span>
            </button>
          </div>
        </div>

        {/* Transient Toast Feedback Strip */}
        {toast && (
          <div
            role="status"
            className={`px-4 py-2.5 sm:px-6 border-b text-xs font-medium flex items-center justify-between gap-2 ${
              toast.type === 'success'
                ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200'
                : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-900/60 text-amber-900 dark:text-amber-200'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="إغلاق الإشعار"
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: Today's Daily Teacher Punch Console (Default Clean Focused View) */}
        {workspaceTab === 'today' && (
          <>
        {/* Zone 2: Smart "Next Step" Banner + Live Countdown + Shift Progress Bar */}
        <div className="px-4 py-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2">
                {liveShift.nextStep === 'done' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <ArrowLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {liveShift.nextStepTitle}
                </h2>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {liveShift.nextStepHint}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {liveShift.countdownValue && (
                <div className="text-left px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-tight">
                    {liveShift.countdownValue}
                  </div>
                  {liveShift.countdownCaption && (
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {liveShift.countdownCaption}
                    </div>
                  )}
                </div>
              )}

              {liveShift.nextStep !== 'done' && (
                <button
                  type="button"
                  onClick={handleSmartNextStepAction}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {liveShift.nextStep === 'check_in' && (
                    <Fingerprint className="w-4 h-4 shrink-0" />
                  )}
                  {liveShift.nextStep === 'presence' && <Clock className="w-4 h-4 shrink-0" />}
                  {liveShift.nextStep === 'check_out' && <LogOut className="w-4 h-4 shrink-0" />}
                  <span>{liveShift.nextStepActionLabel}</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Flexible Shift Progress Bar */}
          <div className="space-y-2">
            <div className="relative h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              {/* Elapsed progress */}
              <div
                className="absolute inset-y-0 right-0 bg-emerald-500/80 dark:bg-emerald-500/70 transition-all duration-500"
                style={{ width: `${liveShift.nowPct}%` }}
              />
              {/* Grace Period Band */}
              <div
                title={
                  isKindergartenRegularMode
                    ? `سماحية الحضور الرسمية (3094): ${activeKindergartenSystem.start12Ar} – ${activeKindergartenSystem.arrivalGraceLimit12Ar}`
                    : isPrimaryRegularMode
                    ? `سماحية الحضور الرسمية (3095): ${activePrimarySystem.start12Ar} – ${activePrimarySystem.arrivalGraceLimit12Ar}`
                    : isMiddleRegularMode
                    ? `سماحية الحضور الرسمية (3096): ${activeMiddleSystem.start12Ar} – ${activeMiddleSystem.arrivalGraceLimit12Ar}`
                    : isHighRegularMode
                    ? `سماحية الحضور الرسمية (3097): ${activeHighSystem.start12Ar} – ${activeHighSystem.arrivalGraceLimit12Ar}`
                    : `فترة السماح الصباحي: ${stageGraceCfg.graceStartBandAr}`
                }
                className="absolute inset-y-0 bg-emerald-300/60 dark:bg-emerald-400/35"
                style={{
                  right: `${liveShift.graceBandRightPct}%`,
                  width: `${liveShift.graceBandWidthPct}%`,
                }}
              />
              {/* Presence Proof Window Band */}
              {!effectivePresenceWindow.isExempt && (
                <div
                  title={`نافذة بصمة التواجد: ${effectivePresenceWindow.range12Ar}`}
                  className="absolute inset-y-0 bg-amber-400/90 dark:bg-amber-400/80"
                  style={{
                    right: `${liveShift.presenceBandRightPct}%`,
                    width: `${liveShift.presenceBandWidthPct}%`,
                  }}
                />
              )}
              {/* Current Time Marker */}
              {liveShift.isNowDuringShift && (
                <div
                  className="absolute top-0 bottom-0 w-1 bg-slate-900 dark:bg-white rounded-full"
                  style={{ right: `calc(${liveShift.nowPct}% - 2px)` }}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-1.5">
                <span className="font-sans font-semibold text-slate-700 dark:text-slate-300">
                  الحضور:
                </span>
                <span>
                  {punches.checkIn
                    ? punches.checkIn.time12Ar
                    : formatTimeHHMM12Ar(activeArrival24)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-sans font-semibold text-amber-700 dark:text-amber-400">
                  التواجد:
                </span>
                <span>
                  {effectivePresenceWindow.isExempt
                    ? 'معفي ✓'
                    : punches.presence
                    ? punches.presence.time12Ar
                    : effectivePresenceWindow.range12Ar}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-sans font-semibold text-rose-700 dark:text-rose-400">
                  الانصراف:
                </span>
                <span>
                  {stageSchedule.departureTime12Ar}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Active Today's Work Permission Slim Strip */}
        {todayPermission && (
          <div className="px-4 py-2.5 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-emerald-50/50 dark:bg-emerald-950/20 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-800 dark:text-slate-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-bold">
                استئذان اليوم ({getPermissionTypeLabelAr(todayPermission.type)}):
              </span>
              <span className="font-mono tabular-nums font-semibold">
                {formatTimeHHMM12Ar(todayPermission.startTime24)} –{' '}
                {formatTimeHHMM12Ar(todayPermission.endTime24)}
              </span>
              <span className="text-slate-500 dark:text-slate-400">· {todayPermission.reason}</span>
              {effectivePresenceWindow.isExempt ? (
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  · معفي من بصمة التواجد تلقائياً ✓
                </span>
              ) : (
                <span className="font-semibold text-amber-700 dark:text-amber-400">
                  · مطلوب بصمة التواجد ({effectivePresenceWindow.range12Ar})
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleEditPermissionRow(todayPermission)}
                className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:underline cursor-pointer whitespace-nowrap"
              >
                تعديل
              </button>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                |
              </span>
              <button
                type="button"
                onClick={() => handleDeletePermissionRow(todayPermission)}
                className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                إلغاء الاستئذان
              </button>
            </div>
          </div>
        )}

        {/* Zone 3: Balanced 3-Step Punch Grid (Consistent Inline Quick Editors on ALL 3 Cards) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-slate-800">
          {/* 01 · Morning Check-In Card */}
          <div className="p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    01
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    الحضور الصباحي
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPresenceEditOpen(false);
                      setIsCheckOutEditOpen(false);
                      setIsCheckInEditOpen((prev) => !prev);
                    }}
                    aria-expanded={isCheckInEditOpen}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      isCheckInEditOpen
                        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Pencil className="w-3 h-3 shrink-0" />
                    <span>{isCheckInEditOpen ? 'إغلاق' : 'تعديل'}</span>
                  </button>

                  {punches.checkIn && (
                    <button
                      type="button"
                      onClick={handleClearCheckIn}
                      title="مسح بصمة الحضور المسجّلة"
                      aria-label="مسح بصمة الحضور المسجّلة"
                      className="min-h-[30px] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                  {punches.checkIn
                    ? punches.checkIn.time12Ar
                    : formatTimeHHMM12Ar(activeArrival24)}
                </div>
                <p
                  className={`text-xs mt-1 font-medium ${
                    punches.checkIn
                      ? stageSchedule.graceStatus === 'after_grace'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {punches.checkIn
                    ? punches.checkIn.method === 'manual'
                      ? `مسجّل يدوياً · ${stageSchedule.graceStatusLabelAr}`
                      : `تم تسجيل الحضور ✓ · ${stageSchedule.graceStatusLabelAr}`
                    : isKindergartenRegularMode
                    ? `غير مسجّل بعد · سماحية الحضور 30 د (حتى 07:15 ص)`
                    : isPrimaryRegularMode
                    ? `غير مسجّل بعد · سماحية الحضور 30 د (حتى 07:15 ص)`
                    : isMiddleRegularMode
                    ? `غير مسجّل بعد · سماحية الحضور 30 د (حتى 07:30 ص)`
                    : isHighRegularMode
                    ? `غير مسجّل بعد · سماحية الحضور 30 د (حتى 07:45 ص)`
                    : `غير مسجّل بعد · السماح ${stageGraceCfg.graceStartBandAr}`}
                </p>
              </div>

              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    {isKindergartenRegularMode
                      ? 'سماحية الحضور (3094)'
                      : isPrimaryRegularMode
                      ? 'سماحية الحضور (3095)'
                      : isMiddleRegularMode
                      ? 'سماحية الحضور (3096)'
                      : isHighRegularMode
                      ? 'سماحية الحضور (3097)'
                      : 'فترة السماح / المرونة'}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                    {isKindergartenRegularMode
                      ? `${activeKindergartenSystem.start12Ar} – ${activeKindergartenSystem.arrivalGraceLimit12Ar} (30 د)`
                      : isPrimaryRegularMode
                      ? `${activePrimarySystem.start12Ar} – ${activePrimarySystem.arrivalGraceLimit12Ar} (30 د)`
                      : isMiddleRegularMode
                      ? `${activeMiddleSystem.start12Ar} – ${activeMiddleSystem.arrivalGraceLimit12Ar} (30 د)`
                      : isHighRegularMode
                      ? `${activeHighSystem.start12Ar} – ${activeHighSystem.arrivalGraceLimit12Ar} (30 د)`
                      : `${stageGraceCfg.graceStartMin12Ar} – ${stageGraceCfg.graceStartMax12Ar}`}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    مدة البقاء الرسمية
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {isKindergartenRegularMode
                      ? activeKindergartenSystem.durationLabelAr
                      : isPrimaryRegularMode
                      ? activePrimarySystem.durationLabelAr
                      : isMiddleRegularMode
                      ? activeMiddleSystem.durationLabelAr
                      : isHighRegularMode
                      ? activeHighSystem.durationLabelAr
                      : stageGraceCfg.workDurationLabelAr}
                  </span>
                </div>
              </div>

              {/* Morning Attendance Sheet Photo Attachment & Auto-Reader (قراءة ومرفق صورة كشف الحضور) */}
              <MorningAttendanceSheetAttachment
                scope="teacher"
                userId={activeUser.id}
                userName={activeUser.name}
                contextLabel={STAGE_LABELS[selectedStage].full}
                recordImageUrl={punches.checkIn?.attendanceSheetImageUrl}
                recordImageName={punches.checkIn?.attendanceSheetImageName}
                recordAttachedAt={punches.checkIn?.attendanceSheetAttachedAt}
                computeSchedulePreview={(rawTime24) => {
                  const clampedMin = Math.max(
                    6 * 60,
                    Math.min(12 * 60, parseHHMMToMinutes(rawTime24, 7 * 60))
                  );
                  const clean24 = formatHHMM(clampedMin);
                  const sched = calculateStageGraceSchedule({
                    stage: selectedStage,
                    arrivalTime24: clean24,
                    stageWorkMode: activeStageWorkMode,
                    primaryWorkMode: selectedStage === 'ابتدائي' ? primaryWorkMode : undefined,
                    permissionMode:
                      todayPermission?.type === 'morning'
                        ? 'with_permission'
                        : 'without_permission',
                    permissionStartTime24:
                      todayPermission?.type === 'morning'
                        ? todayPermission.startTime24
                        : undefined,
                  });
                  const permExemption = todayPermission
                    ? evaluateTeacherStagePermissionExemption({
                        stage: selectedStage,
                        stageWorkMode: activeStageWorkMode,
                        type: todayPermission.type,
                        startTime24: todayPermission.startTime24,
                        endTime24: todayPermission.endTime24,
                        arrivalTime24: clean24,
                      })
                    : null;
                  const isExempt = Boolean(permExemption?.isExemptFromPresence);
                  return {
                    time12Ar: formatTimeHHMM12Ar(clean24),
                    presenceLabel: isExempt
                      ? 'معفي تلقائياً ✓'
                      : sched.presenceWindow.windowRange12Ar,
                    presenceIsExempt: isExempt,
                    departureLabel: sched.departureTime12Ar,
                    statusLabel: sched.graceStatusLabelAr,
                    statusTone: sched.graceStatus === 'after_grace' ? 'amber' : 'emerald',
                  };
                }}
                onApplyCheckInTime={(time24) => {
                  commitCheckInTime(time24, 'manual');
                }}
                onEditExtractedTime={(time24) => {
                  if (time24) {
                    setDraftCheckIn24(time24);
                  }
                  setIsPresenceEditOpen(false);
                  setIsCheckOutEditOpen(false);
                  setIsCheckInEditOpen(true);
                }}
                onFeedback={(message, tone) => showToast(message, tone)}
                onAttachmentChange={() => {
                  refreshTeacherData();
                  onDataMutated?.();
                }}
              />

              {/* Inline Check-In Time Editor */}
              {isCheckInEditOpen && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      aria-label="تعديل وقت الحضور الصباحي"
                      value={draftCheckIn24}
                      onChange={(e) => setDraftCheckIn24(e.target.value)}
                      className="flex-1 min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraftCheckIn24((v) => addMinutesHHMM(v, -5, 6 * 60, 12 * 60))
                      }
                      className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      -5د
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftCheckIn24((v) => addMinutesHHMM(v, 5, 6 * 60, 12 * 60))
                      }
                      className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      +5د
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(isKindergartenRegularMode
                      ? activeKindergartenSystem.quickPresets24
                      : isMiddleRegularMode
                      ? activeMiddleSystem.quickPresets24
                      : isHighRegularMode
                      ? activeHighSystem.quickPresets24
                      : stageGraceCfg.quickPresets24
                    ).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDraftCheckIn24(preset)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                          draftCheckIn24 === preset
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {formatTimeHHMM12Ar(preset)}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    <span>
                      التواجد:{' '}
                      <strong className="text-amber-700 dark:text-amber-400">
                        {checkInDraftPreview.presenceWindow.windowRange12Ar}
                      </strong>
                    </span>
                    <span>
                      الانصراف:{' '}
                      <strong className="text-rose-700 dark:text-rose-400">
                        {checkInDraftPreview.departureTime12Ar}
                      </strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => commitCheckInTime(draftCheckIn24, 'manual')}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>حفظ الحضور ({formatTimeHHMM12Ar(draftCheckIn24)})</span>
                  </button>
                </div>
              )}
            </div>

            {!isCheckInEditOpen && (
              <button
                type="button"
                onClick={handleInstantCheckIn}
                className={`w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  punches.checkIn
                    ? 'border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                <Fingerprint className="w-4 h-4 shrink-0" />
                <span>{punches.checkIn ? 'تحديث بصمة الحضور' : 'تسجيل الحضور الآن'}</span>
              </button>
            )}
          </div>

          {/* 02 · Presence Proof Card (Shows Recorded Time + Full Inline Manual Editor) */}
          <div className="p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    02
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    بصمة التواجد (+2:01)
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!effectivePresenceWindow.isExempt && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCheckInEditOpen(false);
                        setIsCheckOutEditOpen(false);
                        setIsPresenceEditOpen((prev) => !prev);
                      }}
                      aria-expanded={isPresenceEditOpen}
                      className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                        isPresenceEditOpen
                          ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Pencil className="w-3 h-3 shrink-0" />
                      <span>{isPresenceEditOpen ? 'إغلاق' : 'تعديل'}</span>
                    </button>
                  )}

                  {punches.presence && punches.presence.method !== 'auto_exempt' && (
                    <button
                      type="button"
                      onClick={handleClearPresence}
                      title="مسح بصمة التواجد المسجّلة"
                      aria-label="مسح بصمة التواجد المسجّلة"
                      className="min-h-[30px] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                  {formatTimeHHMM12Ar(effectivePresenceWindow.start24)} –{' '}
                  {formatTimeHHMM12Ar(effectivePresenceWindow.end24)}
                </div>
                {effectivePresenceWindow.isExempt ? (
                  <div className="mt-1.5 space-y-0.5">
                    <div className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>غير ملزم</span>
                    </div>
                    {effectivePresenceWindow.exemptionReason && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                        {effectivePresenceWindow.exemptionReason}
                      </p>
                    )}
                  </div>
                ) : punches.presence ? (
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>موثق</span>
                  </div>
                ) : (
                  <p
                    className={`text-xs mt-1 font-medium ${
                      livePresenceStatus.state === 'active'
                        ? 'text-amber-700 dark:text-amber-400 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {livePresenceStatus.label}
                  </p>
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                <div>
                  <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 block">
                    بداية الوقت
                  </span>
                  <span className="font-bold text-amber-700 dark:text-amber-400">
                    {formatTimeHHMM12Ar(effectivePresenceWindow.start24)}
                  </span>
                </div>
                <div>
                  <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 block">
                    نهاية الوقت
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {formatTimeHHMM12Ar(effectivePresenceWindow.end24)}
                  </span>
                </div>
              </div>

              {/* Inline Manual Presence Proof Time Editor */}
              {isPresenceEditOpen && !effectivePresenceWindow.isExempt && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      aria-label="تعديل وقت بصمة التواجد يدوياً"
                      value={draftPresence24}
                      onChange={(e) => setDraftPresence24(e.target.value)}
                      className="flex-1 min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraftPresence24((v) => addMinutesHHMM(v, -5, 7 * 60, 14 * 60))
                      }
                      className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      -5د
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftPresence24((v) => addMinutesHHMM(v, 5, 7 * 60, 14 * 60))
                      }
                      className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      +5د
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {presenceQuickPresets.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setDraftPresence24(preset.value)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                          draftPresence24 === preset.value
                            ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {preset.label} · {preset.note}
                      </button>
                    ))}
                  </div>

                  <p
                    className={`text-[11px] font-semibold ${
                      presenceDraftIsWithin
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {presenceDraftIsWithin
                      ? `ضمن النافذة الرسمية (${effectivePresenceWindow.range12Ar}) ✓`
                      : `خارج النافذة الرسمية (${effectivePresenceWindow.range12Ar})`}
                  </p>

                  <button
                    type="button"
                    onClick={() => commitPresenceTime(draftPresence24, 'manual')}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>حفظ التواجد ({formatTimeHHMM12Ar(draftPresence24)})</span>
                  </button>
                </div>
              )}
            </div>

            {!isPresenceEditOpen && (
              <button
                type="button"
                onClick={handleInstantPresence}
                className={`w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  effectivePresenceWindow.isExempt || punches.presence
                    ? 'border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                    : livePresenceStatus.state === 'active'
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900'
                }`}
              >
                <Clock className="w-4 h-4 shrink-0" />
                <span>
                  {effectivePresenceWindow.isExempt
                    ? 'توثيق اختياري (غير ملزم)'
                    : punches.presence
                    ? 'تحديث التوثيق'
                    : 'توثيق بصمة التواجد'}
                </span>
              </button>
            )}
          </div>

          {/* 03 · Required Check-Out Time Card */}
          <div className="p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    03
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {punches.checkOut ? 'بصمة الانصراف (موثّقة)' : 'بصمة الانصراف'}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCheckInEditOpen(false);
                      setIsPresenceEditOpen(false);
                      setIsCheckOutEditOpen((prev) => !prev);
                    }}
                    aria-expanded={isCheckOutEditOpen}
                    className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      isCheckOutEditOpen
                        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Pencil className="w-3 h-3 shrink-0" />
                    <span>{isCheckOutEditOpen ? 'إغلاق' : 'تعديل'}</span>
                  </button>

                  {punches.checkOut && (
                    <button
                      type="button"
                      onClick={handleClearCheckOut}
                      title="مسح بصمة الانصراف المسجّلة"
                      aria-label="مسح بصمة الانصراف المسجّلة"
                      className="min-h-[30px] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-800 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold mb-0.5 text-slate-500 dark:text-slate-400">
                  موعد انصراف الموظف
                </span>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                  {stageSchedule.departureTime12Ar}
                </div>
                <p
                  className={`text-xs mt-1 font-medium ${
                    punches.checkOut
                      ? earlyDepartureMinutes > 0
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                      : liveShift.isDepartureReached
                      ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {punches.checkOut
                    ? earlyDepartureMinutes > 0
                      ? `تم التوثيق (${punches.checkOut.time12Ar}) · مبكر بـ ${earlyDepartureMinutes} دقيقة عن الموعد`
                      : `تم توثيق الانصراف ✓ (${punches.checkOut.time12Ar})`
                    : liveShift.isDepartureReached
                    ? `حان وقت الانصراف المطلوب الآن ✓`
                    : `متبقي ${formatDurationMinutesAr(
                        liveShift.minsUntilDeparture
                      )} على موعد الانصراف`}
                </p>
              </div>

              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                <div>
                  <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 block">
                    {isStageRegularMode ? 'موعد الانصراف الثابت' : 'نطاق الانصراف للمرحلة'}
                  </span>
                  <span className="font-bold text-rose-700 dark:text-rose-400">
                    {isKindergartenRegularMode
                      ? `${activeKindergartenSystem.end12Ar} (سماحية 0 د)`
                      : isPrimaryRegularMode
                      ? `${activePrimarySystem.end12Ar} (سماحية 0 د)`
                      : isMiddleRegularMode
                      ? `${activeMiddleSystem.end12Ar} (سماحية 0 د)`
                      : isHighRegularMode
                      ? `${activeHighSystem.end12Ar} (سماحية 0 د)`
                      : `${stageGraceCfg.graceEndMin12Ar} – ${stageGraceCfg.graceEndMax12Ar}`}
                  </span>
                </div>
                <div>
                  <span className="font-sans text-[11px] text-slate-500 dark:text-slate-400 block">
                    الأيام الفعلية للمرحلة
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setReferenceTab('actualDays');
                      setIsReferenceModalOpen(true);
                    }}
                    className="font-bold text-slate-800 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 underline-offset-2 hover:underline cursor-pointer"
                  >
                    {activeActualDaysCategory.requiredDays} يوماً
                  </button>
                </div>
              </div>

              {/* Inline Check-Out Time Editor */}
              {isCheckOutEditOpen && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      aria-label="تعديل وقت الانصراف"
                      value={draftCheckOut24}
                      onChange={(e) => setDraftCheckOut24(e.target.value)}
                      className="flex-1 min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraftCheckOut24((v) => addMinutesHHMM(v, -5, 0, 23 * 60 + 59))
                      }
                      className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      -5د
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftCheckOut24((v) => addMinutesHHMM(v, 5, 0, 23 * 60 + 59))
                      }
                      className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    >
                      +5د
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {checkOutQuickPresets.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setDraftCheckOut24(preset.value)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                          draftCheckOut24 === preset.value
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <p
                    className={`text-[11px] font-semibold ${
                      checkOutDraftEarlyDiff === 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {checkOutDraftEarlyDiff === 0
                      ? `مطابق لنصاب المرحلة (${stageSchedule.departureTime12Ar}) ✓`
                      : `انصراف مبكر بـ ${checkOutDraftEarlyDiff} دقيقة عن ${stageSchedule.departureTime12Ar}`}
                  </p>

                  <button
                    type="button"
                    onClick={() => commitCheckOutTime(draftCheckOut24, 'manual')}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>حفظ الانصراف ({formatTimeHHMM12Ar(draftCheckOut24)})</span>
                  </button>
                </div>
              )}
            </div>

            {!isCheckOutEditOpen && (
              <button
                type="button"
                onClick={handleInstantCheckOut}
                className={`w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  punches.checkOut
                    ? 'border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                    : liveShift.isDepartureReached && punches.checkIn
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900'
                }`}
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{punches.checkOut ? 'تحديث بصمة الانصراف' : 'تسجيل الانصراف الآن'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Quiet 1-Line Stage Official Reference Footer */}
        <div className="px-4 py-2.5 sm:px-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          <span>
            {isKindergartenStage
              ? `رياض الأطفال · عادي (3094): 06:45 ص – 12:05 م (سماح 30 د) · مرن (3454): 06:45 – 07:30 ص / 11:35 ص – 12:20 م`
              : isPrimaryStage
              ? `الابتدائية · عادي (3095): 06:45 ص – 01:15 م (سماح 30 د) · مرن (3434): 06:45 – 07:30 ص / 12:45 – 01:30 م`
              : isMiddleStage
              ? `المتوسطة · عادي (3096): 07:00 ص – 01:40 م (سماح 30 د) · مرن (3435): 06:55 – 07:40 ص / 01:05 – 01:50 م`
              : isHighStage
              ? `الثانوية · عادي (3097): 07:15 ص – 01:55 م (سماح 30 د) · مرن (3436): 07:10 – 07:55 ص / 01:20 – 02:05 م`
              : `${stageGraceCfg.shortTitle}: السماح ${stageGraceCfg.graceStartBandAr} · التواجد ${stageGraceCfg.presenceSpanAr} · الانصراف ${stageGraceCfg.graceEndBandAr}`}
          </span>
          <span>الأيام الفعلية للأعمال الممتازة: {activeActualDaysCategory.requiredDays} يوماً</span>
        </div>
          </>
        )}
      </section>

      {/* Quick Access Summary Strip (Visible on Today Tab — 1-Tap Jump Without Clutter) */}
      {workspaceTab === 'today' && (
        <section
          aria-label="وصول سريع لأدوات بصمة المعلمين"
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-slate-200 dark:divide-slate-800"
        >
          <button
            type="button"
            onClick={() => setWorkspaceTab('permissions')}
            className="p-4 sm:px-5 text-right flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                <CalendarClock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  استئذانات الشهر
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {monthlyPermissions.usedCount} / {monthlyPermissions.maxCount} مرات · المتبقي{' '}
                  {monthlyPermissions.remainingHours} س
                </div>
              </div>
            </div>
            <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceTab('alerts')}
            className="p-4 sm:px-5 text-right flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  الصفارة والتنبيهات
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  صفارة التواجد والانصراف · الساعة الذكية
                </div>
              </div>
            </div>
            <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setWorkspaceTab('systems')}
            className="p-4 sm:px-5 text-right flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  الأنظمة والالتزام والحاسبة
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  التزام الشهر {monthlyComplianceReport.complianceRatePct}% · مقارنة المرن والعادي
                </div>
              </div>
            </div>
            <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </section>
      )}

      {/* TAB 2: Monthly Teacher Permissions Counter, Log & Registration Form */}
      {workspaceTab === 'permissions' && (
        <div className="space-y-4">
          <MonthlyPermissionsSummaryCard
            monthKey={monthlyPermissions.monthKey}
            usedCount={monthlyPermissions.usedCount}
            remainingCount={monthlyPermissions.remainingCount}
            maxCount={monthlyPermissions.maxCount}
            usedHours={monthlyPermissions.usedHours}
            remainingHours={monthlyPermissions.remainingHours}
            maxHours={monthlyPermissions.maxHours}
            subtitle={`الحد الشهري المعتمد للهيئة التعليمية (${STAGE_LABELS[selectedStage].full}) · 4 مرات / 12 ساعة`}
            isFormOpen={isPermissionPanelOpen}
            onToggleAddPermission={handleTogglePermissionPanel}
            records={monthlyPermissions.records.map((rec) => ({
              id: rec.id,
              dateFormatted: rec.dateFormatted,
              type: rec.type,
              startTime24: rec.startTime24,
              endTime24: rec.endTime24,
              durationHours: rec.durationHours,
              reason: rec.reason,
              isPresenceExempt: rec.isPresenceExempt,
              isToday: todayPermission?.id === rec.id,
            }))}
            onEditRecord={(id) => {
              const found = monthlyPermissions.records.find((r) => r.id === id);
              if (found) handleEditPermissionRow(found);
            }}
            onDeleteRecord={(id) => {
              const found = monthlyPermissions.records.find((r) => r.id === id);
              if (found) handleDeletePermissionRow(found);
            }}
          />

          {/* Streamlined Work Permissions Registration Form */}
          {isPermissionPanelOpen && (
            <section
              aria-label="إدارة الاستئذان الشهري للمعلمين"
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
            >
              <div className="px-4 py-3.5 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {editingPermissionId ? 'تعديل الاستئذان' : 'تسجيل الاستئذان الشهري للمعلمين'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                    الرصيد المتبقي: {monthlyPermissions.remainingHours} ساعة من{' '}
                    {monthlyPermissions.maxHours} · {monthlyPermissions.remainingCount} مرات من{' '}
                    {monthlyPermissions.maxCount}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsPermissionPanelOpen(false);
                    setEditingPermissionId(null);
                  }}
                  aria-label="إغلاق لوحة الاستئذان"
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSavePermission} className="p-4 sm:p-6 space-y-5">
                {/* Permission Type + Quick Duration */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div
                    role="group"
                    aria-label="نوع الاستئذان"
                    className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 w-fit"
                  >
                    {(
                      [
                        { id: 'morning', label: 'بداية الدوام' },
                        { id: 'midday', label: 'أثناء الدوام' },
                        { id: 'evening', label: 'نهاية الدوام' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleChangePermType(item.id)}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          permType === item.id
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {([1, 2, 3] as WorkPermissionDurationHours[]).map((hrs) => (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() => handleApplyPermQuickDuration(hrs)}
                        className="min-h-[34px] px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-600 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {formatPermissionDurationAr(hrs)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Time Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="teacher-perm-start"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                    >
                      من الساعة
                    </label>
                    <input
                      id="teacher-perm-start"
                      type="time"
                      value={permStart24}
                      onChange={(e) => setPermStart24(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="teacher-perm-end"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                    >
                      إلى الساعة
                    </label>
                    <input
                      id="teacher-perm-end"
                      type="time"
                      value={permEnd24}
                      onChange={(e) => setPermEnd24(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Reason */}
                <div className="space-y-2">
                  <label
                    htmlFor="teacher-perm-reason"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                  >
                    سبب الاستئذان
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {PERMISSION_REASON_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setPermReason(preset)}
                        className={`min-h-[34px] px-3 py-1 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                          permReason === preset
                            ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                    <input
                      id="teacher-perm-reason"
                      type="text"
                      value={permReason}
                      onChange={(e) => setPermReason(e.target.value)}
                      placeholder="أو اكتب السبب..."
                      className="flex-1 min-w-[180px] min-h-[34px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Live Exemption Verification Strip */}
                <div
                  className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                    !formPermissionEval.isValidRange
                      ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 text-rose-800 dark:text-rose-300'
                      : formPermissionEval.isExemptFromPresence
                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-200'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                    <span>
                      {formPermissionEval.statusLabelAr} ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatTimeHHMM12Ar(formPermissionEval.startTime24)} –{' '}
                        {formatTimeHHMM12Ar(formPermissionEval.endTime24)}
                      </span>
                    </span>
                    {formPermissionEval.isValidRange && (
                      <span className="font-mono tabular-nums text-[11px]">
                        المدة: {formatDurationMinutesAr(formPermissionEval.durationMinutes)}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] opacity-90">{formPermissionEval.reasonAr}</p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPermissionPanelOpen(false);
                      setEditingPermissionId(null);
                    }}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={!formPermissionEval.isValidRange}
                    className="min-h-[38px] px-5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{editingPermissionId ? 'تحديث الاستئذان' : 'اعتماد وحفظ الاستئذان'}</span>
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Quiet Quick Shortcut to Dedicated Permission Calculator Tab */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70">
            <div className="flex items-center gap-2.5 min-w-0">
              <Calculator className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                تريد التحقق من الإعفاء من بصمة التواجد ومقارنة المراحل قبل تسجيل الاستئذان؟
              </span>
            </div>
            <button
              type="button"
              onClick={() => setWorkspaceTab('calculator')}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              فتح حاسبة الاستئذان
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: Dedicated Teacher Permission & Presence Calculator Workspace */}
      {workspaceTab === 'calculator' && (
        <div className="space-y-4">
          <TeacherPermissionPresenceCalculator
            stage={selectedStage}
            stageWorkMode={activeStageWorkMode || 'flexible'}
            recordedCheckIn24={punches.checkIn?.time24 || null}
            onChangeStage={handleSelectStage}
            onChangeStageWorkMode={handleSelectActiveStageWorkMode}
            onApplyAsTodayPermission={({ type, startTime24, endTime24 }) => {
              const ev = evaluateTeacherStagePermissionExemption({
                stage: selectedStage,
                stageWorkMode: activeStageWorkMode,
                type,
                startTime24,
                endTime24,
                arrivalTime24: punches.checkIn?.time24 || null,
              });
              if (!ev.isValidRange) return;
              const res = saveTeacherStagePermission({
                id: todayPermission?.id,
                userId: activeUser.id,
                userName: activeUser.name,
                stage: selectedStage,
                type,
                startTime24: ev.startTime24,
                endTime24: ev.endTime24,
                durationMinutes: ev.durationMinutes,
                reason: todayPermission?.reason || 'استئذان معتمد',
                isPresenceExempt: ev.isExemptFromPresence,
                presenceWindowRange24: ev.presenceWindowRange24,
                presenceExemptionReason: ev.isExemptFromPresence ? ev.reasonAr : undefined,
              });
              resyncAutoExemptForToday(punches.checkIn?.time24 || null, res.record, selectedStage);
              refreshTeacherData();
              onDataMutated?.();
              showToast(
                ev.isExemptFromPresence
                  ? `تم اعتماد استئذان اليوم (${formatTimeHHMM12Ar(
                      ev.startTime24
                    )} – ${formatTimeHHMM12Ar(ev.endTime24)}) · معفي من بصمة التواجد تلقائياً ✓`
                  : `تم اعتماد استئذان اليوم (${formatTimeHHMM12Ar(
                      ev.startTime24
                    )} – ${formatTimeHHMM12Ar(ev.endTime24)}) · مطلوب بصمة التواجد (${
                      ev.presenceWindowRange12Ar
                    })`,
                ev.isExemptFromPresence ? 'success' : 'warning'
              );
            }}
          />
        </div>
      )}

      {/* TAB 3: Alerts & Professional Siren Workspace */}
      {workspaceTab === 'alerts' && (
        <div className="space-y-4">
          <AttendanceSirenCard
            userId={activeUser.id}
            presenceWindowStart24={effectivePresenceWindow.start24}
            presenceWindowEnd24={effectivePresenceWindow.end24}
            isPresenceRecordedToday={Boolean(
              punches.presence && punches.presence.method !== 'auto_exempt'
            )}
            isPresenceExemptToday={effectivePresenceWindow.isExempt}
            departureTime24={stageSchedule.departureTime24}
            isCheckOutRecordedToday={Boolean(punches.checkOut)}
            onNotify={(message, tone) => setToast({ type: tone, text: message })}
          />

          <SmartwatchAlertsCard
            userId={activeUser.id}
            contextLabel={`بصمة المعلمين · ${STAGE_LABELS[selectedStage].full}`}
            checkInRecordedTime12={punches.checkIn?.time12Ar || null}
            presenceWindowStart24={effectivePresenceWindow.start24}
            presenceWindowEnd24={effectivePresenceWindow.end24}
            isPresenceRecordedToday={Boolean(
              punches.presence && punches.presence.method !== 'auto_exempt'
            )}
            isPresenceExemptToday={effectivePresenceWindow.isExempt}
            departureTime24={stageSchedule.departureTime24}
            isCheckOutRecordedToday={Boolean(punches.checkOut)}
          />
        </div>
      )}

      {/* TAB 4: Systems Comparison, Monthly Compliance & Permission Calculator */}
      {workspaceTab === 'systems' && (
        <div className="space-y-4">
          {/* Compact Monthly Compliance Strip */}
          <section
            aria-label="ملخص الالتزام الشهري للمعلمين"
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
          >
            <div className="px-4 py-3 sm:px-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  ملخص الالتزام والتغيب الجزئي الشهري
                </h2>
                <span
                  className={`text-xs font-semibold ${
                    monthlyComplianceReport.complianceLevel === 'alert'
                      ? 'text-rose-600 dark:text-rose-400'
                      : monthlyComplianceReport.complianceLevel === 'caution'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  · {monthlyComplianceReport.complianceLevelLabelAr}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setSelectedMonthKey((m) => shiftMonthKey(m, -1))}
                    aria-label="الشهر السابق"
                    className="min-h-[30px] w-7 rounded-lg hover:bg-white dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                    {monthlyComplianceReport.monthLabelAr}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedMonthKey((m) => shiftMonthKey(m, 1))}
                    aria-label="الشهر التالي"
                    className="min-h-[30px] w-7 rounded-lg hover:bg-white dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsMonthlySheetOpen(true)}
                  className="min-h-[34px] px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FileDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>تصدير الكشف (PDF)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-slate-800">
              <div className="px-4 py-3 sm:px-6">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  أيام الدوام المسجّلة
                </div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {monthlyComplianceReport.totalLoggedDays} يوم{' '}
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    ({monthlyComplianceReport.complianceRatePct}%)
                  </span>
                </div>
              </div>

              <div className="px-4 py-3 sm:px-6">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">التأخير الصباحي</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                    monthlyComplianceReport.totalMorningLateMinutes > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {monthlyComplianceReport.totalMorningLateMinutes} د
                </div>
              </div>

              <div className="px-4 py-3 sm:px-6">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">الانصراف المبكر</div>
                <div
                  className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                    monthlyComplianceReport.totalEarlyDepartureMinutes > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {monthlyComplianceReport.totalEarlyDepartureMinutes} د
                </div>
              </div>

              <div className="px-4 py-3 sm:px-6">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  التغيب الجزئي · الاستئذانات
                </div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {formatMinutesAsHoursMinsAr(monthlyComplianceReport.totalPartialAbsenceMinutes)}{' '}
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    · {monthlyComplianceReport.totalPermissionCount} (
                    {monthlyComplianceReport.totalPermissionHours} س)
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Stage Systems Comparison (Regular vs Flexible) & Ramadan Schedule */}
          <section
            aria-label="مقارنة الدوام العادي والمرن وجدول رمضان للمرحلة"
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
          >
            {isKindergartenStage && (
              <>
                <KindergartenStageSystemsComparison
                  activeMode={kindergartenWorkMode}
                  onSelectMode={handleSelectKindergartenWorkMode}
                />
                <KindergartenStageRamadanReferenceTable />
              </>
            )}
            {isPrimaryStage && (
              <>
                <PrimaryStageSystemsComparison
                  activeMode={primaryWorkMode}
                  onSelectMode={handleSelectPrimaryWorkMode}
                />
                <PrimaryStageRamadanReferenceTable />
              </>
            )}
            {isMiddleStage && (
              <>
                <MiddleStageSystemsComparison
                  activeMode={middleWorkMode}
                  onSelectMode={handleSelectMiddleWorkMode}
                />
                <MiddleStageRamadanReferenceTable />
              </>
            )}
            {isHighStage && (
              <>
                <HighStageSystemsComparison
                  activeMode={highWorkMode}
                  onSelectMode={handleSelectHighWorkMode}
                />
                <HighStageRamadanReferenceTable />
              </>
            )}
          </section>
        </div>
      )}

      {/* Unified Teacher Official Reference Modal (4 Clean Tabs) */}
      {isReferenceModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="teacher-ref-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsReferenceModalOpen(false);
          }}
        >
          <div className="w-full max-w-4xl max-h-[88vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="teacher-ref-modal-title"
                  className="text-sm sm:text-base font-bold text-slate-900 dark:text-white"
                >
                  مرجع الدوام المرن والنشرات المعتمدة للمعلمين
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {STAGE_LABELS[selectedStage].full} · العاصمة
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsReferenceModalOpen(false)}
                aria-label="إغلاق نافذة المرجع"
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 4-Tab Bar */}
            <div className="px-4 py-2.5 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
              <div
                role="tablist"
                aria-label="تبويبات مرجع المعلمين"
                className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                {(
                  [
                    { id: 'minutes', label: 'جدول الدقائق', icon: Table2 },
                    { id: 'compare', label: 'مقارنة المراحل', icon: Layers },
                    { id: 'circular', label: 'نشرة الدوام المرن', icon: ImageIcon },
                    { id: 'actualDays', label: 'الأيام الفعلية للمدارس', icon: Award },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = referenceTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setReferenceTab(t.id)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab 1: Interactive Minute-by-Minute Table */}
            {referenceTab === 'minutes' && (
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="px-4 py-3 sm:px-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="relative flex-1 sm:max-w-[260px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={minuteSearch}
                      onChange={(e) => setMinuteSearch(e.target.value)}
                      placeholder="بحث بوقت (مثلاً 07:15 أو 01:20)"
                      className="w-full min-h-[36px] pr-8 pl-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono tabular-nums text-slate-900 dark:text-white placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {STAGE_LABELS[selectedStage].full} · عرض {filteredMinuteRows.length} من{' '}
                    {stageMinuteRows.length} دقيقة
                  </span>
                </div>

                <div className="flex-1 overflow-auto">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold whitespace-nowrap">وقت الحضور</th>
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                          بصمة التواجد (+2:01)
                        </th>
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                          الانصراف المرن
                        </th>
                        <th className="py-2.5 px-4 font-semibold text-left whitespace-nowrap">
                          تطبيق
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                      {filteredMinuteRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-10 text-center font-sans text-slate-500 dark:text-slate-400"
                          >
                            لا توجد دقيقة مطابقة للبحث «{minuteSearch}»
                          </td>
                        </tr>
                      ) : (
                        filteredMinuteRows.map((row) => {
                          const isCurrent = activeArrival24 === row.arrivalTime24;
                          return (
                            <tr
                              key={row.arrivalTime24}
                              onClick={() => handleSelectMinuteRow(row.arrivalTime24)}
                              className={`cursor-pointer transition-colors ${
                                isCurrent
                                  ? 'bg-emerald-50/90 dark:bg-emerald-950/40'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                              }`}
                            >
                              <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                {row.arrivalTime12Ar}
                                {isCurrent && (
                                  <span className="mr-2 font-sans text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                    الحالي
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-amber-700 dark:text-amber-400 font-semibold whitespace-nowrap">
                                {row.presenceRange12Ar}
                              </td>
                              <td className="py-2.5 px-3 font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
                                {row.departureTime12Ar}
                              </td>
                              <td className="py-2.5 px-4 text-left whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectMinuteRow(row.arrivalTime24);
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 text-slate-700 dark:text-slate-200 font-sans text-[11px] font-semibold transition-colors cursor-pointer"
                                >
                                  اختيار
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                  {isKindergartenStage && (
                    <div className="px-4 pb-4 sm:px-5">
                      <KindergartenStageRamadanReferenceTable compact />
                    </div>
                  )}
                  {isPrimaryStage && (
                    <div className="px-4 pb-4 sm:px-5">
                      <PrimaryStageRamadanReferenceTable compact />
                    </div>
                  )}
                  {isMiddleStage && (
                    <div className="px-4 pb-4 sm:px-5">
                      <MiddleStageRamadanReferenceTable compact />
                    </div>
                  )}
                  {isHighStage && (
                    <div className="px-4 pb-4 sm:px-5">
                      <HighStageRamadanReferenceTable compact />
                    </div>
                  )}
                </div>

                <div className="px-4 py-2.5 sm:px-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] text-slate-500 dark:text-slate-400">
                  انقر على أي صف لتطبيقه مباشرة في بطاقة الحضور الصباحي.
                </div>
              </div>
            )}

            {/* Tab 2: 4-Stage Official Comparison */}
            {referenceTab === 'compare' && (
              <div className="flex-1 overflow-auto p-4 sm:p-5">
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4 font-bold whitespace-nowrap">المرحلة التعليمية</th>
                        <th className="py-3 px-3 font-bold whitespace-nowrap">السماح الصباحي</th>
                        <th className="py-3 px-3 font-bold whitespace-nowrap">نطاق الانصراف المرن</th>
                        <th className="py-3 px-3 font-bold whitespace-nowrap">نطاق بصمة التواجد</th>
                        <th className="py-3 px-4 font-bold whitespace-nowrap">مدة البقاء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {STAGE_ORDER.map((stg) => {
                        const cfg = STAGE_FLEXIBLE_GRACE_CONFIGS[stg];
                        const isActive = stg === selectedStage;
                        return (
                          <tr
                            key={stg}
                            onClick={() => handleSelectStage(stg)}
                            className={`cursor-pointer transition-colors ${
                              isActive
                                ? 'bg-emerald-50/80 dark:bg-emerald-950/35'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span>{cfg.shortTitle}</span>
                                {isActive && (
                                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                    (المحددة)
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                              {cfg.graceStartMin12Ar} – {cfg.graceStartMax12Ar}
                            </td>
                            <td className="py-3 px-3 font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
                              {cfg.graceEndMin12Ar} – {cfg.graceEndMax12Ar}
                            </td>
                            <td className="py-3 px-3 font-mono tabular-nums text-amber-700 dark:text-amber-400 font-semibold whitespace-nowrap">
                              {cfg.presenceSpanAr}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {cfg.workDurationLabelAr}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3">
                  انقر على أي صف للتبديل الفوري إلى مرحلتها التعليمية في الشاشة الرئيسية.
                </p>

                {/* Kindergarten Stage Dual Systems (3094 & 3454) Summary Table */}
                <div className="mt-4 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                  <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      تفصيل نظامي مرحلة رياض الأطفال (الدوام العادي 3094 والدوام المرن 3454)
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      الدوام الأساسي والسماحيات المعتمدة · انقر للتبديل
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs border-collapse">
                      <thead className="bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">النظام والرقم</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">تاريخ السريان</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">الحضور</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">الانصراف</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">سماحية الحضور (ذ / أ)</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">سماحية الانصراف (ذ / أ)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {(['regular', 'flexible'] as const).map((m) => {
                          const sys = KINDERGARTEN_STAGE_WORK_SYSTEMS[m];
                          const isCurrent = isKindergartenStage && kindergartenWorkMode === m;
                          return (
                            <tr
                              key={sys.systemCode}
                              onClick={() => {
                                handleSelectStage('رياض أطفال');
                                handleSelectKindergartenWorkMode(m);
                              }}
                              className={`cursor-pointer transition-colors ${
                                isCurrent
                                  ? 'bg-emerald-50/80 dark:bg-emerald-950/35'
                                  : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                              }`}
                            >
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {sys.shortLabelAr}
                                </span>
                                <span className="mr-1.5 text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                  ({sys.systemCode})
                                </span>
                                {isCurrent && (
                                  <span className="mr-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                    · النشط
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {sys.effectiveFromAr}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                {sys.start12Ar}
                                {sys.flexibleStartMax12Ar && (
                                  <span className="mr-1 text-[10.5px] font-normal text-slate-500 dark:text-slate-400">
                                    (حتى {sys.flexibleStartMax12Ar})
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
                                {sys.end12Ar}
                                {sys.flexibleEndMax12Ar && (
                                  <span className="mr-1 text-[10.5px] font-normal text-slate-500 dark:text-slate-400">
                                    (حتى {sys.flexibleEndMax12Ar})
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                {sys.arrivalGraceMaleMinutes}.0 د / {sys.arrivalGraceFemaleMinutes}.0 د
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                {sys.departureGraceMaleMinutes}.0 د / {sys.departureGraceFemaleMinutes}.0 د
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Primary Stage Dual Systems (3095 & 3434) Summary Table */}
                <div className="mt-4 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                  <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      تفصيل نظامي المرحلة الابتدائية (الدوام العادي 3095 والدوام المرن 3434)
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      الدوام الأساسي والسماحيات المعتمدة
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs border-collapse">
                      <thead className="bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">النظام والرقم</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">تاريخ السريان</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">الحضور</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">الانصراف</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">سماحية الحضور (ذ / أ)</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">سماحية الانصراف (ذ / أ)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {(['regular', 'flexible'] as const).map((m) => {
                          const sys = PRIMARY_STAGE_WORK_SYSTEMS[m];
                          return (
                            <tr key={sys.systemCode} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className="font-bold text-slate-900 dark:text-white">{sys.shortLabelAr}</span>
                                <span className="mr-1.5 text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                  ({sys.systemCode})
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {sys.effectiveFromAr}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                {sys.start12Ar}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
                                {sys.end12Ar}
                                {sys.flexibleEndMax12Ar && (
                                  <span className="mr-1 text-[10.5px] font-normal text-slate-500 dark:text-slate-400">
                                    (حتى {sys.flexibleEndMax12Ar})
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                {sys.arrivalGraceMaleMinutes}.0 د / {sys.arrivalGraceFemaleMinutes}.0 د
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                {sys.departureGraceMaleMinutes}.0 د / {sys.departureGraceFemaleMinutes}.0 د
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Middle Stage Dual Systems (3096 & 3435) Summary Table */}
                <div className="mt-4 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                  <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      تفصيل نظامي المرحلة المتوسطة (الدوام العادي 3096 والدوام المرن 3435)
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      الدوام الأساسي والسماحيات المعتمدة · انقر للتبديل
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs border-collapse">
                      <thead className="bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">النظام والرقم</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">تاريخ السريان</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">الحضور</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">الانصراف</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">سماحية الحضور (ذ / أ)</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">سماحية الانصراف (ذ / أ)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {(['regular', 'flexible'] as const).map((m) => {
                          const sys = MIDDLE_STAGE_WORK_SYSTEMS[m];
                          const isCurrent = isMiddleStage && middleWorkMode === m;
                          return (
                            <tr
                              key={sys.systemCode}
                              onClick={() => {
                                handleSelectStage('متوسط');
                                handleSelectMiddleWorkMode(m);
                              }}
                              className={`cursor-pointer transition-colors ${
                                isCurrent
                                  ? 'bg-emerald-50/80 dark:bg-emerald-950/35'
                                  : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                              }`}
                            >
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {sys.shortLabelAr}
                                </span>
                                <span className="mr-1.5 text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                  ({sys.systemCode})
                                </span>
                                {isCurrent && (
                                  <span className="mr-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                    · النشط
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {sys.effectiveFromAr}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                {sys.start12Ar}
                                {sys.flexibleStartMax12Ar && (
                                  <span className="mr-1 text-[10.5px] font-normal text-slate-500 dark:text-slate-400">
                                    (حتى {sys.flexibleStartMax12Ar})
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
                                {sys.end12Ar}
                                {sys.flexibleEndMax12Ar && (
                                  <span className="mr-1 text-[10.5px] font-normal text-slate-500 dark:text-slate-400">
                                    (حتى {sys.flexibleEndMax12Ar})
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                {sys.arrivalGraceMaleMinutes}.0 د / {sys.arrivalGraceFemaleMinutes}.0 د
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                {sys.departureGraceMaleMinutes}.0 د / {sys.departureGraceFemaleMinutes}.0 د
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* High School Dual Systems (3097 & 3436) Summary Table (Textual/Tabular Only, No Ramadan Table) */}
                <div className="mt-4 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                  <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      تفصيل نظامي المرحلة الثانوية (الدوام العادي 3097 والدوام المرن 3436)
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      الدوام الأساسي والسماحيات المعتمدة · انقر للتبديل
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs border-collapse">
                      <thead className="bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">النظام والرقم</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">تاريخ السريان</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">الحضور</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">الانصراف</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">سماحية الحضور (ذ / أ)</th>
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">سماحية الانصراف (ذ / أ)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {(['regular', 'flexible'] as const).map((m) => {
                          const sys = HIGH_STAGE_WORK_SYSTEMS[m];
                          const isCurrent = isHighStage && highWorkMode === m;
                          return (
                            <tr
                              key={sys.systemCode}
                              onClick={() => {
                                handleSelectStage('ثانوي');
                                handleSelectHighWorkMode(m);
                              }}
                              className={`cursor-pointer transition-colors ${
                                isCurrent
                                  ? 'bg-emerald-50/80 dark:bg-emerald-950/35'
                                  : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                              }`}
                            >
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {sys.shortLabelAr}
                                </span>
                                <span className="mr-1.5 text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                  ({sys.systemCode})
                                </span>
                                {isCurrent && (
                                  <span className="mr-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                    · النشط
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {sys.effectiveFromAr}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                {sys.start12Ar}
                                {sys.flexibleStartMax12Ar && (
                                  <span className="mr-1 text-[10.5px] font-normal text-slate-500 dark:text-slate-400">
                                    (حتى {sys.flexibleStartMax12Ar})
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-rose-700 dark:text-rose-400 whitespace-nowrap">
                                {sys.end12Ar}
                                {sys.flexibleEndMax12Ar && (
                                  <span className="mr-1 text-[10.5px] font-normal text-slate-500 dark:text-slate-400">
                                    (حتى {sys.flexibleEndMax12Ar})
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                {sys.arrivalGraceMaleMinutes}.0 د / {sys.arrivalGraceFemaleMinutes}.0 د
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                {sys.departureGraceMaleMinutes}.0 د / {sys.departureGraceFemaleMinutes}.0 د
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* All 4 Stages Ramadan Reference Tables below comparison */}
                <KindergartenStageRamadanReferenceTable compact />
                <PrimaryStageRamadanReferenceTable compact />
                <MiddleStageRamadanReferenceTable compact />
                <HighStageRamadanReferenceTable compact />
              </div>
            )}

            {/* Tab 3: Official Flexible Hours Circular & Attached System Documents */}
            {referenceTab === 'circular' && (
              <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-5 bg-slate-100/70 dark:bg-slate-950/60 flex flex-col items-center gap-5">
                {circularImgError ? (
                  <div className="w-full max-w-md py-14 px-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
                    <ImageOff className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      تعميم الدوام المرن للمعلمين — المراحل الأربع
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      تعذر تحميل معاينة الصورة حالياً؛ جميع الأوقات الدقيقة متاحة في جدولي الدقائق ومقارنة المراحل.
                    </p>
                  </div>
                ) : (
                  <div className="w-full max-w-3xl space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        تعميم الدوام المرن للمعلمين في المراحل التعليمية الأربع
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsCircularViewerOpen(true)}
                        className="min-h-[34px] px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ZoomIn className="w-3.5 h-3.5 shrink-0" />
                        <span>تكبير بملء الشاشة</span>
                      </button>
                    </div>
                    <img
                      src={STAGE_FLEXIBLE_CIRCULAR_IMAGE_URL}
                      alt="تعميم الدوام المرن للمعلمين في جميع المراحل التعليمية الأربع: رياض الأطفال، الابتدائية، المتوسطة، الثانوية"
                      referrerPolicy="no-referrer"
                      onClick={() => setIsCircularViewerOpen(true)}
                      onError={() => setCircularImgError(true)}
                      className="w-full h-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white cursor-zoom-in"
                    />
                  </div>
                )}

                {/* Attached Official Screenshots for Middle Stage Systems (3096 & 3435) */}
                <div className="w-full max-w-3xl pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        المستندات الرسمية المعتمدة للمرحلة المتوسطة (النظم المتكاملة)
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        نظاما 3096 (الدوام العادي) و3435 (الدوام المرن) · انقر على أي صورة للتكبير بملء الشاشة
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
                    {(['regular', 'flexible'] as const).map((modeKey) => {
                      const sys = MIDDLE_STAGE_WORK_SYSTEMS[modeKey];
                      const hasImgErr = middleDocImgErrors[modeKey];
                      return (
                        <div
                          key={sys.systemCode}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col justify-between gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                {sys.shortLabelAr}{' '}
                                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                  (نظام {sys.systemCode})
                                </span>
                              </div>
                              <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                                {sys.statusAr} · من {sys.effectiveFromAr} · {sys.start12Ar} – {sys.end12Ar}
                              </div>
                            </div>
                            {!hasImgErr && (
                              <button
                                type="button"
                                onClick={() => setActiveMiddleDocViewer(modeKey)}
                                className="min-h-[30px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <ZoomIn className="w-3 h-3 shrink-0" />
                                <span>تكبير</span>
                              </button>
                            )}
                          </div>

                          {hasImgErr ? (
                            <div className="py-10 px-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-center space-y-1.5">
                              <ImageOff className="w-6 h-6 text-slate-400 mx-auto" />
                              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {sys.systemNameAr} (نظام {sys.systemCode})
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                تعذر تحميل معاينة الصورة — جميع الضوابط والسماحيات معروضة في جدول المقارنة.
                              </p>
                            </div>
                          ) : (
                            <img
                              src={sys.screenshotUrl}
                              alt={`الشاشة الرسمية من النظم المتكاملة لـ ${sys.systemNameAr} برقم نظام ${sys.systemCode}`}
                              referrerPolicy="no-referrer"
                              onClick={() => setActiveMiddleDocViewer(modeKey)}
                              onError={() =>
                                setMiddleDocImgErrors((prev) => ({ ...prev, [modeKey]: true }))
                              }
                              className="w-full h-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white cursor-zoom-in"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 4: Schools Actual Working Days for Excellent Work (128 / 131 / 141 / 144) */}
            {referenceTab === 'actualDays' && (
              <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {EXCELLENT_WORK_CATEGORIES.map((cat) => {
                    const isMatched = cat.id === activeActualDaysCategory.id;
                    return (
                      <div
                        key={cat.id}
                        className={`rounded-xl border p-3.5 flex items-center justify-between gap-2.5 ${
                          isMatched
                            ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/25'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {cat.shortTitle}
                            {isMatched && (
                              <span className="text-emerald-700 dark:text-emerald-400"> · مرحلتك</span>
                            )}
                          </div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 leading-snug">
                            {cat.officialLabel}
                          </p>
                        </div>
                        <div
                          className={`w-14 h-14 rounded-xl flex flex-col items-center justify-center shrink-0 ${
                            isMatched
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-900 dark:bg-slate-800 text-white'
                          }`}
                        >
                          <span className="text-lg font-black font-mono tabular-nums leading-none">
                            {cat.requiredDays}
                          </span>
                          <span className="text-[10px] opacity-90 mt-0.5">يوماً</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      النشرة المرفقة — عدد الأيام الفعلية للأعمال الممتازة للمدارس
                    </span>
                    {!schoolActualDaysImgError && (
                      <button
                        type="button"
                        onClick={() => setIsSchoolActualDaysViewerOpen(true)}
                        className="min-h-[32px] px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <ZoomIn className="w-3.5 h-3.5 shrink-0" />
                        <span>تكبير بملء الشاشة</span>
                      </button>
                    )}
                  </div>
                  <div className="flex justify-center">
                    {!schoolActualDaysImgError ? (
                      <img
                        src={EXCELLENT_WORK_REFERENCE_IMAGE_URL}
                        alt="نشرة عدد الأيام الفعلية للأعمال الممتازة للمدارس: 128 رياض الأطفال، 131 الابتدائية والمتوسطة، 141 الثانوية، 144 الموجهون الفنيون"
                        referrerPolicy="no-referrer"
                        onClick={() => setIsSchoolActualDaysViewerOpen(true)}
                        onError={() => setSchoolActualDaysImgError(true)}
                        className="max-h-[380px] w-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white cursor-zoom-in"
                      />
                    ) : (
                      <div className="py-10 px-4 text-center space-y-2 text-slate-500 dark:text-slate-400">
                        <ImageOff className="w-7 h-7 mx-auto text-slate-400" />
                        <p className="text-xs font-semibold">
                          تعذر تحميل صورة النشرة — الأرقام المعتمدة معروضة أعلاه.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Official Circular Zoom Viewer (Flexible Work Hours) */}
      {isCircularViewerOpen && (
        <Suspense fallback={null}>
          <ProfessionalImageViewer
            imageUrl={STAGE_FLEXIBLE_CIRCULAR_IMAGE_URL}
            title="تعميم الدوام المرن للمعلمين — جميع المراحل التعليمية الأربع"
            issuer="العاصمة (رياض الأطفال · الابتدائي · المتوسط · الثانوي)"
            isStandaloneModal={true}
            onClose={() => setIsCircularViewerOpen(false)}
          />
        </Suspense>
      )}

      {/* Fullscreen Official Circular Zoom Viewer (Schools Actual Working Days) */}
      {isSchoolActualDaysViewerOpen && (
        <Suspense fallback={null}>
          <ProfessionalImageViewer
            imageUrl={EXCELLENT_WORK_REFERENCE_IMAGE_URL}
            title="عدد الأيام الفعلية للأعمال الممتازة للمدارس (128 · 131 · 141 · 144)"
            decreeNumber="مرجع الأيام الفعلية للمدارس"
            issuer="العاصمة (رياض الأطفال · الابتدائي والمتوسط · الثانوي · الموجهون الفنيون)"
            isStandaloneModal={true}
            onClose={() => setIsSchoolActualDaysViewerOpen(false)}
          />
        </Suspense>
      )}

      {/* Fullscreen Official System Document Zoom Viewer (Middle Stage 3096 & 3435) */}
      {activeMiddleDocViewer && (
        <Suspense fallback={null}>
          <ProfessionalImageViewer
            imageUrl={MIDDLE_STAGE_WORK_SYSTEMS[activeMiddleDocViewer].screenshotUrl}
            title={`${MIDDLE_STAGE_WORK_SYSTEMS[activeMiddleDocViewer].systemNameAr} (نظام ${MIDDLE_STAGE_WORK_SYSTEMS[activeMiddleDocViewer].systemCode})`}
            decreeNumber={`نظام دوام ${MIDDLE_STAGE_WORK_SYSTEMS[activeMiddleDocViewer].systemCode} · ساري من ${MIDDLE_STAGE_WORK_SYSTEMS[activeMiddleDocViewer].effectiveFromAr}`}
            issuer="النظم المتكاملة · العاصمة (المرحلة المتوسطة)"
            isStandaloneModal={true}
            onClose={() => setActiveMiddleDocViewer(null)}
          />
        </Suspense>
      )}

      {/* Official Monthly Attendance Sheet Preview & PDF/CSV Export Modal */}
      {isMonthlySheetOpen && (
        <Suspense fallback={null}>
          <TeacherMonthlySheetModal
            activeUser={activeUser}
            stage={selectedStage}
            monthKey={selectedMonthKey}
            onChangeMonthKey={setSelectedMonthKey}
            report={monthlyComplianceReport}
            onClose={() => setIsMonthlySheetOpen(false)}
          />
        </Suspense>
      )}

      {/* Actual Working Days Attendance Sheet Reader Modal */}
      {isActualDaysReaderOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="حاسبة الأيام الفعلية من كشف الحضور والانصراف"
          onClick={() => setIsActualDaysReaderOpen(false)}
          dir="rtl"
        >
          <div
            className="w-full max-w-5xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  حاسبة الأيام الفعلية بقراءة كشف الحضور والانصراف
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {STAGE_LABELS[selectedStage].full} · رفع صورة / PDF / CSV أو استيراد من سجل التطبيق
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsActualDaysReaderOpen(false)}
                aria-label="إغلاق"
                className="min-h-[38px] w-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto">
              <Suspense
                fallback={
                  <div className="py-10 flex items-center justify-center">
                    <div className="w-6 h-6 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-emerald-600 animate-spin" />
                  </div>
                }
              >
                <AttendanceSheetActualDaysReader
                  activeUser={activeUser}
                  selectedStage={selectedStage}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
