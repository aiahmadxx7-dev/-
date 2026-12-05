/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Format Hijri Date for Kuwait (Arabic or English)
 */
export function getKuwaitHijriDate(
  date: Date = new Date(),
  lang: 'ar' | 'en' = 'ar'
): string {
  try {
    const locale =
      lang === 'en' ? 'en-US-u-ca-islamic-umalqura' : 'ar-KW-u-ca-islamic-umalqura';
    const formatter = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return formatter.format(date);
  } catch {
    return lang === 'en' ? 'Islamic Calendar' : '١٤ جمادى الأولى ١٤٤٨ هـ';
  }
}

/**
 * Format Gregorian Date (Arabic or English)
 */
export function getKuwaitGregorianDate(
  date: Date = new Date(),
  lang: 'ar' | 'en' = 'ar'
): string {
  try {
    const locale = lang === 'en' ? 'en-US' : 'ar-KW';
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString(lang === 'en' ? 'en-US' : 'ar');
  }
}
