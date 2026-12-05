/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { SchoolStageType } from '../types.ts';
import { TabType } from '../components/Navigation.tsx';
import { TimetableTabType } from '../components/AllStagesSchoolTimetable.tsx';
import { getActiveAppSessionToken, getCurrentGoogleIdToken } from '../lib/cloudSync.ts';

import {
  APP_OFFICIAL_WEB_URL,
  APP_DEV_PREVIEW_URL,
  APP_RELEASE_TAG,
} from './appVersion.ts';

export const APP_SHARED_URL = APP_OFFICIAL_WEB_URL;

export const APP_DEV_URL = APP_DEV_PREVIEW_URL;

export const CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY = 'injaz_custom_official_web_url_v1';
export const OFFICIAL_WEB_URL_UPDATED_EVENT = 'injaz:official-web-url-updated';

const EXTERNAL_TRACKING_PARAMS = [
  'sa',
  'ust',
  'usg',
  'ved',
  'opi',
  'ei',
  'source',
  'rct',
  'cd',
  'cad',
  'uact',
  'fbclid',
  'gclid',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
];

export function isRedirectWrapperUrl(rawUrl: string): boolean {
  const candidate = (rawUrl || '').trim();
  if (!candidate) return false;
  try {
    const parsed = new URL(/^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    if ((/(^|\.)google\.[a-z.]+$/i.test(host) && path === '/url') && (parsed.searchParams.has('q') || parsed.searchParams.has('url'))) {
      return true;
    }
    if ((host === 'l.facebook.com' || host === 'lm.facebook.com' || host === 'l.instagram.com') && parsed.searchParams.has('u')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function unwrapRedirectWebUrl(rawUrl: string): string {
  let candidate = (rawUrl || '').trim();
  if (!candidate) return '';

  // Prevent infinite loops on nested redirect wrappers (up to 3 hops)
  for (let hop = 0; hop < 3; hop += 1) {
    if (!/^https?:\/\//i.test(candidate) && /^[a-z0-9.-]+\.[a-z]{2,}/i.test(candidate)) {
      candidate = `https://${candidate}`;
    }
    try {
      const parsed = new URL(candidate);
      const host = parsed.hostname.toLowerCase();
      const path = parsed.pathname.toLowerCase();

      if (/(^|\.)google\.[a-z.]+$/i.test(host) && path === '/url') {
        const extracted = parsed.searchParams.get('q') || parsed.searchParams.get('url');
        if (extracted && extracted.trim()) {
          candidate = extracted.trim();
          continue;
        }
      }

      if (
        (host === 'l.facebook.com' || host === 'lm.facebook.com' || host === 'l.instagram.com') &&
        parsed.searchParams.has('u')
      ) {
        const extracted = parsed.searchParams.get('u');
        if (extracted && extracted.trim()) {
          candidate = extracted.trim();
          continue;
        }
      }
      break;
    } catch {
      break;
    }
  }

  return candidate;
}

export function normalizeValidWebUrl(rawUrl: string): string | null {
  let candidate = unwrapRedirectWebUrl(rawUrl);
  if (!candidate) return null;
  if (!/^https?:\/\//i.test(candidate) && /^[a-z0-9.-]+\.[a-z]{2,}/i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return null;
    }
    // Never allow a Google Redirect Notice wrapper URL to be saved or shared
    if (/(^|\.)google\.[a-z.]+$/i.test(parsed.hostname) && parsed.pathname.toLowerCase() === '/url') {
      return null;
    }
    for (const param of EXTERNAL_TRACKING_PARAMS) {
      parsed.searchParams.delete(param);
    }
    return parsed.pathname === '/' && !parsed.search && !parsed.hash
      ? parsed.origin
      : parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function stripExternalTrackingParamsFromCurrentUrl(): void {
  if (typeof window === 'undefined' || !window.history || !window.location) return;
  try {
    const current = new URL(window.location.href);
    let changed = false;
    for (const param of EXTERNAL_TRACKING_PARAMS) {
      if (current.searchParams.has(param)) {
        current.searchParams.delete(param);
        changed = true;
      }
    }
    if (changed) {
      const cleanPath =
        current.pathname +
        (current.searchParams.toString() ? `?${current.searchParams.toString()}` : '') +
        current.hash;
      window.history.replaceState(window.history.state, '', cleanPath || '/');
    }
  } catch {
    // Ignore history API restrictions
  }
}

export function downloadDirectDesktopShortcut(rawUrl: string): void {
  if (typeof document === 'undefined') return;
  const cleanUrl = normalizeValidWebUrl(rawUrl) || APP_OFFICIAL_WEB_URL;
  const content = `[InternetShortcut]\r\nURL=${cleanUrl}\r\n`;
  const blob = new Blob([content], { type: 'application/internet-shortcut;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = 'Injaz-Direct-Open.url';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
}

export function getOfficialWebUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY);
      if (saved) {
        const normalized = normalizeValidWebUrl(saved);
        if (normalized && !normalized.includes('remix-remix-8636.ai.studio')) {
          return normalized;
        }
        if (normalized && normalized.includes('remix-remix-8636.ai.studio')) {
          localStorage.removeItem(CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY);
        }
      }
      const origin = window.location.origin;
      const host = window.location.hostname || '';
      const isPreviewOrLocal =
        !origin.startsWith('http') ||
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host.startsWith('ais-dev-') ||
        host.startsWith('ais-pre-');
      if (!isPreviewOrLocal) {
        return origin.replace(/\/+$/, '');
      }
    } catch {
      // Ignore storage access errors
    }
  }
  return APP_OFFICIAL_WEB_URL;
}

export function isCustomOfficialWebUrlActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem(CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY);
    if (!saved) return false;
    const normalized = normalizeValidWebUrl(saved);
    return Boolean(normalized && normalized !== APP_OFFICIAL_WEB_URL);
  } catch {
    return false;
  }
}

function broadcastOfficialWebUrlChanged(url: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(OFFICIAL_WEB_URL_UPDATED_EVENT, { detail: { url } }));
  } catch {
    // Ignore event dispatch errors
  }
}

export function saveOfficialWebUrlLocal(rawUrl: string): {
  ok: boolean;
  url: string;
  error?: string;
} {
  const normalized = normalizeValidWebUrl(rawUrl);
  if (!normalized) {
    return {
      ok: false,
      url: getOfficialWebUrl(),
      error: 'يرجى إدخال رابط ويب صحيح يبدأ بـ https:// أو http://.',
    };
  }
  try {
    if (normalized === APP_OFFICIAL_WEB_URL) {
      localStorage.removeItem(CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY);
    } else {
      localStorage.setItem(CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY, normalized);
    }
  } catch {
    // Ignore storage quota errors
  }
  broadcastOfficialWebUrlChanged(normalized);
  return { ok: true, url: normalized };
}

export function resetOfficialWebUrlLocal(): string {
  try {
    localStorage.removeItem(CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  broadcastOfficialWebUrlChanged(APP_OFFICIAL_WEB_URL);
  return APP_OFFICIAL_WEB_URL;
}

export function syncOfficialWebUrlFromServerInfo(
  serverOfficialUrl?: string,
  isCustomFromServer?: boolean
): string {
  const normalizedServer = serverOfficialUrl ? normalizeValidWebUrl(serverOfficialUrl) : null;
  if (!normalizedServer) return getOfficialWebUrl();

  try {
    if (isCustomFromServer === true && normalizedServer !== APP_OFFICIAL_WEB_URL) {
      const current = localStorage.getItem(CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY);
      if (current !== normalizedServer) {
        localStorage.setItem(CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY, normalizedServer);
        broadcastOfficialWebUrlChanged(normalizedServer);
      }
      return normalizedServer;
    }

    if (isCustomFromServer === false) {
      const hadLocalCustom = localStorage.getItem(CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY);
      if (hadLocalCustom) {
        localStorage.removeItem(CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY);
        broadcastOfficialWebUrlChanged(APP_OFFICIAL_WEB_URL);
      }
      return APP_OFFICIAL_WEB_URL;
    }
  } catch {
    // Ignore storage errors
  }

  return getOfficialWebUrl();
}

export async function persistOfficialWebUrlOnServer(
  officialWebUrl: string,
  adminCredentials?: { civilId?: string; pin?: string }
): Promise<{ ok: boolean; officialWebUrl: string; serverSynced: boolean; error?: string }> {
  const localSave = saveOfficialWebUrlLocal(officialWebUrl);
  if (!localSave.ok) {
    return {
      ok: false,
      officialWebUrl: localSave.url,
      serverSynced: false,
      error: localSave.error,
    };
  }

  try {
    const token = await getCurrentGoogleIdToken();
    const sessionToken = getActiveAppSessionToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    } else if (sessionToken) {
      headers['x-app-session-token'] = sessionToken;
    }
    const res = await fetch('/api/app/official-url', {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        officialWebUrl: localSave.url,
        civilId: adminCredentials?.civilId || '',
        pin: adminCredentials?.pin || '',
      }),
    });
    if (!res.ok) {
      return {
        ok: true,
        officialWebUrl: localSave.url,
        serverSynced: false,
      };
    }
    const data = await res.json();
    const finalUrl = normalizeValidWebUrl(data?.officialWebUrl) || localSave.url;
    return { ok: true, officialWebUrl: finalUrl, serverSynced: true };
  } catch {
    return { ok: true, officialWebUrl: localSave.url, serverSynced: false };
  }
}

export async function resetOfficialWebUrlOnServer(adminCredentials?: {
  civilId?: string;
  pin?: string;
}): Promise<{ ok: boolean; officialWebUrl: string; serverSynced: boolean }> {
  const resetUrl = resetOfficialWebUrlLocal();
  try {
    const token = await getCurrentGoogleIdToken();
    const sessionToken = getActiveAppSessionToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    } else if (sessionToken) {
      headers['x-app-session-token'] = sessionToken;
    }
    const res = await fetch('/api/app/official-url', {
      method: 'DELETE',
      headers,
      body: JSON.stringify({
        civilId: adminCredentials?.civilId || '',
        pin: adminCredentials?.pin || '',
      }),
    });
    return { ok: true, officialWebUrl: resetUrl, serverSynced: res.ok };
  } catch {
    return { ok: true, officialWebUrl: resetUrl, serverSynced: false };
  }
}

export function useOfficialWebUrl(): string {
  const [url, setUrl] = useState<string>(() => getOfficialWebUrl());

  useEffect(() => {
    const refresh = () => {
      setUrl(getOfficialWebUrl());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === CUSTOM_OFFICIAL_WEB_URL_STORAGE_KEY || e.key === null) {
        refresh();
      }
    };
    window.addEventListener(OFFICIAL_WEB_URL_UPDATED_EVENT, refresh);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(OFFICIAL_WEB_URL_UPDATED_EVENT, refresh);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return url;
}

export function getPreferredWebAppUrl(): string {
  return getOfficialWebUrl();
}

export type QuickShareLinkType = 'home' | 'install';

export function buildQuickShareWebLink({
  baseUrl,
  linkType,
}: {
  baseUrl: string;
  linkType: QuickShareLinkType;
}): string {
  const cleanBase = (
    normalizeValidWebUrl(baseUrl) ||
    normalizeValidWebUrl(getOfficialWebUrl()) ||
    APP_OFFICIAL_WEB_URL
  ).replace(/\/+$/, '');
  if (linkType === 'home') {
    return cleanBase;
  }
  try {
    const parsed = new URL(cleanBase);
    parsed.searchParams.set('install', '1');
    return parsed.toString();
  } catch {
    return `${cleanBase}?install=1`;
  }
}

export type AppDeepLinkTarget =
  | 'home'
  | 'attendance'
  | 'teacherAttendance'
  | 'overtime'
  | 'leaves'
  | 'excellentWorkDays'
  | 'circulars'
  | 'tasks'
  | 'achievements'
  | 'aiAssistant'
  | 'services'
  | 'calendar'
  | 'suggestions';

export type TeacherSectionParam =
  | 'quotas'
  | 'presence'
  | 'excellentDays'
  | 'tasks';

export interface DeepLinkDestinationItem {
  id: AppDeepLinkTarget;
  label: string;
  shortLabel: string;
  description: string;
  tab: TabType;
  teacherSection?: TeacherSectionParam;
  supportsStage?: boolean;
}

export const APP_DEEP_LINK_DESTINATIONS: DeepLinkDestinationItem[] = [
  {
    id: 'home',
    label: 'الصفحة الرئيسية للتطبيق',
    shortLabel: 'الرئيسية',
    description: 'الرابط العام لفتح بوابة إنجاز الوظيفي بالكامل عبر الويب أو الهاتف',
    tab: 'home',
  },
  {
    id: 'attendance',
    label: 'بصمة الحضور والتواجد والانصراف (النشرة 55)',
    shortLabel: 'البصمة',
    description: 'تسجيل بصمات الحضور والتواجد (سقف 10:01 – 11:00 ص) والانصراف وفق النشرة 55',
    tab: 'attendance',
  },
  {
    id: 'teacherAttendance',
    label: 'بصمة المعلمين والدوام المرن (جميع المراحل)',
    shortLabel: 'بصمة المعلمين',
    description: 'بصمة الحضور والتواجد والانصراف والاستئذان للمراحل الأربع (رياض الأطفال، الابتدائي، المتوسط، الثانوي)',
    tab: 'teacherAttendance',
    supportsStage: true,
  },
  {
    id: 'overtime',
    label: 'حساب الأيام الفعلية للأعمال الإضافية (مع خانة الجمعة)',
    shortLabel: 'الأعمال الإضافية',
    description: 'قراءة كشوف الأعمال الإضافية وفرز الأيام العادية (الأحد–الخميس والسبت) عن خانة يوم الجمعة المستقلة',
    tab: 'overtime',
  },
  {
    id: 'leaves',
    label: 'دليل أنواع الإجازات ومدتها وشروطها (مع نموذج الطلب)',
    shortLabel: 'الإجازات',
    description: 'الدليل المعتمد لجميع أنواع الإجازات الـ 17 بالتصفية حسب الراتب ومعاينة النشرة مكبرة وتعبئة نموذج الطلب',
    tab: 'leaves',
  },
  {
    id: 'calendar',
    label: 'الرزنامة والتقويم الدراسي الرسمي (مزامنة مباشرة)',
    shortLabel: 'الرزنامة',
    description: 'التقويم الدراسي التفاعلي لمواعيد بدء الدوام والامتحانات والعطل والتسجيل مع التصدير للتقويم',
    tab: 'calendar',
  },
  {
    id: 'excellentWorkDays',
    label: 'عدد الأيام الفعلية للأعمال الممتازة للمعلمين',
    shortLabel: 'الأيام الفعلية',
    description: 'الجدول المعتمد (128 / 131 / 141 / 144 يوماً) وحاسبة خصم الغياب والاستحقاق',
    tab: 'services',
    teacherSection: 'excellentDays',
    supportsStage: true,
  },
  {
    id: 'aiAssistant',
    label: 'المساعد الذكي التنفيذي ولوائح الخدمة المدنية',
    shortLabel: 'المساعد الذكي',
    description: 'استشارات فورية لقوانين الخدمة المدنية والقرارات الوزارية وحساب الدوام',
    tab: 'aiAssistant',
  },
  {
    id: 'circulars',
    label: 'النشرات والقرارات الوزارية',
    shortLabel: 'النشرات',
    description: 'أرشيف التعميمات والقرارات واللوائح الإدارية المعتمدة',
    tab: 'circulars',
  },
  {
    id: 'tasks',
    label: 'المهام اليومية وإدارة الإنجاز',
    shortLabel: 'المهام',
    description: 'متابعة التكليفات والمهام اليومية المجدولة',
    tab: 'tasks',
  },
  {
    id: 'achievements',
    label: 'سجل الإنجازات وشهادات التميز',
    shortLabel: 'الإنجازات',
    description: 'توثيق الإنجازات المهنية واستعراض الشهادات المعتمدة',
    tab: 'achievements',
  },
  {
    id: 'services',
    label: 'بوابة الخدمات والنماذج الإدارية',
    shortLabel: 'الخدمات',
    description: 'دليل المدارس ونماذج الاستئذان والإجازات وحاسبة الدوام',
    tab: 'services',
  },
  {
    id: 'suggestions',
    label: 'الاقتراحات والاستفسارات',
    shortLabel: 'الاقتراحات',
    description: 'إرسال المقترحات التطويرية والاستفسارات ومتابعة الرد الرسمي مباشرة',
    tab: 'suggestions',
  },
];

const VALID_TABS: ReadonlySet<TabType> = new Set<TabType>([
  'home',
  'attendance',
  'teacherAttendance',
  'overtime',
  'leaves',
  'calendar',
  'tasks',
  'achievements',
  'aiAssistant',
  'services',
  'circulars',
  'suggestions',
]);

const VALID_TEACHER_SECTIONS: ReadonlySet<TeacherSectionParam> = new Set<TeacherSectionParam>([
  'quotas',
  'presence',
  'excellentDays',
  'tasks',
]);

const VALID_STAGES: ReadonlySet<TimetableTabType> = new Set<TimetableTabType>([
  'رياض أطفال',
  'ابتدائي',
  'متوسط',
  'ثانوي',
  'flexible',
  'compare',
]);

export interface ParsedAppDeepLink {
  tab: TabType;
  teacherSection: TeacherSectionParam;
  teacherStage: TimetableTabType;
  hasDeepLink: boolean;
  openInstallModal: boolean;
}

export function buildAppDeepLink({
  baseUrl,
  target,
  stage,
}: {
  baseUrl: string;
  target: AppDeepLinkTarget;
  stage?: SchoolStageType;
}): string {
  const dest =
    APP_DEEP_LINK_DESTINATIONS.find((item) => item.id === target) ||
    APP_DEEP_LINK_DESTINATIONS[0];

  const cleanBase = (
    normalizeValidWebUrl(baseUrl) ||
    normalizeValidWebUrl(getOfficialWebUrl()) ||
    APP_OFFICIAL_WEB_URL
  ).replace(/\/+$/, '');
  if (dest.id === 'home') {
    return cleanBase;
  }

  try {
    const url = new URL(cleanBase);
    url.searchParams.set('tab', dest.tab);
    if (dest.teacherSection) {
      url.searchParams.set('section', dest.teacherSection);
    }
    if (dest.supportsStage && stage) {
      url.searchParams.set('stage', stage);
    }
    return url.toString();
  } catch {
    const params = new URLSearchParams();
    params.set('tab', dest.tab);
    if (dest.teacherSection) params.set('section', dest.teacherSection);
    if (dest.supportsStage && stage) params.set('stage', stage);
    return `${cleanBase}?${params.toString()}`;
  }
}

export function parseAppDeepLinkFromUrl(search?: string): ParsedAppDeepLink {
  const rawSearch =
    typeof search === 'string'
      ? search
      : typeof window !== 'undefined'
      ? window.location.search
      : '';

  const fallback: ParsedAppDeepLink = {
    tab: 'home',
    teacherSection: 'quotas',
    teacherStage: 'متوسط',
    hasDeepLink: false,
    openInstallModal: false,
  };

  if (!rawSearch) return fallback;

  try {
    const params = new URLSearchParams(rawSearch);
    const rawTab = params.get('tab');
    const rawSection = params.get('section') as TeacherSectionParam | null;
    const rawStage = params.get('stage') as TimetableTabType | null;
    const rawInstall = (params.get('install') || '').trim().toLowerCase();
    const rawAction = (params.get('action') || '').trim().toLowerCase();
    const openInstallModal =
      rawInstall === '1' || rawInstall === 'true' || rawAction === 'install';

    const tab: TabType =
      rawTab && VALID_TABS.has(rawTab as TabType)
        ? (rawTab as TabType)
        : rawSection === 'excellentDays'
        ? 'services'
        : 'home';
    const parsedSection =
      rawSection && VALID_TEACHER_SECTIONS.has(rawSection) ? rawSection : 'quotas';
    const teacherSection: TeacherSectionParam =
      parsedSection === 'presence' ? 'quotas' : parsedSection;
    const teacherStage = rawStage && VALID_STAGES.has(rawStage) ? rawStage : 'متوسط';

    const hasDeepLink = Boolean(
      (rawTab && (VALID_TABS.has(rawTab as TabType) || rawTab === 'teacherTasks')) ||
        (rawSection && VALID_TEACHER_SECTIONS.has(rawSection)) ||
        (rawStage && VALID_STAGES.has(rawStage))
    );

    return {
      tab,
      teacherSection,
      teacherStage,
      hasDeepLink,
      openInstallModal,
    };
  } catch {
    return fallback;
  }
}

export function buildWhatsAppInviteMessage({
  target,
  url,
  stage,
}: {
  target: AppDeepLinkTarget;
  url: string;
  stage?: SchoolStageType;
}): string {
  const dest =
    APP_DEEP_LINK_DESTINATIONS.find((item) => item.id === target) ||
    APP_DEEP_LINK_DESTINATIONS[0];

  const stagePart =
    dest.supportsStage && stage
      ? ` — مرحلة (${stage === 'رياض أطفال' ? 'رياض الأطفال' : stage})`
      : '';

  const targetLine =
    dest.id === 'home'
      ? `رابط التطبيق ويب الرسمي المباشر (الإصدار المحدث ${APP_RELEASE_TAG}):`
      : `الوجهة المباشرة (${APP_RELEASE_TAG}): ${dest.label}${stagePart}`;

  return [
    'تطبيق إنجـــاز الوظيفي | العاصمة',
    targetLine,
    url,
    'يعمل فوراً عبر متصفح الويب مع إمكانية التحديث الفوري وإضافته للشاشة الرئيسية على الهاتف.',
  ].join('\n');
}

export function buildQuickWhatsAppShareMessage({
  linkType,
  url,
}: {
  linkType: QuickShareLinkType;
  url: string;
}): string {
  if (linkType === 'install') {
    return [
      'تطبيق إنجـــاز الوظيفي | العاصمة',
      `رابط الإضافة للشاشة الرئيسية على الهاتف (${APP_RELEASE_TAG}):`,
      url,
      'افتح الرابط في متصفح الهاتف (Chrome أو Safari) لإضافة التطبيق إلى الشاشة الرئيسية فوراً.',
    ].join('\n');
  }
  return [
    'تطبيق إنجـــاز الوظيفي | العاصمة',
    `رابط المشاركة السريع للشاشة الرئيسية (${APP_RELEASE_TAG}):`,
    url,
    'افتح الرابط للدخول المباشر عبر الويب أو إضافته إلى الشاشة الرئيسية لجهازك.',
  ].join('\n');
}

export function buildWhatsAppShareHref(message: string): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
}

export async function generateQrDataUrl(url: string): Promise<string> {
  const QRCode = (await import('qrcode')).default;
  return QRCode.toDataURL(url, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

export async function downloadBrandedQrPng({
  url,
  target,
  stage,
  customTitle,
  fileSlug,
}: {
  url: string;
  target: AppDeepLinkTarget;
  stage?: SchoolStageType;
  customTitle?: string;
  fileSlug?: string;
}): Promise<void> {
  if (typeof document === 'undefined') return;
  const QRCode = (await import('qrcode')).default;

  const dest =
    APP_DEEP_LINK_DESTINATIONS.find((item) => item.id === target) ||
    APP_DEEP_LINK_DESTINATIONS[0];

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, url, {
    width: 420,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });

  const width = 560;
  const height = 670;
  const cardCanvas = document.createElement('canvas');
  cardCanvas.width = width;
  cardCanvas.height = height;

  const ctx = cardCanvas.getContext('2d');
  if (!ctx) return;

  // Clean crisp white printable card background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Outer hairline border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, width - 24, height - 24);

  // Top dark-emerald brand band
  ctx.fillStyle = '#065f46';
  ctx.fillRect(12, 12, width - 24, 96);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('تطبيق إنجـــاز الوظيفي', width / 2, 54);

  ctx.fillStyle = '#d1fae5';
  ctx.font = '600 15px sans-serif';
  ctx.fillText('العاصمة', width / 2, 84);

  // Destination title above QR
  const stageSuffix =
    dest.supportsStage && stage
      ? ` (${stage === 'رياض أطفال' ? 'رياض الأطفال' : stage})`
      : '';
  const headingText = customTitle?.trim() || `${dest.label}${stageSuffix}`;
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(headingText, width / 2, 146);

  // QR Frame border + centered QR code
  const qrSize = 400;
  const qrX = (width - qrSize) / 2;
  const qrY = 170;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);

  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // Caption & URL footer
  ctx.fillStyle = '#475569';
  ctx.font = '600 14px sans-serif';
  ctx.fillText('امسح الرمز بكاميرا الهاتف للوصول المباشر', width / 2, 612);

  ctx.fillStyle = '#64748b';
  ctx.font = '12px monospace';
  const shortDomain = url.replace(/^https?:\/\//, '');
  const displayUrl = shortDomain.length > 58 ? `${shortDomain.slice(0, 55)}...` : shortDomain;
  ctx.fillText(displayUrl, width / 2, 638);

  const dataUrl = cardCanvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `injaz-${fileSlug || target}-qr.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function buildPackagedWhatsAppMessage({
  title,
  subtitle,
  url,
}: {
  title: string;
  subtitle: string;
  url: string;
}): string {
  const cleanTitle = title.trim() || 'تطبيق إنجـــاز | بوابة المهام والدوام والخدمات';
  const cleanSubtitle =
    subtitle.trim() || 'بصمة الدوام المرن، الاستئذانات، الرزنامة الدراسية، والنشرات الرسمية';
  return [
    `📌 *${cleanTitle}*`,
    cleanSubtitle,
    `الإصدار الرسمي: ${APP_RELEASE_TAG}`,
    '',
    '🔗 رابط الدخول المباشر:',
    url,
    '',
    'يمكنك فتح الرابط مباشرة عبر المتصفح أو تثبيته كأيقونة على الشاشة الرئيسية للهاتف.',
  ].join('\n');
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function downloadWrappedLinkCoverPng({
  url,
  title,
  subtitle,
  fileSlug = 'cover',
}: {
  url: string;
  title: string;
  subtitle: string;
  fileSlug?: string;
}): Promise<void> {
  if (typeof document === 'undefined') return;
  const QRCode = (await import('qrcode')).default;

  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Base deep slate gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#020617');
  bgGrad.addColorStop(0.55, '#0f172a');
  bgGrad.addColorStop(1, '#064e3b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Overlay branded editorial cover artwork
  const [coverImg, appIconImg] = await Promise.all([
    loadCanvasImage('/app-share-cover.jpg'),
    loadCanvasImage('/pwa-192x192.png'),
  ]);

  if (coverImg) {
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.drawImage(coverImg, 0, 0, width, height);
    ctx.restore();
  }

  // Dark editorial readability gradient from right (RTL text side)
  const overlayGrad = ctx.createLinearGradient(width, 0, 0, 0);
  overlayGrad.addColorStop(0, 'rgba(2, 6, 23, 0.88)');
  overlayGrad.addColorStop(0.6, 'rgba(15, 23, 42, 0.72)');
  overlayGrad.addColorStop(1, 'rgba(2, 6, 23, 0.55)');
  ctx.fillStyle = overlayGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle inner hairline frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  drawRoundedRectPath(ctx, 28, 28, width - 56, height - 56, 28);
  ctx.stroke();

  // Left-side QR card panel (330x400)
  const qrPanelX = 72;
  const qrPanelY = 115;
  const qrPanelW = 320;
  const qrPanelH = 400;

  ctx.fillStyle = '#ffffff';
  drawRoundedRectPath(ctx, qrPanelX, qrPanelY, qrPanelW, qrPanelH, 24);
  ctx.fill();

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, url, {
    width: 268,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  ctx.drawImage(qrCanvas, qrPanelX + 26, qrPanelY + 26, 268, 268);

  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px Cairo, Tajawal, sans-serif';
  ctx.fillText('امسح للفتح أو التثبيت الفوري', qrPanelX + qrPanelW / 2, qrPanelY + 334);

  ctx.fillStyle = '#059669';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(`Injaz Web · ${APP_RELEASE_TAG}`, qrPanelX + qrPanelW / 2, qrPanelY + 368);

  // Right-side RTL editorial branding & title
  const rightAnchorX = width - 78;

  // App icon square at top-right
  const iconSize = 84;
  const iconX = rightAnchorX - iconSize;
  const iconY = 90;
  ctx.save();
  drawRoundedRectPath(ctx, iconX, iconY, iconSize, iconSize, 20);
  ctx.clip();
  if (appIconImg) {
    ctx.drawImage(appIconImg, iconX, iconY, iconSize, iconSize);
  } else {
    ctx.fillStyle = '#059669';
    ctx.fillRect(iconX, iconY, iconSize, iconSize);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  drawRoundedRectPath(ctx, iconX, iconY, iconSize, iconSize, 20);
  ctx.stroke();

  // Brand tag next to icon
  ctx.textAlign = 'right';
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 20px Cairo, Tajawal, sans-serif';
  ctx.fillText(`منظومة إنجـــاز · العاصمة  ·  ${APP_RELEASE_TAG}`, rightAnchorX - iconSize - 22, 126);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 17px Cairo, Tajawal, sans-serif';
  ctx.fillText('بطاقة رابط التطبيق الرسمي المعتمد', rightAnchorX - iconSize - 22, 158);

  // Main Cover Title (wrapped up to 2 lines cleanly)
  const cleanTitle = title.trim() || 'إنجـــاز | بوابة المهام والدوام والخدمات';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px Cairo, Tajawal, sans-serif';
  const maxTextWidth = 680;
  const titleWords = cleanTitle.split(/\s+/);
  const titleLines: string[] = [];
  let lineBuf = '';
  for (const word of titleWords) {
    const test = lineBuf ? `${lineBuf} ${word}` : word;
    if (ctx.measureText(test).width > maxTextWidth && lineBuf) {
      titleLines.push(lineBuf);
      lineBuf = word;
    } else {
      lineBuf = test;
    }
  }
  if (lineBuf) titleLines.push(lineBuf);

  let cursorY = 250;
  for (const line of titleLines.slice(0, 2)) {
    ctx.fillText(line, rightAnchorX, cursorY);
    cursorY += 54;
  }

  // Subtitle (wrapped up to 2 lines)
  const cleanSubtitle =
    subtitle.trim() || 'متابعة بصمة الدوام المرن، الاستئذانات، الرزنامة الدراسية، والنشرات الرسمية';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 23px Cairo, Tajawal, sans-serif';
  const subWords = cleanSubtitle.split(/\s+/);
  const subLines: string[] = [];
  let subBuf = '';
  for (const word of subWords) {
    const test = subBuf ? `${subBuf} ${word}` : word;
    if (ctx.measureText(test).width > maxTextWidth && subBuf) {
      subLines.push(subBuf);
      subBuf = word;
    } else {
      subBuf = test;
    }
  }
  if (subBuf) subLines.push(subBuf);

  cursorY += 14;
  for (const line of subLines.slice(0, 2)) {
    ctx.fillText(line, rightAnchorX, cursorY);
    cursorY += 38;
  }

  // Bottom URL bar on the right side
  const urlBarW = 680;
  const urlBarH = 58;
  const urlBarX = rightAnchorX - urlBarW;
  const urlBarY = 456;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  drawRoundedRectPath(ctx, urlBarX, urlBarY, urlBarW, urlBarH, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 18px monospace';
  const shortDomain = url.replace(/^https?:\/\//, '');
  const displayUrl = shortDomain.length > 56 ? `${shortDomain.slice(0, 53)}...` : shortDomain;
  ctx.fillText(displayUrl, urlBarX + 20, urlBarY + 36);

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `injaz-link-cover-${fileSlug}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

