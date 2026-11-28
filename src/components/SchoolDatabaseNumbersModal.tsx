/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  X,
  Search,
  School,
  Copy,
  Check,
  FileDown,
  Building,
  Filter,
  CheckCircle2,
  ExternalLink,
  BookOpen,
} from 'lucide-react';
import {
  OFFICIAL_KUWAIT_SCHOOLS_DB,
  OFFICIAL_SCHOOLS_DB_PDF_PATH,
  SchoolDbRecord,
  searchSchoolsDb,
} from '../data/kuwaitSchoolsDbData.ts';
import { SchoolStageType } from '../types.ts';

interface SchoolDatabaseNumbersModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectSchool?: (school: SchoolDbRecord) => void;
}

export const SchoolDatabaseNumbersModal: React.FC<SchoolDatabaseNumbersModalProps> = ({
  isOpen,
  onClose,
  onSelectSchool,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'الكل' | 'رياض أطفال' | 'ابتدائي' | 'متوسط' | 'ثانوي'>('الكل');
  const [genderFilter, setGenderFilter] = useState<'الكل' | 'بنين' | 'بنات' | 'مشترك'>('الكل');
  const [copiedDbNo, setCopiedDbNo] = useState<string | null>(null);

  // Filter and search
  const filteredSchools = useMemo(() => {
    return searchSchoolsDb(searchQuery, stageFilter, genderFilter);
  }, [searchQuery, stageFilter, genderFilter]);

  // Stage statistics
  const stageStats = useMemo(() => {
    return {
      total: OFFICIAL_KUWAIT_SCHOOLS_DB.length,
      kindergarten: OFFICIAL_KUWAIT_SCHOOLS_DB.filter((s) => s.stage === 'رياض أطفال').length,
      primary: OFFICIAL_KUWAIT_SCHOOLS_DB.filter((s) => s.stage === 'ابتدائي').length,
      intermediate: OFFICIAL_KUWAIT_SCHOOLS_DB.filter((s) => s.stage === 'متوسط').length,
      secondary: OFFICIAL_KUWAIT_SCHOOLS_DB.filter((s) => s.stage === 'ثانوي').length,
    };
  }, []);

  if (!isOpen) return null;

  const handleCopy = (dbNo: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(dbNo);
    setCopiedDbNo(dbNo);
    setTimeout(() => {
      setCopiedDbNo(null);
    }, 2000);
  };

  const handleChoose = (school: SchoolDbRecord) => {
    if (onSelectSchool) {
      onSelectSchool(school);
      onClose();
    }
  };

  const stageBadgeColors: Record<SchoolStageType, string> = {
    'رياض أطفال': 'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/40 dark:text-pink-300 dark:border-pink-800',
    'ابتدائي': 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
    'متوسط': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    'ثانوي': 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-3xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-emerald-500/10 via-transparent to-transparent flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
              <Building className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  أرقام القواعد المدرسية الرسمية (DB_No)
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 font-mono">
                  {filteredSchools.length} مدرسة
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                دليل أرقام قواعد مدارس العاصمة مع بحث فوري واحترافي
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={OFFICIAL_SCHOOLS_DB_PDF_PATH}
              target="_blank"
              rel="noopener noreferrer"
              download="أرقام_القواعد_المدرسية_الكويت.pdf"
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
              title="تحميل الملف الأصلي PDF"
            >
              <FileDown className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">تحميل الملف (PDF)</span>
            </a>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search & Filters Controls */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3 bg-slate-50/50 dark:bg-slate-800/30">
          
          {/* Main Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-emerald-600 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث برقم القاعدة المدرسية (مثال: 1303 أو 1003) أو اسم المدرسة أو المنطقة..."
              className="w-full pr-10 pl-24 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 shadow-xs"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded-lg"
              >
                مسح
              </button>
            )}
          </div>

          {/* Stages Tabs Filters */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
              {(
                [
                  { id: 'الكل', label: `الكل (${stageStats.total})` },
                  { id: 'رياض أطفال', label: `👶 رياض أطفال (${stageStats.kindergarten})` },
                  { id: 'ابتدائي', label: `🎒 ابتدائي (${stageStats.primary})` },
                  { id: 'متوسط', label: `📚 متوسط (${stageStats.intermediate})` },
                  { id: 'ثانوي', label: `🎓 ثانوي (${stageStats.secondary})` },
                ] as const
              ).map((tab) => {
                const isActive = stageFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStageFilter(tab.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs whitespace-nowrap font-medium transition-all cursor-pointer ${
                      isActive
                        ? 'bg-emerald-600 text-white font-bold shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Gender Sub-Filter */}
            <div className="flex items-center gap-1 bg-white dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px]">
              {(['الكل', 'بنين', 'بنات', 'مشترك'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenderFilter(g)}
                  className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                    genderFilter === g
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results List */}
        <div className="p-4 flex-1 overflow-y-auto space-y-2">
          {filteredSchools.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-2">
              <Building className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                لم يتم العثور على مدرسة مطابقة
              </p>
              <p className="text-xs text-slate-400">
                تأكد من رقم القاعدة أو اسم المدرسة أو قم بإلغاء التصفية للبحث في كافة المراحل
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setStageFilter('الكل');
                  setGenderFilter('الكل');
                }}
                className="mt-2 text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
              >
                إعادة ضبط البحث
              </button>
            </div>
          ) : (
            filteredSchools.map((item) => {
              const isCopied = copiedDbNo === item.dbNo;
              return (
                <div
                  key={`${item.stage}-${item.dbNo}-${item.no}`}
                  onClick={() => handleChoose(item)}
                  className={`p-3 sm:p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    onSelectSchool ? 'cursor-pointer hover:border-emerald-400 hover:shadow-xs' : ''
                  } bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/80 hover:bg-slate-50/50 dark:hover:bg-slate-800`}
                >
                  {/* Right side: School details */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center font-mono shrink-0">
                      #{item.no}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {item.name}
                        </h4>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-md border font-medium ${
                            stageBadgeColors[item.stage]
                          }`}
                        >
                          {item.stage}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {item.gender}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          📍 {item.area}
                        </span>
                        <span>·</span>
                        <span className="truncate">{item.district}</span>
                      </div>
                    </div>
                  </div>

                  {/* Left side: DB No badge and copy action */}
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-left">
                      <span className="block text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                        رقم القاعدة DB_No
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleCopy(item.dbNo, e)}
                        className={`mt-0.5 px-3 py-1.5 rounded-xl font-mono text-sm sm:text-base font-black flex items-center gap-1.5 transition-all cursor-pointer ${
                          isCopied
                            ? 'bg-emerald-600 text-white shadow-md'
                            : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 dark:text-emerald-300 dark:border-emerald-700'
                        }`}
                        title="انقر لنسخ رقم القاعدة"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 opacity-60" />
                            <span>{item.dbNo}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {onSelectSchool && (
                      <button
                        type="button"
                        onClick={() => handleChoose(item)}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-emerald-600 hover:text-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer text-xs font-bold"
                        title="اختيار هذه المدرسة للمهمة"
                      >
                        اختيار
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-600" />
            <span>
              ملف أرقام القواعد الرسمي المعتمد · العاصمة
            </span>
          </div>
          <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
            {filteredSchools.length} من أصل {stageStats.total} مدرسة
          </span>
        </div>
      </div>
    </div>
  );
};
