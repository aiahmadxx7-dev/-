/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ReducedHoursPlacement,
  ReducedHoursReason,
  SchoolStageType,
  UserProfile,
} from '../types.ts';
import {
  Briefcase,
  ExternalLink,
  School,
  Award,
  FileText,
  ShieldCheck,
  Calculator,
  Clock,
  Printer,
  Copy,
  Check,
  Search,
  Building2,
  FileCheck2,
  PhoneCall,
  MapPin,
  Fingerprint,
  Scale,
  Bot,
  Building,
  Stethoscope,
  Trash2,
  X,
  ClipboardList,
  Plus,
  Globe,
  ChevronLeft,
} from 'lucide-react';
import { isUserAdmin } from '../utils/storage.ts';
import {
  REDUCED_HOURS_REASONS,
  calculateStageReducedScheduleAndAbsence,
} from '../utils/flexibleWorkHours.ts';
import { escapeHtml } from '../utils/printAndPdfHelper.ts';
import {
  CAPITAL_DISTRICT_FLOORS,
  normalizeDirectoryArabic,
} from '../data/capitalDistrictDirectory.ts';
import { CapitalDistrictSharqCard } from './CapitalDistrictSharqCard.tsx';
import { CapitalDistrictDepartmentsDirectory } from './CapitalDistrictDepartmentsDirectory.tsx';
import { MoeAppServicesCard } from './MoeAppServicesCard.tsx';

interface ServicesViewProps {
  activeUser: UserProfile;
  users?: UserProfile[];
  onOpenSchoolsDirectory: () => void;
  onOpenCertificate: () => void;
  onOpenBackup: () => void;
  onNavigateCirculars: () => void;
  onNavigateTasks: () => void;
  onOpenAppIcon?: () => void;
  onOpenUserSwitcher?: () => void;
  onOpenPresenceModal?: () => void;
  onOpenCopyright?: () => void;
  onOpenAiSupport?: () => void;
  onOpenSchoolsDbModal?: () => void;
  onNavigateExcellentWorkDays?: () => void;
}

type ServiceTab =
  | 'all'
  | 'departments'
  | 'forms'
  | 'tools'
  | 'moe_app'
  | 'gov'
  | 'capital'
  | 'contacts';

type ServiceRequestType =
  | 'morning_leave'
  | 'afternoon_leave'
  | 'regular_vacation'
  | 'sick_leave'
  | 'medical_council'
  | 'maternity_leave'
  | 'motherhood_leave'
  | 'emergency_leave'
  | 'bereavement_leave'
  | 'companion_leave'
  | 'special_leave'
  | 'reduced_hours_request'
  | 'return_to_work'
  | 'official_duty';

type LeaveFormGroup = 'all' | 'attendance' | 'medical' | 'family' | 'admin';

interface RequestTypeDef {
  id: ServiceRequestType;
  label: string;
  shortDesc: string;
  group: Exclude<LeaveFormGroup, 'all'>;
  groupLabel: string;
  mode: 'hours' | 'days' | 'single_date';
  defaultReason: string;
  docHeading: string;
}

const LEAVE_FORM_GROUPS: Array<{ id: LeaveFormGroup; label: string }> = [
  { id: 'all', label: 'الكل (14)' },
  { id: 'attendance', label: 'الاستئذان والدوام' },
  { id: 'medical', label: 'المرضية والطبية' },
  { id: 'family', label: 'الإجازات والعائلية' },
  { id: 'admin', label: 'الإدارية والتكليف' },
];

const SERVICE_REQUEST_TYPES: RequestTypeDef[] = [
  {
    id: 'morning_leave',
    label: 'استئذان صباحي (تأخير)',
    shortDesc: 'طلب تأخير صباحي بساعات محددة وفق لائحة الاستئذان',
    group: 'attendance',
    groupLabel: 'استئذان ودوام',
    mode: 'hours',
    defaultReason: 'مراجعة جهة رسمية / ظرف شخصي صباحي',
    docHeading: 'استمارة استئذان رسمي (تأخير صباحي)',
  },
  {
    id: 'afternoon_leave',
    label: 'استئذان مسائي (خروج مبكر)',
    shortDesc: 'طلب انصراف مبكر قبل نهاية الدوام الرسمي',
    group: 'attendance',
    groupLabel: 'استئذان ودوام',
    mode: 'hours',
    defaultReason: 'موعد طبي / ظرف عائلي',
    docHeading: 'استمارة استئذان رسمي (خروج مبكر)',
  },
  {
    id: 'reduced_hours_request',
    label: 'طلب تخفيف ساعات العمل',
    shortDesc: 'رضاعة، قرار مجلس طبي، ذوي إعاقة، أو رعاية معاق',
    group: 'attendance',
    groupLabel: 'استئذان ودوام',
    mode: 'single_date',
    defaultReason: 'طلب تطبيق تخفيف ساعات العمل حسب القرار المعتمد',
    docHeading: 'طلب اعتماد تخفيف ساعات العمل',
  },
  {
    id: 'sick_leave',
    label: 'إشعار إجازة مرضية',
    shortDesc: 'توثيق وإشعار بالإجازة المرضية المعتمدة من وزارة الصحة',
    group: 'medical',
    groupLabel: 'طبية ومجلس طبي',
    mode: 'days',
    defaultReason: 'مراجعة صحية وإجازة مرضية معتمدة',
    docHeading: 'إشعار إجازة مرضية معتمدة',
  },
  {
    id: 'medical_council',
    label: 'إحالة وطلب المجلس الطبي',
    shortDesc: 'طلب تحويل وعرض على اللجنة الطبية العامة / التخصصية',
    group: 'medical',
    groupLabel: 'طبية ومجلس طبي',
    mode: 'days',
    defaultReason: 'عرض الحالة الصحية على المجلس الطبي العام',
    docHeading: 'نموذج إحالة إلى المجلس الطبي العام',
  },
  {
    id: 'maternity_leave',
    label: 'طلب إجازة وضع',
    shortDesc: 'تقديم إجازة وضع رسمية مرفقة بالتقرير الطبي المعتمد',
    group: 'medical',
    groupLabel: 'طبية ومجلس طبي',
    mode: 'days',
    defaultReason: 'إجازة وضع وفق اللوائح المعتمدة بديوان الخدمة المدنية',
    docHeading: 'نموذج طلب إجازة وضع',
  },
  {
    id: 'regular_vacation',
    label: 'طلب إجازة دورية',
    shortDesc: 'نموذج طلب إجازة دورية اعتيادية من الرصيد السنوي',
    group: 'family',
    groupLabel: 'إجازات وعائلية',
    mode: 'days',
    defaultReason: 'إجازة دورية اعتيادية من الرصيد المستحق',
    docHeading: 'طلب إجازة دورية اعتيادية',
  },
  {
    id: 'motherhood_leave',
    label: 'إجازة رعاية أمومة (براتب / نصف)',
    shortDesc: 'طلب إجازة رعاية أمومة عقب انتهاء إجازة الوضع',
    group: 'family',
    groupLabel: 'إجازات وعائلية',
    mode: 'days',
    defaultReason: 'رعاية المولود وفق ضوابط إجازة الأمومة',
    docHeading: 'طلب إجازة رعاية أمومة',
  },
  {
    id: 'emergency_leave',
    label: 'طلب إجازة طارئة',
    shortDesc: 'إخطار وطلب إجازة طارئة لظرف مفاجئ',
    group: 'family',
    groupLabel: 'إجازات وعائلية',
    mode: 'days',
    defaultReason: 'ظرف عائلي طارئ غير متوقع',
    docHeading: 'نموذج طلب إجازة طارئة',
  },
  {
    id: 'bereavement_leave',
    label: 'طلب إجازة تعزية',
    shortDesc: 'إجازة تعزية للوفاة وفق الدرجة القانونية المعتمدة',
    group: 'family',
    groupLabel: 'إجازات وعائلية',
    mode: 'days',
    defaultReason: 'إجازة تعزية للوفاة وفق النظام المعتمد',
    docHeading: 'نموذج طلب إجازة تعزية',
  },
  {
    id: 'companion_leave',
    label: 'إجازة مرافق مريض / معاق / زوج',
    shortDesc: 'طلب مرافقة مريض أو ذي إعاقة أو مرافقة زوج/زوجة',
    group: 'family',
    groupLabel: 'إجازات وعائلية',
    mode: 'days',
    defaultReason: 'مرافقة مريض / ذي إعاقة وفق التقارير المعتمدة',
    docHeading: 'طلب إجازة مرافقة مريض / معاق / زوج',
  },
  {
    id: 'special_leave',
    label: 'إجازة خاصة / أسرة بدون راتب',
    shortDesc: 'طلب إجازة خاصة أو رعاية أسرة بدون راتب',
    group: 'family',
    groupLabel: 'إجازات وعائلية',
    mode: 'days',
    defaultReason: 'طلب إجازة خاصة وفق الأنظمة الإدارية',
    docHeading: 'نموذج طلب إجازة خاصة',
  },
  {
    id: 'return_to_work',
    label: 'إقرار مباشرة عمل عقب إجازة',
    shortDesc: 'تثبيت تاريخ المباشرة الفعلية بعد انتهاء الإجازة',
    group: 'admin',
    groupLabel: 'إدارية وتكليف',
    mode: 'single_date',
    defaultReason: 'مباشرة العمل الفعلي بعد انتهاء مدة الإجازة',
    docHeading: 'نموذج مباشرة عمل عقب إجازة',
  },
  {
    id: 'official_duty',
    label: 'مهمة عمل وتكليف وزاري',
    shortDesc: 'تكليف رسمي أو حضور اجتماع أو دورة خارج مقر العمل',
    group: 'admin',
    groupLabel: 'إدارية وتكليف',
    mode: 'days',
    defaultReason: 'أداء مهمة عمل وتكليف وزاري معتمد',
    docHeading: 'نموذج تكليف بمهمة عمل رسمية',
  },
];

interface RequestFormData {
  type: ServiceRequestType;
  date: string;
  fromTime: string;
  toTime: string;
  daysCount: number;
  reason: string;
  supervisorName: string;
}

interface SavedServiceRequest {
  id: string;
  createdAt: string;
  data: RequestFormData;
}

function sanitizeSavedRequests(raw: unknown): SavedServiceRequest[] {
  if (!Array.isArray(raw)) return [];
  const validList: SavedServiceRequest[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<SavedServiceRequest>;
    if (
      typeof candidate.id !== 'string' ||
      !candidate.id ||
      !candidate.data ||
      typeof candidate.data !== 'object'
    ) {
      continue;
    }
    const rawData = candidate.data as Partial<RequestFormData>;
    const meta = getRequestTypeMeta(rawData.type);
    validList.push({
      id: candidate.id,
      createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : '',
      data: {
        type: meta.id,
        date: typeof rawData.date === 'string' ? rawData.date : '',
        fromTime: typeof rawData.fromTime === 'string' ? rawData.fromTime : '08:00',
        toTime: typeof rawData.toTime === 'string' ? rawData.toTime : '10:00',
        daysCount: Number.isFinite(Number(rawData.daysCount))
          ? Math.max(1, Number(rawData.daysCount))
          : 1,
        reason: typeof rawData.reason === 'string' ? rawData.reason : meta.defaultReason,
        supervisorName:
          typeof rawData.supervisorName === 'string'
            ? rawData.supervisorName
            : 'مدير الإدارة / الرئيس المباشر',
      },
    });
  }
  return validList;
}

function copyTextSafely(text: string): void {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => undefined);
    }
  } catch {
    // Ignore clipboard restrictions in embedded webviews
  }
}

function getRequestTypeMeta(type?: ServiceRequestType | string): RequestTypeDef {
  return (
    SERVICE_REQUEST_TYPES.find((t) => t.id === type) || SERVICE_REQUEST_TYPES[0]
  );
}

function printOfficialRequestA4(
  req: SavedServiceRequest,
  activeUser: UserProfile
): void {
  const meta = getRequestTypeMeta(req.data.type);
  const durationText =
    meta.mode === 'hours'
      ? `من ${req.data.fromTime} إلى ${req.data.toTime}`
      : meta.mode === 'days'
      ? `${req.data.daysCount} ${req.data.daysCount === 1 ? 'يوم' : 'أيام'}`
      : `اعتباراً من تاريخ ${req.data.date}`;

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(meta.docHeading)} — ${escapeHtml(req.id)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    body {
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
      direction: rtl;
      color: #0f172a;
      background: #fff;
      margin: 0;
      padding: 12px;
      line-height: 1.6;
    }
    .sheet {
      border: 2px solid #047857;
      border-radius: 10px;
      padding: 20px 24px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #cbd5e1;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .banner {
      background: #064e3b;
      color: #fff;
      text-align: center;
      padding: 10px;
      border-radius: 8px;
      margin-bottom: 18px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px 18px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 14px;
      margin-bottom: 16px;
      font-size: 13px;
    }
    .label { color: #475569; font-weight: 700; font-size: 11px; display: block; }
    .val { color: #0f172a; font-weight: 800; }
    .reason-box {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-radius: 8px;
      padding: 12px 14px;
      margin-bottom: 28px;
      font-size: 13px;
    }
    .sigs {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 24px;
      border-top: 1px dashed #94a3b8;
      padding-top: 18px;
      text-align: center;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div style="font-weight:900;font-size:14px;color:#064e3b;">العاصمة</div>
        <div style="font-weight:800;font-size:13px;">منظومة إنجاز</div>
        <div style="font-size:11px;color:#475569;">${escapeHtml(activeUser?.zone || 'منطقة العاصمة التعليمية')}</div>
        <div style="font-size:11px;color:#64748b;">${escapeHtml(activeUser?.department || activeUser?.workplace || 'قسم الإجازات والدوام')}</div>
      </div>
      <div style="text-align:left;font-family:monospace;font-size:11px;color:#334155;">
        <div>No: ${escapeHtml(req.id)}</div>
        <div>${escapeHtml(req.createdAt)}</div>
      </div>
    </div>

    <div class="banner">
      <div style="font-size:16px;font-weight:900;">${escapeHtml(meta.docHeading)}</div>
      <div style="font-size:11px;opacity:0.9;">نموذج رسمي معتمد — منظومة إنجاز وشؤون الموظفين</div>
    </div>

    <div class="grid">
      <div><span class="label">اسم الموظف</span><span class="val">${escapeHtml(activeUser?.name || 'مستخدم')}</span></div>
      <div><span class="label">الرقم المدني</span><span class="val" style="font-family:monospace;">${escapeHtml(activeUser?.civilId || activeUser?.employeeNumber || '')}</span></div>
      <div><span class="label">المسمى الوظيفي</span><span class="val">${escapeHtml(activeUser?.jobTitle || activeUser?.title || '')}</span></div>
      <div><span class="label">تاريخ الطلب / البدء</span><span class="val" style="font-family:monospace;">${escapeHtml(req.data.date)}</span></div>
      <div><span class="label">المدة / التوقيت</span><span class="val">${escapeHtml(durationText)}</span></div>
      <div><span class="label">موجه إلى</span><span class="val">${escapeHtml(req.data.supervisorName)}</span></div>
    </div>

    <div class="reason-box">
      <span class="label" style="color:#065f46;">بيان السبب والمبررات</span>
      <div style="margin-top:4px;font-weight:600;">${escapeHtml(req.data.reason)}</div>
    </div>

    <div class="sigs">
      <div>
        <div style="font-weight:800;">توقيع مقدم الطلب</div>
        <div style="margin-top:24px;font-weight:700;">${escapeHtml(activeUser?.name || 'مستخدم')}</div>
      </div>
      <div>
        <div style="font-weight:800;">اعتماد المسؤول المباشر / رئيس القسم</div>
        <div style="margin-top:24px;color:#047857;font-weight:700;">${escapeHtml(req.data.supervisorName)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;

  let iframe = document.getElementById(
    'service-request-print-iframe'
  ) as HTMLIFrameElement | null;
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.id = 'service-request-print-iframe';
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
    }, 250);
  }
}

export const ServicesView: React.FC<ServicesViewProps> = ({
  activeUser,
  users = [],
  onOpenSchoolsDirectory,
  onOpenCertificate,
  onOpenBackup,
  onNavigateCirculars,
  onOpenAppIcon,
  onOpenUserSwitcher,
  onOpenPresenceModal,
  onOpenCopyright,
  onOpenAiSupport,
  onOpenSchoolsDbModal,
  onNavigateExcellentWorkDays,
}) => {
  const [activeFilter, setActiveFilter] = useState<ServiceTab>('all');
  const [leaveGroupFilter, setLeaveGroupFilter] = useState<LeaveFormGroup>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  const safeUserId = activeUser?.id || 'guest';
  const requestsStorageKey = `injaz_service_requests_${safeUserId}`;

  const [savedRequests, setSavedRequests] = useState<SavedServiceRequest[]>(() => {
    try {
      const raw = localStorage.getItem(requestsStorageKey);
      if (raw) {
        return sanitizeSavedRequests(JSON.parse(raw));
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(requestsStorageKey);
      if (raw) {
        setSavedRequests(sanitizeSavedRequests(JSON.parse(raw)));
        return;
      }
      setSavedRequests([]);
    } catch {
      setSavedRequests([]);
    }
  }, [requestsStorageKey]);

  const persistRequests = (next: SavedServiceRequest[]) => {
    setSavedRequests(next);
    try {
      localStorage.setItem(requestsStorageKey, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  // Leave & Permission Form Generator state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [formData, setFormData] = useState<RequestFormData>({
    type: 'morning_leave',
    date: new Date().toISOString().split('T')[0],
    fromTime: '08:00',
    toTime: '10:00',
    daysCount: 1,
    reason: SERVICE_REQUEST_TYPES[0].defaultReason,
    supervisorName: 'مدير الإدارة / الرئيس المباشر',
  });
  const [generatedForm, setGeneratedForm] = useState<SavedServiceRequest | null>(
    null
  );
  const [isCopiedSummary, setIsCopiedSummary] = useState(false);

  // Calculators state
  const [usedPermissionHours, setUsedPermissionHours] = useState<number>(3);
  const [teacherStage, setTeacherStage] = useState<SchoolStageType>('متوسط');
  const [teacherWeeklyClasses, setTeacherWeeklyClasses] = useState<number>(14);
  const [flexReason, setFlexReason] = useState<ReducedHoursReason>('none');
  const [flexPlacement, setFlexPlacement] =
    useState<ReducedHoursPlacement>('start');

  const maxMonthlyPermissionHours = 12;
  const remainingHours = Math.max(0, maxMonthlyPermissionHours - usedPermissionHours);

  const stageQuotas: Record<SchoolStageType, { title: string; quota: number }> = {
    'رياض أطفال': { title: 'رياض الأطفال', quota: 20 },
    'ابتدائي': { title: 'المرحلة الابتدائية', quota: 16 },
    'متوسط': { title: 'المرحلة المتوسطة', quota: 14 },
    'ثانوي': { title: 'المرحلة الثانوية', quota: 12 },
  };

  const flexResult = useMemo(
    () =>
      calculateStageReducedScheduleAndAbsence({
        stage: teacherStage,
        reductionMinutes: flexReason === 'none' ? 0 : 120,
        placement: flexPlacement,
        reason: flexReason,
      }),
    [teacherStage, flexReason, flexPlacement]
  );

  const openGeneratorWithType = (type: ServiceRequestType) => {
    const def = getRequestTypeMeta(type);
    setGeneratedForm(null);
    setFormData((prev) => ({
      ...prev,
      type,
      reason: def.defaultReason,
    }));
    setIsFormModalOpen(true);
  };

  const copyToClipboard = (text: string, id: string) => {
    copyTextSafely(text);
    setCopiedLink(id);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  const handleGenerateOfficialRequest = (e: React.FormEvent) => {
    e.preventDefault();
    let createdDateLabel = new Date().toISOString().split('T')[0];
    try {
      createdDateLabel = new Date().toLocaleDateString('ar-KW', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      // Fallback to ISO date on restricted WebViews
    }
    const newForm: SavedServiceRequest = {
      id: `REQ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: createdDateLabel,
      data: { ...formData },
    };
    setGeneratedForm(newForm);
    persistRequests([newForm, ...savedRequests].slice(0, 12));
  };

  const handleCopyRequestDetails = (target?: SavedServiceRequest | null) => {
    const req = target || generatedForm;
    if (!req) return;
    const meta = getRequestTypeMeta(req.data.type);
    const durationText =
      meta.mode === 'hours'
        ? `من ${req.data.fromTime} إلى ${req.data.toTime}`
        : meta.mode === 'days'
        ? `${req.data.daysCount} ${req.data.daysCount === 1 ? 'يوم' : 'أيام'}`
        : `اعتباراً من ${req.data.date}`;

    const text =
      `*طلب معاملة رسمية - منظومة إنجاز*\n` +
      `▪ رقم الطلب: ${req.id}\n` +
      `▪ نوع الطلب: ${meta.label}\n` +
      `▪ الموظف: ${activeUser?.name || 'مستخدم'}\n` +
      `▪ الرقم المدني: ${activeUser?.civilId || activeUser?.employeeNumber || ''}\n` +
      `▪ المسمى الوظيفي: ${activeUser?.jobTitle || ''}\n` +
      `▪ جهة العمل: ${activeUser?.department || ''}\n` +
      `▪ التاريخ: ${req.data.date}\n` +
      `▪ المدة / التوقيت: ${durationText}\n` +
      `▪ سبب الطلب: ${req.data.reason}\n` +
      `▪ موجه إلى: ${req.data.supervisorName}\n` +
      `تم الإصدار عبر منصة إنجاز - العاصمة الكويت`;

    copyTextSafely(text);
    setIsCopiedSummary(true);
    setTimeout(() => setIsCopiedSummary(false), 2500);
  };

  // Government & Ministry Portals Data
  const govPortals = [
    {
      id: 'sahel',
      title: 'تطبيق سهل الحكومي',
      desc: 'البوابة الحكومية الموحدة للخدمات والمعاملات الرسمية بالعاصمة.',
      badge: 'المنصة الوطنية',
      url: 'https://sahel.gov.kw',
    },
    {
      id: 'csc',
      title: 'ديوان الخدمة المدنية (CSC)',
      desc: 'النظم المتكاملة، كشف الراتب، رصيد الإجازات الدورية، والبصمة وتقييم الكفاءة.',
      badge: 'الخدمة المدنية',
      url: 'https://portal.csc.gov.kw',
    },
    {
      id: 'moe',
      title: 'بوابة العاصمة الرسمية',
      desc: 'البريد الوزاري، سجل المعلم، الخدمات الطلابية، والتعاميم والقرارات الإدارية.',
      badge: 'العاصمة',
      url: 'https://moe.edu.kw',
    },
    {
      id: 'meta',
      title: 'منصة متى وهويتي لحجز المواعيد',
      desc: 'حجز مواعيد مراجعة ديوان الوزارة والمناطق التعليمية والمصادقة عبر هويتي.',
      badge: 'حجز المواعيد',
      url: 'https://meta.e.gov.kw',
    },
    {
      id: 'moh',
      title: 'وزارة الصحة (الإجازات المرضية)',
      desc: 'الاستعلام عن الإجازات المرضية الإلكترونية والربط مع اللجان والمجلس الطبي.',
      badge: 'المرضيات والمجلس الطبي',
      url: 'https://www.moh.gov.kw',
    },
    {
      id: 'paci',
      title: 'الهيئة العامة للمعلومات المدنية',
      desc: 'إصدار وتجديد البطاقة المدنية والتحقق من العنوان والبيانات الرسمية.',
      badge: 'المدنية PACI',
      url: 'https://paci.gov.kw',
    },
    {
      id: 'pifss',
      title: 'المؤسسة العامة للتأمينات الاجتماعية',
      desc: 'الاستعلام عن مدد الاشتراك، شهادات الراتب، وحساب مكافأة نهاية الخدمة.',
      badge: 'التأمينات',
      url: 'https://pifss.gov.kw',
    },
  ];

  const educationalDistrictsContacts = [
    {
      name: 'منطقة العاصمة التعليمية (المقر الإداري - شرق)',
      phone: '22401234',
      address: 'شرق - شارع الشهداء / مجمع الوزارات',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=منطقة+العاصمة+التعليمية+الكويت+شرق',
      isCapitalSharq: true,
    },
    {
      name: 'منطقة العاصمة التعليمية (مبنى الخالدية)',
      phone: '25712345',
      address: 'الخالدية - قطعة 1',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=منطقة+العاصمة+التعليمية+الخالدية',
    },
    {
      name: 'منطقة حولي التعليمية',
      phone: '25324000',
      address: 'السالمية - شارع قطر',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=منطقة+حولي+التعليمية',
    },
    {
      name: 'منطقة الفروانية التعليمية',
      phone: '24715500',
      address: 'العارضية - المنطقة الإدارية',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=منطقة+الفروانية+التعليمية',
    },
    {
      name: 'منطقة الأحمدي التعليمية',
      phone: '23986000',
      address: 'المنقف - قطعة 4',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=منطقة+الأحمدي+التعليمية',
    },
    {
      name: 'منطقة الجهراء التعليمية',
      phone: '24567000',
      address: 'الجهراء - مجمع الوزارات',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=منطقة+الجهراء+التعليمية',
    },
    {
      name: 'منطقة مبارك الكبير التعليمية',
      phone: '25413000',
      address: 'القصور - قطعة 2',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=منطقة+مبارك+الكبير+التعليمية',
    },
    {
      name: 'إدارة التعليم الخاص والنوعي',
      phone: '22658000',
      address: 'حولي - شارع بيروت',
      mapsUrl:
        'https://www.google.com/maps/search/?api=1&query=إدارة+التعليم+الخاص+حولي',
    },
  ];

  // Unified Tools Cards for clean search & concise rendering
  const quickTools = [
    {
      id: 'capital_departments',
      title: 'دليل أقسام منطقة العاصمة التعليمية',
      desc: 'توزيع جميع الأقسام والمراقبات والإدارات حسب الأدوار (G إلى 14) مع البحث السريع والطباعة.',
      actionLabel: 'عرض الدليل',
      icon: Building2,
      onClick: () => setActiveFilter('departments'),
    },
    {
      id: 'leave_form',
      title: 'نماذج وطلبات الإجازات والاستئذان',
      desc: 'إصدار وحفظ وطباعة 14 نموذجاً معتمداً (استئذان، مرضية، مجلس طبي، وضع، أمومة، مباشرة عمل).',
      actionLabel: 'إنشاء نموذج',
      icon: FileCheck2,
      onClick: () => openGeneratorWithType('morning_leave'),
    },
    {
      id: 'presence',
      title: 'بصمة الحضور والانصراف والدوام الرسمي',
      desc: 'تسجيل بصمة الحضور الصباحي والانصراف والتحقق من السماح المرن وموعد الخروج.',
      actionLabel: 'فتح البصمة',
      icon: Fingerprint,
      onClick: onOpenPresenceModal,
    },
    {
      id: 'excellent_days',
      title: 'الأيام الفعلية للأعمال الممتازة',
      desc: 'جدول الأيام المعتمدة (128 · 131 · 141 · 144 يوماً) وحاسبة خصم الغياب.',
      actionLabel: 'فتح الحاسبة',
      icon: Scale,
      onClick: onNavigateExcellentWorkDays,
    },
    {
      id: 'schools_dir',
      title: 'دليل مدارس ومناطق الكويت',
      desc: 'استعراض مدارس التعليم العام ورياض الأطفال حسب المنطقة والمرحلة.',
      actionLabel: 'فتح الدليل',
      icon: School,
      onClick: onOpenSchoolsDirectory,
    },
    ...(onOpenSchoolsDbModal
      ? [
          {
            id: 'schools_db',
            title: 'أرقام القواعد المدرسية (DB_No)',
            desc: 'بحث سريع برقم القاعدة أو اسم المدرسة ونسخ الرقم المعتمد بنقرة واحدة.',
            actionLabel: 'بحث بالأرقام',
            icon: Building,
            onClick: onOpenSchoolsDbModal,
          },
        ]
      : []),
    {
      id: 'certificate',
      title: 'شهادة إثبات إنجاز مهني',
      desc: 'إصدار وطباعة شهادة إنجاز معتمدة برقم تسلسلي وختم رسمي.',
      actionLabel: 'إصدار الشهادة',
      icon: Award,
      onClick: onOpenCertificate,
    },
    {
      id: 'backup',
      title: 'النسخ الاحتياطي والذاكرة',
      desc: 'حفظ وتصدير واسترجاع بيانات الموظف والمعاملات بأمان.',
      actionLabel: 'إدارة النسخ',
      icon: ShieldCheck,
      onClick: onOpenBackup,
    },
    ...(onOpenAiSupport
      ? [
          {
            id: 'ai_support',
            title: 'المساعد الذكي والمذكرات الرسمية',
            desc: 'صياغة المذكرات الرسمية والاستعلام السريع عن أنظمة الدوام واللوائح.',
            actionLabel: 'فتح المساعد',
            icon: Bot,
            onClick: onOpenAiSupport,
          },
        ]
      : []),
    ...(onOpenCopyright
      ? [
          {
            id: 'copyright',
            title: 'وثيقة حفظ حقوق الملكية الفكرية',
            desc: 'بيان التوثيق وحفظ حقوق النشر والتطوير وفق القانون رقم (75/2019).',
            actionLabel: 'عرض الوثيقة',
            icon: FileText,
            onClick: onOpenCopyright,
          },
        ]
      : []),
  ];

  const q = normalizeDirectoryArabic(searchQuery);

  const filteredLeaveTypes = SERVICE_REQUEST_TYPES.filter((t) => {
    if (leaveGroupFilter !== 'all' && t.group !== leaveGroupFilter) return false;
    if (!q) return true;
    const hay = normalizeDirectoryArabic(`${t.label} ${t.shortDesc} ${t.groupLabel}`);
    return hay.includes(q);
  });

  const filteredTools = quickTools.filter((t) => {
    if (!q) return true;
    return normalizeDirectoryArabic(`${t.title} ${t.desc}`).includes(q);
  });

  const filteredGovPortals = govPortals.filter((p) => {
    if (!q) return true;
    return normalizeDirectoryArabic(`${p.title} ${p.desc} ${p.badge} ${p.url}`).includes(q);
  });

  const filteredContacts = educationalDistrictsContacts.filter((c) => {
    if (!q) return true;
    return normalizeDirectoryArabic(`${c.name} ${c.address} ${c.phone}`).includes(q);
  });

  const calculatorMatchesQuery =
    !q ||
    normalizeDirectoryArabic(
      'حاسبة الاستئذان النصاب الدوام المرن تخفيف ساعات العمل رعاية معاق الحضور والانصراف'
    ).includes(q);

  const tabs: Array<{ id: ServiceTab; label: string; count?: number }> = [
    { id: 'all', label: 'نظرة شاملة' },
    { id: 'departments', label: 'دليل أقسام العاصمة', count: CAPITAL_DISTRICT_FLOORS.length },
    { id: 'forms', label: 'الإجازات والنماذج', count: SERVICE_REQUEST_TYPES.length },
    { id: 'tools', label: 'الحاسبات والأدوات', count: quickTools.length },
    { id: 'moe_app', label: 'بوابة العاصمة' },
    { id: 'gov', label: 'المنصات الحكومية', count: govPortals.length },
    { id: 'capital', label: 'منطقة العاصمة (شرق)' },
    { id: 'contacts', label: 'المناطق والمدارس', count: educationalDistrictsContacts.length },
  ];

  const overviewQuickMetrics: Array<{
    id: ServiceTab;
    label: string;
    value: string;
    sub: string;
  }> = [
    {
      id: 'departments',
      label: 'دليل أقسام العاصمة',
      value: `${CAPITAL_DISTRICT_FLOORS.length} دوراً`,
      sub: 'من الدور الأرضي G حتى 14',
    },
    {
      id: 'forms',
      label: 'نماذج الإجازات والدوام',
      value: `${SERVICE_REQUEST_TYPES.length} نموذجاً`,
      sub:
        savedRequests.length > 0
          ? `${savedRequests.length} طلب محفوظ في السجل`
          : 'جاهز للطباعة الفورية A4',
    },
    {
      id: 'tools',
      label: 'الحاسبات والأدوات الذكية',
      value: `${quickTools.length} أداة`,
      sub: 'الاستئذان · النصاب · التخفيف',
    },
    {
      id: 'gov',
      label: 'المنصات ومبنى شرق',
      value: `${govPortals.length} بوابات`,
      sub: 'سهل · ديوان الخدمة · متى · الخرائط',
    },
  ];

  const selectedFormMeta = getRequestTypeMeta(formData.type);

  return (
    <div className="space-y-5 pb-20 animate-fade-in text-slate-800 dark:text-slate-100">
      {/* Executive Command Header (Light/Dark Adaptive & Single-Elevation) */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Briefcase className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                  الخدمات الإدارية
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-700 dark:text-slate-300">
                  {activeUser?.name || 'مستخدم'}
                </span>
                {(activeUser?.civilId || activeUser?.employeeNumber) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {activeUser?.civilId || activeUser?.employeeNumber}
                    </span>
                  </>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white leading-snug">
                مركز الخدمات الإدارية والمعاملات الوظيفية
              </h2>

              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                بوابة موحدة لدليل أقسام منطقة العاصمة التعليمية، نماذج الإجازات والدوام القابلة للطباعة، حاسبات النصاب والتخفيف، والمنصات الحكومية الرسمية.
              </p>
            </div>

            {/* Disciplined Header Action Cluster (1 Primary + Quiet Secondary Controls) */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() => openGeneratorWithType('morning_leave')}
                type="button"
                className="whitespace-nowrap shrink-0 h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>طلب إجازة / استئذان</span>
              </button>

              <button
                onClick={onNavigateCirculars}
                type="button"
                className="whitespace-nowrap shrink-0 h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>النشرات</span>
              </button>

              <button
                onClick={onOpenCertificate}
                type="button"
                className="whitespace-nowrap shrink-0 h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>شهادة الإنجاز</span>
              </button>

              {isUserAdmin(activeUser) && onOpenUserSwitcher && (
                <button
                  onClick={onOpenUserSwitcher}
                  type="button"
                  className="whitespace-nowrap shrink-0 h-9 px-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 hover:bg-emerald-100/70 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-mono tabular-nums">المستخدمون ({users.length})</span>
                </button>
              )}

              {onOpenAppIcon && (
                <button
                  onClick={onOpenAppIcon}
                  type="button"
                  className="whitespace-nowrap shrink-0 h-9 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  title="معاينة وتحميل أيقونة التطبيق"
                >
                  <img
                    src="/assets/aistudio/______________50906eb8.jpeg"
                    alt="أيقونة التطبيق"
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded object-cover"
                  />
                  <span className="hidden sm:inline">الأيقونة</span>
                </button>
              )}
            </div>
          </div>

          {/* Unified Smart Arabic Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث شامل في الخدمات الإدارية (دليل الأقسام، الإجازات والدوام، الميزانين، الشئون القانونية، المجلس الطبي، سهل، ديوان الخدمة...)"
              className="w-full h-11 pl-10 pr-10 text-xs sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700/90 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-emerald-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                title="مسح البحث"
                aria-label="مسح البحث"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* 4-Column Interactive Quick-Jump Strip (Clean Hairline Dividers, Zero Nested Cards) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
          {overviewQuickMetrics.map((metric) => {
            const isSelected = activeFilter === metric.id;
            return (
              <button
                key={metric.id}
                type="button"
                onClick={() => setActiveFilter(metric.id)}
                className={`text-right px-4 py-3 transition-colors cursor-pointer group ${
                  isSelected
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-semibold truncate ${
                      isSelected
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {metric.label}
                  </span>
                  <ChevronLeft
                    className={`w-3.5 h-3.5 shrink-0 transition-transform group-hover:-translate-x-0.5 ${
                      isSelected
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400'
                    }`}
                  />
                </div>
                <div className="text-base sm:text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {metric.value}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {metric.sub}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Unified Segmented Navigation Strip */}
      <div
        className="flex items-center gap-1 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar"
        role="tablist"
        aria-label="أقسام الخدمات الإدارية"
      >
        {tabs.map((tab) => {
          const isActive = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveFilter(tab.id)}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`whitespace-nowrap shrink-0 h-9 px-3.5 rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                isActive
                  ? 'bg-slate-900 text-white dark:bg-emerald-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={`font-mono tabular-nums text-[10.5px] ${
                    isActive
                      ? 'text-emerald-300 dark:text-emerald-100'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Search Indicator Bar */}
      {q && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-emerald-900 dark:text-emerald-300">
            نتائج البحث الموحد عن: «{searchQuery}»
          </span>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveFilter('all');
              setLeaveGroupFilter('all');
            }}
            className="text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
          >
            إعادة ضبط البحث وعرض الكل
          </button>
        </div>
      )}

      {/* SECTION 0: دليل أقسام الإدارة العامة لمنطقة العاصمة التعليمية (G - 14) */}
      {(activeFilter === 'all' || activeFilter === 'departments') && (
        <CapitalDistrictDepartmentsDirectory externalSearchQuery={searchQuery} />
      )}

      {/* SECTION 1: خدمات ونماذج الإجازات والدوام المعتمدة + سجل الطلبات */}
      {(activeFilter === 'all' || activeFilter === 'forms') &&
        (filteredLeaveTypes.length > 0 || leaveGroupFilter !== 'all') && (
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Section Header + Inline Category Filter */}
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>نماذج وطلبات الإجازات والدوام المعتمدة</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    اختر نوع المعاملة لتعبئة النموذج الرسمي وحفظه وطباعته فوراً بمقاس A4 أو نسخه للواتساب
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {filteredLeaveTypes.length} من {SERVICE_REQUEST_TYPES.length} نموذجاً
                </span>
              </div>

              {/* Clean Segmented Form Group Filter */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {LEAVE_FORM_GROUPS.map((grp) => {
                  const isActive = leaveGroupFilter === grp.id;
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => setLeaveGroupFilter(grp.id)}
                      className={`whitespace-nowrap shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-slate-900 text-white dark:bg-emerald-600 dark:text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {grp.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              {filteredLeaveTypes.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {filteredLeaveTypes.map((reqType) => (
                    <button
                      key={reqType.id}
                      type="button"
                      onClick={() => openGeneratorWithType(reqType.id)}
                      className="text-right p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/45 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500/70 hover:bg-emerald-50/35 dark:hover:bg-emerald-950/20 transition-colors flex flex-col justify-between gap-2.5 cursor-pointer group"
                    >
                      <div className="space-y-1">
                        <div className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {reqType.groupLabel}
                        </div>
                        <div className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 leading-snug">
                          {reqType.label}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {reqType.shortDesc}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 dark:text-emerald-400 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                        <span>تعبئة وطباعة A4</span>
                        <ChevronLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center space-y-2">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    لا توجد نماذج مطابقة في هذا التصنيف
                  </p>
                  <button
                    type="button"
                    onClick={() => setLeaveGroupFilter('all')}
                    className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    عرض جميع النماذج (14)
                  </button>
                </div>
              )}

              {/* Saved Requests History */}
              {savedRequests.length > 0 && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <ClipboardList className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>سجل الطلبات المحفوظة ({savedRequests.length})</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => persistRequests([])}
                      className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      مسح السجل
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {savedRequests.slice(0, 4).map((req) => {
                      const meta = getRequestTypeMeta(req.data.type);
                      return (
                        <div
                          key={req.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {meta.label}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                              {req.id} · {req.data.date}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => printOfficialRequestA4(req, activeUser)}
                              className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                              title="طباعة A4"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyRequestDetails(req)}
                              className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              title="نسخ ملخص الطلب"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                persistRequests(
                                  savedRequests.filter((r) => r.id !== req.id)
                                )
                              }
                              className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                              title="حذف من السجل"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

      {/* SECTION 2: الحاسبات المعتمدة وأدوات النظام المدمجة */}
      {(activeFilter === 'all' || activeFilter === 'tools') && (
        <div className="space-y-5">
          {/* 3-in-1 Unified Hairline-Divided Calculators Panel (Zero Nested Card Clutter) */}
          {calculatorMatchesQuery && (
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>حاسبات الدوام المرن والاستئذان والنصاب الأسبوعي</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    أدوات حساب فورية معتمدة لرصيد الاستئذان، نصاب الحصص، ومواعيد التخفيف
                  </p>
                </div>
                <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  3 حاسبات تفاعلية
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-slate-800">
                {/* Calculator 1: Permission Hours */}
                <div className="p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      01. رصيد الاستئذان الشهري
                    </span>
                    <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      الحد: 12 ساعة
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 mb-1.5">
                      <span>المستهلك هذا الشهر</span>
                      <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                        {usedPermissionHours} ساعات
                      </strong>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="12"
                      value={usedPermissionHours}
                      onChange={(e) => setUsedPermissionHours(Number(e.target.value))}
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-3 divide-x divide-x-reverse divide-slate-200 dark:divide-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-center py-2.5 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">المستهلك</span>
                      <span className="font-black font-mono tabular-nums text-rose-600 dark:text-rose-400">
                        {usedPermissionHours} س
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">المتبقي</span>
                      <span className="font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {remainingHours} س
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">الحالة</span>
                      <span
                        className={`font-bold text-[11px] ${
                          remainingHours > 2
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {remainingHours === 0
                          ? 'مستنفذ'
                          : remainingHours <= 3
                          ? 'منخفض'
                          : 'متاح'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Calculator 2: Stage Class Quota */}
                <div className="p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      02. نصاب الحصص الأسبوعي
                    </span>
                    <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      المعتمد: {stageQuotas[teacherStage].quota} حصة
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div>
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                        المرحلة
                      </label>
                      <select
                        value={teacherStage}
                        onChange={(e) =>
                          setTeacherStage(e.target.value as SchoolStageType)
                        }
                        className="w-full h-9 px-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      >
                        <option value="رياض أطفال">رياض أطفال (20)</option>
                        <option value="ابتدائي">ابتدائي (16)</option>
                        <option value="متوسط">متوسط (14)</option>
                        <option value="ثانوي">ثانوي (12)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                        حصصك الفعلية
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={teacherWeeklyClasses}
                        onChange={(e) =>
                          setTeacherWeeklyClasses(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-full h-9 px-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">النتيجة</span>
                    <span className="font-bold">
                      {teacherWeeklyClasses > stageQuotas[teacherStage].quota ? (
                        <span className="text-amber-700 dark:text-amber-400 font-mono tabular-nums">
                          زيادة +{teacherWeeklyClasses - stageQuotas[teacherStage].quota} حصة
                        </span>
                      ) : teacherWeeklyClasses < stageQuotas[teacherStage].quota ? (
                        <span className="text-sky-700 dark:text-sky-400 font-mono tabular-nums">
                          أقل بـ {stageQuotas[teacherStage].quota - teacherWeeklyClasses} حصص
                        </span>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                          مطابق للنصاب ({teacherWeeklyClasses} حصة)
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Calculator 3: Flexible Hours & Reduced Schedule */}
                <div className="p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      03. الدوام المرن وتخفيف العمل
                    </span>
                    <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                      {stageQuotas[teacherStage].title}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div>
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                        حالة التخفيف
                      </label>
                      <select
                        value={flexReason}
                        onChange={(e) =>
                          setFlexReason(e.target.value as ReducedHoursReason)
                        }
                        className="w-full h-9 px-2 text-[11px] rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      >
                        {REDUCED_HOURS_REASONS.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.labelAr}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                        موضع التخفيف
                      </label>
                      <select
                        value={flexPlacement}
                        disabled={flexReason === 'none'}
                        onChange={(e) =>
                          setFlexPlacement(e.target.value as ReducedHoursPlacement)
                        }
                        className="w-full h-9 px-2 text-[11px] rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white disabled:opacity-50"
                      >
                        <option value="start">أول الدوام</option>
                        <option value="end">آخر الدوام</option>
                        <option value="split">مقسّم (ساعة / ساعة)</option>
                      </select>
                    </div>
                  </div>

                  <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-[11px] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">السماح الصباحي</span>
                      <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {flexResult.adjustedGraceStartBandAr}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">الانصراف المطلوب</span>
                      <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                        {flexResult.requiredDeparture12Ar} ({flexResult.requiredNetLabelAr})
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Quick Integrated Tools Grid */}
          {filteredTools.length > 0 && (
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    أدوات وخدمات النظام المدمجة
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    وصول مباشر للأدوات التشغيلية، البصمة، الشهادات، والنسخ الاحتياطي
                  </p>
                </div>
                <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredTools.length} أداة
                </span>
              </div>

              <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {filteredTools.map((tool) => {
                  const IconComp = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => tool.onClick?.()}
                      className="text-right p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/45 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500/70 transition-colors cursor-pointer flex flex-col justify-between group"
                    >
                      <div className="space-y-2">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                          <IconComp className="w-4.5 h-4.5" />
                        </div>
                        <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 leading-snug">
                          {tool.title}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {tool.desc}
                        </p>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400 font-bold">
                        <span>{tool.actionLabel}</span>
                        <ChevronLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* SECTION 3: Ministry of Education App & E-Services Section */}
      {(activeFilter === 'all' || activeFilter === 'moe_app') && (
        <MoeAppServicesCard
          activeUserId={safeUserId}
          externalSearchQuery={searchQuery}
          onOpenPresence={onOpenPresenceModal}
          onNavigateCirculars={onNavigateCirculars}
          onOpenSchoolsDbModal={onOpenSchoolsDbModal}
          onOpenLeaveForm={() => openGeneratorWithType('morning_leave')}
          onOpenAiSupport={onOpenAiSupport}
          onNavigateExcellentWorkDays={onNavigateExcellentWorkDays}
        />
      )}

      {/* SECTION 4: Official Governmental & Institutional Portals */}
      {(activeFilter === 'all' || activeFilter === 'gov') &&
        filteredGovPortals.length > 0 && (
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>المنصات والبوابات الحكومية الرسمية</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  روابط مباشرة وسريعة للخدمات الحكومية، الخدمة المدنية، المواعيد، والتأمينات
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                {filteredGovPortals.length} بوابات
              </span>
            </div>

            <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredGovPortals.map((portal) => (
                <div
                  key={portal.id}
                  className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/45 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-500/60 transition-colors flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        {portal.badge}
                      </span>
                      <button
                        onClick={() => copyToClipboard(portal.url, portal.id)}
                        type="button"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        title="نسخ الرابط"
                      >
                        {copiedLink === portal.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-snug">
                      {portal.title}
                    </h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      {portal.desc}
                    </p>
                  </div>

                  <div className="mt-3.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[155px]">
                      {portal.url.replace('https://', '')}
                    </span>
                    <a
                      href={portal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="whitespace-nowrap shrink-0 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold text-[11px] inline-flex items-center gap-1 transition-colors"
                    >
                      <span>دخول البوابة</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

      {/* SECTION 5: Capital Educational District (Sharq) Google Maps & Services Box */}
      {(activeFilter === 'all' || activeFilter === 'capital') && (
        <CapitalDistrictSharqCard
          onOpenSchoolsDirectory={onOpenSchoolsDirectory}
          externalSearchQuery={searchQuery}
        />
      )}

      {/* SECTION 6: Educational Districts Directory & Phone Contacts */}
      {(activeFilter === 'all' || activeFilter === 'contacts') &&
        filteredContacts.length > 0 && (
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <PhoneCall className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>دليل المناطق التعليمية والاتصال المباشر</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  أرقام التواصل ومواقع خرائط Google للمناطق الست والتعليم الخاص
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onOpenSchoolsDbModal && (
                  <button
                    onClick={onOpenSchoolsDbModal}
                    type="button"
                    className="whitespace-nowrap shrink-0 h-8 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    أرقام القواعد المدرسية
                  </button>
                )}
                <button
                  onClick={onOpenSchoolsDirectory}
                  type="button"
                  className="whitespace-nowrap shrink-0 h-8 px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-xs text-emerald-700 dark:text-emerald-400 font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>دليل المدارس بالكامل</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {filteredContacts.map((dist, idx) => {
                const phoneCopyKey = `contact-${idx}`;
                return (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                      dist.isCapitalSharq
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800'
                        : 'bg-slate-50/70 dark:bg-slate-800/45 border-slate-200/90 dark:border-slate-800'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {dist.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {dist.address}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                      <a
                        href={`tel:${dist.phone}`}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-mono tabular-nums font-bold inline-flex items-center gap-1 transition-colors"
                        title="اتصال هاتفي"
                      >
                        <PhoneCall className="w-3 h-3" />
                        <span>{dist.phone}</span>
                      </a>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyToClipboard(dist.phone, phoneCopyKey)}
                          className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                          title="نسخ الرقم"
                        >
                          {copiedLink === phoneCopyKey ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {dist.mapsUrl && (
                          <a
                            href={dist.mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-slate-800 text-emerald-700 dark:text-emerald-400 border border-slate-200 dark:border-slate-700 transition-colors"
                            title="فتح الموقع في Google Maps"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

      {/* Leave & Permission Request Interactive Modal */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-6">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0c1f30] border border-slate-200/80 dark:border-slate-700 overflow-hidden shrink-0">
                  <img
                    src="/assets/aistudio/73d18081-621d-4027-b121-0dd3be0a3df2_abc19a75.webp"
                    alt="شعار قسم الإجازات والدوام"
                    className="w-full h-full object-cover scale-[1.78] translate-y-[19%] -translate-x-[5%]"
                  />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    نموذج طلب إجازة / استئذان رسمي
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    قسم الإجازات والدوام — منظومة إنجاز
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsFormModalOpen(false);
                  setGeneratedForm(null);
                }}
                type="button"
                className="w-7 h-7 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {!generatedForm ? (
                <form
                  onSubmit={handleGenerateOfficialRequest}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      نوع الطلب / الإجازة:
                    </label>
                    <select
                      value={formData.type}
                      onChange={(e) => {
                        const nextType = e.target.value as ServiceRequestType;
                        const def = getRequestTypeMeta(nextType);
                        setFormData({
                          ...formData,
                          type: nextType,
                          reason: def.defaultReason,
                        });
                      }}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      {SERVICE_REQUEST_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                        التاريخ:
                      </label>
                      <input
                        type="date"
                        value={formData.date}
                        onChange={(e) =>
                          setFormData({ ...formData, date: e.target.value })
                        }
                        className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                        required
                      />
                    </div>

                    {selectedFormMeta.mode === 'hours' ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <label className="text-[11px] font-medium text-slate-500 block mb-1">
                            من:
                          </label>
                          <input
                            type="time"
                            value={formData.fromTime}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                fromTime: e.target.value,
                              })
                            }
                            className="w-full px-2 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-500 block mb-1">
                            إلى:
                          </label>
                          <input
                            type="time"
                            value={formData.toTime}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                toTime: e.target.value,
                              })
                            }
                            className="w-full px-2 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                          />
                        </div>
                      </div>
                    ) : selectedFormMeta.mode === 'days' ? (
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                          عدد الأيام المطلوبة:
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="180"
                          value={formData.daysCount}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              daysCount: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono tabular-nums"
                        />
                      </div>
                    ) : (
                      <div className="flex items-end pb-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        اعتماد ساري اعتباراً من التاريخ المحدد
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      سبب الطلب / البيان المعتمد:
                    </label>
                    <input
                      type="text"
                      value={formData.reason}
                      onChange={(e) =>
                        setFormData({ ...formData, reason: e.target.value })
                      }
                      placeholder="مثال: مراجعة طبية، ظرف عائلي، مباشرة بعد إجازة..."
                      className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      موجه إلى (المسؤول المباشر / الإدارة):
                    </label>
                    <input
                      type="text"
                      value={formData.supervisorName}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          supervisorName: e.target.value,
                        })
                      }
                      placeholder="مدير المدرسة / رئيس القسم / المراقب"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                      required
                    />
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsFormModalOpen(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      <span>توليد وحفظ النموذج الرسمي</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-emerald-600/30 shadow-md space-y-4 text-slate-900 dark:text-slate-100">
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                      <div className="text-right">
                        <p className="text-xs font-black text-emerald-900 dark:text-emerald-400">
                          العاصمة
                        </p>
                        <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                          منظومة إنجاز
                        </p>
                        <p className="text-[9px] text-slate-500">
                          {activeUser?.department || ''}
                        </p>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-black text-sm">
                        إ
                      </div>
                      <div className="text-left font-mono text-[10px] text-slate-500 tabular-nums">
                        <p>No: {generatedForm.id}</p>
                        <p>{generatedForm.createdAt}</p>
                      </div>
                    </div>

                    <div className="text-center py-1">
                      <h4 className="text-sm font-black text-emerald-800 dark:text-emerald-400">
                        {getRequestTypeMeta(generatedForm.data.type).docHeading}
                      </h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        تم الحفظ في سجل الطلبات وجاهز للطباعة الرسمية A4
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          اسم الموظف:
                        </span>
                        <strong className="text-slate-900 dark:text-white">
                          {activeUser?.name || 'مستخدم'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          الرقم المدني:
                        </span>
                        <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {activeUser?.civilId || activeUser?.employeeNumber || ''}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          المسمى الوظيفي:
                        </span>
                        <span>{activeUser?.jobTitle || ''}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          التاريخ المحدد:
                        </span>
                        <span className="font-mono tabular-nums">
                          {generatedForm.data.date}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          المدة / التوقيت:
                        </span>
                        <span className="font-bold">
                          {selectedFormMeta.mode === 'hours'
                            ? `من ${generatedForm.data.fromTime} إلى ${generatedForm.data.toTime}`
                            : selectedFormMeta.mode === 'days'
                            ? `${generatedForm.data.daysCount} ${
                                generatedForm.data.daysCount === 1 ? 'يوم' : 'أيام'
                              }`
                            : `اعتباراً من ${generatedForm.data.date}`}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">
                          موجه إلى:
                        </span>
                        <span>{generatedForm.data.supervisorName}</span>
                      </div>
                    </div>

                    <div className="text-xs bg-emerald-50/60 dark:bg-emerald-950/30 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
                      <span className="text-[10px] text-emerald-800 dark:text-emerald-300 font-bold block">
                        السبب المعتمد:
                      </span>
                      <p className="text-slate-800 dark:text-slate-200 mt-0.5">
                        {generatedForm.data.reason}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <button
                      onClick={() => setGeneratedForm(null)}
                      type="button"
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      تعديل البيانات
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopyRequestDetails(generatedForm)}
                        type="button"
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        {isCopiedSummary ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{isCopiedSummary ? 'تم النسخ!' : 'نسخ للواتساب'}</span>
                      </button>

                      <button
                        onClick={() =>
                          printOfficialRequestA4(generatedForm, activeUser)
                        }
                        type="button"
                        className="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-sm cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>طباعة A4</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
