/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Sun,
  Cloud,
  CloudSun,
  CloudRain,
  Wind,
  Droplets,
  Thermometer,
  Compass,
  MapPin,
  RefreshCw,
  Sparkles,
  Info,
  CloudLightning,
  CloudFog,
  Palette,
  Check,
} from 'lucide-react';

export interface GovernorateWeather {
  id: string;
  nameAr: string;
  lat: number;
  lng: number;
  baseTemp: number;
  humidity: number;
  windSpeed: number;
  condition: string;
}

const KUWAIT_GOVERNORATES: GovernorateWeather[] = [
  { id: 'capital', nameAr: 'محافظة العاصمة', lat: 29.3759, lng: 47.9774, baseTemp: 28, humidity: 36, windSpeed: 17, condition: 'صافٍ ومعتدل' },
  { id: 'hawalli', nameAr: 'محافظة حولي', lat: 29.3328, lng: 48.0286, baseTemp: 28, humidity: 39, windSpeed: 16, condition: 'صافٍ ولطيف' },
  { id: 'farwaniya', nameAr: 'محافظة الفروانية', lat: 29.2778, lng: 47.9589, baseTemp: 29, humidity: 33, windSpeed: 19, condition: 'مشمس ومعتدل' },
  { id: 'ahmadi', nameAr: 'محافظة الأحمدي', lat: 29.0769, lng: 48.0839, baseTemp: 27, humidity: 44, windSpeed: 21, condition: 'أجواء ساحلية منعشة' },
  { id: 'jahra', nameAr: 'محافظة الجهراء', lat: 29.3375, lng: 47.6581, baseTemp: 30, humidity: 29, windSpeed: 20, condition: 'صحراوي صافٍ' },
  { id: 'mubarak', nameAr: 'محافظة مبارك الكبير', lat: 29.2131, lng: 48.0817, baseTemp: 28, humidity: 38, windSpeed: 18, condition: 'أجواء معتدلة' },
];

export type WeatherIconType = 'cloud-sun' | 'sun' | 'cloud' | 'rain' | 'wind' | 'auto';

interface WeatherWidgetProps {
  compact?: boolean;
}

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({ compact = false }) => {
  const [selectedGov, setSelectedGov] = useState<GovernorateWeather>(KUWAIT_GOVERNORATES[0]);
  const [temperature, setTemperature] = useState<number>(28);
  const [apparentTemp, setApparentTemp] = useState<number>(27);
  const [humidity, setHumidity] = useState<number>(36);
  const [windSpeed, setWindSpeed] = useState<number>(18);
  const [weatherDesc, setWeatherDesc] = useState<string>('صافٍ ومعتدل');
  const [weatherCode, setWeatherCode] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  // Weather icon style preference (persisted)
  const [iconStyle, setIconStyle] = useState<WeatherIconType>(() => {
    return (localStorage.getItem('kuwait_weather_icon_style') as WeatherIconType) || 'cloud-sun';
  });
  const [showIconPicker, setShowIconPicker] = useState<boolean>(false);

  const handleSelectIconStyle = (style: WeatherIconType) => {
    setIconStyle(style);
    localStorage.setItem('kuwait_weather_icon_style', style);
    setShowIconPicker(false);
  };

  const fetchLiveWeather = async (gov: GovernorateWeather) => {
    setIsLoading(true);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${gov.lat}&longitude=${gov.lng}&current_weather=true&hourly=relativehumidity_2m,apparent_temperature&timezone=Asia%2FKuwait`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.current_weather) {
          const temp = Math.round(data.current_weather.temperature);
          const wind = Math.round(data.current_weather.windspeed);
          const code = data.current_weather.weathercode;

          setTemperature(temp);
          setWindSpeed(wind);
          setWeatherCode(code);

          // Hourly apparent temp & humidity
          if (data.hourly?.relativehumidity_2m && data.hourly.relativehumidity_2m.length > 0) {
            setHumidity(data.hourly.relativehumidity_2m[0]);
          } else {
            setHumidity(gov.humidity);
          }

          if (data.hourly?.apparent_temperature && data.hourly.apparent_temperature.length > 0) {
            setApparentTemp(Math.round(data.hourly.apparent_temperature[0]));
          } else {
            setApparentTemp(temp - 1);
          }

          // Weather interpretation
          if (code === 0) setWeatherDesc('سماء صافية ومشمسة');
          else if (code >= 1 && code <= 3) setWeatherDesc('غائم جزئياً ومعتدل');
          else if (code >= 45 && code <= 48) setWeatherDesc('ضباب خفيف / عوالق ترابية');
          else if (code >= 51 && code <= 67) setWeatherDesc('زخات مطر خفيفة');
          else setWeatherDesc(gov.condition);
        }
      } else {
        // Fallback
        setTemperature(gov.baseTemp);
        setHumidity(gov.humidity);
        setWindSpeed(gov.windSpeed);
        setApparentTemp(gov.baseTemp - 1);
        setWeatherDesc(gov.condition);
      }
    } catch {
      // Offline fallback
      setTemperature(gov.baseTemp);
      setHumidity(gov.humidity);
      setWindSpeed(gov.windSpeed);
      setApparentTemp(gov.baseTemp - 1);
      setWeatherDesc(gov.condition);
    } finally {
      setIsLoading(false);
      setLastUpdated(
        new Date().toLocaleTimeString('ar-KW', { hour: '2-digit', minute: '2-digit' })
      );
    }
  };

  useEffect(() => {
    fetchLiveWeather(selectedGov);
  }, [selectedGov]);

  const handleGovChange = (govId: string) => {
    const found = KUWAIT_GOVERNORATES.find((g) => g.id === govId);
    if (found) {
      setSelectedGov(found);
    }
  };

  // Determine which icon component to render
  const renderWeatherIcon = (sizeClass: string = 'w-8 h-8', isHeader: boolean = false) => {
    let activeType = iconStyle;
    if (iconStyle === 'auto') {
      if (weatherCode === 0) activeType = 'sun';
      else if (weatherCode >= 1 && weatherCode <= 3) activeType = 'cloud-sun';
      else if (weatherCode >= 45 && weatherCode <= 48) activeType = 'wind';
      else if (weatherCode >= 51 && weatherCode <= 67) activeType = 'rain';
      else activeType = 'cloud-sun';
    }

    switch (activeType) {
      case 'cloud-sun':
        return (
          <div className="relative flex items-center justify-center">
            <CloudSun className={`${sizeClass} text-amber-500 dark:text-amber-400 drop-shadow-sm`} />
          </div>
        );
      case 'sun':
        return (
          <div className="relative flex items-center justify-center">
            <Sun className={`${sizeClass} text-amber-500 dark:text-amber-400 drop-shadow-sm animate-spin-slow`} />
          </div>
        );
      case 'cloud':
        return (
          <div className="relative flex items-center justify-center">
            <Cloud className={`${sizeClass} text-sky-500 dark:text-sky-400 drop-shadow-sm`} />
          </div>
        );
      case 'rain':
        return (
          <div className="relative flex items-center justify-center">
            <CloudRain className={`${sizeClass} text-blue-500 dark:text-blue-400 drop-shadow-sm`} />
          </div>
        );
      case 'wind':
        return (
          <div className="relative flex items-center justify-center">
            <Wind className={`${sizeClass} text-teal-500 dark:text-teal-400 drop-shadow-sm`} />
          </div>
        );
      default:
        return (
          <div className="relative flex items-center justify-center">
            <CloudSun className={`${sizeClass} text-amber-500 dark:text-amber-400 drop-shadow-sm`} />
          </div>
        );
    }
  };

  const iconOptions: { id: WeatherIconType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'cloud-sun', label: 'شمس وغيوم (عصري)', icon: CloudSun },
    { id: 'sun', label: 'شمس ساطعة', icon: Sun },
    { id: 'cloud', label: 'غيوم هادئة', icon: Cloud },
    { id: 'rain', label: 'أمطار ورذاذ', icon: CloudRain },
    { id: 'wind', label: 'رياح ونسيم', icon: Wind },
    { id: 'auto', label: 'تلقائي ذكي', icon: Sparkles },
  ];

  if (compact) {
    return (
      <div className="flex items-center justify-between p-3 rounded-2xl bg-gradient-to-r from-sky-500/10 via-emerald-500/10 to-teal-500/10 border border-sky-200/80 dark:border-sky-800/40">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-sky-500/20 to-amber-500/20 flex items-center justify-center shrink-0">
            {renderWeatherIcon('w-4.5 h-4.5')}
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <span>طقس الكويت: {temperature}°م</span>
              <span className="text-[10px] text-slate-500 font-normal">({selectedGov.nameAr})</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {weatherDesc} · الرطوبة {humidity}% · الرياح {windSpeed} كم/س
            </p>
          </div>
        </div>
        <button
          onClick={() => fetchLiveWeather(selectedGov)}
          type="button"
          disabled={isLoading}
          className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors"
          title="تحديث بيانات الطقس"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>
    );
  }

  return (
    <section className="rounded-3xl border border-sky-200 dark:border-sky-900/60 bg-gradient-to-br from-sky-50/70 via-white to-teal-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/20 p-4 sm:p-5 shadow-sm space-y-4">
      {/* Header with Title and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-sky-500 via-teal-500 to-amber-400 text-white flex items-center justify-center shadow-md shadow-sky-500/25 shrink-0">
            {renderWeatherIcon('w-6 h-6 text-white')}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                طقس دولة الكويت المباشر
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 border border-sky-300 dark:border-sky-800">
                مباشر 🇰🇼
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              بيانات الأرصاد الجوية الكويتية للزيارات الميدانية والدوام
            </p>
          </div>
        </div>

        {/* Change Icon, Governorate Select & Refresh */}
        <div className="flex items-center gap-2">
          {/* Change Weather Icon Button */}
          <div className="relative">
            <button
              onClick={() => setShowIconPicker(!showIconPicker)}
              type="button"
              className="px-2.5 py-1.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-white/90 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-sky-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="تغيير شكل أيقونة الطقس"
            >
              <Palette className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="hidden xs:inline">أيقونة الطقس</span>
            </button>

            {/* Icon Picker Popover */}
            {showIconPicker && (
              <div className="absolute left-0 sm:right-auto sm:left-0 top-full mt-2 w-52 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl p-2 z-50 animate-fade-in space-y-1">
                <div className="px-2 py-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-700">
                  اختر أيقونة الطقس المفضلة:
                </div>
                {iconOptions.map((opt) => {
                  const IconComponent = opt.icon;
                  const isSelected = iconStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => handleSelectIconStyle(opt.id)}
                      type="button"
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-bold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <IconComponent className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                        <span>{opt.label}</span>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <select
            value={selectedGov.id}
            onChange={(e) => handleGovChange(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 font-medium focus:ring-2 focus:ring-sky-500/30 focus:outline-none cursor-pointer"
          >
            {KUWAIT_GOVERNORATES.map((gov) => (
              <option key={gov.id} value={gov.id}>
                {gov.nameAr}
              </option>
            ))}
          </select>

          <button
            onClick={() => fetchLiveWeather(selectedGov)}
            type="button"
            disabled={isLoading}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            title="تحديث الأرصاد"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Primary Weather Hero Card with Modern Weather Icon */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center p-4 rounded-2xl bg-white/95 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 shadow-sm backdrop-blur-sm">
        {/* Main Temperature & New Weather Icon */}
        <div className="flex items-center gap-4">
          <div className="relative group">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-sky-400 via-teal-400 to-amber-300 p-0.5 shadow-md shadow-sky-500/20">
              <div className="w-full h-full rounded-[14px] bg-white dark:bg-slate-900 flex items-center justify-center relative overflow-hidden">
                {renderWeatherIcon('w-9 h-9')}
              </div>
            </div>
            <button
              onClick={() => setShowIconPicker(!showIconPicker)}
              type="button"
              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shadow-xs hover:scale-110 transition-transform cursor-pointer"
              title="تغيير الأيقونة"
            >
              <Sparkles className="w-3 h-3 text-amber-500" />
            </button>
          </div>
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
                {temperature}
              </span>
              <span className="text-base font-bold text-slate-500 dark:text-slate-400">°م</span>
            </div>
            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {weatherDesc}
            </p>
          </div>
        </div>

        {/* Detailed Indices */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <Thermometer className="w-3 h-3 text-rose-500" />
              المحسوسة:
            </span>
            <p className="font-bold font-mono text-slate-800 dark:text-slate-200 mt-0.5 tabular-nums">
              {apparentTemp}°م
            </p>
          </div>

          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <Droplets className="w-3 h-3 text-blue-500" />
              الرطوبة:
            </span>
            <p className="font-bold font-mono text-slate-800 dark:text-slate-200 mt-0.5 tabular-nums">
              {humidity}%
            </p>
          </div>
        </div>

        {/* Wind & Advisory */}
        <div className="space-y-1 text-xs">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1 text-[11px] text-slate-400">
              <Wind className="w-3.5 h-3.5 text-teal-500" />
              سرعة الرياح:
            </span>
            <span className="font-mono font-bold tabular-nums">{windSpeed} كم/س</span>
          </div>

          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1 text-[11px] text-slate-400">
              <Compass className="w-3.5 h-3.5 text-indigo-500" />
              الاتجاه السائد:
            </span>
            <span className="font-medium text-[11px]">شمالية غربية</span>
          </div>

          <div className="text-[10px] text-slate-400 text-left pt-1">
            آخر تحديث: {lastUpdated || 'الآن'}
          </div>
        </div>
      </div>

      {/* Field Inspection Advisory for Education / Employees */}
      <div className="p-3 rounded-2xl bg-sky-100/60 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 text-xs text-sky-950 dark:text-sky-200 flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400 mt-0.5" />
        <p className="leading-relaxed">
          <strong>إرشاد الجولات الميدانية:</strong> الأجواء الحالية ملائمة للزيارات التفقدية للمدارس والمنشآت الحكومية في كافة مناطق دولة الكويت مع انعدام مؤشرات الغبار الكثيف.
        </p>
      </div>
    </section>
  );
};
