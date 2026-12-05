/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type AppLanguage = 'ar' | 'en';

export const APP_LANGUAGE_STORAGE_KEY = 'injaz_app_language_v1';

export function getSavedAppLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(APP_LANGUAGE_STORAGE_KEY);
    if (saved === 'en' || saved === 'ar') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'ar';
}

export function applyDocumentLanguage(lang: AppLanguage): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const dir = lang === 'en' ? 'ltr' : 'rtl';
  root.setAttribute('lang', lang);
  root.setAttribute('dir', dir);
  root.setAttribute('data-lang', lang);

  document.title =
    lang === 'en'
      ? 'Injaz | Tasks, Attendance & Services Platform - Al-Asimah'
      : 'إنجـــاز | منصة المهام والدوام والخدمات - العاصمة';
}

interface LanguageContextValue {
  lang: AppLanguage;
  isEn: boolean;
  dir: 'rtl' | 'ltr';
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  /** Inline bilingual selector: t('العربية', 'English') */
  t: (ar: string, en: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'ar',
  isEn: false,
  dir: 'rtl',
  setLang: () => {},
  toggleLang: () => {},
  t: (ar) => ar,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => getSavedAppLanguage());

  useEffect(() => {
    applyDocumentLanguage(lang);
    try {
      localStorage.setItem(APP_LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage access errors
    }
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  }, []);

  const t = useCallback(
    (ar: string, en: string) => (lang === 'en' ? en : ar),
    [lang]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      isEn: lang === 'en',
      dir: lang === 'en' ? 'ltr' : 'rtl',
      setLang,
      toggleLang,
      t,
    }),
    [lang, setLang, toggleLang, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

/** Translate common Arabic domain categories & labels cleanly when in English mode */
const DOMAIN_TRANSLATIONS: Record<string, string> = {
  // Circular categories
  'نشرات دورية': 'Periodic Bulletins',
  'قرارات وزارية': 'Official Decrees',
  'شؤون إدارية': 'Admin Affairs',
  'لوائح وإجازات': 'Leaves & Regulations',
  'تعاميم مالية': 'Financial Circulars',
  'تعاميم إدارية': 'Admin Circulars',
  // Task categories
  'مراسلات': 'Correspondence',
  'تقارير': 'Reports',
  'اجتماعات': 'Meetings',
  'مشاريع': 'Projects',
  'متابعة': 'Follow-up',
  'المدارس': 'Schools',
  'أخرى': 'Other',
  // Priorities
  'عالية': 'High',
  'متوسطة': 'Medium',
  'منخفضة': 'Low',
  // Statuses
  'مكتملة': 'Completed',
  'قيد التنفيذ': 'In Progress',
  'معلقة': 'Pending',
  // Common departments / roles
  'قسم الإجازات والدوام': 'Leaves & Attendance Dept.',
  'منطقة العاصمة التعليمية': 'Al-Asimah Educational District',
  'موظف': 'Staff',
  'مدير النظام': 'System Admin',
  'مدير': 'Admin',
  'مفوض': 'Delegated',
  'عام': 'Guest',
};

export function translateDomainTerm(text: string | undefined | null, isEn: boolean): string {
  if (!text) return '';
  if (!isEn) return text;
  const trimmed = text.trim();
  return DOMAIN_TRANSLATIONS[trimmed] || text;
}
