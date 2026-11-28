/**
 * Shared Identity Normalization & Uniqueness Rules (Client & Server)
 * - Enforces 12-digit Kuwait Civil ID (converts Arabic-Indic digits to English)
 * - Unifies Arabic characters (Alif variants, Taa Marbouta, Alif Maqsura, Tashkeel, compound names)
 * - Blocks duplicate or similar trinomial (3-part) Arabic names
 */

export function convertArabicDigitsToEnglish(input: string | undefined | null): string {
  if (!input) return '';
  return input
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function normalizeKuwaitCivilId(raw: string | undefined | null): string {
  return convertArabicDigitsToEnglish(raw).replace(/\D/g, '').trim();
}

export function isValidKuwaitCivilId(raw: string | undefined | null): boolean {
  const clean = normalizeKuwaitCivilId(raw);
  return /^\d{12}$/.test(clean);
}

export function cleanExactFullName(name: string | undefined | null): string {
  return convertArabicDigitsToEnglish(name || '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeArabicIdentityName(name: string | undefined | null): string {
  if (!name) return '';
  let text = convertArabicDigitsToEnglish(name)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Strip diacritics & tatweel
    .replace(/(?:^|\s)[أادمص]\.\s*/g, ' ') // Strip dot-prefixed honorifics (e.g. د. أو أ.)
    .replace(/^(?:دكتور|أستاذ|استاذ|مهندس|الأستاذ|الاستاذ|الدكتور)\s+/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/[^\u0621-\u064Aa-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Merge common Arabic compound name prefixes so "عبد الله" matches "عبدالله"
  text = text.replace(/(?:^|\s)عبد\s+([^\s]+)/g, (_m, nextWord) => ` عبد${nextWord}`).trim();
  return text.replace(/\s+/g, ' ').trim();
}

export function getIdentityNameTokens(name: string | undefined | null): string[] {
  const normalized = normalizeArabicIdentityName(name);
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean);
}

export function getNamePartCount(name: string | undefined | null): number {
  return getIdentityNameTokens(name).length;
}

export function getTrinomialNameKey(name: string | undefined | null): string {
  const tokens = getIdentityNameTokens(name);
  if (tokens.length === 0) return '';
  if (tokens.length >= 3) {
    return tokens.slice(0, 3).join(' ');
  }
  return tokens.join(' ');
}

/**
 * Checks whether two user names conflict under:
 * 1) Full normalized Arabic name equality
 * 2) Trinomial (first 3 parts) normalized Arabic similarity
 */
export function doIdentityNamesConflict(
  nameA: string | undefined | null,
  nameB: string | undefined | null
): boolean {
  const normA = normalizeArabicIdentityName(nameA);
  const normB = normalizeArabicIdentityName(nameB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const tokensA = getIdentityNameTokens(nameA);
  const tokensB = getIdentityNameTokens(nameB);

  if (tokensA.length >= 3 && tokensB.length >= 3) {
    const triA = tokensA.slice(0, 3).join(' ');
    const triB = tokensB.slice(0, 3).join(' ');
    if (triA === triB) return true;
  }

  return false;
}

const REVOKED_DEMO_CIVIL_IDS = new Set<string>();

export function isRevokedDemoCivilId(raw: string | undefined | null): boolean {
  const clean = normalizeKuwaitCivilId(raw);
  return Boolean(clean && REVOKED_DEMO_CIVIL_IDS.has(clean));
}

export function isPermanentRootAdminIdentity(input: {
  id?: string;
  appUserId?: string;
  civilId?: string;
  name?: string;
  email?: string;
}): boolean {
  const appId = (input.appUserId || input.id || '').trim();
  const civil = normalizeKuwaitCivilId(input.civilId);
  const cleanEmail = (input.email || '').trim().toLowerCase();
  const normName = normalizeArabicIdentityName(input.name);
  return (
    appId === 'user_1' ||
    civil === '290031501234' ||
    cleanEmail === 'aiahmadxx7@gmail.com' ||
    doIdentityNamesConflict(input.name, 'أحمد ناجي الحبيشي') ||
    normName === 'مدير النظام' ||
    normName === 'مدير النظام المعتمد'
  );
}

