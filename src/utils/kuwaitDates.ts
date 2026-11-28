/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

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
