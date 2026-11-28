/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { SchoolItem, SchoolStageType, KUWAIT_EDUCATIONAL_DISTRICTS, SCHOOL_STAGES } from '../types.ts';
import { X, School, Plus, Trash2, Search, Check, Lock, Crown, Building, ArrowLeft } from 'lucide-react';

import { addSchool, deleteSchool } from '../utils/storage.ts';

interface SchoolsDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  schools: SchoolItem[];
  isAdmin?: boolean;
  onSchoolsChanged: () => void;
  onSelectSchool?: (schoolName: string, stage: SchoolStageType, district: string) => void;
  onOpenSchoolsDbModal?: () => void;
}

export const SchoolsDirectoryModal: React.FC<SchoolsDirectoryModalProps> = ({
  isOpen,
  onClose,
  schools,
  isAdmin = false,
  onSchoolsChanged,
  onSelectSchool,
  onOpenSchoolsDbModal,
}) => {

  const [activeStage, setActiveStage] = useState<SchoolStageType>('ابتدائي');
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newDistrict, setNewDistrict] = useState<string>('منطقة العاصمة التعليمية');
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const stageIcons: Record<SchoolStageType, string> = {
    'رياض أطفال': '👶',
    'ابتدائي': '🎒',
    'متوسط': '📚',
    'ثانوي': '🎓',
  };

  const handleAddSchool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSchoolName.trim()) return;

    addSchool(newSchoolName.trim(), activeStage, newDistrict);
    setNewSchoolName('');
    onSchoolsChanged();
  };

  const handleDelete = (id: string) => {
    deleteSchool(id);
    onSchoolsChanged();
  };

  const currentStageSchools = schools.filter(
    (s) =>
      s.stage === activeStage &&
      (s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.district && s.district.toLowerCase().includes(searchQuery.toLowerCase())))
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
              <School className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                دليل المدارس حسب المراحل التعليمية
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                إدارة واستعراض أسماء المدارس تحت كل مرحلة في العاصمة
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Quick Access to Official DB Numbers */}
          {onOpenSchoolsDbModal && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between gap-3 shadow-md">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
                  <Building className="w-4 h-4 text-white" />
                </span>
                <div>
                  <h4 className="text-xs font-bold">ملف أرقام القواعد المدرسية الرسمية (DB_No)</h4>
                  <p className="text-[10px] text-emerald-100">بحث فوري برقم القاعدة أو اسم المدرسة والمرحلة</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSchoolsDbModal();
                }}
                className="px-3 py-1.5 rounded-xl bg-white text-emerald-800 text-xs font-bold hover:bg-emerald-50 transition-colors shadow-sm flex items-center gap-1 cursor-pointer"
              >
                <span>فتح الدليل</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 4 Stages Tabs */}

          <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
            {SCHOOL_STAGES.map((stage) => {
              const isActive = activeStage === stage;
              const count = schools.filter((s) => s.stage === stage).length;
              return (
                <button
                  key={stage}
                  type="button"
                  onClick={() => setActiveStage(stage)}
                  className={`py-2 px-1 text-center rounded-xl transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 font-medium'
                  }`}
                >
                  <span className="text-sm block">{stageIcons[stage]}</span>
                  <span className="text-[11px] block mt-0.5 whitespace-nowrap truncate">{stage}</span>
                  <span className="text-[9px] text-slate-400 font-mono tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>

          {/* Add School Form for this active stage */}
          {isAdmin ? (
            <form
              onSubmit={handleAddSchool}
              className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs font-bold text-emerald-900 dark:text-emerald-200">
                <span className="flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-emerald-600" />
                  إضافة مدرسة جديدة تحت مرحلة ({activeStage})
                </span>
                <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 flex items-center gap-0.5">
                  <Crown className="w-2.5 h-2.5" />
                  مدير النظام
                </span>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  required
                  value={newSchoolName}
                  onChange={(e) => setNewSchoolName(e.target.value)}
                  placeholder={`اكتب اسم المدرسة بمرحلة ${activeStage}...`}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newDistrict}
                    onChange={(e) => setNewDistrict(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  >
                    {KUWAIT_EDUCATIONAL_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>

                  <button
                    type="submit"
                    className="w-full py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    حفظ المدرسة
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-500 shrink-0" />
              <span>وضع الاستعراض والاختيار: إضافة أو حذف المدارس محصورة بمدير النظام <strong>المعتمد</strong>. يمكنك اختيار المدارس لمهامك اليومية.</span>
            </div>
          )}

          {/* Search within this stage */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute right-3 top-2.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`البحث في مدارس مرحلة ${activeStage}...`}
              className="w-full pr-8 pl-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          {/* List of Schools under this stage */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
              <span>قائمة المدارس المسجلة ({currentStageSchools.length}):</span>
              {onSelectSchool && <span className="text-[11px] text-emerald-600">اضغط للاختيار للمهمة</span>}
            </div>

            {currentStageSchools.length === 0 ? (
              <p className="text-center py-6 text-xs text-slate-400">
                لا توجد مدارس مسجلة تحت مرحلة {activeStage} حالياً.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {currentStageSchools.map((school) => (
                  <div
                    key={school.id}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-between gap-2"
                  >
                    <div
                      onClick={() => {
                        if (onSelectSchool) {
                          onSelectSchool(school.name, school.stage, school.district || 'منطقة العاصمة التعليمية');
                          onClose();
                        }
                      }}
                      className={`flex-1 min-w-0 ${onSelectSchool ? 'cursor-pointer' : ''}`}
                    >
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {school.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {school.district || 'منطقة العاصمة التعليمية'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {onSelectSchool && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSchool(school.name, school.stage, school.district || 'منطقة العاصمة التعليمية');
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold hover:bg-emerald-500 transition-colors cursor-pointer"
                        >
                          اختيار
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(school.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          title="حذف المدرسة من الدليل (صلاحية مدير النظام)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
