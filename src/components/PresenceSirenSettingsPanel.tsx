/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Volume2,
  VolumeX,
  Play,
  Square,
  X,
  Clock,
  CheckCircle2,
  Check,
} from 'lucide-react';
import {
  PresenceSirenSettings,
  PresenceSirenSoundStyle,
  PresenceSirenTriggerMode,
  PresenceSirenScope,
  getPresenceSirenSettings,
  savePresenceSirenSettings,
  clearFiredSirenTriggersToday,
  computePresenceSirenTriggers,
  presenceSirenEngine,
  PRESENCE_SIREN_SETTINGS_UPDATED_EVENT,
} from '../utils/presenceSirenAlert.ts';
import { formatTimeHHMM12Ar } from '../utils/flexibleWorkHours.ts';

interface PresenceSirenSettingsPanelProps {
  userId: string;
  windowStart24: string;
  windowEnd24: string;
  contextLabel: string;
  isExemptToday?: boolean;
  isAlreadyRecordedToday?: boolean;
  onClose: () => void;
  onNotify?: (message: string, tone: 'success' | 'warning') => void;
}

const TRIGGER_MODE_OPTIONS: Array<{
  id: PresenceSirenTriggerMode;
  label: string;
  hint: string;
}> = [
  {
    id: 'open_and_before_close',
    label: 'عند الفتح وقبل الإغلاق',
    hint: 'تنبيه أول عند بدء النافذة + تذكير عاجل قبل إغلاقها',
  },
  {
    id: 'at_open',
    label: 'عند فتح النافذة فقط',
    hint: 'تنطلق الصفارة فور فتح نافذة التواجد (+2:01)',
  },
  {
    id: 'before_open',
    label: 'قبل فتح النافذة',
    hint: 'تنبيه استباقي قبل بدء النافذة بالدقائق المختارة',
  },
  {
    id: 'before_close',
    label: 'قبل إغلاق النافذة',
    hint: 'تنبيه عاجل قبل نهاية نافذة التواجد بالدقائق المختارة',
  },
  {
    id: 'custom_time',
    label: 'وقت محدد يدوياً',
    hint: 'اختر الساعة والدقيقة المحددة لانطلاق الصفارة',
  },
];

const SOUND_STYLE_OPTIONS: Array<{
  id: PresenceSirenSoundStyle;
  label: string;
  hint: string;
}> = [
  {
    id: 'police_siren',
    label: 'صفارة الشرطة',
    hint: 'صوت دورية الشرطة السريع والمتلاحق عالي الوضوح',
  },
  {
    id: 'classic_siren',
    label: 'صفارة إنذار تصاعدية',
    hint: 'صوت طوارئ كلاسيكي متصاعد وهابط واضح جداً',
  },
  {
    id: 'dual_tone',
    label: 'صفارة طوارئ ثنائية',
    hint: 'نغمتان متبادلتان سريعتان بنمط سيارات الطوارئ',
  },
  {
    id: 'urgent_pulse',
    label: 'صفارة إنذار نبضية',
    hint: '3 نبضات حادة متتابعة للتنبيه الفوري',
  },
  {
    id: 'fire_bell',
    label: 'جرس إنذار سريع متكرر',
    hint: 'رنين جرس تنبيه معدني متلاحق عالي الوضوح',
  },
  {
    id: 'air_horn',
    label: 'صفارة تنبيه قوية عميقة',
    hint: 'نفير تنبيه جهوري متقطع واضح في الأماكن المزدحمة',
  },
];

const SCOPE_OPTIONS: Array<{ id: PresenceSirenScope; label: string }> = [
  { id: 'auto', label: 'تلقائي (حسب آخر حضور)' },
  { id: 'hq', label: 'الديوان والمناطق' },
  { id: 'teacher', label: 'المعلمون والدوام المرن' },
];

export const PresenceSirenSettingsPanel: React.FC<PresenceSirenSettingsPanelProps> = ({
  userId,
  windowStart24,
  windowEnd24,
  contextLabel,
  isExemptToday = false,
  isAlreadyRecordedToday = false,
  onClose,
  onNotify,
}) => {
  const [settings, setSettings] = useState<PresenceSirenSettings>(() =>
    getPresenceSirenSettings(userId)
  );
  const [playback, setPlayback] = useState(() => presenceSirenEngine.getState());

  useEffect(() => {
    setSettings(getPresenceSirenSettings(userId));
    const onSettingsEvent = () => setSettings(getPresenceSirenSettings(userId));
    window.addEventListener(PRESENCE_SIREN_SETTINGS_UPDATED_EVENT, onSettingsEvent);
    const unsubAudio = presenceSirenEngine.subscribe(setPlayback);
    return () => {
      window.removeEventListener(PRESENCE_SIREN_SETTINGS_UPDATED_EVENT, onSettingsEvent);
      unsubAudio();
    };
  }, [userId]);

  const updateSettings = (patch: Partial<PresenceSirenSettings>, resetTodayFired = false) => {
    const next: PresenceSirenSettings = { ...settings, ...patch };
    setSettings(next);
    savePresenceSirenSettings(userId, next);
    if (resetTodayFired) {
      clearFiredSirenTriggersToday(userId);
    }
    if (playback.playing && typeof patch.volume === 'number') {
      presenceSirenEngine.setVolume(next.volume);
    }
  };

  const handleToggleTestSiren = () => {
    presenceSirenEngine.unlockAudio();
    if (playback.playing) {
      presenceSirenEngine.stop();
    } else {
      const ok = presenceSirenEngine.start(settings.sirenStyle, settings.volume, 'test');
      if (!ok) {
        onNotify?.('تعذر تشغيل الصوت في المتصفح الحالي.', 'warning');
      }
    }
  };

  // Audition a siren tone WITHOUT changing or saving the selected siren yet
  const handlePreviewTone = (style: PresenceSirenSoundStyle) => {
    presenceSirenEngine.unlockAudio();
    if (playback.playing && playback.style === style) {
      presenceSirenEngine.stop();
      return;
    }
    const ok = presenceSirenEngine.start(style, settings.volume, 'test');
    if (!ok) {
      onNotify?.('تعذر تشغيل الصوت في المتصفح الحالي.', 'warning');
    }
  };

  // Confirm and save the chosen siren tone after listening
  const handleChooseTone = (style: PresenceSirenSoundStyle, label: string) => {
    updateSettings({ sirenStyle: style });
    if (playback.playing && playback.mode === 'test') {
      presenceSirenEngine.stop();
    }
    onNotify?.(`تم اعتماد «${label}» كصفارة إنذار بصمة التواجد ✓`, 'success');
  };

  const scheduledTriggers = useMemo(
    () => computePresenceSirenTriggers(settings, windowStart24, windowEnd24),
    [settings, windowStart24, windowEnd24]
  );

  const needsOffsetSelector =
    settings.triggerMode === 'before_open' ||
    settings.triggerMode === 'before_close' ||
    settings.triggerMode === 'open_and_before_close';

  return (
    <section
      aria-label="إعدادات صفارة إنذار بصمة التواجد"
      className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3.5 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
            <BellRing className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              إعدادات صفارة إنذار بصمة التواجد
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {contextLabel} · نافذة اليوم{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                {formatTimeHHMM12Ar(windowStart24)} – {formatTimeHHMM12Ar(windowEnd24)}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleTestSiren}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              playback.playing
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'border border-rose-200 dark:border-rose-800/80 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300'
            }`}
          >
            {playback.playing ? (
              <>
                <Square className="w-3.5 h-3.5 shrink-0" />
                <span>إيقاف التجربة</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span>تجربة صفارة الإنذار</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (playback.playing && playback.mode === 'test') {
                presenceSirenEngine.stop();
              }
              onClose();
            }}
            aria-label="إغلاق إعدادات الصفارة"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 sm:p-6 space-y-5">
        {/* Enable Toggle + Live Computed Schedule Preview */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => {
                presenceSirenEngine.unlockAudio();
                updateSettings({ enabled: e.target.checked }, true);
                onNotify?.(
                  e.target.checked
                    ? 'تم تفعيل صفارة إنذار بصمة التواجد عبر جميع تبويبات التطبيق ✓'
                    : 'تم إيقاف التنبيه الصوتي لبصمة التواجد.',
                  e.target.checked ? 'success' : 'warning'
                );
              }}
              className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
            />
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                تفعيل صفارة الإنذار المتواصلة تلقائياً
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                تعمل في جميع تبويبات التطبيق ولا تتوقف إلا بالإيقاف أو تسجيل بصمة التواجد
              </div>
            </div>
          </label>

          <div className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs shrink-0">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Clock className="w-3 h-3 shrink-0" />
              <span>موعد انطلاق الصفارة اليوم</span>
            </div>
            <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-white mt-0.5">
              {!settings.enabled ? (
                <span className="font-sans text-slate-500">متوقفة</span>
              ) : isExemptToday ? (
                <span className="font-sans text-emerald-700 dark:text-emerald-400">
                  معفي اليوم — لن تنطلق ✓
                </span>
              ) : isAlreadyRecordedToday ? (
                <span className="font-sans text-emerald-700 dark:text-emerald-400">
                  تم توثيق التواجد اليوم ✓
                </span>
              ) : (
                scheduledTriggers.map((t) => t.time12Ar).join('  ·  ')
              )}
            </div>
          </div>
        </div>

        {/* Trigger Timing Mode */}
        <div className="space-y-2.5">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
            توقيت انطلاق صفارة الإنذار
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {TRIGGER_MODE_OPTIONS.map((opt) => {
              const isSelected = settings.triggerMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateSettings({ triggerMode: opt.id }, true)}
                  className={`p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold">{opt.label}</span>
                    {isSelected && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                    {opt.hint}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Offset Minutes OR Custom Time Input */}
          <div className="pt-1 flex flex-wrap items-center gap-3">
            {needsOffsetSelector && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  مهلة التنبيه المسبق:
                </span>
                <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  {([5, 10, 15] as const).map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => updateSettings({ offsetMinutes: mins }, true)}
                      className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-mono tabular-nums font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        settings.offsetMinutes === mins
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {mins} دقائق
                    </button>
                  ))}
                </div>
              </div>
            )}

            {settings.triggerMode === 'custom_time' && (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="siren-custom-time"
                  className="text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  الوقت المحدد لانطلاق الصفارة:
                </label>
                <input
                  id="siren-custom-time"
                  type="time"
                  value={settings.customTime24}
                  onChange={(e) => {
                    if (/^\d{2}:\d{2}$/.test(e.target.value)) {
                      updateSettings({ customTime24: e.target.value }, true);
                    }
                  }}
                  className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            )}
          </div>
        </div>

        {/* Siren Tone Picker: Listen First, Then Choose */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                نوع صفارة الإنذار (استمع أولاً ثم اختر)
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                اضغط «استماع» لمعاينة أي صفارة دون تغيير اختيارك الحالي، ثم اضغط «اختيار» لاعتمادها.
              </span>
            </div>
            {playback.playing && playback.mode === 'test' && (
              <button
                type="button"
                onClick={() => presenceSirenEngine.stop()}
                className="min-h-[30px] px-2.5 py-1 rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Square className="w-3 h-3 shrink-0" />
                <span>إيقاف المعاينة</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {SOUND_STYLE_OPTIONS.map((item) => {
              const isSelected = settings.sirenStyle === item.id;
              const isPreviewing = playback.playing && playback.style === item.id;
              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                    isPreviewing
                      ? 'border-amber-400 dark:border-amber-600 bg-amber-50/70 dark:bg-amber-950/30'
                      : isSelected
                      ? 'border-emerald-400 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/25'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {item.label}
                      </span>
                      {isPreviewing && (
                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
                          · جاري التشغيل
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {item.hint}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePreviewTone(item.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isPreviewing
                          ? 'border-rose-500 bg-rose-600 hover:bg-rose-700 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-amber-400 dark:hover:border-amber-600 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {isPreviewing ? (
                        <>
                          <Square className="w-3 h-3 shrink-0" />
                          <span>إيقاف</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 shrink-0" />
                          <span>استماع</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isSelected}
                      onClick={() => handleChooseTone(item.id, item.label)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'border border-emerald-400 dark:border-emerald-700 bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 cursor-default'
                          : 'bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white cursor-pointer'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>مختارة</span>
                        </>
                      ) : (
                        <span>اختيار</span>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Volume + Scope */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Volume Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200">مستوى الصوت</span>
              <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex items-center gap-2.5">
              {settings.volume <= 0.35 ? (
                <VolumeX className="w-4 h-4 text-slate-500 shrink-0" />
              ) : (
                <Volume2 className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              )}
              <input
                type="range"
                min={30}
                max={100}
                step={5}
                aria-label="مستوى صوت صفارة الإنذار"
                value={Math.round(settings.volume * 100)}
                onChange={(e) => updateSettings({ volume: Number(e.target.value) / 100 })}
                className="w-full accent-rose-600 cursor-pointer"
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              يمكنك تعديل مستوى الصوت أثناء الاستماع لسماع الفرق مباشرة قبل الاعتماد.
            </p>
          </div>

          {/* Target Shift Scope */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
              مصدر المراقبة بالخلفية
            </span>
            <div className="flex flex-col gap-1.5">
              {SCOPE_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => updateSettings({ targetScope: item.id }, true)}
                  className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-right text-xs font-semibold transition-colors cursor-pointer ${
                    settings.targetScope === item.id
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
