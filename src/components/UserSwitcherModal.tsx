/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { UserProfile, UserPermissions } from '../types.ts';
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
  Crown,
  Lock,
  Pencil,
  Sparkles,
  User,
  Briefcase,
  KeyRound,
  Eye,
  EyeOff,
  Users,
  ShieldCheck,
  FileText,
  School,
  Database,
  CheckCircle2,
  Sliders,
  ChevronDown,
  ChevronUp,
  Fingerprint,
  ScanFace,
  Copy,
} from 'lucide-react';
import {
  isUserAdmin,
  getUserPermissions,
  isUserDelegated,
  delegateUserByAdmin,
  checkUserUniqueness,
  isCivilIdTaken,
  isUserNameTaken,
  cleanExactFullName,
  normalizeKuwaitCivilId,
  isValidKuwaitCivilId,
  getNamePartCount,
  cleanupAllLocalDuplicateUsers,
} from '../utils/storage.ts';
import {
  checkCloudUserUniqueness,
  cleanupCloudDuplicateUsers,
} from '../lib/cloudSync.ts';
import { MinistryOfEducationLogo } from './MinistryOfEducationLogo.tsx';

interface UserSwitcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: UserProfile[];
  activeUserId: string;
  onSelectUser: (userId: string) => void;
  onAddUser: (user: Omit<UserProfile, 'id'> & { id?: string }) => void;
  onUpdateUser?: (user: UserProfile) => void;
  onPurgeUsers?: () => void;
  onRefreshUsers?: () => void;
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
  onRefreshUsers,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<'users' | 'permissions'>('users');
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
  const [newIsAuthorized, setNewIsAuthorized] = useState(false);
  const [newPin, setNewPin] = useState('1234');
  const [newPermissions, setNewPermissions] = useState<UserPermissions>({
    canManageUsers: false,
    canManageCirculars: false,
    canManageSchools: false,
    canAccessSchoolsDb: false,
    canExportBackup: false,
    canApproveTasks: false,
  });

  // Edit state
  const [editName, setEditName] = useState('');
  const [editCivilId, setEditCivilId] = useState('');
  const [editJobTitle, setEditJobTitle] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAvatarColor, setEditAvatarColor] = useState('bg-emerald-600');
  const [editIsAuthorized, setEditIsAuthorized] = useState(false);
  const [editRole, setEditRole] = useState<'admin' | 'employee'>('employee');
  const [editPin, setEditPin] = useState('1234');
  const [showEditPin, setShowEditPin] = useState(false);
  const [editPermissions, setEditPermissions] = useState<UserPermissions>({});
  const [editError, setEditError] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);

  const [isConfirmingPurge, setIsConfirmingPurge] = useState(false);
  const [purgeSuccess, setPurgeSuccess] = useState(false);
  const [isCleaningDuplicates, setIsCleaningDuplicates] = useState(false);
  const [cleanupNotice, setCleanupNotice] = useState<string | null>(null);
  const [permissionSuccessToast, setPermissionSuccessToast] = useState<string | null>(null);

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
    return (
      u.id === 'user_1' ||
      u.name === 'أحمد ناجي الحبيشي' ||
      u.name === 'مدير النظام' ||
      u.name === 'مدير النظام المعتمد'
    );
  };

  const activeUserObj = users.find((u) => u.id === activeUserId);
  const activeIsAdmin = isUserAdmin(activeUserObj);

  if (!activeIsAdmin) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
        <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              صلاحية مدير النظام فقط
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              معرفة عدد المستخدمين وبياناتهم وصلاحياتهم مقتصرة حصرياً على مدير النظام لضمان سرية وخصوصية بيانات الموظفين.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    );
  }

  const adminsCount = users.filter((u) => isUserAdmin(u)).length;
  const employeesCount = users.length - adminsCount;

  const handleStartEdit = (userToEdit: UserProfile) => {
    if (!activeIsAdmin && userToEdit.id !== activeUserId) {
      showToast('🔒 غير مصرح: لا يمكنك تعديل بيانات مستخدم آخر إلا بتفويض من مدير النظام');
      return;
    }
    setEditingUser(userToEdit);
    setEditName(userToEdit.name);
    setEditCivilId(normalizeKuwaitCivilId(userToEdit.civilId));
    setEditJobTitle(userToEdit.jobTitle);
    setEditDepartment(userToEdit.department);
    setEditEmail(userToEdit.email || '');
    setEditPhone(userToEdit.phone || '');
    setEditAvatarColor(userToEdit.avatarColor || 'bg-emerald-600');
    setEditIsAuthorized(isAhmedPermanent(userToEdit) || userToEdit.isAuthorizedByAdmin === true);
    setEditRole(userToEdit.role === 'admin' || isUserAdmin(userToEdit) ? 'admin' : 'employee');
    setEditPin(userToEdit.pin || '1234');
    setEditPermissions(getUserPermissions(userToEdit));
    setShowEditPin(false);
    setEditError(null);
    setIsAdding(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    const isAhmed = isAhmedPermanent(editingUser);
    const cleanName = isAhmed ? 'أحمد ناجي الحبيشي' : cleanExactFullName(editName);
    if (!cleanName) {
      setEditError('يرجى إدخال اسم المستخدم / الموظف');
      return;
    }

    if (!isAhmed && getNamePartCount(cleanName) < 3) {
      setEditError('يرجى كتابة الاسم الثلاثي على الأقل (مثال: فهد محمد العازمي) لمنع تشابه الأسماء.');
      return;
    }

    const cleanCivil = normalizeKuwaitCivilId(editCivilId);
    if ((!isAhmed && !cleanCivil) || (cleanCivil && !isValidKuwaitCivilId(cleanCivil))) {
      setEditError('الرقم المدني الكويتي يجب أن يتكون من 12 رقماً إنجليزياً صحيحاً.');
      return;
    }

    const uniqueness = checkUserUniqueness(cleanName, cleanCivil, editingUser.id, {
      allowShortLegacyName: isAhmed,
    });
    if (!uniqueness.valid) {
      setEditError(uniqueness.error || 'عذراً، هذا الاسم الثلاثي أو الرقم المدني مسجل مسبقاً لموظف آخر.');
      return;
    }

    // Always verify uniqueness against Cloud SQL (not restricted to Google sessions)
    const cloudCheck = await checkCloudUserUniqueness(cleanName, cleanCivil, editingUser.id);
    if (cloudCheck && !cloudCheck.valid) {
      setEditError(cloudCheck.error || 'عذراً، هذا الاسم الثلاثي أو الرقم المدني مسجل مسبقاً في السحابة لموظف آخر.');
      return;
    }
    const hasAnySelectedPermission = Object.values(editPermissions).some(Boolean);
    const finalAuthorized = isAhmed
      ? true
      : activeIsAdmin
      ? editIsAuthorized || editRole === 'admin' || hasAnySelectedPermission
      : editingUser.isAuthorizedByAdmin === true;

    const finalRole: 'admin' | 'employee' = isAhmed
      ? 'admin'
      : finalAuthorized && editRole === 'admin'
      ? 'admin'
      : 'employee';

    const finalPermissions: UserPermissions =
      isAhmed || finalRole === 'admin'
        ? {
            canManageUsers: true,
            canManageCirculars: true,
            canManageSchools: true,
            canAccessSchoolsDb: true,
            canExportBackup: true,
            canApproveTasks: true,
          }
        : finalAuthorized
        ? {
            canManageUsers: !!editPermissions.canManageUsers,
            canManageCirculars: !!editPermissions.canManageCirculars,
            canManageSchools: !!editPermissions.canManageSchools,
            canAccessSchoolsDb: !!editPermissions.canAccessSchoolsDb,
            canExportBackup: !!editPermissions.canExportBackup,
            canApproveTasks: !!editPermissions.canApproveTasks,
          }
        : {
            canManageUsers: false,
            canManageCirculars: false,
            canManageSchools: false,
            canAccessSchoolsDb: false,
            canExportBackup: false,
            canApproveTasks: false,
          };

    const cleanPin = editPin.trim() || '1234';
    if (cleanPin.length < 4) {
      setEditError('الرقم السري يجب ألا يقل عن 4 أرقام أو خانات');
      return;
    }

    const updated: UserProfile = {
      ...editingUser,
      name: cleanName,
      civilId: cleanCivil,
      employeeNumber: cleanCivil || editingUser.employeeNumber || 'KW-48291',
      jobTitle: editJobTitle.trim() || 'موظف',
      department: editDepartment.trim() || 'العاصمة',
      email: editEmail.trim() || editingUser.email || (cleanCivil ? `${cleanCivil}@moe.edu.kw` : 'aiahmadxx7@gmail.com'),
      phone: editPhone.trim() || editingUser.phone || '+965 9988 1234',
      avatarColor: editAvatarColor,
      pin: cleanPin,
      role: finalRole,
      isAuthorizedByAdmin: finalAuthorized,
      delegatedBy: isAhmed
        ? 'مدير النظام المعتمد'
        : finalAuthorized
        ? editingUser.delegatedBy || 'مدير النظام المعتمد'
        : undefined,
      delegatedAt: isAhmed
        ? '2026-11-05T06:00:00Z'
        : finalAuthorized
        ? editingUser.delegatedAt || new Date().toISOString()
        : undefined,
      permissions: finalPermissions,
    };

    try {
      if (onUpdateUser) {
        onUpdateUser(updated);
      }
      setEditingUser(null);
      setEditError(null);
      showToast(`تم حفظ وتحديث بيانات وتفويض (${updated.name}) بنجاح`);
    } catch (err: any) {
      setEditError(err?.message || 'تعذر حفظ التعديلات بسبب تكرار الاسم أو الرقم المدني.');
    }
  };

  const showToast = (msg: string) => {
    setPermissionSuccessToast(msg);
    setTimeout(() => setPermissionSuccessToast(null), 3000);
  };

  const handleGrantDelegation = (
    targetUser: UserProfile,
    role: 'admin' | 'employee' = 'employee',
    customPermissions?: UserPermissions
  ) => {
    if (!activeIsAdmin) {
      showToast('خطأ: تفويض الصلاحيات محصور بمدير النظام فقط');
      return;
    }
    if (isAhmedPermanent(targetUser)) return;

    if (onUpdateUser) {
      const perms =
        role === 'admin'
          ? {
              canManageUsers: true,
              canManageCirculars: true,
              canManageSchools: true,
              canAccessSchoolsDb: true,
              canExportBackup: true,
              canApproveTasks: true,
            }
          : customPermissions || {
              canManageUsers: false,
              canManageCirculars: true,
              canManageSchools: true,
              canAccessSchoolsDb: false,
              canExportBackup: false,
              canApproveTasks: true,
            };

      onUpdateUser({
        ...targetUser,
        isAuthorizedByAdmin: true,
        role,
        delegatedBy: 'مدير النظام المعتمد',
        delegatedAt: new Date().toISOString(),
        delegationNote: role === 'admin' ? 'تفويض مدير نظام مساعد' : 'تفويض إداري مخصص',
        permissions: perms,
      });
      showToast(`تم إصدار تفويض رسمي لصلاحيات النظام للمستخدم (${targetUser.name}) ✓`);
    }
  };

  const handleRevokeDelegation = (targetUser: UserProfile) => {
    if (!activeIsAdmin) {
      showToast('خطأ: سحب التفويض محصور بمدير النظام فقط');
      return;
    }
    if (isAhmedPermanent(targetUser)) return;

    if (onUpdateUser) {
      onUpdateUser({
        ...targetUser,
        isAuthorizedByAdmin: false,
        role: 'employee',
        delegatedBy: undefined,
        delegatedAt: undefined,
        delegationNote: undefined,
        permissions: {
          canManageUsers: false,
          canManageCirculars: false,
          canManageSchools: false,
          canAccessSchoolsDb: false,
          canExportBackup: false,
          canApproveTasks: false,
        },
      });
      showToast(`تم سحب التفويض ومنع (${targetUser.name}) من صلاحيات النظام 🔒`);
    }
  };

  const handleQuickToggleAdmin = (targetUser: UserProfile) => {
    if (!activeIsAdmin) {
      showToast('خطأ: ترقية وتعديل الصلاحيات محصورة بمدير النظام');
      return;
    }
    if (isAhmedPermanent(targetUser)) return;
    const isCurrentlyAdmin = isUserAdmin(targetUser);
    if (isCurrentlyAdmin) {
      handleRevokeDelegation(targetUser);
    } else {
      handleGrantDelegation(targetUser, 'admin');
    }
  };

  const handleToggleSpecificPermission = (
    targetUser: UserProfile,
    permKey: keyof UserPermissions
  ) => {
    if (!activeIsAdmin) {
      showToast('تنبيه: تعديل الصلاحيات محصور بمدير النظام');
      return;
    }
    if (isAhmedPermanent(targetUser)) return;
    if (isUserAdmin(targetUser)) return;

    const currentPerms = getUserPermissions(targetUser);
    const updatedPerms: UserPermissions = {
      ...currentPerms,
      [permKey]: !currentPerms[permKey],
    };
    const hasAnyActive = Object.values(updatedPerms).some(Boolean);

    if (onUpdateUser) {
      onUpdateUser({
        ...targetUser,
        isAuthorizedByAdmin: hasAnyActive,
        role: 'employee',
        delegatedBy: hasAnyActive ? targetUser.delegatedBy || 'مدير النظام المعتمد' : undefined,
        delegatedAt: hasAnyActive ? targetUser.delegatedAt || new Date().toISOString() : undefined,
        delegationNote: hasAnyActive
          ? targetUser.delegationNote || 'تفويض إداري مخصص من مدير النظام'
          : undefined,
        permissions: updatedPerms,
      });
      showToast(
        hasAnyActive
          ? `تم تفعيل وحفظ الصلاحية للمستخدم (${targetUser.name}) ✓`
          : `تم تحديث الصلاحيات وسحب التفويض لعدم وجود صلاحيات نشطة (${targetUser.name})`
      );
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const cleanName = cleanExactFullName(name);
    if (!cleanName || !jobTitle.trim()) {
      const msg = 'يرجى إدخال اسم الموظف الثلاثي والمسمى الوظيفي.';
      setAddError(msg);
      showToast(msg);
      return;
    }

    if (getNamePartCount(cleanName) < 3) {
      const msg = 'يرجى كتابة الاسم الثلاثي على الأقل (مثال: فهد محمد العازمي) لمنع تشابه الأسماء.';
      setAddError(msg);
      showToast(msg);
      return;
    }

    const cleanCivilId = normalizeKuwaitCivilId(civilId);
    if (!isValidKuwaitCivilId(cleanCivilId)) {
      const msg = 'الرقم المدني الكويتي يجب أن يتكون من 12 رقماً إنجليزياً صحيحاً.';
      setAddError(msg);
      showToast(msg);
      return;
    }

    const uniqueness = checkUserUniqueness(cleanName, cleanCivilId);
    if (!uniqueness.valid) {
      const msg = uniqueness.error || 'خطأ: الاسم الثلاثي أو الرقم المدني مسجل مسبقاً';
      setAddError(msg);
      showToast(msg);
      return;
    }

    // Always verify uniqueness against Cloud SQL (not restricted to Google sessions)
    const cloudCheck = await checkCloudUserUniqueness(cleanName, cleanCivilId);
    if (cloudCheck && !cloudCheck.valid) {
      const msg = cloudCheck.error || 'خطأ: الاسم الثلاثي أو الرقم المدني مسجل مسبقاً في السحابة';
      setAddError(msg);
      showToast(msg);
      return;
    }

    const cleanPhone = phone.trim();
    const shouldAuthorize =
      activeIsAdmin &&
      (newIsAuthorized || newRole === 'admin' || Object.values(newPermissions).some(Boolean));
    const phoneToUse = cleanPhone
      ? (cleanPhone.startsWith('+') ? cleanPhone : `+965 ${cleanPhone}`)
      : '+965 9988 1234';

    const newProfile: Omit<UserProfile, 'id'> = {
      name: cleanName,
      jobTitle: jobTitle.trim(),
      department: department.trim() || 'الإدارة العامة',
      civilId: cleanCivilId,
      employeeNumber: cleanCivilId,
      avatarColor,
      email: email.trim() || `${cleanCivilId}@moe.edu.kw`,
      phone: phoneToUse,
      joinDate: new Date().toISOString().split('T')[0],
      pin: newPin.trim() || '1234',
      role: shouldAuthorize && newRole === 'admin' ? 'admin' : 'employee',
      isAuthorizedByAdmin: shouldAuthorize,
      delegatedBy: shouldAuthorize ? 'مدير النظام المعتمد' : undefined,
      delegatedAt: shouldAuthorize ? new Date().toISOString() : undefined,
      permissions: shouldAuthorize
        ? newPermissions
        : {
            canManageUsers: false,
            canManageCirculars: false,
            canManageSchools: false,
            canAccessSchoolsDb: false,
            canExportBackup: false,
            canApproveTasks: false,
          },
    };

    try {
      onAddUser(newProfile);

      setIsAdding(false);
      setAddError(null);
      setName('');
      setJobTitle('');
      setCivilId('');
      setDepartment('');
      setEmail('');
      setPhone('');
      setNewPin('1234');
      setNewRole('employee');
      setNewIsAuthorized(false);
      showToast(`تمت إضافة الموظف (${newProfile.name}) بنجاح!`);
    } catch (err: any) {
      const msg = err?.message || 'خطأ: الاسم الثلاثي أو الرقم المدني مسجل مسبقاً بالمنظومة.';
      setAddError(msg);
      showToast(msg);
    }
  };

  const handleCleanupDuplicates = async () => {
    if (!activeIsAdmin || isCleaningDuplicates) return;
    setIsCleaningDuplicates(true);
    setCleanupNotice(null);
    try {
      const localRes = cleanupAllLocalDuplicateUsers();
      const cloudRes = await cleanupCloudDuplicateUsers();
      const totalCleaned = localRes.removedCount + (cloudRes?.cleanedCount || 0);
      onRefreshUsers?.();
      if (totalCleaned > 0) {
        const msg = `تم تنظيف ودمج (${totalCleaned}) سجل مكرر مع حفظ جميع المهام وسجلات الحضور بالكامل.`;
        setCleanupNotice(msg);
        showToast(msg);
      } else {
        const msg = 'تم الفحص الشامل: جميع الأسماء الثلاثية والأرقام المدنية فريدة ولا توجد أي سجلات مكررة.';
        setCleanupNotice(msg);
        showToast(msg);
      }
    } catch {
      const msg = 'تم تنظيف السجلات المحلية بنجاح. تعذر فحص السحابة مؤقتاً.';
      setCleanupNotice(msg);
      showToast(msg);
    } finally {
      setIsCleaningDuplicates(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-slate-800/30">
          <div className="flex items-center gap-3">
            <div className="p-0.5 rounded-xl bg-gradient-to-br from-amber-400 via-amber-300 to-amber-600 shadow-sm shrink-0">
              <img
                src="/assets/aistudio/______________50906eb8.jpeg"
                alt="أيقونة تطبيق العاصمة"
                className="w-10 h-10 rounded-[10px] object-cover"
              />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingUser
                    ? 'تعديل بيانات وصلاحيات المستخدم'
                    : isAdding
                    ? 'إضافة مستخدم جديد وتحديد الصلاحيات'
                    : 'إدارة المستخدمين والصلاحيات'}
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
                العاصمة · عرض عدد المستخدمين، أسمائهم، وإسناد الصلاحيات الإشرافية
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Global Toast Notification */}
        {permissionSuccessToast && (
          <div className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold flex items-center justify-between animate-fade-in shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{permissionSuccessToast}</span>
            </div>
            <button
              onClick={() => setPermissionSuccessToast(null)}
              className="text-white/80 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Top Summary Banner: Users Count & Names Showcase */}
        {!editingUser && !isAdding && (
          <div className="p-4 bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white shrink-0 border-b border-emerald-700/30">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <img
                    src="/assets/aistudio/______________50906eb8.jpeg"
                    alt="أيقونة التطبيق"
                    className="w-5 h-5 rounded-md object-cover border border-amber-400/50 shadow-xs"
                  />
                  <span className="text-xs font-bold text-emerald-300">
                    إحصائية مستخدمي التطبيق
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-lg font-black text-white">
                    عدد مستخدمي التطبيق:
                  </h4>
                  <span className="px-3 py-0.5 rounded-full bg-emerald-400 text-slate-950 font-black font-mono text-sm shadow-sm">
                    {users.length} {users.length === 1 ? 'مستخدم مسجل' : users.length === 2 ? 'مستخدمان مسجلان' : 'مستخدمين مسجلين'}
                  </span>
                </div>
              </div>

              {/* Roles Breakdown */}
              <div className="flex items-center gap-2 text-xs">
                <span className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 font-bold flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-amber-400 fill-current" />
                  <span>المديرون: {adminsCount}</span>
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-slate-200 font-bold flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-300" />
                  <span>الموظفون: {employeesCount}</span>
                </span>
              </div>
            </div>

            {/* List of user names showcase tags */}
            <div className="mt-3 pt-2.5 border-t border-white/15">
              <span className="text-[11px] text-emerald-200/90 font-bold block mb-1.5">
                أسماء المستخدمين المسجلين في النظام ({users.length}):
              </span>
              <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto scrollbar-none">
                {users.map((u) => {
                  const isCurrent = u.id === activeUserId;
                  const isAdmin = isUserAdmin(u);
                  return (
                    <span
                      key={u.id}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                        isCurrent
                          ? 'bg-emerald-400 text-slate-950 shadow-sm'
                          : 'bg-white/15 text-white border border-white/15 hover:bg-white/20'
                      }`}
                    >
                      {isAdmin ? (
                        <Crown className="w-3 h-3 text-amber-300 fill-current" />
                      ) : (
                        <User className="w-3 h-3 text-white/70" />
                      )}
                      <span>{u.name}</span>
                      {isCurrent && <span className="text-[10px] font-normal">(حسابك النشط)</span>}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Mode Navigation Tabs */}
        {!editingUser && !isAdding && (
          <div className="flex items-center px-4 pt-3 pb-2 gap-2 border-b border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50/60 dark:bg-slate-900/60">
            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'users'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>قائمة المستخدمين والتبديل ({users.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('permissions')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'permissions'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>لوحة الصلاحيات والإشراف</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">إضافة موظف</span>
            </button>
          </div>
        )}

        {/* Scrollable Body Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* ================= Mode 1: Edit Profile Mode ================= */}
          {editingUser ? (
            <form onSubmit={handleSaveEdit} className="space-y-4">
              {editError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              {/* Preview Card */}
              {(() => {
                const isCardAdmin = isAhmedPermanent(editingUser) || editRole === 'admin';
                return (
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-3">
                    <div
                      className={`relative w-11 h-11 rounded-xl ${editAvatarColor} text-white flex items-center justify-center font-bold text-base shrink-0`}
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
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {editName || 'اسم الموظف'}
                        </p>
                        {isCardAdmin ? (
                          <span className="text-[9px] font-black bg-amber-500 text-slate-950 px-2 py-0.5 rounded flex items-center gap-1">
                            <Crown className="w-2.5 h-2.5" />
                            مدير النظام
                          </span>
                        ) : (
                          <span className="text-[9px] font-medium bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded">
                            حساب موظف
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {editJobTitle || 'المسمى الوظيفي'} · {editDepartment || 'العاصمة'}
                      </p>
                      <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                        الرقم المدني: {editCivilId || 'الرقم المدني'}
                      </p>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Name Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    اسم المستخدم / الموظف الثلاثي *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => {
                        setEditName(e.target.value);
                        setEditError(null);
                      }}
                      placeholder="مثال: فهد محمد العازمي"
                      className={`w-full pl-3 pr-9 py-2 rounded-xl border ${
                        editName.trim() && editingUser && (isUserNameTaken(editName, editingUser.id) || (!isAhmedPermanent(editingUser) && getNamePartCount(editName) < 3))
                          ? 'border-rose-400 focus:ring-rose-400'
                          : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500/40'
                      } bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-bold focus:ring-2 focus:outline-none`}
                    />
                  </div>
                  {editName.trim() && editingUser && isUserNameTaken(editName, editingUser.id) ? (
                    <p className="text-[10px] font-bold text-rose-500 flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>الاسم الثلاثي مسجل أو متشابه إملائياً مع موظف آخر بالمنظومة</span>
                    </p>
                  ) : editName.trim() && editingUser && !isAhmedPermanent(editingUser) && getNamePartCount(editName) < 3 ? (
                    <p className="text-[10px] font-bold text-amber-600 flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>يجب إدخال الاسم الثلاثي على الأقل (3 مقاطع)</span>
                    </p>
                  ) : null}
                </div>

                {/* 2. Civil ID Input */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      الرقم المدني الكويتي (12 رقماً) *
                    </label>
                    <span className={`text-[10px] font-mono tabular-nums font-bold ${isValidKuwaitCivilId(editCivilId) ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {normalizeKuwaitCivilId(editCivilId).length} / 12
                    </span>
                  </div>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      required={!isAhmedPermanent(editingUser)}
                      maxLength={12}
                      value={editCivilId}
                      onChange={(e) => {
                        setEditCivilId(normalizeKuwaitCivilId(e.target.value));
                        setEditError(null);
                      }}
                      placeholder="أدخل الرقم المدني المكون من 12 رقماً"
                      className={`w-full pl-3 pr-9 py-2 rounded-xl border ${
                        editCivilId.trim() && editingUser && (isCivilIdTaken(editCivilId, editingUser.id) || !isValidKuwaitCivilId(editCivilId))
                          ? 'border-rose-400 focus:ring-rose-400'
                          : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500/40'
                      } bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono tabular-nums font-bold tracking-wider focus:ring-2 focus:outline-none`}
                    />
                  </div>
                  {editCivilId.trim() && editingUser && isCivilIdTaken(editCivilId, editingUser.id) ? (
                    <p className="text-[10px] font-bold text-rose-500 flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>الرقم المدني مسجل مسبقاً لموظف آخر</span>
                    </p>
                  ) : editCivilId.trim().length > 0 && !isValidKuwaitCivilId(editCivilId) ? (
                    <p className="text-[10px] font-bold text-amber-600 flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>يلزم إدخال 12 رقماً بالضبط</span>
                    </p>
                  ) : null}
                </div>
              </div>

              {/* 3. Job Title & Department */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

              {/* Email & Phone Editor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                    <span>البريد الإلكتروني الوزاري / الرسمي *</span>
                    <Mail className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="example@moe.edu.kw"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono dir-ltr text-right focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                    <span>رقم الهاتف</span>
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                  </label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="+965 9988 1234"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                </div>
              </div>

              {/* PIN Code Editor */}
              <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>الرقم السري للدخول (PIN Code):</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowEditPin(!showEditPin)}
                    className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {showEditPin ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    <span>{showEditPin ? 'إخفاء' : 'إظهار الرقم'}</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showEditPin ? 'text' : 'password'}
                    value={editPin}
                    onChange={(e) => {
                      setEditPin(e.target.value);
                      setEditError(null);
                    }}
                    placeholder="الرقم السري (4 أرقام أو أكثر)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold tracking-widest text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                </div>
              </div>

              {/* Role Selection in Edit Mode */}
              <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-500" />
                    <span>صلاحية الحساب والتفويض:</span>
                  </label>
                  {isAhmedPermanent(editingUser) ? (
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-900">
                      مدير نظام دائم
                    </span>
                  ) : activeIsAdmin ? (
                    <button
                      type="button"
                      onClick={() => {
                        const nextAuth = !editIsAuthorized;
                        setEditIsAuthorized(nextAuth);
                        if (!nextAuth) {
                          setEditRole('employee');
                          setEditPermissions({
                            canManageUsers: false,
                            canManageCirculars: false,
                            canManageSchools: false,
                            canAccessSchoolsDb: false,
                            canExportBackup: false,
                            canApproveTasks: false,
                          });
                        }
                      }}
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full border transition-all flex items-center gap-1 cursor-pointer ${
                        editIsAuthorized || editRole === 'admin'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {editIsAuthorized || editRole === 'admin' ? (
                        <>
                          <ShieldCheck className="w-3 h-3 text-emerald-600" />
                          <span>مفوّض بصلاحيات (اضغط لإلغاء)</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3 text-slate-400" />
                          <span>بدون تفويض (اضغط للتفعيل)</span>
                        </>
                      )}
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!activeIsAdmin}
                    onClick={() => {
                      if (!activeIsAdmin) return;
                      setEditIsAuthorized(true);
                      setEditRole('admin');
                      setEditPermissions({
                        canManageUsers: true,
                        canManageCirculars: true,
                        canManageSchools: true,
                        canAccessSchoolsDb: true,
                        canExportBackup: true,
                        canApproveTasks: true,
                      });
                    }}
                    className={`p-2.5 rounded-xl border text-right transition-all flex items-center gap-2 ${
                      !activeIsAdmin ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      editRole === 'admin' || isAhmedPermanent(editingUser)
                        ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/40 ring-2 ring-amber-500/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                    }`}
                  >
                    <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">مدير النظام (Admin)</p>
                      <p className="text-[9px] text-slate-500 dark:text-slate-400">كامل الصلاحيات والإشراف</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isAhmedPermanent(editingUser) || !activeIsAdmin}
                    onClick={() => {
                      if (!isAhmedPermanent(editingUser) && activeIsAdmin) {
                        setEditRole('employee');
                      }
                    }}
                    className={`p-2.5 rounded-xl border text-right transition-all flex items-center gap-2 ${
                      isAhmedPermanent(editingUser) || !activeIsAdmin
                        ? 'opacity-40 cursor-not-allowed border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/40'
                        : editRole === 'employee'
                        ? 'border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40 ring-2 ring-emerald-500/30 cursor-pointer'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer'
                    }`}
                  >
                    <User className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">حساب موظف (Employee)</p>
                      <p className="text-[9px] text-slate-500 dark:text-slate-400">صلاحيات مخصصة</p>
                    </div>
                  </button>
                </div>

                {/* Granular Permissions Section */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">
                    تخصيص الصلاحيات التفصيلية للحساب:
                  </span>

                  <div className="space-y-1.5">
                    {[
                      {
                        key: 'canManageUsers' as keyof UserPermissions,
                        label: 'إدارة المستخدمين والصلاحيات',
                        desc: 'إمكانية إضافة مستخدمين، ترقية المديرين، وتعديل بياناتهم',
                        icon: Users,
                      },
                      {
                        key: 'canManageCirculars' as keyof UserPermissions,
                        label: 'إدارة ونشر القرارات والتعاميم',
                        desc: 'صلاحية إضافة وحذف الوثائق (ملاحظة: تصفح وقراءة وتحميل كافة النشرات متاح للجميع تلقائياً)',
                        icon: FileText,
                      },
                      {
                        key: 'canManageSchools' as keyof UserPermissions,
                        label: 'إدارة وتحديث دليل مدارس الكويت',
                        desc: 'إضافة منشآت تعليمية جديدة وتعديل بيانات المدارس',
                        icon: School,
                      },
                      {
                        key: 'canAccessSchoolsDb' as keyof UserPermissions,
                        label: 'قاعدة المدارس',
                        desc: 'الاطلاع والبحث في دليل أرقام القواعد المدرسية الرسمية (DB_No)',
                        icon: Building,
                      },
                      {
                        key: 'canExportBackup' as keyof UserPermissions,
                        label: 'تصدير واسترجاع قاعدة البيانات',
                        desc: 'حفظ نسخ احتياطية للمنظومة واسترجاع السجلات',
                        icon: Database,
                      },
                      {
                        key: 'canApproveTasks' as keyof UserPermissions,
                        label: 'اعتماد وتوثيق المهام والإنجازات',
                        desc: 'إغلاق المهام المكتملة وتوثيق الأثر الوظيفي بالشهادات',
                        icon: ShieldCheck,
                      },
                    ].map((p) => {
                      const IconComp = p.icon;
                      const isChecked =
                        editRole === 'admin' || isAhmedPermanent(editingUser)
                          ? true
                          : !!editPermissions[p.key];

                      return (
                        <label
                          key={p.key}
                          className={`flex items-start gap-2.5 p-2 rounded-xl border transition-all cursor-pointer ${
                            isChecked
                              ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/30'
                              : 'border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-800/40 opacity-80'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={!activeIsAdmin || editRole === 'admin' || isAhmedPermanent(editingUser)}
                            checked={isChecked}
                            onChange={(e) => {
                              const nextPerms: UserPermissions = {
                                ...editPermissions,
                                [p.key]: e.target.checked,
                              };
                              setEditPermissions(nextPerms);
                              if (e.target.checked) {
                                setEditIsAuthorized(true);
                              } else if (!Object.values(nextPerms).some(Boolean) && editRole !== 'admin') {
                                setEditIsAuthorized(false);
                              }
                            }}
                            className="mt-1 rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                              <IconComp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>{p.label}</span>
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {p.desc}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Color Options */}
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

              {/* Form Buttons */}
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
                  <span>حفظ بيانات وصلاحيات الحساب</span>
                </button>
              </div>
            </form>
          ) : isAdding ? (
            /* ================= Mode 2: Add New User Mode ================= */
            <form onSubmit={handleCreate} className="space-y-4">
              {addError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 font-bold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{addError}</span>
                </div>
              )}

              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
                <p className="font-bold flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-emerald-600" />
                  <span>إنشاء حساب موظف جديد وتخصيص صلاحياته</span>
                </p>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                  سيتم إنشاء ملف بذاكرة مهام مستقلة مع فحص تلقائي لمنع تكرار الاسم الثلاثي أو الرقم المدني محلياً وبالسحابة.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    اسم الموظف الثلاثي أو الرباعي *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setAddError(null);
                    }}
                    placeholder="مثال: فهد محمد العازمي"
                    className={`w-full px-3 py-2 rounded-xl border ${
                      name.trim() && (isUserNameTaken(name) || getNamePartCount(name) < 3)
                        ? 'border-rose-400 focus:ring-rose-400'
                        : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500/40'
                    } bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-bold focus:ring-2 focus:outline-none`}
                  />
                  {name.trim() && isUserNameTaken(name) ? (
                    <p className="text-[10px] font-bold text-rose-500 flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>الاسم الثلاثي مسجل أو متشابه إملائياً مع موظف آخر — يرجى كتابة الاسم الرباعي المميز</span>
                    </p>
                  ) : name.trim() && getNamePartCount(name) < 3 ? (
                    <p className="text-[10px] font-bold text-amber-600 flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>يرجى كتابة الاسم الثلاثي على الأقل (3 مقاطع)</span>
                    </p>
                  ) : null}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      الرقم المدني الكويتي (12 رقماً) *
                    </label>
                    <span className={`text-[10px] font-mono tabular-nums font-bold ${isValidKuwaitCivilId(civilId) ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {normalizeKuwaitCivilId(civilId).length} / 12
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={12}
                    value={civilId}
                    onChange={(e) => {
                      setCivilId(normalizeKuwaitCivilId(e.target.value));
                      setAddError(null);
                    }}
                    placeholder="أدخل الرقم المدني المكون من 12 رقماً"
                    className={`w-full px-3 py-2 rounded-xl border ${
                      civilId.trim() && (isCivilIdTaken(civilId) || !isValidKuwaitCivilId(civilId))
                        ? 'border-rose-400 focus:ring-rose-400'
                        : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500/40'
                    } bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono tabular-nums font-bold tracking-wider focus:ring-2 focus:outline-none`}
                  />
                  {civilId.trim() && isCivilIdTaken(civilId) ? (
                    <p className="text-[10px] font-bold text-rose-500 flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>الرقم المدني مسجل مسبقاً لموظف آخر</span>
                    </p>
                  ) : civilId.trim().length > 0 && !isValidKuwaitCivilId(civilId) ? (
                    <p className="text-[10px] font-bold text-amber-600 flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>يلزم إدخال 12 رقماً بالضبط</span>
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    المسمى الوظيفي *
                  </label>
                  <input
                    type="text"
                    required
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="مثال: موجه فني / منسق إداري"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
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
                    placeholder="مثال: منطقة العاصمة التعليمية"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                </div>
              </div>

              {/* Phone & Email Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                    <span>رقم هاتف الموظف (اختياري)</span>
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="مثال: +965 9988 1234 أو 99881234"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                    <span>البريد الإلكتروني الوزاري / الرسمي *</span>
                    <Mail className="w-3.5 h-3.5 text-emerald-600" />
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="مثال: employee@moe.edu.kw أو user@gov.kw"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono dir-ltr text-right"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    رمز الدخول السري (PIN) *
                  </label>
                  <input
                    type="text"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="رمز الدخول (افتراضي: 1234)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold tracking-widest text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    صلاحية ورتبة الحساب
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => {
                      const role = e.target.value as 'admin' | 'employee';
                      setNewRole(role);
                      if (role === 'admin') {
                        setNewIsAuthorized(true);
                        setNewPermissions({
                          canManageUsers: true,
                          canManageCirculars: true,
                          canManageSchools: true,
                          canAccessSchoolsDb: true,
                          canExportBackup: true,
                          canApproveTasks: true,
                        });
                      } else {
                        setNewIsAuthorized(false);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  >
                    <option value="employee">حساب موظف عادي</option>
                    <option value="admin">مدير نظام (كامل الصلاحيات والإشراف)</option>
                  </select>
                </div>
              </div>

              {/* Add Modal Buttons */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-2 shadow-md shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-white" />
                  <span>تأكيد إضافة الموظف</span>
                </button>
              </div>
            </form>
          ) : activeTab === 'permissions' ? (
            /* ================= Mode 3: Permissions & Delegation Management Matrix ================= */
            <div className="space-y-4">
              {!activeIsAdmin ? (
                /* Non-admin view: Strictly locked notice */
                <div className="p-6 rounded-3xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center space-y-4 animate-in fade-in">
                  <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
                    <Lock className="w-8 h-8" />
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="text-base font-bold text-slate-900 dark:text-white">
                      صلاحيات إدارة النظام مقيدة
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                      حسابك الحالي <strong>({activeUserObj?.name})</strong> مسجل كـ حساب موظف عادي.
                      وفقاً لسياسة أمان المنظومة، <strong>يُمنع أي مستخدم من صلاحية النظام</strong>، ولا يتم منح أي صلاحيات إشرافية إلا بعد صدور تفويض معتمد من <strong>مدير النظام المعتمد</strong>.
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-[11px] text-amber-900 dark:text-amber-200 inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>لطلب تفويض صلاحية إدارية، يرجى التنسيق المباشر مع مدير النظام.</span>
                  </div>
                </div>
              ) : (
                /* Admin view: Full delegation control panel */
                <>
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-blue-500/10 border-2 border-amber-500/40 text-xs space-y-2 shadow-xs">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="font-black text-amber-900 dark:text-amber-200 flex items-center gap-1.5 text-sm">
                        <Crown className="w-4 h-4 text-amber-500 fill-amber-500" />
                        لوحة تفويض صلاحيات النظام من مدير النظام
                      </span>
                      <span className="text-[10px] bg-amber-500 text-slate-950 px-2.5 py-0.5 rounded-full font-black shadow-xs flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" />
                        سياسة المنع والتفويض مفعلة 🇰🇼
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                      القاعدة الرسمية: <strong>يُمنع أي مستخدم من صلاحية النظام</strong> تلقائياً، ولا يتمتع أي حساب بصلاحيات إدارة المدارس، نشر التعاميم، تصدير قواعد البيانات، أو إدارة الموظفين إلا بعد منح تفويض صريح من قبلك.
                    </p>
                  </div>

                  {/* Users Permissions Detailed List */}
                  <div className="space-y-3">
                    {users.map((u) => {
                      const isAdmin = isUserAdmin(u);
                      const isAhmed = isAhmedPermanent(u);
                      const isDelegated = isAhmed || u.isAuthorizedByAdmin === true;
                      const perms = getUserPermissions(u);

                      return (
                        <div
                          key={u.id}
                          className={`p-4 rounded-2xl border transition-all space-y-3 ${
                            isAhmed
                              ? 'border-amber-300 dark:border-amber-700/80 bg-amber-50/40 dark:bg-amber-950/20 shadow-xs'
                              : isDelegated
                              ? 'border-emerald-300 dark:border-emerald-700/70 bg-emerald-50/30 dark:bg-emerald-950/20'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 opacity-90'
                          }`}
                        >
                          {/* User Identity Header */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-10 h-10 rounded-xl ${u.avatarColor} text-white flex items-center justify-center font-bold text-sm shrink-0`}
                              >
                                {u.name.charAt(0)}
                              </div>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                                    {u.name}
                                  </h4>
                                  {isAhmed ? (
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 flex items-center gap-1 shadow-xs">
                                      <Crown className="w-3 h-3 fill-current" />
                                      مدير النظام الأساسي
                                    </span>
                                  ) : isDelegated ? (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 flex items-center gap-1">
                                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                      مفوض بصلاحيات النظام
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 flex items-center gap-1">
                                      <Lock className="w-3 h-3 text-rose-500" />
                                      غير مفوض (محجوب عن الصلاحيات)
                                    </span>
                                  )}
                                  {u.hasFaceIdEnabled && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 border border-teal-300 dark:border-teal-700 flex items-center gap-1">
                                      <ScanFace className="w-3 h-3 text-teal-600" />
                                      بصمة الوجه مفعلة 📱
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex-wrap">
                                  <span>{u.jobTitle}</span>
                                  <span>·</span>
                                  <span className="font-mono text-emerald-600 dark:text-emerald-400">المدني: {u.civilId || u.employeeNumber}</span>
                                  {u.delegatedBy && !isAhmed && (
                                    <>
                                      <span>·</span>
                                      <span className="text-[11px] text-slate-400">
                                        المفوض: {u.delegatedBy}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Top Action: Delegation Grant / Revoke */}
                            <div className="flex items-center gap-2 shrink-0">
                              {!isAhmed && (
                                <>
                                  {isDelegated ? (
                                    <button
                                      type="button"
                                      onClick={() => handleRevokeDelegation(u)}
                                      className="px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                                      title="سحب التفويض وحجب صلاحيات النظام فوراً"
                                    >
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>سحب التفويض 🚫</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleGrantDelegation(u, 'employee')}
                                      className="px-3 py-1.5 rounded-xl border border-emerald-400 dark:border-emerald-700 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                                      title="منح تفويض صلاحيات النظام من مدير النظام"
                                    >
                                      <ShieldCheck className="w-3.5 h-3.5" />
                                      <span>منح تفويض النظام 🛡️</span>
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleQuickToggleAdmin(u)}
                                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition-all cursor-pointer ${
                                      isAdmin
                                        ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-amber-400'
                                    }`}
                                    title={isAdmin ? 'إلغاء صفة مدير النظام' : 'ترقية لمدير نظام مفوض'}
                                  >
                                    <Crown className={`w-3.5 h-3.5 ${isAdmin ? 'text-amber-600 fill-amber-500' : 'text-slate-400'}`} />
                                    <span>{isAdmin ? 'مدير مفوض' : 'ترقية لمدير'}</span>
                                  </button>
                                </>
                              )}

                              <button
                                type="button"
                                onClick={() => handleStartEdit(u)}
                                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3 text-emerald-600" />
                                <span>تعديل</span>
                              </button>
                            </div>
                          </div>

                          {/* Permissions Tags / Toggles Bar */}
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                                حالة الصلاحيات النشطة:
                              </span>
                              {!isDelegated && !isAhmed && (
                                <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                                  <Lock className="w-2.5 h-2.5" />
                                  الصلاحيات معطلة لعدم وجود تفويض
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {[
                                {
                                  key: 'canManageUsers' as keyof UserPermissions,
                                  label: 'إدارة المستخدمين والتفويض',
                                  icon: Users,
                                  active: isAdmin || !!perms.canManageUsers,
                                },
                                {
                                  key: 'canManageCirculars' as keyof UserPermissions,
                                  label: 'نشر القرارات (الاطلاع متاح للجميع)',
                                  icon: FileText,
                                  active: isAdmin || !!perms.canManageCirculars,
                                },
                                {
                                  key: 'canManageSchools' as keyof UserPermissions,
                                  label: 'تعديل دليل المدارس',
                                  icon: School,
                                  active: isAdmin || !!perms.canManageSchools,
                                },
                                {
                                  key: 'canAccessSchoolsDb' as keyof UserPermissions,
                                  label: 'قاعدة المدارس',
                                  icon: Building,
                                  active: isAdmin || !!perms.canAccessSchoolsDb,
                                },
                                {
                                  key: 'canExportBackup' as keyof UserPermissions,
                                  label: 'تصدير النسخ الاحتياطية',
                                  icon: Database,
                                  active: isAdmin || !!perms.canExportBackup,
                                },
                                {
                                  key: 'canApproveTasks' as keyof UserPermissions,
                                  label: 'اعتماد وتوثيق المهام',
                                  icon: ShieldCheck,
                                  active: isAdmin || !!perms.canApproveTasks,
                                },
                              ].map((perm) => {
                                const IconComponent = perm.icon;
                                const canToggle = activeIsAdmin && !isAdmin && !isAhmed;
                                return (
                                  <button
                                    key={perm.key}
                                    type="button"
                                    disabled={!canToggle}
                                    onClick={() => handleToggleSpecificPermission(u, perm.key)}
                                    className={`p-2 rounded-xl border text-right transition-all flex items-center justify-between text-xs ${
                                      perm.active
                                        ? 'border-emerald-300 dark:border-emerald-700/80 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200'
                                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-slate-500 dark:text-slate-400 hover:opacity-100 opacity-85'
                                    } ${canToggle ? 'cursor-pointer hover:border-emerald-500' : 'cursor-default'}`}
                                    title={
                                      isAdmin
                                        ? 'مفعلة تلقائياً لمدير النظام'
                                        : !isDelegated
                                        ? 'انقر لتفعيل التفويض ومنح هذه الصلاحية مباشرة'
                                        : 'انقر للتبديل'
                                    }
                                  >
                                    <div className="flex items-center gap-1.5 truncate">
                                      <IconComponent className={`w-3.5 h-3.5 shrink-0 ${perm.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                                      <span className="truncate text-[11px] font-bold">{perm.label}</span>
                                    </div>
                                    <span className={`w-2 h-2 rounded-full shrink-0 ${perm.active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'}`} />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          ) : (
            /* ================= Mode 4: Default Users List View ================= */
            <>
              {/* Quick Edit Current Profile shortcut button */}
              {activeUserObj && (
                <button
                  onClick={() => handleStartEdit(activeUserObj)}
                  type="button"
                  className="w-full p-2.5 rounded-2xl bg-emerald-50/80 hover:bg-emerald-100/90 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-between transition-colors cursor-pointer shadow-xs"
                >
                  <div className="flex items-center gap-2">
                    <Pencil className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>تعديل اسم المستخدم، الرقم المدني، والصلاحيات للحساب الحالي ({activeUserObj.name})</span>
                  </div>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">تعديل ←</span>
                </button>
              )}

              {/* Duplicate Scan & Cleanup Toolbar */}
              {activeIsAdmin && (
                <div className="p-3 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      <span>فحص وتنظيف تكرار الأسماء والأرقام المدنية</span>
                    </p>
                    <p className="text-[10px] text-blue-700/80 dark:text-blue-300/80">
                      يدمج السجلات المكررة تلقائياً محلياً وبالسحابة مع حفظ كافة المهام والبصمات دون فقدان.
                    </p>
                    {cleanupNotice && (
                      <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 pt-1 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{cleanupNotice}</span>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isCleaningDuplicates}
                    onClick={handleCleanupDuplicates}
                    className="shrink-0 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isCleaningDuplicates ? 'جاري الفحص...' : 'فحص وتنظيف التكرارات'}</span>
                  </button>
                </div>
              )}

              {/* Users Cards */}
              <div className="space-y-2.5">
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
                            {isAhmedPermanent(u) ? (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 flex items-center gap-1 shadow-xs">
                                <Crown className="w-3 h-3 fill-current" />
                                مدير النظام الأساسي
                              </span>
                            ) : u.isAuthorizedByAdmin ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 flex items-center gap-1 shadow-xs">
                                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                {u.role === 'admin' ? 'مدير مفوض' : 'موظف مفوض'}
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 flex items-center gap-1">
                                <Lock className="w-2.5 h-2.5 text-amber-500" />
                                غير مفوض (بدون صلاحيات)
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

                      {/* Action buttons */}
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        {activeIsAdmin && !isAhmedPermanent(u) && (
                          <button
                            type="button"
                            onClick={() => handleQuickToggleAdmin(u)}
                            className={`px-2 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer shadow-xs ${
                              isThisUserAdmin
                                ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-amber-400 hover:text-amber-700'
                            }`}
                            title={isThisUserAdmin ? 'تحويل لحساب موظف عادي' : 'ترقية لمدير نظام بصلاحيات كاملة'}
                          >
                            <Crown className={`w-3 h-3 ${isThisUserAdmin ? 'text-amber-600 fill-amber-500' : 'text-slate-400'}`} />
                            <span>{isThisUserAdmin ? 'تحويل لموظف' : 'ترقية لمدير'}</span>
                          </button>
                        )}

                        <button
                          onClick={() => handleStartEdit(u)}
                          type="button"
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer shadow-xs"
                          title="تعديل اسم المستخدم، الرقم المدني، والصلاحيات"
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

              {/* Bottom Actions Bar */}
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
                            مسح ذاكرة المستخدمين وملفات الموظفين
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
                            ? 'مسح كافة حسابات الموظفين والملفات والإبقاء على حساب مدير النظام الرئيسي دائم'
                            : 'هذه الصلاحية محصورة بمديري النظام المعتمدين.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {purgeSuccess && (
                    <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-1.5 animate-in fade-in">
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>تم مسح ذاكرة المستخدمين وتثبيت حساب مدير النظام بنجاح!</span>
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
                            هل أنت متأكد من مسح جميع ذاكرة وأسماء الموظفين والملفات؟ سيتم الإبقاء حصرياً على ملف مدير النظام المعتمد.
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
                  ) : null}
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
          )}
        </div>
      </div>

    </div>
  );
};
