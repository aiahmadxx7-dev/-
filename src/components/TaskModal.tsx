/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Task,
  Priority,
  TaskCategory,
  SubTask,
  KUWAIT_EDUCATIONAL_DISTRICTS,
  SCHOOL_STAGES,
  SchoolItem,
  SchoolStageType,
  UserProfile,
} from '../types.ts';
import { X, Plus, Trash2, Calendar, Tag, AlertCircle, School, Building, Check, Sparkles, UserPlus, UserCheck, Shield, Search } from 'lucide-react';
import {
  getSchools,
  addSchool,
  getUsers,
  addUserProfile,
  cleanExactFullName,
  normalizeKuwaitCivilId,
  isValidKuwaitCivilId,
  getNamePartCount,
  isUserNameTaken,
  isCivilIdTaken,
  findUserByExactNameOrCivilId,
  generateUniqueKuwaitCivilId,
} from '../utils/storage.ts';
import { checkCloudUserUniqueness } from '../lib/cloudSync.ts';
import { searchSchoolsDb, SchoolDbRecord } from '../data/kuwaitSchoolsDbData.ts';


interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUserId: string;
  users?: UserProfile[];
  taskToEdit?: Task;
  canAccessSchoolsDb?: boolean;
  onSave: (task: Omit<Task, 'id' | 'createdAt'> | Task) => void;
  onUserCreated?: () => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  activeUserId,
  users: passedUsers,
  taskToEdit,
  canAccessSchoolsDb = false,
  onSave,
  onUserCreated,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('المدارس');
  const [priority, setPriority] = useState<Priority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [subtasks, setSubtasks] = useState<SubTask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');

  // User Assignment & Inline User Creation
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [assignedUserId, setAssignedUserId] = useState(activeUserId);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserCivilId, setNewUserCivilId] = useState('');
  const [newUserJob, setNewUserJob] = useState('');
  const [newUserDept, setNewUserDept] = useState('قطاع المدارس والتعليم العام');
  const [inlineUserError, setInlineUserError] = useState<string | null>(null);
  const [userCreatedSuccess, setUserCreatedSuccess] = useState(false);

  // Schools state
  const [schoolsList, setSchoolsList] = useState<SchoolItem[]>([]);
  const [selectedStage, setSelectedStage] = useState<SchoolStageType>('متوسط');
  const [schoolName, setSchoolName] = useState('');
  const [educationalDistrict, setEducationalDistrict] = useState<string>('منطقة العاصمة التعليمية');
  const [inlineNewSchoolName, setInlineNewSchoolName] = useState('');
  const [showAddSuccess, setShowAddSuccess] = useState(false);
  const [schoolSearchQuery, setSchoolSearchQuery] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSchoolsList(getSchools());
      const loadedUsers = passedUsers && passedUsers.length > 0 ? passedUsers : getUsers();
      setAllUsers(loadedUsers);
      setAssignedUserId(taskToEdit ? taskToEdit.userId : activeUserId);
    }
  }, [isOpen, passedUsers, taskToEdit, activeUserId]);

  useEffect(() => {
    if (taskToEdit) {
      setTitle(taskToEdit.title);
      setDescription(taskToEdit.description || '');
      setCategory(taskToEdit.category);
      setPriority(taskToEdit.priority);
      setDueDate(taskToEdit.dueDate);
      setNotes(taskToEdit.notes || '');
      setSubtasks(taskToEdit.subtasks || []);
      setSchoolName(taskToEdit.schoolName || '');
      setEducationalDistrict(taskToEdit.educationalDistrict || 'منطقة العاصمة التعليمية');
      if (taskToEdit.schoolStage && (['رياض أطفال', 'ابتدائي', 'متوسط', 'ثانوي'] as SchoolStageType[]).includes(taskToEdit.schoolStage as SchoolStageType)) {
        setSelectedStage(taskToEdit.schoolStage as SchoolStageType);
      }
    } else {
      // Defaults for new task
      setTitle('');
      setDescription('');
      setCategory('المدارس');
      setPriority('medium');
      // Default due date: tomorrow
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      setDueDate(tomorrow.toISOString().split('T')[0]);
      setNotes('');
      setSubtasks([]);
      setSchoolName('');
      setEducationalDistrict('منطقة العاصمة التعليمية');
      setSelectedStage('متوسط');
    }
  }, [taskToEdit, isOpen]);

  if (!isOpen) return null;

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return;
    setSubtasks([
      ...subtasks,
      {
        id: `sub_${Date.now()}`,
        title: newSubtaskTitle.trim(),
        completed: false,
      },
    ]);
    setNewSubtaskTitle('');
  };

  const handleRemoveSubtask = (id: string) => {
    setSubtasks(subtasks.filter((s) => s.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;

    if (taskToEdit) {
      onSave({
        ...taskToEdit,
        userId: assignedUserId || taskToEdit.userId,
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        dueDate,
        schoolName: schoolName.trim() || undefined,
        educationalDistrict: schoolName.trim() ? educationalDistrict : undefined,
        schoolStage: schoolName.trim() ? selectedStage : undefined,
        notes: notes.trim(),
        subtasks,
      });
    } else {
      onSave({
        userId: assignedUserId || activeUserId,
        title: title.trim(),
        description: description.trim(),
        category,
        priority,
        dueDate,
        status: 'in_progress',
        schoolName: schoolName.trim() || undefined,
        educationalDistrict: schoolName.trim() ? educationalDistrict : undefined,
        schoolStage: schoolName.trim() ? selectedStage : undefined,
        notes: notes.trim(),
        subtasks,
      });
    }
    onClose();
  };

  const categories: TaskCategory[] = ['المدارس', 'مراسلات', 'تقارير', 'اجتماعات', 'مشاريع', 'متابعة', 'أخرى'];

  const popularKuwaitSchools = [
    'مدرسة مشعان الخضير المشعان المتوسطة',
    'ثانوية الروضة للبنات',
    'ثانوية صالح الرويح للبنين',
    'ثانوية كيفان للبنين',
    'مدرسة أم المرادم الابتدائية',
    'مدرسة دسمان النموذجية',
    'ثانوية الفروانية للبنات',
    'مدرسة كاظمة المتوسطة',
    'ثانوية صباح السالم للبنين',
    'مدرسة سعد بن أبي وقاص الابتدائية',
  ];

  const handleInlineCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setInlineUserError(null);
    const cleanName = cleanExactFullName(newUserName);
    const cleanJob = newUserJob.trim();
    const cleanCivil = normalizeKuwaitCivilId(newUserCivilId);

    if (!cleanName || !cleanJob) {
      setInlineUserError('يرجى إدخال الاسم الثلاثي والمسمى الوظيفي للمستخدم الجديد.');
      return;
    }

    if (getNamePartCount(cleanName) < 3) {
      setInlineUserError('يرجى إدخال الاسم الثلاثي على الأقل (مثال: خالد فهد الرشيدي) لمنع تشابه الأسماء.');
      return;
    }

    if (!isValidKuwaitCivilId(cleanCivil)) {
      setInlineUserError('الرقم المدني الكويتي يجب أن يتكون من 12 رقماً إنجليزياً صحيحاً.');
      return;
    }

    if (isUserNameTaken(cleanName)) {
      setInlineUserError('هذا الاسم الثلاثي مسجل أو متشابه إملائياً مع موظف آخر — اختره من القائمة أو أضف الاسم الرباعي.');
      return;
    }

    if (isCivilIdTaken(cleanCivil)) {
      setInlineUserError('هذا الرقم المدني مسجل مسبقاً لموظف آخر بالمنظومة.');
      return;
    }

    const cloudCheck = await checkCloudUserUniqueness(cleanName, cleanCivil);
    if (cloudCheck && !cloudCheck.valid) {
      setInlineUserError(cloudCheck.error || 'الاسم الثلاثي أو الرقم المدني مسجل مسبقاً في السحابة.');
      return;
    }

    try {
      const created = addUserProfile({
        name: cleanName,
        jobTitle: cleanJob,
        department: newUserDept.trim() || 'قطاع المدارس والتعليم العام',
        civilId: cleanCivil,
        employeeNumber: cleanCivil,
        avatarColor: 'bg-emerald-600',
        email: `${cleanCivil}@moe.edu.kw`,
        phone: '+965 9000 0000',
        joinDate: new Date().toISOString().split('T')[0],
        pin: '1234',
      });
      const refreshed = getUsers();
      setAllUsers(refreshed);
      setAssignedUserId(created.id);
      setIsCreatingUser(false);
      setNewUserName('');
      setNewUserCivilId('');
      setNewUserJob('');
      setInlineUserError(null);
      setUserCreatedSuccess(true);
      setTimeout(() => setUserCreatedSuccess(false), 3000);
      if (onUserCreated) onUserCreated();
    } catch (err: any) {
      setInlineUserError(err?.message || 'تعذر إنشاء المستخدم بسبب تكرار الاسم أو الرقم المدني.');
    }
  };

  const schoolRoleSuggestions = [
    'موجه فني للمدارس',
    'مدير مدرسة',
    'منسق شؤون تعليمية',
    'مهندس صيانة مدارس',
    'مشرف رياض أطفال',
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {taskToEdit ? 'تعديل مهمة العمل' : 'إضافة مهمة عمل جديدة'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              حدد التفاصيل والمستخدم المكلف والمدرسة المعنية
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 max-h-[75vh] overflow-y-auto space-y-3.5">
          {/* اختيار أو إنشاء اسم المستخدم لإضافة مهام المدارس */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-emerald-600" />
                المستخدم / الموظف المكلف بالمهمة:
              </label>
              <button
                type="button"
                onClick={() => {
                  const next = !isCreatingUser;
                  setIsCreatingUser(next);
                  setInlineUserError(null);
                  if (next && !newUserCivilId) {
                    setNewUserCivilId(generateUniqueKuwaitCivilId());
                  }
                }}
                className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {isCreatingUser ? 'إلغاء' : '+ إنشاء اسم مستخدم جديد'}
              </button>
            </div>

            {!isCreatingUser ? (
              <div className="space-y-1">
                <select
                  value={assignedUserId}
                  onChange={(e) => setAssignedUserId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                >
                  {allUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — ({u.jobTitle})
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400">
                  يمكنك تكليف موظف آخر أو إنشاء مستخدم جديد مخصص لمهام المدارس.
                </p>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-400 dark:border-emerald-700 space-y-2.5 animate-in fade-in">
                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                  <UserPlus className="w-3.5 h-3.5" />
                  إنشاء اسم مستخدم جديد لمهام المدارس:
                </p>

                {inlineUserError && (
                  <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{inlineUserError}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <div>
                    <input
                      type="text"
                      value={newUserName}
                      onChange={(e) => {
                        setNewUserName(e.target.value);
                        setInlineUserError(null);
                      }}
                      placeholder="الاسم الثلاثي للمستخدم (مثال: سالم خالد الرشيدي)"
                      className={`w-full px-3 py-1.5 rounded-xl border ${
                        cleanExactFullName(newUserName) && isUserNameTaken(newUserName)
                          ? 'border-rose-400 focus:ring-rose-400'
                          : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500/40'
                      } bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:outline-none`}
                    />
                    {cleanExactFullName(newUserName) && isUserNameTaken(newUserName) && (() => {
                      const existingMatch = findUserByExactNameOrCivilId(newUserName, '');
                      return (
                        <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-rose-600 dark:text-rose-300 font-bold">
                          <span>يوجد موظف مسجل باسم ثلاثي مشابه</span>
                          {existingMatch && (
                            <button
                              type="button"
                              onClick={() => {
                                setAssignedUserId(existingMatch.id);
                                setIsCreatingUser(false);
                                setNewUserName('');
                                setInlineUserError(null);
                              }}
                              className="text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                            >
                              اختيار ({existingMatch.name})
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                        الرقم المدني الكويتي (12 رقماً) *
                      </span>
                      <span className="text-[10px] font-mono tabular-nums text-slate-400">
                        {normalizeKuwaitCivilId(newUserCivilId).length} / 12
                      </span>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={12}
                      value={newUserCivilId}
                      onChange={(e) => {
                        setNewUserCivilId(normalizeKuwaitCivilId(e.target.value).slice(0, 12));
                        setInlineUserError(null);
                      }}
                      placeholder="295081203456"
                      className={`w-full px-3 py-1.5 rounded-xl border ${
                        normalizeKuwaitCivilId(newUserCivilId) && isCivilIdTaken(newUserCivilId)
                          ? 'border-rose-400 focus:ring-rose-400'
                          : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500/40'
                      } bg-slate-50 dark:bg-slate-800 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:ring-2 focus:outline-none`}
                    />
                  </div>

                  <div>
                    <input
                      type="text"
                      value={newUserJob}
                      onChange={(e) => setNewUserJob(e.target.value)}
                      placeholder="المسمى الوظيفي (مثال: موجه فني للمدارس)"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                    />
                    <div className="flex items-center gap-1 overflow-x-auto pt-1 pb-0.5 text-[9px] scrollbar-none">
                      <span className="text-slate-400 shrink-0">أدوار مقترحة:</span>
                      {schoolRoleSuggestions.map((role) => (
                        <button
                          key={role}
                          type="button"
                          onClick={() => setNewUserJob(role)}
                          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 transition-colors"
                        >
                          {role}
                        </button>
                      ))}
                    </div>
                  </div>

                  <input
                    type="text"
                    value={newUserDept}
                    onChange={(e) => setNewUserDept(e.target.value)}
                    placeholder="الجهة / المنطقة التعليمية"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                  />

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreatingUser(false);
                        setInlineUserError(null);
                      }}
                      className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleInlineCreateUser({ preventDefault: () => {} } as React.FormEvent)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      إنشاء وتكليف بالمهمة
                    </button>
                  </div>
                </div>
              </div>
            )}

            {userCreatedSuccess && (
              <p className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                <Check className="w-3 h-3 stroke-[3]" />
                تم إنشاء اسم المستخدم الجديد بنجاح وتكليفه بالمهمة!
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              عنوان المهمة الوظيفية *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: إعداد مذكرة الترقية بالاختيار وتدقيق تقارير الكفاءة"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              شرح وتفاصيل المهمة
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وصف تفصيلي للإجراءات المطلوبة..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                تصنيف المهمة
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                مستوى الأولوية
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              >
                <option value="high">عاجلة جداً (أولوية قصوى)</option>
                <option value="medium">متوسطة الأهمية</option>
                <option value="low">عادية / روتينية</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              تاريخ الاستحقاق النهائي *
            </label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono"
            />
          </div>

          {/* خانة المدارس والمراحل التعليمية (School Fields & Stages) */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                <School className="w-4 h-4 text-emerald-600" />
                خانة المدارس والمراحل التعليمية (الكويت)
              </span>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">
                رياض أطفال · ابتدائي · متوسط · ثانوي
              </span>
            </div>

            {/* 1. اختيار المرحلة (Stage Selector) */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                المرحلة التعليمية:
              </label>
              <div className="grid grid-cols-4 gap-1.5 p-1 bg-white/80 dark:bg-slate-900/80 rounded-xl border border-slate-200 dark:border-slate-700">
                {SCHOOL_STAGES.map((stg) => {
                  const isStgActive = selectedStage === stg;
                  const countInStage = schoolsList.filter((s) => s.stage === stg).length;
                  return (
                    <button
                      key={stg}
                      type="button"
                      onClick={() => {
                        setSelectedStage(stg);
                        if (category !== 'المدارس') setCategory('المدارس');
                      }}
                      className={`py-2 px-1 text-center rounded-lg transition-all cursor-pointer ${
                        isStgActive
                          ? 'bg-emerald-600 text-white font-bold shadow-sm'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
                      }`}
                    >
                      <span className="text-xs block">
                        {stg === 'رياض أطفال' ? '👶' : stg === 'ابتدائي' ? '🎒' : stg === 'متوسط' ? '📚' : '🎓'}
                      </span>
                      <span className="text-[11px] block mt-0.5 leading-tight">{stg}</span>
                      <span className="text-[9px] opacity-75 font-mono tabular-nums">({countInStage})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. خانة بحث سريع باسم المدرسة (ورقم القاعدة DB_No للمدير والمفوضين فقط) */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-emerald-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={schoolSearchQuery}
                  onChange={(e) => setSchoolSearchQuery(e.target.value)}
                  placeholder={
                    canAccessSchoolsDb
                      ? 'ابحث باسم المدرسة أو رقم القاعدة DB_No (مثال: 1303 أو كيفان)...'
                      : 'ابحث باسم المدرسة أو المنطقة (مثال: كيفان)...'
                  }
                  className="w-full pr-8 pl-8 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
                />
                {schoolSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setSchoolSearchQuery('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 hover:text-slate-600 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800"
                  >
                    مسح
                  </button>
                )}
              </div>

              {/* نتائج البحث السريع */}
              {schoolSearchQuery.trim() ? (
                <div className="space-y-1 max-h-40 overflow-y-auto p-1.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-emerald-200 dark:border-emerald-800">
                  {canAccessSchoolsDb ? (
                    <>
                      {searchSchoolsDb(schoolSearchQuery, 'الكل').slice(0, 8).map((match) => (
                        <button
                          key={`srch-${match.stage}-${match.dbNo}`}
                          type="button"
                          onClick={() => {
                            setSchoolName(match.name);
                            setSelectedStage(match.stage);
                            setEducationalDistrict(match.district);
                            setSchoolSearchQuery('');
                            if (category !== 'المدارس') setCategory('المدارس');
                          }}
                          className="w-full p-2 text-right rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors flex items-center justify-between gap-2 border border-transparent hover:border-emerald-200 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {match.name}
                              </span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 font-medium">
                                {match.stage}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400">
                              📍 {match.area} · {match.district}
                            </span>
                          </div>
                          <span className="shrink-0 px-2 py-0.5 rounded-md font-mono text-xs font-black bg-emerald-600 text-white shadow-2xs">
                            DB: {match.dbNo}
                          </span>
                        </button>
                      ))}
                      {searchSchoolsDb(schoolSearchQuery, 'الكل').length === 0 && (
                        <p className="text-center py-2 text-xs text-slate-400">
                          لم يتم العثور على مدرسة برقم القاعدة أو الاسم هذا
                        </p>
                      )}
                    </>
                  ) : (
                    (() => {
                      const q = schoolSearchQuery.trim().toLowerCase();
                      const filtered = schoolsList
                        .filter(
                          (s) =>
                            s.name.toLowerCase().includes(q) ||
                            (s.area || '').toLowerCase().includes(q) ||
                            (s.district || '').toLowerCase().includes(q)
                        )
                        .slice(0, 8);
                      if (filtered.length === 0) {
                        return (
                          <p className="text-center py-2 text-xs text-slate-400">
                            لم يتم العثور على مدرسة بهذا الاسم أو المنطقة
                          </p>
                        );
                      }
                      return filtered.map((match) => (
                        <button
                          key={`srch-basic-${match.id}`}
                          type="button"
                          onClick={() => {
                            setSchoolName(match.name);
                            setSelectedStage(match.stage);
                            if (match.district) setEducationalDistrict(match.district);
                            setSchoolSearchQuery('');
                            if (category !== 'المدارس') setCategory('المدارس');
                          }}
                          className="w-full p-2 text-right rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors flex items-center justify-between gap-2 border border-transparent hover:border-emerald-200 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {match.name}
                              </span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 font-medium">
                                {match.stage}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400">
                              {match.area ? `📍 ${match.area} · ` : ''}{match.district || 'منطقة العاصمة التعليمية'}
                            </span>
                          </div>
                        </button>
                      ));
                    })()
                  )}
                </div>
              ) : null}

              {/* المدارس المسجلة تحت المرحلة المحددة */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="font-bold">
                    اختر مدرسة مسجلة تحت مرحلة ({selectedStage}):
                  </span>
                  <span className="text-[10px] text-slate-400">اضغط للاختيار السريع</span>
                </div>

                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80">
                  {schoolsList.filter((s) => s.stage === selectedStage).length === 0 ? (
                    <p className="text-xs text-slate-400 py-1 w-full text-center">
                      لا توجد مدارس مضافة لهذه المرحلة بعد.
                    </p>
                  ) : (
                    schoolsList
                      .filter((s) => s.stage === selectedStage)
                      .map((s) => {
                        const isChosen = schoolName === s.name;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setSchoolName(s.name);
                              if (s.district) setEducationalDistrict(s.district);
                              if (category !== 'المدارس') setCategory('المدارس');
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1 cursor-pointer ${
                              isChosen
                                ? 'bg-emerald-600 text-white font-bold shadow-sm ring-2 ring-emerald-500/40'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-emerald-100 hover:text-emerald-900 dark:hover:bg-slate-700'
                            }`}
                          >
                            {isChosen && <Check className="w-3 h-3 stroke-[3]" />}
                            <span>{s.name}</span>
                            {canAccessSchoolsDb && s.dbNo && (
                              <span className="text-[9px] font-mono opacity-80 bg-black/10 dark:bg-white/10 px-1 py-0.2 rounded">
                                #{s.dbNo}
                              </span>
                            )}
                          </button>
                        );
                      })
                  )}
                </div>
              </div>
            </div>


            {/* 3. السماح بإضافة أسماء المدارس تحت كل مرحلة (Live Inline Add) */}
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                + إضافة اسم مدرسة جديدة تحت مرحلة ({selectedStage}):
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={inlineNewSchoolName}
                  onChange={(e) => setInlineNewSchoolName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (inlineNewSchoolName.trim()) {
                        const created = addSchool(inlineNewSchoolName.trim(), selectedStage, educationalDistrict);
                        setSchoolsList(getSchools());
                        setSchoolName(created.name);
                        setInlineNewSchoolName('');
                        setShowAddSuccess(true);
                        setTimeout(() => setShowAddSuccess(false), 2500);
                      }
                    }
                  }}
                  placeholder={`اكتب اسم مدرسة لمرحلة ${selectedStage}...`}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!inlineNewSchoolName.trim()) return;
                    const created = addSchool(inlineNewSchoolName.trim(), selectedStage, educationalDistrict);
                    setSchoolsList(getSchools());
                    setSchoolName(created.name);
                    setInlineNewSchoolName('');
                    setShowAddSuccess(true);
                    setTimeout(() => setShowAddSuccess(false), 2500);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs whitespace-nowrap cursor-pointer transition-colors"
                >
                  + إضافة للمرحلة
                </button>
              </div>

              {showAddSuccess && (
                <p className="text-[10px] text-emerald-600 font-bold flex items-center gap-1 pt-0.5">
                  <Check className="w-3 h-3 stroke-[3]" />
                  تمت إضافة المدرسة بنجاح واختيارها للمهمة!
                </p>
              )}
            </div>

            {/* 4. المدرسة المحددة الحالية والمنطقة التعليمية */}
            <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-slate-700/60">
              {schoolName ? (
                <div className="flex items-center justify-between p-2 rounded-lg bg-emerald-100/70 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-800 text-xs text-emerald-950 dark:text-emerald-100">
                  <div className="flex items-center gap-1.5 truncate">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>المدرسة المحددة: <strong className="font-bold">{schoolName}</strong> ({selectedStage})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSchoolName('')}
                    className="text-[11px] text-rose-600 hover:underline shrink-0"
                  >
                    مسح
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 italic">
                  لم يتم اختيار مدرسة بعد (اختر من القائمة أعلاه أو أضف مدرسة جديدة).
                </p>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  المنطقة التعليمية التابعة لها المدرسة:
                </label>
                <select
                  value={educationalDistrict}
                  onChange={(e) => setEducationalDistrict(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                >
                  {KUWAIT_EDUCATIONAL_DISTRICTS.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Subtasks Builder */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              الخطوات الفرعية وقائمة التدقيق (Checklist)
            </label>
            <div className="flex items-center gap-2 mb-2">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                placeholder="إضافة خطوة تنفيذية..."
                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddSubtask}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs"
              >
                + إضافة
              </button>
            </div>

            {subtasks.length > 0 && (
              <div className="space-y-1.5 bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                {subtasks.map((st) => (
                  <div key={st.id} className="flex items-center justify-between text-xs py-1 px-2 rounded bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                    <span>{st.title}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSubtask(st.id)}
                      className="text-slate-400 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              ملاحظات أو تعاميم مرتبطة
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: مرتبط بتعميم ديوان الخدمة المدنية رقم 2"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-950/20"
            >
              {taskToEdit ? 'حفظ التعديلات' : 'إنشاء المهمة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
