/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { formatTimeHHMM12Ar, parseHHMMToMinutes } from './flexibleWorkHours.ts';

export type AttendanceSirenLeadMinutes = 0 | 5 | 10 | 15;

export type AttendanceSirenTone =
  | 'royal_chime'
  | 'soft_bell'
  | 'calm_radar'
  | 'clear_signal';

export interface AttendanceSirenSettings {
  presenceEnabled: boolean;
  presenceLeadMinutes: AttendanceSirenLeadMinutes;
  presenceTone: AttendanceSirenTone;
  checkOutEnabled: boolean;
  checkOutLeadMinutes: AttendanceSirenLeadMinutes;
  checkOutTone: AttendanceSirenTone;
  volume: number; // 0.2 - 1.0
}

export const DEFAULT_ATTENDANCE_SIREN_SETTINGS: AttendanceSirenSettings = {
  presenceEnabled: false,
  presenceLeadMinutes: 0,
  presenceTone: 'royal_chime',
  checkOutEnabled: false,
  checkOutLeadMinutes: 0,
  checkOutTone: 'clear_signal',
  volume: 0.75,
};

export const ATTENDANCE_SIREN_UPDATED_EVENT = 'injaz_attendance_siren_v3_updated';
const STORAGE_PREFIX = 'injaz_attendance_siren_v3_';
const FIRED_PREFIX = 'injaz_attendance_siren_fired_v3_';

export const SIREN_TONE_OPTIONS: Array<{
  id: AttendanceSirenTone;
  label: string;
  desc: string;
}> = [
  {
    id: 'royal_chime',
    label: 'نغمة تنبيه رسمية',
    desc: 'رنين هادئ ومتوازن للتنبيهات اليومية',
  },
  {
    id: 'soft_bell',
    label: 'جرس مكتبي ناعم',
    desc: 'رنين كريستالي لطيف ومناسب لبيئة العمل',
  },
  {
    id: 'calm_radar',
    label: 'تذكير متزن',
    desc: 'نغمتان متناغمتان بتكرار لطيف وواضح',
  },
  {
    id: 'clear_signal',
    label: 'إشارة تنبيه واضحة',
    desc: 'نغمة مهنية بارزة لمواعيد الحضور والانصراف',
  },
];

export const SIREN_LEAD_OPTIONS: Array<{
  value: AttendanceSirenLeadMinutes;
  label: string;
}> = [
  { value: 0, label: 'عند الوقت' },
  { value: 5, label: 'قبل 5 د' },
  { value: 10, label: 'قبل 10 د' },
  { value: 15, label: 'قبل 15 د' },
];

function isValidLead(v: unknown): v is AttendanceSirenLeadMinutes {
  return v === 0 || v === 5 || v === 10 || v === 15;
}

function isValidTone(v: unknown): v is AttendanceSirenTone {
  return (
    v === 'royal_chime' ||
    v === 'soft_bell' ||
    v === 'calm_radar' ||
    v === 'clear_signal'
  );
}

export function getAttendanceSirenSettings(userId: string): AttendanceSirenSettings {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId || 'default'}`);
    if (!raw) return { ...DEFAULT_ATTENDANCE_SIREN_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AttendanceSirenSettings>;
    return {
      presenceEnabled:
        typeof parsed.presenceEnabled === 'boolean'
          ? parsed.presenceEnabled
          : DEFAULT_ATTENDANCE_SIREN_SETTINGS.presenceEnabled,
      presenceLeadMinutes: isValidLead(parsed.presenceLeadMinutes)
        ? parsed.presenceLeadMinutes
        : DEFAULT_ATTENDANCE_SIREN_SETTINGS.presenceLeadMinutes,
      presenceTone: isValidTone(parsed.presenceTone)
        ? parsed.presenceTone
        : DEFAULT_ATTENDANCE_SIREN_SETTINGS.presenceTone,
      checkOutEnabled:
        typeof parsed.checkOutEnabled === 'boolean'
          ? parsed.checkOutEnabled
          : DEFAULT_ATTENDANCE_SIREN_SETTINGS.checkOutEnabled,
      checkOutLeadMinutes: isValidLead(parsed.checkOutLeadMinutes)
        ? parsed.checkOutLeadMinutes
        : DEFAULT_ATTENDANCE_SIREN_SETTINGS.checkOutLeadMinutes,
      checkOutTone: isValidTone(parsed.checkOutTone)
        ? parsed.checkOutTone
        : DEFAULT_ATTENDANCE_SIREN_SETTINGS.checkOutTone,
      volume:
        typeof parsed.volume === 'number' && !isNaN(parsed.volume)
          ? Math.max(0.2, Math.min(1, parsed.volume))
          : DEFAULT_ATTENDANCE_SIREN_SETTINGS.volume,
    };
  } catch {
    return { ...DEFAULT_ATTENDANCE_SIREN_SETTINGS };
  }
}

export function saveAttendanceSirenSettings(
  userId: string,
  settings: AttendanceSirenSettings
): AttendanceSirenSettings {
  const normalized: AttendanceSirenSettings = {
    ...settings,
    presenceTone: isValidTone(settings.presenceTone)
      ? settings.presenceTone
      : DEFAULT_ATTENDANCE_SIREN_SETTINGS.presenceTone,
    checkOutTone: isValidTone(settings.checkOutTone)
      ? settings.checkOutTone
      : DEFAULT_ATTENDANCE_SIREN_SETTINGS.checkOutTone,
    volume: Math.max(0.2, Math.min(1, settings.volume)),
  };

  // Immediately stop any active alarm if its category was disabled
  const currentPlayback = attendanceSirenEngine.getState();
  if (currentPlayback.playing && currentPlayback.mode === 'alarm') {
    if (
      (currentPlayback.kind === 'presence' && !normalized.presenceEnabled) ||
      (currentPlayback.kind === 'checkout' && !normalized.checkOutEnabled) ||
      (!normalized.presenceEnabled && !normalized.checkOutEnabled)
    ) {
      attendanceSirenEngine.stop();
    }
  }

  try {
    localStorage.setItem(`${STORAGE_PREFIX}${userId || 'default'}`, JSON.stringify(normalized));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(ATTENDANCE_SIREN_UPDATED_EVENT, {
          detail: { userId, settings: normalized },
        })
      );
    }
  } catch {
    // Ignore storage quota errors
  }

  return normalized;
}

function getTodayDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function getFiredSirenKeysToday(userId: string, d: Date = new Date()): string[] {
  try {
    const raw = localStorage.getItem(
      `${FIRED_PREFIX}${userId || 'default'}_${getTodayDateKey(d)}`
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function markSirenKeyFiredToday(
  userId: string,
  triggerKey: string,
  d: Date = new Date()
): void {
  try {
    const storageKey = `${FIRED_PREFIX}${userId || 'default'}_${getTodayDateKey(d)}`;
    const existing = getFiredSirenKeysToday(userId, d);
    if (!existing.includes(triggerKey)) {
      localStorage.setItem(storageKey, JSON.stringify([...existing, triggerKey]));
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearFiredSirenKeysForKindToday(
  userId: string,
  kind: 'presence' | 'checkout',
  d: Date = new Date()
): void {
  try {
    const storageKey = `${FIRED_PREFIX}${userId || 'default'}_${getTodayDateKey(d)}`;
    const existing = getFiredSirenKeysToday(userId, d);
    const filtered = existing.filter((k) => !k.includes(`_${kind}_`));
    localStorage.setItem(storageKey, JSON.stringify(filtered));
  } catch {
    // Ignore storage errors
  }
}

export function computeSirenTriggerTime(
  targetTime24: string,
  leadMinutes: AttendanceSirenLeadMinutes,
  minMinuteBound = 6 * 60
): { totalMinutes: number; time24: string; time12Ar: string } {
  const base = parseHHMMToMinutes(targetTime24, 9 * 60 + 1);
  const totalMinutes = Math.max(minMinuteBound, base - leadMinutes);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  const time24 = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return {
    totalMinutes,
    time24,
    time12Ar: formatTimeHHMM12Ar(time24),
  };
}

export interface AttendanceSirenPlaybackState {
  playing: boolean;
  mode: 'idle' | 'test' | 'alarm';
  kind: 'presence' | 'checkout' | null;
  tone: AttendanceSirenTone | null;
}

type PlaybackListener = (state: AttendanceSirenPlaybackState) => void;

class AttendanceSirenAudioEngine {
  private ctx: AudioContext | null = null;
  private cycleIntervalId: number | null = null;
  private autoStopTimeoutId: number | null = null;
  private activeNodes: Array<{ stop?: () => void; disconnect: () => void }> = [];
  private state: AttendanceSirenPlaybackState = {
    playing: false,
    mode: 'idle',
    kind: null,
    tone: null,
  };
  private listeners = new Set<PlaybackListener>();

  private emit() {
    const snapshot = { ...this.state };
    this.listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch {
        // Ignore listener errors
      }
    });
  }

  public subscribe(listener: PlaybackListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.state });
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): AttendanceSirenPlaybackState {
    return { ...this.state };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlockAudio(): void {
    try {
      this.ensureContext();
    } catch {
      // Ignore unlock errors
    }
  }

  private playPatternCycle(tone: AttendanceSirenTone, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const masterLevel = Math.max(0.06, Math.min(0.36, volume * 0.32));

    // Warm low-pass filter to keep every tone studio-smooth and pleasant
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, now);
    filter.Q.setValueAtTime(0.7, now);
    filter.connect(ctx.destination);
    this.activeNodes.push(filter);

    const scheduleChimeNote = (
      startOffset: number,
      duration: number,
      freq: number,
      overtoneRatio = 2,
      overtoneGainScale = 0.2,
      levelScale = 1
    ) => {
      const oscMain = ctx.createOscillator();
      const oscHarm = ctx.createOscillator();
      const gainMain = ctx.createGain();
      const gainHarm = ctx.createGain();

      oscMain.type = 'sine';
      oscMain.frequency.setValueAtTime(freq, now + startOffset);

      oscHarm.type = 'triangle';
      oscHarm.frequency.setValueAtTime(freq * overtoneRatio, now + startOffset);

      const peak = masterLevel * levelScale;
      gainMain.gain.setValueAtTime(0.0001, now + startOffset);
      gainMain.gain.exponentialRampToValueAtTime(peak, now + startOffset + 0.018);
      gainMain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      gainHarm.gain.setValueAtTime(0.0001, now + startOffset);
      gainHarm.gain.exponentialRampToValueAtTime(
        Math.max(0.0002, peak * overtoneGainScale),
        now + startOffset + 0.014
      );
      gainHarm.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration * 0.58);

      oscMain.connect(gainMain);
      oscHarm.connect(gainHarm);
      gainMain.connect(filter);
      gainHarm.connect(filter);

      oscMain.start(now + startOffset);
      oscHarm.start(now + startOffset);
      oscMain.stop(now + startOffset + duration + 0.04);
      oscHarm.stop(now + startOffset + duration + 0.04);

      this.activeNodes.push(oscMain, oscHarm, gainMain, gainHarm);
      oscMain.onended = () => {
        try {
          oscMain.disconnect();
          oscHarm.disconnect();
          gainMain.disconnect();
          gainHarm.disconnect();
        } catch {
          // Ignore cleanup errors
        }
      };
    };

    if (tone === 'royal_chime') {
      // Refined executive ascending triad (C5 -> E5 -> G5 -> C6)
      scheduleChimeNote(0.0, 0.42, 523.25, 2, 0.18, 0.9);
      scheduleChimeNote(0.16, 0.46, 659.25, 2, 0.2, 0.95);
      scheduleChimeNote(0.32, 0.52, 783.99, 2, 0.22, 1.0);
      scheduleChimeNote(0.5, 0.78, 1046.5, 2, 0.16, 0.95);
    } else if (tone === 'soft_bell') {
      // Gentle resonant crystal desk bell (A5 -> E6)
      scheduleChimeNote(0.0, 0.72, 880.0, 2.756, 0.14, 0.92);
      scheduleChimeNote(0.34, 0.92, 1318.51, 2.0, 0.12, 0.85);
    } else if (tone === 'calm_radar') {
      // Balanced rhythmic two-note reminder (F5 -> A5, F5 -> A5)
      scheduleChimeNote(0.0, 0.34, 698.46, 2, 0.16, 0.92);
      scheduleChimeNote(0.22, 0.44, 880.0, 2, 0.18, 0.96);
      scheduleChimeNote(0.76, 0.34, 698.46, 2, 0.16, 0.88);
      scheduleChimeNote(0.98, 0.5, 880.0, 2, 0.18, 0.96);
    } else {
      // clear_signal: Warm two-chord professional resolution (D5+A5 -> F#5+D6)
      scheduleChimeNote(0.0, 0.46, 587.33, 2, 0.2, 0.85);
      scheduleChimeNote(0.0, 0.46, 880.0, 2, 0.16, 0.72);
      scheduleChimeNote(0.34, 0.68, 739.99, 2, 0.18, 0.88);
      scheduleChimeNote(0.34, 0.76, 1174.66, 2, 0.15, 0.85);
    }
  }

  public start(
    tone: AttendanceSirenTone,
    volume: number,
    mode: 'test' | 'alarm',
    kind: 'presence' | 'checkout'
  ): boolean {
    this.stop();

    const ctx = this.ensureContext();
    if (!ctx) return false;

    const safeTone: AttendanceSirenTone = isValidTone(tone) ? tone : 'royal_chime';

    this.state = {
      playing: true,
      mode,
      kind,
      tone: safeTone,
    };
    this.emit();

    const cycleMs = safeTone === 'soft_bell' ? 1900 : safeTone === 'calm_radar' ? 1850 : 1750;
    this.playPatternCycle(safeTone, volume);
    this.cycleIntervalId = window.setInterval(() => {
      this.playPatternCycle(safeTone, volume);
    }, cycleMs);

    // Safety cap: test stops cleanly after 4.2s; alarm auto-stops after 35s max
    const maxDurationMs = mode === 'test' ? 4_200 : 35_000;
    this.autoStopTimeoutId = window.setTimeout(() => {
      this.stop();
    }, maxDurationMs);

    return true;
  }

  public stop(): void {
    if (this.cycleIntervalId !== null) {
      window.clearInterval(this.cycleIntervalId);
      this.cycleIntervalId = null;
    }
    if (this.autoStopTimeoutId !== null) {
      window.clearTimeout(this.autoStopTimeoutId);
      this.autoStopTimeoutId = null;
    }

    const nodes = this.activeNodes.splice(0, this.activeNodes.length);
    for (const node of nodes) {
      try {
        node.stop?.();
      } catch {
        // Already stopped
      }
      try {
        node.disconnect();
      } catch {
        // Already disconnected
      }
    }

    if (this.ctx && this.ctx.state !== 'closed') {
      try {
        void this.ctx.close();
      } catch {
        // Ignore close errors
      }
      this.ctx = null;
    }

    const wasPlaying = this.state.playing;
    this.state = {
      playing: false,
      mode: 'idle',
      kind: null,
      tone: null,
    };
    if (wasPlaying) {
      this.emit();
    }
  }
}

export const attendanceSirenEngine = new AttendanceSirenAudioEngine();
