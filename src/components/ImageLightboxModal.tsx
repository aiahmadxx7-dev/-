/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Circular } from '../types.ts';
import { X, ZoomIn, ZoomOut, RotateCcw, Download, Calendar, Building2, Tag } from 'lucide-react';

interface ImageLightboxModalProps {
  circular: Circular | null;
  onClose: () => void;
}

export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  circular,
  onClose,
}) => {
  const [zoom, setZoom] = useState(1);

  if (!circular) return null;

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.3, 3));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.3, 0.7));
  const handleResetZoom = () => setZoom(1);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex flex-col justify-between animate-in fade-in duration-200">
      {/* Top Bar Controls */}
      <div className="p-4 flex items-center justify-between text-white border-b border-white/10 bg-black/40">
        <div>
          <span className="text-xs text-emerald-400 font-mono font-bold block">
            {circular.decreeNumber}
          </span>
          <h3 className="text-sm font-bold truncate max-w-sm sm:max-w-xl text-white">
            {circular.title}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {/* Zoom controls */}
          <div className="hidden sm:flex items-center gap-1 bg-white/10 rounded-xl p-1 border border-white/15">
            <button
              onClick={handleZoomIn}
              className="p-1.5 hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
              title="تكبير"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={handleZoomOut}
              className="p-1.5 hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
              title="تصغير"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={handleResetZoom}
              className="p-1.5 hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
              title="إعادة ضبط الحجم"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="إغلاق"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center Image Canvas */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-4">
        <div
          className="transition-transform duration-200 max-w-full max-h-[75vh]"
          style={{ transform: `scale(${zoom})` }}
        >
          <img
            src={circular.imageUrl}
            alt={circular.title}
            className="max-h-[72vh] max-w-full object-contain rounded-xl shadow-2xl border border-white/20"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {/* Bottom Info Drawer */}
      <div className="p-4 bg-slate-900/90 text-white border-t border-white/10 max-w-3xl mx-auto w-full rounded-t-2xl space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-emerald-400" />
            {circular.issuer}
          </span>
          <span className="flex items-center gap-1.5 font-mono tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            {circular.issueDate}
          </span>
        </div>

        <p className="text-xs text-slate-200 leading-relaxed max-h-20 overflow-y-auto">
          {circular.summary}
        </p>

        {circular.tags.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap text-[10px] text-emerald-300">
            <Tag className="w-3 h-3 text-emerald-400" />
            {circular.tags.map((tag) => (
              <span key={tag} className="bg-white/10 px-2 py-0.5 rounded-md">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
