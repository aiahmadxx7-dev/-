/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  UserProfile,
  Task,
  TeacherTask,
  PresenceAttendanceRecord,
  SupportTicket,
  IssueCategory,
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
  addSupportTicket,
  deleteSupportTicket,
  addTicketFollowUp,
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
  formatCscLawCitationReply,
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
  MessageSquare,
  FileText,
  FolderArchive,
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
} from 'lucide-react';

const ARABIC_TTS_VOICE_OPTIONS = [
  { id: 'Kore', label: 'صوت رسمي متزن (الافتراضي)' },
  { id: 'Zephyr', label: 'صوت عربي هادئ وواضح' },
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
const ARABIC_TEST_SAMPLE_TEXT =
  'مرحباً بك في منظومة إنجاز، تم ضبط القراءة الصوتية والردود باللغة العربية الفصحى بوضوح تام، وموعد الدوام اليوم الساعة السابعة والنصف صباحاً.';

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

type WorkspaceSection = 'chat' | 'laws' | 'new_ticket' | 'archive';

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  activeUser,
  tasks,
  teacherTasks,
  todayPunches,
  isCompactFrame = false,
  onNavigateTab,
  onDataMutated,
}) => {
  const [section, setSection] = useState<WorkspaceSection>('chat');
  const [lawSearch, setLawSearch] = useState('');
  const [lawCategoryFilter, setLawCategoryFilter] = useState<CscLawCategoryId | 'all'>('all');

  // Cloud-synced sessions state
  const [sessions, setSessions] = useState<AiChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [sessionSearch, setSessionSearch] = useState('');
  const [showMobileSessions, setShowMobileSessions] = useState(false);

  // Cloud-synced tickets state
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState<string>('all');
  const [printPreviewTicket, setPrintPreviewTicket] = useState<SupportTicket | null>(null);

  // Sync & feedback states
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

  // Chat composer & speech states
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [isListening, setIsListening] = useState(false);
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
      if (saved && ARABIC_TTS_VOICE_OPTIONS.some((v) => v.id === saved)) {
        return saved;
      }
    } catch {
      // Ignore storage read errors
    }
    return 'Kore';
  });
  const [speechRate, setSpeechRate] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(TTS_RATE_STORAGE_KEY));
      if (ARABIC_SPEECH_RATE_OPTIONS.some((r) => r.value === saved)) {
        return saved;
      }
    } catch {
      // Ignore storage read errors
    }
    return 1.0;
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [aiServiceNotice, setAiServiceNotice] = useState<string | null>(null);

  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const speechQueueCancelledRef = useRef<boolean>(false);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const ttsAudioCacheRef = useRef<Map<string, { base64: string; mimeType: string }>>(new Map());
  const speechChunksRef = useRef<string[]>([]);
  const speechChunkIndexRef = useRef<number>(0);
  const speechRateRef = useRef<number>(speechRate);
  speechRateRef.current = speechRate;
  const playbackRequestIdRef = useRef<number>(0);

  // New Ticket Form states
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [ticketCategory, setTicketCategory] = useState<IssueCategory>('دوام وبصمة والدوام المرن');
  const [ticketPriority, setTicketPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [ticketWorkplace, setTicketWorkplace] = useState(
    activeUser.workplace || activeUser.department || 'العاصمة'
  );
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [ticketFormError, setTicketFormError] = useState<string | null>(null);

  // Ticket Follow-up state
  const [followUpInput, setFollowUpInput] = useState('');
  const [isSendingFollowUp, setIsSendingFollowUp] = useState(false);

  const showTransientNotice = useCallback((msg: string) => {
    setInlineNotice(msg);
    setTimeout(() => {
      setInlineNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const buildFreshSession = useCallback(
    (user: UserProfile): AiChatSession => {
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
    },
    []
  );

  // Load local + synchronize with Cloud SQL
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
            showTransientNotice('تمت مزامنة المحادثات والتذاكر مع قاعدة البيانات السحابية بنجاح');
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

        const refreshedTickets = getSupportTickets(activeUser.id);
        setTickets(refreshedTickets);
        setSelectedTicket((prev) => {
          if (prev) {
            const updatedMatch = refreshedTickets.find((t) => t.id === prev.id);
            if (updatedMatch) return updatedMatch;
          }
          return refreshedTickets[0] || null;
        });
      } finally {
        setIsSyncingCloud(false);
      }
    },
    [activeUser, buildFreshSession, showTransientNotice]
  );

  useEffect(() => {
    setTicketWorkplace(activeUser.workplace || activeUser.department || 'العاصمة');
    let initialSessions = getAiChatSessions(activeUser.id);
    if (initialSessions.length === 0) {
      const fresh = upsertAiChatSession(buildFreshSession(activeUser), false);
      initialSessions = [fresh];
    }
    setSessions(initialSessions);
    setActiveSessionId(initialSessions[0].id);

    const initialTickets = getSupportTickets(activeUser.id);
    setTickets(initialTickets);
    setSelectedTicket(initialTickets[0] || null);

    void syncWithCloud(false);
  }, [activeUser.id, activeUser.workplace, activeUser.department, buildFreshSession, syncWithCloud]);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0] || null;

  // Auto-scroll conversation on new message
  useEffect(() => {
    if (section === 'chat' && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [activeSession?.messages.length, isSendingChat, section]);

  // Load browser speech synthesis voices for Arabic voice matching and clean up on unmount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hasSpeechSynthesis = 'speechSynthesis' in window;
    const loadVoices = () => {
      if (!hasSpeechSynthesis) return;
      try {
        const list = window.speechSynthesis.getVoices();
        if (Array.isArray(list) && list.length > 0) {
          setAvailableVoices(list);
        }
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
    setShowMobileSessions(false);
    setSection('chat');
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
    showTransientNotice('تم حذف الجلسة ومزامنة التحديث سحابياً');
  };

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2200);
  };

  const selectBestArabicVoice = useCallback(
    (voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null => {
      if (!voices.length) return null;
      const preferredLangs = ['ar-kw', 'ar-sa', 'ar-ae', 'ar-bh', 'ar-qa', 'ar-om', 'ar-eg', 'ar'];
      for (const langCode of preferredLangs) {
        const match = voices.find((v) => v.lang.toLowerCase() === langCode);
        if (match) return match;
      }
      const anyArabicLang = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
      if (anyArabicLang) return anyArabicLang;
      const anyArabicName = voices.find((v) => /arabic|عربي|العربية/i.test(v.name));
      return anyArabicName || null;
    },
    []
  );

  const prepareArabicSpeechChunks = useCallback((rawText: string): string[] => {
    const verbalizedArabic = verbalizeArabicForSpeech(rawText);
    if (!verbalizedArabic) return [];
    return splitArabicSpeechChunks(verbalizedArabic, 170);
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
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        handleStopSpeech();
        showTransientNotice('القراءة الصوتية غير مدعومة في هذا المتصفح حالياً');
        return;
      }

      if (chunks.length === 0) {
        handleStopSpeech();
        return;
      }

      const voices =
        availableVoices.length > 0 ? availableVoices : window.speechSynthesis.getVoices();
      const arabicVoice = selectBestArabicVoice(voices);

      // Strict Arabic-only guard: never allow an English OS voice to read or skip Arabic text
      if (!arabicVoice) {
        handleStopSpeech();
        showTransientNotice(
          'لم يُعثر على صوت عربي محلي في جهازك حالياً؛ تأكد من اتصال الإنترنت لتشغيل الصوت العربي السحابي مباشرة.'
        );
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
        utterance.lang = arabicVoice?.lang || 'ar-SA';
        if (arabicVoice) {
          utterance.voice = arabicVoice;
        }
        utterance.rate = speechRateRef.current;
        utterance.pitch = 1.0;

        utterance.onend = () => {
          if (!speechQueueCancelledRef.current && playbackRequestIdRef.current === requestId) {
            speakChunkAt(index + 1);
          }
        };

        utterance.onerror = (evt: SpeechSynthesisErrorEvent) => {
          if (evt?.error === 'interrupted' || evt?.error === 'canceled') {
            return;
          }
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
      const played = await playServerWavBase64(
        id,
        cachedAudio.base64,
        cachedAudio.mimeType,
        requestId
      );
      if (played || playbackRequestIdRef.current !== requestId) return;
      speakBrowserChunksFrom(id, chunks, 0, requestId);
      return;
    }

    try {
      const response = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: chunks.join(' '),
          voiceName: selectedTtsVoice,
        }),
      });

      if (playbackRequestIdRef.current !== requestId || speechQueueCancelledRef.current) {
        return;
      }

      const data = await response.json().catch(() => null);

      if (response.ok && data?.success && !data.fallbackToBrowser && data.audioBase64) {
        const mimeType = String(data.mimeType || 'audio/mpeg');
        const base64 = String(data.audioBase64);
        ttsAudioCacheRef.current.set(cacheKey, { base64, mimeType });
        const played = await playServerWavBase64(id, base64, mimeType, requestId);
        if (played || playbackRequestIdRef.current !== requestId) return;
      }

      if (data?.aiServiceNotice) {
        setAiServiceNotice(String(data.aiServiceNotice));
      }

      speakBrowserChunksFrom(id, chunks, 0, requestId);
    } catch {
      if (playbackRequestIdRef.current !== requestId || speechQueueCancelledRef.current) {
        return;
      }
      speakBrowserChunksFrom(id, chunks, 0, requestId);
    }
  };

  const handleToggleVoiceDictation = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showTransientNotice('الإملاء الصوتي غير متاح في هذا المتصفح، يرجى الكتابة النصية');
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

  // Apply executed server actions to local state immediately and refresh parent app state
  const applyExecutedActionsLocally = (actions: AiExecutedAction[]) => {
    if (!Array.isArray(actions) || actions.length === 0) return;
    let mutatedTicket: SupportTicket | null = null;

    for (const act of actions) {
      if (act.task) {
        upsertTaskFromServer(act.task);
      }
      if (act.teacherTask) {
        upsertTeacherTaskFromServer(act.teacherTask);
      }
      if (act.presenceRecord) {
        upsertPresenceRecordFromServer(act.presenceRecord);
      }
      if (act.supportTicket) {
        mutatedTicket = upsertSupportTicketFromServer(act.supportTicket);
      }
    }

    if (mutatedTicket) {
      const updatedTickets = getSupportTickets(activeUser.id);
      setTickets(updatedTickets);
      setSelectedTicket(mutatedTicket);
    }

    onDataMutated();
  };

  const handleSendMessage = async (presetPrompt?: string) => {
    const textToSend = (presetPrompt ?? chatInput).trim();
    if (!textToSend || isSendingChat || !activeSession) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    setChatInput('');
    setIsSendingChat(true);

    const nowTimeLabel = new Date().toLocaleTimeString('ar-KW', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: AiChatMessage = {
      id: `usr_${Date.now()}`,
      role: 'user',
      text: textToSend,
      timestamp: nowTimeLabel,
    };

    const isDefaultTitle =
      activeSession.title === 'محادثة تنفيذية جديدة' || activeSession.messages.length <= 1;
    const computedTitle = isDefaultTitle
      ? textToSend.slice(0, 48) + (textToSend.length > 48 ? '…' : '')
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
        .filter((m) => !m.id.startsWith('welcome_'))
        .slice(-8)
        .map((m) => ({
          role: m.role === 'user' ? 'user' : 'model',
          text: m.text,
        }));

      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          history: historyPayload,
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

      const data = await response.json();
      if (data?.aiServiceNotice && typeof data.aiServiceNotice === 'string') {
        setAiServiceNotice(data.aiServiceNotice);
      } else if (response.ok && !data?.isOfflineFallback) {
        setAiServiceNotice(null);
      }
      const replyText =
        response.ok && data?.reply
          ? String(data.reply)
          : data?.error ||
            'تعذر استكمال معالجة الطلب في الوقت الحالي، يرجى إعادة المحاولة بعد لحظات.';

      const executedActions: AiExecutedAction[] = Array.isArray(data?.executedActions)
        ? data.executedActions
        : [];

      if (executedActions.length > 0) {
        applyExecutedActionsLocally(executedActions);
      }

      const assistantMsg: AiChatMessage = {
        id: `ast_${Date.now()}`,
        role: 'assistant',
        text: replyText,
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
        text: 'تعذر الاتصال بالخادم حالياً. تم حفظ رسالتك محلياً ويمكنك إعادة المحاولة.',
        timestamp: new Date().toLocaleTimeString('ar-KW', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      const fallbackSession: AiChatSession = {
        ...interimSession,
        messages: [...interimMessages, errMsg],
        updatedAt: new Date().toISOString(),
      };
      upsertAiChatSession(fallbackSession, false);
      setSessions(getAiChatSessions(activeUser.id));
    } finally {
      setIsSendingChat(false);
    }
  };

  // Submit new official ticket
  const handleSubmitOfficialTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketTitle.trim() || !ticketDescription.trim()) {
      setTicketFormError('يرجى إدخال عنوان المذكرة وتفاصيلها الكاملة قبل الإرسال.');
      return;
    }

    setTicketFormError(null);
    setIsSubmittingTicket(true);

    const refNumber = `MOE-AI-${new Date().getFullYear()}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;

    try {
      const response = await fetch('/api/ai/issue-response', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: ticketTitle.trim(),
          description: ticketDescription.trim(),
          category: ticketCategory,
          priority: ticketPriority,
          userName: activeUser.name,
          civilId: activeUser.civilId,
          jobTitle: activeUser.jobTitle,
          department: activeUser.department,
          workplace: ticketWorkplace,
          referenceNumber: refNumber,
        }),
      });

      const data = await response.json();
      if (data?.aiServiceNotice && typeof data.aiServiceNotice === 'string') {
        setAiServiceNotice(data.aiServiceNotice);
      }
      const aiReplyText =
        response.ok && data?.reply
          ? String(data.reply)
          : `تم قيد مذكرتكم رقم (${refNumber}) رسمياً وفق لوائح العاصمة والنشرة التوضيحية رقم 55 لسنة 2024.`;

      const created = addSupportTicket({
        referenceNumber: refNumber,
        userId: activeUser.id,
        userName: activeUser.name,
        civilId: activeUser.civilId,
        jobTitle: activeUser.jobTitle,
        department: activeUser.department,
        workplace: ticketWorkplace,
        title: ticketTitle.trim(),
        category: ticketCategory,
        priority: ticketPriority,
        description: ticketDescription.trim(),
        status: 'resolved_by_ai',
        aiResponse: aiReplyText,
        aiDiagnostic: `تشخيص وتوثيق إداري معتمد (${ticketCategory})`,
        aiLegalReference: 'النشرة التوضيحية رقم (55) لسنة 2024 وقرارات مجلس الخدمة المدنية',
        aiRespondedAt: new Date().toISOString(),
        followUps: [],
      });

      const nextTickets = getSupportTickets(activeUser.id);
      setTickets(nextTickets);
      setSelectedTicket(created);
      setTicketTitle('');
      setTicketDescription('');
      setSection('archive');
      setLastSyncedAt(
        new Date().toLocaleTimeString('ar-KW', { hour: '2-digit', minute: '2-digit' })
      );
      showTransientNotice(`تم إصدار التذكرة الرسمية (${refNumber}) وحفظها في السحابة`);
    } catch {
      setTicketFormError('تعذر إصدار التذكرة حالياً، يرجى التحقق من الاتصال والمحاولة مجدداً.');
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  // Send follow-up on an existing ticket
  const handleSendTicketFollowUp = async () => {
    if (!selectedTicket || !followUpInput.trim() || isSendingFollowUp) return;
    const query = followUpInput.trim();
    setFollowUpInput('');
    setIsSendingFollowUp(true);

    addTicketFollowUp(selectedTicket.id, query, 'user');
    let refreshed = getSupportTickets(activeUser.id);
    let current = refreshed.find((t) => t.id === selectedTicket.id) || selectedTicket;
    setTickets(refreshed);
    setSelectedTicket({ ...current });

    try {
      const response = await fetch('/api/ai/issue-response', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: current.title,
          description: current.description,
          category: current.category,
          userName: current.userName,
          civilId: current.civilId,
          jobTitle: current.jobTitle,
          workplace: current.workplace,
          referenceNumber: current.referenceNumber,
          followUpQuestion: query,
          previousAiResponse: current.aiResponse,
        }),
      });

      const data = await response.json();
      const followReply =
        response.ok && data?.reply
          ? String(data.reply)
          : 'تم توثيق استفساركم الإضافي وربطه بملف المعاملة وفق الضوابط الوزارية المعتمدة.';

      addTicketFollowUp(current.id, followReply, 'ai');
      refreshed = getSupportTickets(activeUser.id);
      current = refreshed.find((t) => t.id === current.id) || current;
      setTickets(refreshed);
      setSelectedTicket({ ...current });
      setLastSyncedAt(
        new Date().toLocaleTimeString('ar-KW', { hour: '2-digit', minute: '2-digit' })
      );
    } finally {
      setIsSendingFollowUp(false);
    }
  };

  const handleDeleteTicket = (ticketId: string) => {
    deleteSupportTicket(ticketId, activeUser.id);
    const updated = getSupportTickets(activeUser.id);
    setTickets(updated);
    if (selectedTicket?.id === ticketId) {
      setSelectedTicket(updated[0] || null);
    }
    showTransientNotice('تم حذف التذكرة الرسمية وتحديث السحابة');
  };

  // Live metrics for contextual header
  const pendingTasksCount = tasks.filter((t) => t.status !== 'completed').length;

  const filteredSessions = sessions.filter(
    (s) =>
      !sessionSearch.trim() ||
      s.title.toLowerCase().includes(sessionSearch.toLowerCase()) ||
      s.messages.some((m) => m.text.toLowerCase().includes(sessionSearch.toLowerCase()))
  );

  const filteredTickets = tickets.filter((t) => {
    const matchesCat = ticketCategoryFilter === 'all' || t.category === ticketCategoryFilter;
    const matchesSearch =
      !ticketSearch.trim() ||
      t.title.toLowerCase().includes(ticketSearch.toLowerCase()) ||
      t.referenceNumber.toLowerCase().includes(ticketSearch.toLowerCase()) ||
      t.description.toLowerCase().includes(ticketSearch.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const filteredLaws = searchKuwaitCscLaws(lawSearch, lawCategoryFilter);

  const executiveQuickActions = [
    {
      label: 'ملخص بصمتي ومهامي اليوم',
      prompt: 'اعرض ملخصاً دقيقاً لحالة بصمتي اليوم ومهامي الجارية وأهم ما يجب إنجازه الآن.',
    },
    {
      label: todayPunches.checkIn
        ? `حساب انصرافي (${todayPunches.checkIn.timeFormatted})`
        : 'حساب انصراف الدوام المرن',
      prompt: todayPunches.checkIn
        ? `سجلت حضوري اليوم الساعة ${todayPunches.checkIn.timeFormatted}${
            todayPunches.checkIn.permissionStartTime
              ? ` مع استئذان ${todayPunches.checkIn.permissionStartTime}`
              : ''
          }، احسب موعد انصرافي الرسمي.`
        : 'احسب موعد انصرافي الرسمي وفق الدوام المرن إذا حضرت الساعة 07:30 صباحاً.',
    },
    {
      label: 'المرضيات والمجلس الطبي',
      prompt: 'ما هي شرائح الإجازات المرضية السنوية في ديوان الخدمة المدنية ومتى يُحال الموظف للمجلس الطبي العام؟',
    },
    {
      label: 'ضوابط تخفيف ساعات العمل',
      prompt: 'ما ضوابط تخفيف ساعات العمل (الرضاعة، المجلس الطبي، ذوي الإعاقة، المكلف بالرعاية) ومدة كل حالة؟',
    },
    {
      label: 'الانقطاع ووقف الراتب (م 81)',
      prompt: 'ما أحكام المادة 81 من نظام الخدمة المدنية بشأن الانقطاع عن العمل ووقف الراتب والاستقالة الحكمية؟',
    },
    {
      label: 'الأعمال الممتازة (128–180)',
      prompt: 'ما شروط استحقاق الأعمال الممتازة وتقييم الكفاءة وعدد أيام العمل الفعلية المطلوبة لكل مرحلة وللإداريين؟',
    },
    {
      label: 'الوضع والأمومة والعدة',
      prompt: 'ما مدة وضوابط إجازة الوضع ورعاية الأمومة وإجازة العدة حسب نظام الخدمة المدنية الكويتي؟',
    },
    {
      label: 'العقوبات والتحقيق ومحو العقوبة',
      prompt: 'ما هي العقوبات التأديبية وحدود الخصم وفترات محو العقوبات في قانون الخدمة المدنية؟',
    },
    {
      label: 'الترقية والنقل والاستقالة',
      prompt: 'ما شروط الترقية بالاختيار وضوابط سحب الاستقالة ومهلة البت فيها (30 يوماً)؟',
    },
  ];

  const officialTemplates: Array<{ title: string; cat: IssueCategory; desc: string }> = [
    {
      title: 'استفسار رسمي حول الدوام المرن والاستئذان الصباحي وتخفيف العمل',
      cat: 'دوام وبصمة والدوام المرن',
      desc: 'أرجو الإفادة الرسمية بموعد الانصراف المعتمد عند وجود استئذان صباحي (07:00 أو 07:30 أو 08:00) وضوابط تخفيف ساعات العمل للرضاعة والمجلس الطبي وذوي الإعاقة والمكلف بالرعاية وفق النشرة التوضيحية 55/2024.',
    },
    {
      title: 'استفسار عن شرائح الإجازات المرضية (60 يوماً) واستبدال المرضية أو الإحالة للمجلس الطبي',
      cat: 'استفسارات إدارية ولوائح الخدمة',
      desc: 'يرجى بيان الرصيد المتبقي من شرائح الإجازات المرضية السنوية (15 كامل / 15 نصف / 15 ربع / 15 بدون راتب) وإجراءات استبدال المرضية من الرصيد الدوري أو الإحالة للمجلس الطبي العام ومباشرة العمل.',
    },
    {
      title: 'استفسار حول شروط مكافأة الأعمال الممتازة والأيام الفعلية للمراحل (128/131/141/144)',
      cat: 'استفسارات إدارية ولوائح الخدمة',
      desc: 'أرجو توضيح الحد الأدنى لأيام العمل الفعلية حسب المرحلة التعليمية (128 رياض أطفال، 131 ابتدائي ومتوسط، 141 ثانوي، 144 موجهون، 180 إداريون) ونسبة التقييم السنوي المطلوبة ومدى تأثير الإجازات والتغيب الجزئي.',
    },
    {
      title: 'مذكرة بشأن الانقطاع عن العمل / وقف وصرف الراتب / تسوية الوضع (المادة 81)',
      cat: 'استفسارات إدارية ولوائح الخدمة',
      desc: 'يرجى إفادتنا بالإجراء القانوني المعتمد لرفع وقف الراتب أو تسوية الوضع الوظيفي وتقديم العذر المقبول وفق المادة (81) من مرسوم نظام الخدمة المدنية، أو ضوابط تقديم وسحب الاستقالة خلال مهلة الـ 30 يوماً.',
    },
    {
      title: 'مذكرة بشأن توزيع نصاب الحصص الأسبوعي وحصص الاحتياط',
      cat: 'الميدان التربوي والمدارس والأنصبة',
      desc: 'يرجى بيان الضوابط التنظيمية المعتمدة للحد الأقصى لنصاب الحصص الأسبوعي للمعلم الكويتي وآلية توزيع حصص الاحتياط والمناوبة بالتساوي وتخفيف الأنصبة بقرار المجلس الطبي.',
    },
  ];

  const renderMessageContent = (content: string) => {
    const lines = content.split('\n');
    return (
      <div className="space-y-1.5 text-xs sm:text-[13.5px] leading-relaxed">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={idx} className="h-1" />;

          if (trimmed.startsWith('###') || trimmed.startsWith('##')) {
            return (
              <h4
                key={idx}
                className="font-bold text-slate-900 dark:text-white pt-1.5 pb-0.5 text-xs sm:text-sm"
              >
                {trimmed.replace(/^[#\s]+/, '')}
              </h4>
            );
          }

          if (
            trimmed.startsWith('-') ||
            trimmed.startsWith('•') ||
            trimmed.startsWith('*') ||
            /^\d+\./.test(trimmed)
          ) {
            return (
              <div key={idx} className="flex items-start gap-2 pr-1">
                <span className="text-emerald-600 dark:text-emerald-400 font-bold select-none">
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
    <div className="space-y-4">
      {/* Workspace Top Summary & Live Employee Context Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                المساعد الذكي التنفيذي · مستشار ديوان الخدمة المدنية الكويتي
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                محدّث بجميع قوانين ولوائح ديوان الخدمة المدنية الكويتي وتعاميم العاصمة ومرتبط مباشرة بسجلات بصمتك ومهامك اليومية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void syncWithCloud(true)}
              disabled={isSyncingCloud}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Cloud className={`w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 ${isSyncingCloud ? 'animate-bounce' : ''}`} />
              <span>{isSyncingCloud ? 'جاري المزامنة...' : 'مزامنة السحابة'}</span>
            </button>

            <button
              type="button"
              onClick={handleStartNewSession}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>محادثة جديدة</span>
            </button>
          </div>
        </div>

        {/* Clean Unboxed Live Employee Context Metadata (Zero-Pill Discipline + Tabular Numerals) */}
        <div className="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
            <span>
              حضور اليوم:{' '}
              <strong className="text-slate-900 dark:text-slate-200">
                {todayPunches.checkIn ? todayPunches.checkIn.timeFormatted : 'غير مسجل'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              انصراف اليوم:{' '}
              <strong className="text-slate-900 dark:text-slate-200">
                {todayPunches.checkOut ? todayPunches.checkOut.timeFormatted : 'غير مسجل'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              مهام قيد التنفيذ:{' '}
              <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                {pendingTasksCount}
              </strong>
            </span>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            <span>الجلسات المحفوظة: {sessions.length}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>التذاكر الرسمية: {tickets.length}</span>
            {lastSyncedAt && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>آخر مزامنة {lastSyncedAt}</span>
              </>
            )}
          </div>
        </div>

        {inlineNotice && (
          <div className="mt-3 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-center justify-between">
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
      </section>

      {/* Arabic Voice Playback & Speed Control Bar */}
      <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>الاستماع باللغة العربية</span>
          </div>

          <select
            value={selectedTtsVoice}
            onChange={(e) => handleChangeSpeechVoice(e.target.value)}
            aria-label="اختيار الصوت العربي"
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer"
          >
            {ARABIC_TTS_VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1.5 whitespace-nowrap">
              سرعة القراءة:
            </span>
            {ARABIC_SPEECH_RATE_OPTIONS.map((rateObj) => {
              const isSelected = speechRate === rateObj.value;
              return (
                <button
                  key={rateObj.value}
                  type="button"
                  onClick={() => handleChangeSpeechRate(rateObj.value)}
                  className={`px-2 py-1 rounded-lg text-[11px] tabular-nums font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {rateObj.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-between lg:justify-end">
          {playingAudioId ? (
            <>
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5 tabular-nums">
                {audioPlaybackState === 'loading' ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                    <span>جاري تجهيز القراءة العربية...</span>
                  </>
                ) : (
                  <span>
                    {audioSourceMode === 'server_ai' ? 'صوت عربي فصيح' : 'صوت الجهاز العربي'}
                    <span className="mx-1" aria-hidden="true">·</span>
                    {audioPlaybackState === 'paused' ? 'متوقف مؤقتاً' : 'قيد التشغيل'}
                  </span>
                )}
              </span>

              {audioPlaybackState !== 'loading' && (
                <button
                  type="button"
                  onClick={handlePauseResumeSpeech}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {audioPlaybackState === 'paused' ? (
                    <>
                      <Play className="w-3.5 h-3.5 text-emerald-600" />
                      <span>استئناف</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5 text-amber-600" />
                      <span>إيقاف مؤقت</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleStopSpeech}
                className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Square className="w-3 h-3" />
                <span>إيقاف</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                قراءة عربية خالصة مع تعريب الأرقام والرموز تلقائياً
              </span>
              <button
                type="button"
                onClick={() => void handleToggleSpeech(ARABIC_TEST_SAMPLE_TEXT, 'test_arabic_voice')}
                className="px-2.5 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>تجربة الصوت العربي</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Segmented Workspace Mode Controls */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setSection('chat')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              section === 'chat'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>المحادثة التنفيذية</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('laws')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              section === 'laws'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Scale className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="tabular-nums">مرجع قوانين الخدمة المدنية ({KUWAIT_CSC_LAWS.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('new_ticket')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              section === 'new_ticket'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>توثيق مذكرة رسمية</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('archive')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              section === 'archive'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FolderArchive className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="tabular-nums">أرشيف التذاكر ({tickets.length})</span>
          </button>
        </div>

        {section === 'chat' && (
          <button
            type="button"
            onClick={() => setShowMobileSessions((prev) => !prev)}
            className={`${
              isCompactFrame ? 'flex' : 'flex lg:hidden'
            } items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0`}
          >
            <Clock className="w-3.5 h-3.5 text-emerald-600" />
            <span className="tabular-nums">سجل المحادثات ({sessions.length})</span>
          </button>
        )}
      </div>

      {/* ===================================================================== */}
      {/* SECTION 1: EXECUTIVE CONVERSATIONAL WORKSPACE                         */}
      {/* ===================================================================== */}
      {section === 'chat' && (
        <div
          className={`grid gap-4 ${
            isCompactFrame ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
          } items-stretch`}
        >
          {/* Cloud Sessions Sidebar */}
          <aside
            className={`${
              isCompactFrame
                ? showMobileSessions
                  ? 'block'
                  : 'hidden'
                : showMobileSessions
                ? 'block lg:col-span-4 xl:col-span-3'
                : 'hidden lg:block lg:col-span-4 xl:col-span-3'
            } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden h-[560px] sm:h-[620px]`}
          >
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  المحادثات المحفوظة سحابياً
                </h3>
                <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {sessions.length}
                </span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={sessionSearch}
                  onChange={(e) => setSessionSearch(e.target.value)}
                  placeholder="بحث في المحادثات..."
                  className="w-full pr-8 pl-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredSessions.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                  <p>لا توجد محادثات مطابقة لعبارة البحث.</p>
                  <button
                    type="button"
                    onClick={() => setSessionSearch('')}
                    className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                  >
                    إظهار جميع المحادثات
                  </button>
                </div>
              ) : (
                filteredSessions.map((sess) => {
                  const isSelected = sess.id === activeSession?.id;
                  const msgCount = sess.messages.length;
                  const updatedTime = new Date(sess.updatedAt).toLocaleDateString('ar-KW', {
                    month: 'short',
                    day: 'numeric',
                  });

                  return (
                    <div
                      key={sess.id}
                      className={`p-3 flex items-start justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSessionId(sess.id);
                          setShowMobileSessions(false);
                        }}
                        className="flex-1 text-right min-w-0 cursor-pointer"
                      >
                        <p
                          className={`text-xs truncate ${
                            isSelected
                              ? 'font-bold text-emerald-900 dark:text-emerald-200'
                              : 'font-medium text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {sess.title}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>{msgCount} رسائل</span>
                          <span aria-hidden="true">·</span>
                          <span>{updatedTime}</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSession(sess.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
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

          {/* Main Executive Chat Canvas */}
          <div
            className={`${
              isCompactFrame ? 'col-span-1' : 'lg:col-span-8 xl:col-span-9'
            } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden h-[560px] sm:h-[620px]`}
          >
            {/* Contextual Action Starters Strip */}
            <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
              {executiveQuickActions.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isSendingChat}
                  onClick={() => void handleSendMessage(item.prompt)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-300 text-slate-700 dark:text-slate-200 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Messages Stream */}
            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/40 dark:bg-slate-950/30"
            >
              {activeSession?.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-start' : 'items-end'
                  }`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[84%] rounded-2xl p-3.5 sm:p-4 ${
                      msg.role === 'user'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between gap-4 text-[11px] mb-1.5 tabular-nums ${
                        msg.role === 'user'
                          ? 'text-emerald-100'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <span className="font-bold">
                        {msg.role === 'user' ? activeUser.name : 'المساعد الذكي التنفيذي'}
                      </span>
                      <span>{msg.timestamp}</span>
                    </div>

                    <div>
                      {msg.role === 'assistant' ? (
                        renderMessageContent(msg.text)
                      ) : (
                        <p className="text-xs sm:text-[13.5px] leading-relaxed whitespace-pre-wrap">
                          {msg.text}
                        </p>
                      )}
                    </div>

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
                              className={`p-3 rounded-xl border text-xs ${
                                hasWarning
                                  ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
                                  : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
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
                                    onClick={() =>
                                      onNavigateTab(act.targetTab as TabType)
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    <span>فتح القسم</span>
                                    <ArrowUpLeft className="w-3 h-3" />
                                  </button>
                                )}

                                {act.type === 'create_support_ticket' && act.supportTicket && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedTicket(act.supportTicket || null);
                                      setSection('archive');
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    <span>عرض التذكرة</span>
                                    <ArrowUpLeft className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Suggested Prompts */}
                    {msg.suggestedPrompts && msg.suggestedPrompts.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
                        {msg.suggestedPrompts.map((prompt, pIdx) => (
                          <button
                            key={pIdx}
                            type="button"
                            disabled={isSendingChat}
                            onClick={() => void handleSendMessage(prompt)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-400 text-slate-700 dark:text-slate-200 text-[11px] font-medium cursor-pointer transition-colors text-right"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Assistant Utility Bar: Read Aloud & Copy */}
                    {msg.role === 'assistant' && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => void handleToggleSpeech(msg.text, msg.id)}
                          title={playingAudioId === msg.id ? 'إيقاف الاستماع' : 'استماع للرد باللغة العربية'}
                          className={`px-2.5 py-1 rounded-md flex items-center gap-1 font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
                            {playingAudioId === msg.id
                              ? audioPlaybackState === 'loading'
                                ? 'جاري التحضير...'
                                : 'إيقاف الصوت'
                              : 'استماع بالعربية'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyText(msg.text, msg.id)}
                          className="px-2 py-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 font-medium transition-colors cursor-pointer"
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
              ))}

              {isSendingChat && (
                <div className="flex justify-end">
                  <div className="rounded-2xl px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                    <span>جاري فحص السجلات وتنفيذ الطلب...</span>
                  </div>
                </div>
              )}
            </div>

            {aiServiceNotice && (
              <div className="px-3.5 py-2 border-t border-amber-200 dark:border-amber-800/70 bg-amber-50/90 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-[11px] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="leading-snug">{aiServiceNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAiServiceNotice(null)}
                  className="text-amber-700 dark:text-amber-300 hover:text-amber-900 cursor-pointer shrink-0"
                  aria-label="إغلاق التنبيه"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Composer Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
              className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2 shrink-0"
            >
              <button
                type="button"
                onClick={handleToggleVoiceDictation}
                className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                  isListening
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                }`}
                title={isListening ? 'إيقاف الإملاء الصوتي' : 'إملاء صوتي باللغة العربية'}
                aria-label="الإملاء الصوتي"
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  isListening
                    ? 'تحدث الآن... جاري تحويل صوتك إلى نص'
                    : 'اكتب استفسارك أو أمرك التنفيذي (مثال: أضف مهمة مراجعة الكشوف غداً أو احسب موعد انصرافي)...'
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />

              <button
                type="submit"
                disabled={isSendingChat || !chatInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>إرسال</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 1B: KUWAIT CIVIL SERVICE COMMISSION (CSC) LAW REFERENCE       */}
      {/* ===================================================================== */}
      {section === 'laws' && (
        <section className="space-y-4">
          {/* Search & Category Filter Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  موسوعة قوانين ولوائح ديوان الخدمة المدنية الكويتي
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  المرسوم بالقانون رقم 15 لسنة 1979 ونظام الخدمة المدنية وقرارات مجلس الخدمة المدنية وتعاميم العاصمة
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                المواد المعروضة: {filteredLaws.length} / {KUWAIT_CSC_LAWS.length}
              </span>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={lawSearch}
                onChange={(e) => setLawSearch(e.target.value)}
                placeholder="ابحث برقم المادة أو الموضوع (مثال: مادة 81، مرضية، وضع، ذوي إعاقة، دوام مرن، أعمال ممتازة، عقوبات، استقالة)..."
                className="w-full pr-10 pl-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {lawSearch && (
                <button
                  type="button"
                  onClick={() => setLawSearch('')}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="مسح البحث"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Category Filter Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setLawCategoryFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  lawCategoryFilter === 'all'
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                }`}
              >
                جميع المحاور ({KUWAIT_CSC_LAWS.length})
              </button>
              {CSC_LAW_CATEGORIES.map((cat) => {
                const count = KUWAIT_CSC_LAWS.filter((l) => l.category === cat.id).length;
                const active = lawCategoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setLawCategoryFilter(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                    }`}
                  >
                    {cat.shortTitleAr} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Laws Grid */}
          {filteredLaws.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2.5">
              <p className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300">
                لم يتم العثور على مادة قانونية مطابقة لعبارة "{lawSearch}".
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLawSearch('');
                    setLawCategoryFilter('all');
                  }}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  عرض جميع القوانين
                </button>
                {lawSearch.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      const q = lawSearch.trim();
                      setSection('chat');
                      void handleSendMessage(q);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                  >
                    اسأل المساعد الذكي مباشرة
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              className={`grid gap-4 ${
                isCompactFrame ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
              }`}
            >
              {filteredLaws.map((entry) => {
                const catMeta = CSC_LAW_CATEGORIES.find((c) => c.id === entry.category);
                const fullFormatted = formatCscLawCitationReply(entry);

                return (
                  <article
                    key={entry.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5"
                  >
                    <div className="space-y-3">
                      <div className="border-b border-slate-100 dark:border-slate-800 pb-2.5 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
                          <span>{catMeta?.titleAr}</span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {entry.title}
                        </h4>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 leading-relaxed">
                          {entry.articleRef}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                          الخلاصة القانونية:
                        </p>
                        <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                          {entry.summary}
                        </p>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-800 space-y-1">
                        <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          الضوابط والمدد الحاسمة:
                        </p>
                        <ul className="space-y-1 text-[11.5px] text-slate-700 dark:text-slate-300 tabular-nums">
                          {entry.keyNumbers.map((kn, kIdx) => (
                            <li key={kIdx} className="flex items-start gap-1.5">
                              <span className="text-emerald-600 dark:text-emerald-400 font-bold">•</span>
                              <span>{kn}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-1">
                        <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                          خطوات التنفيذ المباشرة:
                        </p>
                        <ol className="space-y-1 text-[11.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
                          {entry.executionSteps.map((step, sIdx) => (
                            <li key={sIdx} className="flex items-start gap-1.5">
                              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                                {sIdx + 1}.
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSection('chat');
                          void handleSendMessage(entry.suggestedQuestion);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Bot className="w-3.5 h-3.5" />
                        <span>استشارة المساعد حول المادة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyText(fullFormatted, `law_${entry.id}`)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {copiedId === `law_${entry.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId === `law_${entry.id}` ? 'تم النسخ' : 'نسخ المادة'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECTION 2: OFFICIAL MEMORANDUM / SUPPORT TICKET SUBMISSION            */}
      {/* ===================================================================== */}
      {section === 'new_ticket' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3.5">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              توثيق مذكرة أو تذكرة استفسار رسمية
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              يصدر النظام رقماً مرجعياً رسمياً ورداً قانونياً وإجرائياً مفصلاً ويحفظه تلقائياً في أرشيفك السحابي
            </p>
          </div>

          {/* Templates */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              نماذج استفسارات رسمية جاهزة للتعبئة السريعة:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {officialTemplates.map((tmpl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setTicketTitle(tmpl.title);
                    setTicketCategory(tmpl.cat);
                    setTicketDescription(tmpl.desc);
                  }}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 hover:border-emerald-400 dark:hover:border-emerald-600 text-right transition-colors cursor-pointer"
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                    {tmpl.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {tmpl.cat}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {ticketFormError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium">
              {ticketFormError}
            </div>
          )}

          <form onSubmit={handleSubmitOfficialTicket} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  التصنيف الإداري
                </label>
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value as IssueCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                >
                  <option value="دوام وبصمة والدوام المرن">دوام وبصمة والدوام المرن</option>
                  <option value="استفسارات إدارية ولوائح الخدمة">استفسارات إدارية ولوائح الخدمة</option>
                  <option value="الميدان التربوي والمدارس والأنصبة">الميدان التربوي والمدارس والأنصبة</option>
                  <option value="مشاكل فنية وتقنية بالمنظومة">مشاكل فنية وتقنية بالمنظومة</option>
                  <option value="مقترحات وملاحظات عامة">مقترحات وملاحظات عامة</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  درجة الأهمية
                </label>
                <select
                  value={ticketPriority}
                  onChange={(e) => setTicketPriority(e.target.value as 'high' | 'medium' | 'low')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                >
                  <option value="high">عاجلة</option>
                  <option value="medium">متوسطة</option>
                  <option value="low">عادية</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  مركز العمل / الإدارة
                </label>
                <input
                  type="text"
                  value={ticketWorkplace}
                  onChange={(e) => setTicketWorkplace(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                عنوان المذكرة أو المشكلة
              </label>
              <input
                type="text"
                value={ticketTitle}
                onChange={(e) => setTicketTitle(e.target.value)}
                placeholder="مثال: طلب إفادة رسمية بشأن احتساب فترة التواجد مع الاستئذان الصباحي"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                النص التفصيلي للمذكرة أو الاستفسار
              </label>
              <textarea
                rows={5}
                value={ticketDescription}
                onChange={(e) => setTicketDescription(e.target.value)}
                placeholder="اكتب كافة التفاصيل والوقائع ليتم تحليلها وإصدار الرد النظامي المعتمد..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setTicketTitle('');
                  setTicketDescription('');
                  setTicketFormError(null);
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                مسح الحقول
              </button>

              <button
                type="submit"
                disabled={isSubmittingTicket}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isSubmittingTicket ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جاري إصدار الرد المعتمد وحفظه سحابياً...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>إصدار التذكرة الرسمية والرد الفوري</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECTION 3: CLOUD SUPPORT TICKETS ARCHIVE & OFFICIAL PRINT VIEW        */}
      {/* ===================================================================== */}
      {section === 'archive' && (
        <div
          className={`grid gap-4 ${
            isCompactFrame ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
          }`}
        >
          {/* Tickets List Column */}
          <div
            className={`${
              isCompactFrame ? 'col-span-1' : 'lg:col-span-5'
            } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden max-h-[640px]`}
          >
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={ticketSearch}
                  onChange={(e) => setTicketSearch(e.target.value)}
                  placeholder="بحث بالرقم المرجعي أو الموضوع..."
                  className="w-full pr-8 pl-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <select
                value={ticketCategoryFilter}
                onChange={(e) => setTicketCategoryFilter(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
              >
                <option value="all">جميع التصنيفات ({tickets.length})</option>
                <option value="دوام وبصمة والدوام المرن">دوام وبصمة والدوام المرن</option>
                <option value="استفسارات إدارية ولوائح الخدمة">استفسارات إدارية ولوائح الخدمة</option>
                <option value="الميدان التربوي والمدارس والأنصبة">الميدان التربوي والمدارس والأنصبة</option>
                <option value="مشاكل فنية وتقنية بالمنظومة">مشاكل فنية وتقنية بالمنظومة</option>
                <option value="مقترحات وملاحظات عامة">مقترحات وملاحظات عامة</option>
              </select>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTickets.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    لا توجد تذاكر رسمية مطابقة حالياً في الأرشيف.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection('new_ticket')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                  >
                    توثيق أول مذكرة رسمية
                  </button>
                </div>
              ) : (
                filteredTickets.map((tkt) => {
                  const isSelected = selectedTicket?.id === tkt.id;
                  return (
                    <div
                      key={tkt.id}
                      onClick={() => setSelectedTicket(tkt)}
                      className={`p-3.5 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          {tkt.referenceNumber}
                        </span>
                        <span>
                          {new Date(tkt.createdAt).toLocaleDateString('ar-KW', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white mt-1 line-clamp-2">
                        {tkt.title}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{tkt.category}</span>
                        {tkt.followUps && tkt.followUps.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{tkt.followUps.length} متابعات</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Ticket Details & Follow-up Column */}
          <div
            className={`${
              isCompactFrame ? 'col-span-1' : 'lg:col-span-7'
            } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col max-h-[640px] overflow-y-auto`}
          >
            {!selectedTicket ? (
              <div className="my-auto py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                اختر تذكرة من القائمة لعرض تفاصيلها والرد الرسمي المعتمد.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {selectedTicket.referenceNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(selectedTicket.createdAt).toLocaleString('ar-KW', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-1">
                      {selectedTicket.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {selectedTicket.userName} · {selectedTicket.category} ·{' '}
                      {selectedTicket.workplace || selectedTicket.department || 'العاصمة'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPrintPreviewTicket(selectedTicket)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5 text-emerald-600" />
                      <span>معاينة وطباعة</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(selectedTicket.aiResponse, `tkt_${selectedTicket.id}`)
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {copiedId === `tkt_${selectedTicket.id}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === `tkt_${selectedTicket.id}` ? 'تم النسخ' : 'نسخ الرد'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteTicket(selectedTicket.id)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-300 transition-colors cursor-pointer"
                      title="حذف التذكرة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Original Issue Description */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    نص المذكرة المسجلة:
                  </p>
                  <p className="text-xs sm:text-[13px] text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {selectedTicket.description}
                  </p>
                </div>

                {/* Official AI Response */}
                <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/70">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                      الرد الإداري والقانوني المعتمد
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleSpeech(
                          selectedTicket.aiResponse,
                          `tkt_audio_${selectedTicket.id}`
                        )
                      }
                      title="استماع للرد الرسمي باللغة العربية"
                      className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {playingAudioId === `tkt_audio_${selectedTicket.id}` &&
                      audioPlaybackState === 'loading' ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : playingAudioId === `tkt_audio_${selectedTicket.id}` ? (
                        <VolumeX className="w-3.5 h-3.5 text-rose-600" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {playingAudioId === `tkt_audio_${selectedTicket.id}`
                          ? audioPlaybackState === 'loading'
                            ? 'جاري التحضير...'
                            : 'إيقاف القراءة'
                          : 'استماع بالعربية'}
                      </span>
                    </button>
                  </div>
                  {renderMessageContent(selectedTicket.aiResponse)}
                </div>

                {/* Ticket Follow-ups */}
                {selectedTicket.followUps && selectedTicket.followUps.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      سجل التعقيبات والمتابعة ({selectedTicket.followUps.length}):
                    </h4>
                    {selectedTicket.followUps.map((fu) => (
                      <div
                        key={fu.id}
                        className={`p-3 rounded-xl border text-xs ${
                          fu.sender === 'user'
                            ? 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                            : 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-800/60'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1 tabular-nums">
                          <span className="font-bold">
                            {fu.sender === 'user' ? selectedTicket.userName : 'المساعد التنفيذي'}
                          </span>
                          <span>
                            {new Date(fu.timestamp).toLocaleTimeString('ar-KW', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                          {fu.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Follow-up Form */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
                  <input
                    type="text"
                    value={followUpInput}
                    onChange={(e) => setFollowUpInput(e.target.value)}
                    placeholder="أضف تعقيباً أو استفساراً إضافياً على هذه التذكرة..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                  <button
                    type="button"
                    disabled={isSendingFollowUp || !followUpInput.trim()}
                    onClick={() => void handleSendTicketFollowUp()}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isSendingFollowUp ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>تعقيب</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* In-Page Official Print Preview Modal (Iframe-Safe — Zero window.open) */}
      {printPreviewTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white text-slate-900 w-full max-w-3xl rounded-2xl border border-slate-200 shadow-xl overflow-hidden my-auto">
            <div className="px-5 py-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between print:hidden">
              <span className="text-xs font-bold text-slate-800">
                معاينة الوثيقة الرسمية للطباعة ({printPreviewTicket.referenceNumber})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة الآن</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintPreviewTicket(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-5 text-right" dir="rtl">
              <div className="text-center border-b border-slate-300 pb-4 space-y-1">
                <p className="text-sm font-bold text-emerald-800">العاصمة</p>
                <h2 className="text-lg font-bold text-slate-900">
                  منظومة إنجاز · وثيقة إفادة وتذكرة إدارية رسمية
                </h2>
                <p className="text-xs font-mono tabular-nums text-slate-600">
                  الرقم المرجعي: {printPreviewTicket.referenceNumber} · تاريخ القيد:{' '}
                  {new Date(printPreviewTicket.createdAt).toLocaleString('ar-KW')}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500">اسم الموظف: </span>
                  <strong className="text-slate-900">{printPreviewTicket.userName}</strong>
                </div>
                <div className="tabular-nums">
                  <span className="text-slate-500">الرقم المدني: </span>
                  <strong className="font-mono text-slate-900">
                    {printPreviewTicket.civilId || 'مسجل'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">المسمى الوظيفي: </span>
                  <strong className="text-slate-900">
                    {printPreviewTicket.jobTitle || 'موظف'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">مركز العمل: </span>
                  <strong className="text-slate-900">
                    {printPreviewTicket.workplace || printPreviewTicket.department || 'العاصمة'}
                  </strong>
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xs font-bold text-slate-900">
                  موضوع وتفاصيل المذكرة ({printPreviewTicket.category}):
                </h3>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-white text-xs leading-relaxed whitespace-pre-wrap">
                  <p className="font-bold mb-1">{printPreviewTicket.title}</p>
                  <p>{printPreviewTicket.description}</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xs font-bold text-emerald-900">الرد الرسمي المعتمد:</h3>
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs leading-relaxed whitespace-pre-wrap text-slate-900">
                  {printPreviewTicket.aiResponse}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
