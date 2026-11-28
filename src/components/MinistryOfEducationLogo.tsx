/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export type MoeIconTheme = 'emerald' | 'navy' | 'pearl' | 'obsidian';

interface MinistryOfEducationLogoProps {
  /** Size variant */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'hero';
  /** Display variant:
   * 'app-icon': Full 3D rounded squircle mobile app icon badge with glossy finish
   * 'icon': Circular official medallion
   * 'badge': Horizontal styled container with metadata
   * 'compact': Header navbar branding
   * 'full': Large ceremonial showcase
   */
  variant?: 'app-icon' | 'icon' | 'badge' | 'compact' | 'full';
  /** Background theme for app-icon or badge */
  theme?: MoeIconTheme;
  /** Show sub-label or school badge */
  subText?: string;
  className?: string;
  onClick?: () => void;
}

export const MinistryOfEducationLogo: React.FC<MinistryOfEducationLogoProps> = ({
  size = 'md',
  variant = 'compact',
  theme = 'emerald',
  subText,
  className = '',
  onClick,
}) => {
  const pixelSizes = {
    xs: 28,
    sm: 36,
    md: 48,
    lg: 68,
    xl: 96,
    '2xl': 128,
    hero: 180,
  };

  const px = pixelSizes[size] || 48;

  // Theme palettes for backgrounds
  const themeGradients = {
    emerald: {
      bgGrad1: '#043427',
      bgGrad2: '#064e3b',
      bgGrad3: '#022119',
      borderColor: '#34d399',
      accentGlow: 'rgba(5, 150, 105, 0.4)',
    },
    navy: {
      bgGrad1: '#0a1e3f',
      bgGrad2: '#0f2b5c',
      bgGrad3: '#060f24',
      borderColor: '#60a5fa',
      accentGlow: 'rgba(37, 99, 235, 0.4)',
    },
    pearl: {
      bgGrad1: '#f8fafc',
      bgGrad2: '#e2e8f0',
      bgGrad3: '#cbd5e1',
      borderColor: '#d97706',
      accentGlow: 'rgba(217, 119, 6, 0.25)',
    },
    obsidian: {
      bgGrad1: '#18181b',
      bgGrad2: '#27272a',
      bgGrad3: '#09090b',
      borderColor: '#fbbf24',
      accentGlow: 'rgba(245, 158, 11, 0.3)',
    },
  };

  const currentTheme = themeGradients[theme] || themeGradients.emerald;

  // Unique ID prefix to avoid SVG filter collisions when rendered multiple times
  const id = `moe_${theme}_${size}`;

  // Complete Official Kuwait Ministry of Education Vector Artwork
  const EmblemSvg = (
    <svg
      width={px}
      height={px}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 transition-transform duration-300 select-none"
      aria-label="شعار وأيقونة العاصمة - منظومة إنجاز"
    >
      <defs>
        {/* Luxury Gold Gradients */}
        <linearGradient id={`${id}_goldMain`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="25%" stopColor="#FDE68A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="78%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#853609" />
        </linearGradient>

        <linearGradient id={`${id}_goldLight`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>

        <linearGradient id={`${id}_goldDark`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#D97706" />
          <stop offset="70%" stopColor="#92400E" />
          <stop offset="100%" stopColor="#712808" />
        </linearGradient>

        {/* Squircle Background Gradient */}
        <linearGradient id={`${id}_appBg`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={currentTheme.bgGrad1} />
          <stop offset="45%" stopColor={currentTheme.bgGrad2} />
          <stop offset="100%" stopColor={currentTheme.bgGrad3} />
        </linearGradient>

        {/* Glass Sheen Top Reflection */}
        <linearGradient id={`${id}_glassSheen`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="40%" stopColor="#FFFFFF" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        {/* Medallion Circular Background */}
        <radialGradient id={`${id}_medallionBg`} cx="50%" cy="36%" r="65%">
          <stop offset="0%" stopColor={theme === 'pearl' ? '#FFFFFF' : '#065F46'} />
          <stop offset="60%" stopColor={theme === 'pearl' ? '#F1F5F9' : '#044E35'} />
          <stop offset="100%" stopColor={theme === 'pearl' ? '#E2E8F0' : '#022C20'} />
        </radialGradient>

        {/* Sky Gradient */}
        <radialGradient id={`${id}_skyGrad`} cx="50%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="40%" stopColor="#7DD3FC" />
          <stop offset="80%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#0369A1" />
        </radialGradient>

        {/* Arabian Gulf Water Gradient */}
        <linearGradient id={`${id}_seaGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#0284C7" />
          <stop offset="45%" stopColor="#0369A1" />
          <stop offset="100%" stopColor="#082F49" />
        </linearGradient>

        {/* Teak Wood for Dhow */}
        <linearGradient id={`${id}_teakWood`} x1="0%" y1="0%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#A16207" />
          <stop offset="40%" stopColor="#713F12" />
          <stop offset="100%" stopColor="#3F1702" />
        </linearGradient>

        {/* Dhow White Sail */}
        <linearGradient id={`${id}_sailGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>

        {/* Filters */}
        <filter id={`${id}_softShadow`} x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#000000" floodOpacity="0.4" />
        </filter>

        <filter id={`${id}_innerShadow`} x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#000000" floodOpacity="0.28" />
        </filter>
      </defs>

      {/* 1. App Icon Rounded Squircle (Present when variant === 'app-icon') */}
      {variant === 'app-icon' && (
        <g id="app-icon-squircle">
          {/* Main Squircle Body */}
          <rect x="20" y="20" width="472" height="472" rx="108" fill={`url(#${id}_appBg)`} />
          
          {/* Outer Metallic Bevel Rim */}
          <rect
            x="24"
            y="24"
            width="464"
            height="464"
            rx="104"
            fill="none"
            stroke={`url(#${id}_goldMain)`}
            strokeWidth="5"
            strokeOpacity="0.85"
          />
          {/* Subtle Inner Accent Rim */}
          <rect
            x="34"
            y="34"
            width="444"
            height="444"
            rx="94"
            fill="none"
            stroke={currentTheme.borderColor}
            strokeWidth="2"
            strokeOpacity="0.3"
          />

          {/* Top Half Glassmorphism Highlight / Sheen */}
          <path
            d="M 24 128 C 24 70 70 24 128 24 L 384 24 C 442 24 488 70 488 128 C 488 200 420 230 256 230 C 92 230 24 200 24 128 Z"
            fill={`url(#${id}_glassSheen)`}
          />
        </g>
      )}

      {/* 2. Official Circular Medallion */}
      <g
        id="official-medallion"
        transform={variant === 'app-icon' ? 'translate(0, 5)' : 'translate(0, 0)'}
      >
        {/* Outer Circular Seal Border */}
        <circle
          cx="256"
          cy="242"
          r="192"
          fill={`url(#${id}_medallionBg)`}
          stroke={`url(#${id}_goldMain)`}
          strokeWidth="7"
          filter={`url(#${id}_softShadow)`}
        />

        {/* Decorative Golden Beaded Inner Ring */}
        <circle
          cx="256"
          cy="242"
          r="180"
          fill="none"
          stroke={`url(#${id}_goldLight)`}
          strokeWidth="2.5"
          strokeDasharray="6 4"
          opacity="0.85"
        />

        {/* Official Top Arc Typography: منظومة إنجاز */}
        <path id={`${id}_topArc`} d="M 120 242 A 136 136 0 0 1 392 242" fill="none" />
        <text
          fill={theme === 'pearl' ? '#0F172A' : `url(#${id}_goldMain)`}
          fontSize="26"
          fontWeight="bold"
          fontFamily="'Cairo', 'Tajawal', sans-serif"
          letterSpacing="5"
        >
          <textPath href={`#${id}_topArc`} startOffset="50%" textAnchor="middle">
            منظومة إنجاز
          </textPath>
        </text>

        {/* 3. Falcon Wings (صقر قريش الكويتي الأصيل) */}
        <g id="kuwait-falcon" filter={`url(#${id}_innerShadow)`}>
          {/* Left Wing (جناح الصقر الأيمن بالنسبة للناظر) */}
          <path
            d="M 256 206 C 225 150 172 135 112 165 C 120 183 137 190 158 185 C 128 210 123 240 138 260 C 158 240 178 230 203 233 C 173 260 170 293 193 307 C 213 282 231 262 256 250 Z"
            fill={`url(#${id}_goldMain)`}
            stroke="#78350F"
            strokeWidth="1.8"
          />
          {/* Left Wing Feathers Accent Lines */}
          <path
            d="M 153 187 C 173 202 198 205 223 215 M 168 230 C 188 238 208 240 233 245 M 196 273 C 216 268 233 258 246 250"
            stroke={`url(#${id}_goldDark)`}
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />

          {/* Right Wing */}
          <path
            d="M 256 206 C 287 150 340 135 400 165 C 392 183 375 190 354 185 C 384 210 389 240 374 260 C 354 240 334 230 309 233 C 339 260 342 293 319 307 C 299 282 281 262 256 250 Z"
            fill={`url(#${id}_goldMain)`}
            stroke="#78350F"
            strokeWidth="1.8"
          />
          {/* Right Wing Feathers Accent Lines */}
          <path
            d="M 359 187 C 339 202 314 205 289 215 M 344 230 C 324 238 304 240 279 245 M 316 273 C 296 268 279 258 266 250"
            stroke={`url(#${id}_goldDark)`}
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />

          {/* Falcon Crest & Head */}
          <path
            d="M 246 126 C 246 110 266 110 266 126 C 274 134 276 149 271 161 C 266 171 261 176 256 176 C 251 176 246 171 241 161 C 236 149 238 134 246 126 Z"
            fill={`url(#${id}_goldLight)`}
            stroke="#78350F"
            strokeWidth="1.8"
          />
          {/* Falcon Beak */}
          <path d="M 256 149 L 268 155 L 256 161 Z" fill="#78350F" />
          {/* Eyes */}
          <circle cx="251" cy="144" r="3" fill="#0F172A" />
          <circle cx="261" cy="144" r="3" fill="#0F172A" />
        </g>

        {/* 4. Central Shield: Arabian Gulf Sky & Boom Sailing Ship */}
        <g id="central-shield" filter={`url(#${id}_innerShadow)`}>
          {/* Circular Sky Disc with Gold Bezel */}
          <circle
            cx="256"
            cy="236"
            r="68"
            fill={`url(#${id}_skyGrad)`}
            stroke={`url(#${id}_goldMain)`}
            strokeWidth="4.5"
          />

          {/* Dawn Clouds */}
          <path
            d="M 216 210 C 216 202 224 197 231 202 C 239 197 252 200 254 208 C 262 208 267 216 262 221 C 249 223 221 223 216 210 Z"
            fill="#FFFFFF"
            opacity="0.9"
          />

          {/* Gulf Waves (مياه الخليج العربي) */}
          <path
            d="M 190 256 C 206 248 221 258 237 251 C 252 246 268 256 283 251 C 299 246 314 254 322 259 C 317 280 291 303 256 304 C 221 303 195 280 190 256 Z"
            fill={`url(#${id}_seaGrad)`}
          />
          <path
            d="M 198 269 C 216 264 234 272 252 267 C 270 264 288 272 310 267 C 300 285 280 298 256 300 C 232 298 212 285 198 269 Z"
            fill="#0284C7"
            opacity="0.8"
          />
          {/* Wave Foams */}
          <path
            d="M 211 259 Q 223 254 236 259"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
            opacity="0.9"
          />
          <path
            d="M 262 257 Q 275 252 290 257"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
            opacity="0.9"
          />

          {/* The Kuwaiti Boom (البوم) */}
          <g id="kuwait-boom">
            {/* Main Mast */}
            <line
              x1="248"
              y1="184"
              x2="248"
              y2="256"
              stroke="#451A03"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {/* Main Triangular Sail */}
            <path
              d="M 248 189 L 248 246 L 294 246 Q 276 210 248 189 Z"
              fill={`url(#${id}_sailGrad)`}
              stroke="#94A3B8"
              strokeWidth="1"
            />
            {/* Fore Sail */}
            <path
              d="M 243 199 L 243 246 L 216 246 Q 231 218 243 199 Z"
              fill="#F8FAFC"
              stroke="#94A3B8"
              strokeWidth="1"
            />
            {/* Teak Wood Hull */}
            <path
              d="M 208 246 L 302 246 C 294 259 281 264 256 264 C 231 264 218 259 208 246 Z"
              fill={`url(#${id}_teakWood)`}
              stroke="#291204"
              strokeWidth="1.8"
            />
            {/* Masthead Red Pennant */}
            <path d="M 248 184 L 261 189 L 248 194 Z" fill="#DC2626" />
          </g>
        </g>

        {/* 5. Open Book of Knowledge (كتاب العلم والتعليم) */}
        <g id="open-book" filter={`url(#${id}_innerShadow)`}>
          <path
            d="M 256 298 C 238 288 210 288 185 296 L 188 321 C 213 314 238 314 256 324 C 274 314 299 314 324 321 L 327 296 C 302 288 274 288 256 298 Z"
            fill="#FFFFFF"
            stroke={`url(#${id}_goldDark)`}
            strokeWidth="2.5"
          />
          {/* Seam line */}
          <line
            x1="256"
            y1="298"
            x2="256"
            y2="324"
            stroke={`url(#${id}_goldDark)`}
            strokeWidth="3"
          />
          {/* Left Page Text Lines */}
          <path
            d="M 200 301 Q 220 296 241 303"
            stroke="#059669"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 202 311 Q 220 306 241 311"
            stroke="#059669"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
            opacity="0.75"
          />
          {/* Right Page Text Lines */}
          <path
            d="M 271 303 Q 292 296 312 301"
            stroke="#059669"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 271 311 Q 292 306 310 311"
            stroke="#059669"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
            opacity="0.75"
          />
        </g>

        {/* 6. Bottom Banner & Kuwait Flag Sash: العاصمة */}
        <g id="bottom-banner" filter={`url(#${id}_softShadow)`}>
          {/* Ribbon Tails */}
          <path d="M 72 376 L 112 336 L 112 376 L 82 391 Z" fill="#047857" />
          <path d="M 72 376 L 82 391 L 92 384 L 82 369 Z" fill="#DC2626" />
          <path d="M 440 376 L 400 336 L 400 376 L 430 391 Z" fill="#047857" />
          <path d="M 440 376 L 430 391 L 420 384 L 430 369 Z" fill="#DC2626" />

          {/* Ribbon Plaque */}
          <rect
            x="98"
            y="338"
            width="316"
            height="60"
            rx="30"
            fill={`url(#${id}_goldLight)`}
            stroke={`url(#${id}_goldMain)`}
            strokeWidth="3.2"
          />

          {/* Kuwait Flag Tristripe under the title */}
          <line
            x1="122"
            y1="387"
            x2="192"
            y2="387"
            stroke="#047857"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <line
            x1="202"
            y1="387"
            x2="310"
            y2="387"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <line
            x1="320"
            y1="387"
            x2="390"
            y2="387"
            stroke="#DC2626"
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Text: العاصمة */}
          <text
            x="256"
            y="374"
            fontFamily="'Cairo', 'Tajawal', sans-serif"
            fontSize="29"
            fontWeight="900"
            fill="#0F172A"
            textAnchor="middle"
            letterSpacing="1"
          >
            العاصمة
          </text>
        </g>

        {/* Flanking Stars */}
        <polygon
          points="85,242 89,249 97,249 90,254 93,261 85,256 77,261 80,254 73,249 81,249"
          fill={`url(#${id}_goldLight)`}
        />
        <polygon
          points="427,242 431,249 439,249 432,254 435,261 427,256 419,261 422,254 415,249 423,249"
          fill={`url(#${id}_goldLight)`}
        />
      </g>
    </svg>
  );

  // App-Icon Badge Variant (iOS/Android style Squircle)
  if (variant === 'app-icon') {
    return (
      <div
        onClick={onClick}
        className={`inline-flex items-center justify-center transition-all ${
          onClick ? 'cursor-pointer hover:scale-105 active:scale-95' : ''
        } ${className}`}
        title="أيقونة تطبيق العاصمة - إنجاز"
      >
        <div className="relative drop-shadow-xl hover:drop-shadow-2xl transition-all">
          {EmblemSvg}
        </div>
      </div>
    );
  }

  // Circular Icon Only
  if (variant === 'icon') {
    return (
      <div
        onClick={onClick}
        className={`inline-flex items-center justify-center ${
          onClick ? 'cursor-pointer hover:scale-105 transition-transform' : ''
        } ${className}`}
      >
        {EmblemSvg}
      </div>
    );
  }

  // Badge with border
  if (variant === 'badge') {
    return (
      <div
        onClick={onClick}
        className={`inline-flex items-center gap-3 p-2.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-emerald-200/80 dark:border-emerald-800/60 shadow-md transition-all hover:shadow-lg ${
          onClick ? 'cursor-pointer hover:border-emerald-400' : ''
        } ${className}`}
      >
        <div className="p-1 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/60 dark:to-slate-900 border border-emerald-100 dark:border-emerald-800/40 shrink-0">
          {EmblemSvg}
        </div>
        <div className="text-right">
          <p className="text-[10px] font-black text-amber-600 dark:text-amber-400 tracking-wider">
            منظومة إنجاز
          </p>
          <p className="text-xs font-black text-slate-900 dark:text-white mt-0.5">
            العاصمة
          </p>
          {subText && (
            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
              {subText}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Compact navbar format
  if (variant === 'compact') {
    return (
      <div
        onClick={onClick}
        className={`inline-flex items-center gap-2.5 ${
          onClick ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''
        } ${className}`}
      >
        <div className="relative group shrink-0">
          {EmblemSvg}
          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full ring-1 ring-emerald-300 dark:ring-emerald-700" />
        </div>
        <div className="text-right">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-black text-slate-900 dark:text-white leading-tight">
              العاصمة
            </span>
            <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/70">
              إنجـــاز
            </span>
          </div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
            {subText || 'نظام إنجـــاز الوظيفي للموظفين والمدارس'}
          </p>
        </div>
      </div>
    );
  }

  // Full Hero Ceremonial format
  return (
    <div
      onClick={onClick}
      className={`flex flex-col items-center text-center ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      <div className="relative p-3 rounded-3xl bg-gradient-to-b from-white via-slate-50 to-emerald-50/40 dark:from-slate-800 dark:via-slate-900 dark:to-emerald-950/40 shadow-2xl border border-emerald-200/80 dark:border-emerald-800/60 mb-3 group hover:scale-[1.02] transition-transform">
        {EmblemSvg}
      </div>
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 mb-1">
        <span className="text-[11px] font-black tracking-widest text-emerald-800 dark:text-emerald-300 uppercase">
          منظومة إنجاز
        </span>
      </div>
      <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
        العاصمة
      </h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs font-medium leading-relaxed">
        {subText || 'المنظومة المعتمدة لتوثيق المهام وإنجازات المعلمين والموظفين'}
      </p>
    </div>
  );
};
