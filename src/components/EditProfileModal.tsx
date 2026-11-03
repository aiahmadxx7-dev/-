/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { UserProfile } from '../types.ts';
import {
  X,
  User,
  CreditCard,
  Building,
  Briefcase,
  Check,
  Crown,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  Palette,
} from 'lucide-react';
import { isUserAdmin } from '../utils/storage.ts';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onSave: (updatedUser: UserProfile) => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  onSave,
}) => {
  const [name, setName] = useState(user.name);
  const [civilId, setCivilId] = useState(user.civilId || user.employeeNumber || '');
  const [jobTitle, setJobTitle] = useState(user.jobTitle);
  const [department, setDepartment] = useState(user.department);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor || 'bg-emerald-600');
  const [role, setRole] = useState<'admin' | 'employee'>(
    user.role === 'admin' || isUserAdmin(user) ? 'admin' : 'employee'
  );
  const [error, setError] = useState<string | null>(null);

  const isAhmedPermanentAdmin =
    user.id === 'user_1' ||
    user.civilId === '290031501234' ||
    user.name === 'أحمد ناجي الحبيشي';

  // Sync state whenever user changes or modal opens
  useEffect(() => {
    setName(user.name);
    setCivilId(user.civilId || user.employeeNumber || '');
    setJobTitle(user.jobTitle);
    setDepartment(user.department);
    setAvatarColor(user.avatarColor || 'bg-emerald-600');
    setRole(user.role === 'admin' || isUserAdmin(user) ? 'admin' : 'employee');
    setError(null);
  }, [user, isOpen]);

  if (!isOpen) return null;

  const colorOptions = [
    { label: 'أخضر زمردي', value: 'bg-emerald-600' },
    { label: 'أزرق كويتي', value: 'bg-blue-600' },
    { label: 'نيلي ملكي', value: 'bg-indigo-600' },
    { label: 'فيروزي بحري', value: 'bg-teal-600' },
    { label: 'ذهبي كهرماني', value: 'bg-amber-600' },
    { label: 'عنابي وقور', value: 'bg-rose-700' },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('يرجى إدخال اسم المستخدم / الموظف');
      return;
    }

    const cleanCivil = civilId.trim();
    if (!cleanCivil) {
      setError('يرجى إدخال الرقم المدني للموظف');
      return;
    }

    if (cleanCivil.length < 5) {
      setError('الرقم المدني قصير جداً (المطلوب الرقم المدني الكويتي)');
      return;
    }

    const finalRole: 'admin' | 'employee' = isAhmedPermanentAdmin ? 'admin' : role;

    const updated: UserProfile = {
      ...user,
      name: name.trim(),
      civilId: cleanCivil,
      employeeNumber: cleanCivil,
      jobTitle: jobTitle.trim() || 'موظف',
      department: department.trim() || 'وزارة التربية',
      avatarColor,
      role: finalRole,
    };

    onSave(updated);
    onClose();
  };

  const isCurrentEffectiveAdmin = isAhmedPermanentAdmin || role === 'admin';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-4">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-md shadow-emerald-950/20">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  تعديل الملف وصلاحية مدير النظام
                </h3>
                {isCurrentEffectiveAdmin ? (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 flex items-center gap-1">
                    <Crown className="w-3 h-3" />
                    مدير النظام
                  </span>
                ) : (
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    حساب موظف
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                تحديث بيانات الملف الوظيفي وصلاحيات مدير النظام لأكثر من مستخدم
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Preview Card */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-br from-slate-50 to-emerald-50/30 dark:from-slate-900 dark:to-emerald-950/20">
          <div className="text-[10px] font-bold text-slate-400 mb-2 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-emerald-500" />
            معاينة بطاقة الموظف الحية:
          </div>
          <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 shadow-sm flex items-center gap-3">
            <div
              className={`relative w-12 h-12 rounded-2xl ${avatarColor} text-white flex items-center justify-center font-bold text-base shadow-sm shrink-0`}
            >
              {name.trim() ? name.trim().charAt(0) : 'م'}
              {isCurrentEffectiveAdmin && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center text-[9px] font-black shadow-xs">
                  ★
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {name.trim() || 'اسم الموظف'}
                </h4>
                {isCurrentEffectiveAdmin ? (
                  <span className="text-[9px] font-black bg-amber-500 text-slate-950 px-1.5 py-0.2 rounded leading-tight flex items-center gap-0.5">
                    <Crown className="w-2.5 h-2.5" />
                    مدير النظام
                  </span>
                ) : (
                  <span className="text-[9px] font-medium bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-1.5 py-0.2 rounded leading-tight">
                    موظف
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                {jobTitle.trim() || 'المسمى الوظيفي'}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1 font-mono">
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                  الرقم المدني: {civilId.trim() || 'الرقم المدني'}
                </span>
                <span>·</span>
                <span className="truncate">{department.trim() || 'القسم'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Name */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              اسم المستخدم / الموظف الكامل:
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                placeholder="مثال: أحمد ناجي الحبيشي"
                className="w-full pl-3 pr-9 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                required
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              الاسم المعتمد في الشهادات، التقارير الرسمية، وكشوف إنجازات العمل.
            </p>
          </div>

          {/* 2. Civil ID */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                الرقم المدني الكويتي (Civil ID):
              </label>
              <span className="text-[10px] font-mono font-bold text-slate-400">
                {civilId.trim().length} أرقام
              </span>
            </div>
            <div className="relative">
              <CreditCard className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                inputMode="numeric"
                value={civilId}
                onChange={(e) => {
                  setCivilId(e.target.value.replace(/[^0-9]/g, ''));
                  setError(null);
                }}
                maxLength={12}
                placeholder="مثال: 290031501234"
                className="w-full pl-3 pr-9 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold tracking-wider focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                required
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              يستخدم كرقم هوية رئيسي لتسجيل الدخول والربط بأنظمة ديوان الخدمة المدنية.
            </p>
          </div>

          {/* 3. Job Title & Department */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                المسمى الوظيفي:
              </label>
              <div className="relative">
                <Briefcase className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="مثال: رئيس قسم متابعة المشاريع"
                  className="w-full pl-3 pr-9 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                الإدارة / القسم:
              </label>
              <div className="relative">
                <Building className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="مثال: إدارة الشؤون التعليمية"
                  className="w-full pl-3 pr-9 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 4. Role & Administrative Privileges (Multi-Admin) */}
          <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-amber-500" />
                <span>دور وصلاحية الحساب في المنظومة (مدير النظام / موظف):</span>
              </label>
              {isAhmedPermanentAdmin && (
                <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-900">
                  مدير نظام دائم
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {/* Admin Role Card */}
              <button
                type="button"
                onClick={() => setRole('admin')}
                className={`p-3 rounded-xl border text-right transition-all flex items-start gap-2.5 cursor-pointer ${
                  role === 'admin'
                    ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/40 ring-2 ring-amber-500/30'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    role === 'admin'
                      ? 'bg-amber-500 text-slate-950'
                      : 'border border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {role === 'admin' ? (
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  ) : (
                    <Crown className="w-3 h-3 text-slate-400" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white">
                    <span>مدير النظام</span>
                    <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-500 text-slate-950">
                      Admin
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    صلاحيات إدارية كاملة (القرارات والنشرات، دليل المدارس، مسح الذاكرة، وإدارة المستخدمين).
                  </p>
                </div>
              </button>

              {/* Employee Role Card */}
              <button
                type="button"
                disabled={isAhmedPermanentAdmin}
                onClick={() => {
                  if (!isAhmedPermanentAdmin) setRole('employee');
                }}
                className={`p-3 rounded-xl border text-right transition-all flex items-start gap-2.5 ${
                  isAhmedPermanentAdmin
                    ? 'opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/40'
                    : role === 'employee'
                    ? 'border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40 ring-2 ring-emerald-500/30 cursor-pointer'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 cursor-pointer'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                    role === 'employee'
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {role === 'employee' ? (
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  ) : (
                    <Briefcase className="w-3 h-3 text-slate-400" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white">
                    <span>حساب موظف</span>
                    <span className="text-[9px] font-medium px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                      Employee
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    صلاحيات الموظف الاعتيادية (إدارة المهام اليومية، جدول الإنجازات الأسبوعي، ومتابعة التعاميم).
                  </p>
                </div>
              </button>
            </div>

            {isAhmedPermanentAdmin && (
              <p className="text-[10px] text-amber-700 dark:text-amber-400 flex items-center gap-1 pt-1 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>حساب (أحمد ناجي الحبيشي) مدير نظام رئيسي دائم لحماية النظام من قفل الصلاحيات.</span>
              </p>
            )}
          </div>

          {/* 5. Avatar Color */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-2">
              <Palette className="w-3.5 h-3.5 text-slate-400" />
              لون ورمز الحساب:
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {colorOptions.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setAvatarColor(c.value)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                    avatarColor === c.value
                      ? 'border-emerald-600 ring-2 ring-emerald-500/30 text-slate-900 dark:text-white font-bold bg-slate-100 dark:bg-slate-800'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full ${c.value} shrink-0`} />
                  <span>{c.label}</span>
                  {avatarColor === c.value && <Check className="w-3 h-3 text-emerald-600" />}
                </button>
              ))}
            </div>
          </div>

          {/* Form Actions */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>حفظ التعديلات</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
