/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type MorningSheetScope = 'hq' | 'teacher';

export interface MorningSheetAttachment {
  id: string;
  scope: MorningSheetScope;
  userId: string;
  dateKey: string; // YYYY-MM-DD (local)
  imageUrl: string; // Compressed JPEG/PNG Data URL
  fileName: string;
  attachedAt: string; // ISO string
}

const STORAGE_KEY = 'kuwait_morning_sheet_attachments_v1';
const MAX_STORED_ATTACHMENTS = 14;
const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_IMAGE_DIMENSION = 1400; // Sharp enough to read attendance sheets cleanly
const TARGET_MAX_DATA_URL_LENGTH = 480_000; // ~360 KB binary equivalent

export const MORNING_SHEET_UPDATED_EVENT = 'kuwait_morning_sheet_updated';

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readAllAttachments(): MorningSheetAttachment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MorningSheetAttachment[]) : [];
  } catch {
    return [];
  }
}

function writeAllAttachments(items: MorningSheetAttachment[]): boolean {
  let list = [...items]
    .sort((a, b) => (b.attachedAt || '').localeCompare(a.attachedAt || ''))
    .slice(0, MAX_STORED_ATTACHMENTS);

  while (list.length > 0) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(MORNING_SHEET_UPDATED_EVENT, { detail: list }));
      }
      return true;
    } catch {
      // Trim oldest attachment on QuotaExceededError and retry
      if (list.length <= 1) return false;
      list = list.slice(0, list.length - 1);
    }
  }

  try {
    localStorage.setItem(STORAGE_KEY, '[]');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(MORNING_SHEET_UPDATED_EVENT, { detail: [] }));
    }
    return true;
  } catch {
    return false;
  }
}

export function getTodayMorningSheetAttachment(
  scope: MorningSheetScope,
  userId: string,
  date: Date = new Date()
): MorningSheetAttachment | null {
  const dateKey = getLocalDateKey(date);
  const all = readAllAttachments();
  return (
    all.find(
      (item) => item.scope === scope && item.userId === userId && item.dateKey === dateKey
    ) || null
  );
}

export function saveTodayMorningSheetAttachment(
  scope: MorningSheetScope,
  userId: string,
  payload: { imageUrl: string; fileName: string; attachedAt?: string },
  date: Date = new Date()
): { ok: boolean; attachment?: MorningSheetAttachment; error?: string } {
  const dateKey = getLocalDateKey(date);
  const attachedAt = payload.attachedAt || new Date().toISOString();
  const entry: MorningSheetAttachment = {
    id: `sheet_${scope}_${dateKey}_${Date.now()}`,
    scope,
    userId,
    dateKey,
    imageUrl: payload.imageUrl,
    fileName: payload.fileName || 'كشف الحضور الصباحي.jpg',
    attachedAt,
  };

  const all = readAllAttachments().filter(
    (item) => !(item.scope === scope && item.userId === userId && item.dateKey === dateKey)
  );
  all.unshift(entry);

  const saved = writeAllAttachments(all);
  if (!saved) {
    return {
      ok: false,
      error: 'مساحة التخزين المحلية ممتلئة؛ يرجى اختيار صورة أصغر أو مسح بعض المرفقات القديمة.',
    };
  }
  return { ok: true, attachment: entry };
}

export function removeTodayMorningSheetAttachment(
  scope: MorningSheetScope,
  userId: string,
  date: Date = new Date()
): void {
  const dateKey = getLocalDateKey(date);
  const next = readAllAttachments().filter(
    (item) => !(item.scope === scope && item.userId === userId && item.dateKey === dateKey)
  );
  writeAllAttachments(next);
}

function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.toLowerCase().startsWith('image/')) {
    return true;
  }
  return /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '');
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة ملف الصورة.'));
      }
    };
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر معالجة الصورة المختارة؛ تأكد أنها صورة صالحة.'));
    img.src = src;
  });
}

/**
 * Validates and compresses an uploaded attendance sheet photo into a sharp,
 * localStorage-friendly JPEG Data URL while preserving readability of names/signatures.
 */
export async function compressAttendanceSheetImage(
  file: File
): Promise<{ imageUrl: string; fileName: string }> {
  if (!isSupportedImageFile(file)) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('حجم الصورة كبير جداً (الحد الأقصى 15 ميجابايت).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;
  if (!origW || !origH) {
    throw new Error('أبعاد الصورة غير صالحة.');
  }

  const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(origW, origH));
  const targetW = Math.max(1, Math.round(origW * scale));
  const targetH = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { imageUrl: rawDataUrl, fileName: file.name || 'كشف الحضور الصباحي.jpg' };
  }

  // White background avoids transparent PNG turning black in JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let dataUrl = canvas.toDataURL('image/jpeg', 0.8);
  if (dataUrl.length > TARGET_MAX_DATA_URL_LENGTH) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.65);
  }
  if (dataUrl.length > TARGET_MAX_DATA_URL_LENGTH * 1.35) {
    const smallerCanvas = document.createElement('canvas');
    const shrink = 0.75;
    smallerCanvas.width = Math.max(1, Math.round(targetW * shrink));
    smallerCanvas.height = Math.max(1, Math.round(targetH * shrink));
    const sCtx = smallerCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#ffffff';
      sCtx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
      sCtx.drawImage(img, 0, 0, smallerCanvas.width, smallerCanvas.height);
      dataUrl = smallerCanvas.toDataURL('image/jpeg', 0.62);
    }
  }

  return {
    imageUrl: dataUrl,
    fileName: file.name || 'كشف الحضور الصباحي.jpg',
  };
}

export interface MorningSheetReadCandidate {
  date: string;
  time24: string;
  label: string;
}

export interface MorningSheetReadResult {
  found: boolean;
  checkInTime24: string;
  dateDetected: string;
  employeeName: string;
  sourceLabel: string;
  confidence: 'high' | 'medium' | 'low';
  note: string;
  candidates: MorningSheetReadCandidate[];
}

export async function readMorningCheckInFromSheetImage(params: {
  imageDataUrl: string;
  fileName?: string;
  employeeName?: string;
  scope: MorningSheetScope;
  stageLabel?: string;
  todayDateKey?: string;
  signal?: AbortSignal;
}): Promise<MorningSheetReadResult> {
  const response = await fetch('/api/attendance-sheet/read-morning', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageDataUrl: params.imageDataUrl,
      fileName: params.fileName || '',
      employeeName: params.employeeName || '',
      scope: params.scope,
      stageLabel: params.stageLabel || '',
      todayDateKey: params.todayDateKey || getLocalDateKey(),
    }),
    signal: params.signal,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof payload?.error === 'string' && payload.error.trim()
        ? payload.error
        : 'تعذر قراءة صورة كشف الحضور حالياً. يرجى المحاولة مرة أخرى.'
    );
  }

  return {
    found: Boolean(payload?.found),
    checkInTime24: typeof payload?.checkInTime24 === 'string' ? payload.checkInTime24 : '',
    dateDetected: typeof payload?.dateDetected === 'string' ? payload.dateDetected : '',
    employeeName: typeof payload?.employeeName === 'string' ? payload.employeeName : '',
    sourceLabel: typeof payload?.sourceLabel === 'string' ? payload.sourceLabel : '',
    confidence:
      payload?.confidence === 'high' || payload?.confidence === 'low'
        ? payload.confidence
        : 'medium',
    note: typeof payload?.note === 'string' ? payload.note : '',
    candidates: Array.isArray(payload?.candidates) ? payload.candidates : [],
  };
}

