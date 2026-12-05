/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bot,
  Building,
  Calendar,
  Fingerprint,
  Image as ImageIcon,
  LogOut,
  Moon,
  Plus,
  Sun,
  Sunrise,
  Thermometer,
} from 'lucide-react';
import { UserProfile, WorkPunchType } from '../types.ts';
import { useLanguage, translateDomainTerm } from '../i18n/LanguageContext.tsx';
import {
  KuwaitWeatherData,
  describeWmoWeather,
  formatTemp,
} from '../hooks/useKuwaitWeather.ts';
const HERO_WORKPLACE_IMG = '/assets/optimized/hero-workplace.webp';
const HERO_MORNING_IMG = '/assets/optimized/hero-morning.webp';
const HERO_AFTERNOON_IMG = '/assets/optimized/hero-afternoon.webp';
const HERO_EVENING_IMG = '/assets/optimized/hero-evening.webp';

export type DayPeriod = 'morning' | 'afternoon' | 'evening';
type HeroBackdropMode = 'workplace' | 'timeOfDay';

const HERO_MODE_STORAGE_KEY = 'injaz_welcome_hero_backdrop_v1';

interface WelcomeHeroProps {
  activeUser: UserProfile;
  gregorianDate: string;
  hijriDate: string;
  userIsAdmin: boolean;
  weather?: KuwaitWeatherData | null;
  weatherUnit?: 'C' | 'F';
  onLogout?: () => void;
  onOpenTaskModal: () => void;
  onOpenPresenceModal?: (
    punchType?: WorkPunchType,
    initialTab?: 'verify' | 'manual' | 'calculator' | 'settings'
  ) => void;
  onOpenCertificate: () => void;
  onOpenSchoolsDbModal?: () => void;
  onOpenAiSupport?: () => void;
}

interface PeriodVisualMeta {
  period: DayPeriod;
  periodLabelAr: string;
  periodLabelEn: string;
  greetingNoteAr: string;
  greetingNoteEn: string;
  imageSrc: string;
  imageAltAr: string;
  imageAltEn: string;
  fallbackGradient: string;
}

const PERIOD_VISUALS: Record<DayPeriod, PeriodVisualMeta> = {
  morning: {
    period: 'morning',
    periodLabelAr: 'الفترة الصباحية',
    periodLabelEn: 'Morning Period',
    greetingNoteAr: 'صباح الخير والهمّة في يوم عمل مثمر',
    greetingNoteEn: 'Good morning — wishing you a productive workday',
    imageSrc: HERO_MORNING_IMG,
    imageAltAr: 'صورة ترحيبية صباحية مشرقة لبيئة العمل عند الشروق',
    imageAltEn: 'Bright morning executive workplace scene at sunrise',
    fallbackGradient: 'from-amber-800 via-emerald-900 to-slate-950',
  },
  afternoon: {
    period: 'afternoon',
    periodLabelAr: 'فترة الظهيرة',
    periodLabelEn: 'Afternoon Period',
    greetingNoteAr: 'نتمنى لك استكمالاً موفقاً لمهامك اليومية',
    greetingNoteEn: 'Wishing you a smooth and successful afternoon',
    imageSrc: HERO_AFTERNOON_IMG,
    imageAltAr: 'صورة ترحيبية نهارية مضيئة للساحة المعمارية لبيئة العمل',
    imageAltEn: 'Daytime architectural workplace terrace in clear afternoon light',
    fallbackGradient: 'from-sky-800 via-teal-900 to-slate-950',
  },
  evening: {
    period: 'evening',
    periodLabelAr: 'الفترة المسائية',
    periodLabelEn: 'Evening Period',
    greetingNoteAr: 'مساء الخير — مراجعة هادئة لإنجازات اليوم',
    greetingNoteEn: 'Good evening — a calm review of today’s achievements',
    imageSrc: HERO_EVENING_IMG,
    imageAltAr: 'صورة ترحيبية مسائية هادئة بإضاءة معمارية دافئة',
    imageAltEn: 'Calm evening executive space with warm architectural lighting',
    fallbackGradient: 'from-indigo-950 via-slate-900 to-emerald-950',
  },
};

function getSavedHeroBackdropMode(): HeroBackdropMode {
  try {
    const saved = localStorage.getItem(HERO_MODE_STORAGE_KEY);
    if (saved === 'timeOfDay' || saved === 'workplace') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'workplace';
}

function getKuwaitHourAndClock(
  date: Date,
  lang: 'ar' | 'en'
): { hour: number; clockLabel: string } {
  try {
    const hourStr = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kuwait',
      hour: '2-digit',
      hour12: false,
    }).format(date);
    const parsedHour = Number.parseInt(hourStr, 10);
    const hour = Number.isFinite(parsedHour) ? parsedHour % 24 : date.getHours();

    const clockLabel = new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ar-KW', {
      timeZone: 'Asia/Kuwait',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);

    return { hour, clockLabel };
  } catch {
    return {
      hour: date.getHours(),
      clockLabel: date.toLocaleTimeString(lang === 'en' ? 'en-US' : 'ar-KW', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    };
  }
}

function resolveDayPeriod(hour: number): DayPeriod {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'evening';
}

export const WelcomeHero: React.FC<WelcomeHeroProps> = ({
  activeUser,
  gregorianDate,
  hijriDate,
  userIsAdmin,
  weather,
  weatherUnit = 'C',
  onLogout,
  onOpenTaskModal,
  onOpenPresenceModal,
  onOpenCertificate,
  onOpenSchoolsDbModal,
  onOpenAiSupport,
}) => {
  const { lang, isEn, t } = useLanguage();
  const [now, setNow] = useState<Date>(() => new Date());
  const [backdropMode, setBackdropMode] = useState<HeroBackdropMode>(() =>
    getSavedHeroBackdropMode()
  );
  const [imageFailed, setImageFailed] = useState<boolean>(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const { periodMeta, clockLabel } = useMemo(() => {
    const { hour, clockLabel: formattedClock } = getKuwaitHourAndClock(now, lang);
    const period = resolveDayPeriod(hour);
    return {
      periodMeta: PERIOD_VISUALS[period],
      clockLabel: formattedClock,
    };
  }, [now, lang]);

  const activeImageSrc =
    backdropMode === 'workplace' ? HERO_WORKPLACE_IMG : periodMeta.imageSrc;
  const activeImageAlt =
    backdropMode === 'workplace'
      ? t(
          'مكتب تنفيذي حديث يطل على أبراج العاصمة',
          'Modern executive office overlooking the capital skyline'
        )
      : isEn
      ? periodMeta.imageAltEn
      : periodMeta.imageAltAr;

  useEffect(() => {
    setImageFailed(false);
  }, [activeImageSrc]);

  const handleToggleBackdropMode = () => {
    setBackdropMode((prev) => {
      const next: HeroBackdropMode = prev === 'workplace' ? 'timeOfDay' : 'workplace';
      try {
        localStorage.setItem(HERO_MODE_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const PeriodIcon =
    periodMeta.period === 'morning'
      ? Sunrise
      : periodMeta.period === 'afternoon'
      ? Sun
      : Moon;

  const weatherSummary = useMemo(() => {
    if (!weather) return null;
    const isAfternoonNow = periodMeta.period === 'afternoon';
    const cond = describeWmoWeather(
      isAfternoonNow ? weather.afternoon.weatherCode : weather.current.weatherCode,
      lang
    );
    return {
      currentTemp: formatTemp(weather.current.tempC, weatherUnit),
      afternoonPeak: formatTemp(weather.afternoon.peakTempC, weatherUnit),
      conditionLabel: cond.label,
      isAfternoonNow,
    };
  }, [weather, weatherUnit, periodMeta.period, lang]);

  const secondaryActionBtnClass =
    'min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900/75 hover:bg-slate-800/90 text-white font-semibold text-xs flex items-center gap-1.5 border border-white/15 backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap shrink-0';

  return (
    <section
      aria-label={t('الترحيب والإجراءات السريعة', 'Welcome & Quick Actions')}
      className={`pro-card relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 text-white min-h-[215px] sm:min-h-[240px] flex flex-col justify-between bg-gradient-to-br ${periodMeta.fallbackGradient}`}
    >
      {/* Full-Bleed Welcome Banner Image */}
      {!imageFailed && (
        <img
          src={activeImageSrc}
          alt={activeImageAlt}
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          onError={() => setImageFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-left sm:object-center transition-opacity duration-500 dark:brightness-90"
        />
      )}

      {/* Measured Directional Contrast Scrim */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          isEn
            ? 'bg-gradient-to-r from-slate-950/92 via-slate-950/72 to-slate-950/20 dark:from-slate-950/95 dark:via-slate-950/80 dark:to-slate-950/35'
            : 'bg-gradient-to-l from-slate-950/92 via-slate-950/72 to-slate-950/20 dark:from-slate-950/95 dark:via-slate-950/80 dark:to-slate-950/35'
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/25"
      />

      {/* Foreground Content */}
      <div className="relative z-10 p-4 sm:p-6 flex flex-col justify-between gap-5 flex-1">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-200">
              <Calendar className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
              <span className="font-bold text-emerald-300 tabular-nums">{gregorianDate}</span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="tabular-nums font-medium text-slate-100">{hijriDate}</span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="font-semibold text-white">
                {userIsAdmin ? t('مدير النظام', 'System Admin') : t('حساب موظف', 'Staff Account')}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl lg:text-[26px] font-black tracking-tight text-white leading-snug drop-shadow-xs">
              {t(`طاب يومك، ${activeUser.name}`, `Good day, ${activeUser.name}`)}
            </h2>

            <div className="flex items-center gap-2 flex-wrap text-xs sm:text-sm text-slate-200 font-medium">
              <span className="truncate">
                {translateDomainTerm(activeUser.jobTitle, isEn)} ·{' '}
                {translateDomainTerm(activeUser.department, isEn)}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-400">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-amber-200 font-semibold">
                <PeriodIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isEn ? periodMeta.periodLabelEn : periodMeta.periodLabelAr}</span>
                <span dir="ltr" className="font-mono tabular-nums text-white/90 mx-1">
                  {clockLabel}
                </span>
              </span>

              {/* Inline Live Temperature & Afternoon Weather Readout right beside Day Period */}
              {weatherSummary && (
                <>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-200">
                    <Thermometer className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                    <span className="font-mono tabular-nums font-bold text-white">
                      {weatherSummary.currentTemp}
                    </span>
                    <span className="text-slate-200">{weatherSummary.conditionLabel}</span>
                    <span aria-hidden="true" className="text-slate-400">
                      /
                    </span>
                    <span className="font-mono tabular-nums text-amber-200">
                      {t('الظهيرة', 'Midday')} {weatherSummary.afternoonPeak}
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Top Utility Actions (Backdrop Switch + Logout) */}
          <div className="flex items-center gap-2 self-start shrink-0">
            <button
              onClick={handleToggleBackdropMode}
              type="button"
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-slate-950/65 hover:bg-slate-900/90 text-slate-100 font-semibold text-[11px] flex items-center gap-1.5 border border-white/15 backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title={
                backdropMode === 'workplace'
                  ? t(
                      'التبديل إلى صورة ترحيبية تتغير تلقائياً حسب وقت اليوم',
                      'Switch to automatic time-of-day backdrop'
                    )
                  : t(
                      'العودة إلى صورة المكتب التنفيذي والأبراج',
                      'Switch back to executive office backdrop'
                    )
              }
            >
              <ImageIcon className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="hidden sm:inline">
                {backdropMode === 'workplace'
                  ? t('حسب وقت اليوم', 'By Time of Day')
                  : t('صورة المكتب', 'Office View')}
              </span>
            </button>

            {onLogout && (
              <button
                onClick={onLogout}
                type="button"
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-950/65 hover:bg-rose-950/85 text-slate-100 hover:text-rose-100 font-semibold text-xs flex items-center gap-1.5 border border-white/15 hover:border-rose-400/50 backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title={t('تسجيل الخروج من الحساب', 'Sign out of account')}
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>{t('تسجيل الخروج', 'Sign Out')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Single Clean Quick-Action Bar */}
        <div className="pt-3 border-t border-white/15 flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
          <button
            onClick={onOpenTaskModal}
            type="button"
            className="min-h-[40px] px-4 py-2 rounded-xl theme-brand-btn font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>{t('مهمة جديدة', 'New Task')}</span>
          </button>

          {onOpenPresenceModal && (
            <button
              onClick={() => onOpenPresenceModal()}
              type="button"
              className={secondaryActionBtnClass}
            >
              <Fingerprint className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>{t('بصمة اليوم', "Today's Punch")}</span>
            </button>
          )}

          <button
            onClick={onOpenCertificate}
            type="button"
            className={secondaryActionBtnClass}
          >
            <Award className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>{t('شهادة الإنجاز', 'Certificate')}</span>
          </button>

          {onOpenSchoolsDbModal && (
            <button
              onClick={onOpenSchoolsDbModal}
              type="button"
              className={secondaryActionBtnClass}
              title={t(
                'البحث في أرقام القواعد المدرسية الرسمية (DB_No)',
                'Search official school database numbers (DB_No)'
              )}
            >
              <Building className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>{t('أرقام القواعد (DB_No)', 'School Codes (DB_No)')}</span>
            </button>
          )}

          {onOpenAiSupport && (
            <button
              onClick={onOpenAiSupport}
              type="button"
              className={secondaryActionBtnClass}
              title={t('فتح قسم المساعد الذكي التنفيذي', 'Open Executive AI Assistant')}
            >
              <Bot className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>{t('المساعد الذكي', 'AI Assistant')}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
