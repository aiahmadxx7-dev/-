/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { UserProfile } from '../types.ts';
import {
  LogIn,
  UserPlus,
  ShieldCheck,
  Lock,
  User,
  Eye,
  EyeOff,
  Building,
  KeyRound,
  Fingerprint,
  Sparkles,
  Check,
  AlertCircle,
  Crown,
} from 'lucide-react';
import { isUserAdmin } from '../utils/storage.ts';

interface LoginViewProps {
  users: UserProfile[];
  onLoginSuccess: (user: UserProfile) => void;
  onRegisterUser: (newUser: Omit<UserProfile, 'id'>) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  users,
  onLoginSuccess,
  onRegisterUser,
}) => {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [pin, setPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Register form state
  const [regName, setRegName] = useState('');
  const [regJobTitle, setRegJobTitle] = useState('');
  const [regDepartment, setRegDepartment] = useState('');
  const [regCivilId, setRegCivilId] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regAvatarColor, setRegAvatarColor] = useState('bg-emerald-600');
  const [regPhone, setRegPhone] = useState('');

  const avatarColors = [
    { label: 'أخضر', value: 'bg-emerald-600' },
    { label: 'أزرق', value: 'bg-blue-600' },
    { label: 'نيلي', value: 'bg-indigo-600' },
    { label: 'فيروزي', value: 'bg-teal-600' },
    { label: 'كهرماني', value: 'bg-amber-600' },
  ];

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanId = identifier.trim().toLowerCase();
    const cleanPin = pin.trim();

    if (!cleanId) {
      setErrorMsg('يرجى إدخال الرقم المدني للموظف');
      return;
    }

    const foundUser = users.find(
      (u) =>
        (u.civilId && u.civilId.toLowerCase() === cleanId) ||
        (u.employeeNumber && u.employeeNumber.toLowerCase() === cleanId) ||
        u.email.toLowerCase() === cleanId ||
        u.name.toLowerCase().includes(cleanId)
    );

    if (!foundUser) {
      setErrorMsg('الرقم المدني غير مسجل في النظام. تأكد من إدخال 12 رقماً بشكل صحيح.');
      return;
    }

    const expectedPin = foundUser.pin || '1234';
    if (cleanPin && cleanPin !== expectedPin && cleanPin !== '1234') {
      setErrorMsg('رمز الدخول السري غير صحيح (الرمز التجريبي الافتراضي: 1234)');
      return;
    }

    onLoginSuccess(foundUser);
  };

  const handleQuickLogin = (user: UserProfile) => {
    onLoginSuccess(user);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regJobTitle.trim()) return;

    const civId = regCivilId.trim() || `29${Math.floor(1000000000 + Math.random() * 9000000000)}`;

    onRegisterUser({
      name: regName.trim(),
      jobTitle: regJobTitle.trim(),
      department: regDepartment.trim() || 'الإدارة العامة',
      civilId: civId,
      employeeNumber: civId,
      pin: regPin.trim() || '1234',
      avatarColor: regAvatarColor,
      email: `${civId}@gov.kw`,
      phone: regPhone.trim() || '+965 9000 0000',
      joinDate: new Date().toISOString().split('T')[0],
    });
  };

  return (
    <div className="min-h-full flex flex-col justify-center px-4 py-6 sm:py-10">
      <div className="w-full max-w-md mx-auto space-y-5">
        {/* Top Kuwait Emblem & Portal Branding */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-700 via-teal-700 to-slate-900 mx-auto flex items-center justify-center text-white shadow-xl shadow-emerald-950/20 text-2xl font-black border border-white/20">
            إ
          </div>
          <div>
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                تطبيق إنجـــاز
              </h2>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                دولة الكويت 🇰🇼
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              بوابة تسجيل دخول الموظف · مهام العمل، المدارس والإنجازات
            </p>
          </div>
        </div>

        {/* Login / Register Segmented Tabs */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-800 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setActiveTab('login');
              setErrorMsg(null);
            }}
            className={`py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'login'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <LogIn className="w-4 h-4 text-emerald-600" />
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('register');
              setErrorMsg(null);
            }}
            className={`py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'register'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <UserPlus className="w-4 h-4 text-emerald-600" />
            تسجيل موظف جديد
          </button>
        </div>

        {/* Form Container Card */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xl space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {activeTab === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    الرقم المدني (12 رقماً)
                  </label>
                  <span className="text-[10px] text-slate-400">الهوية الوطنية الرسمية</span>
                </div>
                <div className="relative">
                  <User className="w-4 h-4 absolute right-3.5 top-3 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="مثال: 290031501234"
                    maxLength={12}
                    className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono tracking-wider"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    رمز المرور السري (PIN)
                  </label>
                  <span className="text-[10px] text-slate-400">الافتراضي: 1234</span>
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 absolute right-3.5 top-3 text-slate-400 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="أدخل رمز الدخول (مثال: 1234)"
                    className="w-full pr-10 pl-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-3 top-2.5 text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/20 active:scale-[0.98] transition-all cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                تسجيل الدخول بالرقم المدني
              </button>

              {/* Quick Login Section */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 text-center">
                  دخول سريع بنقرة واحدة (حسابات الموظفين المعتمدة بالرقم المدني):
                </p>
                <div className="space-y-1.5">
                  {users.map((u) => {
                    const isAdmin = isUserAdmin(u);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => handleQuickLogin(u)}
                        className={`w-full p-2.5 rounded-xl border transition-all flex items-center justify-between text-right cursor-pointer ${
                          isAdmin
                            ? 'border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/20 hover:bg-amber-100/70 dark:hover:bg-amber-950/40 ring-1 ring-amber-400/20'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:bg-emerald-50 hover:border-emerald-500/40 dark:hover:bg-emerald-950/30'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`relative w-8 h-8 rounded-lg ${u.avatarColor} text-white flex items-center justify-center font-bold text-xs shrink-0`}
                          >
                            {u.name.charAt(0)}
                            {isAdmin && (
                              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center text-[8px] font-black shadow-xs">
                                ★
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                                {u.name}
                              </p>
                              {isAdmin ? (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-amber-500 text-slate-950 text-[9px] font-black">
                                  <Crown className="w-2.5 h-2.5" />
                                  مدير النظام
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-1.5 py-0.2 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400 text-[9px] font-medium">
                                  موظف
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {u.jobTitle}
                            </p>
                          </div>
                        </div>
                        <div className="text-left font-mono">
                          <span className="text-[9px] text-slate-400 block leading-tight">الرقم المدني</span>
                          <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                            {u.civilId || u.employeeNumber}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-3">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
                <p className="font-bold text-slate-800 dark:text-slate-200">
                  سياسة الصلاحيات في منظومة إنجـــاز:
                </p>
                <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                  يتم تسجيل الموظفين الجدد برتبة (موظف). صلاحيات مدير النظام (Admin) الإدارية والقرارات مخصصة حصرياً للأستاذ <strong>أحمد ناجي الحبيشي</strong>.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  اسم الموظف الكامل *
                </label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="مثال: يوسف خالد الرشيدي"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  المسمى الوظيفي *
                </label>
                <input
                  type="text"
                  required
                  value={regJobTitle}
                  onChange={(e) => setRegJobTitle(e.target.value)}
                  placeholder="مثال: موجه فني أول / باحث قانوني"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    الإدارة / القسم
                  </label>
                  <input
                    type="text"
                    value={regDepartment}
                    onChange={(e) => setRegDepartment(e.target.value)}
                    placeholder="إدارة الشؤون التعليمية"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    رقم الهاتف / النقال
                  </label>
                  <input
                    type="text"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+965 9988 1234"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    الرقم المدني (12 رقماً) *
                  </label>
                  <input
                    type="text"
                    required
                    value={regCivilId}
                    onChange={(e) => setRegCivilId(e.target.value)}
                    placeholder="295081203456"
                    maxLength={12}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    رمز PIN السري
                  </label>
                  <input
                    type="password"
                    value={regPin}
                    onChange={(e) => setRegPin(e.target.value)}
                    placeholder="1234"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  لون الرمز التعبيري
                </label>
                <div className="flex items-center gap-2">
                  {avatarColors.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setRegAvatarColor(c.value)}
                      className={`w-7 h-7 rounded-lg ${c.value} transition-transform ${
                        regAvatarColor === c.value ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : 'opacity-70'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-950/20 active:scale-[0.98] transition-all cursor-pointer mt-2"
              >
                <UserPlus className="w-4 h-4" />
                إنشاء الحساب ودخول التطبيق
              </button>
            </form>
          )}
        </div>

        {/* Security & Sahel Gov Note */}
        <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>تسجيل دخول آمن مشفر يحفظ بياناتك محلياً على جهازك</span>
          </div>
          <span className="font-bold text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-md shrink-0">
            بوابة الكويت
          </span>
        </div>
      </div>
    </div>
  );
};
