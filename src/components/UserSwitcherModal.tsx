/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { UserProfile } from '../types.ts';
import {
  X,
  UserPlus,
  Check,
  Building,
  CreditCard,
  Mail,
  Phone,
  Calendar,
  LogOut,
  Trash2,
  AlertTriangle,
  ShieldAlert,
  Crown,
  Lock,
  Pencil,
  Sparkles,
  Palette,
  User,
  Briefcase,
} from 'lucide-react';
import { isUserAdmin } from '../utils/storage.ts';

interface UserSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: UserProfile[];
  activeUserId: string;
  onSelectUser: (userId: string) => void;
  onAddUser: (user: Omit<UserProfile, 'id'>) => void;
  onUpdateUser?: (user: UserProfile) => void;
  onPurgeUsers?: () => void;
  onLogout?: () => void;
}

export const UserSwitcherModal: React.FC<UserSwitcherModalProps> = ({
  isOpen,
  onClose,
  users,
  activeUserId,
  onSelectUser,
  onAddUser,
  onUpdateUser,
  onPurgeUsers,
  onLogout,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);

  // Add state
  const [name, setName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [civilId, setCivilId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarColor, setAvatarColor] = useState('bg-emerald-600');
  const [newRole, setNewRole] = useState<'admin' | 'employee'>('employee');

  // Edit state
  const [editName, setEditName] = useState('');
  const [editCivilId, setEditCivilId] = useState('');
  const [editJobTitle, setEditJobTitle] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editAvatarColor, setEditAvatarColor] = useState('bg-emerald-600');
  const [editRole, setEditRole] = useState<'admin' | 'employee'>('employee');
  const [editError, setEditError] = useState<string | null>(null);

  const [isConfirmingPurge, setIsConfirmingPurge] = useState(false);
  const [purgeSuccess, setPurgeSuccess] = useState(false);

  if (!isOpen) return null;

  const colorOptions = [
    { label: 'أخضر زمردي', value: 'bg-emerald-600' },
    { label: 'أزرق كويتي', value: 'bg-blue-600' },
    { label: 'نيلي ملكي', value: 'bg-indigo-600' },
    { label: 'فيروزي بحري', value: 'bg-teal-600' },
    { label: 'ذهبي كهرماني', value: 'bg-amber-600' },
    { label: 'عنابي وقور', value: 'bg-rose-700' },
  ];

  const isAhmedPermanent = (u: UserProfile | null | undefined): boolean => {
    if (!u) return false;
    return u.id === 'user_1' || u.civilId === '290031501234' || u.name === 'أحمد ناجي الحبيشي';
  };

  const handleStartEdit = (userToEdit: UserProfile) => {
    setEditingUser(userToEdit);
    setEditName(userToEdit.name);
    setEditCivilId(userToEdit.civilId || userToEdit.employeeNumber || '');
    setEditJobTitle(userToEdit.jobTitle);
    setEditDepartment(userToEdit.department);
    setEditAvatarColor(userToEdit.avatarColor || 'bg-emerald-600');
    setEditRole(userToEdit.role === 'admin' || isUserAdmin(userToEdit) ? 'admin' : 'employee');
    setEditError(null);
    setIsAdding(false);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    if (!editName.trim()) {
      setEditError('يرجى إدخال اسم المستخدم / الموظف');
      return;
    }

    const cleanCivil = editCivilId.trim();
    if (!cleanCivil) {
      setEditError('يرجى إدخال الرقم المدني');
      return;
    }

    const finalRole: 'admin' | 'employee' = isAhmedPermanent(editingUser) ? 'admin' : editRole;

    const updated: UserProfile = {
      ...editingUser,
      name: editName.trim(),
      civilId: cleanCivil,
      employeeNumber: cleanCivil,
      jobTitle: editJobTitle.trim() || 'موظف',
      department: editDepartment.trim() || 'وزارة التربية',
      avatarColor: editAvatarColor,
      role: finalRole,
    };

    if (onUpdateUser) {
      onUpdateUser(updated);
    }

    setEditingUser(null);
    setEditError(null);
  };

  const handleQuickToggleAdmin = (targetUser: UserProfile) => {
    if (isAhmedPermanent(targetUser)) return;
    const isCurrentlyAdmin = isUserAdmin(targetUser);
    const nextRole: 'admin' | 'employee' = isCurrentlyAdmin ? 'employee' : 'admin';
    if (onUpdateUser) {
      onUpdateUser({
        ...targetUser,
        role: nextRole,
      });
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !jobTitle.trim()) return;

    const cleanCivilId = civilId.trim() || `29${Math.floor(1000000000 + Math.random() * 9000000000)}`;

    onAddUser({
      name: name.trim(),
      jobTitle: jobTitle.trim(),
      department: department.trim() || 'الإدارة العامة',
      civilId: cleanCivilId,
      employeeNumber: cleanCivilId,
      avatarColor,
      email: email.trim() || `${cleanCivilId}@gov.kw`,
      phone: phone.trim() || '+965 9000 0000',
      joinDate: new Date().toISOString().split('T')[0],
      pin: '1234',
      role: newRole,
    });

    setIsAdding(false);
    setName('');
    setJobTitle('');
    setCivilId('');
    setDepartment('');
    setEmail('');
    setPhone('');
    setNewRole('employee');
  };

  const activeUserObj = users.find((u) => u.id === activeUserId);
  const activeIsAdmin = isUserAdmin(activeUserObj);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingUser
                  ? 'تعديل اسم المستخدم والرقم المدني'
                  : isAdding
                  ? 'إضافة ملف موظف جديد'
                  : 'ذاكرة المستخدمين وملفات الموظفين'}
              </h3>
              {activeIsAdmin ? (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 flex items-center gap-1">
                  <Crown className="w-3 h-3" />
                  مدير النظام
                </span>
              ) : (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                  حساب موظف
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {editingUser
                ? `تعديل بيانات الحساب: ${editingUser.name}`
                : isAdding
                ? 'إنشاء ملف موظف جديد بذاكرة مهام مستقلة'
                : 'لكل موظف ذاكرته المستقلة الخاصة بمهامه وإنجازاته'}
            </p>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 max-h-[70vh] overflow-y-auto space-y-4">
          {/* Mode 1: Edit Profile Mode */}
          {editingUser ? (
            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              {editError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              {/* Live Card Preview */}
              {(() => {
                const isCardAdmin = isAhmedPermanent(editingUser) || editRole === 'admin';
                return (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-3">
                    <div
                      className={`relative w-10 h-10 rounded-xl ${editAvatarColor} text-white flex items-center justify-center font-bold text-sm shrink-0`}
                    >
                      {editName.trim() ? editName.trim().charAt(0) : 'م'}
                      {isCardAdmin && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center text-[9px] font-black shadow-xs">
                          ★
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {editName || 'اسم الموظف'}
                        </p>
                        {isCardAdmin ? (
                          <span className="text-[9px] font-black bg-amber-500 text-slate-950 px-1.5 py-0.2 rounded flex items-center gap-0.5">
                            <Crown className="w-2.5 h-2.5" />
                            مدير النظام
                          </span>
                        ) : (
                          <span className="text-[9px] font-medium bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-1.5 py-0.2 rounded">
                            موظف
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {editJobTitle || 'المسمى الوظيفي'}
                      </p>
                      <p className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                        الرقم المدني: {editCivilId || 'الرقم المدني'}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* 1. Name Input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  اسم المستخدم / الموظف *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="مثال: أحمد ناجي الحبيشي"
                    className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                </div>
              </div>

              {/* 2. Civil ID Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    الرقم المدني الكويتي *
                  </label>
                  <span className="text-[10px] font-mono font-bold text-slate-400">
                    {editCivilId.trim().length} أرقام
                  </span>
                </div>
                <div className="relative">
                  <CreditCard className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={12}
                    value={editCivilId}
                    onChange={(e) => setEditCivilId(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="مثال: 290031501234"
                    className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono font-bold tracking-wider focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                </div>
              </div>

              {/* 3. Job Title & Department */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    المسمى الوظيفي
                  </label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={editJobTitle}
                      onChange={(e) => setEditJobTitle(e.target.value)}
                      placeholder="المسمى الوظيفي"
                      className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    الإدارة / القسم
                  </label>
                  <div className="relative">
                    <Building className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={editDepartment}
                      onChange={(e) => setEditDepartment(e.target.value)}
                      placeholder="الإدارة / القسم"
                      className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Role Selection in Edit Mode (Multi-Admin) */}
              <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-500" />
                    <span>صلاحية الحساب (مدير النظام / موظف):</span>
                  </label>
                  {isAhmedPermanent(editingUser) && (
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-900">
                      مدير نظام دائم
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditRole('admin')}
                    className={`p-2.5 rounded-xl border text-right transition-all flex items-center gap-2 cursor-pointer ${
                      editRole === 'admin' || isAhmedPermanent(editingUser)
                        ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/40 ring-2 ring-amber-500/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                    }`}
                  >
                    <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">مدير النظام</p>
                      <p className="text-[9px] text-slate-500 dark:text-slate-400">صلاحيات كاملة</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isAhmedPermanent(editingUser)}
                    onClick={() => {
                      if (!isAhmedPermanent(editingUser)) setEditRole('employee');
                    }}
                    className={`p-2.5 rounded-xl border text-right transition-all flex items-center gap-2 ${
                      isAhmedPermanent(editingUser)
                        ? 'opacity-40 cursor-not-allowed border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/40'
                        : editRole === 'employee'
                        ? 'border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40 ring-2 ring-emerald-500/30 cursor-pointer'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer'
                    }`}
                  >
                    <User className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">حساب موظف</p>
                      <p className="text-[9px] text-slate-500 dark:text-slate-400">صلاحيات عادية</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* 4. Color Options */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  لون ورمز الحساب:
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {colorOptions.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setEditAvatarColor(c.value)}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer transition-all ${
                        editAvatarColor === c.value
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 font-bold'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full ${c.value}`} />
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/20 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>حفظ التعديلات</span>
                </button>
              </div>
            </form>
          ) : !isAdding ? (
            /* Mode 2: User List with Edit Buttons */
            <>
              {/* Quick Edit Current Profile shortcut button */}
              {activeUserObj && (
                <button
                  onClick={() => handleStartEdit(activeUserObj)}
                  type="button"
                  className="w-full p-2.5 rounded-2xl bg-emerald-50/80 hover:bg-emerald-100/90 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Pencil className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>تعديل اسم المستخدم والرقم المدني للحساب الحالي ({activeUserObj.name})</span>
                  </div>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">تعديل ←</span>
                </button>
              )}

              <div className="space-y-2">
                {users.map((u) => {
                  const isActive = u.id === activeUserId;
                  const isThisUserAdmin = isUserAdmin(u);
                  return (
                    <div
                      key={u.id}
                      className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                        isActive
                          ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div
                        onClick={() => {
                          onSelectUser(u.id);
                          onClose();
                        }}
                        className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                      >
                        <div
                          className={`relative w-10 h-10 rounded-xl ${u.avatarColor} text-white flex items-center justify-center font-bold text-sm shrink-0`}
                        >
                          {u.name.charAt(0)}
                          {isThisUserAdmin && (
                            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center text-[9px] font-black shadow-xs">
                              ★
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {u.name}
                            </h4>
                            {isThisUserAdmin ? (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 flex items-center gap-1 shadow-xs">
                                <Crown className="w-3 h-3" />
                                مدير النظام
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                موظف
                              </span>
                            )}
                            {isActive && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white flex items-center gap-1">
                                <Check className="w-3 h-3 stroke-[3]" />
                                الحساب النشط
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                            {u.jobTitle}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1">
                            <span className="truncate">{u.department}</span>
                            <span>·</span>
                            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 font-bold">
                              المدني: {u.civilId || u.employeeNumber}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Action buttons: Edit, Quick Admin Toggle & Switch */}
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        {/* Quick Role Toggle button for Admins */}
                        {activeIsAdmin && !isAhmedPermanent(u) && (
                          <button
                            type="button"
                            onClick={() => handleQuickToggleAdmin(u)}
                            className={`px-2 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer shadow-xs ${
                              isThisUserAdmin
                                ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-300'
                            }`}
                            title={isThisUserAdmin ? 'إلغاء صفة مدير النظام وتحويله إلى موظف' : 'ترقية هذا المستخدم لمدير نظام بصلاحيات كاملة'}
                          >
                            <Crown className={`w-3 h-3 ${isThisUserAdmin ? 'text-amber-600 fill-amber-500' : 'text-slate-400'}`} />
                            <span>{isThisUserAdmin ? 'تحويل لموظف' : 'ترقية لمدير'}</span>
                          </button>
                        )}

                        <button
                          onClick={() => handleStartEdit(u)}
                          type="button"
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer shadow-xs"
                          title="تعديل اسم المستخدم والرقم المدني"
                        >
                          <Pencil className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>تعديل</span>
                        </button>

                        {!isActive && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectUser(u.id);
                              onClose();
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
                          >
                            دخول
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                {/* Purge Memory Section (Gated strictly to Admin Ahmed Naji Al-Hubaishi) */}
                <div
                  className={`p-3.5 rounded-2xl border space-y-2.5 ${
                    activeIsAdmin
                      ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          activeIsAdmin
                            ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                        }`}
                      >
                        {activeIsAdmin ? <Trash2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                            خانة مسح ذاكرة المستخدمين وملفات الموظفين
                          </h5>
                          {activeIsAdmin ? (
                            <span className="text-[9px] font-black bg-amber-500 text-slate-950 px-1.5 py-0.2 rounded">
                              صلاحية مدير النظام
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400 px-1.5 py-0.2 rounded flex items-center gap-0.5">
                              <Lock className="w-2.5 h-2.5" />
                              صلاحية مقفلة
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {activeIsAdmin
                            ? 'مسح كافة حسابات الموظفين والملفات والإبقاء على (أحمد ناجي الحبيشي) كمدير رئيسي دائم'
                            : 'هذه الصلاحية محصورة بمديري النظام المعتمدين.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {purgeSuccess && (
                    <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-1.5 animate-in fade-in">
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>تم مسح ذاكرة المستخدمين وتثبيت حساب أحمد ناجي الحبيشي بنجاح!</span>
                    </div>
                  )}

                  {activeIsAdmin ? (
                    !isConfirmingPurge ? (
                      <button
                        type="button"
                        onClick={() => setIsConfirmingPurge(true)}
                        className="w-full py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        مسح أسماء ذاكرة المستخدمين وملفات الموظفين
                      </button>
                    ) : (
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 space-y-2 animate-in fade-in">
                        <div className="flex items-start gap-2 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                          <span>
                            هل أنت متأكد من مسح جميع ذاكرة وأسماء الموظفين والملفات؟ سيتم الإبقاء حصرياً على ملف أحمد ناجي الحبيشي.
                          </span>
                        </div>
                        <div className="flex items-center gap-2 justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => setIsConfirmingPurge(false)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            إلغاء التراجع
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (onPurgeUsers) {
                                onPurgeUsers();
                              }
                              setIsConfirmingPurge(false);
                              setPurgeSuccess(true);
                              setTimeout(() => setPurgeSuccess(false), 4000);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            نعم، تأكيد المسح الآن
                          </button>
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="p-2.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
                      <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        عفواً، لا يملك حساب الموظف الحالي صلاحية مسح الذاكرة. الصلاحية مخصصة لمديري النظام المعتمدين فقط.
                      </span>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setIsAdding(true)}
                  type="button"
                  className="w-full py-3 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 text-slate-600 dark:text-slate-400 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  إضافة ملف موظف جديد
                </button>

                {onLogout && (
                  <button
                    onClick={() => {
                      onClose();
                      onLogout();
                    }}
                    type="button"
                    className="w-full py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    تسجيل الخروج والعودة لبوابة الدخول
                  </button>
                )}
              </div>
            </>
          ) : (
            /* Mode 3: Add New User Form */
            <form onSubmit={handleCreate} className="space-y-3">
              {/* Role selection for new user */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    رتبة وصلاحيات الحساب الجديد (مدير نظام أو موظف):
                  </label>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      newRole === 'admin'
                        ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                        : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                    }`}
                  >
                    {newRole === 'admin' ? 'مدير نظام معتمد' : 'حساب موظف'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewRole('employee')}
                    className={`p-2.5 rounded-xl border text-right transition-all flex items-center gap-2 cursor-pointer ${
                      newRole === 'employee'
                        ? 'border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/50 ring-2 ring-emerald-500/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <User className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">حساب موظف</p>
                      <p className="text-[9px] text-slate-500 dark:text-slate-400">مهام وإنجازات</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewRole('admin')}
                    className={`p-2.5 rounded-xl border text-right transition-all flex items-center gap-2 cursor-pointer ${
                      newRole === 'admin'
                        ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/50 ring-2 ring-amber-500/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">مدير النظام</p>
                      <p className="text-[9px] text-slate-500 dark:text-slate-400">صلاحيات كاملة</p>
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  اسم الموظف الكامل *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: ناصر عبدالله المطيري"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  المسمى الوظيفي *
                </label>
                <input
                  type="text"
                  required
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="مثال: منسق معاملات إدارية"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  الرقم المدني (معرّف الموظف) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={civilId}
                  onChange={(e) => setCivilId(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="12 رقماً، مثال: 295101201999"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  الإدارة / القسم
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="مثال: الشؤون التعليمية"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  لون الأيقونة
                </label>
                <div className="flex items-center gap-2">
                  {colorOptions.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setAvatarColor(c.value)}
                      className={`w-8 h-8 rounded-xl ${c.value} transition-transform ${
                        avatarColor === c.value ? 'scale-110 ring-2 ring-slate-900 dark:ring-white' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-950/20"
                >
                  حفظ وإنشاء الملف
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
