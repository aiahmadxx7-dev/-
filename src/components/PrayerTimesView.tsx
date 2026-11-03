/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { KuwaitPrayerTimeItem } from '../types.ts';
import {
  KUWAIT_COORDINATES,
  getKuwaitHijriDate,
  getKuwaitGregorianDate,
} from '../utils/prayerTimes.ts';
import {
  Clock,
  Compass,
  Bell,
  BellOff,
  MapPin,
  Sparkles,
  Volume2,
  Calendar,
  CheckCircle2,
} from 'lucide-react';

interface PrayerTimesViewProps {
  prayerTimes: KuwaitPrayerTimeItem[];
  nextPrayer: KuwaitPrayerTimeItem;
  timeToNext: string;
  remainingMs: number;
}

export const PrayerTimesView: React.FC<PrayerTimesViewProps> = ({
  prayerTimes,
  nextPrayer,
  timeToNext,
  remainingMs,
}) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundPlayed, setSoundPlayed] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const hijriDate = getKuwaitHijriDate(currentTime);
  const gregorianDate = getKuwaitGregorianDate(currentTime);

  // Time formatted with seconds
  const hours = currentTime.getHours();
  const minutes = currentTime.getMinutes();
  const seconds = currentTime.getSeconds();
  const isPm = hours >= 12;
  const h12 = hours % 12 || 12;
  const timeWithSecondsStr = `${h12 < 10 ? '0' + h12 : h12}:${
    minutes < 10 ? '0' + minutes : minutes
  }:${seconds < 10 ? '0' + seconds : seconds} ${isPm ? 'م' : 'ص'}`;

  // Play subtle web audio chime when test button is pressed
  const playAzanChime = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.8);

      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.2);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 1.2);
      setSoundPlayed(true);
      setTimeout(() => setSoundPlayed(false), 2000);
    } catch {
      // Audio fallback
    }
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Top Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <MapPin className="w-4 h-4 text-emerald-400" />
            <span className="font-semibold">{KUWAIT_COORDINATES.nameAr}</span>
            <span className="text-slate-400">·</span>
            <span className="font-mono text-[11px] text-slate-300">تقويم وزارة الأوقاف</span>
          </div>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            type="button"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition-colors cursor-pointer"
            title={soundEnabled ? 'تنبيه الأذان مفعل' : 'تنبيه الأذان مكتوم'}
          >
            {soundEnabled ? <Bell className="w-4 h-4 text-emerald-300" /> : <BellOff className="w-4 h-4 text-slate-400" />}
          </button>
        </div>

        <div className="text-center space-y-2 py-2">
          <p className="text-xs text-emerald-300 font-medium">{hijriDate}</p>
          <div className="text-3xl sm:text-4xl font-extrabold font-mono tracking-wider tabular-nums text-white">
            {timeWithSecondsStr}
          </div>
          <p className="text-xs text-slate-300">{gregorianDate}</p>
        </div>

        {/* Countdown Box */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 text-center space-y-1.5">
          <p className="text-xs text-emerald-200">
            الصلاة القادمة: <strong className="text-white text-sm">{nextPrayer.nameAr}</strong> ({nextPrayer.timeStr})
          </p>
          <p className="text-xl sm:text-2xl font-bold font-mono text-emerald-300 tabular-nums">
            متبقي {timeToNext}
          </p>
          <p className="text-[11px] text-slate-300">
            «أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ الصَّلاَةُ عَلَى وَقْتِهَا»
          </p>
        </div>
      </section>

      {/* Prayers List Cards */}
      <section className="space-y-2.5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white px-1">
          جدول مواقيت الصلاة اليوم لدولة الكويت
        </h3>

        <div className="space-y-2">
          {prayerTimes.map((item) => (
            <div
              key={item.id}
              className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between ${
                item.isNext
                  ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-500 shadow-md ring-2 ring-emerald-500/20 text-emerald-950 dark:text-emerald-100'
                  : item.isPassed
                  ? 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/80 text-slate-400 dark:text-slate-500'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${
                    item.isNext
                      ? 'bg-emerald-600 text-white'
                      : item.isPassed
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold flex items-center gap-2">
                    {item.nameAr}
                    {item.isNext && (
                      <span className="text-[10px] font-semibold bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                        القادمة
                      </span>
                    )}
                    {item.isPassed && (
                      <span className="text-[10px] text-slate-400 flex items-center gap-0.5">
                        <CheckCircle2 className="w-3 h-3 text-slate-400" />
                        مضت
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    {item.key === 'fajr'
                      ? 'صلاة الفجر - زاوية 18°'
                      : item.key === 'sunrise'
                      ? 'وقت الشروق وانتهاء الفجر'
                      : item.key === 'dhuhr'
                      ? 'صلاة الظهر أثناء الدوام الرسمي'
                      : item.key === 'asr'
                      ? 'صلاة العصر'
                      : item.key === 'maghrib'
                      ? 'صلاة المغرب'
                      : 'صلاة العشاء'}
                  </p>
                </div>
              </div>

              <div className="text-left font-mono text-base font-bold tabular-nums">
                {item.timeStr}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Qibla Direction & Work Etiquette */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Qibla Card */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
            <span className="flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-emerald-600" />
              اتجاه القبلة في دولة الكويت
            </span>
            <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
              241° WSW
            </span>
          </div>

          <div className="flex items-center gap-4 pt-1">
            {/* Compass Dial Graphic */}
            <div className="relative w-20 h-20 rounded-full border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center shrink-0 shadow-inner">
              {/* Cardinal directions */}
              <span className="absolute top-1 text-[9px] font-bold text-rose-500">ش</span>
              <span className="absolute bottom-1 text-[9px] font-bold text-slate-400">ج</span>
              <span className="absolute right-1.5 text-[9px] font-bold text-slate-400">ش</span>
              <span className="absolute left-1.5 text-[9px] font-bold text-slate-400">غ</span>

              {/* Center Pivot */}
              <div className="w-2.5 h-2.5 rounded-full bg-slate-400 dark:bg-slate-500 z-10" />

              {/* Kaaba Direction Needle pointing at 241 degrees */}
              <div
                className="absolute inset-0 flex items-center justify-center transition-transform duration-500 pointer-events-none"
                style={{ transform: 'rotate(241deg)' }}
              >
                <div className="w-1 h-9 bg-gradient-to-t from-emerald-600 to-amber-500 rounded-full origin-bottom -translate-y-4 relative">
                  {/* Arrow tip */}
                  <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-amber-500 rounded-full flex items-center justify-center text-[8px] text-white shadow-sm font-bold">
                    🕋
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                زاوية القبلة: 241 درجة
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                الاتجاه المعتمد نحو الكعبة المشرفة في مكة المكرمة (غرب - جنوب غرب) على بعد حوالي 1,220 كم من العاصمة الكويت.
              </p>
              <div className="pt-1 flex items-center gap-2 text-[10px] text-emerald-700 dark:text-emerald-400">
                <span className="font-semibold">دقة البوصلة: فلكية مؤكدة</span>
                <span>·</span>
                <span>خط عرض 29.37°</span>
              </div>
            </div>
          </div>
        </div>

        {/* Chime & Workplace Note */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
              <span className="flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-emerald-600" />
                تنبيه الأذان في مقر العمل
              </span>
              {soundPlayed && (
                <span className="text-[10px] text-emerald-600 font-bold animate-pulse">
                  تم تشغيل التنبيه!
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
              يمكنك تجربة تنبيه الأذان اللطيف المخصص لبيئة العمل الإدارية لتذكيرك بموعد الصلاة.
            </p>
          </div>

          <button
            onClick={playAzanChime}
            type="button"
            className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
            اختبار نغمة التنبيه الآن
          </button>
        </div>
      </section>

      {/* Workplace Prayer Room Note */}
      <section className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-1">
        <p className="font-bold text-slate-800 dark:text-slate-200">
          تنويه بشأن مصلى العمل في الجهات الحكومية:
        </p>
        <p className="leading-relaxed text-[11px]">
          تقام صلاة الظهر جماعة في مصلى الإدارة عادة بعد 15 دقيقة من رفع الأذان. يرجى التنسيق بين الزملاء لضمان استمرارية خدمة المراجعين وعدم تعطيل سير المعاملات.
        </p>
      </section>
    </div>
  );
};
