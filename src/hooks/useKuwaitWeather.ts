/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AppLanguage } from '../i18n/LanguageContext.tsx';

export interface WeatherAreaOption {
  id: string;
  nameAr: string;
  nameEn: string;
  lat: number;
  lon: number;
}

export const WEATHER_AREAS: WeatherAreaOption[] = [
  { id: 'asimah', nameAr: 'العاصمة', nameEn: 'Al-Asimah (Capital)', lat: 29.3759, lon: 47.9774 },
  { id: 'hawalli', nameAr: 'حولي', nameEn: 'Hawalli', lat: 29.3328, lon: 48.0286 },
  { id: 'farwaniya', nameAr: 'الفروانية', nameEn: 'Al-Farwaniya', lat: 29.2775, lon: 47.9586 },
  { id: 'mubarak', nameAr: 'مبارك الكبير', nameEn: 'Mubarak Al-Kabeer', lat: 29.2056, lon: 48.0811 },
  { id: 'ahmadi', nameAr: 'الأحمدي', nameEn: 'Al-Ahmadi', lat: 29.0769, lon: 48.0839 },
  { id: 'jahra', nameAr: 'الجهراء', nameEn: 'Al-Jahra', lat: 29.3375, lon: 47.6581 },
];

export interface AfternoonHourSlot {
  hour: number; // 12, 13, 14, 15
  timeIso: string;
  tempC: number;
  feelsLikeC: number;
  weatherCode: number;
  humidity: number;
  windKmh: number;
  uvIndex: number;
}

export interface KuwaitWeatherData {
  areaId: string;
  areaNameAr: string;
  areaNameEn: string;
  lat: number;
  lon: number;
  fetchedAt: string;
  current: {
    tempC: number;
    feelsLikeC: number;
    humidity: number;
    windKmh: number;
    weatherCode: number;
    isDay: boolean;
    uvIndex: number;
  };
  daily: {
    maxTempC: number;
    minTempC: number;
  };
  afternoon: {
    peakTempC: number;
    peakFeelsLikeC: number;
    avgTempC: number;
    peakHour: number;
    weatherCode: number;
    uvPeak: number;
    humidityAvg: number;
    windPeakKmh: number;
    slots: AfternoonHourSlot[];
  };
}

export type WeatherConditionKind =
  | 'clear'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'storm';

export function describeWmoWeather(
  code: number,
  lang: AppLanguage
): { label: string; kind: WeatherConditionKind } {
  if (code === 0) {
    return { label: lang === 'en' ? 'Clear Sky' : 'سماء صافية', kind: 'clear' };
  }
  if (code === 1 || code === 2) {
    return { label: lang === 'en' ? 'Partly Cloudy' : 'غائم جزئياً', kind: 'partly_cloudy' };
  }
  if (code === 3) {
    return { label: lang === 'en' ? 'Overcast' : 'غائم كلياً', kind: 'cloudy' };
  }
  if (code === 45 || code === 48) {
    return { label: lang === 'en' ? 'Hazy / Foggy' : 'ضباب / غبار خفيف', kind: 'fog' };
  }
  if (code >= 51 && code <= 57) {
    return { label: lang === 'en' ? 'Light Drizzle' : 'رذاذ خفيف', kind: 'drizzle' };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: lang === 'en' ? 'Rain Showers' : 'أمطار متفرقة', kind: 'rain' };
  }
  if (code >= 95) {
    return { label: lang === 'en' ? 'Thunderstorm' : 'عواصف رعدية', kind: 'storm' };
  }
  return { label: lang === 'en' ? 'Clear & Sunny' : 'مشمس ومستقر', kind: 'clear' };
}

export function getAfternoonAdvisory(
  peakTempC: number,
  uvPeak: number,
  lang: AppLanguage
): { level: 'mild' | 'warm' | 'hot' | 'extreme'; text: string } {
  if (peakTempC >= 43) {
    return {
      level: 'extreme',
      text:
        lang === 'en'
          ? 'Extreme midday heat — avoid direct sunlight during dismissal and stay hydrated.'
          : 'حرارة ظهيرة مرتفعة جداً — يُنصح بتجنب الشمس المباشرة وقت الانصراف والإكثار من السوائل.',
    };
  }
  if (peakTempC >= 36) {
    return {
      level: 'hot',
      text:
        lang === 'en'
          ? 'Hot afternoon — use shaded walkways and sun protection between 12:00 PM and 3:00 PM.'
          : 'طقس حار في فترة الظهيرة — يُفضّل استخدام الممرات المظللة وتجنب التعرض المطول للشمس.',
    };
  }
  if (peakTempC >= 27) {
    return {
      level: 'warm',
      text:
        lang === 'en'
          ? uvPeak >= 6
            ? 'Warm midday with strong UV — sunglasses and light hydration recommended.'
            : 'Warm and pleasant afternoon conditions for midday commute and dismissal.'
          : uvPeak >= 6
          ? 'أجواء دافئة مع أشعة شمس نشطة ظهراً — يُنصح بالحماية من الشمس.'
          : 'أجواء ظهيرة دافئة ومستقرة مناسبة لفترة الانصراف والدوام.',
    };
  }
  return {
    level: 'mild',
    text:
      lang === 'en'
        ? 'Mild and comfortable midday weather for outdoor activity and afternoon dismissal.'
        : 'أجواء ظهيرة معتدلة ولطيفة مناسبة للأنشطة الميدانية وفترة الانصراف.',
  };
}

export function formatTemp(tempC: number, unit: 'C' | 'F'): string {
  const val = unit === 'F' ? Math.round((tempC * 9) / 5 + 32) : Math.round(tempC);
  return `${val}°${unit}`;
}

export function formatAfternoonHour(hour: number, lang: AppLanguage): string {
  const h12 = hour > 12 ? hour - 12 : hour;
  return lang === 'en' ? `${h12}:00 PM` : `${h12}:00 م`;
}

const WEATHER_AREA_STORAGE_KEY = 'injaz_weather_area_v1';
const WEATHER_UNIT_STORAGE_KEY = 'injaz_weather_unit_v1';
const WEATHER_CACHE_STORAGE_KEY = 'injaz_weather_cache_v1';
const CACHE_TTL_MS = 10 * 60 * 1000;

interface StoredWeatherCache {
  areaId: string;
  ts: number;
  data: KuwaitWeatherData;
}

function readCachedWeather(areaId: string): KuwaitWeatherData | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredWeatherCache;
    if (parsed && parsed.areaId === areaId && Date.now() - parsed.ts < CACHE_TTL_MS && parsed.data) {
      return parsed.data;
    }
  } catch {
    // Ignore storage issues
  }
  return null;
}

function writeCachedWeather(areaId: string, data: KuwaitWeatherData): void {
  try {
    const payload: StoredWeatherCache = { areaId, ts: Date.now(), data };
    localStorage.setItem(WEATHER_CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage issues
  }
}

export function useKuwaitWeather() {
  const [selectedAreaId, setSelectedAreaIdState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(WEATHER_AREA_STORAGE_KEY);
      if (saved && (saved === 'gps' || WEATHER_AREAS.some((a) => a.id === saved))) {
        return saved === 'gps' ? 'asimah' : saved;
      }
    } catch {
      // Ignore
    }
    return 'asimah';
  });

  const [unit, setUnitState] = useState<'C' | 'F'>(() => {
    try {
      const saved = localStorage.getItem(WEATHER_UNIT_STORAGE_KEY);
      if (saved === 'F' || saved === 'C') return saved;
    } catch {
      // Ignore
    }
    return 'C';
  });

  const [weather, setWeather] = useState<KuwaitWeatherData | null>(() =>
    readCachedWeather(selectedAreaId)
  );
  const [loading, setLoading] = useState<boolean>(() => !readCachedWeather(selectedAreaId));
  const [error, setError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);

  const setUnit = useCallback((next: 'C' | 'F') => {
    setUnitState(next);
    try {
      localStorage.setItem(WEATHER_UNIT_STORAGE_KEY, next);
    } catch {
      // Ignore
    }
  }, []);

  const toggleUnit = useCallback(() => {
    setUnit(unit === 'C' ? 'F' : 'C');
  }, [unit, setUnit]);

  const fetchForCoords = useCallback(
    async (
      lat: number,
      lon: number,
      meta: { id: string; nameAr: string; nameEn: string },
      force = false
    ) => {
      if (!force) {
        const cached = readCachedWeather(meta.id);
        if (cached) {
          setWeather(cached);
          setLoading(false);
          setError(null);
          return;
        }
      }

      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          lat: lat.toFixed(4),
          lon: lon.toFixed(4),
          areaId: meta.id,
          nameAr: meta.nameAr,
          nameEn: meta.nameEn,
        });
        const response = await fetch(`/api/weather?${params.toString()}`);
        if (!response.ok) {
          throw new Error(`Weather HTTP ${response.status}`);
        }
        const json = (await response.json()) as { ok?: boolean; data?: KuwaitWeatherData; error?: string };
        if (!json.ok || !json.data) {
          throw new Error(json.error || 'Weather data unavailable');
        }
        setWeather(json.data);
        writeCachedWeather(meta.id, json.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load weather');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const selectArea = useCallback(
    (areaId: string) => {
      const area = WEATHER_AREAS.find((a) => a.id === areaId) || WEATHER_AREAS[0];
      setSelectedAreaIdState(area.id);
      try {
        localStorage.setItem(WEATHER_AREA_STORAGE_KEY, area.id);
      } catch {
        // Ignore
      }
      void fetchForCoords(area.lat, area.lon, area, false);
    },
    [fetchForCoords]
  );

  const refresh = useCallback(() => {
    const area = WEATHER_AREAS.find((a) => a.id === selectedAreaId) || WEATHER_AREAS[0];
    const lat = weather?.lat ?? area.lat;
    const lon = weather?.lon ?? area.lon;
    void fetchForCoords(
      lat,
      lon,
      {
        id: weather?.areaId || area.id,
        nameAr: weather?.areaNameAr || area.nameAr,
        nameEn: weather?.areaNameEn || area.nameEn,
      },
      true
    );
  }, [selectedAreaId, weather, fetchForCoords]);

  const useMyLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        setSelectedAreaIdState('gps');
        void fetchForCoords(
          pos.coords.latitude,
          pos.coords.longitude,
          { id: 'gps', nameAr: 'موقعي الحالي', nameEn: 'My Location' },
          true
        );
      },
      () => {
        setIsLocating(false);
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 300_000 }
    );
  }, [fetchForCoords]);

  useEffect(() => {
    const area = WEATHER_AREAS.find((a) => a.id === selectedAreaId) || WEATHER_AREAS[0];
    void fetchForCoords(area.lat, area.lon, area, false);
  }, [selectedAreaId, fetchForCoords]);

  return {
    weather,
    loading,
    error,
    unit,
    toggleUnit,
    selectedAreaId,
    selectArea,
    refresh,
    useMyLocation,
    isLocating,
  };
}
