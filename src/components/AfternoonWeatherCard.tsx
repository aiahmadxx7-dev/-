/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  LocateFixed,
  MapPin,
  RefreshCw,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  KuwaitWeatherData,
  WEATHER_AREAS,
  WeatherConditionKind,
  describeWmoWeather,
  formatAfternoonHour,
  formatTemp,
  getAfternoonAdvisory,
} from '../hooks/useKuwaitWeather.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';

interface AfternoonWeatherCardProps {
  weather: KuwaitWeatherData | null;
  loading: boolean;
  error: string | null;
  unit: 'C' | 'F';
  onToggleUnit: () => void;
  selectedAreaId: string;
  onSelectArea: (areaId: string) => void;
  onRefresh: () => void;
  onUseMyLocation: () => void;
  isLocating: boolean;
}

export const WeatherGlyph: React.FC<{
  kind: WeatherConditionKind;
  className?: string;
}> = ({ kind, className = 'w-5 h-5' }) => {
  switch (kind) {
    case 'clear':
      return <Sun className={`${className} text-amber-500 dark:text-amber-400`} />;
    case 'partly_cloudy':
      return <CloudSun className={`${className} text-amber-500 dark:text-amber-300`} />;
    case 'cloudy':
      return <Cloud className={`${className} text-slate-500 dark:text-slate-300`} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-500 dark:text-slate-300`} />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-sky-500 dark:text-sky-400`} />;
    case 'rain':
      return <CloudRain className={`${className} text-sky-600 dark:text-sky-400`} />;
    case 'storm':
      return <CloudLightning className={`${className} text-indigo-500 dark:text-indigo-400`} />;
  }
};

export const AfternoonWeatherCard: React.FC<AfternoonWeatherCardProps> = ({
  weather,
  loading,
  error,
  unit,
  onToggleUnit,
  selectedAreaId,
  onSelectArea,
  onRefresh,
  onUseMyLocation,
  isLocating,
}) => {
  const { lang, isEn, t } = useLanguage();

  const currentDesc = weather
    ? describeWmoWeather(weather.current.weatherCode, lang)
    : null;
  const afternoonDesc = weather
    ? describeWmoWeather(weather.afternoon.weatherCode, lang)
    : null;
  const advisory = weather
    ? getAfternoonAdvisory(weather.afternoon.peakTempC, weather.afternoon.uvPeak, lang)
    : null;

  const currentKuwaitHour = (() => {
    try {
      const h = Number.parseInt(
        new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Kuwait',
          hour: '2-digit',
          hour12: false,
        }).format(new Date()),
        10
      );
      return Number.isFinite(h) ? h % 24 : 13;
    } catch {
      return new Date().getHours();
    }
  })();

  const isCurrentlyAfternoon = currentKuwaitHour >= 12 && currentKuwaitHour < 16;

  const advisoryToneClass =
    advisory?.level === 'extreme'
      ? 'text-rose-700 dark:text-rose-300'
      : advisory?.level === 'hot'
      ? 'text-amber-700 dark:text-amber-300'
      : advisory?.level === 'warm'
      ? 'text-slate-700 dark:text-slate-200'
      : 'text-emerald-700 dark:text-emerald-300';

  return (
    <section
      aria-label={t('طقس ودرجة حرارة فترة الظهيرة', 'Midday Weather & Temperature')}
      className="pro-card rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
    >
      {/* Top Toolbar: Title + Area Selector + Unit & Refresh */}
      <div className="px-4 py-3 sm:px-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-center shrink-0">
            {afternoonDesc ? (
              <WeatherGlyph kind={afternoonDesc.kind} className="w-5 h-5" />
            ) : (
              <Sun className="w-5 h-5 text-amber-500 dark:text-amber-400" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">
                {t('طقس ودرجة حرارة فترة الظهيرة', 'Midday Weather & Temperature')}
              </h3>
              {isCurrentlyAfternoon && (
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                  · {t('الذروة النشطة الآن', 'Active Midday Window')}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
              <span>
                {weather
                  ? isEn
                    ? weather.areaNameEn
                    : weather.areaNameAr
                  : t('العاصمة', 'Al-Asimah (Capital)')}
              </span>
              <span aria-hidden="true">·</span>
              <span>{t('فترة الظهيرة (12:00 م – 3:00 م)', 'Afternoon (12:00 PM – 3:00 PM)')}</span>
              {weather && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {t('العظمى', 'H')}: {formatTemp(weather.daily.maxTempC, unit)} /{' '}
                    {t('الصغرى', 'L')}: {formatTemp(weather.daily.minTempC, unit)}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Controls */}
        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <div className="relative flex items-center">
            <MapPin
              className={`w-3.5 h-3.5 text-slate-400 pointer-events-none absolute ${
                isEn ? 'left-2.5' : 'right-2.5'
              }`}
              aria-hidden="true"
            />
            <select
              aria-label={t('اختيار المنطقة', 'Select area')}
              value={selectedAreaId === 'gps' ? 'asimah' : selectedAreaId}
              onChange={(e) => onSelectArea(e.target.value)}
              className={`h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold cursor-pointer focus:outline-none focus:border-emerald-500 ${
                isEn ? 'pl-7 pr-2.5' : 'pr-7 pl-2.5'
              }`}
            >
              {WEATHER_AREAS.map((area) => (
                <option key={area.id} value={area.id}>
                  {isEn ? area.nameEn : area.nameAr}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onUseMyLocation}
            disabled={isLocating}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            title={t('تحديد الطقس حسب موقعي الحالي', 'Detect weather for my current location')}
          >
            <LocateFixed className={`w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 ${isLocating ? 'animate-pulse' : ''}`} />
            <span className="hidden md:inline">{t('موقعي', 'Locate')}</span>
          </button>

          <button
            type="button"
            onClick={onToggleUnit}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-mono tabular-nums text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            title={t('تبديل وحدة الحرارة (°C / °F)', 'Switch temperature unit (°C / °F)')}
          >
            °{unit}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
            title={t('تحديث بيانات الطقس المباشرة', 'Refresh live weather data')}
            aria-label={t('تحديث الطقس', 'Refresh weather')}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Body: Loading / Error / Populated */}
      <div className="p-4 sm:p-5">
        {loading && !weather ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 animate-pulse">
            <div className="lg:col-span-5 h-24 rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            <div className="lg:col-span-7 grid grid-cols-4 gap-2.5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800/70" />
              ))}
            </div>
          </div>
        ) : error && !weather ? (
          <div className="py-5 text-center space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t('تعذر تحميل بيانات الطقس المباشرة حالياً.', 'Unable to load live weather right now.')}
            </p>
            <button
              type="button"
              onClick={onRefresh}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              {t('إعادة المحاولة', 'Retry')}
            </button>
          </div>
        ) : weather ? (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              {/* Zone 1: Midday Peak & Current Live Conditions */}
              <div className="lg:col-span-5 flex items-center justify-between gap-4 pb-3 lg:pb-0 border-b lg:border-b-0 lg:border-e border-slate-100 dark:border-slate-800 lg:pe-5">
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                    {t('حرارة الظهيرة المتوقعة', 'Expected Midday Peak')}
                  </span>
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-3xl sm:text-4xl font-black font-mono tabular-nums text-slate-900 dark:text-white leading-none">
                      {formatTemp(weather.afternoon.peakTempC, unit)}
                    </span>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {afternoonDesc?.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap pt-0.5">
                    <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                      {t('الآن', 'Now')}: {formatTemp(weather.current.tempC, unit)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{currentDesc?.label}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {t('المحسوسة ظهراً', 'Feels like')}{' '}
                      {formatTemp(weather.afternoon.peakFeelsLikeC, unit)}
                    </span>
                  </div>
                </div>

                {/* Secondary Atmospheric Metrics */}
                <div className="grid grid-cols-1 gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                  <div className="flex items-center gap-1.5 font-mono tabular-nums">
                    <Droplets className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <span>
                      {t('الرطوبة', 'Humidity')} {weather.afternoon.humidityAvg}%
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono tabular-nums">
                    <Wind className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                    <span>
                      {weather.afternoon.windPeakKmh} {t('كم/س', 'km/h')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono tabular-nums">
                    <Thermometer className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>
                      UV {weather.afternoon.uvPeak}
                    </span>
                  </div>
                </div>
              </div>

              {/* Zone 2: 4-Slot Afternoon Hourly Strip (12:00 PM – 3:00 PM) */}
              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {weather.afternoon.slots.map((slot) => {
                  const slotDesc = describeWmoWeather(slot.weatherCode, lang);
                  const isPeak = slot.hour === weather.afternoon.peakHour;
                  const isNowHour = slot.hour === currentKuwaitHour;
                  return (
                    <div
                      key={slot.hour}
                      className={`px-3 py-2.5 rounded-xl border transition-colors flex flex-col justify-between gap-1.5 ${
                        isNowHour
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-700/80'
                          : isPeak
                          ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/70'
                          : 'bg-slate-50/70 dark:bg-slate-800/45 border-slate-200/80 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200">
                          {formatAfternoonHour(slot.hour, lang)}
                        </span>
                        <WeatherGlyph kind={slotDesc.kind} className="w-4 h-4 shrink-0" />
                      </div>
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white">
                          {formatTemp(slot.tempC, unit)}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {isNowHour
                            ? t('الآن', 'Now')
                            : isPeak
                            ? t('الذروة', 'Peak')
                            : `${slot.humidity}%`}
                        </span>
                      </div>
                      <span className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                        {slotDesc.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quiet 1-line Midday Advisory */}
            {advisory && (
              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap text-[11px]">
                <span className={`font-semibold ${advisoryToneClass}`}>
                  {advisory.text}
                </span>
                <span className="text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                  {t('بيانات جوية مباشرة', 'Live weather feed')}
                </span>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
};
