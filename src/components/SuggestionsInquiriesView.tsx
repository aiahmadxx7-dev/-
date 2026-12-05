/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpLeft,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  HelpCircle,
  Lightbulb,
  Loader2,
  LogIn,
  MessageSquare,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { IssueCategory, SupportTicket, UserProfile } from '../types.ts';
import {
  deleteSupportTicket,
  getSupportTickets,
  hydrateSupportTicketsList,
  isPublicGuestUser,
  isUserAdmin,
  upsertSupportTicketFromServer,
} from '../utils/storage.ts';
import {
  createCloudSuggestion,
  createPublicSuggestion,
  deleteCloudSuggestion,
  fetchCloudSuggestions,
  fetchPublicSuggestionsFaqStats,
  PublicFaqStatsResponse,
  rateCloudSuggestion,
  replyCloudSuggestion,
  SuggestionSenderSummary,
  triggerCloudSuggestionAiReply,
  triggerPublicSuggestionAiReply,
  updateCloudSuggestionStatus,
} from '../lib/cloudSync.ts';

interface SuggestionsInquiriesViewProps {
  activeUser: UserProfile;
  onOpenLogin?: () => void;
  onDataMutated?: () => void;
}

type SubmissionKind = 'suggestion' | 'inquiry';
type FilterKind = 'all' | SubmissionKind;
type FilterStatus = 'all' | 'pending_review' | 'in_progress' | 'resolved_by_ai' | 'answered' | 'closed';

const SUGGESTION_CATEGORIES: IssueCategory[] = [
  'مقترح تطويري للمنظومة',
  'مقترحات وملاحظات عامة',
  'دوام وبصمة والدوام المرن',
  'الأعمال الإضافية والإجازات',
  'الميدان التربوي والمدارس والأنصبة',
  'استفسارات إدارية ولوائح الخدمة',
  'مشاكل فنية وتقنية بالمنظومة',
];

const INQUIRY_CATEGORIES: IssueCategory[] = [
  'استفسارات إدارية ولوائح الخدمة',
  'دوام وبصمة والدوام المرن',
  'الأعمال الإضافية والإجازات',
  'الميدان التربوي والمدارس والأنصبة',
  'مشاكل فنية وتقنية بالمنظومة',
  'مقترحات وملاحظات عامة',
  'مقترح تطويري للمنظومة',
];

interface SmartFaqItem {
  id: string;
  question: string;
  answer: string;
  category: IssueCategory;
  prefillTitle: string;
}

const SMART_FAQ_ITEMS: SmartFaqItem[] = [
  {
    id: 'faq_flex_hours',
    question: 'كيف يُحتسب موعد الانصراف وبصمة إثبات التواجد في الدوام المرن؟',
    answer:
      'يُحتسب الدوام المرن لمدة 6 ساعات و15 دقيقة للإناث (فترة انصراف 01:15 إلى 02:45 م) و6 ساعات و30 دقيقة للذكور (01:30 إلى 03:00 م) ابتداءً من وقت بصمة الحضور الفعلية بين 07:00 و08:30 ص، وتقع نافذة بصمة إثبات التواجد بعد ساعتين ودقيقة إلى ثلاث ساعات من الحضور. يمكنك استخدام «مُنبّه البصمة والدوام المرن الذكي» داخل قسم البصمة والدوام لحساب الوقت الدقيق وتفعيل تنبيه قبل الانصراف.',
    category: 'دوام وبصمة والدوام المرن',
    prefillTitle: 'استفسار حول احتساب الدوام المرن وبصمة إثبات التواجد',
  },
  {
    id: 'faq_permissions_limit',
    question: 'ما الحد الأقصى للاستئذانات الشهرية وهل يُعفي الاستئذان من بصمة التواجد؟',
    answer:
      'الرصيد الشهري للاستئذان هو 12 ساعة كحد أقصى موزعة على 4 مرات شهرياً (بحد أقصى 3 ساعات للمرة الواحدة). ويُعفى الموظف من بصمة إثبات التواجد إذا تداخلت فترة الاستئذان المعتمد مع نافذة التواجد المقررة، ويمكن التحقق الفوري من حالة الإعفاء عبر حاسبة الاستئذان في قسم البصمة والدوام.',
    category: 'دوام وبصمة والدوام المرن',
    prefillTitle: 'استفسار حول رصيد الاستئذانات الشهري والإعفاء من التواجد',
  },
  {
    id: 'faq_overtime_rules',
    question: 'ما ضوابط احتساب الأعمال الإضافية (ساعتين يومياً) وهل يُحتسب يوم الجمعة؟',
    answer:
      'تُحتسب الأعمال الإضافية بواقع ساعتين فعليتين يومياً وفق الضوابط المنظمة مع استبعاد يوم الجمعة والإجازات الرسمية تلقائياً، ويدعم قسم «الأعمال الإضافية» رصد الساعات الشهرية وتوليد كشف التوثيق جاهزاً للطباعة.',
    category: 'الأعمال الإضافية والإجازات',
    prefillTitle: 'استفسار حول ضوابط وحساب الأعمال الإضافية',
  },
  {
    id: 'faq_leaves_guide',
    question: 'أين أجد شروط الإجازات الدورية والمرضية والمرافق والوضع وإجراءات طلبها؟',
    answer:
      'يضم قسم «دليل الإجازات» شرحاً تفصيلياً لكافة أنواع الإجازات (الدورية، المرضية، الطارئة، الوضع والأمومة، مرافقة مريض، الدراسية، والحج) مع المدد النظامية، المستندات المطلوبة، وتأثير كل إجازة على البصمة والراتب، ويمكنك أيضاً حفظ مرفقات الإجازات في قسم «أرشيف المستندات».',
    category: 'الأعمال الإضافية والإجازات',
    prefillTitle: 'استفسار حول شروط وإجراءات إحدى الإجازات',
  },
  {
    id: 'faq_teacher_fingerprint',
    question: 'كيف تختلف مواعيد بصمة المعلمين والهيئة التعليمية حسب المرحلة الدراسية؟',
    answer:
      'يوفر قسم «بصمة المعلمين» الجداول المعتمدة لكل مرحلة (رياض الأطفال، الابتدائي، المتوسط، الثانوي) شاملاً أوقات الحضور وبصمة إثبات التواجد والانصراف وحالات التخفيف والإعفاء المقررة للهيئة التعليمية.',
    category: 'الميدان التربوي والمدارس والأنصبة',
    prefillTitle: 'استفسار حول مواعيد بصمة المعلمين حسب المرحلة الدراسية',
  },
  {
    id: 'faq_school_dbno',
    question: 'كيف أتحقق من صلاحية الرقم الإحصائي للمدرسة (DB_No) عند استخدام خدمات الميدان؟',
    answer:
      'يُستخدم الرقم الإحصائي المعتمد للمدرسة (DB_No) للتحقق من الصلاحية في خدمات المدارس والأنصبة، وفي حال ظهور رسالة عدم مطابقة يرجى التحقق من صحة الرقم الإحصائي المكون من أرقام إنجليزية أو التواصل معنا هنا لمراجعته وتحديثه.',
    category: 'الميدان التربوي والمدارس والأنصبة',
    prefillTitle: 'استفسار حول الرقم الإحصائي للمدرسة (DB_No)',
  },
];

function detectSubmissionKind(ticket: SupportTicket): SubmissionKind {
  if (
    ticket.aiDiagnostic === 'kind:suggestion' ||
    ticket.referenceNumber.startsWith('SUG-') ||
    ticket.category === 'مقترح تطويري للمنظومة' ||
    ticket.category === 'مقترحات وملاحظات عامة'
  ) {
    return 'suggestion';
  }
  return 'inquiry';
}

function normalizeDisplayStatus(
  status: SupportTicket['status']
): 'pending_review' | 'in_progress' | 'resolved_by_ai' | 'answered' | 'closed' {
  if (
    status === 'resolved_by_ai' ||
    status === 'in_progress' ||
    status === 'answered' ||
    status === 'closed'
  ) {
    return status;
  }
  return 'pending_review';
}

const STATUS_META: Record<
  'pending_review' | 'in_progress' | 'resolved_by_ai' | 'answered' | 'closed',
  { label: string; dotClass: string; textClass: string }
> = {
  pending_review: {
    label: 'جديد · بانتظار المراجعة',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  in_progress: {
    label: 'قيد المتابعة',
    dotClass: 'bg-sky-500',
    textClass: 'text-sky-700 dark:text-sky-400',
  },
  resolved_by_ai: {
    label: 'تم الرد آلياً بالذكاء الاصطناعي',
    dotClass: 'bg-violet-500',
    textClass: 'text-violet-700 dark:text-violet-400',
  },
  answered: {
    label: 'تم الرد من الإدارة',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700 dark:text-emerald-400',
  },
  closed: {
    label: 'مغلق',
    dotClass: 'bg-slate-400 dark:bg-slate-500',
    textClass: 'text-slate-600 dark:text-slate-400',
  },
};

const PRIORITY_LABELS: Record<'low' | 'medium' | 'high', string> = {
  low: 'عادي',
  medium: 'متوسط',
  high: 'عاجل',
};

function formatArabicDateTime(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString('ar-KW', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function isTicketFromGuest(ticket: SupportTicket): boolean {
  return (
    !ticket.userId ||
    ticket.userId === 'public_guest_visitor' ||
    ticket.id.includes('_pub_')
  );
}

function getTicketSenderKey(ticket: SupportTicket): string {
  const displayName = (ticket.userName || 'زائر المنظومة').trim() || 'زائر المنظومة';
  return isTicketFromGuest(ticket)
    ? `guest:${displayName.toLowerCase()}`
    : `staff:${ticket.userId}`;
}

function buildLocalSendersSummary(tickets: SupportTicket[]): SuggestionSenderSummary[] {
  const map = new Map<string, SuggestionSenderSummary>();
  for (const ticket of tickets) {
    if (!ticket || ticket.id === 'ticket_demo_1') continue;
    const isGuestTicket = isTicketFromGuest(ticket);
    const displayName = (ticket.userName || 'زائر المنظومة').trim() || 'زائر المنظومة';
    const senderKey = getTicketSenderKey(ticket);
    const isSuggestion = detectSubmissionKind(ticket) === 'suggestion';
    const st = normalizeDisplayStatus(ticket.status);
    const isPending = st === 'pending_review' || st === 'in_progress';

    const existing = map.get(senderKey);
    if (!existing) {
      map.set(senderKey, {
        senderKey,
        userId: ticket.userId || 'public_guest_visitor',
        name: displayName,
        department: ticket.department || undefined,
        workplace: ticket.workplace || undefined,
        isGuest: isGuestTicket,
        totalCount: 1,
        suggestionsCount: isSuggestion ? 1 : 0,
        inquiriesCount: isSuggestion ? 0 : 1,
        pendingCount: isPending ? 1 : 0,
        latestAt: ticket.createdAt,
      });
    } else {
      existing.totalCount += 1;
      if (isSuggestion) existing.suggestionsCount += 1;
      else existing.inquiriesCount += 1;
      if (isPending) existing.pendingCount += 1;
      if (ticket.createdAt > existing.latestAt) {
        existing.latestAt = ticket.createdAt;
        if (ticket.department) existing.department = ticket.department;
        if (ticket.workplace) existing.workplace = ticket.workplace;
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.latestAt.localeCompare(a.latestAt));
}

const STRUCTURED_REPLY_HEADINGS = [
  'التحية والتوثيق',
  'ملخص وتقييم الاقتراح',
  'الإجابة والتوضيح المباشر',
  'الإجابة على المتابعة',
  'الخطوة القادمة',
  'الخاتمة',
] as const;

function parseStructuredAutoReply(
  text: string
): Array<{ label: string; body: string }> | null {
  const clean = (text || '').replace(/\*\*/g, '').trim();
  if (!clean) return null;

  const headingPattern = new RegExp(
    `^(${STRUCTURED_REPLY_HEADINGS.join('|')})\\s*[:：]\\s*(.*)$`
  );
  const lines = clean.split(/\r?\n/);
  const sections: Array<{ label: string; lines: string[] }> = [];
  let current: { label: string; lines: string[] } | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const match = trimmed.match(headingPattern);
    if (match) {
      if (current) sections.push(current);
      current = {
        label: match[1],
        lines: match[2] ? [match[2].trim()] : [],
      };
    } else if (current) {
      if (trimmed) current.lines.push(trimmed);
    }
  }
  if (current) sections.push(current);

  const normalized = sections
    .map((s) => ({ label: s.label, body: s.lines.join('\n').trim() }))
    .filter((s) => s.body.length > 0);

  return normalized.length >= 2 ? normalized : null;
}

function stripStructuredLabelsForPreview(text: string): string {
  const parsed = parseStructuredAutoReply(text);
  if (!parsed) return text;
  const primary =
    parsed.find(
      (s) =>
        s.label === 'ملخص وتقييم الاقتراح' ||
        s.label === 'الإجابة والتوضيح المباشر' ||
        s.label === 'الإجابة على المتابعة'
    ) || parsed[0];
  return primary ? primary.body : text;
}

const StructuredAutoReplyBody: React.FC<{ text: string }> = ({ text }) => {
  const sections = useMemo(() => parseStructuredAutoReply(text), [text]);

  if (!sections) {
    return (
      <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
        {text}
      </p>
    );
  }

  return (
    <div className="divide-y divide-violet-200/70 dark:divide-violet-900/50">
      {sections.map((section, idx) => (
        <div key={`${section.label}_${idx}`} className={idx === 0 ? 'pb-2' : 'pt-2 pb-2 last:pb-0'}>
          <div className="text-[11px] font-bold text-violet-700 dark:text-violet-300 mb-0.5">
            {section.label}
          </div>
          <p
            className={`whitespace-pre-wrap leading-relaxed ${
              section.label === 'الخاتمة'
                ? 'text-xs font-semibold text-slate-700 dark:text-slate-300'
                : 'text-xs sm:text-sm text-slate-800 dark:text-slate-200'
            }`}
          >
            {section.body}
          </p>
        </div>
      ))}
    </div>
  );
};

export const SuggestionsInquiriesView: React.FC<SuggestionsInquiriesViewProps> = ({
  activeUser,
  onOpenLogin,
  onDataMutated,
}) => {
  const isGuest = isPublicGuestUser(activeUser);
  const isAdmin = isUserAdmin(activeUser);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const [tickets, setTickets] = useState<SupportTicket[]>(() =>
    getSupportTickets(activeUser.id).filter((t) => t.id !== 'ticket_demo_1')
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [serverAdminScope, setServerAdminScope] = useState<boolean>(isAdmin);

  // Composer state
  const [kind, setKind] = useState<SubmissionKind>('suggestion');
  const [category, setCategory] = useState<IssueCategory>('مقترح تطويري للمنظومة');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [autoAiReply, setAutoAiReply] = useState<boolean>(true);
  const [guestName, setGuestName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<{ message: string; ticketId?: string } | null>(null);
  const [formSuccess, setFormSuccess] = useState<{
    referenceNumber: string;
    kind: SubmissionKind;
    repliedByAi: boolean;
  } | null>(null);

  // List filter & interaction state
  const [filterKind, setFilterKind] = useState<FilterKind>('all');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [selectedSenderKey, setSelectedSenderKey] = useState<string>('all');
  const [sendersDirectoryExpanded, setSendersDirectoryExpanded] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replySubmittingId, setReplySubmittingId] = useState<string | null>(null);
  const [aiReplyingId, setAiReplyingId] = useState<string | null>(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [ratingSubmittingId, setRatingSubmittingId] = useState<string | null>(null);
  const [ratingSavedId, setRatingSavedId] = useState<string | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq_flex_hours');
  const [faqStats, setFaqStats] = useState<PublicFaqStatsResponse | null>(null);
  const replyTextareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const loadFromCloud = useCallback(
    async (silent = false) => {
      if (isGuest) {
        const localGuest = getSupportTickets(activeUser.id)
          .filter((t) => t.id !== 'ticket_demo_1')
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setTickets(localGuest);
        setServerAdminScope(false);
        setSelectedSenderKey('all');
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }
      if (!silent) setIsLoading(true);
      else setIsRefreshing(true);
      setActionError(null);

      const res = await fetchCloudSuggestions();
      if (res.ok && Array.isArray(res.tickets)) {
        hydrateSupportTicketsList(res.tickets);
        const visible = res.tickets
          .filter((t) => t.id !== 'ticket_demo_1')
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setTickets(visible);
        if (typeof res.isAdminScope === 'boolean') {
          setServerAdminScope(res.isAdminScope);
        }
      } else {
        const local = getSupportTickets(activeUser.id).filter((t) => t.id !== 'ticket_demo_1');
        setTickets(local);
      }

      setIsLoading(false);
      setIsRefreshing(false);
    },
    [activeUser.id, isGuest]
  );

  useEffect(() => {
    void loadFromCloud(true);
  }, [loadFromCloud]);

  useEffect(() => {
    let active = true;
    void fetchPublicSuggestionsFaqStats().then((res) => {
      if (active && res.ok) {
        setFaqStats(res);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleChangeKind = (nextKind: SubmissionKind) => {
    setKind(nextKind);
    setCategory(
      nextKind === 'suggestion' ? 'مقترح تطويري للمنظومة' : 'استفسارات إدارية ولوائح الخدمة'
    );
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormNotice(null);
    setFormSuccess(null);

    const cleanTitle = title.trim();
    const cleanDescription = description.trim();
    if (cleanTitle.length < 3) {
      setFormError('يرجى كتابة عنوان واضح لا يقل عن 3 أحرف.');
      return;
    }
    if (cleanDescription.length < 5) {
      setFormError('يرجى كتابة تفاصيل الاقتراح أو الاستفسار بشكل واضح.');
      return;
    }

    setIsSubmitting(true);
    let res: { ok: boolean; ticket?: SupportTicket; aiError?: string; error?: string };

    if (isGuest) {
      res = await createPublicSuggestion({
        kind,
        title: cleanTitle,
        description: cleanDescription,
        category,
        priority,
        senderName: guestName.trim() || 'زائر المنظومة',
        department: 'زائر · دخول مفتوح',
        autoAiReply,
      });
    } else {
      res = await createCloudSuggestion({
        kind,
        title: cleanTitle,
        description: cleanDescription,
        category,
        priority,
        autoAiReply,
      });
      // Fallback for locally-cached / stale-session users so instant AI reply still works seamlessly
      if (!res.ok && res.error && res.error.includes('تسجيل الدخول')) {
        res = await createPublicSuggestion({
          kind,
          title: cleanTitle,
          description: cleanDescription,
          category,
          priority,
          senderName: activeUser.name || 'موظف',
          department: activeUser.department || 'العاصمة',
          autoAiReply,
        });
      }
    }
    setIsSubmitting(false);

    if (!res.ok || !res.ticket) {
      setFormError(res.error || 'تعذر حفظ الطلب حالياً. يرجى المحاولة مجدداً.');
      return;
    }

    const savedTicket: SupportTicket = {
      ...res.ticket,
      userId: isGuest ? activeUser.id : res.ticket.userId === 'public_guest_visitor' ? activeUser.id : res.ticket.userId,
    };

    upsertSupportTicketFromServer(savedTicket);
    setTickets((prev) => [savedTicket, ...prev.filter((item) => item.id !== savedTicket.id)]);
    setExpandedId(savedTicket.id);
    setTitle('');
    setDescription('');
    if (res.aiError) {
      setFormNotice({ message: res.aiError, ticketId: savedTicket.id });
    }
    setFormSuccess({
      referenceNumber: savedTicket.referenceNumber,
      kind,
      repliedByAi: savedTicket.status === 'resolved_by_ai',
    });
    onDataMutated?.();
  };

  const handleSendReply = async (ticket: SupportTicket) => {
    const draft = (replyDrafts[ticket.id] || '').trim();
    if (draft.length < 2) return;

    setReplySubmittingId(ticket.id);
    setActionError(null);

    const effectiveAdmin = !isGuest && (isAdmin || serverAdminScope);
    const isPublicTicket = !effectiveAdmin && (isGuest || ticket.id.includes('_pub_'));

    if (isPublicTicket) {
      const nowIso = new Date().toISOString();
      const userFollowUp = {
        id: `fu_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        sender: 'user' as const,
        senderName: isGuest ? guestName.trim() || ticket.userName || 'زائر المنظومة' : activeUser.name,
        text: draft,
        timestamp: nowIso,
      };
      const withUserReply: SupportTicket = {
        ...ticket,
        followUps: [...(ticket.followUps || []), userFollowUp],
      };

      const aiRes = await triggerPublicSuggestionAiReply({
        kind: detectSubmissionKind(ticket),
        referenceNumber: ticket.referenceNumber,
        title: ticket.title,
        description: ticket.description,
        category: ticket.category,
        priority: ticket.priority,
        userName: withUserReply.userName,
        department: withUserReply.department,
        followUps: withUserReply.followUps,
        isFollowUp: true,
      });

      setReplySubmittingId(null);

      let finalTicket = withUserReply;
      if (aiRes.ok && aiRes.reply) {
        const aiTime = aiRes.respondedAt || new Date().toISOString();
        finalTicket = {
          ...withUserReply,
          status: 'resolved_by_ai',
          aiResponse: aiRes.reply,
          aiRespondedAt: aiTime,
          followUps: [
            ...(withUserReply.followUps || []),
            {
              id: `fu_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              sender: 'ai',
              senderName: 'الرد الآلي بالذكاء الاصطناعي',
              text: aiRes.reply,
              timestamp: aiTime,
            },
          ],
        };
      } else if (aiRes.error) {
        setActionError(aiRes.error);
      }

      upsertSupportTicketFromServer(finalTicket);
      setTickets((prev) => prev.map((item) => (item.id === finalTicket.id ? finalTicket : item)));
      setReplyDrafts((prev) => ({ ...prev, [ticket.id]: '' }));
      onDataMutated?.();
      return;
    }

    const res = await replyCloudSuggestion(ticket.id, {
      text: draft,
      asAdmin: effectiveAdmin,
      autoAiReply: !effectiveAdmin,
      ...(effectiveAdmin ? { status: 'answered' } : {}),
    });

    setReplySubmittingId(null);

    if (!res.ok || !res.ticket) {
      setActionError(res.error || 'تعذر إرسال الرد حالياً.');
      return;
    }

    if (res.aiError) {
      setActionError(res.aiError);
    }

    upsertSupportTicketFromServer(res.ticket);
    setTickets((prev) => prev.map((item) => (item.id === res.ticket!.id ? res.ticket! : item)));
    setReplyDrafts((prev) => ({ ...prev, [ticket.id]: '' }));
    onDataMutated?.();
  };

  const handleTriggerAiReply = async (ticketId: string) => {
    setAiReplyingId(ticketId);
    setActionError(null);
    setFormNotice((prev) => (prev?.ticketId === ticketId ? null : prev));

    const targetTicket = tickets.find((t) => t.id === ticketId);
    const effectiveAdmin = !isGuest && (isAdmin || serverAdminScope);
    const usePublicFallback = !effectiveAdmin && (isGuest || ticketId.includes('_pub_'));

    if (!usePublicFallback) {
      const res = await triggerCloudSuggestionAiReply(ticketId);
      if (res.ok && res.ticket) {
        setAiReplyingId(null);
        upsertSupportTicketFromServer(res.ticket);
        setTickets((prev) => prev.map((item) => (item.id === res.ticket!.id ? res.ticket! : item)));
        onDataMutated?.();
        return;
      }
      // If cloud route rejected due to auth or missing DB record, try stateless public AI reply
      if (!targetTicket || (res.error && !res.error.includes('تسجيل الدخول') && !res.error.includes('العثور'))) {
        setAiReplyingId(null);
        setActionError(res.error || 'تعذر توليد الرد الآلي بالذكاء الاصطناعي حالياً.');
        return;
      }
    }

    if (!targetTicket) {
      setAiReplyingId(null);
      setActionError('لم يتم العثور على هذا السجل.');
      return;
    }

    const pubRes = await triggerPublicSuggestionAiReply({
      kind: detectSubmissionKind(targetTicket),
      referenceNumber: targetTicket.referenceNumber,
      title: targetTicket.title,
      description: targetTicket.description,
      category: targetTicket.category,
      priority: targetTicket.priority,
      userName: targetTicket.userName,
      department: targetTicket.department,
      followUps: targetTicket.followUps,
      isFollowUp: Array.isArray(targetTicket.followUps) && targetTicket.followUps.length > 0,
    });
    setAiReplyingId(null);

    if (!pubRes.ok || !pubRes.reply) {
      setActionError(pubRes.error || 'تعذر توليد الرد الآلي بالذكاء الاصطناعي حالياً.');
      return;
    }

    const aiTime = pubRes.respondedAt || new Date().toISOString();
    const updatedTicket: SupportTicket = {
      ...targetTicket,
      status: targetTicket.status === 'answered' ? 'answered' : 'resolved_by_ai',
      aiResponse: pubRes.reply,
      aiRespondedAt: aiTime,
      followUps: [
        ...(Array.isArray(targetTicket.followUps) ? targetTicket.followUps : []),
        {
          id: `fu_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          sender: 'ai',
          senderName: 'الرد الآلي بالذكاء الاصطناعي',
          text: pubRes.reply,
          timestamp: aiTime,
        },
      ],
    };

    upsertSupportTicketFromServer(updatedTicket);
    setTickets((prev) => prev.map((item) => (item.id === updatedTicket.id ? updatedTicket : item)));
    onDataMutated?.();
  };

  const handleChangeStatus = async (
    ticketId: string,
    nextStatus: 'pending_review' | 'in_progress' | 'resolved_by_ai' | 'answered' | 'closed'
  ) => {
    setStatusUpdatingId(ticketId);
    setActionError(null);

    const res = await updateCloudSuggestionStatus(ticketId, nextStatus);
    setStatusUpdatingId(null);

    if (!res.ok || !res.ticket) {
      setActionError(res.error || 'تعذر تحديث الحالة حالياً.');
      return;
    }

    upsertSupportTicketFromServer(res.ticket);
    setTickets((prev) => prev.map((item) => (item.id === res.ticket!.id ? res.ticket! : item)));
    onDataMutated?.();
  };

  const handleConfirmDelete = async (ticketId: string) => {
    setDeletingId(ticketId);
    setActionError(null);

    const effectiveAdmin = !isGuest && (isAdmin || serverAdminScope);
    if (effectiveAdmin || (!isGuest && !ticketId.includes('_pub_'))) {
      const res = await deleteCloudSuggestion(ticketId);
      if (!res.ok) {
        setDeletingId(null);
        setActionError(res.error || 'تعذر حذف السجل حالياً.');
        return;
      }
    }

    setDeletingId(null);
    deleteSupportTicket(ticketId, activeUser.id);
    setTickets((prev) => prev.filter((item) => item.id !== ticketId));
    setConfirmDeleteId(null);
    if (expandedId === ticketId) setExpandedId(null);
    onDataMutated?.();
  };

  const handleRateTicket = async (
    ticket: SupportTicket,
    patch: { rating?: number; helpful?: 'helpful' | 'needs_followup' }
  ) => {
    const nextRating = patch.rating ?? ticket.satisfactionRating;
    const nextHelpful = patch.helpful ?? ticket.satisfactionHelpful;
    const nowIso = new Date().toISOString();

    const optimistic: SupportTicket = {
      ...ticket,
      satisfactionRating: nextRating,
      satisfactionHelpful: nextHelpful,
      ratedAt: nowIso,
    };

    upsertSupportTicketFromServer(optimistic);
    setTickets((prev) => prev.map((item) => (item.id === ticket.id ? optimistic : item)));
    setRatingSavedId(ticket.id);
    window.setTimeout(() => {
      setRatingSavedId((curr) => (curr === ticket.id ? null : curr));
    }, 2400);

    if (patch.helpful === 'needs_followup') {
      window.setTimeout(() => {
        const el = replyTextareaRefs.current[ticket.id];
        el?.focus();
        el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    }

    const effectiveAdmin = !isGuest && (isAdmin || serverAdminScope);
    const isPublicTicket = !effectiveAdmin && (isGuest || ticket.id.includes('_pub_'));
    if (isPublicTicket) {
      return;
    }

    setRatingSubmittingId(ticket.id);
    setActionError(null);
    const res = await rateCloudSuggestion(ticket.id, {
      rating: nextRating,
      helpful: nextHelpful,
    });
    setRatingSubmittingId(null);

    if (res.ok && res.ticket) {
      upsertSupportTicketFromServer(res.ticket);
      setTickets((prev) => prev.map((item) => (item.id === res.ticket!.id ? res.ticket! : item)));
      void fetchPublicSuggestionsFaqStats().then((statsRes) => {
        if (statsRes.ok) setFaqStats(statsRes);
      });
    } else if (res.error && !res.error.includes('تسجيل الدخول')) {
      setActionError(res.error);
    }
  };

  const handleAskFromFaq = (faq: SmartFaqItem) => {
    setKind('inquiry');
    setCategory(faq.category);
    setTitle(faq.prefillTitle);
    setFormError(null);
    window.setTimeout(() => {
      titleInputRef.current?.focus();
      titleInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  };

  const effectiveAdmin = !isGuest && (isAdmin || serverAdminScope);

  const sendersList = useMemo<SuggestionSenderSummary[]>(() => {
    if (!effectiveAdmin) return [];
    return buildLocalSendersSummary(tickets);
  }, [effectiveAdmin, tickets]);

  const selectedSender = useMemo(
    () =>
      selectedSenderKey === 'all'
        ? null
        : sendersList.find((s) => s.senderKey === selectedSenderKey) || null,
    [selectedSenderKey, sendersList]
  );

  useEffect(() => {
    if (selectedSenderKey !== 'all' && !sendersList.some((s) => s.senderKey === selectedSenderKey)) {
      setSelectedSenderKey('all');
    }
  }, [selectedSenderKey, sendersList]);

  const stats = useMemo(() => {
    let suggestions = 0;
    let inquiries = 0;
    let pending = 0;
    let answered = 0;
    let ratingSum = 0;
    let ratingCount = 0;
    for (const item of tickets) {
      if (detectSubmissionKind(item) === 'suggestion') suggestions += 1;
      else inquiries += 1;
      const st = normalizeDisplayStatus(item.status);
      if (st === 'pending_review' || st === 'in_progress') pending += 1;
      if (st === 'answered' || st === 'resolved_by_ai') answered += 1;
      if (typeof item.satisfactionRating === 'number' && item.satisfactionRating >= 1) {
        ratingSum += item.satisfactionRating;
        ratingCount += 1;
      }
    }
    const localAvg = ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null;
    const communityAvg =
      faqStats && (faqStats.totalRated || 0) > 0 && (faqStats.averageRating || 0) > 0
        ? faqStats.averageRating!
        : null;
    const staffSenders = sendersList.filter((s) => !s.isGuest).length;
    const guestSenders = sendersList.filter((s) => s.isGuest).length;
    return {
      total: tickets.length,
      uniqueSenders: sendersList.length,
      staffSenders,
      guestSenders,
      suggestions,
      inquiries,
      pending,
      answered,
      averageRating: localAvg ?? communityAvg,
      ratedCount: ratingCount > 0 ? ratingCount : faqStats?.totalRated ?? 0,
    };
  }, [tickets, faqStats, sendersList]);

  const sortedFaqItems = useMemo(() => {
    const counts = faqStats?.categoryCounts || {};
    return [...SMART_FAQ_ITEMS].sort(
      (a, b) => (counts[b.category] || 0) - (counts[a.category] || 0)
    );
  }, [faqStats]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((item) => {
      if (effectiveAdmin && selectedSenderKey !== 'all') {
        if (getTicketSenderKey(item) !== selectedSenderKey) return false;
      }

      const itemKind = detectSubmissionKind(item);
      if (filterKind !== 'all' && itemKind !== filterKind) return false;

      const st = normalizeDisplayStatus(item.status);
      if (filterStatus !== 'all' && st !== filterStatus) return false;

      if (q) {
        const haystack = [
          item.title,
          item.description,
          item.referenceNumber,
          item.userName,
          item.department || '',
          item.workplace || '',
          item.category,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, effectiveAdmin, selectedSenderKey, filterKind, filterStatus, searchQuery]);

  const activeCategories = kind === 'suggestion' ? SUGGESTION_CATEGORIES : INQUIRY_CATEGORIES;
  const visibleSenders = sendersDirectoryExpanded ? sendersList : sendersList.slice(0, 8);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <MessageSquarePlus className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              الاقتراحات والاستفسارات
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {effectiveAdmin
              ? 'صندوق الإدارة الشامل لمتابعة جميع اقتراحات واستفسارات المستخدمين والرد عليها رسمياً.'
              : 'شاركنا مقترحاتك التطويرية أو أرسل استفسارك وتابع الرد الرسمي مباشرة من الإدارة.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isGuest ? (
            <button
              type="button"
              onClick={() => void loadFromCloud(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>تحديث السجل</span>
            </button>
          ) : (
            onOpenLogin && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>تسجيل الدخول</span>
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => {
              titleInputRef.current?.focus();
              titleInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>إرسال جديد</span>
          </button>
        </div>
      </div>

      {/* Quiet Unboxed Summary Strip */}
      <div
        className={`grid grid-cols-2 ${
          effectiveAdmin ? 'sm:grid-cols-3 lg:grid-cols-6' : 'sm:grid-cols-5'
        } border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 dark:divide-slate-800 overflow-hidden`}
      >
        {effectiveAdmin && (
          <div className="px-4 py-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">إجمالي المرسلين</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
                {stats.uniqueSenders}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {stats.staffSenders} موظف · {stats.guestSenders} زائر
              </span>
            </div>
          </div>
        )}
        <div className="px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">إجمالي السجل</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.total}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">الاقتراحات</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {stats.suggestions}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">الاستفسارات</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
            {stats.inquiries}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">بانتظار الرد</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {stats.pending}
          </div>
        </div>
        <div className={`${effectiveAdmin ? '' : 'col-span-2 sm:col-span-1'} px-4 py-3`}>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {stats.averageRating !== null ? 'تم الرد · متوسط الرضا' : 'تم الرد'}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {stats.answered}
            </span>
            {stats.averageRating !== null && (
              <span className="inline-flex items-center gap-0.5 text-xs font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                <span>{stats.averageRating.toFixed(1)}/5</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Admin-Only Interactive Senders Directory */}
      {effectiveAdmin && (
        <section
          aria-label="دليل المرسلين"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                دليل جميع المرسلين
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                ({sendersList.length})
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 hidden sm:inline">
                ·
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
                اضغط على أي اسم لتصفية اقتراحاته واستفساراته فوراً
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {selectedSenderKey !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedSenderKey('all')}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>عرض جميع المرسلين</span>
                </button>
              )}
              {sendersList.length > 8 && (
                <button
                  type="button"
                  onClick={() => setSendersDirectoryExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {sendersDirectoryExpanded
                      ? 'إظهار أقل'
                      : `عرض الكل (+${sendersList.length - 8})`}
                  </span>
                </button>
              )}
            </div>
          </div>

          {isLoading ? (
            <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-14 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 animate-pulse"
                />
              ))}
            </div>
          ) : sendersList.length === 0 ? (
            <div className="px-4 py-5 text-xs text-slate-500 dark:text-slate-400">
              لم يرسل أي موظف أو زائر اقتراحاً أو استفساراً حتى الآن.
            </div>
          ) : (
            <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {visibleSenders.map((sender) => {
                const isSelected = selectedSenderKey === sender.senderKey;
                return (
                  <button
                    key={sender.senderKey}
                    type="button"
                    onClick={() =>
                      setSelectedSenderKey(isSelected ? 'all' : sender.senderKey)
                    }
                    className={`text-right p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <UserIcon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : sender.isGuest
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-indigo-600 dark:text-indigo-400'
                          }`}
                        />
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {sender.name}
                        </span>
                      </span>
                      <span className="text-xs font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {sender.totalCount}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span
                        className={
                          sender.isGuest
                            ? 'font-semibold text-amber-700 dark:text-amber-400'
                            : 'truncate max-w-[140px]'
                        }
                      >
                        {sender.isGuest
                          ? 'زائر · دخول مفتوح'
                          : sender.department || 'موظف مسجل'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {sender.suggestionsCount > 0 && `${sender.suggestionsCount} اقتراح`}
                        {sender.suggestionsCount > 0 && sender.inquiriesCount > 0 && ' / '}
                        {sender.inquiriesCount > 0 && `${sender.inquiriesCount} استفسار`}
                      </span>
                      {sender.pendingCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                            {sender.pendingCount} بانتظار الرد
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Compact Admin Sign-In Prompt for Guest Viewers */}
      {isGuest && onOpenLogin && (
        <div className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <span className="font-bold text-slate-900 dark:text-white">
                لوحة متابعة جميع المرسلين مخصصة لمدير النظام:
              </span>{' '}
              سجّل الدخول بحساب مدير النظام لعرض كل من أرسل اقتراحاً أو استفساراً وإدارة الردود الرسمية وتحديث الحالات.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLogin}
            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>دخول مدير النظام</span>
          </button>
        </div>
      )}

      {/* Main 12-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Submission Composer (5 cols) */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              تقديم اقتراح أو استفسار جديد
            </h3>
            <span className="text-xs text-violet-700 dark:text-violet-400 font-semibold">
              رد آلي فوري مفعل
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isGuest && (
              <div>
                <label
                  htmlFor="suggestion-guest-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  الاسم (اختياري)
                </label>
                <input
                  id="suggestion-guest-name"
                  type="text"
                  maxLength={80}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="اكتب اسمك أو اتركه فارغاً للإرسال كزائر"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            )}
              {/* Segmented Kind Toggle */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  نوع الرسالة
                </label>
                <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => handleChangeKind('suggestion')}
                    className={`flex items-center justify-center gap-1.5 h-9 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      kind === 'suggestion'
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                    <span>اقتراح تطويري</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeKind('inquiry')}
                    className={`flex items-center justify-center gap-1.5 h-9 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      kind === 'inquiry'
                        ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>استفسار</span>
                  </button>
                </div>
              </div>

              {/* Category + Priority Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="suggestion-category"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    التصنيف
                  </label>
                  <select
                    id="suggestion-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as IssueCategory)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  >
                    {activeCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    الأهمية
                  </label>
                  <div className="grid grid-cols-3 p-1 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    {(['low', 'medium', 'high'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setPriority(lvl)}
                        className={`rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          priority === lvl
                            ? lvl === 'high'
                              ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 shadow-xs'
                              : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {PRIORITY_LABELS[lvl]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Title Input */}
              <div>
                <label
                  htmlFor="suggestion-title"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  {kind === 'suggestion' ? 'عنوان الاقتراح' : 'موضوع الاستفسار'}
                </label>
                <input
                  ref={titleInputRef}
                  id="suggestion-title"
                  type="text"
                  maxLength={200}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={
                    kind === 'suggestion'
                      ? 'مثال: إضافة ميزة تصدير كشف البصمة الشهري بصيغة Excel'
                      : 'مثال: استفسار حول آلية احتساب ساعات العمل الإضافي'
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>

              {/* Description Textarea */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="suggestion-description"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    التفاصيل
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                    {description.length}/4000
                  </span>
                </div>
                <textarea
                  id="suggestion-description"
                  rows={5}
                  maxLength={4000}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={
                    kind === 'suggestion'
                      ? 'اشرح الفكرة التطويرية المقترحة والفائدة المتوقعة منها في العمل اليومي...'
                      : 'اكتب تفاصيل استفسارك بوضوح ليتم الرد عليك بأسرع وقت...'
                  }
                  className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-y"
                />
              </div>

              {/* Auto AI Reply Toggle */}
              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoAiReply}
                  onChange={(e) => setAutoAiReply(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
                    <span>تفعيل الرد الآلي الفوري بالذكاء الاصطناعي</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    يصدر رد فوري ذكي فور الإرسال، ويبقى السجل متاحاً أيضاً لمراجعة وتعقيب مدير النظام.
                  </p>
                </div>
              </label>

              {/* Submitter attribution summary */}
              <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>يُرسل باسم:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {isGuest ? guestName.trim() || 'زائر المنظومة' : activeUser.name}
                </span>
                {!isGuest && activeUser.department && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeUser.department}</span>
                  </>
                )}
              </div>

              {formError && (
                <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              {formNotice && (
                <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 text-xs font-medium text-amber-800 dark:text-amber-300 space-y-2">
                  <p>{formNotice.message}</p>
                  {formNotice.ticketId && (
                    <button
                      type="button"
                      disabled={aiReplyingId === formNotice.ticketId}
                      onClick={() => void handleTriggerAiReply(formNotice.ticketId!)}
                      className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {aiReplyingId === formNotice.ticketId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>إعادة توليد الرد الآلي الآن</span>
                    </button>
                  )}
                </div>
              )}

              {formSuccess && (
                <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      {formSuccess.repliedByAi
                        ? `تم استلام ${formSuccess.kind === 'suggestion' ? 'الاقتراح' : 'الاستفسار'} وإصدار الرد الآلي فوراً`
                        : `تم استلام ${formSuccess.kind === 'suggestion' ? 'الاقتراح' : 'الاستفسار'} بنجاح`}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-bold">
                    {formSuccess.referenceNumber}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-10 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {autoAiReply ? 'جاري الإرسال وتوليد الرد الآلي...' : 'جاري الحفظ والإرسال...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{kind === 'suggestion' ? 'إرسال الاقتراح' : 'إرسال الاستفسار'}</span>
                  </>
                )}
              </button>
            </form>
        </section>

        {/* Inbox & Thread List (7 cols) */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {/* Filter Toolbar */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {effectiveAdmin ? 'سجل جميع الاقتراحات والاستفسارات' : 'اقتراحاتي واستفساراتي'}
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  ({filteredTickets.length})
                </span>
              </div>

              {/* Type Filter Segmented Control */}
              <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'suggestion', label: 'الاقتراحات' },
                    { id: 'inquiry', label: 'الاستفسارات' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFilterKind(opt.id)}
                    className={`h-7 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      filterKind === opt.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {/* Live Search */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بالعنوان أو الرقم المرجعي أو اسم المرسل..."
                  className="w-full h-9 pr-9 pl-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>

              {/* Status Filter */}
              <select
                aria-label="تصفية حسب الحالة"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              >
                <option value="all">كل الحالات</option>
                <option value="pending_review">جديد · بانتظار المراجعة</option>
                <option value="in_progress">قيد المتابعة</option>
                <option value="resolved_by_ai">تم الرد آلياً بالذكاء الاصطناعي</option>
                <option value="answered">تم الرد من الإدارة</option>
                <option value="closed">مغلق</option>
              </select>
            </div>

            {effectiveAdmin && selectedSender && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-emerald-900 dark:text-emerald-200">
                  <span>تصفية حسب المرسل:</span>
                  <span className="font-bold">{selectedSender.name}</span>
                  <span aria-hidden="true" className="text-emerald-400 dark:text-emerald-700">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {selectedSender.totalCount}{' '}
                    {selectedSender.totalCount === 1 ? 'سجل' : 'سجلات'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSenderKey('all')}
                  className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 hover:underline font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>إلغاء</span>
                </button>
              </div>
            )}

            {actionError && (
              <div className="p-2.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs font-medium text-rose-700 dark:text-rose-300">
                {actionError}
              </div>
            )}
          </div>

          {/* Content States */}
          {isLoading ? (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="p-4 space-y-2.5 animate-pulse">
                  <div className="flex items-center justify-between gap-4">
                    <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-4 w-20 rounded bg-slate-200 dark:bg-slate-800" />
                  </div>
                  <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800/70" />
                </div>
              ))}
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-3">
              <div className="w-11 h-11 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {tickets.length === 0
                    ? 'لا توجد اقتراحات أو استفسارات مسجلة بعد'
                    : 'لا توجد نتائج مطابقة لخيارات التصفية'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  {tickets.length === 0
                    ? 'ابدأ بإرسال أول اقتراح تطويري أو استفسار من النموذج المجاور وسيصلك الرد الآلي الفوري هنا مباشرة.'
                    : 'جرّب تعديل كلمات البحث أو إعادة تعيين التصفية لعرض السجل بالكامل.'}
                </p>
              </div>
              {tickets.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterKind('all');
                    setFilterStatus('all');
                    setSelectedSenderKey('all');
                    setSearchQuery('');
                  }}
                  className="inline-flex items-center h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  إعادة تعيين التصفية
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredTickets.map((item) => {
                const itemKind = detectSubmissionKind(item);
                const statusKey = normalizeDisplayStatus(item.status);
                const statusMeta = STATUS_META[statusKey];
                const isExpanded = expandedId === item.id;
                const repliesCount =
                  (item.followUps?.length || 0) +
                  (item.aiResponse && (!item.followUps || item.followUps.length === 0) ? 1 : 0);
                const canDelete = effectiveAdmin || item.userId === activeUser.id;
                const replyDraft = replyDrafts[item.id] || '';

                return (
                  <article
                    key={item.id}
                    className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    {/* Summary Row */}
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="w-full text-right p-4 flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 font-bold ${
                              itemKind === 'suggestion'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-sky-700 dark:text-sky-400'
                            }`}
                          >
                            {itemKind === 'suggestion' ? (
                              <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{itemKind === 'suggestion' ? 'اقتراح' : 'استفسار'}</span>
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {item.referenceNumber}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className={`inline-flex items-center gap-1.5 font-semibold ${statusMeta.textClass}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                            <span>{statusMeta.label}</span>
                          </span>
                          {item.priority === 'high' && (
                            <>
                              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                ·
                              </span>
                              <span className="font-semibold text-rose-600 dark:text-rose-400">
                                عاجل
                              </span>
                            </>
                          )}
                        </div>

                        <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {item.title}
                        </h4>

                        {!isExpanded && item.aiResponse && (
                          <p className="text-xs text-violet-700 dark:text-violet-300 bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/70 dark:border-violet-900/50 rounded-md px-2.5 py-1.5 line-clamp-2 leading-relaxed">
                            <span className="font-bold ml-1">الرد الآلي الرسمي:</span>
                            {stripStructuredLabelsForPreview(item.aiResponse)}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          {effectiveAdmin && (
                            <>
                              <span className="inline-flex items-center gap-1 font-bold text-slate-800 dark:text-slate-100">
                                <UserIcon className="w-3 h-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                <span>{item.userName || 'زائر المنظومة'}</span>
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  isTicketFromGuest(item)
                                    ? 'font-semibold text-amber-700 dark:text-amber-400'
                                    : ''
                                }
                              >
                                {isTicketFromGuest(item)
                                  ? 'زائر · دخول مفتوح'
                                  : item.department || 'موظف مسجل'}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{formatArabicDateTime(item.createdAt)}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {repliesCount} {repliesCount === 1 ? 'رد' : 'ردود'}
                          </span>
                        </div>
                      </div>

                      <span className="mt-1 text-slate-400 dark:text-slate-500 shrink-0">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </button>

                    {/* Expanded Details & Thread */}
                    {isExpanded && (
                      <div className="px-4 pb-4 pt-1 space-y-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30">
                        {/* Original Message + Sender Quick Filter (Admin) */}
                        <div className="pt-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              نص {itemKind === 'suggestion' ? 'الاقتراح' : 'الاستفسار'}
                            </div>
                            {effectiveAdmin && (
                              <button
                                type="button"
                                onClick={() => setSelectedSenderKey(getTicketSenderKey(item))}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
                              >
                                <Users className="w-3.5 h-3.5" />
                                <span>عرض جميع رسائل {item.userName || 'هذا المرسل'}</span>
                              </button>
                            )}
                          </div>
                          <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                            {item.description}
                          </p>
                        </div>

                        {/* Admin Status Controls + AI Reply + Delete */}
                        <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-y border-slate-200/80 dark:border-slate-800">
                          {effectiveAdmin ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                                الحالة:
                              </span>
                              {(
                                [
                                  { id: 'pending_review', label: 'جديد' },
                                  { id: 'in_progress', label: 'قيد المتابعة' },
                                  { id: 'resolved_by_ai', label: 'رد آلي' },
                                  { id: 'answered', label: 'رد الإدارة' },
                                  { id: 'closed', label: 'مغلق' },
                                ] as const
                              ).map((st) => (
                                <button
                                  key={st.id}
                                  type="button"
                                  disabled={statusUpdatingId === item.id}
                                  onClick={() => void handleChangeStatus(item.id, st.id)}
                                  className={`h-7 px-2.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                                    statusKey === st.id
                                      ? 'border-emerald-600 bg-emerald-600 text-white'
                                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {st.label}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              الحالة الحالية:{' '}
                              <span className={`font-bold ${statusMeta.textClass}`}>
                                {statusMeta.label}
                              </span>
                            </div>
                          )}

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={aiReplyingId === item.id}
                              onClick={() => void handleTriggerAiReply(item.id)}
                              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-violet-200 dark:border-violet-800/70 bg-violet-50/80 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                            >
                              {aiReplyingId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {aiReplyingId === item.id
                                  ? 'جاري توليد الرد...'
                                  : 'رد آلي بالذكاء الاصطناعي'}
                              </span>
                            </button>

                            {canDelete && (
                              <div className="flex items-center gap-1.5">
                                {confirmDeleteId === item.id ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={deletingId === item.id}
                                      onClick={() => void handleConfirmDelete(item.id)}
                                      className="h-7 px-2.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                                    >
                                      {deletingId === item.id ? 'جاري الحذف...' : 'تأكيد الحذف'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
                                    >
                                      إلغاء
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(item.id)}
                                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>حذف</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Conversation / Replies Thread */}
                        <div className="space-y-2.5">
                          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            الردود والمتابعة
                          </div>

                          {item.aiResponse &&
                            (!item.followUps || item.followUps.length === 0) && (
                              <div className="p-3.5 rounded-lg border border-violet-200 dark:border-violet-900/60 bg-violet-50/70 dark:bg-violet-950/30 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-violet-200/70 dark:border-violet-900/50 text-xs">
                                  <span className="inline-flex items-center gap-1.5 font-bold text-violet-800 dark:text-violet-300">
                                    <Bot className="w-3.5 h-3.5 shrink-0" />
                                    <span>الرد الآلي الرسمي · منظومة إنجاز</span>
                                    <span aria-hidden="true" className="text-violet-300 dark:text-violet-700">
                                      ·
                                    </span>
                                    <span className="font-mono tabular-nums font-semibold">
                                      {item.referenceNumber}
                                    </span>
                                  </span>
                                  <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                                    {formatArabicDateTime(item.aiRespondedAt)}
                                  </span>
                                </div>
                                <StructuredAutoReplyBody text={item.aiResponse} />
                              </div>
                            )}

                          {item.followUps && item.followUps.length > 0 ? (
                            item.followUps.map((fu) => {
                              const isAi = fu.sender === 'ai';
                              const isAdminReply = fu.sender === 'admin';
                              return (
                                <div
                                  key={fu.id}
                                  className={`p-3.5 rounded-lg border space-y-2 ${
                                    isAi
                                      ? 'border-violet-200 dark:border-violet-900/60 bg-violet-50/70 dark:bg-violet-950/30'
                                      : isAdminReply
                                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30'
                                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                                  }`}
                                >
                                  <div
                                    className={`flex flex-wrap items-center justify-between gap-2 text-xs ${
                                      isAi
                                        ? 'pb-2 border-b border-violet-200/70 dark:border-violet-900/50'
                                        : ''
                                    }`}
                                  >
                                    <span
                                      className={`inline-flex items-center gap-1.5 font-bold ${
                                        isAi
                                          ? 'text-violet-800 dark:text-violet-300'
                                          : isAdminReply
                                          ? 'text-emerald-800 dark:text-emerald-300'
                                          : 'text-slate-700 dark:text-slate-200'
                                      }`}
                                    >
                                      {isAi ? (
                                        <Bot className="w-3.5 h-3.5 shrink-0" />
                                      ) : isAdminReply ? (
                                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                      ) : (
                                        <UserIcon className="w-3.5 h-3.5 shrink-0" />
                                      )}
                                      <span>
                                        {isAi
                                          ? 'الرد الآلي الرسمي · منظومة إنجاز'
                                          : isAdminReply
                                          ? fu.senderName
                                            ? `رد الإدارة الرسمي · ${fu.senderName}`
                                            : 'رد الإدارة الرسمي'
                                          : fu.senderName || item.userName}
                                      </span>
                                      {isAi && (
                                        <>
                                          <span
                                            aria-hidden="true"
                                            className="text-violet-300 dark:text-violet-700"
                                          >
                                            ·
                                          </span>
                                          <span className="font-mono tabular-nums font-semibold">
                                            {item.referenceNumber}
                                          </span>
                                        </>
                                      )}
                                    </span>
                                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                                      {formatArabicDateTime(fu.timestamp)}
                                    </span>
                                  </div>
                                  {isAi ? (
                                    <StructuredAutoReplyBody text={fu.text} />
                                  ) : (
                                    <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                                      {fu.text}
                                    </p>
                                  )}
                                </div>
                              );
                            })
                          ) : !item.aiResponse ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400 py-1">
                              لم يتم إضافة رد حتى الآن.
                            </p>
                          ) : null}

                          {/* Satisfaction Rating Bar (visible once AI or Admin reply exists) */}
                          {(Boolean(item.aiResponse) ||
                            (item.followUps || []).some(
                              (fu) => fu.sender === 'ai' || fu.sender === 'admin'
                            )) && (
                            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                  تقييمك للرد:
                                </span>
                                <div
                                  className="inline-flex items-center gap-0.5"
                                  role="group"
                                  aria-label="تقييم جودة الرد من 1 إلى 5 نجوم"
                                >
                                  {[1, 2, 3, 4, 5].map((starVal) => {
                                    const filled = (item.satisfactionRating || 0) >= starVal;
                                    return (
                                      <button
                                        key={starVal}
                                        type="button"
                                        disabled={ratingSubmittingId === item.id}
                                        onClick={() =>
                                          void handleRateTicket(item, { rating: starVal })
                                        }
                                        aria-label={`تقييم ${starVal} من 5`}
                                        className="p-0.5 rounded hover:scale-110 transition-transform cursor-pointer disabled:opacity-50"
                                      >
                                        <Star
                                          className={`w-4 h-4 ${
                                            filled
                                              ? 'fill-amber-400 text-amber-500'
                                              : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                                          }`}
                                        />
                                      </button>
                                    );
                                  })}
                                </div>
                                {item.satisfactionRating && (
                                  <span className="text-[11px] font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400">
                                    {item.satisfactionRating}/5
                                  </span>
                                )}
                                {ratingSavedId === item.id && (
                                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                    تم حفظ تقييمك
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={ratingSubmittingId === item.id}
                                  onClick={() =>
                                    void handleRateTicket(item, { helpful: 'helpful' })
                                  }
                                  className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                                    item.satisfactionHelpful === 'helpful'
                                      ? 'border-emerald-600 bg-emerald-600 text-white'
                                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-emerald-300 dark:hover:border-emerald-700'
                                  }`}
                                >
                                  <ThumbsUp className="w-3 h-3" />
                                  <span>مفيد</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={ratingSubmittingId === item.id}
                                  onClick={() =>
                                    void handleRateTicket(item, { helpful: 'needs_followup' })
                                  }
                                  className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                                    item.satisfactionHelpful === 'needs_followup'
                                      ? 'border-amber-600 bg-amber-600 text-white'
                                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-amber-300 dark:hover:border-amber-700'
                                  }`}
                                >
                                  <ThumbsDown className="w-3 h-3" />
                                  <span>يحتاج متابعة</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Reply Input */}
                          <div className="pt-1 flex flex-col sm:flex-row gap-2">
                            <textarea
                              ref={(el) => {
                                replyTextareaRefs.current[item.id] = el;
                              }}
                              rows={2}
                              value={replyDraft}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              placeholder={
                                effectiveAdmin
                                  ? 'اكتب الرد الرسمي هنا وسيصل مباشرة للمستخدم...'
                                  : 'أضف متابعة أو استفساراً إضافياً وسيصلك الرد الآلي فوراً...'
                              }
                              className="flex-1 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-none"
                            />
                            <button
                              type="button"
                              disabled={
                                replySubmittingId === item.id || replyDraft.trim().length < 2
                              }
                              onClick={() => void handleSendReply(item)}
                              className="h-10 sm:h-auto sm:self-end px-4 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {replySubmittingId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {replySubmittingId === item.id && !effectiveAdmin
                                  ? 'جاري الرد الآلي...'
                                  : effectiveAdmin
                                  ? 'إرسال الرد الرسمي'
                                  : 'إرسال المتابعة'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Smart FAQ Accordion Section */}
      <section
        aria-label="الأسئلة الأكثر شيوعاً"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              الأسئلة الأكثر شيوعاً في منظومة إنجاز
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>إجابات فورية قبل إرسال استفسار جديد</span>
            {faqStats && (faqStats.totalRated || 0) > 0 && (faqStats.averageRating || 0) > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                  <span>
                    رضا المستفيدين {faqStats.averageRating!.toFixed(1)}/5 ({faqStats.totalRated})
                  </span>
                </span>
              </>
            )}
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {sortedFaqItems.map((faq) => {
            const isOpen = openFaqId === faq.id;
            const topicCount = faqStats?.categoryCounts?.[faq.category] || 0;
            return (
              <div key={faq.id}>
                <button
                  type="button"
                  onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-3.5 text-right flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {faq.question}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{faq.category}</span>
                      {topicCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {topicCount} استفسار مسجّل ضمن التصنيف
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <span className="text-slate-400 dark:text-slate-500 shrink-0">
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-5 pb-4 pt-1 bg-slate-50/50 dark:bg-slate-950/30 space-y-3">
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {faq.answer}
                    </p>
                    <div>
                      <button
                        type="button"
                        onClick={() => handleAskFromFaq(faq)}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 hover:border-emerald-300 dark:hover:border-emerald-700 text-xs font-semibold text-emerald-700 dark:text-emerald-400 transition-colors cursor-pointer"
                      >
                        <ArrowUpLeft className="w-3.5 h-3.5" />
                        <span>اسأل حول هذا الموضوع</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
