/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpenCheck,
  Sparkles,
  FileText,
  Printer,
  Copy,
  Check,
  Bookmark,
  BookmarkCheck,
  Trash2,
  Search,
  Upload,
  X,
  Clock,
  Target,
  Lightbulb,
  ClipboardCheck,
  Layers,
  GraduationCap,
  Edit3,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  BookMarked,
  RotateCcw,
  Presentation,
  Compass,
  Award,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from 'lucide-react';
import { UserProfile } from '../types.ts';
import { escapeHtml } from '../utils/printAndPdfHelper.ts';
import { getKuwaitGregorianDate, getKuwaitHijriDate } from '../utils/kuwaitDates.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';
import {
  ALL_SUBJECTS,
  BLOOM_DEPTH_OPTIONS,
  EducationalStage,
  STAGES,
  SUBJECT_TRACKS,
  SubjectDefinition,
  TEACHING_STRATEGIES,
  findSubjectDefinition,
} from '../data/lessonPrepSubjects.ts';

interface TeacherLessonPrepViewProps {
  activeUser: UserProfile;
}

type OutputMode = 'full' | 'summary' | 'assessment';
type ResultSectionFilter = 'all' | 'summary' | 'plan' | 'assessment';

interface LessonConcept {
  term: string;
  definition: string;
}

interface SpecialSectionItem {
  label: string;
  content: string;
}

interface TeachingStep {
  stepTitle: string;
  durationMinutes: number;
  strategy: string;
  teacherRole: string;
  studentActivity: string;
}

interface AssessmentQuestion {
  type: string;
  question: string;
  modelAnswer: string;
}

interface GeneratedLessonPlan {
  lessonTitle: string;
  executiveSummary: string;
  summaryPoints: string[];
  keyConcepts: LessonConcept[];
  subjectSpecialSection?: {
    title: string;
    items: SpecialSectionItem[];
  };
  objectives: {
    cognitive: string[];
    skill: string[];
    affective: string[];
  };
  warmUp: {
    activity: string;
    durationMinutes: number;
  };
  teachingSteps: TeachingStep[];
  teachingAids: string[];
  differentiation: {
    giftedPlan: string;
    remedialPlan: string;
  };
  valuesAndConnections?: string;
  assessmentQuestions: AssessmentQuestion[];
  boardSummary: string[];
  homework: string;
}

interface SavedLessonRecord {
  id: string;
  savedAt: string;
  stage: string;
  gradeLevel: string;
  subject: string;
  subjectBranch?: string;
  durationMinutes: number;
  outputMode: OutputMode;
  plan: GeneratedLessonPlan;
}

const DURATION_OPTIONS = [35, 45, 50, 60] as const;

function getStorageKey(userId: string): string {
  return `injaz_teacher_lesson_plans_v1_${userId || 'guest'}`;
}

function normalizePlan(raw: Partial<GeneratedLessonPlan>): GeneratedLessonPlan {
  const safeArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  const rawSpecial = raw.subjectSpecialSection;
  const specialItems = safeArray<SpecialSectionItem>(rawSpecial?.items).filter(
    (item) => item && typeof item.label === 'string' && item.label.trim()
  );

  return {
    lessonTitle:
      typeof raw.lessonTitle === 'string' && raw.lessonTitle.trim()
        ? raw.lessonTitle.trim()
        : 'خطة تحضير الدرس',
    executiveSummary: typeof raw.executiveSummary === 'string' ? raw.executiveSummary.trim() : '',
    summaryPoints: safeArray<string>(raw.summaryPoints).filter(
      (s) => typeof s === 'string' && s.trim()
    ),
    keyConcepts: safeArray<LessonConcept>(raw.keyConcepts).filter(
      (c) => c && typeof c.term === 'string' && c.term.trim()
    ),
    subjectSpecialSection:
      specialItems.length > 0
        ? {
            title:
              typeof rawSpecial?.title === 'string' && rawSpecial.title.trim()
                ? rawSpecial.title.trim()
                : 'المحتوى التخصصي للمادة',
            items: specialItems,
          }
        : undefined,
    objectives: {
      cognitive: safeArray<string>(raw.objectives?.cognitive).filter(
        (s) => typeof s === 'string' && s.trim()
      ),
      skill: safeArray<string>(raw.objectives?.skill).filter(
        (s) => typeof s === 'string' && s.trim()
      ),
      affective: safeArray<string>(raw.objectives?.affective).filter(
        (s) => typeof s === 'string' && s.trim()
      ),
    },
    warmUp: {
      activity: typeof raw.warmUp?.activity === 'string' ? raw.warmUp.activity.trim() : '',
      durationMinutes: Number.isFinite(Number(raw.warmUp?.durationMinutes))
        ? Math.max(1, Math.round(Number(raw.warmUp?.durationMinutes)))
        : 5,
    },
    teachingSteps: safeArray<TeachingStep>(raw.teachingSteps).filter(
      (s) => s && typeof s.stepTitle === 'string' && s.stepTitle.trim()
    ),
    teachingAids: safeArray<string>(raw.teachingAids).filter(
      (s) => typeof s === 'string' && s.trim()
    ),
    differentiation: {
      giftedPlan:
        typeof raw.differentiation?.giftedPlan === 'string'
          ? raw.differentiation.giftedPlan.trim()
          : '',
      remedialPlan:
        typeof raw.differentiation?.remedialPlan === 'string'
          ? raw.differentiation.remedialPlan.trim()
          : '',
    },
    valuesAndConnections:
      typeof raw.valuesAndConnections === 'string' ? raw.valuesAndConnections.trim() : '',
    assessmentQuestions: safeArray<AssessmentQuestion>(raw.assessmentQuestions).filter(
      (q) => q && typeof q.question === 'string' && q.question.trim()
    ),
    boardSummary: safeArray<string>(raw.boardSummary).filter(
      (s) => typeof s === 'string' && s.trim()
    ),
    homework: typeof raw.homework === 'string' ? raw.homework.trim() : '',
  };
}

function buildPlainTextLesson(
  plan: GeneratedLessonPlan,
  meta: {
    stage: string;
    gradeLevel: string;
    subject: string;
    subjectBranch?: string;
    durationMinutes: number;
  }
): string {
  const lines: string[] = [];
  lines.push(`تحضير وتلخيص الدرس: ${plan.lessonTitle}`);
  lines.push(
    `المرحلة: ${meta.stage}${meta.gradeLevel ? ` | الصف: ${meta.gradeLevel}` : ''}${
      meta.subject ? ` | المادة: ${meta.subject}` : ''
    }${meta.subjectBranch ? ` (${meta.subjectBranch})` : ''} | المدة: ${meta.durationMinutes} دقيقة`
  );
  lines.push('────────────────────────────────────────');
  if (plan.executiveSummary) {
    lines.push('أولاً: الملخص التنفيذي للدرس');
    lines.push(plan.executiveSummary);
    lines.push('');
  }
  if (plan.summaryPoints.length > 0) {
    lines.push('ثانياً: أبرز نقاط تلخيص الدرس');
    plan.summaryPoints.forEach((pt, idx) => lines.push(`${idx + 1}. ${pt}`));
    lines.push('');
  }
  if (plan.keyConcepts.length > 0) {
    lines.push('ثالثاً: المفاهيم والمصطلحات الأساسية');
    plan.keyConcepts.forEach((c) => lines.push(`- ${c.term}: ${c.definition}`));
    lines.push('');
  }
  if (plan.subjectSpecialSection && plan.subjectSpecialSection.items.length > 0) {
    lines.push(`رابعاً: ${plan.subjectSpecialSection.title}`);
    plan.subjectSpecialSection.items.forEach((item) =>
      lines.push(`- ${item.label}: ${item.content}`)
    );
    lines.push('');
  }
  lines.push('خامساً: الأهداف السلوكية');
  if (plan.objectives.cognitive.length) {
    lines.push('• أهداف معرفية:');
    plan.objectives.cognitive.forEach((o) => lines.push(`  - ${o}`));
  }
  if (plan.objectives.skill.length) {
    lines.push('• أهداف مهارية:');
    plan.objectives.skill.forEach((o) => lines.push(`  - ${o}`));
  }
  if (plan.objectives.affective.length) {
    lines.push('• أهداف وجدانية:');
    plan.objectives.affective.forEach((o) => lines.push(`  - ${o}`));
  }
  lines.push('');
  if (plan.warmUp.activity) {
    lines.push(`سادساً: التمهيد والتهيئة الحافزة (${plan.warmUp.durationMinutes} دقائق)`);
    lines.push(plan.warmUp.activity);
    lines.push('');
  }
  if (plan.teachingSteps.length > 0) {
    lines.push('سابعاً: سير الدرس والأنشطة الصفية');
    plan.teachingSteps.forEach((step, idx) => {
      lines.push(
        `${idx + 1}. ${step.stepTitle} (${step.durationMinutes} د — استراتيجية: ${step.strategy})`
      );
      lines.push(`   دور المعلم: ${step.teacherRole}`);
      lines.push(`   نشاط المتعلم: ${step.studentActivity}`);
    });
    lines.push('');
  }
  if (plan.teachingAids.length > 0) {
    lines.push(`ثامناً: الوسائل التعليمية: ${plan.teachingAids.join('، ')}`);
    lines.push('');
  }
  if (plan.differentiation.giftedPlan || plan.differentiation.remedialPlan) {
    lines.push('تاسعاً: مراعاة الفروق الفردية');
    if (plan.differentiation.giftedPlan)
      lines.push(`- الفائقون: ${plan.differentiation.giftedPlan}`);
    if (plan.differentiation.remedialPlan)
      lines.push(`- الخطة العلاجية: ${plan.differentiation.remedialPlan}`);
    lines.push('');
  }
  if (plan.valuesAndConnections) {
    lines.push(`القيم والربط بالحياة والمواد: ${plan.valuesAndConnections}`);
    lines.push('');
  }
  if (plan.assessmentQuestions.length > 0) {
    lines.push('عاشراً: أسئلة التقويم');
    plan.assessmentQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. [${q.type}] ${q.question}`);
      lines.push(`   الإجابة النموذجية: ${q.modelAnswer}`);
    });
    lines.push('');
  }
  if (plan.boardSummary.length > 0) {
    lines.push('ملخص السبورة:');
    plan.boardSummary.forEach((b) => lines.push(`- ${b}`));
    lines.push('');
  }
  if (plan.homework) {
    lines.push(`الواجب المنزلي: ${plan.homework}`);
  }
  return lines.join('\n');
}

async function compressImageToBase64(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح.'));
      img.onload = () => {
        const maxDim = 1500;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر معالجة الصورة في المتصفح.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = 'image/jpeg';
        const compressedUrl = canvas.toDataURL(outputMime, 0.82);
        const commaIndex = compressedUrl.indexOf(',');
        const base64 = commaIndex >= 0 ? compressedUrl.slice(commaIndex + 1) : compressedUrl;
        resolve({ base64, mimeType: outputMime, previewUrl: compressedUrl });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const TeacherLessonPrepView: React.FC<TeacherLessonPrepViewProps> = ({ activeUser }) => {
  const { dir, t } = useLanguage();
  const [activeSubView, setActiveSubView] = useState<'editor' | 'library'>('editor');

  // Form state
  const [stage, setStage] = useState<EducationalStage>('المرحلة المتوسطة');
  const [showAllStageSubjects, setShowAllStageSubjects] = useState<boolean>(false);
  const [subjectSearch, setSubjectSearch] = useState<string>('');
  const [isSubjectCatalogOpen, setIsSubjectCatalogOpen] = useState<boolean>(true);
  const [subject, setSubject] = useState<string>('العلوم');
  const [subjectBranch, setSubjectBranch] = useState<string>('درس استقصائي نظري');
  const [gradeLevel, setGradeLevel] = useState<string>('');
  const [lessonTitle, setLessonTitle] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<number>(45);
  const [outputMode, setOutputMode] = useState<OutputMode>('full');
  const [teachingStrategy, setTeachingStrategy] = useState<string>(TEACHING_STRATEGIES[0]);
  const [bloomDepth, setBloomDepth] = useState<string>('balanced');
  const [sourceText, setSourceText] = useState<string>('');
  const [teacherNotes, setTeacherNotes] = useState<string>('');
  const [showAdvancedOptions, setShowAdvancedOptions] = useState<boolean>(false);

  // Optional textbook page image
  const [attachedImage, setAttachedImage] = useState<{
    name: string;
    base64: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Generation & output state
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentPlan, setCurrentPlan] = useState<GeneratedLessonPlan | null>(null);
  const [currentPlanId, setCurrentPlanId] = useState<string | null>(null);
  const [resultFilter, setResultFilter] = useState<ResultSectionFilter>('all');
  const [isEditingOutput, setIsEditingOutput] = useState<boolean>(false);
  const [showModelAnswers, setShowModelAnswers] = useState<boolean>(true);
  const [copiedNotice, setCopiedNotice] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  // Saved lessons library
  const [savedLessons, setSavedLessons] = useState<SavedLessonRecord[]>([]);
  const [librarySearch, setLibrarySearch] = useState<string>('');
  const [libraryStageFilter, setLibraryStageFilter] = useState<string>('all');
  const [librarySubjectFilter, setLibrarySubjectFilter] = useState<string>('all');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(getStorageKey(activeUser.id));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSavedLessons(parsed);
        }
      } else {
        setSavedLessons([]);
      }
    } catch {
      setSavedLessons([]);
    }
  }, [activeUser.id]);

  const persistLibrary = (next: SavedLessonRecord[]) => {
    setSavedLessons(next);
    try {
      localStorage.setItem(getStorageKey(activeUser.id), JSON.stringify(next));
    } catch {
      // Ignore storage quota errors safely
    }
  };

  const activeSubjectDef = useMemo(() => findSubjectDefinition(subject), [subject]);

  // Subjects available based on stage toggle + search
  const visibleSubjects = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    return ALL_SUBJECTS.filter((s) => {
      if (!showAllStageSubjects && !q && !s.stages.includes(stage)) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.branches.some((b) => b.toLowerCase().includes(q))
      );
    });
  }, [stage, showAllStageSubjects, subjectSearch]);

  const groupedVisibleSubjects = useMemo(() => {
    return SUBJECT_TRACKS.map((track) => ({
      ...track,
      subjects: visibleSubjects.filter((s) => s.track === track.id),
    })).filter((group) => group.subjects.length > 0);
  }, [visibleSubjects]);

  const handleSelectStage = (nextStage: EducationalStage) => {
    setStage(nextStage);
    const currentDef = findSubjectDefinition(subject);
    if (!currentDef || !currentDef.stages.includes(nextStage)) {
      const firstForStage = ALL_SUBJECTS.find((s) => s.stages.includes(nextStage));
      if (firstForStage) {
        setSubject(firstForStage.name);
        setSubjectBranch(firstForStage.branches[0] || '');
        setDurationMinutes(firstForStage.defaultDuration);
      }
    }
  };

  const handleSelectSubject = (def: SubjectDefinition) => {
    setSubject(def.name);
    setSubjectBranch(def.branches[0] || '');
    setDurationMinutes(def.defaultDuration);
    setErrorMessage(null);
  };

  const handleFillSubjectSample = () => {
    const def = activeSubjectDef || ALL_SUBJECTS[0];
    if (!def.stages.includes(stage)) {
      setStage(def.stages[0]);
    }
    setSubject(def.name);
    setSubjectBranch(def.sampleLesson.branch);
    setGradeLevel(def.sampleLesson.gradeLevel);
    setLessonTitle(def.sampleLesson.lessonTitle);
    setDurationMinutes(def.defaultDuration);
    setSourceText(def.sampleLesson.sourceText);
    setAttachedImage(null);
    setErrorMessage(null);
  };

  const wordCount = useMemo(() => {
    const trimmed = sourceText.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [sourceText]);

  const totalPlanMinutes = useMemo(() => {
    if (!currentPlan) return 0;
    const stepsSum = currentPlan.teachingSteps.reduce(
      (sum, s) => sum + (Number.isFinite(Number(s.durationMinutes)) ? Number(s.durationMinutes) : 0),
      0
    );
    return (currentPlan.warmUp?.durationMinutes || 0) + stepsSum;
  }, [currentPlan]);

  const libraryUniqueSubjects = useMemo(() => {
    const set = new Set<string>();
    savedLessons.forEach((l) => {
      if (l.subject) set.add(l.subject);
    });
    return Array.from(set);
  }, [savedLessons]);

  const filteredLibrary = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return savedLessons.filter((item) => {
      if (libraryStageFilter !== 'all' && item.stage !== libraryStageFilter) return false;
      if (librarySubjectFilter !== 'all' && item.subject !== librarySubjectFilter) return false;
      if (!q) return true;
      return (
        item.plan.lessonTitle.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        (item.subjectBranch || '').toLowerCase().includes(q) ||
        item.gradeLevel.toLowerCase().includes(q) ||
        item.plan.executiveSummary.toLowerCase().includes(q)
      );
    });
  }, [savedLessons, librarySearch, libraryStageFilter, librarySubjectFilter]);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);

    if (!file.type.startsWith('image/')) {
      setErrorMessage('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('حجم ملف الصورة يتجاوز 10 ميجابايت. يرجى اختيار صورة أصغر.');
      return;
    }

    try {
      const processed = await compressImageToBase64(file);
      setAttachedImage({
        name: file.name,
        ...processed,
      });
    } catch (err: any) {
      setErrorMessage(err?.message || 'تعذر تجهيز الصورة المرفقة.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleResetForm = () => {
    setLessonTitle('');
    setSourceText('');
    setTeacherNotes('');
    setAttachedImage(null);
    setErrorMessage(null);
    setCurrentPlan(null);
    setCurrentPlanId(null);
    setIsEditingOutput(false);
  };

  const handleGenerate = async () => {
    setErrorMessage(null);
    if (!lessonTitle.trim() && !sourceText.trim() && !attachedImage) {
      setErrorMessage(
        'يرجى إدخال عنوان الدرس أو لصق نص الدرس أو إرفاق صورة لصفحة الكتاب للبدء بالتحضير والتلخيص.'
      );
      return;
    }

    setIsGenerating(true);
    setIsEditingOutput(false);

    try {
      const response = await fetch('/api/ai/lesson-prep', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          stage,
          gradeLevel: gradeLevel.trim(),
          subject: subject.trim(),
          subjectBranch: subjectBranch.trim(),
          subjectPedagogyFocus: activeSubjectDef?.pedagogyFocus || '',
          specialSectionTitle: activeSubjectDef?.specialSectionTitle || '',
          teachingStrategy,
          bloomDepth,
          isBilingual: Boolean(activeSubjectDef?.bilingual),
          lessonTitle: lessonTitle.trim(),
          durationMinutes,
          outputMode,
          sourceText: sourceText.trim(),
          teacherNotes: teacherNotes.trim(),
          imageBase64: attachedImage?.base64 || undefined,
          imageMimeType: attachedImage?.mimeType || undefined,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.success || !data?.plan) {
        throw new Error(
          data?.error || 'تعذر توليد تحضير الدرس حالياً. يرجى المحاولة مرة أخرى.'
        );
      }

      const normalized = normalizePlan(data.plan);
      setCurrentPlan(normalized);
      setCurrentPlanId(null);
      if (!lessonTitle.trim() && normalized.lessonTitle) {
        setLessonTitle(normalized.lessonTitle);
      }
      setResultFilter(
        outputMode === 'summary' ? 'summary' : outputMode === 'assessment' ? 'assessment' : 'all'
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'حدث خطأ أثناء الاتصال بالخادم لتلخيص وتحضير الدرس.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveCurrentPlan = () => {
    if (!currentPlan) return;
    const nowIso = new Date().toISOString();
    const recordId =
      currentPlanId || `lesson_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const newRecord: SavedLessonRecord = {
      id: recordId,
      savedAt: nowIso,
      stage,
      gradeLevel: gradeLevel.trim(),
      subject: subject.trim() || 'عام',
      subjectBranch: subjectBranch.trim(),
      durationMinutes,
      outputMode,
      plan: currentPlan,
    };

    const exists = savedLessons.some((l) => l.id === recordId);
    const updated = exists
      ? savedLessons.map((l) => (l.id === recordId ? newRecord : l))
      : [newRecord, ...savedLessons];

    persistLibrary(updated);
    setCurrentPlanId(recordId);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleLoadFromLibrary = (record: SavedLessonRecord) => {
    setStage((STAGES.includes(record.stage as EducationalStage)
      ? record.stage
      : 'المرحلة المتوسطة') as EducationalStage);
    setGradeLevel(record.gradeLevel);
    setSubject(record.subject);
    setSubjectBranch(record.subjectBranch || '');
    setDurationMinutes(record.durationMinutes);
    setOutputMode(record.outputMode);
    setLessonTitle(record.plan.lessonTitle);
    setCurrentPlan(record.plan);
    setCurrentPlanId(record.id);
    setIsEditingOutput(false);
    setErrorMessage(null);
    setActiveSubView('editor');
  };

  const handleDeleteFromLibrary = (id: string) => {
    const updated = savedLessons.filter((l) => l.id !== id);
    persistLibrary(updated);
    if (currentPlanId === id) {
      setCurrentPlanId(null);
    }
  };

  const handleCopyText = async (
    planToCopy: GeneratedLessonPlan,
    meta: {
      stage: string;
      gradeLevel: string;
      subject: string;
      subjectBranch?: string;
      durationMinutes: number;
    }
  ) => {
    const text = buildPlainTextLesson(planToCopy, meta);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2200);
    }
  };

  const handlePrintLessonPlan = (
    planToPrint: GeneratedLessonPlan,
    meta: {
      stage: string;
      gradeLevel: string;
      subject: string;
      subjectBranch?: string;
      durationMinutes: number;
    }
  ) => {
    const gregorian = getKuwaitGregorianDate();
    const hijri = getKuwaitHijriDate();
    const teacherName = activeUser?.name || 'المعلم';
    const workplace = activeUser?.workplace || activeUser?.department || '';

    const summaryPointsHtml = planToPrint.summaryPoints
      .map((pt) => `<li>${escapeHtml(pt)}</li>`)
      .join('');

    const conceptsHtml = planToPrint.keyConcepts
      .map(
        (c) =>
          `<div class="concept-card"><strong>${escapeHtml(c.term)}:</strong> ${escapeHtml(
            c.definition
          )}</div>`
      )
      .join('');

    const specialSectionHtml =
      planToPrint.subjectSpecialSection && planToPrint.subjectSpecialSection.items.length > 0
        ? `<div class="section">
            <h2 class="section-title">3. ${escapeHtml(planToPrint.subjectSpecialSection.title)}</h2>
            <div class="special-grid">
              ${planToPrint.subjectSpecialSection.items
                .map(
                  (item) =>
                    `<div class="special-card"><div class="special-label">${escapeHtml(
                      item.label
                    )}</div><div>${escapeHtml(item.content)}</div></div>`
                )
                .join('')}
            </div>
          </div>`
        : '';

    const objectivesHtml = `
      <div class="obj-grid">
        <div class="obj-box">
          <h4>الأهداف المعرفية</h4>
          <ul>${
            planToPrint.objectives.cognitive.map((o) => `<li>${escapeHtml(o)}</li>`).join('') ||
            '<li>—</li>'
          }</ul>
        </div>
        <div class="obj-box">
          <h4>الأهداف المهارية</h4>
          <ul>${
            planToPrint.objectives.skill.map((o) => `<li>${escapeHtml(o)}</li>`).join('') ||
            '<li>—</li>'
          }</ul>
        </div>
        <div class="obj-box">
          <h4>الأهداف الوجدانية</h4>
          <ul>${
            planToPrint.objectives.affective.map((o) => `<li>${escapeHtml(o)}</li>`).join('') ||
            '<li>—</li>'
          }</ul>
        </div>
      </div>
    `;

    const stepsRowsHtml = planToPrint.teachingSteps
      .map(
        (s, idx) => `
        <tr>
          <td class="num">${idx + 1}</td>
          <td><strong>${escapeHtml(s.stepTitle)}</strong><div class="muted">${escapeHtml(
            s.strategy
          )}</div></td>
          <td class="num">${escapeHtml(String(s.durationMinutes))} د</td>
          <td>${escapeHtml(s.teacherRole)}</td>
          <td>${escapeHtml(s.studentActivity)}</td>
        </tr>`
      )
      .join('');

    const questionsHtml = planToPrint.assessmentQuestions
      .map(
        (q, idx) => `
        <div class="q-item">
          <div class="q-head">${idx + 1}. <span class="q-type">[${escapeHtml(
            q.type
          )}]</span> ${escapeHtml(q.question)}</div>
          <div class="q-ans"><strong>الإجابة النموذجية:</strong> ${escapeHtml(
            q.modelAnswer
          )}</div>
        </div>`
      )
      .join('');

    const boardHtml = planToPrint.boardSummary
      .map((b) => `<li>${escapeHtml(b)}</li>`)
      .join('');

    const printHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>تحضير الدرس — ${escapeHtml(planToPrint.lessonTitle)}</title>
<style>
  @page { size: A4 portrait; margin: 13mm; }
  * { box-sizing: border-box; }
  body {
    font-family: "Tajawal", "Cairo", "Segoe UI", Tahoma, sans-serif;
    color: #0f172a;
    background: #fff;
    margin: 0;
    font-size: 11px;
    line-height: 1.58;
  }
  .doc-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 2px solid #0f172a;
    padding-bottom: 9px;
    margin-bottom: 12px;
  }
  .doc-header h1 { margin: 0 0 3px; font-size: 17px; color: #0f172a; }
  .doc-header .sub { font-size: 11.5px; color: #334155; font-weight: 600; }
  .doc-meta-right { text-align: left; font-size: 10.5px; color: #334155; }
  .meta-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-bottom: 12px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 8px 10px;
  }
  .meta-cell span { display: block; font-size: 9px; color: #64748b; }
  .meta-cell strong { font-size: 11px; color: #0f172a; }
  .section { margin-bottom: 12px; page-break-inside: avoid; }
  .section-title {
    font-size: 12.5px;
    font-weight: 700;
    color: #065f46;
    border-bottom: 1px solid #cbd5e1;
    padding-bottom: 3px;
    margin: 0 0 6px;
  }
  .summary-box {
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
    border-radius: 6px;
    padding: 8px 10px;
    margin-bottom: 7px;
  }
  ul { margin: 4px 0; padding-right: 17px; }
  li { margin-bottom: 3px; }
  .concepts-grid, .special-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .concept-card, .special-card {
    border: 1px solid #e2e8f0;
    border-radius: 5px;
    padding: 6px 8px;
    background: #f8fafc;
  }
  .special-label { font-weight: 700; color: #0f172a; margin-bottom: 2px; font-size: 11px; }
  .obj-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .obj-box { border: 1px solid #e2e8f0; border-radius: 5px; padding: 7px 9px; }
  .obj-box h4 { margin: 0 0 4px; font-size: 11px; color: #1e293b; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: right; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 700; font-size: 10.5px; }
  .num { text-align: center; white-space: nowrap; width: 42px; font-variant-numeric: tabular-nums; }
  .muted { font-size: 9.5px; color: #475569; margin-top: 2px; }
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .card { border: 1px solid #e2e8f0; border-radius: 5px; padding: 7px 9px; }
  .q-item { margin-bottom: 6px; padding-bottom: 5px; border-bottom: 1px dashed #e2e8f0; }
  .q-item:last-child { border-bottom: none; }
  .q-head { font-weight: 600; margin-bottom: 2px; }
  .q-type { color: #0369a1; font-size: 10px; }
  .q-ans { color: #334155; font-size: 10.5px; }
  .board-box {
    background: #f8fafc;
    border: 1.5px solid #334155;
    border-radius: 6px;
    padding: 7px 11px;
  }
  .signatures {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
    margin-top: 20px;
    padding-top: 10px;
    border-top: 1px solid #cbd5e1;
    font-size: 11px;
  }
</style>
</head>
<body>
  <div class="doc-header">
    <div>
      <h1>خطة تحضير وتلخيص الدرس اليومي</h1>
      <div class="sub">${escapeHtml(planToPrint.lessonTitle)}</div>
    </div>
    <div class="doc-meta-right">
      <div>التاريخ الميلادي: ${escapeHtml(gregorian)}</div>
      <div>التاريخ الهجري: ${escapeHtml(hijri)}</div>
      ${workplace ? `<div>جهة العمل: ${escapeHtml(workplace)}</div>` : ''}
    </div>
  </div>

  <div class="meta-strip">
    <div class="meta-cell"><span>المعلم / المعلمة</span><strong>${escapeHtml(teacherName)}</strong></div>
    <div class="meta-cell"><span>المرحلة / الصف</span><strong>${escapeHtml(meta.stage)}${
      meta.gradeLevel ? ` — ${escapeHtml(meta.gradeLevel)}` : ''
    }</strong></div>
    <div class="meta-cell"><span>المادة / الفرع</span><strong>${escapeHtml(meta.subject || '—')}${
      meta.subjectBranch ? ` (${escapeHtml(meta.subjectBranch)})` : ''
    }</strong></div>
    <div class="meta-cell"><span>زمن الحصة</span><strong>${escapeHtml(
      String(meta.durationMinutes)
    )} دقيقة</strong></div>
  </div>

  <div class="section">
    <h2 class="section-title">1. الملخص التنفيذي والنقاط المركزة للدرس</h2>
    <div class="summary-box">${escapeHtml(planToPrint.executiveSummary)}</div>
    ${summaryPointsHtml ? `<ul>${summaryPointsHtml}</ul>` : ''}
  </div>

  ${
    conceptsHtml
      ? `<div class="section"><h2 class="section-title">2. المفاهيم والمصطلحات الأساسية</h2><div class="concepts-grid">${conceptsHtml}</div></div>`
      : ''
  }

  ${specialSectionHtml}

  <div class="section">
    <h2 class="section-title">الأهداف السلوكية</h2>
    ${objectivesHtml}
  </div>

  <div class="section">
    <h2 class="section-title">التمهيد وسير الحصة الدراسية</h2>
    <div class="card" style="margin-bottom: 8px;">
      <strong>التهيئة الحافزة (${escapeHtml(String(planToPrint.warmUp.durationMinutes))} دقائق):</strong>
      ${escapeHtml(planToPrint.warmUp.activity)}
    </div>
    <table>
      <thead>
        <tr>
          <th class="num">#</th>
          <th>محور الدرس والاستراتيجية</th>
          <th class="num">الزمن</th>
          <th>دور المعلم</th>
          <th>نشاط المتعلم</th>
        </tr>
      </thead>
      <tbody>${stepsRowsHtml}</tbody>
    </table>
  </div>

  <div class="section">
    <h2 class="section-title">الوسائل التعليمية والفروق الفردية والقيم</h2>
    <div class="card" style="margin-bottom: 7px;">
      <strong>الوسائل ومصادر التعلم:</strong> ${escapeHtml(planToPrint.teachingAids.join('، ') || '—')}
    </div>
    <div class="two-col" style="margin-bottom: 7px;">
      <div class="card"><strong>إثراء الفائقين:</strong><br/>${escapeHtml(
        planToPrint.differentiation.giftedPlan || '—'
      )}</div>
      <div class="card"><strong>الدعم العلاجي:</strong><br/>${escapeHtml(
        planToPrint.differentiation.remedialPlan || '—'
      )}</div>
    </div>
    ${
      planToPrint.valuesAndConnections
        ? `<div class="card"><strong>القيم التربوية والربط بالحياة والمواد:</strong> ${escapeHtml(
            planToPrint.valuesAndConnections
          )}</div>`
        : ''
    }
  </div>

  <div class="section">
    <h2 class="section-title">التقويم والأسئلة النموذجية</h2>
    ${questionsHtml || '<div>—</div>'}
  </div>

  <div class="section">
    <h2 class="section-title">ملخص السبورة والواجب المنزلي</h2>
    <div class="board-box"><ul>${boardHtml}</ul></div>
    <div style="margin-top: 7px;"><strong>الواجب المنزلي:</strong> ${escapeHtml(
      planToPrint.homework || '—'
    )}</div>
  </div>

  <div class="signatures">
    <div>توقيع المعلم: _______________________</div>
    <div>اعتماد رئيس القسم / المشرف: _______________________</div>
  </div>
</body>
</html>`;

    const existingFrame = document.getElementById('lesson-prep-print-frame');
    if (existingFrame) existingFrame.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'lesson-prep-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (!frameDoc) return;
    frameDoc.open();
    frameDoc.write(printHtml);
    frameDoc.close();

    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        window.setTimeout(() => iframe.remove(), 1500);
      }
    }, 300);
  };

  return (
    <div className="space-y-5 pb-6" dir={dir}>
      {/* Page Header & Segmented View Switcher */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <BookOpenCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {t('تحضير الدروس الذكي لجميع المواد الدراسية', 'Smart Lesson Preparation for All Subjects')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {t(
                `منظومة احترافية مخصصة لـ ${ALL_SUBJECTS.length} مادة دراسية عبر جميع المراحل، تُكيّف التحضير والتلخيص وفق طبيعة كل مادة وفروعها.`,
                `Professional workspace covering ${ALL_SUBJECTS.length} subjects across all educational stages, tailoring lesson plans and summaries to each discipline.`
              )}
            </p>
          </div>
        </div>

        {/* Segmented Tab Control */}
        <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 self-start lg:self-center shrink-0">
          <button
            type="button"
            onClick={() => setActiveSubView('editor')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 ${
              activeSubView === 'editor'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>{t('محرر التحضير الذكي', 'Lesson Editor')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubView('library')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 ${
              activeSubView === 'library'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookMarked className="w-4 h-4" />
            <span>{t('مكتبة تحاضيري', 'Saved Lessons')}</span>
            <span className="px-1.5 py-0.5 text-[11px] font-bold rounded-md bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 tabular-nums">
              {savedLessons.length}
            </span>
          </button>
        </div>
      </div>

      {activeSubView === 'editor' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Input Column (5 cols on XL) */}
          <section className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  إعدادات المادة وبيانات الدرس
                </h2>
              </div>
              <button
                type="button"
                onClick={handleResetForm}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-1 transition-colors"
                title="تفريغ الحقول لدرس جديد"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>درس جديد</span>
              </button>
            </div>

            {/* 1. Stage Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                المرحلة الدراسية
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-1.5">
                {STAGES.map((st) => {
                  const active = stage === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleSelectStage(st)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-colors text-center ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. All-Subjects Professional Picker */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    المادة الدراسية:
                  </span>
                  <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 truncate">
                    {subject || 'اختر مادة'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowAllStageSubjects((prev) => !prev)}
                    className="text-[11px] font-bold px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-500 transition-colors"
                  >
                    {showAllStageSubjects ? `مواد ${stage}` : `عرض الكل (${ALL_SUBJECTS.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSubjectCatalogOpen((prev) => !prev)}
                    className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
                    aria-label={isSubjectCatalogOpen ? 'طي قائمة المواد' : 'فتح قائمة المواد'}
                  >
                    {isSubjectCatalogOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {isSubjectCatalogOpen && (
                <div className="space-y-2.5 pt-1">
                  {/* Quick search or custom subject */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={subjectSearch}
                      onChange={(e) => setSubjectSearch(e.target.value)}
                      placeholder="ابحث عن مادة (فيزياء، إنجليزي، حاسوب، بدنية...)"
                      className="w-full pr-8 pl-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Categorized subject groups */}
                  <div className="max-h-52 overflow-y-auto space-y-2.5 pl-1">
                    {groupedVisibleSubjects.map((group) => (
                      <div key={group.id} className="space-y-1.5">
                        <div className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">
                          {group.label}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {group.subjects.map((def) => {
                            const selected = subject === def.name;
                            return (
                              <button
                                key={def.id}
                                type="button"
                                onClick={() => handleSelectSubject(def)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                                  selected
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                                }`}
                              >
                                {def.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}

                    {groupedVisibleSubjects.length === 0 && (
                      <div className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
                        لا توجد مادة مطابقة — يمكنك كتابة اسم أي مادة مخصصة في الحقل أدناه.
                      </div>
                    )}
                  </div>

                  {/* Custom Subject Input Override */}
                  <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/70">
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="أو اكتب اسم مادة مخصصة..."
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              {/* Subject Specialization Info + Instant Sample Button */}
              {activeSubjectDef && (
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/70 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      تخصص التحضير: <span className="text-emerald-700 dark:text-emerald-400">{activeSubjectDef.specialSectionTitle}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleFillSubjectSample}
                      className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
                    >
                      تعبئة نموذج لمادة {activeSubjectDef.name}
                    </button>
                  </div>

                  {/* Subject Branches */}
                  {activeSubjectDef.branches.length > 0 && (
                    <div>
                      <div className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                        فرع المادة / نوع الحصة:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeSubjectDef.branches.map((branch) => {
                          const active = subjectBranch === branch;
                          return (
                            <button
                              key={branch}
                              type="button"
                              onClick={() => setSubjectBranch(branch)}
                              className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                active
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                              }`}
                            >
                              {branch}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 3. Grade, Duration & Output Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  الصف / الشعبة
                </label>
                <input
                  type="text"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  placeholder="مثال: السابع / 2"
                  className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  زمن الحصة (دقيقة)
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {DURATION_OPTIONS.map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setDurationMinutes(dur)}
                      className={`py-2 rounded-xl text-xs font-bold tabular-nums border transition-colors ${
                        durationMinutes === dur
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {dur}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Output Mode & Advanced Pedagogical Controls */}
            <div className="space-y-2.5">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    نمط التحضير المطلوب
                  </label>
                  <select
                    value={outputMode}
                    onChange={(e) => setOutputMode(e.target.value as OutputMode)}
                    className="w-full px-3 py-2 rounded-xl text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  >
                    <option value="full">تحضير يومي احترافي كامل + تلخيص</option>
                    <option value="summary">تلخيص مركز للدرس والمفاهيم</option>
                    <option value="assessment">أسئلة تقويم + ورقة مراجعة نموذجية</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdvancedOptions((prev) => !prev)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 shrink-0 ${
                    showAdvancedOptions
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>خيارات متقدمة</span>
                </button>
              </div>

              {showAdvancedOptions && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      استراتيجية التدريس المفضلة
                    </label>
                    <select
                      value={teachingStrategy}
                      onChange={(e) => setTeachingStrategy(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      {TEACHING_STRATEGIES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      مستوى العمق المعرفي (بلوم)
                    </label>
                    <select
                      value={bloomDepth}
                      onChange={(e) => setBloomDepth(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      {BLOOM_DEPTH_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* 4. Lesson Title */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                عنوان الدرس
              </label>
              <input
                type="text"
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder="اكتب عنوان الدرس (أو اتركه ليُستنتج تلقائياً من النص أو الصورة)"
                className="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>

            {/* 5. Source Lesson Text */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  نص الدرس أو محاوره للتلخيص والتحضير
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">{wordCount} كلمة</span>
              </div>
              <textarea
                rows={5}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="الصق فقرات الدرس من الكتاب أو المذكرة هنا ليقوم الذكاء الاصطناعي بتلخيصها وبناء خطة التحضير التخصصية عليها بدقة..."
                className="w-full px-3 py-2.5 rounded-xl text-sm leading-relaxed bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-y"
              />
            </div>

            {/* 6. Optional Textbook Page Image Upload */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                أو إرفاق صورة صفحة من الكتاب المدرسي (اختياري)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageSelect}
                className="hidden"
              />
              {attachedImage ? (
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800/70">
                  <img
                    src={attachedImage.previewUrl}
                    alt="صفحة الدرس المرفقة"
                    className="w-14 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {attachedImage.name}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      جاهزة للقراءة والتلخيص التلقائي بالذكاء الاصطناعي
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachedImage(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    aria-label="إزالة الصورة"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors flex items-center justify-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  <span>رفع صورة صفحة الكتاب (JPG / PNG / WebP)</span>
                </button>
              )}
            </div>

            {/* 7. Optional Teacher Notes */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                ملاحظات وتوجيهات إضافية (اختياري)
              </label>
              <input
                type="text"
                value={teacherNotes}
                onChange={(e) => setTeacherNotes(e.target.value)}
                placeholder="مثال: التركيز على حل مسائل متدرجة أو نشاط جماعي عملي..."
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>

            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2 leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Primary Generate CTA */}
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-600/60 text-white text-sm font-extrabold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري إعداد التحضير التخصصي لمادة {subject || 'الدرس'}...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>تحضير وتلخيص الدرس بالذكاء الاصطناعي</span>
                </>
              )}
            </button>
          </section>

          {/* Output & Structured Preview Column (7 cols on XL) */}
          <section className="xl:col-span-7 space-y-4">
            {!currentPlan ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 text-center space-y-5">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-900 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <GraduationCap className="w-7 h-7" />
                </div>
                <div className="max-w-lg mx-auto space-y-1.5">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    تحضير احترافي مخصص لكل مادة دراسية
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    اختر المرحلة والمادة والفرع من القائمة، أو اضغط <strong className="text-slate-700 dark:text-slate-200">«تعبئة نموذج لمادة {subject}»</strong> لتجربة فورية تشمل التلخيص والقسم التخصصي للمادة وورقة الطباعة A4.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right max-w-2xl mx-auto pt-2">
                  {[
                    {
                      icon: Compass,
                      title: 'تخصيص دقيق لطبيعة كل مادة',
                      desc: 'قوانين ومسائل للرياضيات والفيزياء، مفردات وقواعد للإنجليزية، معادلات وسلامة للكيمياء، إحماء ومهارة للبدنية، وأركان لرياض الأطفال.',
                    },
                    {
                      icon: Lightbulb,
                      title: 'تلخيص تنفيذي ونقاط مراجعة',
                      desc: 'ملخص مترابط مع نقاط مركزة ومفاهيم أساسية جاهزة للطلاب والسبورة.',
                    },
                    {
                      icon: Layers,
                      title: 'أهداف سلوكية وسير الحصة بالزمن',
                      desc: 'أهداف معرفية ومهارية ووجدانية مع جدول زمني واستراتيجيات تعلم نشط.',
                    },
                    {
                      icon: ClipboardCheck,
                      title: 'تقويم نموذجي وطباعة رسمية A4',
                      desc: 'أسئلة متنوعة بإجابات قابلة للإخفاء أثناء العرض وطباعة A4 جاهزة للاعتماد.',
                    },
                  ].map((feat) => {
                    const Icon = feat.icon;
                    return (
                      <div
                        key={feat.title}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 flex items-start gap-3"
                      >
                        <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                            {feat.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                            {feat.desc}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Output Top Action & Meta Bar */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {isEditingOutput ? (
                        <input
                          type="text"
                          value={currentPlan.lessonTitle}
                          onChange={(e) =>
                            setCurrentPlan({ ...currentPlan, lessonTitle: e.target.value })
                          }
                          className="w-full px-3 py-1.5 rounded-lg text-base font-extrabold bg-slate-50 dark:bg-slate-800 border border-emerald-400 text-slate-900 dark:text-white focus:outline-none"
                        />
                      ) : (
                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                          {currentPlan.lessonTitle}
                        </h2>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {stage}
                        </span>
                        {gradeLevel && <span>• الصف: {gradeLevel}</span>}
                        {subject && (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            • {subject}
                            {subjectBranch ? ` (${subjectBranch})` : ''}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>{totalPlanMinutes || durationMinutes} دقيقة</span>
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsEditingOutput((prev) => !prev)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                          isEditingOutput
                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isEditingOutput ? 'إنهاء التعديل' : 'تعديل'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveCurrentPlan}
                        className="px-2.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center gap-1.5"
                      >
                        {savedNotice || currentPlanId ? (
                          <BookmarkCheck className="w-3.5 h-3.5" />
                        ) : (
                          <Bookmark className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {savedNotice ? 'تم الحفظ' : currentPlanId ? 'تحديث الحفظ' : 'حفظ'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(currentPlan, {
                            stage,
                            gradeLevel,
                            subject,
                            subjectBranch,
                            durationMinutes,
                          })
                        }
                        className="px-2.5 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1.5"
                      >
                        {copiedNotice ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedNotice ? 'تم النسخ' : 'نسخ'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handlePrintLessonPlan(currentPlan, {
                            stage,
                            gradeLevel,
                            subject,
                            subjectBranch,
                            durationMinutes,
                          })
                        }
                        className="px-2.5 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 transition-colors flex items-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>طباعة A4</span>
                      </button>
                    </div>
                  </div>

                  {/* Section Filter Tabs */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                    {(
                      [
                        { id: 'all', label: 'التحضير الكامل' },
                        { id: 'summary', label: 'التلخيص والتخصصي' },
                        { id: 'plan', label: 'الأهداف وسير الحصة' },
                        { id: 'assessment', label: 'التقويم والسبورة' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setResultFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          resultFilter === tab.id
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 1. Executive Summary, Key Concepts & Subject-Specialized Section */}
                {(resultFilter === 'all' || resultFilter === 'summary') && (
                  <>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
                      <div className="flex items-center gap-2">
                        <Lightbulb className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          ملخص الدرس المركز والمفاهيم الأساسية
                        </h3>
                      </div>

                      {/* Executive Summary */}
                      <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900">
                        <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                          الملخص التنفيذي للدرس
                        </div>
                        {isEditingOutput ? (
                          <textarea
                            rows={4}
                            value={currentPlan.executiveSummary}
                            onChange={(e) =>
                              setCurrentPlan({
                                ...currentPlan,
                                executiveSummary: e.target.value,
                              })
                            }
                            className="w-full px-2.5 py-2 rounded-lg text-sm bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-slate-900 dark:text-white focus:outline-none leading-relaxed"
                          />
                        ) : (
                          <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                            {currentPlan.executiveSummary}
                          </p>
                        )}
                      </div>

                      {/* Summary Bullet Points */}
                      {currentPlan.summaryPoints.length > 0 && (
                        <div>
                          <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                            أهم نقاط التلخيص للمعلم والطالب
                          </div>
                          {isEditingOutput ? (
                            <textarea
                              rows={5}
                              value={currentPlan.summaryPoints.join('\n')}
                              onChange={(e) =>
                                setCurrentPlan({
                                  ...currentPlan,
                                  summaryPoints: e.target.value
                                    .split('\n')
                                    .map((line) => line.trim())
                                    .filter(Boolean),
                                })
                              }
                              placeholder="اكتب كل نقطة في سطر مستقل"
                              className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white leading-relaxed"
                            />
                          ) : (
                            <ol className="space-y-1.5">
                              {currentPlan.summaryPoints.map((point, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed"
                                >
                                  <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                                    {idx + 1}
                                  </span>
                                  <span>{point}</span>
                                </li>
                              ))}
                            </ol>
                          )}
                        </div>
                      )}

                      {/* Key Concepts */}
                      {currentPlan.keyConcepts.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                          <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                            المصطلحات والمفاهيم الأساسية
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {currentPlan.keyConcepts.map((concept, idx) => (
                              <div
                                key={idx}
                                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70"
                              >
                                <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                                  {concept.term}
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                                  {concept.definition}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Subject-Specialized Section */}
                    {currentPlan.subjectSpecialSection &&
                      currentPlan.subjectSpecialSection.items.length > 0 && (
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                {currentPlan.subjectSpecialSection.title}
                              </h3>
                            </div>
                            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                              مخصص لمادة {subject}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {currentPlan.subjectSpecialSection.items.map((item, idx) => (
                              <div
                                key={idx}
                                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1"
                              >
                                <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                                  {item.label}
                                </div>
                                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                                  {item.content}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                  </>
                )}

                {/* 2. Objectives & Teaching Steps */}
                {(resultFilter === 'all' || resultFilter === 'plan') && (
                  <>
                    {/* Behavioral Objectives */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
                      <div className="flex items-center gap-2">
                        <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          الأهداف السلوكية للدرس
                        </h3>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {[
                          {
                            title: 'الأهداف المعرفية',
                            items: currentPlan.objectives.cognitive,
                            accent: 'text-sky-700 dark:text-sky-300',
                          },
                          {
                            title: 'الأهداف المهارية',
                            items: currentPlan.objectives.skill,
                            accent: 'text-emerald-700 dark:text-emerald-300',
                          },
                          {
                            title: 'الأهداف الوجدانية',
                            items: currentPlan.objectives.affective,
                            accent: 'text-amber-700 dark:text-amber-300',
                          },
                        ].map((group) => (
                          <div
                            key={group.title}
                            className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-2"
                          >
                            <div className={`text-xs font-extrabold ${group.accent}`}>
                              {group.title}
                            </div>
                            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed list-disc pr-4">
                              {group.items.length > 0 ? (
                                group.items.map((obj, idx) => <li key={idx}>{obj}</li>)
                              ) : (
                                <li className="list-none text-slate-400">—</li>
                              )}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Warm-up & Teaching Flow */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                            التمهيد وسير الحصة وتوزيع الزمن
                          </h3>
                        </div>
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                          إجمالي الخطة: {totalPlanMinutes} دقيقة
                        </span>
                      </div>

                      {/* Warm-Up */}
                      {currentPlan.warmUp.activity && (
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                              التهيئة الحافزة والتمهيد
                            </div>
                            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">
                              {currentPlan.warmUp.activity}
                            </p>
                          </div>
                          <span className="self-start sm:self-center shrink-0 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                            {currentPlan.warmUp.durationMinutes} د
                          </span>
                        </div>
                      )}

                      {/* Steps Table */}
                      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                        <table className="w-full text-right border-collapse">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                              <th className="py-2.5 px-3 w-8 text-center">#</th>
                              <th className="py-2.5 px-3">المحور والاستراتيجية</th>
                              <th className="py-2.5 px-3 text-center w-16">الزمن</th>
                              <th className="py-2.5 px-3">دور المعلم</th>
                              <th className="py-2.5 px-3">نشاط المتعلم</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                            {currentPlan.teachingSteps.map((step, idx) => (
                              <tr
                                key={idx}
                                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                              >
                                <td className="py-3 px-3 text-center font-bold text-slate-500 tabular-nums">
                                  {idx + 1}
                                </td>
                                <td className="py-3 px-3 align-top">
                                  <div className="font-extrabold text-slate-900 dark:text-white">
                                    {step.stepTitle}
                                  </div>
                                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                                    {step.strategy}
                                  </div>
                                </td>
                                <td className="py-3 px-3 text-center align-top font-bold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                                  {step.durationMinutes} د
                                </td>
                                <td className="py-3 px-3 align-top text-slate-700 dark:text-slate-200 leading-relaxed">
                                  {step.teacherRole}
                                </td>
                                <td className="py-3 px-3 align-top text-slate-700 dark:text-slate-200 leading-relaxed">
                                  {step.studentActivity}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Teaching Aids & Differentiation */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white mb-1.5">
                            الوسائل ومصادر التعلم
                          </div>
                          <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pr-4">
                            {currentPlan.teachingAids.map((aid, idx) => (
                              <li key={idx}>{aid}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                          <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 mb-1.5">
                            إثراء الطلبة الفائقين
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            {currentPlan.differentiation.giftedPlan || '—'}
                          </p>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                          <div className="text-xs font-extrabold text-sky-700 dark:text-sky-400 mb-1.5">
                            الدعم العلاجي ومراعاة الفروق
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            {currentPlan.differentiation.remedialPlan || '—'}
                          </p>
                        </div>
                      </div>

                      {/* Educational Values & Life/Cross-Curricular Connections */}
                      {currentPlan.valuesAndConnections && (
                        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-2.5">
                          <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          <div>
                            <div className="text-xs font-extrabold text-slate-900 dark:text-white mb-0.5">
                              القيم التربوية والربط بالحياة والمواد الأخرى
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                              {currentPlan.valuesAndConnections}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* 3. Assessment, Board Summary & Homework */}
                {(resultFilter === 'all' || resultFilter === 'assessment') && (
                  <div className="space-y-4">
                    {/* Assessment Questions */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                            أسئلة التقويم والواجب المنزلي
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowModelAnswers((prev) => !prev)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5"
                        >
                          {showModelAnswers ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>إخفاء الإجابات (للعرض على الطلاب)</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>إظهار الإجابات النموذجية</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {currentPlan.assessmentQuestions.map((q, idx) => (
                          <div
                            key={idx}
                            className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-relaxed">
                                <span className="text-emerald-700 dark:text-emerald-400 ml-1 tabular-nums">
                                  {idx + 1}.
                                </span>
                                {q.question}
                              </div>
                              <span className="shrink-0 text-[11px] font-bold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-md">
                                {q.type}
                              </span>
                            </div>
                            {showModelAnswers && (
                              <div className="text-xs text-slate-600 dark:text-slate-300 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70 leading-relaxed">
                                <span className="font-bold text-emerald-700 dark:text-emerald-400 ml-1">
                                  الإجابة النموذجية:
                                </span>
                                {q.modelAnswer}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Homework */}
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white mb-1">
                          الواجب المنزلي والتطبيق
                        </div>
                        {isEditingOutput ? (
                          <textarea
                            rows={2}
                            value={currentPlan.homework}
                            onChange={(e) =>
                              setCurrentPlan({ ...currentPlan, homework: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                          />
                        ) : (
                          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                            {currentPlan.homework || '—'}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Board Summary Preview */}
                    {currentPlan.boardSummary.length > 0 && (
                      <div className="rounded-2xl bg-slate-900 dark:bg-slate-950 border border-slate-700 p-4 sm:p-5 text-white space-y-2.5">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                          <div className="flex items-center gap-2">
                            <Presentation className="w-4 h-4 text-emerald-400" />
                            <h3 className="text-sm font-extrabold text-white">
                              ملخص السبورة الجاهز
                            </h3>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {subject} • {currentPlan.lessonTitle}
                          </span>
                        </div>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-slate-100 leading-relaxed list-disc pr-5">
                          {currentPlan.boardSummary.map((line, idx) => (
                            <li key={idx}>{line}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Saved Lessons Library View */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
            <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  placeholder="ابحث بعنوان الدرس أو المادة أو الصف..."
                  className="w-full pr-9 pl-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>

              {libraryUniqueSubjects.length > 0 && (
                <select
                  value={librarySubjectFilter}
                  onChange={(e) => setLibrarySubjectFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <option value="all">جميع المواد المحفوظة ({savedLessons.length})</option>
                  {libraryUniqueSubjects.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLibraryStageFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  libraryStageFilter === 'all'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                الكل ({savedLessons.length})
              </button>
              {STAGES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setLibraryStageFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    libraryStageFilter === st
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredLibrary.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <BookMarked className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {savedLessons.length === 0
                  ? 'لا توجد تحاضير محفوظة في مكتبتك بعد'
                  : 'لم يتم العثور على دروس مطابقة للبحث'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                بعد توليد أي تحضير أو ملخص درس، اضغط زر «حفظ» للاحتفاظ به والرجوع إليه في أي وقت.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredLibrary.map((record) => {
                const formattedDate = (() => {
                  try {
                    return new Intl.DateTimeFormat('ar-KW', {
                      dateStyle: 'medium',
                    }).format(new Date(record.savedAt));
                  } catch {
                    return '';
                  }
                })();
                return (
                  <article
                    key={record.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2">
                          {record.plan.lessonTitle}
                        </h3>
                        <span className="shrink-0 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md tabular-nums">
                          {record.durationMinutes} د
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {record.subject}
                        {record.subjectBranch ? ` (${record.subjectBranch})` : ''} • {record.stage}
                        {record.gradeLevel ? ` • ${record.gradeLevel}` : ''}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                        {record.plan.executiveSummary}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-700/70 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400">{formattedDate}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleLoadFromLibrary(record)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                        >
                          فتح
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handlePrintLessonPlan(record.plan, {
                              stage: record.stage,
                              gradeLevel: record.gradeLevel,
                              subject: record.subject,
                              subjectBranch: record.subjectBranch,
                              durationMinutes: record.durationMinutes,
                            })
                          }
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                          title="طباعة A4"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFromLibrary(record.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="حذف من المكتبة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
