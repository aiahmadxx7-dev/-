/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Maximize2,
  Minimize2,
  Download,
  RotateCcw as ResetIcon,
  Sparkles,
  SunMedium,
  Moon,
  Eye,
  FileCheck2,
  Move,
  X,
  Printer,
  Share2,
  Check,
  Building2,
  Calendar,
  Layers,
} from 'lucide-react';

export type ImageFilterMode = 'normal' | 'contrast' | 'photocopy' | 'inverted' | 'warm';

interface ProfessionalImageViewerProps {
  imageUrl: string;
  title: string;
  decreeNumber?: string;
  issuer?: string;
  issueDate?: string;
  onClose?: () => void;
  isStandaloneModal?: boolean;
}

export const ProfessionalImageViewer: React.FC<ProfessionalImageViewerProps> = ({
  imageUrl,
  title,
  decreeNumber = 'وت / و / 55',
  issuer = 'العاصمة',
  issueDate = '31 أكتوبر 2024',
  onClose,
  isStandaloneModal = false,
}) => {
  // Navigation & Zoom State
  const [zoom, setZoom] = useState<number>(100); // 50% to 500%
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [rotation, setRotation] = useState<number>(0); // 0, 90, 180, 270
  const [filterMode, setFilterMode] = useState<ImageFilterMode>('contrast'); // Default to enhanced contrast for scanned docs
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showMinimap, setShowMinimap] = useState<boolean>(true);
  const [showControlsHelp, setShowControlsHelp] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Zoom preset values
  const zoomPresets = [100, 150, 200, 300, 400];

  // Apply CSS Filter based on filterMode for scanned document legibility
  const getFilterStyle = (): string => {
    switch (filterMode) {
      case 'contrast':
        // Clarifies photocopied faded ink and sharpens edges
        return 'contrast(145%) brightness(103%) saturate(110%) drop-shadow(0 0 1px rgba(0,0,0,0.4))';
      case 'photocopy':
        // Crisp high-definition pure monochrome scan
        return 'grayscale(100%) contrast(165%) brightness(105%)';
      case 'inverted':
        // Inverted Dark Mode for low eye strain
        return 'invert(95%) hue-rotate(180deg) contrast(125%) brightness(95%)';
      case 'warm':
        // Warm archival paper tone
        return 'sepia(30%) contrast(120%) brightness(98%)';
      case 'normal':
      default:
        return 'none';
    }
  };

  // Safe Zoom handler
  const handleZoom = useCallback((newZoom: number) => {
    const clamped = Math.min(Math.max(newZoom, 50), 500);
    setZoom(clamped);
    if (clamped <= 100) {
      // Recenter when back to fit
      setPan({ x: 0, y: 0 });
    }
  }, []);

  const handleZoomIn = () => handleZoom(zoom + 25);
  const handleZoomOut = () => handleZoom(zoom - 25);

  const handleReset = () => {
    setZoom(100);
    setPan({ x: 0, y: 0 });
    setRotation(0);
  };

  const handleRotateCW = () => setRotation((prev) => (prev + 90) % 360);
  const handleRotateCCW = () => setRotation((prev) => (prev - 90 + 360) % 360);

  // Double click toggles between 100% and 220%
  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (zoom <= 120) {
      handleZoom(220);
    } else {
      handleReset();
    }
  };

  // Mouse Drag to Pan
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only drag with left click
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    e.preventDefault();
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch Drag & Pinch Support
  const touchStartRef = useRef<{ x: number; y: number; dist: number }>({ x: 0, y: 0, dist: 0 });

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      touchStartRef.current = {
        x: touch.clientX - pan.x,
        y: touch.clientY - pan.y,
        dist: 0,
      };
      setIsDragging(true);
    } else if (e.touches.length === 2) {
      // Pinch to zoom start
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      touchStartRef.current.dist = dist;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 1 && isDragging) {
      const touch = e.touches[0];
      setPan({
        x: touch.clientX - touchStartRef.current.x,
        y: touch.clientY - touchStartRef.current.y,
      });
    } else if (e.touches.length === 2 && touchStartRef.current.dist > 0) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const newDist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const ratio = newDist / touchStartRef.current.dist;
      touchStartRef.current.dist = newDist;
      handleZoom(Math.round(zoom * ratio));
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  // Wheel zoom (Shift or Ctrl or direct wheel)
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -15 : 15;
    handleZoom(zoom + delta);
  };

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {
        setIsFullscreen(!isFullscreen);
      });
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {
        setIsFullscreen(false);
      });
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Keyboard shortcuts (Escape, +/-, R, 0)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '+' || e.key === '=') {
        handleZoom(zoom + 20);
      } else if (e.key === '-' || e.key === '_') {
        handleZoom(zoom - 20);
      } else if (e.key === '0') {
        handleReset();
      } else if (e.key === 'r' || e.key === 'R') {
        handleRotateCW();
      } else if (e.key === 'Escape' && onClose && isStandaloneModal) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zoom, onClose, isStandaloneModal]);

  // Download high-res official image
  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `قرار_رسمي_${decreeNumber.replace(/[\/\s]/g, '_')}_العاصمة.jpeg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Copy shareable info
  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(
        `وثيقة معتمدة: ${title}\nرقم القرار: ${decreeNumber}\nتاريخ الصدور: ${issueDate}\nالعاصمة`
      );
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col bg-slate-950 text-white select-none overflow-hidden ${
        isStandaloneModal
          ? 'fixed inset-0 z-50 h-screen w-screen animate-in fade-in duration-200'
          : 'w-full h-[76vh] rounded-2xl border border-slate-800 shadow-2xl'
      }`}
    >
      {/* ================= TOP PRO TOOLBAR ================= */}
      <div className="shrink-0 px-3 sm:px-5 py-2.5 bg-slate-900/95 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-3 z-30">
        {/* Left / Start: Document Info & Official Stamp Badge */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-black text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded">
                {decreeNumber}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-amber-300 font-bold bg-amber-950/40 border border-amber-500/30 px-2 py-0.5 rounded">
                <Sparkles className="w-3 h-3 text-amber-400" />
                نسخة ممسوحة ومعتمدة
              </span>
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-white truncate max-w-xs sm:max-w-md md:max-w-xl">
              {title}
            </h2>
          </div>
        </div>

        {/* Right / End: Quick Actions & Close */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Filter Modes Dropdown / Segmented Toggle */}
          <div className="hidden lg:flex items-center bg-black/40 border border-white/10 p-0.5 rounded-xl text-[11px]">
            <button
              type="button"
              onClick={() => setFilterMode('contrast')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer ${
                filterMode === 'contrast'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="توضيح التباين الفائق لإبراز خط اليد والأرقام الخافتة"
            >
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>تباين فائق (موصى به)</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterMode('photocopy')}
              className={`px-2 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer ${
                filterMode === 'photocopy'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="نسخة مصورة نقية عالية الدقة بدون شوائب الورق"
            >
              <Layers className="w-3 h-3" />
              <span>تصوير نقي</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterMode('inverted')}
              className={`px-2 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer ${
                filterMode === 'inverted'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="الوضع الليلي المعكوس لراحة العين"
            >
              <Moon className="w-3 h-3" />
              <span>ليلي معكوس</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterMode('normal')}
              className={`px-2 py-1 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer ${
                filterMode === 'normal'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="الصورة الأصلية دون أي مرشحات"
            >
              <SunMedium className="w-3 h-3" />
              <span>الأصل</span>
            </button>
          </div>

          {/* Download Original High-Res */}
          <button
            type="button"
            onClick={handleDownload}
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 transition-all cursor-pointer active:scale-95"
            title="تحميل الصورة الأصلية المعتمدة بصيغة JPEG"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400 group-hover:text-white" />
            <span className="hidden sm:inline">تحميل الأصل</span>
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title={isFullscreen ? 'تصغير ملء الشاشة' : 'ملء الشاشة بالكامل'}
            aria-label="ملء الشاشة"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Standalone Close Button */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 sm:p-2 rounded-xl bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white transition-all cursor-pointer"
              title="إغلاق العارض"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ================= MAIN INTERACTIVE CANVAS ================= */}
      <div
        className={`relative flex-1 overflow-hidden flex items-center justify-center p-2 sm:p-6 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:20px_20px] ${
          isDragging ? 'cursor-grabbing' : zoom > 100 ? 'cursor-grab' : 'cursor-default'
        }`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
      >
        {/* Subtle Watermark Grid for Official Authority Feel */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-5">
          <div className="text-center font-black tracking-widest text-slate-400 rotate-[-25deg] select-none text-4xl sm:text-7xl">
            العاصمة
          </div>
        </div>

        {/* The Scaled, Panned & Rotated Image Element */}
        <div
          className="transition-transform duration-75 ease-out will-change-transform flex items-center justify-center"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom / 100}) rotate(${rotation}deg)`,
            transformOrigin: 'center center',
          }}
        >
          <img
            ref={imageRef}
            src={imageUrl || '/assets/aistudio/images_17960ecd.jpeg'}
            alt={title}
            draggable={false}
            className="max-h-[70vh] sm:max-h-[78vh] w-auto max-w-none rounded-xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8)] border border-white/20 select-none pointer-events-none transition-[filter] duration-200"
            style={{
              filter: getFilterStyle(),
            }}
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/assets/aistudio/images_17960ecd.jpeg';
            }}
          />
        </div>

        {/* Minimap / Viewport Navigator (when zoomed in) */}
        {showMinimap && zoom > 120 && (
          <div className="absolute bottom-16 sm:bottom-20 right-4 w-28 sm:w-36 aspect-[3/4] bg-slate-900/90 backdrop-blur-md border border-white/20 rounded-xl overflow-hidden shadow-2xl p-1 z-20 pointer-events-none hidden sm:block">
            <div className="relative w-full h-full flex items-center justify-center bg-black/60 rounded-lg overflow-hidden">
              <img
                src={imageUrl || '/assets/aistudio/images_17960ecd.jpeg'}
                alt="خريطة مصغرة"
                className="w-full h-full object-contain opacity-70"
              />
              {/* Active Viewport Indicator Frame */}
              <div
                className="absolute border-2 border-emerald-400 bg-emerald-400/20 rounded pointer-events-none transition-all duration-75"
                style={{
                  width: `${Math.max(100 / (zoom / 100), 20)}%`,
                  height: `${Math.max(100 / (zoom / 100), 20)}%`,
                  transform: `translate(${-pan.x / (zoom * 0.15)}px, ${-pan.y / (zoom * 0.15)}px)`,
                }}
              />
            </div>
            <div className="text-[9px] text-center text-slate-400 mt-0.5 font-bold">
              موضع المعاينة المكبرة
            </div>
          </div>
        )}

        {/* Quick Instructions Badge / Help Tooltip */}
        <div className="absolute top-3 right-3 sm:right-auto sm:left-4 z-20 pointer-events-none">
          <div className="bg-slate-900/80 backdrop-blur-md border border-white/10 text-[10px] sm:text-xs text-slate-300 px-3 py-1.5 rounded-xl shadow-lg flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>السحب للتحريك • العجلة للتكبير • نقرتين للتركيز السريع</span>
          </div>
        </div>

        {/* Floating Zoom Percentage Badge */}
        <div className="absolute top-3 left-3 sm:left-auto sm:right-4 z-20">
          <div className="bg-black/80 backdrop-blur-md border border-emerald-500/40 text-emerald-400 font-mono font-black text-xs px-2.5 py-1 rounded-xl shadow-lg flex items-center gap-1.5">
            <ZoomIn className="w-3.5 h-3.5" />
            <span>{zoom}%</span>
          </div>
        </div>
      </div>

      {/* ================= BOTTOM ADVANCED ZOOM & CONTROLS DOCK ================= */}
      <div className="shrink-0 p-2 sm:p-3.5 bg-slate-900/95 backdrop-blur-md border-t border-white/10 z-30">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-2.5">
          {/* Zoom Presets & Steppers */}
          <div className="flex items-center gap-1.5 w-full md:w-auto justify-center sm:justify-start flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 ml-1 hidden sm:inline">
              درجة التكبير:
            </span>

            {/* Zoom Out Step */}
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 50}
              className="p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-emerald-600 disabled:opacity-40 text-white transition-all cursor-pointer active:scale-90"
              title="تصغير (-25%)"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            {/* Zoom Slider */}
            <input
              type="range"
              min={50}
              max={500}
              step={10}
              value={zoom}
              onChange={(e) => handleZoom(Number(e.target.value))}
              className="w-24 sm:w-32 accent-emerald-500 cursor-pointer"
              title={`التكبير: ${zoom}%`}
            />

            {/* Zoom In Step */}
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 500}
              className="p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-emerald-600 disabled:opacity-40 text-white transition-all cursor-pointer active:scale-90"
              title="تكبير (+25%)"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            {/* Quick Presets Pills */}
            <div className="flex items-center gap-1 bg-black/40 border border-white/10 p-0.5 rounded-xl">
              <button
                type="button"
                onClick={handleReset}
                className={`px-2 py-1 rounded-lg text-[10px] sm:text-xs font-bold transition-all cursor-pointer ${
                  zoom === 100 && pan.x === 0 && pan.y === 0
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="ملاءمة الشاشة والأبعاد الأصلية"
              >
                100% (أصل)
              </button>

              <button
                type="button"
                onClick={() => handleZoom(150)}
                className={`px-2 py-1 rounded-lg text-[10px] sm:text-xs font-bold transition-all cursor-pointer ${
                  zoom === 150
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="تكبير بنسبة 150%"
              >
                150%
              </button>

              <button
                type="button"
                onClick={() => handleZoom(250)}
                className={`px-2 py-1 rounded-lg text-[10px] sm:text-xs font-bold transition-all cursor-pointer ${
                  zoom === 250
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="تكبير تدقيق 250%"
              >
                250% 🔍
              </button>

              <button
                type="button"
                onClick={() => handleZoom(400)}
                className={`px-2 py-1 rounded-lg text-[10px] sm:text-xs font-bold transition-all cursor-pointer ${
                  zoom === 400
                    ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                    : 'text-amber-300 hover:text-white'
                }`}
                title="فحص فائق 400% لقراءة الأرقام الدقيقة"
              >
                400% فائق
              </button>
            </div>
          </div>

          {/* Rotation, Recenter & Filter Buttons for mobile/tablet */}
          <div className="flex items-center gap-1.5 w-full md:w-auto justify-center md:justify-end flex-wrap">
            {/* Rotate Left */}
            <button
              type="button"
              onClick={handleRotateCCW}
              className="p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="تدوير 90° يساراً"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {/* Rotate Right */}
            <button
              type="button"
              onClick={handleRotateCW}
              className="p-1.5 sm:p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="تدوير 90° يميناً"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>

            {/* Recenter / Reset View */}
            <button
              type="button"
              onClick={handleReset}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
              title="إعادة ضبط الموقع والتكبير"
            >
              <ResetIcon className="w-3.5 h-3.5" />
              <span>إعادة ضبط</span>
            </button>

            {/* Mobile Filter Toggle */}
            <div className="lg:hidden flex items-center gap-1 bg-black/40 border border-white/10 p-0.5 rounded-xl">
              <button
                type="button"
                onClick={() =>
                  setFilterMode((prev) =>
                    prev === 'contrast' ? 'photocopy' : prev === 'photocopy' ? 'normal' : 'contrast'
                  )
                }
                className="px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-600 text-white flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>
                  {filterMode === 'contrast'
                    ? 'تباين فائق'
                    : filterMode === 'photocopy'
                    ? 'تصوير نقي'
                    : 'أصل'}
                </span>
              </button>
            </div>

            {/* Share / Copy Details */}
            <button
              type="button"
              onClick={handleShare}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-xs active:scale-95"
              title="مشاركة تفاصيل الوثيقة"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-white" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'تم النسخ!' : 'مشاركة'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
