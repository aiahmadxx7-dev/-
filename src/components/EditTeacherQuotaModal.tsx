/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  BookOpen,
  Check,
  Plus,
  Trash2,
  Calendar,
  Sparkles,
  AlertCircle,
  School,
  Minus,
} from 'lucide-react';
import {
  TeacherQuotaItem,
  TeacherAssignedClass,
  SchoolStageType,
  SchoolItem,
} from '../types.ts';
import {
  cleanExactFullName,
  normalizeKuwaitCivilId,
  isValidKuwaitCivilId,
  getNamePartCount,
  checkTeacherQuotaUniqueness,
  generateUniqueKuwaitCivilId,
  getTeachersQuota,
  getSchools,
} from '../utils/storage.ts';
import { ALL_STAGES_TIMETABLES } from './AllStagesSchoolTimetable.tsx';

interface EditTeacherQuotaModalProps {
  isOpen: boolean;
  onClose: () => void;
  teacher: TeacherQuotaItem | null;
  onSave: (teacher: TeacherQuotaItem) => void;
  onDelete?: (id: string) => void;
}

const STAGES: SchoolStageType[] = ['رياض أطفال', 'ابتدائي', 'متوسط', 'ثانوي'];

const DAYS: TeacherAssignedClass['dayOfWeek'][] = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
];

const SUBJECT_OPTIONS = [
  'العلوم العامة',
  'الرياضيات',
  'اللغة العربية',
  'اللغة الإنجليزية',
  'التربية الإسلامية',
  'الاجتماعيات والتاريخ',
  'الحاسوب وتكنولوجيا المعلومات',
  'التربية البدنية والصحية',
  'التربية الفنية',
  'الكيمياء والفيزياء',
  'الأحياء والجيولوجيا',
  'أنشطة وخبرات رياض الأطفال',
];

interface QuickQuotaPreset {
  id: string;
  label: string;
  stage: SchoolStageType;
  weeklyQuota: number;
  actualClassesAssigned: number;
  reserveClassesCount: number;
  subject?: string;
  department: string;
}

const QUICK_QUOTA_PRESETS: QuickQuotaPreset[] = [
  {
    id: 'preset_head',
    label: 'رئيس قسم (6 حصص)',
    stage: 'متوسط',
    weeklyQuota: 6,
    actualClassesAssigned: 6,
    reserveClassesCount: 0,
    department: 'رئاسة القسم الفني',
  },
  {
    id: 'preset_sec',
    label: 'معلم ثانوي (14 حصة)',
    stage: 'ثانوي',
    weeklyQuota: 14,
    actualClassesAssigned: 14,
    reserveClassesCount: 1,
    department: 'قسم المواد العلمية',
  },
  {
    id: 'preset_mid',
    label: 'معلم متوسط (16 حصة)',
    stage: 'متوسط',
    weeklyQuota: 16,
    actualClassesAssigned: 16,
    reserveClassesCount: 1,
    department: 'قسم المواد الدراسية',
  },
  {
    id: 'preset_prim',
    label: 'معلم ابتدائي (18 حصة)',
    stage: 'ابتدائي',
    weeklyQuota: 18,
    actualClassesAssigned: 18,
    reserveClassesCount: 2,
    department: 'قسم المرحلة الابتدائية',
  },
  {
    id: 'preset_kg',
    label: 'معلمة رياض أطفال (12 فترة)',
    stage: 'رياض أطفال',
    weeklyQuota: 12,
    actualClassesAssigned: 12,
    reserveClassesCount: 1,
    subject: 'أنشطة وخبرات رياض الأطفال',
    department: 'قسم رياض الأطفال',
  },
];

function getPeriodOptionsForStage(stage: SchoolStageType): string[] {
  const schedule = ALL_STAGES_TIMETABLES[stage]?.schedule || [];
  const teachingSlots = schedule.filter(
    (item) => item.type === 'class' || item.type === 'activity'
  );
  return teachingSlots.map(
    (slot) => `${slot.periodName} (${slot.startTime} - ${slot.endTime})`
  );
}

function getDefaultGradeForStage(stage: SchoolStageType): string {
  switch (stage) {
    case 'رياض أطفال':
      return 'المستوى الأول / 1';
    case 'ابتدائي':
      return 'خامس / 1';
    case 'متوسط':
      return 'سابع / 1';
    case 'ثانوي':
      return 'عاشر / 1';
  }
}

export const EditTeacherQuotaModal: React.FC<EditTeacherQuotaModalProps> = ({
  isOpen,
  onClose,
  teacher,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [civilId, setCivilId] = useState('');
  const [employeeNumber, setEmployeeNumber] = useState('');
  const [subject, setSubject] = useState(SUBJECT_OPTIONS[0]);
  const [department, setDepartment] = useState('قسم المواد العلمية');
  const [stage, setStage] = useState<SchoolStageType>('ثانوي');
  const [schoolName, setSchoolName] = useState('ثانوية الروضة للبنات');
  const [isManualSchool, setIsManualSchool] = useState(false);
  const [weeklyQuota, setWeeklyQuota] = useState<number>(14);
  const [actualClassesAssigned, setActualClassesAssigned] = useState<number>(14);
  const [reserveClassesCount, setReserveClassesCount] = useState<number>(1);
  const [phone, setPhone] = useState('+965 9988 1234');
  const [assignedClasses, setAssignedClasses] = useState<TeacherAssignedClass[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const schoolsDirectory = useMemo<SchoolItem[]>(() => {
    return isOpen ? getSchools() : [];
  }, [isOpen]);

  const stageSchools = useMemo(() => {
    const matching = schoolsDirectory.filter((s) => s.stage === stage);
    return matching.length > 0 ? matching : schoolsDirectory;
  }, [schoolsDirectory, stage]);

  const stagePeriodOptions = useMemo(() => getPeriodOptionsForStage(stage), [stage]);

  // Sync state with incoming teacher
  useEffect(() => {
    if (!isOpen) return;
    const allSchools = getSchools();

    if (teacher) {
      setName(teacher.name);
      setCivilId(teacher.civilId);
      setEmployeeNumber(teacher.employeeNumber || '');
      setSubject(teacher.subject);
      setDepartment(teacher.department);
      setStage(teacher.stage || 'ثانوي');
      setSchoolName(teacher.schoolName);
      const existsInDir = allSchools.some((s) => s.name === teacher.schoolName);
      setIsManualSchool(!existsInDir);
      setWeeklyQuota(teacher.weeklyQuota);
      setActualClassesAssigned(teacher.actualClassesAssigned);
      setReserveClassesCount(teacher.reserveClassesCount);
      setPhone(teacher.phone || '');
      setAssignedClasses(teacher.assignedClasses || []);
    } else {
      const defaultStage: SchoolStageType = 'متوسط';
      const matchingSchools = allSchools.filter((s) => s.stage === defaultStage);
      const initialSchool =
        matchingSchools[0]?.name || allSchools[0]?.name || 'مدرسة سيف الدولة المتوسطة للبنين';
      const existingCivils = getTeachersQuota().map((t) => t.civilId);
      const periods = getPeriodOptionsForStage(defaultStage);

      setName('');
      setCivilId(generateUniqueKuwaitCivilId(existingCivils));
      setEmployeeNumber(`KW-${Math.floor(10000 + Math.random() * 90000)}`);
      setSubject(SUBJECT_OPTIONS[0]);
      setDepartment('قسم المواد الدراسية');
      setStage(defaultStage);
      setSchoolName(initialSchool);
      setIsManualSchool(false);
      setWeeklyQuota(16);
      setActualClassesAssigned(16);
      setReserveClassesCount(1);
      setPhone('+965 9000 0000');
      setAssignedClasses([
        {
          grade: getDefaultGradeForStage(defaultStage),
          period: periods[0] || 'الحصة الأولى',
          room: 'قاعة 12',
          dayOfWeek: 'الأحد',
        },
        {
          grade: getDefaultGradeForStage(defaultStage),
          period: periods[2] || 'الحصة الثالثة',
          room: 'مختبر 1',
          dayOfWeek: 'الثلاثاء',
        },
      ]);
    }
    setErrorMsg(null);
    setConfirmDelete(false);
  }, [teacher, isOpen]);

  if (!isOpen) return null;

  const handleStageChange = (newStage: SchoolStageType) => {
    setStage(newStage);
    const matching = schoolsDirectory.filter((s) => s.stage === newStage);
    if (!isManualSchool && matching.length > 0) {
      setSchoolName(matching[0].name);
    }
    const newPeriods = getPeriodOptionsForStage(newStage);
    if (assignedClasses.length > 0 && newPeriods.length > 0) {
      setAssignedClasses((prev) =>
        prev.map((slot, i) => ({
          ...slot,
          period: newPeriods[i % newPeriods.length] || slot.period,
        }))
      );
    }
  };

  const handleApplyQuickPreset = (preset: QuickQuotaPreset) => {
    setStage(preset.stage);
    setWeeklyQuota(preset.weeklyQuota);
    setActualClassesAssigned(preset.actualClassesAssigned);
    setReserveClassesCount(preset.reserveClassesCount);
    setDepartment(preset.department);
    if (preset.subject) {
      setSubject(preset.subject);
    }
    const matching = schoolsDirectory.filter((s) => s.stage === preset.stage);
    if (!isManualSchool && matching.length > 0) {
      setSchoolName(matching[0].name);
    }
    const presetPeriods = getPeriodOptionsForStage(preset.stage);
    setAssignedClasses([
      {
        grade: getDefaultGradeForStage(preset.stage),
        period: presetPeriods[0] || 'الحصة الأولى',
        room: preset.stage === 'رياض أطفال' ? 'قاعة النشاط 1' : 'قاعة 10',
        dayOfWeek: 'الأحد',
      },
      {
        grade: getDefaultGradeForStage(preset.stage),
        period: presetPeriods[1] || presetPeriods[0] || 'الحصة الثانية',
        room: preset.stage === 'رياض أطفال' ? 'المرسم التربوي' : 'قاعة 12',
        dayOfWeek: 'الثلاثاء',
      },
    ]);
    setErrorMsg(null);
  };

  const handleAddClassSlot = () => {
    setAssignedClasses([
      ...assignedClasses,
      {
        grade: getDefaultGradeForStage(stage),
        period: stagePeriodOptions[0] || 'الحصة الأولى',
        room: stage === 'رياض أطفال' ? 'قاعة النشاط 1' : 'قاعة 10',
        dayOfWeek: 'الأحد',
      },
    ]);
  };

  const handleRemoveClassSlot = (index: number) => {
    setAssignedClasses(assignedClasses.filter((_, i) => i !== index));
  };

  const handleUpdateClassSlot = (
    index: number,
    field: keyof TeacherAssignedClass,
    value: string
  ) => {
    const updated = [...assignedClasses];
    updated[index] = { ...updated[index], [field]: value };
    setAssignedClasses(updated);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = cleanExactFullName(name);
    const cleanCivil = normalizeKuwaitCivilId(civilId);
    if (!cleanName) {
      setErrorMsg('يرجى إدخال اسم المعلم');
      return;
    }
    if (getNamePartCount(cleanName) < 3) {
      setErrorMsg('يرجى كتابة الاسم الثلاثي للمعلم على الأقل لمنع تشابه الأسماء.');
      return;
    }
    if (!isValidKuwaitCivilId(cleanCivil)) {
      setErrorMsg('الرقم المدني الكويتي يجب أن يتكون من 12 رقماً إنجليزياً صحيحاً.');
      return;
    }

    const uniqueness = checkTeacherQuotaUniqueness(cleanName, cleanCivil, teacher?.id);
    if (!uniqueness.valid) {
      setErrorMsg(uniqueness.error || 'اسم المعلم أو الرقم المدني مسجل مسبقاً في كشف الأنصبة.');
      return;
    }

    const safeQuota = Math.max(1, Number.isFinite(weeklyQuota) ? weeklyQuota : 14);
    const safeActual = Math.max(
      0,
      Number.isFinite(actualClassesAssigned) ? actualClassesAssigned : assignedClasses.length
    );
    const safeReserve = Math.max(
      0,
      Number.isFinite(reserveClassesCount) ? reserveClassesCount : 0
    );

    const updatedItem: TeacherQuotaItem = {
      id: teacher?.id || `tq_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: cleanName,
      civilId: cleanCivil,
      employeeNumber: employeeNumber.trim() || undefined,
      subject: subject.trim(),
      department: department.trim() || 'قسم المواد الدراسية',
      stage,
      schoolName: schoolName.trim() || 'العاصمة',
      weeklyQuota: safeQuota,
      actualClassesAssigned: safeActual,
      reserveClassesCount: safeReserve,
      assignedClasses,
      phone: phone.trim() || undefined,
      avatarColor: teacher?.avatarColor || 'bg-emerald-600',
      attendanceRate: teacher?.attendanceRate ?? 100,
    };

    try {
      onSave(updatedItem);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'تعذر حفظ بيانات المعلم بسبب تكرار الاسم أو الرقم المدني.';
      setErrorMsg(msg);
    }
  };

  const completionPct = Math.round((actualClassesAssigned / Math.max(1, weeklyQuota)) * 100);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-900 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                {teacher
                  ? `تعديل أو إلغاء نصاب المعلم (${teacher.name})`
                  : 'إضافة معلم وتحديد النصاب الأسبوعي'}
              </h3>
              <p className="text-xs text-slate-300 mt-0.5 truncate">
                العاصمة · إعداد النصاب والمرحلة والمدرسة والجدول
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
            title="إغلاق النافذة"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 sm:p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Quick Add Presets Strip (shown for fast setup on Add Mode) */}
          {!teacher && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>قوالب الإضافة السريعة للنصاب والمرحلة:</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {QUICK_QUOTA_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyQuickPreset(preset)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      stage === preset.stage && weeklyQuota === preset.weeklyQuota
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Teacher Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                اسم المعلم الثلاثي أو الرباعي *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: يوسف فهد الكندري"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  الرقم المدني الكويتي (12 رقماً) *
                </label>
                <span className="text-[11px] font-mono tabular-nums font-bold text-slate-400">
                  {normalizeKuwaitCivilId(civilId).length} / 12
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={12}
                value={civilId}
                onChange={(e) => {
                  setCivilId(normalizeKuwaitCivilId(e.target.value).slice(0, 12));
                  setErrorMsg(null);
                }}
                placeholder="289110203456"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono tabular-nums font-bold focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              />
            </div>
          </div>

          {/* Subject, Stage, Department */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                المرحلة التعليمية *
              </label>
              <select
                value={stage}
                onChange={(e) => handleStageChange(e.target.value as SchoolStageType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              >
                {STAGES.map((stg) => (
                  <option key={stg} value={stg}>
                    {stg === 'رياض أطفال' ? 'رياض الأطفال' : `المرحلة ${stg}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                المادة الدراسية الأساسية *
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              >
                {!SUBJECT_OPTIONS.includes(subject) && subject && (
                  <option value={subject}>{subject}</option>
                )}
                {SUBJECT_OPTIONS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                القسم الفني التابع له
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="مثال: قسم العلوم الطبيعية"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              />
            </div>
          </div>

          {/* School Name Selector (Kuwait Directory + Manual Entry Toggle) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <School className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>المدرسة التابع لها المعلم ({stage === 'رياض أطفال' ? 'رياض الأطفال' : stage})</span>
              </label>
              <button
                type="button"
                onClick={() => setIsManualSchool((v) => !v)}
                className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                {isManualSchool ? 'الاختيار من دليل المدارس' : 'كتابة اسم مدرسة يدوياً'}
              </button>
            </div>

            {isManualSchool ? (
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="اكتب اسم المدرسة الرسمي..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              />
            ) : (
              <select
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              >
                {schoolName && !stageSchools.some((s) => s.name === schoolName) && (
                  <option value={schoolName}>{schoolName}</option>
                )}
                {stageSchools.map((sch) => (
                  <option key={sch.id} value={sch.name}>
                    {sch.name} {sch.district ? `— ${sch.district}` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Quota Settings Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                تحديد نصاب الحصص الأسبوعي والاحتياط
              </span>
              <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                نسبة الاكتمال: {completionPct}%
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Weekly Quota */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  النصاب المعتمد (حصة/أسبوع) *
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setWeeklyQuota((v) => Math.max(1, v - 1))}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    title="إنقاص النصاب"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    required
                    value={weeklyQuota}
                    onChange={(e) => setWeeklyQuota(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 focus:ring-2 focus:ring-emerald-500/40 focus:outline-none text-center"
                  />
                  <button
                    type="button"
                    onClick={() => setWeeklyQuota((v) => Math.min(30, v + 1))}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    title="زيادة النصاب"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Actual Assigned Classes */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  الحصص المسندة فعلياً *
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setActualClassesAssigned((v) => Math.max(0, v - 1))}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    title="إنقاص الحصص الفعلية"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    required
                    value={actualClassesAssigned}
                    onChange={(e) => setActualClassesAssigned(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none text-center"
                  />
                  <button
                    type="button"
                    onClick={() => setActualClassesAssigned((v) => Math.min(30, v + 1))}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    title="زيادة الحصص الفعلية"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Reserve Classes */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  حصص الاحتياط المكلّف بها
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setReserveClassesCount((v) => Math.max(0, v - 1))}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    title="إنقاص الاحتياط"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={reserveClassesCount}
                    onChange={(e) => setReserveClassesCount(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400 focus:ring-2 focus:ring-emerald-500/40 focus:outline-none text-center"
                  />
                  <button
                    type="button"
                    onClick={() => setReserveClassesCount((v) => Math.min(15, v + 1))}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
                    title="زيادة الاحتياط"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Quota Numbers */}
            <div className="flex items-center justify-between gap-2 flex-wrap pt-1 text-[11px]">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-slate-500 dark:text-slate-400 font-bold">نصاب سريع:</span>
                {[6, 12, 14, 16, 18, 20].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setWeeklyQuota(num);
                      setActualClassesAssigned(num);
                    }}
                    className={`px-2 py-0.5 rounded font-mono tabular-nums font-bold border transition-colors cursor-pointer ${
                      weeklyQuota === num
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>

              {assignedClasses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActualClassesAssigned(assignedClasses.length)}
                  className="text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer whitespace-nowrap"
                >
                  مطابقة الفعلي لعدد الحصص المسجلة ({assignedClasses.length})
                </button>
              )}
            </div>
          </div>

          {/* Assigned Classes Timetable Management */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="tabular-nums">
                  جدول الحصص والفصول المسندة للمعلم ({assignedClasses.length}):
                </span>
              </label>
              <button
                type="button"
                onClick={handleAddClassSlot}
                className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 hover:bg-emerald-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة حصة لجدول المعلم</span>
              </button>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {assignedClasses.length === 0 ? (
                <div className="p-4 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
                  لم يتم إضافة حصص في جدول المعلم بعد. انقر على «إضافة حصة لجدول المعلم».
                </div>
              ) : (
                assignedClasses.map((cls, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/60 grid grid-cols-1 sm:grid-cols-5 gap-2 items-center text-xs"
                  >
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-0.5">اليوم:</span>
                      <select
                        value={cls.dayOfWeek}
                        onChange={(e) =>
                          handleUpdateClassSlot(
                            idx,
                            'dayOfWeek',
                            e.target.value as TeacherAssignedClass['dayOfWeek']
                          )
                        }
                        className="w-full p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                      >
                        {DAYS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-400 block mb-0.5">
                        الحصة / الفترة:
                      </span>
                      <select
                        value={cls.period}
                        onChange={(e) => handleUpdateClassSlot(idx, 'period', e.target.value)}
                        className="w-full p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                      >
                        {!stagePeriodOptions.includes(cls.period) && cls.period && (
                          <option value={cls.period}>{cls.period}</option>
                        )}
                        {stagePeriodOptions.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-400 block mb-0.5">
                        الصف / الشعبة:
                      </span>
                      <input
                        type="text"
                        value={cls.grade}
                        onChange={(e) => handleUpdateClassSlot(idx, 'grade', e.target.value)}
                        placeholder={getDefaultGradeForStage(stage)}
                        className="w-full p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                      />
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-400 block mb-0.5">رقم القاعة:</span>
                      <input
                        type="text"
                        value={cls.room}
                        onChange={(e) => handleUpdateClassSlot(idx, 'room', e.target.value)}
                        placeholder="قاعة 12"
                        className="w-full p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                      />
                    </div>

                    <div className="flex items-center justify-end sm:pt-4">
                      <button
                        type="button"
                        onClick={() => handleRemoveClassSlot(idx)}
                        className="px-2 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                        title="إلغاء وحذف هذه الحصة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="sm:hidden">إلغاء الحصة</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Action Buttons Footer with Direct Cancel & Delete Clause */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            {teacher && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2 flex-wrap p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800">
                  <span className="text-[11px] font-bold text-rose-800 dark:text-rose-200">
                    حذف المعلم ونصابه نهائياً؟
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(teacher.id);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    تأكيد الحذف النهائي
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    تراجع
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>بند إلغاء وحذف المعلم والنصاب</span>
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                {teacher ? 'إلغاء التعديل' : 'إلغاء الإضافة'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Check className="w-4 h-4" />
                <span>{teacher ? 'حفظ التعديلات وتثبيت النصاب' : 'إضافة المعلم وتثبيت النصاب'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
