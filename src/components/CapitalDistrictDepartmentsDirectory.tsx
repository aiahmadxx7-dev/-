/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Search,
  X,
  Copy,
  Check,
  Printer,
  Layers,
  Table2,
  Compass,
  RotateCcw,
} from 'lucide-react';
import {
  CAPITAL_DISTRICT_FLOORS,
  CAPITAL_DISTRICT_FOOTER_NOTE,
  CAPITAL_DISTRICT_TITLE,
  CapitalFloorEntry,
  DISTRICT_CATEGORY_TABS,
  DistrictDeptCategory,
  getFloorDepartmentsSummary,
  normalizeDirectoryArabic,
} from '../data/capitalDistrictDirectory.ts';
import { escapeHtml } from '../utils/printAndPdfHelper.ts';

interface CapitalDistrictDepartmentsDirectoryProps {
  externalSearchQuery?: string;
  className?: string;
}

type DirectoryViewMode = 'board' | 'table';

function printDepartmentsDirectoryA4(floors: CapitalFloorEntry[]): void {
  const rowsHtml = floors
    .map((floor) => {
      const rightHtml = floor.rightWing
        .map((line) => `<div style="margin:2px 0;">${escapeHtml(line)}</div>`)
        .join('');
      const leftHtml = floor.isFullFloor
        ? `<div style="color:#475569;font-weight:600;">${escapeHtml(floor.leftWing[0])} <span style="font-size:10px;color:#64748b;">(كامل الدور)</span></div>`
        : floor.leftWing
            .map((line) => `<div style="margin:2px 0;">${escapeHtml(line)}</div>`)
            .join('');

      const textColor =
        floor.floorCode === '10' || floor.floorCode === '8' ? '#0f172a' : '#ffffff';

      return `
        <tr>
          <td style="text-align:right;font-weight:700;width:40%;">${rightHtml}</td>
          <td style="text-align:center;width:14%;padding:6px;">
            <span style="display:inline-block;min-width:44px;padding:4px 10px;border-radius:999px;background:${escapeHtml(floor.accentHex)};color:${textColor};font-family:monospace;font-weight:900;font-size:13px;">
              ${escapeHtml(floor.floorCode)}
            </span>
            <div style="font-size:9px;color:#64748b;margin-top:2px;">${escapeHtml(floor.floorNameAr)}</div>
          </td>
          <td style="text-align:right;font-weight:700;width:46%;">${leftHtml}</td>
        </tr>
      `;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(CAPITAL_DISTRICT_TITLE)} — دليل الأقسام والأدوار</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body {
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      direction: rtl;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 6px;
      line-height: 1.45;
    }
    .sheet {
      border: 1.5px solid #cbd5e1;
      border-radius: 12px;
      padding: 16px 18px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #047857;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .header h1 {
      margin: 0;
      font-size: 17px;
      font-weight: 900;
      color: #0f172a;
    }
    .header p {
      margin: 3px 0 0;
      font-size: 11px;
      color: #475569;
    }
    .meta {
      text-align: left;
      font-size: 11px;
      color: #047857;
      font-weight: 700;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    th, td {
      border-bottom: 1px solid #e2e8f0;
      padding: 7px 10px;
      vertical-align: middle;
    }
    th {
      background: #0f172a;
      color: #ffffff;
      font-weight: 800;
      font-size: 11px;
    }
    tr:nth-child(even) td {
      background: #f8fafc;
    }
    .footer {
      margin-top: 14px;
      padding-top: 10px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 700;
      color: #475569;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1>${escapeHtml(CAPITAL_DISTRICT_TITLE)}</h1>
        <p>الدليل الرسمي للأقسام والمراقبات وتوزيع الأدوار (G إلى 14)</p>
      </div>
      <div class="meta">15 دوراً معتمداً</div>
    </div>
    <table>
      <thead>
        <tr>
          <th style="text-align:right;">الجناح الأيمن</th>
          <th style="text-align:center;">الدور</th>
          <th style="text-align:right;">الجناح الأيسر</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
    <div class="footer">
      <span>${escapeHtml(CAPITAL_DISTRICT_FOOTER_NOTE)}</span>
      <span>منظومة إنجاز</span>
    </div>
  </div>
</body>
</html>`;

  let iframe = document.getElementById(
    'capital-directory-print-iframe'
  ) as HTMLIFrameElement | null;
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.id = 'capital-directory-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
  }

  const doc = iframe.contentWindow?.document;
  if (doc && iframe.contentWindow) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe?.contentWindow?.focus();
      iframe?.contentWindow?.print();
    }, 220);
  }
}

export const CapitalDistrictDepartmentsDirectory: React.FC<
  CapitalDistrictDepartmentsDirectoryProps
> = ({ externalSearchQuery = '', className = '' }) => {
  const [localQuery, setLocalQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | DistrictDeptCategory>('all');
  const [filterFloorId, setFilterFloorId] = useState<string | null>(null);
  const [inspectedFloorId, setInspectedFloorId] = useState<string>('floor-2');
  const [viewMode, setViewMode] = useState<DirectoryViewMode>('board');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const effectiveQuery = localQuery.trim() || externalSearchQuery.trim();

  const quickShortcutFloors = useMemo(
    () => CAPITAL_DISTRICT_FLOORS.filter((f) => Boolean(f.quickShortcutLabel)),
    []
  );

  const filteredFloors = useMemo(() => {
    const normalized = normalizeDirectoryArabic(effectiveQuery);
    const terms = normalized ? normalized.split(/\s+/).filter(Boolean) : [];

    return CAPITAL_DISTRICT_FLOORS.filter((floor) => {
      if (filterFloorId && floor.id !== filterFloorId) return false;
      if (activeCategory !== 'all' && !floor.categories.includes(activeCategory)) {
        return false;
      }
      if (terms.length === 0) return true;

      const haystack = normalizeDirectoryArabic(
        `${floor.floorCode} ${floor.floorNameAr} ${floor.categoryLabelAr} ${floor.rightWing.join(' ')} ${floor.leftWing.join(' ')} ${floor.summaryAr} ${floor.keywords} دليل الاقسام منطقة العاصمة التعليمية`
      );
      return terms.every((term) => haystack.includes(term));
    });
  }, [effectiveQuery, activeCategory, filterFloorId]);

  const activeInspectedFloor = useMemo(() => {
    const exactMatch = filteredFloors.find((f) => f.id === inspectedFloorId);
    if (exactMatch) return exactMatch;
    if (filteredFloors.length > 0) return filteredFloors[0];
    return CAPITAL_DISTRICT_FLOORS.find((f) => f.id === inspectedFloorId) || CAPITAL_DISTRICT_FLOORS[0];
  }, [filteredFloors, inspectedFloorId]);

  const handleCopyFloor = (floor: CapitalFloorEntry) => {
    const lines = floor.isFullFloor
      ? `${floor.rightWing.join(' · ')} (كامل الدور)`
      : `• الجناح الأيمن: ${floor.rightWing.join(' · ')}\n• الجناح الأيسر: ${floor.leftWing.join(' · ')}`;
    const text = `${CAPITAL_DISTRICT_TITLE}\nالدور (${floor.floorCode}) — ${floor.floorNameAr}\n${lines}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text).catch(() => undefined);
      }
    } catch {
      // ignore clipboard errors
    }
    setCopiedId(floor.id);
    setTimeout(() => setCopiedId((curr) => (curr === floor.id ? null : curr)), 2000);
  };

  const handleCopyFullDirectory = () => {
    const lines = CAPITAL_DISTRICT_FLOORS.map(
      (f) => `• الدور ${f.floorCode} (${f.floorNameAr}): ${getFloorDepartmentsSummary(f)}`
    ).join('\n');
    const fullText = `${CAPITAL_DISTRICT_TITLE}\nدليل الأقسام وتوزيع الأدوار:\n\n${lines}\n\n${CAPITAL_DISTRICT_FOOTER_NOTE}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(fullText).catch(() => undefined);
      }
    } catch {
      // ignore clipboard errors
    }
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2200);
  };

  const handleSelectQuickFloor = (floorId: string) => {
    setInspectedFloorId(floorId);
    setFilterFloorId((prev) => (prev === floorId ? null : floorId));
    setActiveCategory('all');
  };

  const handleFocusShortcutFloor = (floorId: string) => {
    setInspectedFloorId(floorId);
    setFilterFloorId(null);
    setActiveCategory('all');
    setLocalQuery('');
    const el = document.getElementById(`capital-row-${floorId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleResetFilters = () => {
    setLocalQuery('');
    setActiveCategory('all');
    setFilterFloorId(null);
  };

  const hasActiveFilters = Boolean(localQuery.trim() || activeCategory !== 'all' || filterFloorId);

  return (
    <section
      id="capital-district-departments-directory"
      className={`rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden ${className}`}
    >
      {/* Clean Architectural Light/Dark Adaptive Header */}
      <div className="px-4 sm:px-6 pt-5 pb-4 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                دليل المبنى الرسمي
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">15 دوراً (G — 14)</span>
              <span aria-hidden="true">·</span>
              <span>{CAPITAL_DISTRICT_FOOTER_NOTE}</span>
            </div>

            <h3 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white leading-snug">
              دليل أقسام {CAPITAL_DISTRICT_TITLE}
            </h3>

            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              مخطط الأدوار والمكاتب المعتمدة من الدور الأرضي حتى مكتب المدير العام، مع تصفية فورية ومعاينة تفصيلية لكل دور.
            </p>
          </div>

          {/* Refined Action Cluster */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyFullDirectory}
              className="whitespace-nowrap shrink-0 h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedAll ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{copiedAll ? 'تم النسخ' : 'نسخ الدليل'}</span>
            </button>

            <button
              type="button"
              onClick={() => printDepartmentsDirectoryA4(filteredFloors)}
              className="whitespace-nowrap shrink-0 h-9 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>طباعة A4</span>
            </button>
          </div>
        </div>

        {/* Unified Toolbar: Search + Segmented View Mode */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localQuery}
              onChange={(e) => {
                setLocalQuery(e.target.value);
                if (filterFloorId) setFilterFloorId(null);
              }}
              placeholder="ابحث باسم القسم أو المراقبة أو رقم الدور (الإجازات، التعيين، الشئون القانونية، M2، صالة المراجعين...)"
              className="w-full h-10 pl-9 pr-10 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700/90 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-emerald-500 transition-colors"
            />
            {localQuery && (
              <button
                type="button"
                onClick={() => setLocalQuery('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                aria-label="مسح البحث"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 shrink-0 self-start sm:self-auto"
            role="tablist"
            aria-label="طريقة عرض الدليل"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'board'}
              onClick={() => setViewMode('board')}
              className={`whitespace-nowrap h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>مخطط الأدوار</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`whitespace-nowrap h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5 shrink-0" />
              <span>جدول منظم</span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs + Result Count */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {DISTRICT_CATEGORY_TABS.map((cat) => {
              const isActive = activeCategory === cat.id && !filterFloorId;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.id);
                    setFilterFloorId(null);
                  }}
                  className={`whitespace-nowrap shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white dark:bg-emerald-600 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
            <span className="font-mono tabular-nums">
              {filteredFloors.length} من {CAPITAL_DISTRICT_FLOORS.length} دوراً
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>إعادة الضبط</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Elevator Floor Strip (Interactive Floor Selector: 14 -> G) */}
      <div className="px-4 sm:px-6 py-2.5 bg-slate-50/90 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 ml-1">
          المصعد السريع:
        </span>
        <button
          type="button"
          onClick={() => setFilterFloorId(null)}
          className={`h-7 px-2.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            filterFloorId === null
              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
          }`}
        >
          الكل
        </button>
        <span aria-hidden="true" className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0" />
        {CAPITAL_DISTRICT_FLOORS.map((floor) => {
          const isFiltered = filterFloorId === floor.id;
          const isInspected = activeInspectedFloor.id === floor.id && !filterFloorId;
          return (
            <button
              key={floor.id}
              type="button"
              onClick={() => handleSelectQuickFloor(floor.id)}
              title={`${floor.floorNameAr} — ${getFloorDepartmentsSummary(floor)}`}
              className={`min-w-[34px] h-7 px-2 rounded-lg font-mono tabular-nums text-[11px] font-extrabold transition-colors cursor-pointer shrink-0 border ${
                isFiltered
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : isInspected
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 border-emerald-400 dark:border-emerald-600'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              {floor.floorCode}
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace: Wayfinding Directory + Sticky Side Reference Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-slate-800">
        {/* Primary Column: Architectural Wayfinding Board or Clean Table */}
        <div className="lg:col-span-8 xl:col-span-9">
          {filteredFloors.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                لا يوجد قسم أو دور مطابق للبحث «{effectiveQuery}»
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                جرّب البحث بكلمات مثل: الإجازات، التعيين، الشئون القانونية، المحاسبة، الطلبة، المسرح، أو رقم الدور (2، M2، G).
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                عرض جميع الأدوار (15)
              </button>
            </div>
          ) : viewMode === 'board' ? (
            <div>
              {/* Clean Column Legend (Desktop) */}
              <div className="hidden md:grid grid-cols-[1fr_84px_1fr_44px] items-center gap-4 px-5 py-2.5 bg-slate-50/70 dark:bg-slate-950/30 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <div className="text-right">الجناح الأيمن</div>
                <div className="text-center">الدور</div>
                <div className="text-right">الجناح الأيسر</div>
                <div className="text-center">نسخ</div>
              </div>

              {/* Architectural Vertical Spine Directory */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredFloors.map((floor, rowIndex) => {
                  const isCopied = copiedId === floor.id;
                  const isSelected = activeInspectedFloor.id === floor.id;
                  const isFirstRow = rowIndex === 0;
                  const isLastRow = rowIndex === filteredFloors.length - 1;

                  return (
                    <div
                      key={floor.id}
                      id={`capital-row-${floor.id}`}
                      onClick={() => setInspectedFloorId(floor.id)}
                      className={`group relative transition-colors cursor-pointer px-4 sm:px-5 py-3.5 ${
                        isSelected
                          ? 'bg-emerald-50/55 dark:bg-emerald-950/25'
                          : 'bg-white dark:bg-slate-900 hover:bg-slate-50/90 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Desktop Architectural Row (Right Wing | Central Medallion | Left Wing | Copy) */}
                      <div className="hidden md:grid grid-cols-[1fr_84px_1fr_44px] items-center gap-4">
                        {/* Right Wing */}
                        <div className="text-right min-w-0 space-y-0.5">
                          {floor.rightWing.map((office, idx) => (
                            <div
                              key={idx}
                              className={`text-[13.5px] font-bold leading-snug ${
                                isSelected
                                  ? 'text-emerald-950 dark:text-emerald-100'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {office}
                            </div>
                          ))}
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {floor.floorNameAr}
                            {floor.isFullFloor ? ' · كامل الدور' : ''}
                          </div>
                        </div>

                        {/* Center Floor Medallion Sitting Dead-Center on the Architectural Spine */}
                        <div className="relative self-stretch flex items-center justify-center">
                          {!isFirstRow && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute -top-3.5 bottom-1/2 left-1/2 -translate-x-1/2 w-[2.5px] bg-slate-200 dark:bg-slate-700/80"
                            />
                          )}
                          {!isLastRow && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute top-1/2 -bottom-3.5 left-1/2 -translate-x-1/2 w-[2.5px] bg-slate-200 dark:bg-slate-700/80"
                            />
                          )}
                          <div
                            className={`relative z-10 w-12 h-8 rounded-full ${floor.badgeBgClass} ring-4 ${
                              isSelected
                                ? 'ring-emerald-200 dark:ring-emerald-900/80 scale-105'
                                : 'ring-white dark:ring-slate-900'
                            } flex items-center justify-center font-mono tabular-nums text-xs font-black shadow-xs transition-transform select-none`}
                          >
                            {floor.floorCode}
                          </div>
                        </div>

                        {/* Left Wing */}
                        <div className="text-right min-w-0 space-y-0.5">
                          {floor.isFullFloor ? (
                            <>
                              <div className="text-[13.5px] font-semibold text-slate-600 dark:text-slate-300 leading-snug">
                                {floor.leftWing[0]}
                              </div>
                              <div className="text-[11px] text-slate-400 dark:text-slate-500">
                                {floor.categoryLabelAr}
                              </div>
                            </>
                          ) : (
                            <>
                              {floor.leftWing.map((office, idx) => (
                                <div
                                  key={idx}
                                  className={`text-[13.5px] font-bold leading-snug ${
                                    isSelected
                                      ? 'text-emerald-950 dark:text-emerald-100'
                                      : 'text-slate-900 dark:text-slate-100'
                                  }`}
                                >
                                  {office}
                                </div>
                              ))}
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {floor.categoryLabelAr}
                              </div>
                            </>
                          )}
                        </div>

                        {/* Copy Floor Action */}
                        <div className="flex justify-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyFloor(floor);
                            }}
                            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:border-emerald-400 flex items-center justify-center transition-colors cursor-pointer"
                            title={`نسخ بيانات ${floor.floorNameAr}`}
                            aria-label={`نسخ بيانات ${floor.floorNameAr}`}
                          >
                            {isCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Mobile Compact Structured Row */}
                      <div className="md:hidden flex items-start gap-3">
                        <div
                          className={`w-11 h-8 rounded-full ${floor.badgeBgClass} flex items-center justify-center font-mono tabular-nums text-xs font-black shrink-0 mt-0.5 shadow-xs`}
                        >
                          {floor.floorCode}
                        </div>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              {floor.floorNameAr} · {floor.categoryLabelAr}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyFloor(floor);
                              }}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-300 cursor-pointer"
                              aria-label={`نسخ بيانات ${floor.floorNameAr}`}
                            >
                              {isCopied ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          {floor.isFullFloor ? (
                            <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                              {floor.rightWing.join(' · ')}
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 block">
                                  الجناح الأيمن
                                </span>
                                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                                  {floor.rightWing.join(' · ')}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 block">
                                  الجناح الأيسر
                                </span>
                                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                                  {floor.leftWing.join(' · ')}
                                </span>
                              </div>
                            </div>
                          )}

                          {isSelected && (
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200/70 dark:border-slate-700/70 leading-relaxed">
                              {floor.summaryAr}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* High-Density Tabular Directory View */
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 font-bold text-center w-24">الدور</th>
                    <th className="py-3 px-4 font-bold">الجناح الأيمن</th>
                    <th className="py-3 px-4 font-bold">الجناح الأيسر</th>
                    <th className="py-3 px-4 font-bold hidden xl:table-cell">الاختصاص</th>
                    <th className="py-3 px-4 font-bold text-center w-16">نسخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredFloors.map((floor) => {
                    const isCopied = copiedId === floor.id;
                    const isSelected = activeInspectedFloor.id === floor.id;
                    return (
                      <tr
                        key={floor.id}
                        id={`capital-row-${floor.id}`}
                        onClick={() => setInspectedFloorId(floor.id)}
                        className={`transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-50/55 dark:bg-emerald-950/25'
                            : 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center justify-center min-w-[42px] h-7 px-2 rounded-full ${floor.badgeBgClass} font-mono tabular-nums text-[11px] font-black`}
                          >
                            {floor.floorCode}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                          {floor.rightWing.join(' · ')}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-200">
                          {floor.isFullFloor ? (
                            <span className="text-slate-500 dark:text-slate-400 font-medium">
                              كامل الدور
                            </span>
                          ) : (
                            floor.leftWing.join(' · ')
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400 hidden xl:table-cell max-w-[220px] truncate">
                          {floor.summaryAr}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyFloor(floor);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer"
                            title={`نسخ بيانات ${floor.floorNameAr}`}
                          >
                            {isCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Sticky Side Executive Inspector & Reference Board Panel */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-slate-50/60 dark:bg-slate-950/35 p-4 sm:p-5 flex flex-col gap-5">
          {/* Selected Floor Detail Card (Zero Nested Card Clutter — Clean Dividers) */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                بطاقة الدور المحدد
              </span>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {activeInspectedFloor.categoryLabelAr}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div
                className={`w-14 h-14 rounded-2xl ${activeInspectedFloor.badgeBgClass} flex items-center justify-center font-mono tabular-nums text-xl font-black shadow-sm shrink-0`}
              >
                {activeInspectedFloor.floorCode}
              </div>
              <div className="min-w-0">
                <h4 className="text-base font-black text-slate-900 dark:text-white leading-tight">
                  {activeInspectedFloor.floorNameAr}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeInspectedFloor.isFullFloor ? 'كامل الدور لوحدة واحدة' : 'جناحان (أيمن · أيسر)'}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-0.5">
                  {activeInspectedFloor.isFullFloor ? 'القسم / الجهة' : 'الجناح الأيمن'}
                </span>
                <div className="font-bold text-slate-900 dark:text-slate-100 leading-relaxed">
                  {activeInspectedFloor.rightWing.join(' · ')}
                </div>
              </div>

              {!activeInspectedFloor.isFullFloor && (
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-0.5">
                    الجناح الأيسر
                  </span>
                  <div className="font-bold text-slate-900 dark:text-slate-100 leading-relaxed">
                    {activeInspectedFloor.leftWing.join(' · ')}
                  </div>
                </div>
              )}

              <p className="text-[12px] text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                {activeInspectedFloor.summaryAr}
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleCopyFloor(activeInspectedFloor)}
              className="w-full h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedId === activeInspectedFloor.id ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>تم نسخ موقع {activeInspectedFloor.floorNameAr}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ موقع هذا الدور</span>
                </>
              )}
            </button>
          </div>

          {/* Most-Visited Quick Destinations */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
              <Compass className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>الوجهات الأكثر مراجعة</span>
            </div>

            <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 border-y border-slate-200/70 dark:border-slate-800/80">
              {quickShortcutFloors.map((floor) => {
                const isCurrent = activeInspectedFloor.id === floor.id;
                return (
                  <button
                    key={floor.id}
                    type="button"
                    onClick={() => handleFocusShortcutFloor(floor.id)}
                    className={`w-full py-2 px-1.5 flex items-center justify-between gap-2 text-right transition-colors cursor-pointer ${
                      isCurrent
                        ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <span className="text-xs truncate">{floor.quickShortcutLabel}</span>
                    <span className="font-mono tabular-nums text-[11px] font-extrabold text-slate-500 dark:text-slate-400 shrink-0">
                      دور {floor.floorCode}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

        </aside>
      </div>
    </section>
  );
};
