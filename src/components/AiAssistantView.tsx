/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  UserProfile,
  Task,
  TeacherTask,
  PresenceAttendanceRecord,
  SupportTicket,
  AiChatSession,
  AiChatMessage,
  AiExecutedAction,
} from '../types.ts';
import { TabType } from './Navigation.tsx';
import {
  getAiChatSessions,
  upsertAiChatSession,
  deleteAiChatSession,
  hydrateAiSessionsList,
  createInitialWelcomeMessage,
  getSupportTickets,
  hydrateSupportTicketsList,
  upsertTaskFromServer,
  upsertTeacherTaskFromServer,
  upsertPresenceRecordFromServer,
  upsertSupportTicketFromServer,
} from '../utils/storage.ts';
import { syncAiWorkspaceWithCloud } from '../lib/cloudSync.ts';
import {
  CSC_LAW_CATEGORIES,
  KUWAIT_CSC_LAWS,
  searchKuwaitCscLaws,
  type CscLawCategoryId,
} from '../utils/kuwaitCscLaws.ts';
import {
  splitArabicSpeechChunks,
  verbalizeArabicForSpeech,
} from '../utils/arabicSpeechNormalizer.ts';
import {
  Bot,
  Send,
  Plus,
  Trash2,
  Search,
  FileText,
  Scale,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Copy,
  Check,
  Printer,
  RefreshCw,
  CheckCircle2,
  Clock,
  ArrowUpLeft,
  AlertTriangle,
  X,
  Cloud,
  Pause,
  Play,
  Square,
  Paperclip,
  Image as ImageIcon,
  FileUp,
  RotateCcw,
  CalendarClock,
  BookOpen,
  SlidersHorizontal,
} from 'lucide-react';

const ARABIC_TTS_VOICE_OPTIONS = [
  { id: 'Kore', label: 'صوت رسمي متزن' },
  { id: 'Zephyr', label: 'صوت عربي هادئ' },
  { id: 'Charon', label: 'صوت إداري رصين' },
  { id: 'Puck', label: 'صوت نشيط وسريع' },
  { id: 'Fenrir', label: 'صوت جهوري عميق' },
] as const;

const ARABIC_SPEECH_RATE_OPTIONS = [
  { value: 0.85, label: '٠٫٨٥' },
  { value: 1.0, label: '١٫٠' },
  { value: 1.15, label: '١٫١٥' },
  { value: 1.25, label: '١٫٢٥' },
] as const;

const TTS_VOICE_STORAGE_KEY = 'injaz_ai_tts_voice_v1';
const TTS_RATE_STORAGE_KEY = 'injaz_ai_tts_rate_v1';
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_ATTACHMENT_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const ARABIC_TEST_SAMPLE_TEXT =
  'مرحباً بك في منظومة إنجاز، تم ضبط القراءة الصوتية والردود باللغة العربية الفصحى بوضوح تام.';

interface PendingAttachment {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  previewUrl?: string;
}

interface PrintableMemoState {
  subject: string;
  body: string;
  createdAtLabel: string;
}

interface AiAssistantViewProps {
  activeUser: UserProfile;
  tasks: Task[];
  teacherTasks: TeacherTask[];
  todayPunches: {
    checkIn: PresenceAttendanceRecord | null;
    presence: PresenceAttendanceRecord | null;
    checkOut: PresenceAttendanceRecord | null;
  };
  isCompactFrame?: boolean;
  onNavigateTab: (tab: TabType) => void;
  onDataMutated: () => void;
}

function formatBytesArabic(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extractMemoSubject(text: string): string {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const subjectLine = lines.find((l) => l.startsWith('الموضوع:') || l.startsWith('الموضوع :'));
  if (subjectLine) {
    return subjectLine.replace(/^الموضوع\s*[:：]\s*/, '').trim().slice(0, 140) || 'مذكرة إدارية رسمية';
  }
  const firstClean = (lines[0] || 'مذكرة إدارية رسمية').replace(/^[•\-*#]+\s*/, '');
  return firstClean.slice(0, 110);
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  activeUser,
  tasks,
  teacherTasks,
  todayPunches,
  isCompactFrame = false,
  onNavigateTab,
  onDataMutated,
}) => {
  // Cloud-synced sessions state
  const [sessions, setSessions] = useState<AiChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [sessionSearch, setSessionSearch] = useState('');

  // On-demand calm overlays (zero permanent sidebars)
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [showLawsModal, setShowLawsModal] = useState(false);
  const [showVoicePopover, setShowVoicePopover] = useState(false);
  const [printableMemo, setPrintableMemo] = useState<PrintableMemoState | null>(null);

  // Laws modal search state
  const [lawSearch, setLawSearch] = useState('');
  const [lawCategoryFilter, setLawCategoryFilter] = useState<CscLawCategoryId | 'all'>('all');

  // Sync & feedback states
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

  // Chat composer, attachment & speech states
  const [chatInput, setChatInput] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<PendingAttachment | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [sendingStatusLabel, setSendingStatusLabel] = useState('جاري إعداد الإجابة المختصرة...');
  const [isListening, setIsListening] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Arabic TTS state
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [audioPlaybackState, setAudioPlaybackState] = useState<
    'idle' | 'loading' | 'playing' | 'paused'
  >('idle');
  const [audioSourceMode, setAudioSourceMode] = useState<'server_ai' | 'browser_arabic' | null>(
    null
  );
  const [selectedTtsVoice, setSelectedTtsVoice] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(TTS_VOICE_STORAGE_KEY);
      if (saved && ARABIC_TTS_VOICE_OPTIONS.some((v) => v.id === saved)) return saved;
    } catch {
      // Ignore storage read errors
    }
    return 'Kore';
  });
  const [speechRate, setSpeechRate] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(TTS_RATE_STORAGE_KEY));
      if (ARABIC_SPEECH_RATE_OPTIONS.some((r) => r.value === saved)) return saved;
    } catch {
      // Ignore storage read errors
    }
    return 1.0;
  });
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const speechQueueCancelledRef = useRef<boolean>(false);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const ttsAudioCacheRef = useRef<Map<string, { base64: string; mimeType: string }>>(new Map());
  const speechChunksRef = useRef<string[]>([]);
  const speechChunkIndexRef = useRef<number>(0);
  const speechRateRef = useRef<number>(speechRate);
  speechRateRef.current = speechRate;
  const playbackRequestIdRef = useRef<number>(0);

  const showTransientNotice = useCallback((msg: string) => {
    setInlineNotice(msg);
    window.setTimeout(() => {
      setInlineNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const buildFreshSession = useCallback((user: UserProfile): AiChatSession => {
    const nowIso = new Date().toISOString();
    return {
      id: `sess_${user.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: user.id,
      civilId: user.civilId,
      title: 'محادثة تنفيذية جديدة',
      messages: [createInitialWelcomeMessage(user)],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }, []);

  const syncWithCloud = useCallback(
    async (showFeedback = false) => {
      setIsSyncingCloud(true);
      try {
        const localUserSessions = getAiChatSessions(activeUser.id);
        const localUserTickets = getSupportTickets(activeUser.id);

        const cloudResult = await syncAiWorkspaceWithCloud({
          userId: activeUser.id,
          civilId: activeUser.civilId,
          localSessions: localUserSessions,
          localTickets: localUserTickets,
        });

        if (cloudResult) {
          hydrateAiSessionsList(cloudResult.sessions);
          hydrateSupportTicketsList(cloudResult.tickets);
          setLastSyncedAt(
            new Date().toLocaleTimeString('ar-KW', { hour: '2-digit', minute: '2-digit' })
          );
          if (showFeedback) {
            showTransientNotice('تمت مزامنة المحادثات مع السحابة بنجاح');
          }
        }

        let refreshedSessions = getAiChatSessions(activeUser.id);
        if (refreshedSessions.length === 0) {
          const initial = upsertAiChatSession(buildFreshSession(activeUser), true);
          refreshedSessions = [initial];
        }

        setSessions(refreshedSessions);
        setActiveSessionId((prev) =>
          prev && refreshedSessions.some((s) => s.id === prev) ? prev : refreshedSessions[0].id
        );
      } finally {
        setIsSyncingCloud(false);
      }
    },
    [activeUser, buildFreshSession, showTransientNotice]
  );

  useEffect(() => {
    let initialSessions = getAiChatSessions(activeUser.id);
    if (initialSessions.length === 0) {
      const fresh = upsertAiChatSession(buildFreshSession(activeUser), false);
      initialSessions = [fresh];
    }
    setSessions(initialSessions);
    setActiveSessionId(initialSessions[0].id);
    void syncWithCloud(false);
  }, [activeUser.id, buildFreshSession, syncWithCloud]);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0] || null;

  const hasUserMessages = useMemo(
    () => Boolean(activeSession?.messages.some((m) => m.role === 'user')),
    [activeSession]
  );

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [activeSession?.messages.length, isSendingChat]);

  // Auto-resize textarea smoothly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [chatInput]);

  // Load browser voices & cleanup audio/speech on unmount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hasSpeechSynthesis = 'speechSynthesis' in window;
    const loadVoices = () => {
      if (!hasSpeechSynthesis) return;
      try {
        const list = window.speechSynthesis.getVoices();
        if (Array.isArray(list) && list.length > 0) setAvailableVoices(list);
      } catch {
        // Ignore browser voice enumeration errors
      }
    };
    if (hasSpeechSynthesis) {
      loadVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    }
    return () => {
      playbackRequestIdRef.current += 1;
      speechQueueCancelledRef.current = true;
      if (audioElementRef.current) {
        audioElementRef.current.pause();
        audioElementRef.current.src = '';
        audioElementRef.current = null;
      }
      if (hasSpeechSynthesis) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const handleStartNewSession = () => {
    const fresh = upsertAiChatSession(buildFreshSession(activeUser), true);
    const nextList = getAiChatSessions(activeUser.id);
    setSessions(nextList);
    setActiveSessionId(fresh.id);
    setPendingAttachment(null);
    setShowHistoryDrawer(false);
    textareaRef.current?.focus();
  };

  const handleDeleteSession = (sessionId: string) => {
    deleteAiChatSession(sessionId, activeUser.id);
    let remaining = getAiChatSessions(activeUser.id);
    if (remaining.length === 0) {
      const fresh = upsertAiChatSession(buildFreshSession(activeUser), true);
      remaining = [fresh];
    }
    setSessions(remaining);
    if (activeSessionId === sessionId) {
      setActiveSessionId(remaining[0].id);
    }
    showTransientNotice('تم حذف المحادثة بنجاح');
  };

  const handleCopyText = (text: string, id: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
  };

  // Speech helpers
  const selectBestArabicVoice = useCallback(
    (voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null => {
      if (!voices.length) return null;
      const preferredLangs = ['ar-kw', 'ar-sa', 'ar-ae', 'ar-bh', 'ar-qa', 'ar-om', 'ar-eg', 'ar'];
      for (const langCode of preferredLangs) {
        const match = voices.find((v) => v.lang.toLowerCase() === langCode);
        if (match) return match;
      }
      return (
        voices.find((v) => v.lang.toLowerCase().startsWith('ar')) ||
        voices.find((v) => /arabic|عربي|العربية/i.test(v.name)) ||
        null
      );
    },
    []
  );

  const prepareArabicSpeechChunks = useCallback((rawText: string): string[] => {
    const verbalized = verbalizeArabicForSpeech(rawText);
    if (!verbalized) return [];
    return splitArabicSpeechChunks(verbalized, 170);
  }, []);

  const handleStopSpeech = useCallback(() => {
    playbackRequestIdRef.current += 1;
    speechQueueCancelledRef.current = true;
    speechChunksRef.current = [];
    speechChunkIndexRef.current = 0;

    if (audioElementRef.current) {
      audioElementRef.current.onended = null;
      audioElementRef.current.onerror = null;
      audioElementRef.current.pause();
      audioElementRef.current.src = '';
      audioElementRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setPlayingAudioId(null);
    setAudioPlaybackState('idle');
    setAudioSourceMode(null);
  }, []);

  const speakBrowserChunksFrom = useCallback(
    (id: string, chunks: string[], startIndex: number, requestId: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || chunks.length === 0) {
        handleStopSpeech();
        return;
      }

      const voices =
        availableVoices.length > 0 ? availableVoices : window.speechSynthesis.getVoices();
      const arabicVoice = selectBestArabicVoice(voices);
      if (!arabicVoice) {
        handleStopSpeech();
        showTransientNotice('لم يُعثر على صوت عربي محلي في المتصفح حالياً.');
        return;
      }

      speechQueueCancelledRef.current = false;
      speechChunksRef.current = chunks;
      speechChunkIndexRef.current = startIndex;
      setPlayingAudioId(id);
      setAudioSourceMode('browser_arabic');
      setAudioPlaybackState('playing');

      const speakChunkAt = (index: number) => {
        if (
          speechQueueCancelledRef.current ||
          playbackRequestIdRef.current !== requestId ||
          index >= chunks.length
        ) {
          if (playbackRequestIdRef.current === requestId) {
            setPlayingAudioId(null);
            setAudioPlaybackState('idle');
            setAudioSourceMode(null);
          }
          return;
        }

        speechChunkIndexRef.current = index;
        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        utterance.lang = arabicVoice.lang || 'ar-SA';
        utterance.voice = arabicVoice;
        utterance.rate = speechRateRef.current;
        utterance.pitch = 1.0;

        utterance.onend = () => {
          if (!speechQueueCancelledRef.current && playbackRequestIdRef.current === requestId) {
            speakChunkAt(index + 1);
          }
        };

        utterance.onerror = (evt: SpeechSynthesisErrorEvent) => {
          if (evt?.error === 'interrupted' || evt?.error === 'canceled') return;
          if (playbackRequestIdRef.current === requestId) {
            speechQueueCancelledRef.current = true;
            setPlayingAudioId(null);
            setAudioPlaybackState('idle');
            setAudioSourceMode(null);
          }
        };

        window.speechSynthesis.speak(utterance);
      };

      speakChunkAt(startIndex);
    },
    [availableVoices, handleStopSpeech, selectBestArabicVoice, showTransientNotice]
  );

  const playServerWavBase64 = useCallback(
    async (
      id: string,
      base64Audio: string,
      mimeType: string,
      requestId: number
    ): Promise<boolean> => {
      try {
        if (playbackRequestIdRef.current !== requestId) return false;

        if (audioElementRef.current) {
          audioElementRef.current.onended = null;
          audioElementRef.current.onerror = null;
          audioElementRef.current.pause();
          audioElementRef.current.src = '';
          audioElementRef.current = null;
        }

        const audio = new Audio(`data:${mimeType};base64,${base64Audio}`);
        audio.playbackRate = speechRateRef.current;
        audioElementRef.current = audio;

        audio.onended = () => {
          if (playbackRequestIdRef.current === requestId) {
            audioElementRef.current = null;
            setPlayingAudioId(null);
            setAudioPlaybackState('idle');
            setAudioSourceMode(null);
          }
        };

        audio.onerror = () => {
          if (playbackRequestIdRef.current === requestId) {
            audioElementRef.current = null;
            setPlayingAudioId(null);
            setAudioPlaybackState('idle');
            setAudioSourceMode(null);
          }
        };

        await audio.play();
        if (playbackRequestIdRef.current !== requestId) {
          audio.pause();
          audio.src = '';
          return false;
        }

        setPlayingAudioId(id);
        setAudioSourceMode('server_ai');
        setAudioPlaybackState('playing');
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const handlePauseResumeSpeech = useCallback(() => {
    if (!playingAudioId || audioPlaybackState === 'loading') return;

    if (audioSourceMode === 'server_ai' && audioElementRef.current) {
      if (audioPlaybackState === 'paused') {
        audioElementRef.current.playbackRate = speechRateRef.current;
        void audioElementRef.current.play();
        setAudioPlaybackState('playing');
      } else {
        audioElementRef.current.pause();
        setAudioPlaybackState('paused');
      }
      return;
    }

    if (
      audioSourceMode === 'browser_arabic' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      if (audioPlaybackState === 'paused') {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
          setAudioPlaybackState('playing');
        } else {
          const resumeIdx = speechChunkIndexRef.current;
          const activeChunks = speechChunksRef.current;
          window.speechSynthesis.cancel();
          const nextReqId = ++playbackRequestIdRef.current;
          speakBrowserChunksFrom(playingAudioId, activeChunks, resumeIdx, nextReqId);
        }
      } else {
        window.speechSynthesis.pause();
        setAudioPlaybackState('paused');
      }
    }
  }, [audioPlaybackState, audioSourceMode, playingAudioId, speakBrowserChunksFrom]);

  const handleChangeSpeechVoice = useCallback((voiceId: string) => {
    setSelectedTtsVoice(voiceId);
    try {
      localStorage.setItem(TTS_VOICE_STORAGE_KEY, voiceId);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const handleChangeSpeechRate = useCallback(
    (nextRate: number) => {
      setSpeechRate(nextRate);
      speechRateRef.current = nextRate;
      try {
        localStorage.setItem(TTS_RATE_STORAGE_KEY, String(nextRate));
      } catch {
        // Ignore storage write errors
      }
      if (audioSourceMode === 'server_ai' && audioElementRef.current) {
        audioElementRef.current.playbackRate = nextRate;
      } else if (
        audioSourceMode === 'browser_arabic' &&
        playingAudioId &&
        audioPlaybackState === 'playing' &&
        typeof window !== 'undefined' &&
        'speechSynthesis' in window
      ) {
        const resumeIdx = speechChunkIndexRef.current;
        const activeChunks = speechChunksRef.current;
        speechQueueCancelledRef.current = true;
        window.speechSynthesis.cancel();
        const nextReqId = ++playbackRequestIdRef.current;
        speakBrowserChunksFrom(playingAudioId, activeChunks, resumeIdx, nextReqId);
      }
    },
    [audioPlaybackState, audioSourceMode, playingAudioId, speakBrowserChunksFrom]
  );

  const handleToggleSpeech = async (text: string, id: string) => {
    if (playingAudioId === id) {
      handleStopSpeech();
      return;
    }

    handleStopSpeech();
    const chunks = prepareArabicSpeechChunks(text);
    if (chunks.length === 0) {
      showTransientNotice('لا يوجد نص عربي صالح للاستماع حالياً');
      return;
    }

    const requestId = ++playbackRequestIdRef.current;
    speechQueueCancelledRef.current = false;
    speechChunksRef.current = chunks;
    speechChunkIndexRef.current = 0;

    setPlayingAudioId(id);
    setAudioPlaybackState('loading');
    setAudioSourceMode(null);

    const cacheKey = `${id}::${selectedTtsVoice}::${chunks.join(' ').slice(0, 80)}`;
    const cachedAudio = ttsAudioCacheRef.current.get(cacheKey);
    if (cachedAudio) {
      const played = await playServerWavBase64(id, cachedAudio.base64, cachedAudio.mimeType, requestId);
      if (played || playbackRequestIdRef.current !== requestId) return;
      speakBrowserChunksFrom(id, chunks, 0, requestId);
      return;
    }

    try {
      const response = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: chunks.join(' '), voiceName: selectedTtsVoice }),
      });

      if (playbackRequestIdRef.current !== requestId || speechQueueCancelledRef.current) return;
      const data = await response.json().catch(() => null);

      if (response.ok && data?.success && !data.fallbackToBrowser && data.audioBase64) {
        const mimeType = String(data.mimeType || 'audio/mpeg');
        const base64 = String(data.audioBase64);
        ttsAudioCacheRef.current.set(cacheKey, { base64, mimeType });
        const played = await playServerWavBase64(id, base64, mimeType, requestId);
        if (played || playbackRequestIdRef.current !== requestId) return;
      }

      speakBrowserChunksFrom(id, chunks, 0, requestId);
    } catch {
      if (playbackRequestIdRef.current !== requestId || speechQueueCancelledRef.current) return;
      speakBrowserChunksFrom(id, chunks, 0, requestId);
    }
  };

  const handleToggleVoiceDictation = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showTransientNotice('الإملاء الصوتي غير متاح في هذا المتصفح، يرجى الكتابة النصية.');
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const startWithLang = (langCode: string, allowRetryFallback: boolean) => {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = langCode;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        recognition.onstart = () => setIsListening(true);
        recognition.onresult = (event: any) => {
          const transcript = event.results?.[0]?.[0]?.transcript;
          if (transcript) {
            setChatInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        };
        recognition.onerror = (evt: any) => {
          if (allowRetryFallback && evt?.error === 'language-not-supported') {
            startWithLang('ar-SA', false);
            return;
          }
          setIsListening(false);
        };
        recognition.onend = () => setIsListening(false);
        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setIsListening(false);
      }
    };
    startWithLang('ar-KW', true);
  };

  // File attachment loader (JPG / PNG / WebP / PDF)
  const loadAttachmentFile = useCallback(
    (file: File | null | undefined) => {
      if (!file) return;
      if (!ALLOWED_ATTACHMENT_MIMES.has(file.type)) {
        showTransientNotice('يُسمح فقط بإرفاق الصور (JPG, PNG, WebP) أو ملفات PDF.');
        return;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        showTransientNotice('الحد الأقصى لحجم الملف المرفق هو 10 ميجابايت.');
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const resultStr = typeof reader.result === 'string' ? reader.result : '';
        const commaIdx = resultStr.indexOf(',');
        const dataBase64 = commaIdx >= 0 ? resultStr.slice(commaIdx + 1) : resultStr;
        if (!dataBase64) {
          showTransientNotice('تعذر قراءة الملف المرفق، يرجى المحاولة بملف آخر.');
          return;
        }
        setPendingAttachment({
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          dataBase64,
          previewUrl: file.type.startsWith('image/') ? resultStr : undefined,
        });
        textareaRef.current?.focus();
      };
      reader.onerror = () => {
        showTransientNotice('تعذر قراءة الملف المرفق حالياً.');
      };
      reader.readAsDataURL(file);
    },
    [showTransientNotice]
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    loadAttachmentFile(file);
    e.target.value = '';
  };

  const applyExecutedActionsLocally = (actions: AiExecutedAction[]) => {
    if (!Array.isArray(actions) || actions.length === 0) return;
    for (const act of actions) {
      if (act.task) upsertTaskFromServer(act.task);
      if (act.teacherTask) upsertTeacherTaskFromServer(act.teacherTask);
      if (act.presenceRecord) upsertPresenceRecordFromServer(act.presenceRecord);
      if (act.supportTicket) upsertSupportTicketFromServer(act.supportTicket as SupportTicket);
    }
    onDataMutated();
  };

  const handleSendMessage = async (presetPrompt?: string) => {
    const attachmentToSend = presetPrompt ? null : pendingAttachment;
    const rawText = (presetPrompt ?? chatInput).trim();
    if ((!rawText && !attachmentToSend) || isSendingChat || !activeSession) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    const displayUserText =
      rawText || `تحليل المستند المرفق: ${attachmentToSend?.fileName || 'مستند'}`;

    setChatInput('');
    if (!presetPrompt) setPendingAttachment(null);
    setSendingStatusLabel(
      attachmentToSend ? 'جاري قراءة وتحليل المستند المرفق...' : 'جاري إعداد الإجابة المختصرة...'
    );
    setIsSendingChat(true);

    const nowTimeLabel = new Date().toLocaleTimeString('ar-KW', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: AiChatMessage = {
      id: `usr_${Date.now()}`,
      role: 'user',
      text: displayUserText,
      timestamp: nowTimeLabel,
      ...(attachmentToSend
        ? {
            attachmentMeta: {
              fileName: attachmentToSend.fileName,
              mimeType: attachmentToSend.mimeType,
              sizeBytes: attachmentToSend.sizeBytes,
            },
          }
        : {}),
    };

    const isDefaultTitle =
      activeSession.title === 'محادثة تنفيذية جديدة' || activeSession.messages.length <= 1;
    const computedTitle = isDefaultTitle
      ? displayUserText.slice(0, 46) + (displayUserText.length > 46 ? '…' : '')
      : activeSession.title;

    const interimMessages = [...activeSession.messages, userMsg];
    const interimSession: AiChatSession = {
      ...activeSession,
      title: computedTitle,
      messages: interimMessages,
      updatedAt: new Date().toISOString(),
    };

    upsertAiChatSession(interimSession, false);
    setSessions(getAiChatSessions(activeUser.id));

    try {
      const historyPayload = interimMessages
        .filter((m) => !m.id.startsWith('welcome_') && !m.isError)
        .slice(-8)
        .map((m) => ({
          role: m.role === 'user' ? 'user' : 'model',
          text: m.text,
        }));

      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: rawText,
          history: historyPayload,
          ...(attachmentToSend
            ? {
                attachment: {
                  fileName: attachmentToSend.fileName,
                  mimeType: attachmentToSend.mimeType,
                  dataBase64: attachmentToSend.dataBase64,
                },
              }
            : {}),
          userId: activeUser.id,
          userName: activeUser.name,
          civilId: activeUser.civilId,
          jobTitle: activeUser.jobTitle,
          department: activeUser.department,
          workplace: activeUser.workplace,
          gender: activeUser.gender,
          liveContext: {
            todayPunches,
            tasks,
            teacherTasks,
          },
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data?.reply) {
        const errText =
          data?.error ||
          'تعذر الحصول على رد من المستشار الذكي حالياً، يرجى الضغط على «إعادة المحاولة».';
        const errMsg: AiChatMessage = {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: String(errText),
          timestamp: new Date().toLocaleTimeString('ar-KW', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          isError: true,
          retryPrompt: rawText || undefined,
        };
        const failedSession: AiChatSession = {
          ...interimSession,
          messages: [...interimMessages, errMsg],
          updatedAt: new Date().toISOString(),
        };
        upsertAiChatSession(failedSession, false);
        setSessions(getAiChatSessions(activeUser.id));
        return;
      }

      const executedActions: AiExecutedAction[] = Array.isArray(data?.executedActions)
        ? data.executedActions
        : [];
      if (executedActions.length > 0) {
        applyExecutedActionsLocally(executedActions);
      }

      const assistantMsg: AiChatMessage = {
        id: `ast_${Date.now()}`,
        role: 'assistant',
        text: String(data.reply),
        timestamp: new Date().toLocaleTimeString('ar-KW', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        executedActions: executedActions.length > 0 ? executedActions : undefined,
      };

      const completedSession: AiChatSession = {
        ...interimSession,
        messages: [...interimMessages, assistantMsg],
        updatedAt: new Date().toISOString(),
      };

      upsertAiChatSession(completedSession, true);
      setSessions(getAiChatSessions(activeUser.id));
      setLastSyncedAt(
        new Date().toLocaleTimeString('ar-KW', { hour: '2-digit', minute: '2-digit' })
      );
    } catch {
      const errMsg: AiChatMessage = {
        id: `err_${Date.now()}`,
        role: 'assistant',
        text: 'تعذر الاتصال بالخادم في هذه اللحظة. يرجى التحقق من الاتصال ثم الضغط على «إعادة المحاولة».',
        timestamp: new Date().toLocaleTimeString('ar-KW', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        isError: true,
        retryPrompt: rawText || undefined,
      };
      const failedSession: AiChatSession = {
        ...interimSession,
        messages: [...interimMessages, errMsg],
        updatedAt: new Date().toISOString(),
      };
      upsertAiChatSession(failedSession, false);
      setSessions(getAiChatSessions(activeUser.id));
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleOpenPrintMemo = (text: string) => {
    setPrintableMemo({
      subject: extractMemoSubject(text),
      body: text,
      createdAtLabel: new Date().toLocaleDateString('ar-KW', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    });
  };

  const pendingTasksCount = useMemo(
    () =>
      tasks.filter((t) => t.status !== 'completed').length +
      teacherTasks.filter((t) => t.status !== 'completed').length,
    [tasks, teacherTasks]
  );

  const filteredSessions = useMemo(
    () =>
      sessions.filter((s) =>
        s.title.toLowerCase().includes(sessionSearch.trim().toLowerCase())
      ),
    [sessions, sessionSearch]
  );

  const filteredCscLaws = useMemo(
    () => searchKuwaitCscLaws(lawSearch, lawCategoryFilter),
    [lawSearch, lawCategoryFilter]
  );

  const renderMessageContent = (content: string) => {
    const lines = content.split('\n');
    return (
      <div className="space-y-1.5 text-sm leading-7 text-slate-800 dark:text-slate-100">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={idx} className="h-1" />;

          if (trimmed.startsWith('###') || trimmed.startsWith('##')) {
            return (
              <h4
                key={idx}
                className="font-bold text-slate-900 dark:text-white pt-1.5 text-sm"
              >
                {trimmed.replace(/^[#\s]+/, '')}
              </h4>
            );
          }

          if (/^(الموضوع|الخلاصة|الضوابط|الإجراء المطلوب|السند النظامي)\s*[:：]/.test(trimmed)) {
            const sepIdx = trimmed.search(/[:：]/);
            const label = trimmed.slice(0, sepIdx + 1);
            const rest = trimmed.slice(sepIdx + 1).trim();
            return (
              <p key={idx} className="leading-7">
                <strong className="font-bold text-slate-900 dark:text-white">{label}</strong>{' '}
                <span>{rest}</span>
              </p>
            );
          }

          if (
            trimmed.startsWith('-') ||
            trimmed.startsWith('•') ||
            trimmed.startsWith('*') ||
            /^\d+\./.test(trimmed)
          ) {
            return (
              <div key={idx} className="flex items-start gap-2 pr-0.5">
                <span className="text-emerald-600 dark:text-emerald-400 font-bold select-none mt-0.5">
                  •
                </span>
                <span className="flex-1">
                  {trimmed.replace(/^[-•*]\s*|\d+\.\s*/, '').replace(/\*\*/g, '')}
                </span>
              </div>
            );
          }

          return <p key={idx}>{trimmed.replace(/\*\*/g, '')}</p>;
        })}
      </div>
    );
  };

  return (
    <div className="w-full animate-fade-in">
      {/* Hidden file picker for JPG/PNG/WebP/PDF circular & document analysis */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Calm Full-Width Executive Chat Canvas (Zero Permanent Sidebars) */}
      <section
        aria-label="المساعد الذكي التنفيذي"
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDraggingFile) setIsDraggingFile(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setIsDraggingFile(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          const dropped = e.dataTransfer.files?.[0];
          loadAttachmentFile(dropped);
        }}
        className={`relative w-full bg-white dark:bg-slate-900 border ${
          isDraggingFile
            ? 'border-emerald-500 ring-2 ring-emerald-500/20'
            : 'border-slate-200 dark:border-slate-800'
        } rounded-2xl flex flex-col overflow-hidden ${
          isCompactFrame
            ? 'h-[600px]'
            : 'h-[calc(100vh-10.5rem)] min-h-[560px] max-h-[820px]'
        } print:hidden`}
      >
        {/* Minimal Single-Row Header */}
        <header className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                المساعد الذكي التنفيذي · مستشار ديوان الخدمة المدنية الكويتي
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span>
                  حضور اليوم:{' '}
                  <strong className="font-semibold text-slate-700 dark:text-slate-200">
                    {todayPunches.checkIn ? todayPunches.checkIn.timeFormatted : 'غير مسجل'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  مهام جارية:{' '}
                  <strong className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                    {pendingTasksCount}
                  </strong>
                </span>
                {lastSyncedAt && (
                  <>
                    <span aria-hidden="true" className="hidden sm:inline">
                      ·
                    </span>
                    <span className="hidden sm:inline">مزامنة {lastSyncedAt}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Quiet On-Demand Utility Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleStartNewSession}
              className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>محادثة جديدة</span>
            </button>

            <button
              type="button"
              onClick={() => setShowHistoryDrawer(true)}
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="سجل المحادثات المحفوظة"
            >
              <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>السجل</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500">
                {sessions.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowLawsModal(true)}
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="مرجع قوانين ديوان الخدمة المدنية"
            >
              <Scale className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">القوانين</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowVoicePopover((prev) => !prev)}
                className={`h-8 w-8 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  showVoicePopover || playingAudioId
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
                title="إعدادات القراءة الصوتية بالعربية"
                aria-label="إعدادات القراءة الصوتية"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>

              {showVoicePopover && (
                <div className="absolute left-0 top-10 z-30 w-64 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>إعدادات الصوت العربي</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowVoicePopover(false)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      نبرة الصوت
                    </label>
                    <select
                      value={selectedTtsVoice}
                      onChange={(e) => handleChangeSpeechVoice(e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    >
                      {ARABIC_TTS_VOICE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      سرعة القراءة
                    </span>
                    <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      {ARABIC_SPEECH_RATE_OPTIONS.map((rateObj) => (
                        <button
                          key={rateObj.value}
                          type="button"
                          onClick={() => handleChangeSpeechRate(rateObj.value)}
                          className={`py-1 rounded-md text-[11px] font-bold tabular-nums cursor-pointer transition-colors ${
                            speechRate === rateObj.value
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {rateObj.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleSpeech(ARABIC_TEST_SAMPLE_TEXT, 'test_arabic_voice')}
                    className="w-full h-8 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>تجربة الصوت العربي</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Subtle Active Audio Playback Bar (Visible ONLY while audio is playing) */}
        {playingAudioId && (
          <div className="px-4 sm:px-6 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex items-center justify-between gap-2 text-xs shrink-0">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              {audioPlaybackState === 'loading' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                  <span>جاري تجهيز القراءة الصوتية...</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {audioSourceMode === 'server_ai' ? 'قراءة عربية فصيحة' : 'صوت الجهاز العربي'}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {audioPlaybackState === 'paused' ? 'متوقف مؤقتاً' : 'قيد التشغيل'}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {audioPlaybackState !== 'loading' && (
                <button
                  type="button"
                  onClick={handlePauseResumeSpeech}
                  className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  {audioPlaybackState === 'paused' ? (
                    <>
                      <Play className="w-3 h-3 text-emerald-600" />
                      <span>استئناف</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3 h-3 text-amber-600" />
                      <span>إيقاف مؤقت</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={handleStopSpeech}
                className="h-7 px-2.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-3 h-3" />
                <span>إيقاف</span>
              </button>
            </div>
          </div>
        )}

        {/* Inline Transient Toast Bar */}
        {inlineNotice && (
          <div className="px-4 sm:px-6 py-2 border-b border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-center justify-between gap-2 shrink-0">
            <span>{inlineNotice}</span>
            <button
              type="button"
              onClick={() => setInlineNotice(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:opacity-75 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Centered Calm Messages Stream */}
        <div
          ref={chatScrollRef}
          className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 bg-slate-50/40 dark:bg-slate-950/30"
        >
          <div className="max-w-4xl mx-auto space-y-5">
            {/* Calm Welcome Hero & 4 Core Capability Starters (First-Turn State) */}
            {!hasUserMessages && (
              <div className="py-4 sm:py-6 space-y-6">
                <div className="text-center max-w-2xl mx-auto space-y-2">
                  <div className="w-11 h-11 mx-auto rounded-2xl bg-emerald-600 text-white flex items-center justify-center">
                    <Bot className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                    مرحباً {activeUser.name}، كيف يمكنني خدمتك الآن؟
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    إجابات مختصرة ومباشرة في لوائح ديوان الخدمة المدنية الكويتي، صياغة كتب رسمية جاهزة للطباعة، تحليل صور وملفات PDF، وتنفيذ مهامك وبصمتك فوراً.
                  </p>
                </div>

                {/* 4 Focused Capability Cards (Zero Clutter) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={isSendingChat}
                    onClick={() =>
                      void handleSendMessage(
                        'ما شروط الأعمال الممتازة وعدد الأيام الفعلية للمراحل التعليمية والإداريين؟'
                      )
                    }
                    className="text-right p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                      <Scale className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>استشارة لوائح ودوام وإجازات</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      الدوام المرن، الاستئذانات، الإجازات بأنواعها، وضوابط الأعمال الممتازة بإجابة مباشرة.
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={isSendingChat}
                    onClick={() =>
                      void handleSendMessage(
                        'صُغ كتاباً إدارياً رسمياً جاهزاً للطباعة للاستفسار عن رصيد الإجازات الدورية وإفادة القسم.'
                      )
                    }
                    className="text-right p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                      <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>صياغة كتاب أو مذكرة رسمية</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      إعداد كتب ومذكرات إدارية رسمية متماسكة مع زر طباعة مباشرة كمذكرة معتمدة.
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={isSendingChat}
                    onClick={() => fileInputRef.current?.click()}
                    className="text-right p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                      <FileUp className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                      <span>تحليل قرار أو تعميم (صورة / PDF)</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      أرفق صورة تعميم أو ملف PDF لاستخراج الخلاصة والأرقام والإجراء المطلوب فوراً.
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={isSendingChat}
                    onClick={() =>
                      void handleSendMessage(
                        'أضف موعد اجتماع مراجعة كشوف الدوام غداً الساعة 10 صباحاً، واحسب موعد انصرافي لحضور الساعة 07:30.'
                      )
                    }
                    className="text-right p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                      <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>تنفيذ مهمة أو موعد أو بصمة</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      تسجيل مهمة إدارية أو موعد اجتماع أو بصمة دوام وحساب وقت الانصراف مباشرة.
                    </p>
                  </button>
                </div>
              </div>
            )}

            {/* Conversation Messages */}
            {hasUserMessages &&
              activeSession?.messages
                .filter((m) => !m.id.startsWith('welcome_'))
                .map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[94%] sm:max-w-[85%] rounded-2xl px-4 py-3.5 ${
                          isUser
                            ? 'bg-emerald-600 text-white'
                            : msg.isError
                            ? 'bg-rose-50/90 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/70 text-rose-900 dark:text-rose-200'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        <div
                          className={`flex items-center justify-between gap-4 text-[11px] mb-1.5 tabular-nums ${
                            isUser
                              ? 'text-emerald-100'
                              : msg.isError
                              ? 'text-rose-700 dark:text-rose-300'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <span className="font-bold">
                            {isUser ? activeUser.name : 'المستشار التنفيذي'}
                          </span>
                          <span className="font-mono">{msg.timestamp}</span>
                        </div>

                        {/* User Attachment Chip */}
                        {msg.attachmentMeta && (
                          <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-white/15 border border-white/20 flex items-center gap-2 text-xs">
                            {msg.attachmentMeta.mimeType === 'application/pdf' ? (
                              <FileText className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span className="truncate font-semibold">
                              {msg.attachmentMeta.fileName}
                            </span>
                            {msg.attachmentMeta.sizeBytes ? (
                              <span className="font-mono tabular-nums text-[11px] opacity-80 shrink-0">
                                ({formatBytesArabic(msg.attachmentMeta.sizeBytes)})
                              </span>
                            ) : null}
                          </div>
                        )}

                        {isUser ? (
                          <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                        ) : msg.isError ? (
                          <div className="space-y-2.5">
                            <p className="text-xs sm:text-sm leading-relaxed">{msg.text}</p>
                            {msg.retryPrompt && (
                              <button
                                type="button"
                                disabled={isSendingChat}
                                onClick={() => void handleSendMessage(msg.retryPrompt)}
                                className="h-7 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>إعادة المحاولة</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          renderMessageContent(msg.text)
                        )}

                        {/* Executed Action Receipt Cards */}
                        {msg.executedActions && msg.executedActions.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                            {msg.executedActions.map((act) => {
                              const hasWarning =
                                act.presenceRecord &&
                                act.presenceRecord.isWithinAllowedWindow === false;
                              return (
                                <div
                                  key={act.id}
                                  className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-2 ${
                                    hasWarning
                                      ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
                                      : 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
                                  }`}
                                >
                                  <div className="flex items-start gap-2 min-w-0">
                                    {hasWarning ? (
                                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                    ) : (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                    )}
                                    <div className="min-w-0">
                                      <p className="font-bold text-slate-900 dark:text-white">
                                        {act.title}
                                      </p>
                                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                                        {act.summary}
                                      </p>
                                    </div>
                                  </div>

                                  {act.targetTab && act.targetTab !== 'aiAssistant' && (
                                    <button
                                      type="button"
                                      onClick={() => onNavigateTab(act.targetTab as TabType)}
                                      className="h-7 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-emerald-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                    >
                                      <span>فتح القسم</span>
                                      <ArrowUpLeft className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Quiet Message Utility Bar (Copy · Print Official Memo · Listen) */}
                        {!isUser && !msg.isError && (
                          <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-end gap-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => handleOpenPrintMemo(msg.text)}
                              className="h-7 px-2 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Printer className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                              <span>طباعة كمذكرة رسمية</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleToggleSpeech(msg.text, msg.id)}
                              className={`h-7 px-2 rounded-md inline-flex items-center gap-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                playingAudioId === msg.id
                                  ? 'bg-rose-600 text-white'
                                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {playingAudioId === msg.id && audioPlaybackState === 'loading' ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : playingAudioId === msg.id ? (
                                <VolumeX className="w-3.5 h-3.5" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              )}
                              <span>
                                {playingAudioId === msg.id ? 'إيقاف الصوت' : 'استماع'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCopyText(msg.text, msg.id)}
                              className="h-7 px-2 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {copiedId === msg.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{copiedId === msg.id ? 'تم النسخ' : 'نسخ'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

            {isSendingChat && (
              <div className="flex justify-end">
                <div className="rounded-2xl px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                  <span>{sendingStatusLabel}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Drag-and-Drop Overlay Hint */}
        {isDraggingFile && (
          <div className="absolute inset-0 z-20 bg-emerald-50/90 dark:bg-emerald-950/85 backdrop-blur-[2px] flex items-center justify-center pointer-events-none">
            <div className="p-6 rounded-2xl border-2 border-dashed border-emerald-500 bg-white dark:bg-slate-900 text-center space-y-1.5">
              <FileUp className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                أفلت الصورة أو ملف PDF هنا للتحليل الفوري
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                JPG · PNG · WebP · PDF (حتى 10 ميجابايت)
              </p>
            </div>
          </div>
        )}

        {/* Calm Full-Width Multimodal Composer */}
        <footer className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <div className="max-w-4xl mx-auto space-y-2">
            {/* Pending Attachment Preview Chip */}
            {pendingAttachment && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30">
                <div className="flex items-center gap-2.5 min-w-0">
                  {pendingAttachment.previewUrl ? (
                    <img
                      src={pendingAttachment.previewUrl}
                      alt={pendingAttachment.fileName}
                      className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {pendingAttachment.fileName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {pendingAttachment.mimeType === 'application/pdf' ? 'PDF' : 'صورة'} ·{' '}
                      {formatBytesArabic(pendingAttachment.sizeBytes)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingAttachment(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
                  aria-label="إزالة الملف المرفق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
              className="flex items-end gap-2"
            >
              <button
                type="button"
                disabled={isSendingChat}
                onClick={() => fileInputRef.current?.click()}
                className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-400 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                title="إرفاق صورة قرار أو ملف PDF للتحليل"
                aria-label="إرفاق صورة أو ملف PDF"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={isSendingChat}
                onClick={handleToggleVoiceDictation}
                className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50 ${
                  isListening
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                }`}
                title={isListening ? 'إيقاف الإملاء الصوتي' : 'إملاء صوتي بالعربية'}
                aria-label="الإملاء الصوتي"
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder={
                  isListening
                    ? 'تحدث الآن... جاري تحويل صوتك إلى نص عربي'
                    : pendingAttachment
                    ? 'اكتب سؤالك حول الملف المرفق أو اضغط إرسال للتحليل المباشر...'
                    : 'اكتب سؤالك في لوائح الخدمة المدنية، أو اطلب كتاباً رسمياً أو مهمة أو بصمة...'
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/35 focus:border-emerald-500 resize-none leading-relaxed"
              />

              <button
                type="submit"
                disabled={isSendingChat || (!chatInput.trim() && !pendingAttachment)}
                className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>إرسال</span>
              </button>
            </form>
          </div>
        </footer>
      </section>

      {/* =================================================================== */}
      {/* ON-DEMAND SLIDE-OVER: SAVED CONVERSATIONS HISTORY                   */}
      {/* =================================================================== */}
      {showHistoryDrawer && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[1px] flex justify-start print:hidden"
          onClick={() => setShowHistoryDrawer(false)}
        >
          <aside
            className="w-full max-w-sm h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    سجل المحادثات المحفوظة
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    ({sessions.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="إغلاق السجل"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={sessionSearch}
                    onChange={(e) => setSessionSearch(e.target.value)}
                    placeholder="بحث في المحادثات..."
                    className="w-full h-8 pr-8 pl-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/35"
                  />
                </div>
                <button
                  type="button"
                  disabled={isSyncingCloud}
                  onClick={() => void syncWithCloud(true)}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-60"
                  title="مزامنة مع السحابة"
                >
                  <Cloud className={`w-3.5 h-3.5 text-emerald-600 ${isSyncingCloud ? 'animate-pulse' : ''}`} />
                  <span>مزامنة</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {filteredSessions.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  لا توجد محادثات مطابقة لعبارة البحث.
                </div>
              ) : (
                filteredSessions.map((sess) => {
                  const isSelected = sess.id === activeSession?.id;
                  const updatedTime = new Date(sess.updatedAt).toLocaleDateString('ar-KW', {
                    month: 'short',
                    day: 'numeric',
                  });
                  return (
                    <div
                      key={sess.id}
                      className={`p-3.5 flex items-start justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSessionId(sess.id);
                          setShowHistoryDrawer(false);
                        }}
                        className="flex-1 text-right min-w-0 cursor-pointer"
                      >
                        <p
                          className={`text-xs truncate ${
                            isSelected
                              ? 'font-bold text-emerald-900 dark:text-emerald-200'
                              : 'font-semibold text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {sess.title}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>{sess.messages.length} رسائل</span>
                          <span aria-hidden="true">·</span>
                          <span>{updatedTime}</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSession(sess.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
                        title="حذف المحادثة"
                        aria-label="حذف المحادثة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}

      {/* =================================================================== */}
      {/* ON-DEMAND MODAL: KUWAIT CSC LAWS QUICK REFERENCE                    */}
      {/* =================================================================== */}
      {showLawsModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4 print:hidden"
          onClick={() => setShowLawsModal(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[85vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    مرجع قوانين ولوائح ديوان الخدمة المدنية الكويتي
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    ({KUWAIT_CSC_LAWS.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLawsModal(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={lawSearch}
                    onChange={(e) => setLawSearch(e.target.value)}
                    placeholder="ابحث بالمادة أو الموضوع (مثل: مرضية، 81، أعمال ممتازة، دوام مرن)..."
                    className="w-full h-9 pr-9 pl-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/35"
                  />
                </div>
                <select
                  value={lawCategoryFilter}
                  onChange={(e) => setLawCategoryFilter(e.target.value as CscLawCategoryId | 'all')}
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <option value="all">جميع التصنيفات</option>
                  {CSC_LAW_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.shortTitleAr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
              {filteredCscLaws.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  لا توجد مواد مطابقة لعبارة البحث الحالية.
                </div>
              ) : (
                filteredCscLaws.map((law) => (
                  <div key={law.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {law.title}
                        </h4>
                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                          {law.articleRef}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowLawsModal(false);
                          void handleSendMessage(law.suggestedQuestion);
                        }}
                        className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        اسأل المستشار
                      </button>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {law.summary}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* OFFICIAL PRINTABLE MEMO / LETTER SHEET MODAL                        */}
      {/* =================================================================== */}
      {printableMemo && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4 print:static print:bg-white print:p-0"
          onClick={() => setPrintableMemo(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] bg-white text-slate-900 border border-slate-200 rounded-2xl flex flex-col overflow-hidden print:max-w-none print:max-h-none print:border-0 print:rounded-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Action Header (Hidden in Print) */}
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 print:hidden">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Printer className="w-4 h-4 text-emerald-600" />
                <span>معاينة طباعة الكتاب / المذكرة الرسمية</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyText(printableMemo.body, 'memo_print_copy')}
                  className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === 'memo_print_copy' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === 'memo_print_copy' ? 'تم النسخ' : 'نسخ النص'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة الآن</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintableMemo(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
                  aria-label="إغلاق المعاينة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Clean Printable Official Letter Document */}
            <div className="p-6 sm:p-10 overflow-y-auto space-y-6 bg-white text-slate-900 print:p-6">
              <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-slate-900">
                <div className="space-y-1">
                  <div className="text-base font-extrabold text-slate-900">
                    منظومة إنجاز الإدارية
                  </div>
                  <div className="text-xs font-semibold text-slate-600">
                    {activeUser.workplace || activeUser.department || 'منطقة العاصمة التعليمية'}
                  </div>
                </div>
                <div className="text-left text-xs text-slate-600 space-y-0.5 tabular-nums">
                  <div>التاريخ: {printableMemo.createdAtLabel}</div>
                  <div>المُعدّ: {activeUser.name}</div>
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="memo-subject-input"
                  className="block text-xs font-bold text-slate-500 print:hidden"
                >
                  عنوان الموضوع (قابل للتعديل قبل الطباعة)
                </label>
                <input
                  id="memo-subject-input"
                  type="text"
                  value={printableMemo.subject}
                  onChange={(e) =>
                    setPrintableMemo((prev) => (prev ? { ...prev, subject: e.target.value } : null))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 print:border-0 print:px-0 print:py-0"
                />
              </div>

              <div className="text-sm leading-8 text-slate-800 whitespace-pre-wrap">
                {printableMemo.body}
              </div>

              <div className="pt-8 mt-8 border-t border-slate-200 flex items-end justify-between text-xs text-slate-700">
                <div className="space-y-1">
                  <div className="font-bold text-slate-900">{activeUser.name}</div>
                  <div>{activeUser.jobTitle || 'موظف'}</div>
                  <div className="text-slate-500">
                    {activeUser.department || 'منطقة العاصمة التعليمية'}
                  </div>
                </div>
                <div className="text-center space-y-6">
                  <div className="font-bold text-slate-900">التوقيع والاعتماد</div>
                  <div className="w-40 border-b border-slate-400" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
