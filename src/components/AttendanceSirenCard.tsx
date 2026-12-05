/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Bell, BellOff, Volume2, Square, Clock, LogOut } from 'lucide-react';
import {
  AttendanceSirenLeadMinutes,
  AttendanceSirenSettings,
  AttendanceSirenTone,
  ATTENDANCE_SIREN_UPDATED_EVENT,
  SIREN_LEAD_OPTIONS,
  SIREN_TONE_OPTIONS,
  attendanceSirenEngine,
  clearFiredSirenKeysForKindToday,
  computeSirenTriggerTime,
  getAttendanceSirenSettings,
  saveAttendanceSirenSettings,
} from '../utils/attendanceSiren.ts';
import { formatTimeHHMM12Ar } from '../utils/flexibleWorkHours.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';

interface AttendanceSirenCardProps {
  userId: string;
  presenceWindowStart24: string;
  presenceWindowEnd24: string;
  isPresenceRecordedToday: boolean;
  isPresenceExemptToday: boolean;
  departureTime24: string;
  isCheckOutRecordedToday: boolean;
  onNotify?: (message: string, tone: 'success' | 'warning') => void;
}

export const AttendanceSirenCard: React.FC<AttendanceSirenCardProps> = ({
  userId,
  presenceWindowStart24,
  presenceWindowEnd24,
  isPresenceRecordedToday,
  isPresenceExemptToday,
  departureTime24,
  isCheckOutRecordedToday,
  onNotify,
}) => {
  const { isEn, t } = useLanguage();
  const [settings, setSettings] = useState<AttendanceSirenSettings>(() =>
    getAttendanceSirenSettings(userId)
  );
  const [playback, setPlayback] = useState(() => attendanceSirenEngine.getState());

  useEffect(() => {
    setSettings(getAttendanceSirenSettings(userId));
    const onSettingsSync = () => setSettings(getAttendanceSirenSettings(userId));
    window.addEventListener(ATTENDANCE_SIREN_UPDATED_EVENT, onSettingsSync);
    const unsubAudio = attendanceSirenEngine.subscribe(setPlayback);
    return () => {
      window.removeEventListener(ATTENDANCE_SIREN_UPDATED_EVENT, onSettingsSync);
      unsubAudio();
    };
  }, [userId]);

  const presenceTrigger = useMemo(
    () => computeSirenTriggerTime(presenceWindowStart24, settings.presenceLeadMinutes, 6 * 60),
    [presenceWindowStart24, settings.presenceLeadMinutes]
  );

  const checkOutTrigger = useMemo(
    () => computeSirenTriggerTime(departureTime24, settings.checkOutLeadMinutes, 9 * 60),
    [departureTime24, settings.checkOutLeadMinutes]
  );

  const anyEnabled = settings.presenceEnabled || settings.checkOutEnabled;

  const commitSettings = (
    patch: Partial<AttendanceSirenSettings>,
    resetKind?: 'presence' | 'checkout'
  ) => {
    const next = saveAttendanceSirenSettings(userId, { ...settings, ...patch });
    setSettings(next);
    if (resetKind) {
      clearFiredSirenKeysForKindToday(userId, resetKind);
    }
  };

  const knobClass = (checked: boolean) =>
    isEn
      ? checked
        ? 'translate-x-6'
        : 'translate-x-1'
      : checked
        ? '-translate-x-6'
        : '-translate-x-1';

  const handleMasterToggle = () => {
    attendanceSirenEngine.unlockAudio();
    if (anyEnabled) {
      attendanceSirenEngine.stop();
      commitSettings({ presenceEnabled: false, checkOutEnabled: false });
      onNotify?.(
        t(
          'تم تعطيل التنبيهات الصوتية لبصمة التواجد والانصراف.',
          'Audio alerts for presence and departure have been disabled.'
        ),
        'warning'
      );
    } else {
      commitSettings({ presenceEnabled: true, checkOutEnabled: true });
      clearFiredSirenKeysForKindToday(userId, 'presence');
      clearFiredSirenKeysForKindToday(userId, 'checkout');
      onNotify?.(
        t(
          'تم تفعيل التنبيهات الصوتية لبصمة التواجد والانصراف.',
          'Audio alerts for presence and departure have been enabled.'
        ),
        'success'
      );
    }
  };

  const handleTogglePresence = () => {
    attendanceSirenEngine.unlockAudio();
    const nextEnabled = !settings.presenceEnabled;
    if (!nextEnabled && playback.playing && playback.kind === 'presence') {
      attendanceSirenEngine.stop();
    }
    commitSettings({ presenceEnabled: nextEnabled }, nextEnabled ? 'presence' : undefined);
    onNotify?.(
      nextEnabled
        ? t(
            `تم تفعيل تنبيه بصمة التواجد (${presenceTrigger.time12Ar}).`,
            `Presence audio alert enabled (${presenceTrigger.time12Ar}).`
          )
        : t('تم تعطيل تنبيه بصمة التواجد.', 'Presence audio alert disabled.'),
      nextEnabled ? 'success' : 'warning'
    );
  };

  const handleToggleCheckOut = () => {
    attendanceSirenEngine.unlockAudio();
    const nextEnabled = !settings.checkOutEnabled;
    if (!nextEnabled && playback.playing && playback.kind === 'checkout') {
      attendanceSirenEngine.stop();
    }
    commitSettings({ checkOutEnabled: nextEnabled }, nextEnabled ? 'checkout' : undefined);
    onNotify?.(
      nextEnabled
        ? t(
            `تم تفعيل تنبيه بصمة الانصراف (${checkOutTrigger.time12Ar}).`,
            `Check-out audio alert enabled (${checkOutTrigger.time12Ar}).`
          )
        : t('تم تعطيل تنبيه بصمة الانصراف.', 'Check-out audio alert disabled.'),
      nextEnabled ? 'success' : 'warning'
    );
  };

  const handleTestTone = (kind: 'presence' | 'checkout') => {
    attendanceSirenEngine.unlockAudio();
    if (playback.playing && playback.kind === kind) {
      attendanceSirenEngine.stop();
      return;
    }
    const tone = kind === 'presence' ? settings.presenceTone : settings.checkOutTone;
    const ok = attendanceSirenEngine.start(tone, settings.volume, 'test', kind);
    if (!ok) {
      onNotify?.(
        t(
          'تعذّر تشغيل الصوت في المتصفح الحالي — تأكد من رفع مستوى الصوت.',
          'Could not play sound in this browser — verify device volume.'
        ),
        'warning'
      );
    }
  };

  const formatLeadLabel = (val: number, arLabel: string) => {
    if (!isEn) return arLabel;
    return val === 0 ? 'On time' : `${val}m early`;
  };

  return (
    <section
      aria-label={t(
        'التنبيهات الصوتية لبصمة التواجد والانصراف',
        'Audio Alerts for Presence & Check-Out'
      )}
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Header Row with Master Enable/Disable Switch */}
      <div className="px-4 py-3.5 sm:px-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {anyEnabled ? (
              <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <BellOff className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
            )}
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
              {t(
                'التنبيهات الصوتية لبصمة التواجد والانصراف',
                'Audio Alerts for Presence & Departure'
              )}
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
            <span
              className={
                anyEnabled
                  ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                  : 'font-medium text-slate-500 dark:text-slate-400'
              }
            >
              {anyEnabled ? t('مفعّلة', 'Enabled') : t('معطّلة', 'Disabled')}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t(
                'نغمات مهنية هادئة تتوقف تلقائياً فور تسجيل البصمة',
                'Calm professional chimes that silence automatically once logged'
              )}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {playback.playing && (
            <button
              type="button"
              onClick={() => attendanceSirenEngine.stop()}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Square className="w-3 h-3 fill-current shrink-0" />
              <span>{t('إيقاف الصوت', 'Stop Audio')}</span>
            </button>
          )}

          <button
            type="button"
            role="switch"
            aria-checked={anyEnabled}
            onClick={handleMasterToggle}
            className="min-h-[40px] flex items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 rounded-lg px-1"
          >
            <span>
              {anyEnabled ? t('تعطيل الكل', 'Disable All') : t('تفعيل الكل', 'Enable All')}
            </span>
            <span
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-150 ${
                anyEnabled
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${knobClass(
                  anyEnabled
                )}`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Two-Column Independent Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-slate-800">
        {/* 1) Presence Proof Alert Tone */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t('تنبيه بصمة التواجد', 'Presence Window Alert')}
                </h4>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>
                  {t('النافذة:', 'Window:')} {formatTimeHHMM12Ar(presenceWindowStart24)} –{' '}
                  {formatTimeHHMM12Ar(presenceWindowEnd24)}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    isPresenceExemptToday || isPresenceRecordedToday
                      ? 'font-sans font-semibold text-emerald-700 dark:text-emerald-400'
                      : settings.presenceEnabled
                        ? 'font-semibold text-amber-700 dark:text-amber-400'
                        : 'font-sans text-slate-500 dark:text-slate-400'
                  }
                >
                  {isPresenceExemptToday
                    ? t('غير ملزم', 'Exempt')
                    : isPresenceRecordedToday
                      ? t('موثق', 'Logged')
                      : settings.presenceEnabled
                        ? t(`التنبيه ${presenceTrigger.time12Ar}`, `At ${presenceTrigger.time12Ar}`)
                        : t('معطّل', 'Off')}
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.presenceEnabled}
              aria-label={t('تفعيل أو تعطيل تنبيه بصمة التواجد', 'Toggle presence alert')}
              onClick={handleTogglePresence}
              className="min-h-[40px] flex items-center gap-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 rounded-lg px-1"
            >
              <span
                className={
                  settings.presenceEnabled
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }
              >
                {settings.presenceEnabled ? t('مفعّل', 'On') : t('معطّل', 'Off')}
              </span>
              <span
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-150 ${
                  settings.presenceEnabled
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${knobClass(
                    settings.presenceEnabled
                  )}`}
                />
              </span>
            </button>
          </div>

          <div
            className={`space-y-3 transition-opacity duration-150 ${
              settings.presenceEnabled ? 'opacity-100' : 'opacity-60'
            }`}
          >
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                {t('موعد التنبيه', 'Alert Timing')}
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                {SIREN_LEAD_OPTIONS.map((opt) => {
                  const active = settings.presenceLeadMinutes === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        commitSettings(
                          { presenceLeadMinutes: opt.value as AttendanceSirenLeadMinutes },
                          'presence'
                        )
                      }
                      className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {formatLeadLabel(opt.value, opt.label)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label={t('اختيار نغمة تنبيه التواجد', 'Choose presence alert tone')}
                value={settings.presenceTone}
                onChange={(e) =>
                  commitSettings({ presenceTone: e.target.value as AttendanceSirenTone })
                }
                className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              >
                {SIREN_TONE_OPTIONS.map((tone) => (
                  <option key={tone.id} value={tone.id}>
                    {tone.label} — {tone.desc}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => handleTestTone('presence')}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  playback.playing && playback.kind === 'presence'
                    ? 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                {playback.playing && playback.kind === 'presence' ? (
                  <>
                    <Square className="w-3 h-3 fill-current shrink-0" />
                    <span>{t('إيقاف', 'Stop')}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('تجربة', 'Test')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* 2) Check-Out Alert Tone */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <LogOut className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t('تنبيه بصمة الانصراف', 'Departure Alert')}
                </h4>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>
                  {t('الانصراف:', 'Departure:')} {formatTimeHHMM12Ar(departureTime24)}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    isCheckOutRecordedToday
                      ? 'font-sans font-semibold text-emerald-700 dark:text-emerald-400'
                      : settings.checkOutEnabled
                        ? 'font-semibold text-rose-700 dark:text-rose-400'
                        : 'font-sans text-slate-500 dark:text-slate-400'
                  }
                >
                  {isCheckOutRecordedToday
                    ? t('تم التسجيل', 'Logged')
                    : settings.checkOutEnabled
                      ? t(`التنبيه ${checkOutTrigger.time12Ar}`, `At ${checkOutTrigger.time12Ar}`)
                      : t('معطّل', 'Off')}
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.checkOutEnabled}
              aria-label={t('تفعيل أو تعطيل تنبيه بصمة الانصراف', 'Toggle departure alert')}
              onClick={handleToggleCheckOut}
              className="min-h-[40px] flex items-center gap-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 rounded-lg px-1"
            >
              <span
                className={
                  settings.checkOutEnabled
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }
              >
                {settings.checkOutEnabled ? t('مفعّل', 'On') : t('معطّل', 'Off')}
              </span>
              <span
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-150 ${
                  settings.checkOutEnabled
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${knobClass(
                    settings.checkOutEnabled
                  )}`}
                />
              </span>
            </button>
          </div>

          <div
            className={`space-y-3 transition-opacity duration-150 ${
              settings.checkOutEnabled ? 'opacity-100' : 'opacity-60'
            }`}
          >
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                {t('موعد التنبيه', 'Alert Timing')}
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                {SIREN_LEAD_OPTIONS.map((opt) => {
                  const active = settings.checkOutLeadMinutes === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        commitSettings(
                          { checkOutLeadMinutes: opt.value as AttendanceSirenLeadMinutes },
                          'checkout'
                        )
                      }
                      className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {formatLeadLabel(opt.value, opt.label)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label={t('اختيار نغمة تنبيه الانصراف', 'Choose departure alert tone')}
                value={settings.checkOutTone}
                onChange={(e) =>
                  commitSettings({ checkOutTone: e.target.value as AttendanceSirenTone })
                }
                className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              >
                {SIREN_TONE_OPTIONS.map((tone) => (
                  <option key={tone.id} value={tone.id}>
                    {tone.label} — {tone.desc}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => handleTestTone('checkout')}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  playback.playing && playback.kind === 'checkout'
                    ? 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                {playback.playing && playback.kind === 'checkout' ? (
                  <>
                    <Square className="w-3 h-3 fill-current shrink-0" />
                    <span>{t('إيقاف', 'Stop')}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('تجربة', 'Test')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Volume Control Footer */}
      <div className="px-4 py-3 sm:px-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-3 flex-1 min-w-[200px] max-w-sm">
          <Volume2 className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {t('مستوى الصوت', 'Volume')}
          </span>
          <input
            type="range"
            min={20}
            max={100}
            step={5}
            value={Math.round(settings.volume * 100)}
            onChange={(e) => commitSettings({ volume: Number(e.target.value) / 100 })}
            className="flex-1 accent-emerald-600 cursor-pointer"
          />
          <span className="text-xs font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200 w-9 text-end">
            {Math.round(settings.volume * 100)}%
          </span>
        </label>

        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {t(
            'التجربة تتوقف تلقائياً بعد 4 ثوانٍ · والتنبيه يتوقف فور تسجيل البصمة',
            'Test stops automatically after 4s · alerts silence once logged'
          )}
        </span>
      </div>
    </section>
  );
};
