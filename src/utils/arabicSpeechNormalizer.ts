/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const ONES = [
  'صفر',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];

const TENS = [
  '',
  'عشرة',
  'عشرون',
  'ثلاثون',
  'أربعون',
  'خمسون',
  'ستون',
  'سبعون',
  'ثمانون',
  'تسعون',
];

const HUNDREDS = [
  '',
  'مئة',
  'مئتان',
  'ثلاثمئة',
  'أربعمئة',
  'خمسمئة',
  'ستمئة',
  'سبعمئة',
  'ثمانمئة',
  'تسعمئة',
];

const HOURS_FEMININE = [
  'الثانية عشرة',
  'الواحدة',
  'الثانية',
  'الثالثة',
  'الرابعة',
  'الخامسة',
  'السادسة',
  'السابعة',
  'الثامنة',
  'التاسعة',
  'العاشرة',
  'الحادية عشرة',
  'الثانية عشرة',
];

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const ENGLISH_TERM_MAP: Array<[RegExp, string]> = [
  [/\bgemini\s*api\b/gi, 'خدمة الذكاء الاصطناعي'],
  [/\bgemini\b/gi, 'المساعد الذكي'],
  [/\bgoogle\s*ai\b/gi, 'خدمة الذكاء الاصطناعي'],
  [/\bai\s*studio\b/gi, 'منصة التشغيل السحابية'],
  [/\bsettings\s*>\s*secrets\b/gi, 'إعدادات المفاتيح السحابية'],
  [/\bcloud\s*sql\b/gi, 'قاعدة البيانات السحابية'],
  [/\bpostgresql\b/gi, 'قاعدة البيانات'],
  [/\bfirebase\b/gi, 'نظام التوثيق السحابي'],
  [/\bcsc\b/gi, 'ديوان الخدمة المدنية'],
  [/\bmoe\b/gi, 'العاصمة'],
  [/\bhr\b/gi, 'الموارد البشرية'],
  [/\bgps\b/gi, 'الموقع الجغرافي'],
  [/\botp\b/gi, 'رمز التحقق'],
  [/\bpin\b/gi, 'الرقم السري'],
  [/\bpdf\b/gi, 'ملف بي دي إف'],
  [/\bpwa\b/gi, 'التطبيق'],
  [/\bai\b/gi, 'الذكاء الاصطناعي'],
  [/\bid\b/gi, 'المعرف'],
  [/\bam\b/gi, 'صباحاً'],
  [/\bpm\b/gi, 'مساءً'],
];

export function convertIndicDigitsToAscii(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function integerToArabicWords(num: number): string {
  if (!Number.isFinite(num)) return '';
  const n = Math.trunc(Math.abs(num));
  if (n === 0) return 'صفر';
  if (n >= 1_000_000) {
    const millions = Math.floor(n / 1_000_000);
    const rem = n % 1_000_000;
    const mWord =
      millions === 1 ? 'مليون' : millions === 2 ? 'مليونان' : `${integerToArabicWords(millions)} ملايين`;
    return rem > 0 ? `${mWord} و${integerToArabicWords(rem)}` : mWord;
  }

  const parts: string[] = [];

  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;

  if (thousands > 0) {
    if (thousands === 1) {
      parts.push('ألف');
    } else if (thousands === 2) {
      parts.push('ألفان');
    } else if (thousands >= 3 && thousands <= 10) {
      parts.push(`${ONES[thousands]} آلاف`);
    } else {
      parts.push(`${belowThousandToWords(thousands)} ألف`);
    }
  }

  if (rest > 0) {
    parts.push(belowThousandToWords(rest));
  }

  return parts.join(' و');
}

function belowThousandToWords(n: number): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const segments: string[] = [];

  if (h > 0) {
    segments.push(HUNDREDS[h]);
  }

  if (rem > 0) {
    if (rem < 20) {
      segments.push(ONES[rem]);
    } else {
      const ones = rem % 10;
      const tens = Math.floor(rem / 10);
      if (ones > 0) {
        segments.push(`${ONES[ones]} و${TENS[tens]}`);
      } else {
        segments.push(TENS[tens]);
      }
    }
  }

  return segments.join(' و');
}

function formatArabicTimePhrase(hourRaw: number, minuteRaw: number, periodHint?: string): string {
  let periodLabel = '';
  let h12 = hourRaw;

  if (periodHint === 'ص' || periodHint === 'صباحاً' || periodHint === 'صباحا') {
    periodLabel = 'صباحاً';
    h12 = hourRaw % 12;
  } else if (periodHint === 'م' || periodHint === 'مساءً' || periodHint === 'مساءا') {
    periodLabel = 'مساءً';
    h12 = hourRaw % 12;
  } else if (hourRaw >= 12) {
    periodLabel = hourRaw >= 12 && hourRaw < 16 ? 'ظهراً' : 'مساءً';
    h12 = hourRaw % 12;
  } else {
    periodLabel = 'صباحاً';
    h12 = hourRaw % 12;
  }

  const hourWord = HOURS_FEMININE[h12] || HOURS_FEMININE[0];
  if (minuteRaw === 0) {
    return `الساعة ${hourWord} ${periodLabel}`.trim();
  }
  if (minuteRaw === 15) {
    return `الساعة ${hourWord} والربع ${periodLabel}`.trim();
  }
  if (minuteRaw === 30) {
    return `الساعة ${hourWord} والنصف ${periodLabel}`.trim();
  }
  const minuteWords =
    minuteRaw === 1
      ? 'دقيقة واحدة'
      : minuteRaw === 2
      ? 'دقيقتان'
      : minuteRaw <= 10
      ? `${integerToArabicWords(minuteRaw)} دقائق`
      : `${integerToArabicWords(minuteRaw)} دقيقة`;

  return `الساعة ${hourWord} و${minuteWords} ${periodLabel}`.trim();
}

/**
 * Ensures any written AI chat or support-ticket text uses clean Arabic terms
 * without stray English jargon or Latin abbreviations.
 */
export function sanitizeWrittenArabicText(rawText: string): string {
  let text = String(rawText || '').trim();
  if (!text) return '';

  for (const [pattern, arabicReplacement] of ENGLISH_TERM_MAP) {
    text = text.replace(pattern, arabicReplacement);
  }

  // Strip internal bracketed IDs like [task_1234] or [ttask_1234] if leaked
  text = text.replace(/\[(?:t?task|sess|ticket|pres)_[a-zA-Z0-9_]+\]/g, '');
  return text.replace(/[ \t]+\n/g, '\n').trim();
}

/**
 * Converts mixed Arabic text (numbers, times, dates, percentages, circulars, symbols,
 * and technical codes) into pure spoken Modern Standard Arabic prose suitable for TTS.
 */
export function verbalizeArabicForSpeech(rawText: string): string {
  let text = convertIndicDigitsToAscii(sanitizeWrittenArabicText(rawText));
  if (!text) return '';

  // Remove URLs, markdown syntax, emojis, and reference codes like MOE-AI-2026-1234 -> المرجع ...
  text = text
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/MOE-AI-(\d{4})-(\d+)/gi, (_m, y, num) => `المعاملة المرجعية رقم ${num} لسنة ${y}`)
    .replace(/KW-(?:IN|OUT)-\d+-(\d+)/gi, (_m, code) => `رمز التوثيق ${code}`)
    .replace(/[#*`_~>|[\]{}]/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ');

  // Normalize ISO dates: YYYY-MM-DD
  text = text.replace(/\b(20\d{2}|19\d{2})-(\d{1,2})-(\d{1,2})\b/g, (_m, y, mo, d) => {
    const dayNum = parseInt(d, 10);
    const monthIdx = parseInt(mo, 10) - 1;
    const yearNum = parseInt(y, 10);
    const monthName = ARABIC_MONTHS[monthIdx] || `شهر ${integerToArabicWords(monthIdx + 1)}`;
    return `${integerToArabicWords(dayNum)} من ${monthName} لسنة ${integerToArabicWords(yearNum)}`;
  });

  // Normalize slashed dates or decree/law numbers like 55/2024 or 4/4/1979
  text = text.replace(/\b(\d{1,2})\/(\d{1,2})\/(19\d{2}|20\d{2})\b/g, (_m, d, mo, y) => {
    const dayNum = parseInt(d, 10);
    const monthIdx = parseInt(mo, 10) - 1;
    const yearNum = parseInt(y, 10);
    const monthName = ARABIC_MONTHS[monthIdx] || `شهر ${integerToArabicWords(monthIdx + 1)}`;
    return `${integerToArabicWords(dayNum)} ${monthName} لسنة ${integerToArabicWords(yearNum)}`;
  });

  text = text.replace(/\b(\d{1,4})\/(19\d{2}|20\d{2})\b/g, (_m, num, year) => {
    return `${integerToArabicWords(parseInt(num, 10))} لسنة ${integerToArabicWords(parseInt(year, 10))}`;
  });

  // Verbalize times: HH:MM ص / م / صباحاً / مساءً or HH:MM
  text = text.replace(
    /\b(\d{1,2}):(\d{2})(?:\s*(ص|م|صباحاً|صباحا|مساءً|مساءا))?(?=\s|[.،!؟\n:]|$)/g,
    (_m, hStr, mStr, p) => {
      const h = parseInt(hStr, 10);
      const m = parseInt(mStr, 10);
      if (h > 23 || m > 59) return `${hStr} ${mStr}`;
      return formatArabicTimePhrase(h, m, p);
    }
  );

  // Verbalize percentages (e.g., 90% -> تسعون بالمئة)
  text = text.replace(/(\d+(?:\.\d+)?)\s*%/g, (_m, numStr) => {
    const [intPart, decPart] = String(numStr).split('.');
    const spokenInt = integerToArabicWords(parseInt(intPart, 10));
    if (decPart) {
      return `${spokenInt} فاصلة ${integerToArabicWords(parseInt(decPart, 10))} بالمئة`;
    }
    return `${spokenInt} بالمئة`;
  });

  // Verbalize comparison / math symbols
  text = text
    .replace(/≥/g, ' أكبر من أو يساوي ')
    .replace(/≤/g, ' أقل من أو يساوي ')
    .replace(/&/g, ' و ')
    .replace(/[•▪◦●]/g, '، ')
    .replace(/[·–—/]/g, '، ')
    .replace(/\+/g, ' زائد ');

  // Verbalize standalone decimals and integers (avoid giant phone/ID numbers over 6 digits by reading digit groups cleanly)
  text = text.replace(/\b(\d+)\.(\d+)\b/g, (_m, a, b) => {
    return `${integerToArabicWords(parseInt(a, 10))} فاصلة ${integerToArabicWords(parseInt(b, 10))}`;
  });

  text = text.replace(/\b\d+\b/g, (digits) => {
    if (digits.length > 6) {
      return digits
        .split('')
        .map((ch) => integerToArabicWords(parseInt(ch, 10)))
        .join(' ');
    }
    return integerToArabicWords(parseInt(digits, 10));
  });

  // Strip any leftover Latin letters so TTS engine never switches into English accent
  text = text.replace(/[A-Za-z]+/g, ' ');

  return text
    .replace(/\s*\n+\s*/g, '، ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/(?:،\s*){2,}/g, '، ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits verbalized pure Arabic text into clean chunks up to maxChars respecting Arabic punctuation.
 */
export function splitArabicSpeechChunks(verbalizedArabicText: string, maxChars = 175): string[] {
  const cleaned = String(verbalizedArabicText || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const rawSentences = cleaned.split(/(?<=[.!؟،:])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const sentence of rawSentences) {
    const part = sentence.trim();
    if (!part) continue;
    if ((current ? `${current} ${part}` : part).length <= maxChars) {
      current = current ? `${current} ${part}` : part;
    } else {
      if (current) chunks.push(current);
      if (part.length <= maxChars) {
        current = part;
      } else {
        const words = part.split(' ');
        let sub = '';
        for (const w of words) {
          if ((sub ? `${sub} ${w}` : w).length <= maxChars) {
            sub = sub ? `${sub} ${w}` : w;
          } else {
            if (sub) chunks.push(sub);
            sub = w;
          }
        }
        current = sub;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}
