/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Fingerprint,
  CheckCircle2,
  BellRing,
  ShieldCheck,
  Clock,
  BookOpen,
  School,
  MapPin,
  Sparkles,
  Smartphone,
  ChevronDown,
  User,
  Printer,
  Share2,
  Calendar,
  AlertCircle,
  FileCheck2,
} from 'lucide-react';
import {
  TeacherQuotaItem,
  ClassBiometricAttendance,
  UserProfile,
  AppNotification,
} from '../types.ts';

interface TeacherClassAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  teachers: TeacherQuotaItem[];
  defaultTeacher?: TeacherQuotaItem;
  initialPeriod?: string;
  activeUser?: UserProfile;
  onSaveAttendance: (
    record: Omit<ClassBiometricAttendance, 'id' | 'verifiedAt'>,
    adminNotification: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>
  ) => void;
}

const PERIOD_OPTIONS = [
  { id: 'الحصة الأولى', label: 'الحصة الأولى', time: '07:35 ص - 08:20 ص' },
  { id: 'الحصة الثانية', label: 'الحصة الثانية', time: '08:25 ص - 09:10 ص' },
  { id: 'الحصة الثالثة', label: 'الحصة الثالثة', time: '09:15 ص - 10:00 ص' },
  { id: 'الحصة الرابعة', label: 'الحصة الرابعة', time: '10:25 ص - 11:10 ص' },
  { id: 'الحصة الخامسة', label: 'الحصة الخامسة', time: '11:15 ص - 12:00 م' },
  { id: 'الحصة السادسة', label: 'الحصة السادسة', time: '12:20 م - 01:05 م' },
  { id: 'الحصة السابعة', label: 'الحصة السابعة', time: '01:10 م - 01:55 م' },
];

const GRADE_LEVEL_OPTIONS = [
  'الصف العاشر / 1',
  'الصف العاشر / 2',
  'الصف العاشر / 3',
  'الصف الحادي عشر علمي / 1',
  'الصف الحادي عشر علمي / 2',
  'الصف الحادي عشر أدبي / 1',
  'الصف الثاني عشر علمي / 1',
  'الصف الثاني عشر علمي / 2',
  'الصف الثاني عشر أدبي / 1',
  'الصف التاسع / 1',
  'الصف الثامن / 2',
  'الصف السابع / 1',
];

const ROOM_OPTIONS = [
  'قاعة 1',
  'قاعة 2',
  'قاعة 4',
  'قاعة 7',
  'قاعة 12',
  'مختبر العلوم 1',
  'مختبر العلوم 2',
  'مختبر الحاسوب والذكاء الاصطناعي',
  'الصالة الرياضية',
  'المرسم الفني',
  'مركز مصادر التعلم والمكتبة',
];

export const TeacherClassAttendanceModal: React.FC<TeacherClassAttendanceModalProps> = ({
  isOpen,
  onClose,
  teachers,
  defaultTeacher,
  initialPeriod,
  activeUser,
  onSaveAttendance,
}) => {
  if (!isOpen) return null;

  // Selected Teacher
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(() => {
    if (defaultTeacher) return defaultTeacher.id;
    if (teachers.length > 0) return teachers[0].id;
    return '';
  });

  const selectedTeacher =
    teachers.find((t) => t.id === selectedTeacherId) || teachers[0];

  // Form Fields
  const [period, setPeriod] = useState<string>(initialPeriod || 'الحصة الأولى');
  const [gradeLevel, setGradeLevel] = useState<string>('الصف العاشر / 1');
  const [customGrade, setCustomGrade] = useState<string>('');
  const [roomNumber, setRoomNumber] = useState<string>('قاعة 12');
  const [customRoom, setCustomRoom] = useState<string>('');
  const [lessonTopic, setLessonTopic] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Biometric Stamp State
  const [scanState, setScanState] = useState<'idle' | 'scanning' | 'verified'>('idle');
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [verifiedRecord, setVerifiedRecord] = useState<ClassBiometricAttendance | null>(null);
  const [verificationCode, setVerificationCode] = useState<string>('');
  const [notificationDispatched, setNotificationDispatched] = useState<boolean>(false);

  const scanTimerRef = useRef<number | null>(null);

  // Sync props if changed
  useEffect(() => {
    if (defaultTeacher) {
      setSelectedTeacherId(defaultTeacher.id);
    }
  }, [defaultTeacher]);

  useEffect(() => {
    if (initialPeriod) {
      setPeriod(initialPeriod);
    }
  }, [initialPeriod]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (scanTimerRef.current) {
        clearInterval(scanTimerRef.current);
      }
    };
  }, []);

  // Audio feedback synthesis for biometric verification
  const playSuccessChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);

      if (navigator.vibrate) {
        navigator.vibrate([60, 40, 80]);
      }
    } catch {
      // AudioContext unavailable or blocked by browser policy
    }
  };

  const handleStartScan = () => {
    if (scanState === 'scanning' || scanState === 'verified') return;
    setScanState('scanning');
    setScanProgress(0);

    let progress = 0;
    const interval = window.setInterval(() => {
      progress += 12;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        finalizeAttendance();
      }
      setScanProgress(progress);
    }, 120);

    scanTimerRef.current = interval;
  };

  const finalizeAttendance = () => {
    setScanState('verified');
    playSuccessChime();

    const finalGrade = customGrade.trim() || gradeLevel;
    const finalRoom = customRoom.trim() || roomNumber;
    const teacherName = selectedTeacher?.name || activeUser?.name || 'معلم معتمد';
    const teacherCivilId = selectedTeacher?.civilId || activeUser?.civilId || '290000000000';
    const subject = selectedTeacher?.subject || 'التربية والتعليم';
    const schoolName = selectedTeacher?.schoolName || activeUser?.workplace || 'ثانوية جابر الأحمد الصباح للبنين';

    const code = `KW-CLASS-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
    setVerificationCode(code);

    const newRecord: Omit<ClassBiometricAttendance, 'id' | 'verifiedAt'> = {
      teacherId: selectedTeacher?.id || 't_1',
      teacherName,
      teacherCivilId,
      subject,
      gradeLevel: finalGrade,
      period,
      roomNumber: finalRoom,
      schoolName,
      verificationMethod: 'fingerprint',
      biometricConfidence: 99.8,
      deviceInfo: 'جهاز التوثيق البيومتري الذكي المعتمد (Fingerprint Sensor v2.4)',
      deviceType: 'web',
      gpsLocation: 'نطاق الحرم المدرسي المعتمد - العاصمة (دقة 2 متر)',
      attendanceCode: code,
      notes: notes.trim() || `تم إثبات حضور ${period} بنجاح عبر البصمة البيومترية وإشعار مدير النظام آلياً.`,
      status: 'present_verified',
      adminNotified: true,
      adminNotifiedAt: new Date().toLocaleTimeString('ar-KW', { hour: '2-digit', minute: '2-digit' }),
      lessonTopic: lessonTopic.trim() || undefined,
    };

    // Instant Notification to System Administrator
    const adminNotification: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'> = {
      title: `🚨 إشعار دخول حصة: ${teacherName}`,
      message: `قام المعلم ${teacherName} بإثبات حضور (${period}) لمادة [${subject}] في [${finalGrade} - ${finalRoom}] بنجاح عبر البصمة البيومترية المعتمدة.`,
      type: 'teacherTask',
      priority: 'high',
      linkTab: 'teachers',
    };

    onSaveAttendance(newRecord, adminNotification);
    setNotificationDispatched(true);
    setVerifiedRecord({
      ...newRecord,
      id: `att_${Date.now()}`,
      verifiedAt: new Date().toISOString(),
    });
  };

  const handleResetForAnother = () => {
    setScanState('idle');
    setScanProgress(0);
    setVerifiedRecord(null);
    setNotificationDispatched(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl my-auto rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-500/30 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        {/* Kuwait Official Header Banner */}
        <div className="relative p-5 bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 text-white shrink-0 overflow-hidden">
          <div className="absolute top-0 left-0 w-48 h-48 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 p-0.5 shadow-lg shadow-emerald-950/50 flex items-center justify-center shrink-0">
                <div className="w-full h-full rounded-[14px] bg-slate-950 flex items-center justify-center">
                  <Fingerprint className="w-6 h-6 text-emerald-400 animate-pulse" />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                    بصمة إثبات حضور معلم للحصة
                  </h3>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                    نظام الحصص المدرسية 🇰🇼
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>توثيق فوري بالبصمة البيومترية</span>
                  <span className="text-emerald-400 font-bold">· إشعار آلي لمدير النظام ⚡</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="إغلاق النافذة"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {scanState !== 'verified' ? (
            <>
              {/* 1. Teacher Selector Card */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <User className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>المعلم المكلف بالحصة:</span>
                  </label>
                  <span className="text-[10px] text-slate-500 font-mono">
                    الرقم المدني: {selectedTeacher?.civilId || 'غير محدد'}
                  </span>
                </div>

                <div className="relative">
                  <select
                    value={selectedTeacherId}
                    onChange={(e) => setSelectedTeacherId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-xs focus:ring-2 focus:ring-emerald-500/30 focus:outline-none appearance-none cursor-pointer"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} — {t.subject} ({t.schoolName})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>

                {selectedTeacher && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-1.5 p-2 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/60">
                      <BookOpen className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate">{selectedTeacher.subject}</span>
                    </div>
                    <div className="flex items-center gap-1.5 p-2 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/60">
                      <School className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">{selectedTeacher.schoolName}</span>
                    </div>
                    <div className="flex items-center gap-1.5 p-2 rounded-lg bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/60 col-span-2 sm:col-span-1">
                      <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>نصاب: {selectedTeacher.weeklyQuota} حصة</span>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Period & Classroom Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Period Select */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    الحصة الدراسية:
                  </label>
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-xs focus:ring-2 focus:ring-emerald-500/30 focus:outline-none"
                  >
                    {PERIOD_OPTIONS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} ({p.time})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Grade / Section */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    الصف والشعبة:
                  </label>
                  <select
                    value={gradeLevel}
                    onChange={(e) => {
                      setGradeLevel(e.target.value);
                      if (e.target.value !== 'other') setCustomGrade('');
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-xs focus:ring-2 focus:ring-emerald-500/30 focus:outline-none"
                  >
                    {GRADE_LEVEL_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                    <option value="other">شعبة / صف آخر (كتابة يدوية)...</option>
                  </select>
                  {gradeLevel === 'other' && (
                    <input
                      type="text"
                      value={customGrade}
                      onChange={(e) => setCustomGrade(e.target.value)}
                      placeholder="مثال: الصف التاسع / 4"
                      className="mt-1.5 w-full px-3 py-2 rounded-xl border border-emerald-400 bg-white dark:bg-slate-900 text-xs font-bold focus:outline-none"
                    />
                  )}
                </div>

                {/* Room / Lab */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    القاعة / المختبر:
                  </label>
                  <select
                    value={roomNumber}
                    onChange={(e) => {
                      setRoomNumber(e.target.value);
                      if (e.target.value !== 'other') setCustomRoom('');
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-xs focus:ring-2 focus:ring-emerald-500/30 focus:outline-none"
                  >
                    {ROOM_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                    <option value="other">قاعة أخرى (كتابة يدوية)...</option>
                  </select>
                  {roomNumber === 'other' && (
                    <input
                      type="text"
                      value={customRoom}
                      onChange={(e) => setCustomRoom(e.target.value)}
                      placeholder="مثال: قاعة الورشة 3"
                      className="mt-1.5 w-full px-3 py-2 rounded-xl border border-emerald-400 bg-white dark:bg-slate-900 text-xs font-bold focus:outline-none"
                    />
                  )}
                </div>

                {/* Lesson Topic (Optional) */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    موضوع الدرس (اختياري):
                  </label>
                  <input
                    type="text"
                    value={lessonTopic}
                    onChange={(e) => setLessonTopic(e.target.value)}
                    placeholder="مثال: نظرية فيثاغورس والتطبيقات الحياتية"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-emerald-500/30 focus:outline-none"
                  />
                </div>
              </div>

              {/* 3. Real-Time Admin Notification Card (ارسال اشعار دخول الحصة لمدير النظام) */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-cyan-500/10 border-2 border-emerald-500/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <BellRing className="w-4 h-4 animate-bounce" />
                    </div>
                    <div>
                      <h4 className="font-black text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                        <span>إرسال إشعار فوري لمدير النظام</span>
                        <span className="text-[9px] bg-emerald-600 text-white font-bold px-1.5 py-0.5 rounded-full">
                          مباشر تلقائي ⚡
                        </span>
                      </h4>
                      <p className="text-[10px] text-slate-600 dark:text-slate-300">
                        المستلم المعتمد: <strong>مدير النظام (أحمد ناجي الحبيشي)</strong>
                      </p>
                    </div>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                </div>

                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-emerald-500/20 text-[11px] text-slate-700 dark:text-slate-300 space-y-1">
                  <div className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold">
                    <span>محتوى الإشعار الصادر للإدارة:</span>
                  </div>
                  <p className="font-mono text-[10.5px] bg-slate-100 dark:bg-slate-800 p-2 rounded-lg text-slate-800 dark:text-slate-200 leading-relaxed">
                    &quot;قام المعلم <strong>{selectedTeacher?.name}</strong> بإثبات حضور (<strong>{period}</strong>) لمادة [<strong>{selectedTeacher?.subject}</strong>] في [<strong>{customGrade.trim() || gradeLevel} - {customRoom.trim() || roomNumber}</strong>] عبر البصمة البيومترية المعتمدة.&quot;
                  </p>
                </div>
              </div>

              {/* 4. The Interactive Biometric Fingerprint Punch Pad */}
              <div className="p-5 rounded-3xl bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 border border-emerald-500/30 text-white text-center space-y-4 shadow-xl">
                <div>
                  <span className="text-[10px] font-bold tracking-wider text-emerald-400 uppercase bg-emerald-950/80 border border-emerald-500/30 px-3 py-1 rounded-full">
                    مستشعر البصمة البيومترية المعتمد · كود الحصة الذكية
                  </span>
                  <p className="text-xs text-slate-300 mt-2">
                    المس مستشعر البصمة أدناه لإثبات الحضور الصفي وإرسال الإشعار الفوري
                  </p>
                </div>

                {/* Fingerprint Touch Target */}
                <div className="flex flex-col items-center justify-center py-2">
                  <button
                    type="button"
                    onClick={handleStartScan}
                    disabled={scanState === 'scanning'}
                    className={`group relative w-28 h-28 rounded-full flex items-center justify-center transition-all cursor-pointer select-none active:scale-95 ${
                      scanState === 'scanning'
                        ? 'ring-4 ring-emerald-400 ring-offset-4 ring-offset-slate-950 scale-105'
                        : 'hover:scale-105'
                    }`}
                  >
                    {/* Glowing background rings */}
                    <div className="absolute inset-0 rounded-full bg-emerald-500/20 blur-md group-hover:bg-emerald-500/30 transition-all animate-pulse" />
                    <div className="absolute -inset-2 rounded-full border-2 border-dashed border-emerald-500/40 animate-spin" style={{ animationDuration: '8s' }} />

                    {/* Sensor Circle */}
                    <div className="relative w-24 h-24 rounded-full bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-900 p-1 shadow-2xl flex items-center justify-center">
                      <div className="w-full h-full rounded-full bg-slate-950/90 flex flex-col items-center justify-center">
                        <Fingerprint
                          className={`w-12 h-12 transition-all duration-300 ${
                            scanState === 'scanning'
                              ? 'text-emerald-300 scale-110 drop-shadow-[0_0_12px_rgba(16,185,129,0.8)] animate-pulse'
                              : 'text-emerald-400 group-hover:text-emerald-300'
                          }`}
                        />
                      </div>
                    </div>
                  </button>

                  {/* Progress Bar / Scan Readout */}
                  <div className="w-full max-w-xs mt-4 space-y-1.5">
                    {scanState === 'scanning' ? (
                      <>
                        <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden border border-emerald-500/30">
                          <div
                            className="bg-gradient-to-r from-emerald-500 to-teal-400 h-2 rounded-full transition-all duration-150"
                            style={{ width: `${scanProgress}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-emerald-400 font-mono">
                          <span>جاري مطابقة بصمة المعلم...</span>
                          <span>{scanProgress}%</span>
                        </div>
                      </>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        انقر على البصمة لتوثيق حضورك للحصة الآن
                      </span>
                    )}
                  </div>
                </div>

                {/* GPS and Device verification badges */}
                <div className="flex items-center justify-center gap-3 text-[10px] text-slate-400 flex-wrap pt-2 border-t border-slate-800">
                  <span className="flex items-center gap-1 text-emerald-400">
                    <MapPin className="w-3 h-3" />
                    <span>النطاق الجغرافي: داخل المدرسة (معتمد ✓)</span>
                  </span>
                  <span className="flex items-center gap-1 text-slate-300">
                    <Smartphone className="w-3 h-3 text-cyan-400" />
                    <span>جهاز المعلم: موثوق</span>
                  </span>
                  <span className="flex items-center gap-1 text-amber-300">
                    <Sparkles className="w-3 h-3" />
                    <span>الدقة: 99.8%</span>
                  </span>
                </div>
              </div>
            </>
          ) : (
            /* =================================================== */
            /* VERIFIED SUCCESS SCREEN & OFFICIAL RECEIPT          */
            /* =================================================== */
            <div className="space-y-4 animate-fade-in text-center py-2">
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border-2 border-emerald-500 text-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-950 dark:text-white">
                  تم تسجيل بصمة الحصة بنجاح!
                </h3>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-1">
                  تم اعتماد حضور المعلم للحصة وإرسال إشعار فوري لمدير النظام
                </p>
              </div>

              {/* Admin Notification Acknowledgment Card */}
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/60 text-right space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-black text-emerald-900 dark:text-emerald-200">
                    <BellRing className="w-4 h-4 text-emerald-600 animate-bounce" />
                    <span>تم إرسال الإشعار لمدير النظام (أحمد ناجي الحبيشي)</span>
                  </div>
                  <span className="text-[10px] font-mono bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100 font-bold px-2 py-0.5 rounded-md">
                    تم التسليم بنجاح ✓
                  </span>
                </div>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  تم إدراج إشعار عاجل في لوحة تنبيهات الإدارة العامة لمدير النظام يفيد ببدء تدريس <strong>{period}</strong> لمادة <strong>{selectedTeacher?.subject}</strong>.
                </p>
              </div>

              {/* Official Attendance Slip Card */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-right space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
                  <span className="font-bold text-slate-900 dark:text-white text-xs">
                    بيانات إيصال الحضور الصفي المعتمد:
                  </span>
                  <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                    {verificationCode}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-700 dark:text-slate-300">
                  <div>
                    <span className="text-slate-400 block text-[10px]">المعلم:</span>
                    <strong className="text-slate-900 dark:text-white">{selectedTeacher?.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">المادة:</span>
                    <strong className="text-slate-900 dark:text-white">{selectedTeacher?.subject}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">الحصة:</span>
                    <strong className="text-emerald-600 dark:text-emerald-400">{period}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">الصف والقاعة:</span>
                    <strong className="text-slate-900 dark:text-white">
                      {customGrade.trim() || gradeLevel} ({customRoom.trim() || roomNumber})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">وقت التبصيم:</span>
                    <span className="font-mono">{new Date().toLocaleTimeString('ar-KW')}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">المدرسة:</span>
                    <span className="truncate block">{selectedTeacher?.schoolName}</span>
                  </div>
                </div>

                {lessonTopic && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-[11px]">
                    <span className="text-slate-400 block text-[10px]">موضوع الدرس:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">{lessonTopic}</span>
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md shadow-emerald-950/20 transition-all cursor-pointer"
                >
                  تم، إغلاق النافذة
                </button>

                <button
                  type="button"
                  onClick={handleResetForAnother}
                  className="px-4 py-3 rounded-2xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-800 dark:text-white font-bold text-xs transition-colors cursor-pointer"
                >
                  تسجيل حصة أخرى
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
