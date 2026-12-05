/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Briefcase,
  GraduationCap,
  LayoutGrid,
  Clock,
  Volume2,
  Watch,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CalendarPlus,
  BellRing,
  Loader2,
  AlertCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { UserProfile } from '../types.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';
import {
  WorkspaceRoleMode,
  getWorkspacePreferences,
  saveWorkspacePreferences,
} from '../utils/workspacePreferences.ts';
import {
  SmartwatchPlatform,
  getSmartwatchAlertSettings,
  saveSmartwatchAlertSettings,
  subscribeSmartwatchWebPush,
  downloadSmartwatchIcsFile,
} from '../utils/smartwatchAlerts.ts';
import {
  getAttendanceSirenSettings,
  saveAttendanceSirenSettings,
} from '../utils/attendanceSiren.ts';
import { calculateFlexibleDeparture } from '../utils/flexibleWorkHours.ts';

interface OnboardingWizardModalProps {
  isOpen: boolean;
  activeUser: UserProfile;
  shiftGender?: 'female' | 'male';
  onClose: () => void;
  onCompleted?: () => void;
}

const CHECKIN_PRESETS = [
  { value: '07:00', ar: '07:00 ص', en: '7:00 AM' },
  { value: '07:30', ar: '07:30 ص', en: '7:30 AM' },
  { value: '08:00', ar: '08:00 ص', en: '8:00 AM' },
];

export const OnboardingWizardModal: React.FC<OnboardingWizardModalProps> = ({
  isOpen,
  activeUser,
  shiftGender = 'female',
  onClose,
  onCompleted,
}) => {
  const { isEn, t } = useLanguage();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Role & Sidebar focus
  const [roleMode, setRoleMode] = useState<WorkspaceRoleMode>('all');

  // Step 2: Morning Shift & Chime preferences
  const [checkInTime24, setCheckInTime24] = useState<string>('07:00');
  const [graceWarnEnabled, setGraceWarnEnabled] = useState<boolean>(true);
  const [audioChimeEnabled, setAudioChimeEnabled] = useState<boolean>(true);

  // Step 3: Smartwatch platform & quick-connect feedback
  const [watchPlatform, setWatchPlatform] = useState<SmartwatchPlatform>('garmin');
  const [watchAlertsEnabled, setWatchAlertsEnabled] = useState<boolean>(true);
  const [isSubscribingPush, setIsSubscribingPush] = useState<boolean>(false);
  const [watchFeedback, setWatchFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prefs = getWorkspacePreferences(activeUser.id, activeUser.jobTitle);
    const watch = getSmartwatchAlertSettings(activeUser.id);
    const siren = getAttendanceSirenSettings(activeUser.id);

    setStep(1);
    setRoleMode(prefs.roleMode);
    setCheckInTime24(watch.checkInTime24 || '07:00');
    setGraceWarnEnabled(watch.checkInGraceWarnEnabled);
    setAudioChimeEnabled(siren.presenceEnabled || siren.checkOutEnabled);
    setWatchPlatform(watch.platform);
    setWatchAlertsEnabled(watch.enabled);
    setWatchFeedback(null);
  }, [isOpen, activeUser.id, activeUser.jobTitle]);

  if (!isOpen) return null;

  const computedDay = calculateFlexibleDeparture(checkInTime24, shiftGender);
  const windowParts = (computedDay.presenceWindowRange24 || '09:01 - 10:00')
    .split('-')
    .map((s) => s.trim());
  const presenceStart24 = windowParts[0] || computedDay.presenceProofTime24 || '09:01';
  const presenceEnd24 = windowParts[1] || '10:00';
  const checkOutTime24 = computedDay.departureTime24 || '13:15';
  const shiftLabel =
    shiftGender === 'female'
      ? t('دوام مرن (إناث)', 'Flexible Shift (Female)')
      : t('دوام مرن (ذكور)', 'Flexible Shift (Male)');

  const persistAllSettings = (markCompleted: boolean) => {
    const currentPrefs = getWorkspacePreferences(activeUser.id, activeUser.jobTitle);
    saveWorkspacePreferences(activeUser.id, {
      ...currentPrefs,
      roleMode,
      onboardingCompleted: markCompleted ? true : currentPrefs.onboardingCompleted,
    });

    const currentWatch = getSmartwatchAlertSettings(activeUser.id);
    saveSmartwatchAlertSettings(activeUser.id, {
      ...currentWatch,
      enabled: watchAlertsEnabled,
      platform: watchPlatform,
      checkInEnabled: true,
      checkInTime24,
      checkInGraceWarnEnabled: graceWarnEnabled,
    });

    const currentSiren = getAttendanceSirenSettings(activeUser.id);
    saveAttendanceSirenSettings(activeUser.id, {
      ...currentSiren,
      presenceEnabled: audioChimeEnabled,
      checkOutEnabled: audioChimeEnabled,
    });
  };

  const handleSkip = () => {
    const currentPrefs = getWorkspacePreferences(activeUser.id, activeUser.jobTitle);
    saveWorkspacePreferences(activeUser.id, {
      ...currentPrefs,
      onboardingCompleted: true,
    });
    onClose();
  };

  const handleFinish = () => {
    persistAllSettings(true);
    onCompleted?.();
    onClose();
  };

  const handleQuickPushSubscribe = async () => {
    setIsSubscribingPush(true);
    setWatchFeedback(null);
    persistAllSettings(false);
    const currentWatch = getSmartwatchAlertSettings(activeUser.id);
    const result = await subscribeSmartwatchWebPush({
      userId: activeUser.id,
      shiftLabel,
      platform: watchPlatform,
      enabled: true,
      checkInEnabled: true,
      checkInTime24,
      checkInGraceWarnEnabled: graceWarnEnabled,
      presenceEnabled: currentWatch.presenceEnabled,
      presenceStart24,
      presenceEnd24,
      presenceLeadMinutes: currentWatch.presenceLeadMinutes,
      checkOutEnabled: currentWatch.checkOutEnabled,
      checkOutTime24,
      checkOutLeadMinutes: currentWatch.checkOutLeadMinutes,
      shortWatchText: currentWatch.shortWatchText,
    });
    setIsSubscribingPush(false);
    if (result.ok) {
      setWatchAlertsEnabled(true);
      setWatchFeedback({
        type: 'success',
        text: t(
          'تم تفعيل وحفظ اشتراك الإشعار السحابي الدائم لساعتك بنجاح!',
          'Cloud background push alerts activated and saved for your smartwatch!'
        ),
      });
    } else {
      setWatchFeedback({
        type: 'error',
        text:
          result.error ||
          t(
            'تعذر تفعيل الإشعار السحابي هنا — يمكنك استخدام مزامنة التقويم (.ics) المباشرة للساعة.',
            'Could not activate Web Push in this view — use direct Calendar (.ics) sync instead.'
          ),
      });
    }
  };

  const handleQuickCalendarTest = () => {
    persistAllSettings(false);
    const watchNameMap: Record<SmartwatchPlatform, string> = {
      garmin: t('قارمن 7', 'Garmin 7'),
      apple_watch: 'Apple Watch',
      wear_os: 'Galaxy / Wear OS',
      huawei_other: t('ساعتك الذكية', 'Smartwatch'),
    };
    const ok = downloadSmartwatchIcsFile({
      mode: 'quick_test',
      shiftLabel,
      watchName: watchNameMap[watchPlatform],
      checkInEnabled: true,
      checkInTime24,
      checkInGraceWarnEnabled: graceWarnEnabled,
      presenceEnabled: true,
      presenceStart24,
      presenceEnd24,
      presenceLeadMinutes: 10,
      checkOutEnabled: true,
      checkOutTime24,
      checkOutLeadMinutes: 10,
    });
    setWatchFeedback(
      ok
        ? {
            type: 'success',
            text: t(
              'تم تجهيز ملف التقويم التجريبي — افتحه واضغط «إضافة» ليصلك تنبيه على الساعة بعد دقيقتين.',
              'Quick-test calendar file ready — open and tap Add to test a watch alert in 2 minutes.'
            ),
          }
        : {
            type: 'error',
            text: t('تعذر إنشاء ملف التقويم التجريبي.', 'Could not generate test calendar file.'),
          }
    );
  };

  const roleCards: Array<{
    id: WorkspaceRoleMode;
    title: string;
    desc: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    {
      id: 'admin_staff',
      title: t('موظف إداري / ديوان', 'Admin & Office Staff'),
      desc: t(
        'يركز القائمة على البصمة المرنة، الإجازات، النشرات، المهام، والخدمات الإدارية.',
        'Focuses sidebar on flexible attendance, leaves, circulars, tasks, and admin services.'
      ),
      icon: Briefcase,
    },
    {
      id: 'teacher',
      title: t('معلم / هيئة تعليمية', 'Teacher / Faculty'),
      desc: t(
        'يُظهر بصمة المعلمين، تحضير الدروس الذكي، الرزنامة الدراسية، والإجازات بوضوح.',
        'Highlights teacher attendance, smart lesson prep, academic calendar, and leaves.'
      ),
      icon: GraduationCap,
    },
    {
      id: 'all',
      title: t('عرض جميع الأقسام', 'Show All Sections'),
      desc: t(
        'يُبقي جميع أقسام الإداريين والمعلمين متاحة في القائمة الجانبية دون تصفية.',
        'Keeps every administrative and teacher module visible in the sidebar.'
      ),
      icon: LayoutGrid,
    },
  ];

  const watchOptions: Array<{
    id: SmartwatchPlatform;
    label: string;
    hint: string;
  }> = [
    {
      id: 'garmin',
      label: t('ساعة قارمن (Garmin Fenix 7 / 8)', 'Garmin (Fenix 7 / 8 / Venu)'),
      hint: t('دعم الإشعار السحابي + مزامنة تقويم Garmin Connect', 'Cloud Push + Garmin Connect Calendar Glance'),
    },
    {
      id: 'apple_watch',
      label: 'Apple Watch',
      hint: t('انعكاس إشعارات iPhone وتقويم Apple', 'iPhone notification mirroring & Apple Calendar'),
    },
    {
      id: 'wear_os',
      label: 'Samsung Galaxy / Wear OS',
      hint: t('إشعارات الخلفية السحابية وتقويم Google', 'Background Cloud Push & Google Calendar'),
    },
    {
      id: 'huawei_other',
      label: t('ساعات أخرى (Huawei / Amazfit)', 'Other Watches (Huawei / Amazfit)'),
      hint: t('إشعارات الهاتف القياسية ومزامنة التقويم', 'Standard phone alerts & Calendar sync'),
    },
  ];

  const PrevIcon = isEn ? ChevronLeft : ChevronRight;
  const NextIcon = isEn ? ChevronRight : ChevronLeft;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in"
      onClick={handleSkip}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-lg shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl theme-brand-bg-soft theme-brand-text flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {t('الإعداد السريع لمساحة عملك', 'Quick Workspace Setup')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t(`الخطوة ${step} من 3 — قابل للتعديل في أي وقت`, `Step ${step} of 3 — editable anytime`)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label={t('تخطي وإغلاق', 'Skip and close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progress Indicator */}
        <div className="px-5 pt-3.5 pb-1 shrink-0">
          <div className="grid grid-cols-3 gap-2">
            {[
              { num: 1 as const, label: t('١. القائمة والدور', '1. Sidebar Role') },
              { num: 2 as const, label: t('٢. موعد البصمة', '2. Shift & Chime') },
              { num: 3 as const, label: t('٣. ساعتك الذكية', '3. Smartwatch') },
            ].map((item) => {
              const active = step === item.num;
              const completed = step > item.num;
              return (
                <button
                  key={item.num}
                  type="button"
                  onClick={() => setStep(item.num)}
                  className="text-start cursor-pointer group"
                >
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      completed || active
                        ? 'theme-brand-btn'
                        : 'bg-slate-200 dark:bg-slate-800 group-hover:bg-slate-300 dark:group-hover:bg-slate-700'
                    }`}
                  />
                  <span
                    className={`block mt-1.5 text-[11px] font-bold truncate ${
                      active
                        ? 'text-slate-900 dark:text-white'
                        : completed
                        ? 'theme-brand-text'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {step === 1 && (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {t('اختر طبيعة عملك لتخصيص القائمة الجانبية', 'Choose your role to tailor the sidebar')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {t(
                    'يمكنك التبديل بين الأوضاع أو تثبيت أقسامك المفضلة بأيقونة الدبوس في أي وقت.',
                    'You can switch views or pin favorite sections from the sidebar anytime.'
                  )}
                </p>
              </div>

              <div className="space-y-2.5">
                {roleCards.map((card) => {
                  const Icon = card.icon;
                  const selected = roleMode === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setRoleMode(card.id)}
                      className={`w-full text-start p-3.5 rounded-2xl border transition-all flex items-start gap-3 cursor-pointer ${
                        selected
                          ? 'border-emerald-500 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-sm'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          selected
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                            {card.title}
                          </span>
                          {selected && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          {card.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {t('ضبط موعد الحضور الصباحي والتنبيهات', 'Configure morning check-in & reminders')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {t(
                    'حدد وقت حضورك المعتاد لحساب نافذة التواجد وموعد الانصراف تلقائياً.',
                    'Set your usual arrival time to calculate presence window and check-out alerts automatically.'
                  )}
                </p>
              </div>

              {/* Check-in time presets + input */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    {t('وقت بصمة الحضور المعتاد', 'Usual Check-In Time')}
                  </span>
                  <input
                    type="time"
                    value={checkInTime24}
                    onChange={(e) => setCheckInTime24(e.target.value || '07:00')}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-slate-800 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {CHECKIN_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setCheckInTime24(preset.value)}
                      className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        checkInTime24 === preset.value
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {isEn ? preset.en : preset.ar}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                  <span>
                    {t('نافذة التواجد:', 'Presence:')}{' '}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {presenceStart24}–{presenceEnd24}
                    </strong>
                  </span>
                  <span>
                    {t('الانصراف:', 'Check-out:')}{' '}
                    <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                      {checkOutTime24}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Toggles */}
              <div className="space-y-2.5">
                <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer">
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">
                      {t('تحذير قبل انتهاء السماح الصباحي (08:20 ص)', 'Morning grace warning (8:20 AM)')}
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {t('تذكير قبل 10 دقائق من نهاية فترة السماح 08:30 ص', 'Reminds 10 minutes before 8:30 AM cutoff')}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={graceWarnEnabled}
                    onChange={(e) => setGraceWarnEnabled(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="block text-xs font-bold text-slate-900 dark:text-white">
                        {t('تفعيل النغمة الصوتية للتواجد والانصراف', 'Enable audio attendance chimes')}
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {t('تنبيه صوتي هادئ داخل التطبيق عند حلول موعد البصمة', 'Gentle in-app chime when presence or check-out starts')}
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={audioChimeEnabled}
                    onChange={(e) => setAudioChimeEnabled(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
                  />
                </label>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Watch className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('ربط ساعتك الذكية بالتنبيهات', 'Connect Your Smartwatch')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {t(
                    'اختر نوع ساعتك ثم فعّل الإشعار السحابي الدائم أو أرسل تذكير تقويم تجريبي مباشر.',
                    'Choose your watch, then activate persistent Cloud Push or send a 2-min test calendar alert.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {watchOptions.map((opt) => {
                  const selected = watchPlatform === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setWatchPlatform(opt.id)}
                      className={`text-start p-3 rounded-2xl border transition-all cursor-pointer ${
                        selected
                          ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {opt.label}
                        </span>
                        {selected && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                        {opt.hint}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
                <p className="text-[11.5px] font-bold text-slate-700 dark:text-slate-200">
                  {t('اختبار وتفعيل فوري (اختياري):', 'Instant Activation & Test (Optional):')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isSubscribingPush}
                    onClick={() => void handleQuickPushSubscribe()}
                    className="flex-1 min-w-[160px] flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    {isSubscribingPush ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <BellRing className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{t('تفعيل الإشعار السحابي', 'Enable Cloud Push')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleQuickCalendarTest}
                    className="flex-1 min-w-[160px] flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{t('تجربة تقويم الساعة (.ics)', 'Test Watch Calendar (.ics)')}</span>
                  </button>
                </div>

                {watchFeedback && (
                  <div
                    className={`flex items-start gap-2 p-2.5 rounded-xl text-[11.5px] font-semibold ${
                      watchFeedback.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                        : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                    }`}
                  >
                    {watchFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{watchFeedback.text}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSkip}
            className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {t('تخطي الآن', 'Skip for now')}
          </button>

          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <PrevIcon className="w-3.5 h-3.5" />
                <span>{t('السابق', 'Back')}</span>
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="flex items-center gap-1 px-4 py-2 rounded-xl theme-brand-btn text-xs font-extrabold cursor-pointer"
              >
                <span>{t('التالي', 'Next')}</span>
                <NextIcon className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t('حفظ والبدء', 'Save & Start')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
