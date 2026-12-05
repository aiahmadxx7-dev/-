/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ThemeConfig } from '../utils/theme.ts';

interface DesignPreviewMockupProps {
  config: ThemeConfig;
  previewDark: boolean;
  isRtl?: boolean;
  compact?: boolean;
}

/**
 * Crisp architectural miniature UI mockup representing the Injaz dashboard
 * in the exact canvas, sidebar, card surface, corner radius, and accent palette
 * of the selected Design System.
 */
export const DesignPreviewMockup: React.FC<DesignPreviewMockupProps> = ({
  config,
  previewDark,
  isRtl = true,
  compact = false,
}) => {
  const { previewColors, cssVars, previewRadiusPx, recommendedCardStyle } = config;
  const isDarkSidebar = previewDark || config.sidebarTone === 'dark';

  const canvasBg = previewDark ? previewColors.canvasDark : previewColors.canvasLight;
  const sidebarBg = previewDark ? previewColors.sidebarDark : previewColors.sidebarLight;
  const cardBg = previewDark ? previewColors.cardDark : previewColors.cardLight;
  const borderCol = previewDark ? previewColors.borderDark : previewColors.borderLight;
  const primaryCol = previewDark ? cssVars['--theme-primary-on-dark'] : previewColors.primary;
  const mutedBar = previewDark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(100, 116, 139, 0.22)';
  const strongBar = previewDark ? 'rgba(241, 245, 249, 0.72)' : 'rgba(15, 23, 42, 0.65)';
  const sidebarMuted = isDarkSidebar ? 'rgba(203, 213, 225, 0.28)' : 'rgba(100, 116, 139, 0.24)';
  const miniRadius = Math.max(4, Math.round(previewRadiusPx * 0.45));
  const isGlass = recommendedCardStyle === 'glass-frost';

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`relative w-full overflow-hidden select-none border transition-transform duration-200 ${
        compact ? 'h-[118px] rounded-xl' : 'h-[154px] rounded-xl'
      }`}
      style={{
        background:
          config.id === 'nordic-frost' && !previewDark
            ? 'radial-gradient(circle at 20% 0%, #d4ecfa 0%, #ebf4fa 55%, #f6fafd 100%)'
            : canvasBg,
        borderColor: borderCol,
      }}
      aria-hidden="true"
    >
      {/* Mini Top Header */}
      <div
        className="h-5 px-2.5 flex items-center justify-between border-b"
        style={{
          backgroundColor: isGlass
            ? previewDark
              ? 'rgba(13, 29, 49, 0.78)'
              : 'rgba(255, 255, 255, 0.78)'
            : cardBg,
          borderColor: borderCol,
        }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-[4px]"
            style={{ backgroundColor: previewColors.primary }}
          />
          <span className="h-1.5 w-10 rounded-full" style={{ backgroundColor: strongBar }} />
        </div>
        <div className="flex items-center gap-1">
          <span className="h-1.5 w-5 rounded-full" style={{ backgroundColor: mutedBar }} />
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: previewColors.accent, opacity: 0.85 }}
          />
        </div>
      </div>

      {/* Main Split: Sidebar + Workspace */}
      <div className="flex h-[calc(100%-20px)]">
        {/* Mini Sidebar */}
        <div
          className={`${compact ? 'w-[24%]' : 'w-[23%]'} h-full p-2 flex flex-col gap-1.5 border-e`}
          style={{
            backgroundColor: sidebarBg,
            borderColor: isDarkSidebar ? 'rgba(255,255,255,0.08)' : borderCol,
          }}
        >
          {/* Active Nav Item */}
          <div
            className="h-3.5 w-full flex items-center gap-1 px-1"
            style={{
              backgroundColor: isDarkSidebar
                ? `${cssVars['--theme-primary-on-dark']}29`
                : cssVars['--theme-primary-light'],
              borderRadius: `${Math.max(3, miniRadius - 2)}px`,
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-xs shrink-0"
              style={{
                backgroundColor: isDarkSidebar
                  ? cssVars['--theme-primary-on-dark']
                  : previewColors.primary,
              }}
            />
            <span
              className="h-1 flex-1 rounded-full"
              style={{
                backgroundColor: isDarkSidebar
                  ? cssVars['--theme-primary-on-dark']
                  : previewColors.primary,
              }}
            />
          </div>

          {/* Inactive Nav Items */}
          {[0.82, 0.68, 0.75, 0.6].map((w, idx) => (
            <div key={idx} className="h-2.5 px-1 flex items-center gap-1">
              <span
                className="w-1.5 h-1.5 rounded-xs shrink-0"
                style={{ backgroundColor: sidebarMuted }}
              />
              <span
                className="h-1 rounded-full"
                style={{ width: `${w * 100}%`, backgroundColor: sidebarMuted }}
              />
            </div>
          ))}
        </div>

        {/* Mini Workspace Content */}
        <div className="flex-1 p-2 flex flex-col gap-1.5 min-w-0">
          {/* Mini Hero Banner */}
          <div
            className={`${compact ? 'h-8' : 'h-11'} w-full px-2.5 py-1.5 flex items-center justify-between`}
            style={{
              background: cssVars['--theme-gradient'],
              borderRadius: `${miniRadius}px`,
            }}
          >
            <div className="space-y-1">
              <div className="h-1.5 w-14 rounded-full bg-white/85" />
              <div className="h-1 w-20 rounded-full bg-white/45" />
            </div>
            <div
              className="h-3.5 px-1.5 flex items-center"
              style={{
                backgroundColor: 'rgba(255,255,255,0.18)',
                borderRadius: `${Math.max(3, miniRadius - 2)}px`,
              }}
            >
              <span className="h-1 w-5 rounded-full bg-white/90" />
            </div>
          </div>

          {/* Mini 3-Column KPI Strip */}
          <div className="grid grid-cols-3 gap-1.5">
            {[previewColors.primary, previewColors.accent, previewColors.secondary].map(
              (dotColor, idx) => (
                <div
                  key={idx}
                  className={`${compact ? 'p-1.5' : 'p-2'} border`}
                  style={{
                    backgroundColor: isGlass
                      ? previewDark
                        ? 'rgba(13, 29, 49, 0.72)'
                        : 'rgba(255, 255, 255, 0.76)'
                      : cardBg,
                    borderColor: borderCol,
                    borderRadius: `${miniRadius}px`,
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="h-1 w-6 rounded-full" style={{ backgroundColor: mutedBar }} />
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: dotColor }}
                    />
                  </div>
                  <div
                    className="h-2 w-7 rounded-sm"
                    style={{ backgroundColor: strongBar }}
                  />
                </div>
              )
            )}
          </div>

          {/* Mini Content Rows */}
          {!compact && (
            <div
              className="flex-1 p-2 border flex flex-col justify-center gap-1.5"
              style={{
                backgroundColor: isGlass
                  ? previewDark
                    ? 'rgba(13, 29, 49, 0.72)'
                    : 'rgba(255, 255, 255, 0.76)'
                  : cardBg,
                borderColor: borderCol,
                borderRadius: `${miniRadius}px`,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-1">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: primaryCol }}
                  />
                  <span className="h-1.5 w-3/5 rounded-full" style={{ backgroundColor: strongBar }} />
                </div>
                <span className="h-1.5 w-8 rounded-full" style={{ backgroundColor: mutedBar }} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-1">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: previewColors.accent }}
                  />
                  <span className="h-1.5 w-2/5 rounded-full" style={{ backgroundColor: mutedBar }} />
                </div>
                <span className="h-1.5 w-6 rounded-full" style={{ backgroundColor: mutedBar }} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
