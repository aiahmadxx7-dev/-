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
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Mail,
  Phone,
  Trash2,
} from 'lucide-react';
import {
  isUserAdmin,
  checkUserUniqueness,
  isCivilIdTaken,
  isUserNameTaken,
  cleanExactFullName,
  normalizeKuwaitCivilId,
  isValidKuwaitCivilId,
  getNamePartCount,
  deleteLocalUserAccount,
} from '../utils/storage.ts';
import {
  signInWithGooglePopup,
  pushCloudUser,
  updateSelfCloudUser,
  checkCloudUserUniqueness,
  isGoogleSessionActive,
  deleteSelfAccountFromCloud,
} from '../lib/cloudSync.ts';
import { MinistryOfEducationLogo } from './MinistryOfEducationLogo.tsx';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onSave: (updatedUser: UserProfile) => void;
  onAccountDeleted?: () => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  onSave,
  onAccountDeleted,
}) => {
  const [name, setName] = useState(user.name);
  const [civilId, setCivilId] = useState(user.civilId || user.employeeNumber || '');
  const [jobTitle, setJobTitle] = useState(user.jobTitle);
  const [department, setDepartment] = useState(user.department);
  const [email, setEmail] = useState(user.email || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [avatarColor, setAvatarColor] = useState(user.avatarColor || 'bg-emerald-600');
  const [role, setRole] = useState<'admin' | 'employee'>(
    user.role === 'admin' || isUserAdmin(user) ? 'admin' : 'employee'
  );
  const [pin, setPin] = useState(user.pin || '1234');
  const [isChangingPin, setIsChangingPin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkedFirebaseUid, setLinkedFirebaseUid] = useState<string | undefined>(user.firebaseUid);
  const [isLinkingGoogle, setIsLinkingGoogle] = useState(false);
  const [linkSuccessMsg, setLinkSuccessMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const isAhmedPermanentAdmin =
    user.id === 'user_1' ||
    user.name === 'أحمد ناجي الحبيشي' ||
    user.name === 'مدير النظام';

  // Sync state whenever user changes or modal opens
  useEffect(() => {
    setName(user.name);
    setCivilId(normalizeKuwaitCivilId(user.civilId));
    setJobTitle(user.jobTitle);
    setDepartment(user.department);
    setEmail(user.email || '');
    setPhone(user.phone || '');
    setAvatarColor(user.avatarColor || 'bg-emerald-600');
    setRole(user.role === 'admin' || isUserAdmin(user) ? 'admin' : 'employee');
    setPin(user.pin || '1234');
    setIsChangingPin(false);
    setNewPin('');
    setConfirmPin('');
    setShowPin(false);
    setShowNewPin(false);
    setError(null);
    setLinkedFirebaseUid(user.firebaseUid);
    setLinkSuccessMsg(null);
    setShowDeleteConfirm(false);
    setIsDeletingAccount(false);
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

  const handleLinkGoogleAccount = async () => {
    setError(null);
    setLinkSuccessMsg(null);
    setIsLinkingGoogle(true);
    try {
      const identity = await signInWithGooglePopup();
      const updatedEmail = email.trim() || identity.email || user.email;
      setLinkedFirebaseUid(identity.uid);
      if (!email.trim() && identity.email) {
        setEmail(identity.email);
      }
      const linkedProfile: UserProfile = {
        ...user,
        email: updatedEmail,
        firebaseUid: identity.uid,
      };
      const cloudRes = await pushCloudUser(linkedProfile, true);
      if (cloudRes?.error) {
        setError(cloudRes.error);
        return;
      }
      onSave(cloudRes?.user || linkedProfile);
      setLinkSuccessMsg(`تم ربط ملفك الوظيفي بحساب Google (${identity.email}) بنجاح.`);
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        setError('تعذر إتمام ربط حساب Google حالياً، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setIsLinkingGoogle(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = cleanExactFullName(name);
    if (!cleanName) {
      setError('يرجى إدخال اسم المستخدم / الموظف');
      return;
    }

    if (!isAhmedPermanentAdmin && getNamePartCount(cleanName) < 3) {
      setError('يرجى كتابة الاسم الثلاثي على الأقل (مثال: فهد محمد العازمي) لمنع تشابه الأسماء.');
      return;
    }

    const cleanCivil = normalizeKuwaitCivilId(civilId);
    if ((!isAhmedPermanentAdmin && !cleanCivil) || (cleanCivil && !isValidKuwaitCivilId(cleanCivil))) {
      setError('الرقم المدني الكويتي يجب أن يتكون من 12 رقماً إنجليزياً صحيحاً.');
      return;
    }

    const uniqueness = checkUserUniqueness(cleanName, cleanCivil, user.id, {
      allowShortLegacyName: isAhmedPermanentAdmin,
    });
    if (!uniqueness.valid) {
      setError(uniqueness.error || 'عذراً، هذا الاسم الثلاثي أو الرقم المدني مسجل مسبقاً لموظف آخر.');
      return;
    }

    let finalPin = pin;
    if (isChangingPin || newPin.trim()) {
      const cleanNewPin = newPin.trim();
      if (cleanNewPin.length < 4) {
        setError('الرقم السري الجديد يجب ألا يقل عن 4 أرقام أو خانات');
        return;
      }
      if (cleanNewPin !== confirmPin.trim()) {
        setError('تأكيد الرقم السري غير مطابق للرقم السري الجديد');
        return;
      }
      finalPin = cleanNewPin;
    }

    setIsSaving(true);
    try {
      // Always verify against Cloud SQL
      const cloudCheck = await checkCloudUserUniqueness(cleanName, cleanCivil, user.id);
      if (cloudCheck && !cloudCheck.valid) {
        setError(cloudCheck.error || 'عذراً، هذا الاسم الثلاثي أو الرقم المدني مسجل مسبقاً لموظف آخر.');
        setIsSaving(false);
        return;
      }

      const finalRole: 'admin' | 'employee' = isAhmedPermanentAdmin ? 'admin' : role;

      const updated: UserProfile = {
        ...user,
        name: isAhmedPermanentAdmin ? 'أحمد ناجي الحبيشي' : cleanName,
        civilId: cleanCivil,
        employeeNumber: cleanCivil || user.employeeNumber || 'KW-48291',
        jobTitle: jobTitle.trim() || 'موظف',
        department: department.trim() || 'العاصمة',
        email: email.trim() || user.email || (cleanCivil ? `${cleanCivil}@moe.edu.kw` : 'aiahmadxx7@gmail.com'),
        phone: phone.trim() || user.phone || '+965 9988 1234',
        avatarColor,
        pin: finalPin,
        role: finalRole,
        firebaseUid: linkedFirebaseUid,
      };

      if (!isGoogleSessionActive()) {
        const selfCloudRes = await updateSelfCloudUser(updated, user.pin || '1234');
        if (selfCloudRes?.conflictField && selfCloudRes.error) {
          setError(selfCloudRes.error);
          setIsSaving(false);
          return;
        }
      }

      onSave(updated);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'تعذر حفظ التعديلات بسبب تكرار الاسم الثلاثي أو الرقم المدني.');
    } finally {
      setIsSaving(false);
    }
  };

  const isCurrentEffectiveAdmin = isAhmedPermanentAdmin || role === 'admin';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-4">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
          <div className="flex items-center gap-2.5">
            <div className="p-0.5 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 shadow-xs shrink-0">
              <img
                src="/assets/aistudio/______________50906eb8.jpeg"
                alt="شعار العاصمة - إنجاز"
                className="w-9 h-9 rounded-[10px] object-cover block"
              />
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
                placeholder="مثال: اسم الموظف الثلاثي أو الرباعي"
                className={`w-full pl-3 pr-9 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border ${
                  name.trim() && isUserNameTaken(name, user.id)
                    ? 'border-rose-400 focus:ring-rose-400'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500'
                } text-slate-900 dark:text-white font-bold focus:ring-2 focus:outline-none`}
                required
              />
            </div>
            {cleanExactFullName(name) && isUserNameTaken(name, user.id) ? (
              <p className="text-[10px] font-bold text-rose-500 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>هذا الاسم الثلاثي مسجل أو متشابه إملائياً مع موظف آخر — يرجى كتابة الاسم الرباعي المميز</span>
              </p>
            ) : !isAhmedPermanentAdmin && cleanExactFullName(name) && getNamePartCount(name) < 3 ? (
              <p className="text-[10px] font-bold text-amber-600 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>يرجى إدخال الاسم الثلاثي على الأقل لمنع تشابه الأسماء</span>
              </p>
            ) : cleanExactFullName(name) && cleanExactFullName(name) !== cleanExactFullName(user.name) ? (
              <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-1">
                <Check className="w-3 h-3 shrink-0" />
                <span>الاسم الثلاثي متاح وغير مكرر</span>
              </p>
            ) : null}
            <p className="text-[10px] text-slate-400 mt-1">
              الاسم المعتمد في الشهادات، التقارير الرسمية، وكشوف إنجازات العمل.
            </p>
          </div>

          {/* 2. Civil ID */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                الرقم المدني الكويتي (12 رقماً):
              </label>
              <span className="text-[10px] font-mono tabular-nums font-bold text-slate-400">
                {normalizeKuwaitCivilId(civilId).length} / 12
              </span>
            </div>
            <div className="relative">
              <CreditCard className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                inputMode="numeric"
                value={civilId}
                onChange={(e) => {
                  setCivilId(normalizeKuwaitCivilId(e.target.value).slice(0, 12));
                  setError(null);
                }}
                maxLength={12}
                placeholder="أدخل الرقم المدني المكون من 12 رقماً"
                className={`w-full pl-3 pr-9 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border ${
                  normalizeKuwaitCivilId(civilId) && isCivilIdTaken(civilId, user.id)
                    ? 'border-rose-400 focus:ring-rose-400'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500'
                } text-slate-900 dark:text-white font-mono tabular-nums font-bold tracking-wider focus:ring-2 focus:outline-none`}
                required={!isAhmedPermanentAdmin}
              />
            </div>
            {normalizeKuwaitCivilId(civilId) && isCivilIdTaken(civilId, user.id) ? (
              <p className="text-[10px] font-bold text-rose-500 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>الرقم المدني مسجل مسبقاً لموظف آخر</span>
              </p>
            ) : normalizeKuwaitCivilId(civilId).length > 0 && !isValidKuwaitCivilId(civilId) ? (
              <p className="text-[10px] font-bold text-amber-600 flex items-center gap-1 mt-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>مطلوب إكمال 12 رقماً للرقم المدني الكويتي</span>
              </p>
            ) : null}
            <p className="text-[10px] text-slate-400 mt-1">
              يستخدم كرقم هوية رئيسي لتسجيل الدخول والربط بأنظمة ديوان الخدمة المدنية.
            </p>
          </div>

          {/* Google Account Linking Card */}
          <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  ربط الحساب بمصادقة Google السريعة
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {linkedFirebaseUid
                    ? 'ملفك مرتبط بحساب Google ويمكنك الدخول بنقرة واحدة أو بالرقم المدني.'
                    : 'اربط رقمك المدني بحساب Google للدخول السريع وحفظ بياناتك عبر أجهزتك.'}
                </p>
              </div>
              <button
                type="button"
                disabled={isLinkingGoogle}
                onClick={handleLinkGoogleAccount}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                  linkedFirebaseUid
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 hover:border-emerald-500 shadow-xs'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {isLinkingGoogle
                    ? 'جارٍ الربط...'
                    : linkedFirebaseUid
                    ? 'مرتبط بحساب Google ✓'
                    : 'ربط بحساب Google'}
                </span>
              </button>
            </div>
            {linkSuccessMsg && (
              <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{linkSuccessMsg}</span>
              </p>
            )}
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

          {/* Email & Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                البريد الإلكتروني الوزاري / الرسمي:
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@moe.edu.kw"
                  className="w-full pl-3 pr-9 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono dir-ltr text-right focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                رقم هاتف الواتساب (لاستعادة الرمز السري):
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+965 9988 1234"
                  className="w-full pl-3 pr-9 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono tabular-nums focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                يعتمد هذا الرقم لمطابقة الهوية وإرسال رمز التحقق عبر واتساب عند نسيان الرقم السري.
              </p>
            </div>
          </div>

          {/* 4. PIN / Secret Code Management */}
          <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>الرقم السري للدخول (PIN Code):</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setIsChangingPin(!isChangingPin);
                  if (isChangingPin) {
                    setNewPin('');
                    setConfirmPin('');
                  }
                }}
                className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                  isChangingPin
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 hover:bg-emerald-200'
                }`}
              >
                <Lock className="w-3 h-3" />
                <span>{isChangingPin ? 'إلغاء التغيير' : 'تغيير الرقم السري'}</span>
              </button>
            </div>

            {!isChangingPin ? (
              <div className="flex items-center justify-between bg-white dark:bg-slate-800/80 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">الرقم السري الحالي:</span>
                  <span className="font-mono text-sm font-black tracking-widest text-slate-900 dark:text-white">
                    {showPin ? pin : '••••'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                  title={showPin ? 'إخفاء الرقم السري' : 'إظهار الرقم السري'}
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      الرقم السري الجديد:
                    </label>
                    <span className="text-[10px] text-slate-400">
                      4 أرقام على الأقل (مثال: 5566 أو رمز خاص)
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type={showNewPin ? 'text' : 'password'}
                      value={newPin}
                      onChange={(e) => {
                        setNewPin(e.target.value);
                        setError(null);
                      }}
                      placeholder="أدخل الرقم السري الجديد"
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white font-mono font-bold tracking-widest focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPin(!showNewPin)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute left-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                    >
                      {showNewPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    تأكيد الرقم السري الجديد:
                  </label>
                  <input
                    type={showNewPin ? 'text' : 'password'}
                    value={confirmPin}
                    onChange={(e) => {
                      setConfirmPin(e.target.value);
                      setError(null);
                    }}
                    placeholder="أعد كتابة الرقم السري للتأكيد"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white font-mono font-bold tracking-widest focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  {newPin && confirmPin && newPin !== confirmPin && (
                    <p className="text-[10px] text-rose-500 font-bold mt-1">
                      الرقمان السريان غير متطابقين بعد
                    </p>
                  )}
                  {newPin && confirmPin && newPin === confirmPin && (
                    <p className="text-[10px] text-emerald-600 font-bold mt-1 flex items-center gap-1">
                      <Check className="w-3 h-3 stroke-[3]" />
                      الرقم السري متطابق ومستعد للحفظ
                    </p>
                  )}
                </div>
              </div>
            )}
            <p className="text-[10px] text-slate-400 dark:text-slate-400 leading-normal">
              يستخدم هذا الرمز السري حصراً عند تسجيل الدخول لحسابك لحماية خصوصية بياناتك وإنجازاتك.
            </p>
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
                <span>حساب مدير النظام الرئيسي المعتمد لحماية المنظومة من قفل الصلاحيات.</span>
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
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isSaving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}</span>
            </button>
          </div>

          {/* Account & Data Deletion Zone (Apple Guideline 5.1.1(v) & Google Play Compliance) */}
          {!isAhmedPermanentAdmin && (
            <div className="pt-4 mt-2 border-t border-rose-200/70 dark:border-rose-900/50">
              {!showDeleteConfirm ? (
                <div className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="text-right">
                    <p className="text-xs font-black text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>حذف الحساب والبيانات نهائياً</span>
                    </p>
                    <p className="text-[11px] text-rose-700/80 dark:text-rose-400/80 mt-0.5">
                      يمكنك حذف حسابك وسجلاتك السحابية والمحلية بشكل فوري ودائم.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setShowDeleteConfirm(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
                  >
                    حذف الحساب
                  </button>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-400 dark:border-rose-700 space-y-2.5">
                  <p className="text-xs font-black text-rose-900 dark:text-rose-200">
                    تأكيد الحذف النهائي للحساب؟
                  </p>
                  <p className="text-[11px] text-rose-800 dark:text-rose-300 leading-relaxed">
                    سيتم حذف ملفك الشخصي ومهامك وسجلات البصمة المرتبطة بهذا الحساب من السحابة ومن هذا الجهاز نهائياً ولا يمكن التراجع عن هذا الإجراء.
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isDeletingAccount}
                      onClick={() => setShowDeleteConfirm(false)}
                      className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                    >
                      تراجع
                    </button>
                    <button
                      type="button"
                      disabled={isDeletingAccount}
                      onClick={async () => {
                        setError(null);
                        setIsDeletingAccount(true);
                        try {
                          if (user.id !== 'demo_reviewer_account') {
                            const cloudRes = await deleteSelfAccountFromCloud();
                            if (!cloudRes.ok) {
                              setError(cloudRes.error || 'تعذر حذف الحساب من الخادم.');
                              setIsDeletingAccount(false);
                              return;
                            }
                          }
                          deleteLocalUserAccount(user.id);
                          onClose();
                          onAccountDeleted?.();
                        } catch (delErr: any) {
                          setError(delErr?.message || 'تعذر إتمام حذف الحساب حالياً.');
                          setIsDeletingAccount(false);
                        }
                      }}
                      className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isDeletingAccount ? 'جارٍ الحذف...' : 'نعم، احذف حسابي نهائياً'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
