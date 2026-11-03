/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { UserProfile } from '../types.ts';
import {
  Briefcase,
  ExternalLink,
  School,
  Award,
  FileText,
  ShieldCheck,
  Calculator,
  Calendar,
  Clock,
  Printer,
  Copy,
  Check,
  Search,
  Building2,
  FileCheck2,
  AlertCircle,
  PhoneCall,
  Sparkles,
  Users,
  Compass,
  Download,
  Share2
} from 'lucide-react';
import { isUserAdmin } from '../utils/storage.ts';

interface ServicesViewProps {
  activeUser: UserProfile;
  onOpenSchoolsDirectory: () => void;
  onOpenCertificate: () => void;
  onOpenBackup: () => void;
  onNavigateCirculars: () => void;
  onNavigateTasks: () => void;
}

type ServiceTab = 'all' | 'gov' | 'forms' | 'tools' | 'contacts';

interface RequestFormData {
  type: 'morning_leave' | 'afternoon_leave' | 'regular_vacation' | 'sick_leave' | 'official_duty';
  date: string;
  fromTime: string;
  toTime: string;
  daysCount: number;
  reason: string;
  supervisorName: string;
}

export const ServicesView: React.FC<ServicesViewProps> = ({
  activeUser,
  onOpenSchoolsDirectory,
  onOpenCertificate,
  onOpenBackup,
  onNavigateCirculars,
  onNavigateTasks,
}) => {
  const [activeFilter, setActiveFilter] = useState<ServiceTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  // Leave & Permission Form Generator state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [formData, setFormData] = useState<RequestFormData>({
    type: 'morning_leave',
    date: new Date().toISOString().split('T')[0],
    fromTime: '08:00',
    toTime: '10:00',
    daysCount: 1,
    reason: 'مراجعة طبية مستعجلة',
    supervisorName: 'مدير الإدارة / الرئيس المباشر',
  });
  const [generatedForm, setGeneratedForm] = useState<{
    id: string;
    createdAt: string;
  } | null>(null);
  const [isCopiedSummary, setIsCopiedSummary] = useState(false);

  // Teacher quota & permission hours calculator state
  const [usedPermissionHours, setUsedPermissionHours] = useState<number>(3);
  const [teacherStage, setTeacherStage] = useState<'primary' | 'middle' | 'secondary' | 'kg'>('middle');
  const [teacherWeeklyClasses, setTeacherWeeklyClasses] = useState<number>(12);

  const maxMonthlyPermissionHours = 12; // ديوان الخدمة المدنية: 12 ساعة شهرياً
  const remainingHours = Math.max(0, maxMonthlyPermissionHours - usedPermissionHours);
  
  const stageQuotas = {
    kg: { title: 'رياض أطفال', quota: 20 },
    primary: { title: 'المرحلة الابتدائية', quota: 16 },
    middle: { title: 'المرحلة المتوسطة', quota: 14 },
    secondary: { title: 'المرحلة الثانوية', quota: 12 },
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLink(id);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  const handleGenerateOfficialRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const newForm = {
      id: `REQ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: new Date().toLocaleDateString('ar-KW', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    };
    setGeneratedForm(newForm);
  };

  const handleCopyRequestDetails = () => {
    if (!generatedForm) return;
    const typeLabel =
      formData.type === 'morning_leave'
        ? 'استئذان صباحي (تأخير)'
        : formData.type === 'afternoon_leave'
        ? 'استئذان مسائي (خروج مبكر)'
        : formData.type === 'regular_vacation'
        ? 'طلب إجازة دورية اعتيادية'
        : formData.type === 'sick_leave'
        ? 'إشعار إجازة مرضية'
        : 'مهمة عمل وتكليف وزاري خارجي';

    const text = `*طلب معاملة رسمية - منظومة إنجاز*\n` +
      `▪ رقم الطلب: ${generatedForm.id}\n` +
      `▪ نوع الطلب: ${typeLabel}\n` +
      `▪ الموظف: ${activeUser.name}\n` +
      `▪ الرقم المدني: ${activeUser.civilId || activeUser.employeeNumber}\n` +
      `▪ المسمى الوظيفي: ${activeUser.jobTitle}\n` +
      `▪ جهة العمل: ${activeUser.department}\n` +
      `▪ التاريخ: ${formData.date}\n` +
      `▪ المدة / التوقيت: ${formData.type.includes('leave') ? `من ${formData.fromTime} إلى ${formData.toTime}` : `${formData.daysCount} أيام`}\n` +
      `▪ سبب الطلب: ${formData.reason}\n` +
      `▪ موجه إلى: ${formData.supervisorName}\n` +
      `تم الإصدار عبر منصة إنجاز - وزارة التربية الكويت`;

    navigator.clipboard.writeText(text);
    setIsCopiedSummary(true);
    setTimeout(() => setIsCopiedSummary(false), 2500);
  };

  // Government & Ministry Portals Data
  const govPortals = [
    {
      id: 'sahel',
      title: 'تطبيق سهل الحكومي',
      desc: 'البوابة الحكومية الموحدة للخدمات والمعاملات الرسمية بدولة الكويت',
      category: 'gov',
      badge: 'المنصة الوطنية',
      url: 'https://sahel.gov.kw',
      color: 'from-emerald-600 to-teal-700',
    },
    {
      id: 'csc',
      title: 'ديوان الخدمة المدنية الكويت',
      desc: 'النظم المتكاملة، كشف الراتب، رصيد الإجازات الدورية، وتقييم الكفاءة السنوي',
      category: 'gov',
      badge: 'الخدمة المدنية',
      url: 'https://portal.csc.gov.kw',
      color: 'from-blue-600 to-indigo-700',
    },
    {
      id: 'moe',
      title: 'بوابة وزارة التربية الرسمية',
      desc: 'البريد الإلكتروني الوزاري، سجل المعلم، الخدمات الطلابية، والقرارات الإدارية',
      category: 'gov',
      badge: 'وزارة التربية',
      url: 'https://moe.edu.kw',
      color: 'from-cyan-600 to-sky-700',
    },
    {
      id: 'paci',
      title: 'الهيئة العامة للمعلومات المدنية',
      desc: 'تطبيق هويتي، تجديد البطاقة المدنية، والتحقق من العنوان والبيانات الرسمية',
      category: 'gov',
      badge: 'هويتي PACI',
      url: 'https://paci.gov.kw',
      color: 'from-amber-600 to-orange-700',
    },
    {
      id: 'pifss',
      title: 'المؤسسة العامة للتأمينات الاجتماعية',
      desc: 'الاستعلام عن مدد الاشتراك، شهادات الراتب، وحساب مكافأة نهاية الخدمة',
      category: 'gov',
      badge: 'التأمينات',
      url: 'https://pifss.gov.kw',
      color: 'from-purple-600 to-violet-700',
    },
  ];

  // Emergency & Educational Districts Directory
  const educationalDistrictsContacts = [
    { name: 'منطقة العاصمة التعليمية', phone: '25712345', address: 'الخالدية - قطعة 1' },
    { name: 'منطقة حولي التعليمية', phone: '25324000', address: 'السالمية - شارع قطر' },
    { name: 'منطقة الفروانية التعليمية', phone: '24715500', address: 'العارضية - المنطقة الإدارية' },
    { name: 'منطقة الأحمدي التعليمية', phone: '23986000', address: 'المنقف - قطعة 4' },
    { name: 'منطقة الجهراء التعليمية', phone: '24567000', address: 'الجهراء - مجمع الوزارات' },
    { name: 'منطقة مبارك الكبير التعليمية', phone: '25413000', address: 'القصور - قطعة 2' },
    { name: 'إدارة التعليم الخاص والنوعي', phone: '22658000', address: 'حولي - شارع بيروت' },
  ];

  return (
    <div className="space-y-5 pb-20 animate-fade-in text-slate-800 dark:text-slate-100">
      {/* Top Banner / Hero Zone */}
      <div className="rounded-3xl p-5 bg-gradient-to-br from-emerald-800 via-teal-900 to-slate-900 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-white/10 backdrop-blur-md text-emerald-300">
                <Briefcase className="w-5 h-5" />
              </span>
              <span className="text-xs font-bold tracking-wider text-emerald-300 bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                منظومة الخدمات الإلكترونية
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              خدمات الموظف والمعلم
            </h2>
            <p className="text-xs text-emerald-100/90 max-w-xl leading-relaxed">
              بوابات وزارة التربية، منصات دولة الكويت، النماذج الإدارية، حاسبة الأنصبة، والدليل الشامل للمدارس.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsFormModalOpen(true)}
              type="button"
              className="px-3.5 py-2 rounded-xl bg-white text-emerald-900 font-bold text-xs hover:bg-emerald-50 shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4 text-emerald-700" />
              طلب استئذان / إجازة
            </button>
            <button
              onClick={onOpenCertificate}
              type="button"
              className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/20 text-white font-medium text-xs border border-white/20 backdrop-blur-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Award className="w-4 h-4 text-emerald-300" />
              شهادة الإنجاز
            </button>
          </div>
        </div>

        {/* User Mini ID Badge Bar */}
        <div className="mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-100">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>الموظف المستفيد: <strong>{activeUser.name}</strong></span>
            <span>·</span>
            <span className="font-mono">الرقم المدني: {activeUser.civilId || activeUser.employeeNumber}</span>
          </div>
          {isUserAdmin(activeUser) && (
            <span className="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 font-black text-[10px]">
              صلاحيات إشرافية كاملة (مدير النظام)
            </span>
          )}
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            onClick={() => setActiveFilter('all')}
            type="button"
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeFilter === 'all'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            جميع الخدمات
          </button>
          <button
            onClick={() => setActiveFilter('gov')}
            type="button"
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeFilter === 'gov'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            المنصات الحكومية (سهل/الخدمة المدنية)
          </button>
          <button
            onClick={() => setActiveFilter('forms')}
            type="button"
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeFilter === 'forms'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            النماذج الإدارية
          </button>
          <button
            onClick={() => setActiveFilter('tools')}
            type="button"
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeFilter === 'tools'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            حاسبة الأنصبة والأنظمة
          </button>
          <button
            onClick={() => setActiveFilter('contacts')}
            type="button"
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeFilter === 'contacts'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            دليل المناطق والاتصال
          </button>
        </div>

        {/* Search */}
        <div className="relative min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالخدمة أو البوابة..."
            className="w-full pl-3 pr-9 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* In-App Direct Essential Services Grid */}
      {(activeFilter === 'all' || activeFilter === 'tools') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              أدوات وخدمات الموظف السريعة
            </h3>
            <span className="text-[11px] text-slate-500">مدمجة في النظام</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* 1. Schools Directory */}
            <div
              onClick={onOpenSchoolsDirectory}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div className="space-y-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <School className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  دليل مدارس ومناطق الكويت
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  قاعدة بيانات لمدارس الكويت بجميع مراحلها (ابتدائي، متوسط، ثانوي، رياض أطفال).
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                <span>فتح الدليل</span>
                <span className="text-base group-hover:-translate-x-1 transition-transform">←</span>
              </div>
            </div>

            {/* 2. Official Certificate Generator */}
            <div
              onClick={onOpenCertificate}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div className="space-y-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Award className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  شهادة إثبات إنجاز مهني
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  توليد وطباعة وثيقة رسمية معتمدة برقم تسلسلي، باركود، وختم موجه لمن يهمه الأمر.
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-amber-600 dark:text-amber-400 font-semibold">
                <span>إصدار الشهادة</span>
                <span className="text-base group-hover:-translate-x-1 transition-transform">←</span>
              </div>
            </div>

            {/* 3. Leave & Permission Generator */}
            <div
              onClick={() => setIsFormModalOpen(true)}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div className="space-y-2">
                <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  نموذج استئذان وإجازة
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  تعبئة نموذج استئذان فوري مع إمكانية المشاركة عبر واتساب أو الطباعة المباشرة.
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-blue-600 dark:text-blue-400 font-semibold">
                <span>تعبئة طلب</span>
                <span className="text-base group-hover:-translate-x-1 transition-transform">←</span>
              </div>
            </div>

            {/* 4. Backup & User Memory */}
            <div
              onClick={onOpenBackup}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div className="space-y-2">
                <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  النسخ الاحتياطي والذاكرة
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  حفظ وتصدير ملفات الموظف والمهام أو استرجاع بياناتك بكل أمان.
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-purple-600 dark:text-purple-400 font-semibold">
                <span>إدارة الذاكرة</span>
                <span className="text-base group-hover:-translate-x-1 transition-transform">←</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Teacher / Employee Quota & Permission Calculator Section */}
      {(activeFilter === 'all' || activeFilter === 'tools') && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-emerald-600" />
                حاسبة نصاب الحصص وساعات الاستئذان الإداري
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                وفق لوائح ديوان الخدمة المدنية ووزارة التربية بدولة الكويت
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Box 1: Permission Hours Calculator */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-blue-500" />
                  رصيد الاستئذان الشهري للموظف
                </span>
                <span className="text-[10px] bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300 font-medium px-2 py-0.5 rounded-full">
                  الحد الأقصى: 12 ساعة
                </span>
              </div>

              <div>
                <label className="text-[11px] text-slate-500 block mb-1">
                  الساعات المستهلكة خلال هذا الشهر ({usedPermissionHours} ساعات):
                </label>
                <input
                  type="range"
                  min="0"
                  max="12"
                  value={usedPermissionHours}
                  onChange={(e) => setUsedPermissionHours(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 block">المستهلك</span>
                  <span className="font-bold font-mono text-rose-600 dark:text-rose-400 text-sm">
                    {usedPermissionHours} س
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 block">المتبقي</span>
                  <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400 text-sm">
                    {remainingHours} س
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 block">الحالة</span>
                  <span className={`font-bold text-[11px] ${remainingHours > 2 ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {remainingHours === 0 ? 'مستنفذ' : remainingHours <= 3 ? 'منخفض' : 'متاح'}
                  </span>
                </div>
              </div>

              <p className="text-[10px] text-slate-400 leading-tight">
                * ملاحظة: الحد الأقصى للاستئذان 4 مرات شهرياً بما لا يتجاوز 12 ساعة في الشهر التقويمي.
              </p>
            </div>

            {/* Box 2: Teacher Stage Class Quota */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-emerald-500" />
                  حساب نصاب الحصص الأسبوعي للهيئة التعليمية
                </span>
                <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 font-medium px-2 py-0.5 rounded-full">
                  نصاب: {stageQuotas[teacherStage].quota} حصة
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="text-[11px] text-slate-500 block mb-1">المرحلة الدراسية:</label>
                  <select
                    value={teacherStage}
                    onChange={(e) => setTeacherStage(e.target.value as any)}
                    className="w-full px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="kg">رياض أطفال (نصاب 20)</option>
                    <option value="primary">ابتدائي (نصاب 16)</option>
                    <option value="middle">متوسط (نصاب 14)</option>
                    <option value="secondary">ثانوي (نصاب 12)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-500 block mb-1">حصصك الفعلية أسبوعياً:</label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    value={teacherWeeklyClasses}
                    onChange={(e) => setTeacherWeeklyClasses(Number(e.target.value))}
                    className="w-full px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                <div>
                  <p className="text-[11px] text-slate-500">مقارنة العبء التدريسي بالنصاب الرسمي:</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    {teacherWeeklyClasses > stageQuotas[teacherStage].quota ? (
                      <span className="text-amber-600 dark:text-amber-400">
                        زيادة بمقدار +{teacherWeeklyClasses - stageQuotas[teacherStage].quota} حصة عن النصاب
                      </span>
                    ) : teacherWeeklyClasses < stageQuotas[teacherStage].quota ? (
                      <span className="text-blue-600 dark:text-blue-400">
                        أقل من النصاب الكامل بـ {stageQuotas[teacherStage].quota - teacherWeeklyClasses} حصص
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        مكتمل ومطابق للنصاب الرسمي تماماً ({teacherWeeklyClasses} حصة)
                      </span>
                    )}
                  </p>
                </div>
                <button
                  onClick={onNavigateCirculars}
                  type="button"
                  className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-semibold transition-colors"
                >
                  لائحة الأنصبة
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Kuwait Governmental & Ministry Portals */}
      {(activeFilter === 'all' || activeFilter === 'gov') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-emerald-600" />
              المنصات والبوابات الحكومية الرسمية (دولة الكويت)
            </h3>
            <span className="text-[11px] text-slate-500">روابط موثوقة</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {govPortals
              .filter((p) =>
                p.title.includes(searchQuery) ||
                p.desc.includes(searchQuery) ||
                p.badge.includes(searchQuery)
              )
              .map((portal) => (
                <div
                  key={portal.id}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm transition-all flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {portal.badge}
                      </span>
                      <button
                        onClick={() => copyToClipboard(portal.url, portal.id)}
                        type="button"
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 transition-colors"
                        title="نسخ الرابط"
                      >
                        {copiedLink === portal.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      {portal.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {portal.desc}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-400 truncate max-w-[150px]">
                      {portal.url.replace('https://', '')}
                    </span>
                    <a
                      href={portal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 font-bold text-xs flex items-center gap-1 transition-colors"
                    >
                      دخول البوابة
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Educational Districts Directory & Phone Contacts */}
      {(activeFilter === 'all' || activeFilter === 'contacts') && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <PhoneCall className="w-4 h-4 text-emerald-600" />
                أرقام التواصل وغرف المتابعة بالمناطق التعليمية
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                للتواصل المباشر مع الشؤون التعليمية والإدارية بالمناطق الست
              </p>
            </div>
            <button
              onClick={onOpenSchoolsDirectory}
              type="button"
              className="text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
            >
              دليل المدارس بالكامل ←
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {educationalDistrictsContacts.map((dist, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {dist.name}
                  </p>
                  <p className="text-[10px] text-slate-400">{dist.address}</p>
                </div>
                <a
                  href={`tel:${dist.phone}`}
                  className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-mono font-bold flex items-center gap-1 transition-colors"
                  title="اتصال هاتفي"
                >
                  <PhoneCall className="w-3 h-3" />
                  {dist.phone}
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Leave & Permission Request Interactive Modal */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-6">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                  <FileCheck2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    نموذج طلب استئذان / إجازة رسمي
                  </h3>
                  <p className="text-[11px] text-slate-500">منظومة إنجاز للموظفين والمعلمين</p>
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
                <form onSubmit={handleGenerateOfficialRequest} className="space-y-3.5">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      نوع الطلب:
                    </label>
                    <select
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                    >
                      <option value="morning_leave">استئذان صباحي (تأخير عن الحضور)</option>
                      <option value="afternoon_leave">استئذان مسائي (خروج قبل انتهاء الدوام)</option>
                      <option value="regular_vacation">طلب إجازة دورية اعتيادية</option>
                      <option value="sick_leave">إشعار إجازة مرضية</option>
                      <option value="official_duty">مهمة عمل وتكليف وزاري خارجي</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                        تاريخ الطلب:
                      </label>
                      <input
                        type="date"
                        value={formData.date}
                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                        required
                      />
                    </div>
                    {formData.type.includes('leave') ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <label className="text-[11px] font-medium text-slate-500 block mb-1">من:</label>
                          <input
                            type="time"
                            value={formData.fromTime}
                            onChange={(e) => setFormData({ ...formData, fromTime: e.target.value })}
                            className="w-full px-2 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-500 block mb-1">إلى:</label>
                          <input
                            type="time"
                            value={formData.toTime}
                            onChange={(e) => setFormData({ ...formData, toTime: e.target.value })}
                            className="w-full px-2 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                          />
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                          عدد الأيام المطلوبة:
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="60"
                          value={formData.daysCount}
                          onChange={(e) => setFormData({ ...formData, daysCount: Number(e.target.value) })}
                          className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      سبب الاستئذان أو الإجازة:
                    </label>
                    <input
                      type="text"
                      value={formData.reason}
                      onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                      placeholder="مثال: مراجعة طبية، ظرف عائلي، مهمة عمل..."
                      className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      موجه إلى (اسم المسؤول المباشر أو الإدارة):
                    </label>
                    <input
                      type="text"
                      value={formData.supervisorName}
                      onChange={(e) => setFormData({ ...formData, supervisorName: e.target.value })}
                      placeholder="مدير المدرسة / رئيس القسم / المراقب"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                      required
                    />
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsFormModalOpen(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      توليد النموذج الرسمي
                    </button>
                  </div>
                </form>
              ) : (
                /* Generated Official Document Preview */
                <div className="space-y-4">
                  <div
                    id="official-request-print-area"
                    className="p-5 rounded-2xl bg-white dark:bg-slate-950 border-2 border-emerald-600/30 shadow-md space-y-4 text-slate-900 dark:text-slate-100"
                  >
                    {/* Official Letterhead */}
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                      <div className="text-right">
                        <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">دولة الكويت</p>
                        <p className="text-[10px] text-slate-600 dark:text-slate-400">وزارة التربية</p>
                        <p className="text-[9px] text-slate-500">{activeUser.department}</p>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-black text-sm">
                        إ
                      </div>
                      <div className="text-left font-mono text-[10px] text-slate-500">
                        <p>No: {generatedForm.id}</p>
                        <p>{generatedForm.createdAt}</p>
                      </div>
                    </div>

                    <div className="text-center py-1">
                      <h4 className="text-sm font-black text-emerald-800 dark:text-emerald-400">
                        {formData.type === 'morning_leave'
                          ? 'استمارة استئذان رسمي (تأخير صباحي)'
                          : formData.type === 'afternoon_leave'
                          ? 'استمارة استئذان رسمي (خروج مبكر)'
                          : formData.type === 'regular_vacation'
                          ? 'طلب إجازة دورية اعتيادية'
                          : formData.type === 'sick_leave'
                          ? 'إشعار إجازة مرضية معتمدة'
                          : 'تكليف بمهمة عمل رسمية خارج مقر العمل'}
                      </h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        معتمد بنظام الخدمة وإدارة الموارد البشرية
                      </p>
                    </div>

                    {/* Metadata Table */}
                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                      <div>
                        <span className="text-[10px] text-slate-400 block">اسم الموظف:</span>
                        <strong className="text-slate-900 dark:text-white">{activeUser.name}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">الرقم المدني:</span>
                        <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                          {activeUser.civilId || activeUser.employeeNumber}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">المسمى الوظيفي:</span>
                        <span>{activeUser.jobTitle}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">التاريخ المحدد:</span>
                        <span className="font-mono">{formData.date}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">المدة / التوقيت:</span>
                        <span className="font-bold">
                          {formData.type.includes('leave')
                            ? `من ${formData.fromTime} إلى ${formData.toTime}`
                            : `${formData.daysCount} أيام`}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">موجه إلى:</span>
                        <span>{formData.supervisorName}</span>
                      </div>
                    </div>

                    <div className="text-xs bg-emerald-50/60 dark:bg-emerald-950/30 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
                      <span className="text-[10px] text-emerald-800 dark:text-emerald-300 font-bold block">
                        السبب المعتمد:
                      </span>
                      <p className="text-slate-800 dark:text-slate-200 mt-0.5">{formData.reason}</p>
                    </div>

                    {/* Signatures & Barcode */}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
                      <div className="text-center">
                        <p>توقيع الموظف</p>
                        <p className="font-bold mt-1 text-slate-700 dark:text-slate-300">{activeUser.name}</p>
                      </div>
                      <div className="text-center font-mono text-[9px] bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                        ||||| | |||| ||| |||||||
                        <span className="block">{generatedForm.id}</span>
                      </div>
                      <div className="text-center">
                        <p>اعتماد المسؤول المباشر</p>
                        <p className="font-bold mt-1 text-emerald-700 dark:text-emerald-400">
                          [معتمد إلكترونياً]
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <button
                      onClick={() => setGeneratedForm(null)}
                      type="button"
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      تعديل البيانات
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleCopyRequestDetails}
                        type="button"
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        {isCopiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {isCopiedSummary ? 'تم النسخ!' : 'نسخ للواتساب'}
                      </button>

                      <button
                        onClick={() => window.print()}
                        type="button"
                        className="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-sm cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        طباعة الاستمارة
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
