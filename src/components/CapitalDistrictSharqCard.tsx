/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Navigation,
  ExternalLink,
  PhoneCall,
  Clock,
  Building2,
  FileCheck2,
  Users,
  Copy,
  Check,
  Calendar,
  ChevronDown,
  ChevronLeft,
  Info,
  Layers,
  School,
  Smartphone,
  Wallet,
  GraduationCap,
  Wrench,
  ClipboardCheck,
  X,
} from 'lucide-react';
import {
  CAPITAL_DISTRICT_FLOORS,
  getFloorDepartmentsSummary,
} from '../data/capitalDistrictDirectory.ts';

interface CapitalDistrictSharqCardProps {
  onOpenSchoolsDirectory?: () => void;
  className?: string;
  externalSearchQuery?: string;
}

type ServiceCategory = 'all' | 'staff' | 'schools' | 'digital';

interface DistrictServiceItem {
  id: string;
  title: string;
  desc: string;
  category: Exclude<ServiceCategory, 'all'>;
  channel: string;
  deliveryMode: 'إلكتروني' | 'حضوري بموعد' | 'إلكتروني / حضوري';
  department: string;
  requirements: string[];
  icon: React.ComponentType<{ className?: string }>;
  actionLabel: string;
  actionUrl: string;
}

interface DistrictDepartmentItem {
  name: string;
  floor: string;
  ext: string;
  scope: string;
}

export const CapitalDistrictSharqCard: React.FC<CapitalDistrictSharqCardProps> = ({
  onOpenSchoolsDirectory,
  className = '',
  externalSearchQuery = '',
}) => {
  const [copiedLocation, setCopiedLocation] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory>('all');
  const [expandedServiceId, setExpandedServiceId] = useState<string | null>(null);

  // Google Maps Coordinates & Queries for Capital Educational District - Sharq
  const mapQuery = encodeURIComponent('منطقة العاصمة التعليمية شرق');
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;
  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;
  const embedMapUrl = `https://maps.google.com/maps?q=${mapQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

  const addressText = 'محافظة العاصمة — منطقة شرق، شارع الشهداء، بالقرب من مجمع الوزارات';
  const contactPhones = [
    { label: 'بدالة شرق', number: '22401234' },
    { label: 'مبنى العاصمة', number: '24829372' },
    { label: 'الاستفسار الموحد', number: '1803888' },
  ];

  const handleCopyLocation = () => {
    const text = `موقع منطقة العاصمة التعليمية (شرق):\n${addressText}\nرابط قوقل ماب: ${googleMapsUrl}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text).catch(() => undefined);
      }
    } catch {
      // ignore clipboard errors
    }
    setCopiedLocation(true);
    setTimeout(() => setCopiedLocation(false), 2500);
  };

  const handleCopyPhone = (phone: string) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(phone).catch(() => undefined);
      }
    } catch {
      // ignore clipboard errors
    }
    setCopiedPhone(phone);
    setTimeout(() => setCopiedPhone(null), 2000);
  };

  // Updated Comprehensive Services & Transactions for Capital Educational District (Sharq)
  const servicesList: DistrictServiceItem[] = useMemo(
    () => [
      {
        id: 'sahel_services',
        title: 'المعاملات الإلكترونية والشهادات الفورية (تطبيق سهل)',
        desc: 'إنجاز الشهادات الرسمية، استلام الإشعارات، متابعة حالة الطلبات الوظيفية والطلابية دون الحاجة للمراجعة الورقية.',
        category: 'digital',
        channel: 'تطبيق سهل الحكومي',
        deliveryMode: 'إلكتروني',
        department: 'مركز الخدمات الرقمية',
        requirements: [
          'تفعيل تطبيق «هويتي» للمصادقة الرقمية',
          'الدخول إلى قائمة الخدمات في تطبيق «سهل»',
          'الاحتفاظ برقم المعاملة للمتابعة الفورية',
        ],
        icon: Smartphone,
        actionLabel: 'فتح بوابة سهل',
        actionUrl: 'https://sahel.gov.kw',
      },
      {
        id: 'meta_appointment',
        title: 'حجز موعد مراجع لمبنى العاصمة (منصة متى)',
        desc: 'حجز موعد مسبق لمراجعة الشؤون الإدارية، الشؤون التعليمية، خدمة المراجعين، أو شؤون الطلبة بموقع شرق.',
        category: 'digital',
        channel: 'منصة متى للمواعيد',
        deliveryMode: 'حضوري بموعد',
        department: 'صالة خدمة المراجعين',
        requirements: [
          'اختيار «منطقة العاصمة التعليمية» والجهة الفرعية المطلوبة',
          'إبراز باركود الموعد عند بوابة الاستقبال',
          'إحضار البطاقة المدنية الأصلية أو تطبيق هويتي',
        ],
        icon: Calendar,
        actionLabel: 'حجز موعد متى',
        actionUrl: 'https://meta.e.gov.kw',
      },
      {
        id: 'leaves_attendance',
        title: 'الإجازات والدوام والبصمة والاستئذانات',
        desc: 'متابعة رصيد الإجازات الدورية والمرضية، طلبات تخفيف ساعات العمل، الاستئذانات الشهرية، وكشوف البصمة والغياب.',
        category: 'staff',
        channel: 'النظم المتكاملة / قسم الدوام',
        deliveryMode: 'إلكتروني / حضوري',
        department: 'قسم الإجازات والدوام',
        requirements: [
          'اعتماد طلب الإجازة أو التخفيف من المسؤول المباشر',
          'إرفاق التقرير الطبي أو قرار المجلس الطبي للمرضيات',
          'مطابقة البيانات مع النظم المتكاملة للخدمة المدنية',
        ],
        icon: FileCheck2,
        actionLabel: 'بوابة الخدمة المدنية',
        actionUrl: 'https://portal.csc.gov.kw',
      },
      {
        id: 'salaries_clearance',
        title: 'شهادة الراتب والتدرج الوظيفي وبراءة الذمة',
        desc: 'استخراج شهادة تفصيل الراتب، شهادة لمن يهمه الأمر، بيان التدرج الوظيفي، وبراءة الذمة للمنقولين أو المتقاعدين.',
        category: 'staff',
        channel: 'ديوان الخدمة المدنية · سهل',
        deliveryMode: 'إلكتروني',
        department: 'مراقبة الموارد البشرية والرواتب',
        requirements: [
          'إصدار شهادة الراتب مباشرة عبر تطبيق سهل أو بوابة الديوان',
          'لبراءة الذمة: إخلاء طرف من المدرسة والعهد المدرسية',
          'تسديد الرسوم الإلكترونية عبر K-Net عند الحاجة',
        ],
        icon: Wallet,
        actionLabel: 'طلب شهادة راتب',
        actionUrl: 'https://portal.csc.gov.kw',
      },
      {
        id: 'transfers_delegation',
        title: 'النقل الداخلي والندب والتكليف لمدارس العاصمة',
        desc: 'تقديم ومتابعة طلبات النقل الداخلي والندب للهيئة التعليمية والإدارية بين مدارس محافظة العاصمة لجميع المراحل.',
        category: 'staff',
        channel: 'البوابة الإلكترونية / الشؤون الإدارية',
        deliveryMode: 'إلكتروني / حضوري',
        department: 'مراقبة شؤون الموظفين والتعيين',
        requirements: [
          'التقديم ضمن المواعيد المعلنة في النشرة السنوية للنقل',
          'تحديد الرغبات المدرسية المعتمدة بمحافظة العاصمة',
          'موافقة الإدارة المدرسية والتوجيه الفني المختص',
        ],
        icon: Users,
        actionLabel: 'بوابة النقل',
        actionUrl: 'https://www.moe.edu.kw',
      },
      {
        id: 'supervision_evaluation',
        title: 'التوجيه الفني وتقارير تقييم الكفاءة والتظلمات',
        desc: 'متابعة التواجيه الفنية للمواد الدراسية، الترشيح للوظائف الإشرافية، الدورات التدريبية، وتظلمات تقييم الكفاءة.',
        category: 'staff',
        channel: 'الشؤون التعليمية والتوجيه الفني',
        deliveryMode: 'إلكتروني / حضوري',
        department: 'إدارة الشؤون التعليمية والتوجيه',
        requirements: [
          'تقديم التظلم خلال المدة القانونية المحددة من إعلان التقييم',
          'إرفاق نسخة من القرار أو الشهادات الداعمة للطلب',
          'متابعة البريد الرسمي وتطبيق سهل لنتيجة اللجنة',
        ],
        icon: ClipboardCheck,
        actionLabel: 'الخدمات التعليمية',
        actionUrl: 'https://www.moe.edu.kw',
      },
      {
        id: 'students_certificates',
        title: 'شؤون الطلبة وتصديق الشهادات ونقل الملفات',
        desc: 'تصديق الشهادات الدراسية، التسجيل والنقل بين مدارس العاصمة، معادلة الشهادات، واستخراج بدل فاقد للشهادة.',
        category: 'schools',
        channel: 'مراقبة الامتحانات وشؤون الطلبة',
        deliveryMode: 'إلكتروني / حضوري',
        department: 'مراقبة الامتحانات وشؤون الطلبة',
        requirements: [
          'البطاقة المدنية للطالب وولي الأمر (أو هويتي)',
          'الشهادة الدراسية الأصلية أو التسلسل الدراسي المطلوب تصديقه',
          'براءة ذمة من المدرسة السابقة عند طلب نقل الملف',
        ],
        icon: GraduationCap,
        actionLabel: 'خدمات الطلبة',
        actionUrl: 'https://www.moe.edu.kw',
      },
      {
        id: 'engineering_maintenance',
        title: 'الشؤون الهندسية والصيانة والتجهيزات المدرسية',
        desc: 'استقبال بلاغات الصيانة الطارئة لمدارس العاصمة (تكييف، كهرباء، سباكة)، وتوريد الكتب والأثاث والتجهيزات.',
        category: 'schools',
        channel: 'المبنى الفني · شرق',
        deliveryMode: 'إلكتروني / حضوري',
        department: 'مراقبة الصيانة والشؤون الهندسية',
        requirements: [
          'تحديد اسم المدرسة ورقم القاعدة المدرسية (DB_No)',
          'وصف العطل أو الاحتياج وتصنيف الأولوية (طارئ / دوري)',
          'اعتماد مدير المدرسة أو المدير المساعد للشؤون الإدارية',
        ],
        icon: Wrench,
        actionLabel: 'نظام البلاغات',
        actionUrl: 'https://www.moe.edu.kw',
      },
    ],
    []
  );

  // Official Building Floors & Internal Departments Directory (G to 14)
  const departments: DistrictDepartmentItem[] = useMemo(
    () =>
      CAPITAL_DISTRICT_FLOORS.map((floor) => ({
        name: getFloorDepartmentsSummary(floor),
        floor: floor.floorNameAr,
        ext: `دور ${floor.floorCode}`,
        scope: floor.summaryAr,
      })),
    []
  );

  const categoryTabs: Array<{ id: ServiceCategory; label: string; count: number }> = useMemo(
    () => [
      { id: 'all', label: 'الكل', count: servicesList.length },
      {
        id: 'staff',
        label: 'شؤون الموظفين والمعلمين',
        count: servicesList.filter((s) => s.category === 'staff').length,
      },
      {
        id: 'digital',
        label: 'المواعيد وسهل',
        count: servicesList.filter((s) => s.category === 'digital').length,
      },
      {
        id: 'schools',
        label: 'الطلبة والصيانة',
        count: servicesList.filter((s) => s.category === 'schools').length,
      },
    ],
    [servicesList]
  );

  const filteredServices = useMemo(() => {
    const q = externalSearchQuery.trim().toLowerCase();
    return servicesList.filter((svc) => {
      if (selectedCategory !== 'all' && svc.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        svc.title.toLowerCase().includes(q) ||
        svc.desc.toLowerCase().includes(q) ||
        svc.channel.toLowerCase().includes(q) ||
        svc.department.toLowerCase().includes(q) ||
        svc.deliveryMode.toLowerCase().includes(q) ||
        svc.requirements.some((req) => req.toLowerCase().includes(q)) ||
        'العاصمة شرق'.includes(q)
      );
    });
  }, [servicesList, selectedCategory, externalSearchQuery]);

  return (
    <section
      id="capital-district-sharq-section"
      className={`rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden ${className}`}
    >
      {/* Clean Executive Light/Dark Adaptive Header */}
      <div className="px-4 sm:px-6 py-5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                محافظة العاصمة · شرق
              </span>
              <span aria-hidden="true">·</span>
              <span>دليل محدث للخدمات والمعاملات</span>
            </div>

            <h3 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white">
              خدمات وموقع منطقة العاصمة التعليمية (شرق)
            </h3>

            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              دليل شامل للمعاملات الإلكترونية والحضورية في مقر منطقة العاصمة (شرق) مع قنوات التقديم عبر سهل ومتى وديوان الخدمة، والخريطة التفاعلية وأرقام الاستقبال.
            </p>
          </div>

          {/* Primary Header Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={googleMapsDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="whitespace-nowrap h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              title="فتح خط السير في Google Maps"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>الاتجاهات عبر قوقل ماب</span>
            </a>

            <button
              type="button"
              onClick={handleCopyLocation}
              className="whitespace-nowrap h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              title="نسخ عنوان ورابط قوقل ماب"
            >
              {copiedLocation ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedLocation ? 'تم نسخ الموقع' : 'نسخ الموقع'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Zone A: Map + Updated Reception & Hours Panel */}
        <div className="lg:col-span-4 flex flex-col gap-3.5">
          {/* Interactive Map Frame */}
          <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 h-[250px] sm:h-[275px]">
            <iframe
              title="خريطة موقع منطقة العاصمة التعليمية شرق - قوقل ماب"
              src={embedMapUrl}
              width="100%"
              height="100%"
              style={{ border: 0 }}
              allowFullScreen={false}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full"
            />

            <div className="absolute bottom-2.5 inset-x-2.5 flex items-center gap-2">
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 px-3 rounded-lg bg-white/95 dark:bg-slate-900/95 hover:bg-white text-slate-900 dark:text-white text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-700 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">فتح في خرائط قوقل</span>
              </a>

              <a
                href={googleMapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shrink-0"
                title="بدء الملاحة الفورية"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>الملاحة</span>
              </a>
            </div>
          </div>

          {/* Location, Updated Hours & Direct Phones */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 divide-y divide-slate-200/80 dark:divide-slate-700/70 text-xs">
            {/* Address */}
            <div className="p-3.5 flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
                <p className="font-bold text-slate-900 dark:text-white">المقر الميداني</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {addressText}
                </p>
              </div>
            </div>

            {/* Updated Working & Visitor Hours */}
            <div className="p-3.5 flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1 flex-1 min-w-0">
                <p className="font-bold text-slate-900 dark:text-white">مواعيد العمل والاستقبال</p>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>استقبال المراجعين (متى)</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    7:30 ص – 1:30 م
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>الدوام المرن (أحد – خميس)</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    7:00 ص – 3:00 م
                  </span>
                </div>
              </div>
            </div>

            {/* Direct Phone Directory with Call & Copy */}
            <div className="p-3.5 space-y-2">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <PhoneCall className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>أرقام التواصل المباشر</span>
              </div>

              <div className="space-y-1.5">
                {contactPhones.map((item) => {
                  const isCopied = copiedPhone === item.number;
                  return (
                    <div
                      key={item.number}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    >
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                        {item.label}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={`tel:${item.number}`}
                          className="font-mono text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400 hover:underline"
                          title={`اتصال بالرقم ${item.number}`}
                        >
                          {item.number}
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyPhone(item.number)}
                          className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="نسخ الرقم"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Zone B: Updated Services & Transactions Grid */}
        <div className="lg:col-span-8 flex flex-col justify-between gap-4">
          <div className="space-y-3.5">
            {/* Section Title + Segmented Category Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>الخدمات والمعاملات المتاحة بموقع منطقة العاصمة (شرق)</span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  اضغط «المتطلبات» في أي خدمة لعرض المستندات وقناة الإنجاز قبل المراجعة
                </p>
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                عرض {filteredServices.length} من {servicesList.length} خدمات
              </span>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {categoryTabs.map((tab) => {
                const isActive = selectedCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedCategory(tab.id)}
                    className={`whitespace-nowrap shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 border ${
                      isActive
                        ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        isActive ? 'text-emerald-300 dark:text-emerald-100' : 'text-slate-400'
                      }`}
                    >
                      ({tab.count})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Services Grid or Clean Empty State */}
            {filteredServices.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredServices.map((svc) => {
                  const IconComponent = svc.icon;
                  const isExpanded = expandedServiceId === svc.id;
                  return (
                    <div
                      key={svc.id}
                      className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 dark:hover:border-emerald-500/50 transition-colors flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        {/* Icon + Metadata Line */}
                        <div className="flex items-start gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <IconComponent className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                              <span className="text-emerald-700 dark:text-emerald-400">
                                {svc.deliveryMode}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{svc.channel}</span>
                            </div>
                            <h5 className="text-xs font-bold text-slate-900 dark:text-white leading-snug mt-0.5">
                              {svc.title}
                            </h5>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {svc.desc}
                        </p>

                        {/* Expandable Requirements Panel */}
                        {isExpanded && (
                          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1.5 text-[11px]">
                            <p className="font-bold text-slate-800 dark:text-slate-200">
                              الجهة المختصة: <span className="font-normal text-slate-600 dark:text-slate-300">{svc.department}</span>
                            </p>
                            <ul className="space-y-1 text-slate-600 dark:text-slate-300 list-disc list-inside pr-0.5 leading-relaxed">
                              {svc.requirements.map((req, idx) => (
                                <li key={idx}>{req}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      {/* Card Footer Actions */}
                      <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedServiceId(isExpanded ? null : svc.id)
                          }
                          className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <span>{isExpanded ? 'إخفاء المتطلبات' : 'المتطلبات والخطوات'}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        <a
                          href={svc.actionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="whitespace-nowrap text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 flex items-center gap-1 transition-colors"
                        >
                          <span>{svc.actionLabel}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-center space-y-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  لا توجد معاملات مطابقة للتصفية الحالية
                </p>
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    عرض جميع خدمات العاصمة (شرق)
                  </button>
                )}
              </div>
            )}
          </div>

          {/* District Departments & Directory Action Bar */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>الأقسام الداخلية وتوزيع الأدوار بمبنى العاصمة ({departments.length} دوراً)</span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                من الدور الأرضي (G) والميزانين (M1 · M2) حتى مكتب المدير العام (الدور 14)
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="flex-1 sm:flex-initial whitespace-nowrap px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>دليل الأقسام الداخلي</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              {onOpenSchoolsDirectory && (
                <button
                  type="button"
                  onClick={onOpenSchoolsDirectory}
                  className="whitespace-nowrap px-3.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <School className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>مدارس العاصمة</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Modal for Internal Departments & Visitor Guidance */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    دليل الأقسام والمراجعين — منطقة العاصمة التعليمية (شرق)
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    توزيع الأدوار، التحويلات الداخلية، وإرشادات المراجعة المعتمدة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5">
              {/* Internal Departments List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>توزيع الأقسام والمكاتب بمبنى منطقة العاصمة (شرق)</span>
                  </h4>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {departments.length} دوراً
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {departments.map((dept, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-bold text-slate-900 dark:text-slate-100 leading-snug">
                          {dept.name}
                        </p>
                        <span className="text-[10px] font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                          {dept.ext}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {dept.floor} · {dept.scope}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Updated Visitor Instructions */}
              <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-bold">
                  <Info className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>إرشادات المراجعة المحدثة لموقع منطقة العاصمة (شرق):</span>
                </div>
                <ul className="text-[11px] text-slate-700 dark:text-slate-300 space-y-1.5 list-disc list-inside leading-relaxed pr-1">
                  <li>
                    تحقق أولاً من إمكانية إنجاز معاملتك إلكترونياً عبر <strong>تطبيق سهل</strong> أو <strong>بوابة ديوان الخدمة المدنية</strong> (شهادات الراتب، التدرج الوظيفي، الاستعلام عن الإجازات).
                  </li>
                  <li>
                    للمعاملات التي تتطلب حضوراً شخصياً يجب حجز موعد مسبق عبر <strong>منصة متى (Meta)</strong> واختيار «منطقة العاصمة التعليمية».
                  </li>
                  <li>
                    إحضار <strong>البطاقة المدنية الأصلية</strong> أو إظهارها عبر تطبيق <strong>هويتي</strong> عند الاستقبال.
                  </li>
                  <li>
                    مواعيد استقبال المراجعين من الأحد إلى الخميس (<span className="font-mono tabular-nums font-bold">7:30 ص – 1:30 م</span>)، وللاستفسار قبل الحضور: <strong className="font-mono tabular-nums">22401234</strong> أو <strong className="font-mono tabular-nums">1803888</strong>.
                  </li>
                </ul>
              </div>

              {/* Direct Map Launch Actions */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-right">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    الوصول إلى مبنى منطقة العاصمة (شرق)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {addressText}
                  </p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                  <a
                    href={googleMapsDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 sm:flex-initial whitespace-nowrap px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>تشغيل الملاحة</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyLocation}
                    className="whitespace-nowrap px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    {copiedLocation ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedLocation ? 'تم النسخ' : 'نسخ الرابط'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
