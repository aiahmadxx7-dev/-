/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { formatTimeHHMM12Ar, parseHHMMToMinutes } from './flexibleWorkHours.ts';

export type PresenceSirenTriggerMode =
  | 'at_open'
  | 'before_open'
  | 'before_close'
  | 'open_and_before_close'
  | 'custom_time';

export type PresenceSirenScope = 'auto' | 'hq' | 'teacher';

export type PresenceSirenSoundStyle =
  | 'police_siren'
  | 'classic_siren'
  | 'dual_tone'
  | 'urgent_pulse'
  | 'fire_bell'
  | 'air_horn';

export interface PresenceSirenSettings {
  enabled: boolean;
  triggerMode: PresenceSirenTriggerMode;
  offsetMinutes: 5 | 10 | 15;
  customTime24: string; // HH:MM
  targetScope: PresenceSirenScope;
  sirenStyle: PresenceSirenSoundStyle;
  volume: number; // 0.3 to 1.0
}

export const DEFAULT_PRESENCE_SIREN_SETTINGS: PresenceSirenSettings = {
  enabled: true,
  triggerMode: 'open_and_before_close',
  offsetMinutes: 10,
  customTime24: '09:01',
  targetScope: 'auto',
  sirenStyle: 'classic_siren',
  volume: 0.85,
};

export const PRESENCE_SIREN_SETTINGS_UPDATED_EVENT = 'kuwait_presence_siren_settings_updated';

const SETTINGS_STORAGE_PREFIX = 'kuwait_presence_siren_settings_v1_';
const FIRED_STORAGE_PREFIX = 'kuwait_presence_siren_fired_v1_';

export function getLocalTodayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function clampMinutesToHHMM(totalMinutes: number): string {
  const safe = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getPresenceSirenSettings(userId: string): PresenceSirenSettings {
  try {
    const raw = localStorage.getItem(`${SETTINGS_STORAGE_PREFIX}${userId || 'default'}`);
    if (!raw) return { ...DEFAULT_PRESENCE_SIREN_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<PresenceSirenSettings>;
    const offset =
      parsed.offsetMinutes === 5 || parsed.offsetMinutes === 10 || parsed.offsetMinutes === 15
        ? parsed.offsetMinutes
        : DEFAULT_PRESENCE_SIREN_SETTINGS.offsetMinutes;
    const triggerMode: PresenceSirenTriggerMode =
      parsed.triggerMode === 'at_open' ||
      parsed.triggerMode === 'before_open' ||
      parsed.triggerMode === 'before_close' ||
      parsed.triggerMode === 'open_and_before_close' ||
      parsed.triggerMode === 'custom_time'
        ? parsed.triggerMode
        : DEFAULT_PRESENCE_SIREN_SETTINGS.triggerMode;
    const targetScope: PresenceSirenScope =
      parsed.targetScope === 'auto' ||
      parsed.targetScope === 'hq' ||
      parsed.targetScope === 'teacher'
        ? parsed.targetScope
        : DEFAULT_PRESENCE_SIREN_SETTINGS.targetScope;
    const sirenStyle: PresenceSirenSoundStyle =
      parsed.sirenStyle === 'police_siren' ||
      parsed.sirenStyle === 'classic_siren' ||
      parsed.sirenStyle === 'dual_tone' ||
      parsed.sirenStyle === 'urgent_pulse' ||
      parsed.sirenStyle === 'fire_bell' ||
      parsed.sirenStyle === 'air_horn'
        ? parsed.sirenStyle
        : DEFAULT_PRESENCE_SIREN_SETTINGS.sirenStyle;
    const customTime24 =
      typeof parsed.customTime24 === 'string' && /^\d{2}:\d{2}$/.test(parsed.customTime24)
        ? parsed.customTime24
        : DEFAULT_PRESENCE_SIREN_SETTINGS.customTime24;
    const volume =
      typeof parsed.volume === 'number' && !Number.isNaN(parsed.volume)
        ? Math.max(0.3, Math.min(1, parsed.volume))
        : DEFAULT_PRESENCE_SIREN_SETTINGS.volume;

    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      triggerMode,
      offsetMinutes: offset,
      customTime24,
      targetScope,
      sirenStyle,
      volume,
    };
  } catch {
    return { ...DEFAULT_PRESENCE_SIREN_SETTINGS };
  }
}

export function savePresenceSirenSettings(
  userId: string,
  settings: PresenceSirenSettings
): PresenceSirenSettings {
  try {
    localStorage.setItem(
      `${SETTINGS_STORAGE_PREFIX}${userId || 'default'}`,
      JSON.stringify(settings)
    );
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(PRESENCE_SIREN_SETTINGS_UPDATED_EVENT, {
          detail: { userId, settings },
        })
      );
    }
  } catch {
    // Ignore storage errors
  }
  return settings;
}

export function getFiredSirenTriggersToday(userId: string, date: Date = new Date()): string[] {
  try {
    const key = `${FIRED_STORAGE_PREFIX}${userId || 'default'}_${getLocalTodayKey(date)}`;
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function markSirenTriggerFiredToday(
  userId: string,
  triggerId: string,
  date: Date = new Date()
): void {
  try {
    const key = `${FIRED_STORAGE_PREFIX}${userId || 'default'}_${getLocalTodayKey(date)}`;
    const existing = getFiredSirenTriggersToday(userId, date);
    if (!existing.includes(triggerId)) {
      localStorage.setItem(key, JSON.stringify([...existing, triggerId]));
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearFiredSirenTriggersToday(userId: string, date: Date = new Date()): void {
  try {
    const key = `${FIRED_STORAGE_PREFIX}${userId || 'default'}_${getLocalTodayKey(date)}`;
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export interface ComputedSirenTrigger {
  id: string;
  time24: string;
  time12Ar: string;
  totalMinutes: number;
  titleAr: string;
  captionAr: string;
}

export function computePresenceSirenTriggers(
  settings: PresenceSirenSettings,
  windowStart24: string,
  windowEnd24: string
): ComputedSirenTrigger[] {
  const startMin = parseHHMMToMinutes(windowStart24, 9 * 60 + 1);
  const endMin = parseHHMMToMinutes(windowEnd24, 10 * 60);
  const offset = settings.offsetMinutes || 10;

  if (settings.triggerMode === 'at_open') {
    const t24 = clampMinutesToHHMM(startMin);
    return [
      {
        id: `at_open_${t24}`,
        time24: t24,
        time12Ar: formatTimeHHMM12Ar(t24),
        totalMinutes: startMin,
        titleAr: 'حان موعد بصمة التواجد الآن!',
        captionAr: 'بدأت نافذة إثبات التواجد الرسمية (+2:01)',
      },
    ];
  }

  if (settings.triggerMode === 'before_open') {
    const target = Math.max(0, startMin - offset);
    const t24 = clampMinutesToHHMM(target);
    return [
      {
        id: `before_open_${offset}_${t24}`,
        time24: t24,
        time12Ar: formatTimeHHMM12Ar(t24),
        totalMinutes: target,
        titleAr: `اقترب موعد بصمة التواجد (خلال ${offset} دقائق)`,
        captionAr: `تفتح نافذة التواجد الساعة ${formatTimeHHMM12Ar(windowStart24)}`,
      },
    ];
  }

  if (settings.triggerMode === 'before_close') {
    const target = Math.max(startMin, endMin - offset);
    const t24 = clampMinutesToHHMM(target);
    return [
      {
        id: `before_close_${offset}_${t24}`,
        time24: t24,
        time12Ar: formatTimeHHMM12Ar(t24),
        totalMinutes: target,
        titleAr: `تحذير عاجل: متبقي ${offset} دقائق على إغلاق بصمة التواجد!`,
        captionAr: `تغلق النافذة الساعة ${formatTimeHHMM12Ar(windowEnd24)} — بادر بالتسجيل فوراً`,
      },
    ];
  }

  if (settings.triggerMode === 'open_and_before_close') {
    const openT24 = clampMinutesToHHMM(startMin);
    const closeWarnMin = Math.max(startMin + 1, endMin - offset);
    const closeWarnT24 = clampMinutesToHHMM(closeWarnMin);
    const list: ComputedSirenTrigger[] = [
      {
        id: `dual_open_${openT24}`,
        time24: openT24,
        time12Ar: formatTimeHHMM12Ar(openT24),
        totalMinutes: startMin,
        titleAr: 'حان موعد بصمة التواجد الآن!',
        captionAr: 'بدأت نافذة إثبات التواجد الرسمية (+2:01)',
      },
    ];
    if (closeWarnMin > startMin) {
      list.push({
        id: `dual_close_${offset}_${closeWarnT24}`,
        time24: closeWarnT24,
        time12Ar: formatTimeHHMM12Ar(closeWarnT24),
        totalMinutes: closeWarnMin,
        titleAr: `تحذير عاجل: متبقي ${offset} دقائق على إغلاق بصمة التواجد!`,
        captionAr: `تغلق النافذة الساعة ${formatTimeHHMM12Ar(windowEnd24)} — بادر بالتسجيل فوراً`,
      });
    }
    return list;
  }

  // custom_time
  const customMin = parseHHMMToMinutes(settings.customTime24, startMin);
  const t24 = clampMinutesToHHMM(customMin);
  return [
    {
      id: `custom_${t24}`,
      time24: t24,
      time12Ar: formatTimeHHMM12Ar(t24),
      totalMinutes: customMin,
      titleAr: 'تنبيه موعد بصمة التواجد المخصص!',
      captionAr: `التوقيت المحدد: ${formatTimeHHMM12Ar(t24)} · نافذة التواجد ${formatTimeHHMM12Ar(
        windowStart24
      )} – ${formatTimeHHMM12Ar(windowEnd24)}`,
    },
  ];
}

export function getSirenStyleLabelAr(style: PresenceSirenSoundStyle): string {
  if (style === 'police_siren') return 'صفارة الشرطة';
  if (style === 'classic_siren') return 'صفارة إنذار تصاعدية';
  if (style === 'dual_tone') return 'صفارة طوارئ ثنائية';
  if (style === 'urgent_pulse') return 'صفارة إنذار نبضية';
  if (style === 'fire_bell') return 'جرس إنذار سريع متكرر';
  return 'صفارة تنبيه قوية عميقة';
}

export function getTriggerModeShortSummaryAr(
  settings: PresenceSirenSettings,
  windowStart24: string,
  windowEnd24: string
): string {
  if (!settings.enabled) return 'متوقفة';
  const triggers = computePresenceSirenTriggers(settings, windowStart24, windowEnd24);
  if (triggers.length === 0) return 'مفعّلة';
  if (triggers.length === 1) return triggers[0].time12Ar;
  return `${triggers[0].time12Ar} و ${triggers[1].time12Ar}`;
}

// ============================================================================
// Pure Web Audio API Continuous Emergency Siren Synthesizer
// Zero external audio dependencies — works offline & in PWA reliably
// ============================================================================

export interface SirenPlaybackState {
  playing: boolean;
  mode: 'test' | 'alarm' | null;
  style: PresenceSirenSoundStyle | null;
  audioBlocked: boolean;
}

type SirenPlaybackListener = (state: SirenPlaybackState) => void;

class PresenceSirenAudioEngine {
  private ctx: AudioContext | null = null;
  private loopTimer: number | null = null;
  private activeOscillators: OscillatorNode[] = [];
  private activeGain: GainNode | null = null;
  private playing = false;
  private mode: 'test' | 'alarm' | null = null;
  private currentStyle: PresenceSirenSoundStyle | null = null;
  private audioBlocked = false;
  private listeners = new Set<SirenPlaybackListener>();

  private getAudioContextClass(): typeof AudioContext | null {
    if (typeof window === 'undefined') return null;
    return (
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
      null
    );
  }

  private ensureContext(): AudioContext | null {
    const AudioCtx = this.getAudioContextClass();
    if (!AudioCtx) return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  public unlockAudio(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        if (this.audioBlocked && this.playing) {
          this.audioBlocked = false;
          this.emit();
        }
      }).catch(() => {
        // Browser may still require direct click gesture
      });
    }
  }

  public subscribe(listener: SirenPlaybackListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): SirenPlaybackState {
    return {
      playing: this.playing,
      mode: this.mode,
      style: this.currentStyle,
      audioBlocked: this.audioBlocked,
    };
  }

  public setVolume(volume: number): void {
    if (!this.activeGain || !this.ctx || !this.playing) return;
    const safeVolume = Math.max(0.15, Math.min(1, volume || 0.85)) * 0.42;
    try {
      const now = this.ctx.currentTime;
      this.activeGain.gain.cancelScheduledValues(now);
      this.activeGain.gain.setTargetAtTime(safeVolume, now, 0.04);
    } catch {
      // Ignore gain update errors
    }
  }

  private emit(): void {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  public start(
    style: PresenceSirenSoundStyle,
    volume: number,
    mode: 'test' | 'alarm' = 'alarm'
  ): boolean {
    this.stop(false);
    const ctx = this.ensureContext();
    if (!ctx) return false;

    const safeVolume = Math.max(0.15, Math.min(1, volume || 0.85)) * 0.42;

    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        if (this.playing && ctx.state === 'running') {
          this.audioBlocked = false;
          this.emit();
        }
      }).catch(() => {
        this.audioBlocked = true;
        this.emit();
      });
    }

    this.playing = true;
    this.mode = mode;
    this.currentStyle = style;
    this.audioBlocked = ctx.state !== 'running';

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(safeVolume, ctx.currentTime + 0.06);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, ctx.currentTime);
    filter.Q.setValueAtTime(1.8, ctx.currentTime);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);
    this.activeGain = masterGain;

    const scheduleCycle = () => {
      if (!this.playing || !this.ctx || !this.activeGain) return;
      const now = this.ctx.currentTime;

      if (style === 'police_siren') {
        // Authentic Police Patrol Siren (rapid yelp sweeps: 640Hz -> 1620Hz -> 640Hz x 4)
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        osc1.type = 'sawtooth';
        osc2.type = 'square';

        const osc2Gain = this.ctx.createGain();
        osc2Gain.gain.setValueAtTime(0.32, now);

        const yelpDuration = 0.34;
        const yelpCount = 4;
        osc1.frequency.setValueAtTime(640, now);
        osc2.frequency.setValueAtTime(1280, now);

        for (let i = 0; i < yelpCount; i++) {
          const t0 = now + i * yelpDuration;
          const tPeak = t0 + yelpDuration * 0.5;
          const tEnd = t0 + yelpDuration;
          osc1.frequency.exponentialRampToValueAtTime(1620, tPeak);
          osc1.frequency.exponentialRampToValueAtTime(640, tEnd);
          osc2.frequency.exponentialRampToValueAtTime(2430, tPeak);
          osc2.frequency.exponentialRampToValueAtTime(1280, tEnd);
        }

        const totalDur = yelpDuration * yelpCount;
        subGain.gain.setValueAtTime(0.001, now);
        subGain.gain.linearRampToValueAtTime(0.95, now + 0.04);
        subGain.gain.setValueAtTime(0.95, now + totalDur - 0.04);
        subGain.gain.linearRampToValueAtTime(0.001, now + totalDur);

        osc1.connect(subGain);
        osc2.connect(osc2Gain);
        osc2Gain.connect(subGain);
        subGain.connect(filter);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + totalDur + 0.02);
        osc2.stop(now + totalDur + 0.02);
        this.activeOscillators = [osc1, osc2];
      } else if (style === 'classic_siren') {
        // Classic wailing emergency siren: smooth rise & fall 560Hz -> 1340Hz -> 560Hz
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';

        osc1.frequency.setValueAtTime(560, now);
        osc1.frequency.exponentialRampToValueAtTime(1340, now + 0.68);
        osc1.frequency.exponentialRampToValueAtTime(560, now + 1.36);

        osc2.frequency.setValueAtTime(1120, now);
        osc2.frequency.exponentialRampToValueAtTime(2010, now + 0.68);
        osc2.frequency.exponentialRampToValueAtTime(1120, now + 1.36);

        subGain.gain.setValueAtTime(0.001, now);
        subGain.gain.linearRampToValueAtTime(0.95, now + 0.08);
        subGain.gain.setValueAtTime(0.95, now + 1.26);
        subGain.gain.linearRampToValueAtTime(0.001, now + 1.38);

        osc1.connect(subGain);
        osc2.connect(subGain);
        subGain.connect(filter);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.39);
        osc2.stop(now + 1.39);
        this.activeOscillators = [osc1, osc2];
      } else if (style === 'dual_tone') {
        // Hi-Lo emergency siren alternating crisp 740Hz and 1080Hz
        const osc = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        osc.type = 'sawtooth';

        osc.frequency.setValueAtTime(740, now);
        osc.frequency.setValueAtTime(1080, now + 0.42);
        osc.frequency.setValueAtTime(740, now + 0.84);
        osc.frequency.setValueAtTime(1080, now + 1.26);

        subGain.gain.setValueAtTime(0.001, now);
        subGain.gain.linearRampToValueAtTime(0.9, now + 0.04);
        subGain.gain.setValueAtTime(0.9, now + 1.62);
        subGain.gain.linearRampToValueAtTime(0.001, now + 1.67);

        osc.connect(subGain);
        subGain.connect(filter);
        osc.start(now);
        osc.stop(now + 1.68);
        this.activeOscillators = [osc];
      } else if (style === 'urgent_pulse') {
        // Urgent triple-burst siren pulse
        const bursts = [0, 0.24, 0.48];
        const created: OscillatorNode[] = [];
        for (const offsetSec of bursts) {
          const osc = this.ctx.createOscillator();
          const burstGain = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(960, now + offsetSec);
          osc.frequency.linearRampToValueAtTime(1320, now + offsetSec + 0.16);

          burstGain.gain.setValueAtTime(0.001, now + offsetSec);
          burstGain.gain.linearRampToValueAtTime(0.85, now + offsetSec + 0.02);
          burstGain.gain.setValueAtTime(0.85, now + offsetSec + 0.14);
          burstGain.gain.linearRampToValueAtTime(0.001, now + offsetSec + 0.18);

          osc.connect(burstGain);
          burstGain.connect(filter);
          osc.start(now + offsetSec);
          osc.stop(now + offsetSec + 0.19);
          created.push(osc);
        }
        this.activeOscillators = created;
      } else if (style === 'fire_bell') {
        // Rapid metallic emergency alarm bell strikes (8 fast bright chimes per cycle)
        const created: OscillatorNode[] = [];
        const strikeCount = 8;
        for (let i = 0; i < strikeCount; i++) {
          const t = now + i * 0.11;
          const osc1 = this.ctx.createOscillator();
          const osc2 = this.ctx.createOscillator();
          const strikeGain = this.ctx.createGain();
          osc1.type = 'triangle';
          osc2.type = 'sine';
          osc1.frequency.setValueAtTime(1480, t);
          osc2.frequency.setValueAtTime(2217, t);

          strikeGain.gain.setValueAtTime(0.001, t);
          strikeGain.gain.linearRampToValueAtTime(0.95, t + 0.01);
          strikeGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

          osc1.connect(strikeGain);
          osc2.connect(strikeGain);
          strikeGain.connect(filter);
          osc1.start(t);
          osc2.start(t);
          osc1.stop(t + 0.105);
          osc2.stop(t + 0.105);
          created.push(osc1, osc2);
        }
        this.activeOscillators = created;
      } else {
        // Deep dual-blast industrial / marine alert horn
        const blasts = [0, 0.62];
        const created: OscillatorNode[] = [];
        for (const offsetSec of blasts) {
          const osc1 = this.ctx.createOscillator();
          const osc2 = this.ctx.createOscillator();
          const blastGain = this.ctx.createGain();
          osc1.type = 'sawtooth';
          osc2.type = 'sawtooth';
          osc1.frequency.setValueAtTime(340, now + offsetSec);
          osc2.frequency.setValueAtTime(428, now + offsetSec);

          blastGain.gain.setValueAtTime(0.001, now + offsetSec);
          blastGain.gain.linearRampToValueAtTime(0.88, now + offsetSec + 0.04);
          blastGain.gain.setValueAtTime(0.88, now + offsetSec + 0.42);
          blastGain.gain.linearRampToValueAtTime(0.001, now + offsetSec + 0.48);

          osc1.connect(blastGain);
          osc2.connect(blastGain);
          blastGain.connect(filter);
          osc1.start(now + offsetSec);
          osc2.start(now + offsetSec);
          osc1.stop(now + offsetSec + 0.5);
          osc2.stop(now + offsetSec + 0.5);
          created.push(osc1, osc2);
        }
        this.activeOscillators = created;
      }
    };

    const intervalMs =
      style === 'police_siren'
        ? 1360
        : style === 'classic_siren'
        ? 1400
        : style === 'dual_tone'
        ? 1680
        : style === 'urgent_pulse'
        ? 1200
        : style === 'fire_bell'
        ? 1120
        : 1520;
    scheduleCycle();
    this.loopTimer = window.setInterval(scheduleCycle, intervalMs);

    this.emit();
    return true;
  }

  public stop(shouldEmit = true): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }

    for (const osc of this.activeOscillators) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeOscillators = [];

    if (this.activeGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.activeGain.gain.cancelScheduledValues(now);
        this.activeGain.gain.setValueAtTime(Math.max(0.0001, this.activeGain.gain.value), now);
        this.activeGain.gain.linearRampToValueAtTime(0.0001, now + 0.04);
        const gainToDisconnect = this.activeGain;
        window.setTimeout(() => {
          try {
            gainToDisconnect.disconnect();
          } catch {
            // Ignore
          }
        }, 60);
      } catch {
        // Ignore
      }
    }
    this.activeGain = null;
    this.playing = false;
    this.mode = null;
    this.currentStyle = null;
    this.audioBlocked = false;

    if (shouldEmit) {
      this.emit();
    }
  }
}

export const presenceSirenEngine = new PresenceSirenAudioEngine();
