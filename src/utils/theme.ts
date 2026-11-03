/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ThemeId =
  | 'kuwait-emerald'
  | 'executive-navy'
  | 'royal-indigo'
  | 'midnight-gold'
  | 'serene-sage';

export type LayoutMode = 'desktop-pro' | 'tablet-compact' | 'mobile-frame';

export type CardStyle = 'modern-clean' | 'glass-frost' | 'executive-sharp';

export interface ThemeConfig {
  id: ThemeId;
  nameAr: string;
  taglineAr: string;
  badgeAr: string;
  previewColors: {
    primary: string;
    secondary: string;
    accent: string;
    bg: string;
  };
  cssVars: {
    '--theme-primary': string;
    '--theme-primary-hover': string;
    '--theme-primary-light': string;
    '--theme-primary-dark': string;
    '--theme-accent': string;
    '--theme-gradient': string;
    '--theme-glow': string;
  };
}

export const THEME_CONFIGS: Record<ThemeId, ThemeConfig> = {
  'kuwait-emerald': {
    id: 'kuwait-emerald',
    nameAr: 'الزمردي الكويتي الملكي',
    taglineAr: 'الهوية الرسمية لدولة الكويت والمؤسسات الحكومية والتربوية',
    badgeAr: 'الافتراضي الحكومي',
    previewColors: {
      primary: '#059669',
      secondary: '#0f766e',
      accent: '#f59e0b',
      bg: '#064e3b',
    },
    cssVars: {
      '--theme-primary': '#059669',
      '--theme-primary-hover': '#047857',
      '--theme-primary-light': '#ecfdf5',
      '--theme-primary-dark': '#064e3b',
      '--theme-accent': '#f59e0b',
      '--theme-gradient': 'linear-gradient(135deg, #059669 0%, #0d9488 50%, #0f172a 100%)',
      '--theme-glow': 'rgba(5, 150, 105, 0.25)',
    },
  },
  'executive-navy': {
    id: 'executive-navy',
    nameAr: 'الكحلي التنفيذي الدبلوماسي',
    taglineAr: 'طابع إداري رفيع المستوى يناسب المكاتب التنفيذية والقيادية',
    badgeAr: 'تنفيذي قيادي',
    previewColors: {
      primary: '#2563eb',
      secondary: '#1e40af',
      accent: '#06b6d4',
      bg: '#0f172a',
    },
    cssVars: {
      '--theme-primary': '#2563eb',
      '--theme-primary-hover': '#1d4ed8',
      '--theme-primary-light': '#eff6ff',
      '--theme-primary-dark': '#1e3a8a',
      '--theme-accent': '#06b6d4',
      '--theme-gradient': 'linear-gradient(135deg, #1e40af 0%, #2563eb 50%, #0f172a 100%)',
      '--theme-glow': 'rgba(37, 99, 235, 0.25)',
    },
  },
  'royal-indigo': {
    id: 'royal-indigo',
    nameAr: 'النيلي الملكي فائق الحداثة',
    taglineAr: 'مظهر عصري مبتكر يجمع بين الفخامة والتقنية المتقدمة',
    badgeAr: 'عصري وتقني',
    previewColors: {
      primary: '#6366f1',
      secondary: '#4f46e5',
      accent: '#ec4899',
      bg: '#1e1b4b',
    },
    cssVars: {
      '--theme-primary': '#6366f1',
      '--theme-primary-hover': '#4f46e5',
      '--theme-primary-light': '#eef2ff',
      '--theme-primary-dark': '#312e81',
      '--theme-accent': '#ec4899',
      '--theme-gradient': 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #0f172a 100%)',
      '--theme-glow': 'rgba(99, 102, 241, 0.25)',
    },
  },
  'midnight-gold': {
    id: 'midnight-gold',
    nameAr: 'الأسود الليلي والذهب الكهرماني',
    taglineAr: 'فخامة ملكية داكنة مع لمسات ذهبية وقورة للشهادات والتميز',
    badgeAr: 'فخامة ملكية',
    previewColors: {
      primary: '#d97706',
      secondary: '#b45309',
      accent: '#fbbf24',
      bg: '#18181b',
    },
    cssVars: {
      '--theme-primary': '#d97706',
      '--theme-primary-hover': '#b45309',
      '--theme-primary-light': '#fffbeb',
      '--theme-primary-dark': '#78350f',
      '--theme-accent': '#fbbf24',
      '--theme-gradient': 'linear-gradient(135deg, #92400e 0%, #d97706 50%, #18181b 100%)',
      '--theme-glow': 'rgba(217, 119, 6, 0.25)',
    },
  },
  'serene-sage': {
    id: 'serene-sage',
    nameAr: 'المريمية الهادئة والموس المريح',
    taglineAr: 'ألوان طبيعية مريحة للنظر تقلل إجهاد العين خلال الدوام الطويل',
    badgeAr: 'مريح للعين',
    previewColors: {
      primary: '#0d9488',
      secondary: '#115e59',
      accent: '#84cc16',
      bg: '#134e4a',
    },
    cssVars: {
      '--theme-primary': '#0d9488',
      '--theme-primary-hover': '#0f766e',
      '--theme-primary-light': '#f0fdfa',
      '--theme-primary-dark': '#134e4a',
      '--theme-accent': '#84cc16',
      '--theme-gradient': 'linear-gradient(135deg, #0f766e 0%, #14b8a6 50%, #1c1917 100%)',
      '--theme-glow': 'rgba(13, 148, 136, 0.25)',
    },
  },
};

const THEME_STORAGE_KEY = 'masari_pro_theme_id_v2';
const LAYOUT_STORAGE_KEY = 'masari_layout_mode_v2';
const CARD_STYLE_STORAGE_KEY = 'masari_card_style_v2';

export function getSavedTheme(): ThemeId {
  const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId;
  return saved && THEME_CONFIGS[saved] ? saved : 'kuwait-emerald';
}

export function saveTheme(themeId: ThemeId): void {
  localStorage.setItem(THEME_STORAGE_KEY, themeId);
  applyThemeVariables(themeId);
}

export function getSavedLayoutMode(): LayoutMode {
  const saved = localStorage.getItem(LAYOUT_STORAGE_KEY) as LayoutMode;
  if (saved === 'desktop-pro' || saved === 'tablet-compact' || saved === 'mobile-frame') {
    return saved;
  }
  // Default to desktop-pro on wide screens, mobile-frame on small devices
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
    return 'desktop-pro';
  }
  return 'desktop-pro';
}

export function saveLayoutMode(mode: LayoutMode): void {
  localStorage.setItem(LAYOUT_STORAGE_KEY, mode);
}

export function getSavedCardStyle(): CardStyle {
  const saved = localStorage.getItem(CARD_STYLE_STORAGE_KEY) as CardStyle;
  return saved === 'glass-frost' || saved === 'executive-sharp' || saved === 'modern-clean'
    ? saved
    : 'modern-clean';
}

export function saveCardStyle(style: CardStyle): void {
  localStorage.setItem(CARD_STYLE_STORAGE_KEY, style);
}

export function applyThemeVariables(themeId: ThemeId): void {
  const config = THEME_CONFIGS[themeId] || THEME_CONFIGS['kuwait-emerald'];
  const root = document.documentElement;

  root.setAttribute('data-theme', themeId);

  Object.entries(config.cssVars).forEach(([key, val]) => {
    root.style.setProperty(key, val);
  });
}
