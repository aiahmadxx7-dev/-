/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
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
  Sparkles,
  ChevronRight,
  Info,
  Layers,
  School,
  Share2,
  Maximize2,
  X
} from 'lucide-react';

interface CapitalDistrictSharqCardProps {
  onOpenSchoolsDirectory?: () => void;
  className?: string;
  externalSearchQuery?: string;
}

export const CapitalDistrictSharqCard: React.FC<CapitalDistrictSharqCardProps> = ({
  onOpenSchoolsDirectory,
  className = '',
  externalSearchQuery = '',
}) => {
  const [copiedLocation, setCopiedLocation] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'map' | 'services' | 'departments'>('map');

  // Google Maps Coordinates & Queries for Capital Educational District - Sharq
  const mapQuery = encodeURIComponent('منطقة العاصمة التعليمية الكويت شرق');
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;
  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`;
  const embedMapUrl = `https://maps.google.com/maps?q=${mapQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

  const addressText = 'محافظة العاصمة - منطقة شرق - شارع الشهداء / بالقرب من مجمع الوزارات';
  const mainPhone1 = '22401234';
  const mainPhone2 = '25712345';
  const customerServicePhone = '1888812';

  const handleCopyLocation = () => {
    const text = `موقع منطقة العاصمة التعليمية (شرق):\n${addressText}\nرابط قوقل ماب: ${googleMapsUrl}`;
    navigator.clipboard.writeText(text);
    setCopiedLocation(true);
    setTimeout(() => setCopiedLocation(false), 2500);
  };

  const handleCopyPhone = (phone: string) => {
    navigator.clipboard.writeText(phone);
    setCopiedPhone(phone);
    setTimeout(() => setCopiedPhone(null), 2000);
  };

  // 6 Essential Services of Capital Educational District
  const servicesList = [
    {
      id: 'appointment',
      title: 'حجز موعد مراجع (منصة متى - العاصمة)',
      desc: 'حجز موعد مسبق لمراجعة الشؤون التعليمية، شؤون الموظفين، أو خدمة المراجعين بمبنى شرق.',
      icon: Calendar,
      badge: 'إلزامي للمراجعة',
      actionLabel: 'حجز الموعد',
      actionUrl: 'https://meta.e.gov.kw',
    },
    {
      id: 'transfers',
      title: 'طلبات النقل الداخلي لمدارس العاصمة',
      desc: 'متابعة شواغر المعلمين والإداريين وتقديم طلبات النقل بين مدارس محافظة العاصمة لجميع المراحل.',
      icon: Users,
      badge: 'الهيئة التعليمية',
      actionLabel: 'بوابة النقل',
      actionUrl: 'https://moe.edu.kw',
    },
    {
      id: 'leaves',
      title: 'قسم الإجازات والدوام والاستئذانات',
      desc: 'مراجعة رصيد الإجازات المرضية والدورية، إشعارات الغياب، وكشوف البصمة والتكليفات الرسمية.',
      icon: FileCheck2,
      badge: 'الموارد البشرية',
      actionLabel: 'دخول الخدمة',
      actionUrl: 'https://portal.csc.gov.kw',
    },
    {
      id: 'clearance',
      title: 'براءة الذمة والتدرج الوظيفي',
      desc: 'إصدار شهادات لمن يهمه الأمر، بيان التدرج الوظيفي، وبراءة الذمة للمعلمين المنقولين أو المتقاعدين.',
      icon: Sparkles,
      badge: 'الشهادات والكتب',
      actionLabel: 'طلب شهادة',
      actionUrl: 'https://moe.edu.kw',
    },
    {
      id: 'students',
      title: 'شؤون الطلبة وتصديق الشهادات الدراسية',
      desc: 'تصديق شهادات الثانوية العامة والمتوسطة، معادلة الشهادات الأجنبية، ونقل ملفات الطلاب بمدارس العاصمة.',
      icon: School,
      badge: 'الخدمات الطلابية',
      actionLabel: 'معادلة الشهادات',
      actionUrl: 'https://moe.edu.kw',
    },
    {
      id: 'maintenance',
      title: 'الشؤون الهندسية والصيانة والتجهيزات (شرق)',
      desc: 'استقبال بلاغات الصيانة الطارئة لمدارس العاصمة وتوفير الكتب الدراسية والأثاث المدرسي.',
      icon: Building2,
      badge: 'الصيانة والتجهيز',
      actionLabel: 'بلاغات الصيانة',
      actionUrl: 'https://moe.edu.kw',
    },
  ];

  // Key Internal Departments in Capital District HQ
  const departments = [
    { name: 'مكتب مدير عام منطقة العاصمة التعليمية', floor: 'الدور الأول', ext: '101 - 102' },
    { name: 'إدارة الشؤون التعليمية والتوجيه الفني', floor: 'الدور الثاني', ext: '210 - 215' },
    { name: 'إدارة الشؤون الإدارية (التعيين والرواتب)', floor: 'الدور الأرضي', ext: '301 - 305' },
    { name: 'مراقبة الموارد البشرية وشؤون الموظفين', floor: 'الدور الأول', ext: '320 - 325' },
    { name: 'مراقبة الخدمات العامة والأنشطة الطلابية', floor: 'الدور الأرضي', ext: '410 - 412' },
    { name: 'الشؤون الهندسية والمخازن والصيانة', floor: 'المبنى الفني', ext: '501 - 504' },
  ];

  return (
    <section
      id="capital-district-sharq-section"
      className={`rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-500/30 dark:border-emerald-600/30 shadow-xl overflow-hidden transition-all ${className}`}
    >
      {/* Top Header Banner */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-800 via-teal-800 to-slate-900 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-400/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-emerald-300">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>محافظة العاصمة · شرق</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">Google Maps</span>
            </div>

            <h3 className="text-lg sm:text-xl font-black tracking-tight text-white flex items-center gap-2">
              <span>خدمات وموقع منطقة العاصمة التعليمية (شرق)</span>
            </h3>

            <p className="text-xs text-emerald-100/90 max-w-2xl leading-relaxed">
              المقر الإداري والموقع الميداني لمنطقة العاصمة التعليمية بشرق. تصفح الموقع عبر قوقل ماب، احصل على خط السير والاتجاهات المباشرة، وتعرّف على المعاملات والخدمات المتاحة.
            </p>
          </div>

          {/* Quick Actions Header Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={googleMapsDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-md active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
              title="فتح خط السير في Google Maps"
            >
              <Navigation className="w-4 h-4 fill-current" />
              <span>الاتجاهات عبر Google Maps</span>
            </a>

            <button
              type="button"
              onClick={handleCopyLocation}
              className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/20 text-white font-bold text-xs border border-white/20 backdrop-blur-sm transition-all flex items-center gap-1.5 cursor-pointer"
              title="نسخ عنوان ورابط قوقل ماب"
            >
              {copiedLocation ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLocation ? 'تم النسخ!' : 'نسخ الموقع'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Grid: Map on Left / Info & Services on Right */}
      <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Zone A: Interactive Google Map Box (5 Columns on Desktop) */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-3.5">
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-md bg-slate-100 dark:bg-slate-800 h-[280px] sm:h-[320px] group">
            {/* Embedded Google Map */}
            <iframe
              title="خريطة موقع منطقة العاصمة التعليمية شرق - قوقل ماب"
              src={embedMapUrl}
              width="100%"
              height="100%"
              style={{ border: 0 }}
              allowFullScreen={false}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full filter saturate-105"
            />

            {/* Floating Label Over Map */}
            <div className="absolute top-3 right-3 bg-slate-900/90 text-white backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/20 text-xs font-bold flex items-center gap-2 shadow-lg">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              <span>مبنى منطقة العاصمة (شرق)</span>
            </div>

            {/* Bottom Floating Map Actions */}
            <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 px-3 rounded-xl bg-white/95 dark:bg-slate-900/95 hover:bg-white text-slate-900 dark:text-white text-xs font-bold shadow-lg flex items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-700 backdrop-blur-sm transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5 text-emerald-600" />
                <span>تكبير الخريطة وتطبيق قوقل ماب</span>
              </a>

              <a
                href={googleMapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg flex items-center justify-center gap-1.5 transition-all"
                title="بدء الملاحة الفورية"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">بدء الملاحة</span>
              </a>
            </div>
          </div>

          {/* Quick Location & Office Hours Metadata Card */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-slate-900 dark:text-white">العنوان الميداني الدقيق:</span>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
                  {addressText}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70 text-[11px] text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                <span>الدوام الرسمي: الأحد - الخميس (7:30 ص - 2:00 م)</span>
              </div>
            </div>

            {/* Direct Phone Numbers */}
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <PhoneCall className="w-3.5 h-3.5 text-emerald-600" />
                <span className="font-bold text-slate-800 dark:text-slate-200">هواتف الاستقبال:</span>
              </div>
              <div className="flex items-center gap-1.5">
                <a
                  href={`tel:${mainPhone1}`}
                  className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-mono font-bold hover:bg-emerald-200 transition-colors"
                  title="اتصال بهاتف 22401234"
                >
                  {mainPhone1}
                </a>
                <a
                  href={`tel:${mainPhone2}`}
                  className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-mono font-bold hover:bg-emerald-200 transition-colors"
                  title="اتصال بهاتف 25712345"
                >
                  {mainPhone2}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Zone B: Capital Educational District Services Grid (7 Columns on Desktop) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-emerald-600" />
              <span>الخدمات والمعاملات المتاحة بموقع منطقة العاصمة (شرق)</span>
            </h4>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {servicesList.length} خدمات معتمدة
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {servicesList
              .filter((svc) => {
                const q = externalSearchQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                  svc.title.toLowerCase().includes(q) ||
                  svc.desc.toLowerCase().includes(q) ||
                  svc.badge.toLowerCase().includes(q) ||
                  'العاصمة شرق'.includes(q)
                );
              })
              .map((svc) => {
              const IconComponent = svc.icon;
              return (
                <div
                  key={svc.id}
                  className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 hover:bg-white dark:hover:bg-slate-800/80 transition-all flex flex-col justify-between group shadow-xs"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <IconComponent className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                        {svc.badge}
                      </span>
                    </div>

                    <h5 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                      {svc.title}
                    </h5>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {svc.desc}
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 font-medium">موقع شرق</span>
                    <a
                      href={svc.actionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
                    >
                      <span>{svc.actionLabel}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* District Departments & Directory Action Bar */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-right">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-emerald-600" />
                <span>أقسام ومكاتب مبنى منطقة العاصمة التعليمية (شرق)</span>
              </p>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                الشؤون الإدارية، الشؤون التعليمية، التوجيه الفني، ومخازن التجهيزات
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
              >
                <span>دليل الأقسام الداخلي</span>
                <ChevronRight className="w-3.5 h-3.5 rotate-180" />
              </button>

              {onOpenSchoolsDirectory && (
                <button
                  type="button"
                  onClick={onOpenSchoolsDirectory}
                  className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <School className="w-3.5 h-3.5 text-emerald-600" />
                  <span>مدارس العاصمة</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Modal for Expanded Capital District Details */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md animate-fade-in overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-emerald-700 to-slate-900 text-white">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    دليل موقع وخدمات منطقة العاصمة التعليمية (شرق)
                  </h3>
                  <p className="text-xs text-emerald-100">
                    العاصمة · خريطة Google Maps والأقسام الإدارية
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
              {/* Internal Departments List */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  <span>توزيع الأقسام والمكاتب بمبنى منطقة العاصمة (شرق):</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {departments.map((dept, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-800 dark:text-slate-100">{dept.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{dept.floor}</p>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-bold">
                        داخلي: {dept.ext}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Step by Step Visitor Guide for Capital District in Sharq */}
              <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-bold">
                  <Info className="w-4 h-4 text-amber-600" />
                  <span>إرشادات مراجعة مبنى منطقة العاصمة التعليمية بشرق:</span>
                </div>
                <ul className="text-[11px] text-slate-700 dark:text-slate-300 space-y-1.5 list-disc list-inside leading-relaxed pr-1">
                  <li>يجب حجز موعد مسبق عبر <strong>منصة متى (Meta)</strong> واختيار «منطقة العاصمة التعليمية».</li>
                  <li>إحضار <strong>البطاقة المدنية الأصلية</strong> سارية المفعول.</li>
                  <li>تتوفر مواقف سيارات مخصصة للمراجعين بالقرب من شارع الشهداء ومجمع الوزارات في شرق.</li>
                  <li>لأي استفسار قبل التوجه للمبنى يمكن الاتصال على هاتف البدالة: <strong className="font-mono">{mainPhone1}</strong>.</li>
                </ul>
              </div>

              {/* Direct Map Launch Actions */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-right">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    فتح الموقع في تطبيق Google Maps
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    يعمل مباشرة على أجهزة iPhone و Android مع توجيه الملاحة خطوة بخطوة
                  </p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <a
                    href={googleMapsDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm"
                  >
                    <Navigation className="w-4 h-4" />
                    <span>تشغيل الملاحة</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyLocation}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors"
                  >
                    {copiedLocation ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLocation ? 'تم النسخ' : 'نسخ الرابط'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer"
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
