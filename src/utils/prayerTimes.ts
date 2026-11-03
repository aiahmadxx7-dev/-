/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { KuwaitPrayerTimeItem } from '../types.ts';

// Kuwait Coordinates
export const KUWAIT_COORDINATES = {
  latitude: 29.3759,
  longitude: 47.9774,
  timezone: 3, // GMT+3
  nameAr: 'دولة الكويت - العاصمة',
  qiblaBearing: 241, // 241 degrees (West-Southwest towards Makkah)
};

/**
 * Astronomical calculation for prayer times in Kuwait
 */
function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

function fixAngle(a: number): number {
  a = a - 360 * Math.floor(a / 360);
  return a < 0 ? a + 360 : a;
}

function fixHour(a: number): number {
  a = a - 24 * Math.floor(a / 24);
  return a < 0 ? a + 24 : a;
}

/**
 * Compute Sun's position and equation of time
 */
function sunPosition(julianDay: number) {
  const D = julianDay - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(toRadians(g)) + 0.02 * Math.sin(toRadians(2 * g)));
  const e = 23.439 - 0.00000036 * D;
  const d = toDegrees(Math.asin(Math.sin(toRadians(e)) * Math.sin(toRadians(L))));
  let RA = toDegrees(Math.atan2(Math.cos(toRadians(e)) * Math.sin(toRadians(L)), Math.cos(toRadians(L)))) / 15;
  RA = fixHour(RA);
  const eqT = q / 15 - RA;
  return { declination: d, equationOfTime: eqT };
}

function julian(year: number, month: number, day: number): number {
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
}

/**
 * Calculate prayer times for a specific date in Kuwait
 */
export function calculateKuwaitPrayerTimes(targetDate: Date = new Date()): {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
} {
  const year = targetDate.getFullYear();
  const month = targetDate.getMonth() + 1;
  const day = targetDate.getDate();

  const jd = julian(year, month, day);
  const { declination, equationOfTime } = sunPosition(jd);

  const lat = KUWAIT_COORDINATES.latitude;
  const lon = KUWAIT_COORDINATES.longitude;
  const tz = KUWAIT_COORDINATES.timezone;

  // Mid-day (Dhuhr)
  const dhuhrHour = fixHour(12 + tz - lon / 15 - equationOfTime);

  // Fajr (Kuwait Awqaf angle: 18.0 degrees below horizon)
  const fajrAngle = 18.0;
  const cosFajr =
    (-Math.sin(toRadians(fajrAngle)) - Math.sin(toRadians(lat)) * Math.sin(toRadians(declination))) /
    (Math.cos(toRadians(lat)) * Math.cos(toRadians(declination)));
  const fajrDiff = toDegrees(Math.acos(Math.max(-1, Math.min(1, cosFajr)))) / 15;
  const fajrHour = dhuhrHour - fajrDiff;

  // Sunrise (Sun center 0.833 degrees below horizon for refraction)
  const sunriseAngle = 0.833;
  const cosSunrise =
    (-Math.sin(toRadians(sunriseAngle)) - Math.sin(toRadians(lat)) * Math.sin(toRadians(declination))) /
    (Math.cos(toRadians(lat)) * Math.cos(toRadians(declination)));
  const sunriseDiff = toDegrees(Math.acos(Math.max(-1, Math.min(1, cosSunrise)))) / 15;
  const sunriseHour = dhuhrHour - sunriseDiff;

  // Asr (Standard / Shafi'i shadow factor = 1)
  const asrAlt = toDegrees(
    Math.atan(1 / (1 + Math.tan(toRadians(Math.abs(lat - declination))))),
  );
  const cosAsr =
    (Math.sin(toRadians(asrAlt)) - Math.sin(toRadians(lat)) * Math.sin(toRadians(declination))) /
    (Math.cos(toRadians(lat)) * Math.cos(toRadians(declination)));
  const asrDiff = toDegrees(Math.acos(Math.max(-1, Math.min(1, cosAsr)))) / 15;
  const asrHour = dhuhrHour + asrDiff;

  // Maghrib (Sunset)
  const sunsetDiff = sunriseDiff;
  const maghribHour = dhuhrHour + sunsetDiff;

  // Isha (Kuwait Awqaf angle: 18.0 degrees)
  const ishaAngle = 18.0;
  const cosIsha =
    (-Math.sin(toRadians(ishaAngle)) - Math.sin(toRadians(lat)) * Math.sin(toRadians(declination))) /
    (Math.cos(toRadians(lat)) * Math.cos(toRadians(declination)));
  const ishaDiff = toDegrees(Math.acos(Math.max(-1, Math.min(1, cosIsha)))) / 15;
  const ishaHour = dhuhrHour + ishaDiff;

  function toDate(hourFloat: number): Date {
    const d = new Date(targetDate);
    const totalMinutes = Math.round(hourFloat * 60);
    const hours = Math.floor(totalMinutes / 60) % 24;
    const minutes = totalMinutes % 60;
    d.setHours(hours, minutes, 0, 0);
    return d;
  }

  return {
    fajr: toDate(fajrHour),
    sunrise: toDate(sunriseHour),
    dhuhr: toDate(dhuhrHour),
    asr: toDate(asrHour),
    maghrib: toDate(maghribHour),
    isha: toDate(ishaHour),
  };
}

/**
 * Format a Date to Arabic 12-hour string (e.g. "04:52 ص" or "11:45 ص")
 */
export function formatArabicTime(date: Date): string {
  let hours = date.getHours();
  const minutes = date.getMinutes();
  const isPm = hours >= 12;
  const suffix = isPm ? 'م' : 'ص';

  hours = hours % 12;
  if (hours === 0) hours = 12;

  const hoursStr = hours < 10 ? `0${hours}` : `${hours}`;
  const minutesStr = minutes < 10 ? `0${minutes}` : `${minutes}`;

  return `${hoursStr}:${minutesStr} ${suffix}`;
}

/**
 * Get structured prayer items with next prayer highlighted
 */
export function getKuwaitPrayerItems(now: Date = new Date()): {
  items: KuwaitPrayerTimeItem[];
  nextPrayer: KuwaitPrayerTimeItem;
  remainingMs: number;
  timeToNextFormatted: string;
} {
  const times = calculateKuwaitPrayerTimes(now);
  const nowMs = now.getTime();

  const list: { key: KuwaitPrayerTimeItem['key']; nameAr: string; dateObj: Date }[] = [
    { key: 'fajr', nameAr: 'الفجر', dateObj: times.fajr },
    { key: 'sunrise', nameAr: 'الشروق', dateObj: times.sunrise },
    { key: 'dhuhr', nameAr: 'الظهر', dateObj: times.dhuhr },
    { key: 'asr', nameAr: 'العصر', dateObj: times.asr },
    { key: 'maghrib', nameAr: 'المغرب', dateObj: times.maghrib },
    { key: 'isha', nameAr: 'العشاء', dateObj: times.isha },
  ];

  // Find next prayer
  let nextItemIndex = -1;
  for (let i = 0; i < list.length; i++) {
    if (list[i].dateObj.getTime() > nowMs) {
      nextItemIndex = i;
      break;
    }
  }

  let nextPrayerDate: Date;
  let nextKey: KuwaitPrayerTimeItem['key'];
  let nextNameAr: string;

  if (nextItemIndex !== -1) {
    nextPrayerDate = list[nextItemIndex].dateObj;
    nextKey = list[nextItemIndex].key;
    nextNameAr = list[nextItemIndex].nameAr;
  } else {
    // Tomorrow's Fajr
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowTimes = calculateKuwaitPrayerTimes(tomorrow);
    nextPrayerDate = tomorrowTimes.fajr;
    nextKey = 'fajr';
    nextNameAr = 'الفجر (غداً)';
  }

  const remainingMs = Math.max(0, nextPrayerDate.getTime() - nowMs);
  const remainingHours = Math.floor(remainingMs / (1000 * 60 * 60));
  const remainingMinutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
  const remainingSeconds = Math.floor((remainingMs % (1000 * 60)) / 1000);

  let timeToNextFormatted = '';
  if (remainingHours > 0) {
    timeToNextFormatted = `${remainingHours} س و ${remainingMinutes} د`;
  } else if (remainingMinutes > 0) {
    timeToNextFormatted = `${remainingMinutes} دقيقة و ${remainingSeconds} ثانية`;
  } else {
    timeToNextFormatted = `${remainingSeconds} ثانية`;
  }

  const items: KuwaitPrayerTimeItem[] = list.map((item, idx) => {
    const isPassed = item.dateObj.getTime() <= nowMs;
    const isNext = idx === nextItemIndex || (nextItemIndex === -1 && item.key === 'fajr');
    return {
      id: item.key,
      key: item.key,
      nameAr: item.nameAr,
      timeStr: formatArabicTime(item.dateObj),
      dateObj: item.dateObj,
      isPassed,
      isNext,
    };
  });

  const nextPrayer: KuwaitPrayerTimeItem = {
    id: nextKey,
    key: nextKey,
    nameAr: nextNameAr,
    timeStr: formatArabicTime(nextPrayerDate),
    dateObj: nextPrayerDate,
    isPassed: false,
    isNext: true,
  };

  return {
    items,
    nextPrayer,
    remainingMs,
    timeToNextFormatted,
  };
}

/**
 * Format Hijri Date for Kuwait
 */
export function getKuwaitHijriDate(date: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('ar-KW-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return formatter.format(date);
  } catch {
    return '١٤ جمادى الأولى ١٤٤٨ هـ';
  }
}

/**
 * Format Gregorian Date in Arabic
 */
export function getKuwaitGregorianDate(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('ar-KW', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString('ar');
  }
}
