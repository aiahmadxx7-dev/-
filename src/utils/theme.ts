/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ThemeId =
  | 'kuwait-emerald'
  | 'executive-navy'
  | 'desert-ivory'
  | 'nordic-frost'
  | 'midnight-gold'
  | 'serene-sage'
  | 'royal-indigo';

export type ColorSchemeMode = 'system' | 'light' | 'dark';

export type LayoutMode = 'desktop-pro' | 'tablet-compact' | 'mobile-frame';

export type CardStyle = 'modern-clean' | 'glass-frost' | 'executive-sharp' | 'soft-organic';

export type DesignCategory = 'executive' | 'modern' | 'editorial';

export interface ThemeConfig {
  id: ThemeId;
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  badgeAr: string;
  badgeEn: string;
  styleNoteAr: string;
  styleNoteEn: string;
  category: DesignCategory;
  recommendedCardStyle: CardStyle;
  recommendedColorScheme: ColorSchemeMode;
  sidebarTone: 'light' | 'dark' | 'tinted';
  previewRadiusPx: number;
  previewColors: {
    primary: string;
    secondary: string;
    accent: string;
    bg: string;
    canvasLight: string;
    canvasDark: string;
    sidebarLight: string;
    sidebarDark: string;
    cardLight: string;
    cardDark: string;
    borderLight: string;
    borderDark: string;
  };
  cssVars: {
    '--theme-primary': string;
    '--theme-primary-hover': string;
    '--theme-primary-text': string;
    '--theme-primary-on-dark': string;
    '--theme-primary-light': string;
    '--theme-primary-dark': string;
    '--theme-accent': string;
    '--theme-gradient': string;
    '--theme-glow': string;
  };
}

export const DESIGN_SHOWCASE_ORDER: ThemeId[] = [
  'kuwait-emerald',
  'executive-navy',
  'desert-ivory',
  'nordic-frost',
  'midnight-gold',
  'serene-sage',
];

export const THEME_CONFIGS: Record<ThemeId, ThemeConfig> = {
  'kuwait-emerald': {
    id: 'kuwait-emerald',
    nameAr: 'الزمردي المؤسسي',
    nameEn: 'Emerald Executive',
    taglineAr: 'توازن رسمي هادئ بسطوح بيضاء نقية وتباين عالٍ للعمل اليومي المنظم',
    taglineEn: 'Balanced institutional layout with crisp white surfaces and emerald focus',
    badgeAr: 'الهوية الأساسية',
    badgeEn: 'Signature Default',
    styleNoteAr: 'سطوح مصقولة · قراءة يومية واضحة',
    styleNoteEn: 'Clean hairline cards · Balanced clarity',
    category: 'executive',
    recommendedCardStyle: 'modern-clean',
    recommendedColorScheme: 'light',
    sidebarTone: 'light',
    previewRadiusPx: 14,
    previewColors: {
      primary: '#047857',
      secondary: '#0f766e',
      accent: '#d97706',
      bg: '#064e3b',
      canvasLight: '#f8fafc',
      canvasDark: '#020617',
      sidebarLight: '#ffffff',
      sidebarDark: '#0f172a',
      cardLight: '#ffffff',
      cardDark: '#0f172a',
      borderLight: '#e2e8f0',
      borderDark: '#1e293b',
    },
    cssVars: {
      '--theme-primary': '#047857',
      '--theme-primary-hover': '#065f46',
      '--theme-primary-text': '#047857',
      '--theme-primary-on-dark': '#34d399',
      '--theme-primary-light': '#ecfdf5',
      '--theme-primary-dark': '#064e3b',
      '--theme-accent': '#d97706',
      '--theme-gradient': 'linear-gradient(135deg, #047857 0%, #0d9488 55%, #0f172a 100%)',
      '--theme-glow': 'rgba(5, 150, 105, 0.22)',
    },
  },
  'executive-navy': {
    id: 'executive-navy',
    nameAr: 'الكحلي الدبلوماسي',
    nameEn: 'Diplomatic Navy',
    taglineAr: 'تصميم قيادي بقائمة جانبية كحلية داكنة وزوايا هندسية حادة لمكاتب الإدارة',
    taglineEn: 'Boardroom precision featuring a deep navy sidebar and crisp geometric framing',
    badgeAr: 'تنفيذي قيادي',
    badgeEn: 'Boardroom Pro',
    styleNoteAr: 'شريط جانبي داكن · زوايا هندسية دقيقة',
    styleNoteEn: 'Dark navy sidebar · Sharp geometry',
    category: 'executive',
    recommendedCardStyle: 'executive-sharp',
    recommendedColorScheme: 'light',
    sidebarTone: 'dark',
    previewRadiusPx: 10,
    previewColors: {
      primary: '#1d4ed8',
      secondary: '#1e3a8a',
      accent: '#0284c7',
      bg: '#0b1428',
      canvasLight: '#f1f5f9',
      canvasDark: '#050a16',
      sidebarLight: '#0b1428',
      sidebarDark: '#091122',
      cardLight: '#ffffff',
      cardDark: '#0f192d',
      borderLight: '#cbd5e1',
      borderDark: '#1e2f4d',
    },
    cssVars: {
      '--theme-primary': '#1d4ed8',
      '--theme-primary-hover': '#1e40af',
      '--theme-primary-text': '#1d4ed8',
      '--theme-primary-on-dark': '#60a5fa',
      '--theme-primary-light': '#eff6ff',
      '--theme-primary-dark': '#1e3a8a',
      '--theme-accent': '#0284c7',
      '--theme-gradient': 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 52%, #1d4ed8 100%)',
      '--theme-glow': 'rgba(37, 99, 235, 0.24)',
    },
  },
  'desert-ivory': {
    id: 'desert-ivory',
    nameAr: 'الرمال والعاج الفاخر',
    nameEn: 'Desert Ivory & Bronze',
    taglineAr: 'طابع تحريري دافئ بخلفيات عاجية هادئة ولمسات برونزية راقية للقراءة والكتابة',
    taglineEn: 'Warm editorial atmosphere with stone-ivory surfaces and burnished bronze accents',
    badgeAr: 'تحريري راقٍ',
    badgeEn: 'Warm Editorial',
    styleNoteAr: 'عاجي دافئ · مريح للمراسلات والوثائق',
    styleNoteEn: 'Warm stone canvas · Reading comfort',
    category: 'editorial',
    recommendedCardStyle: 'modern-clean',
    recommendedColorScheme: 'light',
    sidebarTone: 'tinted',
    previewRadiusPx: 14,
    previewColors: {
      primary: '#a16207',
      secondary: '#78350f',
      accent: '#b45309',
      bg: '#292524',
      canvasLight: '#f6f3ec',
      canvasDark: '#141210',
      sidebarLight: '#fdfbf7',
      sidebarDark: '#1c1917',
      cardLight: '#fffdf9',
      cardDark: '#1c1917',
      borderLight: '#e7e0d2',
      borderDark: '#2e2925',
    },
    cssVars: {
      '--theme-primary': '#a16207',
      '--theme-primary-hover': '#854d0e',
      '--theme-primary-text': '#92400e',
      '--theme-primary-on-dark': '#fbbf24',
      '--theme-primary-light': '#fef9ec',
      '--theme-primary-dark': '#78350f',
      '--theme-accent': '#b45309',
      '--theme-gradient': 'linear-gradient(135deg, #292524 0%, #78350f 55%, #b45309 100%)',
      '--theme-glow': 'rgba(180, 83, 9, 0.22)',
    },
  },
  'nordic-frost': {
    id: 'nordic-frost',
    nameAr: 'البلوري السماوي الحديث',
    nameEn: 'Nordic Frost Glass',
    taglineAr: 'مساحة عمل زجاجية شفافة بتدرجات سماوية ناعمة تمنح عمقاً بصرياً عصرياً',
    taglineEn: 'Airy translucent workspace with ice-mist atmosphere and frosted glass surfaces',
    badgeAr: 'زجاجي بلوري',
    badgeEn: 'Frosted Glass',
    styleNoteAr: 'بطاقات بلورية · عمق زجاجي عصري',
    styleNoteEn: 'Backdrop frost · Luminous blue-teal',
    category: 'modern',
    recommendedCardStyle: 'glass-frost',
    recommendedColorScheme: 'light',
    sidebarTone: 'tinted',
    previewRadiusPx: 16,
    previewColors: {
      primary: '#0369a1',
      secondary: '#0284c7',
      accent: '#0891b2',
      bg: '#082f49',
      canvasLight: '#ebf4fa',
      canvasDark: '#040e1a',
      sidebarLight: '#f5fafe',
      sidebarDark: '#0b1829',
      cardLight: '#ffffff',
      cardDark: '#0d1d31',
      borderLight: '#cfe2f0',
      borderDark: '#1d3550',
    },
    cssVars: {
      '--theme-primary': '#0369a1',
      '--theme-primary-hover': '#075985',
      '--theme-primary-text': '#0369a1',
      '--theme-primary-on-dark': '#38bdf8',
      '--theme-primary-light': '#f0f9ff',
      '--theme-primary-dark': '#0c4a6e',
      '--theme-accent': '#0891b2',
      '--theme-gradient': 'linear-gradient(135deg, #0c4a6e 0%, #0369a1 52%, #0891b2 100%)',
      '--theme-glow': 'rgba(2, 132, 199, 0.24)',
    },
  },
  'midnight-gold': {
    id: 'midnight-gold',
    nameAr: 'الأوبسيديان والذهب',
    nameEn: 'Obsidian & Gold',
    taglineAr: 'فخامة ليلية داكنة بلون الفحم العميق مع لمسات ذهبية كهرمانية عالية التباين',
    taglineEn: 'Dark obsidian charcoal workspace accented with brushed amber-gold highlights',
    badgeAr: 'فخامة ليلية',
    badgeEn: 'Dark Atelier',
    styleNoteAr: 'مثالي للوضع الداكن · تباين ذهبي وقور',
    styleNoteEn: 'Signature dark mode · Brushed gold',
    category: 'modern',
    recommendedCardStyle: 'executive-sharp',
    recommendedColorScheme: 'dark',
    sidebarTone: 'dark',
    previewRadiusPx: 12,
    previewColors: {
      primary: '#b45309',
      secondary: '#92400e',
      accent: '#f59e0b',
      bg: '#09090b',
      canvasLight: '#f4f4f5',
      canvasDark: '#09090b',
      sidebarLight: '#18181b',
      sidebarDark: '#0f0f12',
      cardLight: '#ffffff',
      cardDark: '#131317',
      borderLight: '#d4d4d8',
      borderDark: '#27272a',
    },
    cssVars: {
      '--theme-primary': '#b45309',
      '--theme-primary-hover': '#92400e',
      '--theme-primary-text': '#b45309',
      '--theme-primary-on-dark': '#fbbf24',
      '--theme-primary-light': '#fffbeb',
      '--theme-primary-dark': '#78350f',
      '--theme-accent': '#f59e0b',
      '--theme-gradient': 'linear-gradient(135deg, #18181b 0%, #78350f 55%, #b45309 100%)',
      '--theme-glow': 'rgba(245, 158, 11, 0.24)',
    },
  },
  'serene-sage': {
    id: 'serene-sage',
    nameAr: 'المريمية الهادئة',
    nameEn: 'Botanical Sage',
    taglineAr: 'لوحة طبيعية هادئة بحواف ناعمة تقلل إجهاد العين أثناء الدوام الطويل',
    taglineEn: 'Low-glare eucalyptus palette with soft organic cards built for long focus hours',
    badgeAr: 'مريح للعين',
    badgeEn: 'Eye Comfort',
    styleNoteAr: 'حواف ناعمة · راحة بصرية طوال الدوام',
    styleNoteEn: 'Soft organic radius · Low glare',
    category: 'editorial',
    recommendedCardStyle: 'soft-organic',
    recommendedColorScheme: 'light',
    sidebarTone: 'tinted',
    previewRadiusPx: 20,
    previewColors: {
      primary: '#0f766e',
      secondary: '#115e59',
      accent: '#4d7c0f',
      bg: '#134e4a',
      canvasLight: '#f2f7f5',
      canvasDark: '#061210',
      sidebarLight: '#f9fcfb',
      sidebarDark: '#0c1d1a',
      cardLight: '#ffffff',
      cardDark: '#0f221f',
      borderLight: '#d3e4de',
      borderDark: '#1c3833',
    },
    cssVars: {
      '--theme-primary': '#0f766e',
      '--theme-primary-hover': '#115e59',
      '--theme-primary-text': '#0f766e',
      '--theme-primary-on-dark': '#2dd4bf',
      '--theme-primary-light': '#f0fdfa',
      '--theme-primary-dark': '#134e4a',
      '--theme-accent': '#4d7c0f',
      '--theme-gradient': 'linear-gradient(135deg, #134e4a 0%, #0f766e 55%, #115e59 100%)',
      '--theme-glow': 'rgba(15, 118, 110, 0.22)',
    },
  },
  'royal-indigo': {
    id: 'royal-indigo',
    nameAr: 'النيلي التقني',
    nameEn: 'Modern Indigo',
    taglineAr: 'مظهر تقني حديث بتباين نيلي واضح مناسب للمشاريع الرقمية والذكاء الاصطناعي',
    taglineEn: 'Contemporary indigo styling tailored for digital workflows and AI workspaces',
    badgeAr: 'عصري تقني',
    badgeEn: 'Digital Modern',
    styleNoteAr: 'تباين تقني · تركيز عصري',
    styleNoteEn: 'Crisp indigo · Digital workspace',
    category: 'modern',
    recommendedCardStyle: 'modern-clean',
    recommendedColorScheme: 'system',
    sidebarTone: 'light',
    previewRadiusPx: 14,
    previewColors: {
      primary: '#4f46e5',
      secondary: '#4338ca',
      accent: '#0891b2',
      bg: '#1e1b4b',
      canvasLight: '#f5f6fb',
      canvasDark: '#08091a',
      sidebarLight: '#ffffff',
      sidebarDark: '#10122a',
      cardLight: '#ffffff',
      cardDark: '#131633',
      borderLight: '#dfe2f2',
      borderDark: '#252952',
    },
    cssVars: {
      '--theme-primary': '#4f46e5',
      '--theme-primary-hover': '#4338ca',
      '--theme-primary-text': '#4338ca',
      '--theme-primary-on-dark': '#a5b4fc',
      '--theme-primary-light': '#eef2ff',
      '--theme-primary-dark': '#312e81',
      '--theme-accent': '#0891b2',
      '--theme-gradient': 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 55%, #4f46e5 100%)',
      '--theme-glow': 'rgba(79, 70, 229, 0.22)',
    },
  },
};

const THEME_STORAGE_KEY = 'masari_pro_theme_id_v2';
const COLOR_SCHEME_STORAGE_KEY = 'masari_color_scheme_v2';
const LEGACY_COLOR_SCHEME_KEY = 'masari_theme';
const LAYOUT_STORAGE_KEY = 'masari_layout_mode_v3';
const LEGACY_LAYOUT_STORAGE_KEY = 'masari_layout_mode_v2';
const CARD_STYLE_STORAGE_KEY = 'masari_card_style_v2';

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function getSavedColorScheme(): ColorSchemeMode {
  try {
    const saved = localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
    if (saved === 'system' || saved === 'light' || saved === 'dark') {
      return saved;
    }
    const legacy = localStorage.getItem(LEGACY_COLOR_SCHEME_KEY);
    if (legacy === 'dark' || legacy === 'light') {
      return legacy;
    }
  } catch {
    // Ignore storage errors
  }
  return 'system';
}

export function saveColorScheme(mode: ColorSchemeMode): void {
  try {
    localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, mode);
    if (mode === 'system') {
      localStorage.removeItem(LEGACY_COLOR_SCHEME_KEY);
    } else {
      localStorage.setItem(LEGACY_COLOR_SCHEME_KEY, mode);
    }
  } catch {
    // Ignore storage errors
  }
}

export function resolveIsDark(mode: ColorSchemeMode, systemPrefersDark?: boolean): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return typeof systemPrefersDark === 'boolean' ? systemPrefersDark : getSystemPrefersDark();
}

export function getSavedTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId;
    return saved && THEME_CONFIGS[saved] ? saved : 'kuwait-emerald';
  } catch {
    return 'kuwait-emerald';
  }
}

export function saveTheme(themeId: ThemeId): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, themeId);
  } catch {
    // Ignore storage errors
  }
  applyThemeVariables(themeId);
}

export function getSavedLayoutMode(): LayoutMode {
  try {
    if (localStorage.getItem(LEGACY_LAYOUT_STORAGE_KEY)) {
      localStorage.removeItem(LEGACY_LAYOUT_STORAGE_KEY);
    }
    const saved = localStorage.getItem(LAYOUT_STORAGE_KEY) as LayoutMode;
    if (saved === 'desktop-pro' || saved === 'tablet-compact' || saved === 'mobile-frame') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'desktop-pro';
}

export function saveLayoutMode(mode: LayoutMode): void {
  try {
    localStorage.setItem(LAYOUT_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export function getSavedCardStyle(): CardStyle {
  try {
    const saved = localStorage.getItem(CARD_STYLE_STORAGE_KEY) as CardStyle;
    return saved === 'glass-frost' ||
      saved === 'executive-sharp' ||
      saved === 'soft-organic' ||
      saved === 'modern-clean'
      ? saved
      : 'modern-clean';
  } catch {
    return 'modern-clean';
  }
}

export function saveCardStyle(style: CardStyle): void {
  try {
    localStorage.setItem(CARD_STYLE_STORAGE_KEY, style);
  } catch {
    // Ignore storage errors
  }
}

export function applyThemeVariables(themeId: ThemeId): void {
  const config = THEME_CONFIGS[themeId] || THEME_CONFIGS['kuwait-emerald'];
  const root = document.documentElement;

  root.setAttribute('data-theme', themeId);

  Object.entries(config.cssVars).forEach(([key, val]) => {
    root.style.setProperty(key, val);
  });
}
