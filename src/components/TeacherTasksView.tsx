/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  GraduationCap,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  BookOpen,
  CheckSquare,
  Square,
  Trash2,
  Edit3,
  Printer,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Users,
  Check,
  X,
  ClipboardList,
  Fingerprint,
  Award,
} from 'lucide-react';
import {
  TeacherTask,
  TeacherTaskCategory,
  Priority,
  TeacherQuotaItem,
  SchoolStageType,
  UserProfile,
  WorkPunchType,
} from '../types.ts';
import { EditTeacherQuotaModal } from './EditTeacherQuotaModal.tsx';
import {
  AllStagesSchoolTimetable,
  STAGE_ORDER,
  TimetableTabType,
} from './AllStagesSchoolTimetable.tsx';
import { StageReducedHoursSection } from './StageReducedHoursSection.tsx';
import { TeacherExcellentWorkDaysSection } from './TeacherExcellentWorkDaysSection.tsx';
import { TeacherComprehensivePrintModal } from './TeacherComprehensivePrintModal.tsx';
import {
  getTeachersQuota,
  saveTeachersQuota,
  addTeacherQuota,
  updateTeacherQuota,
  deleteTeacherQuota,
} from '../utils/storage.ts';

interface TeacherTasksViewProps {
  tasks: TeacherTask[];
  onAddTask: (task: Omit<TeacherTask, 'id' | 'createdAt'>) => void;
  onUpdateTask: (task: TeacherTask) => void;
  onDeleteTask: (id: string) => void;
  onToggleStatus: (id: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  teachers?: TeacherQuotaItem[];
  activeUser?: UserProfile | null;
  initialSection?: 'quotas' | 'presence' | 'reducedHours' | 'excellentDays' | 'tasks';
  initialTimetableStage?: TimetableTabType;
  onOpenPresenceModal?: (
    punchType?: WorkPunchType,
    initialTab?: 'verify' | 'manual' | 'calculator' | 'settings'
  ) => void;
}

const TASK_CATEGORIES: { label: TeacherTaskCategory; icon: string }[] = [
  { label: 'تحضير الدروس والخطط', icon: '📚' },
  { label: 'التقويم ورصد الدرجات', icon: '📝' },
  { label: 'الجدول المدرسي والحصص', icon: '⏰' },
  { label: 'المناوبة والإشراف', icon: '🛡️' },
  { label: 'الخطط العلاجية والفائقين', icon: '🎯' },
  { label: 'الاجتماعات الفنية والتطوير', icon: '🤝' },
  { label: 'الأنشطة واللجان المدرسية', icon: '🏅' },
];

const ALL_SUBJECTS = [
  'كافة المواد',
  'العلوم العامة',
  'الرياضيات',
  'اللغة العربية',
  'اللغة الإنجليزية',
  'التربية الإسلامية',
  'الاجتماعيات والتاريخ',
  'الحاسوب وتكنولوجيا المعلومات',
  'التربية البدنية والصحية',
  'التربية الفنية',
  'الكيمياء والفيزياء',
];

const QUICK_TEMPLATES = [
  {
    title: 'تحضير درس نموذجي (المنهج الوطني - الكفايات)',
    category: 'تحضير الدروس والخطط' as TeacherTaskCategory,
    subject: 'العلوم العامة',
    gradeLevel: 'الصف الثامن',
    priority: 'high' as Priority,
    subtasks: ['صياغة نواتج التعلم', 'إعداد ورقة العمل التفاعلية', 'رفع المحتوى الإثرائي على تيمز'],
  },
  {
    title: 'رصد درجات التقويم التكويني الثاني والاختبار القصير',
    category: 'التقويم ورصد الدرجات' as TeacherTaskCategory,
    subject: 'الرياضيات',
    gradeLevel: 'الصف التاسع',
    priority: 'high' as Priority,
    subtasks: ['تصحيح دفاتر وأوراق الطلاب', 'رصد الدرجات في سجل المعلم', 'إرسال التغذية الراجعة'],
  },
  {
    title: 'مناوبة طابور الصباح وتنظيم دخول الفصول بانتظام',
    category: 'المناوبة والإشراف' as TeacherTaskCategory,
    dutyLocation: 'ساحة العلم والبوابة الرئيسية',
    priority: 'medium' as Priority,
    subtasks: ['حضور الطابور الصباحي', 'متابعة انتظام تحية العلم', 'إشراف صعود الفصول للأدوار'],
  },
  {
    title: 'تنفيذ خطة علاجية لمعالجة الضعف التراكمي في المهارات الأساسية',
    category: 'الخطط العلاجية والفائقين' as TeacherTaskCategory,
    subject: 'اللغة العربية',
    gradeLevel: 'الصف السابع',
    priority: 'medium' as Priority,
    subtasks: ['حصر الطلبة المستهدفين', 'تطبيق بطاقات التدريب العلاجي', 'توثيق التقدم في ملف الإنجاز'],
  },
  {
    title: 'حضور اجتماع القسم الفني الأسبوعي ومناقشة توصيات التوجيه',
    category: 'الاجتماعات الفنية والتطوير' as TeacherTaskCategory,
    dutyLocation: 'غرفة اجتماعات القسم الفني',
    priority: 'high' as Priority,
    subtasks: ['إعداد كشف توزيع المنهج', 'تدوين توصيات رئيس القسم والموجه'],
  },
];

export const TeacherTasksView: React.FC<TeacherTasksViewProps> = ({
  tasks,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onToggleStatus,
  onToggleSubtask,
  teachers: externalTeachers,
  activeUser,
  initialSection,
  initialTimetableStage,
  onOpenPresenceModal,
}) => {
  // Clean 4-section workspace: Quotas + All-Stage Timetables | Reduced Hours | Excellent Work Days | Teacher Tasks
  const [activeSection, setActiveSection] = useState<'quotas' | 'reducedHours' | 'excellentDays' | 'tasks'>(
    initialSection && initialSection !== 'presence' ? initialSection : 'quotas'
  );

  // All-stages timetable active tab & secondary stage selection
  const [timetableStageTab, setTimetableStageTab] = useState<TimetableTabType>(
    initialTimetableStage || 'متوسط'
  );
  const [secondaryStage, setSecondaryStage] = useState<SchoolStageType>('متوسط');

  useEffect(() => {
    if (initialSection) {
      setActiveSection(initialSection === 'presence' ? 'quotas' : initialSection);
    }
  }, [initialSection]);

  useEffect(() => {
    if (initialTimetableStage) {
      setTimetableStageTab(initialTimetableStage);
    }
  }, [initialTimetableStage]);

  // Teachers State
  const [teachers, setTeachers] = useState<TeacherQuotaItem[]>(() => {
    return externalTeachers || getTeachersQuota();
  });

  // Edit Quota Modal State
  const [isEditQuotaModalOpen, setIsEditQuotaModalOpen] = useState(false);
  const [editingQuotaTeacher, setEditingQuotaTeacher] = useState<TeacherQuotaItem | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [pendingDeleteTeacherId, setPendingDeleteTeacherId] = useState<string | null>(null);
  const [quotaFeedback, setQuotaFeedback] = useState<string | null>(null);

  const showQuotaFeedback = (msg: string) => {
    setQuotaFeedback(msg);
    setTimeout(() => {
      setQuotaFeedback((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const handleOpenAddTeacher = () => {
    setEditingQuotaTeacher(null);
    setPendingDeleteTeacherId(null);
    setIsEditQuotaModalOpen(true);
  };

  const handleOpenEditQuota = (teacher: TeacherQuotaItem) => {
    setEditingQuotaTeacher(teacher);
    setPendingDeleteTeacherId(null);
    setIsEditQuotaModalOpen(true);
  };

  const handleSaveTeacherQuota = (savedTeacher: TeacherQuotaItem) => {
    const isUpdate = Boolean(editingQuotaTeacher);
    if (isUpdate) {
      updateTeacherQuota(savedTeacher);
    } else {
      addTeacherQuota(savedTeacher);
    }
    const fresh = getTeachersQuota();
    setTeachers(fresh);
    saveTeachersQuota(fresh);
    showQuotaFeedback(
      isUpdate
        ? `تم تحديث بيانات ونصاب المعلم (${savedTeacher.name}) بنجاح.`
        : `تم إضافة المعلم (${savedTeacher.name}) وتحديد النصاب الأسبوعي بنجاح.`
    );
  };

  const handleDeleteTeacherQuota = (id: string) => {
    const target = teachers.find((t) => t.id === id);
    deleteTeacherQuota(id);
    const fresh = getTeachersQuota();
    setTeachers(fresh);
    saveTeachersQuota(fresh);
    setPendingDeleteTeacherId(null);
    showQuotaFeedback(
      target
        ? `تم إلغاء وحذف سجل ونصاب المعلم (${target.name}) نهائياً.`
        : 'تم إلغاء وحذف المعلم من الكشف نهائياً.'
    );
  };

  // Filters for Quotas
  const [stageFilter, setStageFilter] = useState<'all' | SchoolStageType>('all');
  const [subjectFilter, setSubjectFilter] = useState('كافة المواد');
  const [teacherSearch, setTeacherSearch] = useState('');

  // Filters for Tasks
  const [selectedTaskCategory, setSelectedTaskCategory] = useState<string>('all');
  const [selectedTaskStatus, setSelectedTaskStatus] = useState<string>('all');
  const [taskSearchQuery, setTaskSearchQuery] = useState('');
  const [isAddTaskModalOpen, setIsAddTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TeacherTask | null>(null);
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});

  // Form states for adding/editing tasks
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState<TeacherTaskCategory>('تحضير الدروس والخطط');
  const [formPriority, setFormPriority] = useState<Priority>('medium');
  const [formSubject, setFormSubject] = useState('');
  const [formGradeLevel, setFormGradeLevel] = useState('');
  const [formPeriod, setFormPeriod] = useState('');
  const [formDutyLocation, setFormDutyLocation] = useState('');
  const [formDueDate, setFormDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [formNotes, setFormNotes] = useState('');
  const [formSubtasks, setFormSubtasks] = useState<string[]>(['']);

  const resetTaskForm = () => {
    setFormTitle('');
    setFormDescription('');
    setFormCategory('تحضير الدروس والخطط');
    setFormPriority('medium');
    setFormSubject('');
    setFormGradeLevel('');
    setFormPeriod('');
    setFormDutyLocation('');
    setFormDueDate(new Date().toISOString().split('T')[0]);
    setFormNotes('');
    setFormSubtasks(['']);
    setEditingTask(null);
  };

  const handleOpenAddTask = () => {
    resetTaskForm();
    setIsAddTaskModalOpen(true);
  };

  const handleOpenEditTask = (task: TeacherTask) => {
    setEditingTask(task);
    setFormTitle(task.title);
    setFormDescription(task.description);
    setFormCategory(task.category);
    setFormPriority(task.priority);
    setFormSubject(task.subject || '');
    setFormGradeLevel(task.gradeLevel || '');
    setFormPeriod(task.period || '');
    setFormDutyLocation(task.dutyLocation || '');
    setFormDueDate(task.dueDate);
    setFormNotes(task.notes || '');
    setFormSubtasks(task.subtasks.map((st) => st.title));
    setIsAddTaskModalOpen(true);
  };

  const handleSaveTaskForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const subtasksList = formSubtasks
      .map((st) => st.trim())
      .filter(Boolean)
      .map((title, idx) => ({
        id: `st_${Date.now()}_${idx}`,
        title,
        completed: false,
      }));

    if (editingTask) {
      onUpdateTask({
        ...editingTask,
        title: formTitle.trim(),
        description: formDescription.trim(),
        category: formCategory,
        priority: formPriority,
        subject: formSubject.trim() || undefined,
        gradeLevel: formGradeLevel.trim() || undefined,
        period: formPeriod.trim() || undefined,
        dutyLocation: formDutyLocation.trim() || undefined,
        dueDate: formDueDate,
        notes: formNotes.trim() || undefined,
        subtasks:
          subtasksList.length > 0
            ? subtasksList.map((st, i) => {
                const existing = editingTask.subtasks[i];
                return existing ? { ...st, completed: existing.completed } : st;
              })
            : editingTask.subtasks,
      });
    } else {
      onAddTask({
        userId: 'user_1',
        title: formTitle.trim(),
        description: formDescription.trim(),
        category: formCategory,
        priority: formPriority,
        subject: formSubject.trim() || undefined,
        gradeLevel: formGradeLevel.trim() || undefined,
        period: formPeriod.trim() || undefined,
        dutyLocation: formDutyLocation.trim() || undefined,
        dueDate: formDueDate,
        status: 'in_progress',
        subtasks: subtasksList,
        notes: formNotes.trim() || undefined,
      });
    }

    setIsAddTaskModalOpen(false);
    resetTaskForm();
  };

  const handleApplyQuickTemplate = (tpl: (typeof QUICK_TEMPLATES)[0]) => {
    setFormTitle(tpl.title);
    setFormCategory(tpl.category);
    setFormSubject(tpl.subject || '');
    setFormGradeLevel(tpl.gradeLevel || '');
    setFormDutyLocation(tpl.dutyLocation || '');
    setFormPriority(tpl.priority);
    setFormSubtasks(tpl.subtasks);
  };

  const toggleExpand = (id: string) => {
    setExpandedTaskIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // KPI metrics
  const taskStats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
    return { total, completed, inProgress };
  }, [tasks]);

  // Quotas calculations
  const quotaStats = useMemo(() => {
    const totalTeachers = teachers.length;
    const totalWeeklyClasses = teachers.reduce((acc, t) => acc + t.weeklyQuota, 0);
    const totalAssignedClasses = teachers.reduce((acc, t) => acc + t.actualClassesAssigned, 0);
    const totalReserve = teachers.reduce((acc, t) => acc + t.reserveClassesCount, 0);
    return { totalTeachers, totalWeeklyClasses, totalAssignedClasses, totalReserve };
  }, [teachers]);

  // Filtered Teachers
  const filteredTeachers = useMemo(() => {
    return teachers.filter((t) => {
      if (stageFilter !== 'all' && t.stage !== stageFilter) {
        return false;
      }
      if (subjectFilter !== 'كافة المواد' && !t.subject.includes(subjectFilter)) {
        return false;
      }
      if (teacherSearch.trim()) {
        const q = teacherSearch.toLowerCase();
        const matchName = t.name.toLowerCase().includes(q);
        const matchCivil = t.civilId.includes(q);
        const matchSubj = t.subject.toLowerCase().includes(q);
        const matchSchool = t.schoolName.toLowerCase().includes(q);
        if (!matchName && !matchCivil && !matchSubj && !matchSchool) return false;
      }
      return true;
    });
  }, [teachers, stageFilter, subjectFilter, teacherSearch]);

  // Filtered tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (selectedTaskCategory !== 'all' && t.category !== selectedTaskCategory) {
        return false;
      }
      if (selectedTaskStatus === 'in_progress' && t.status !== 'in_progress') {
        return false;
      }
      if (selectedTaskStatus === 'completed' && t.status !== 'completed') {
        return false;
      }
      if (taskSearchQuery.trim()) {
        const q = taskSearchQuery.toLowerCase();
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchDesc = t.description?.toLowerCase().includes(q);
        const matchSubj = t.subject?.toLowerCase().includes(q);
        const matchGrade = t.gradeLevel?.toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchSubj && !matchGrade) return false;
      }
      return true;
    });
  }, [tasks, selectedTaskCategory, selectedTaskStatus, taskSearchQuery]);

  const selectedReportStage: SchoolStageType =
    timetableStageTab !== 'compare' && timetableStageTab !== 'flexible'
      ? timetableStageTab
      : secondaryStage;

  const hasActiveFilters =
    stageFilter !== 'all' ||
    subjectFilter !== 'كافة المواد' ||
    Boolean(teacherSearch.trim()) ||
    selectedTaskCategory !== 'all' ||
    selectedTaskStatus !== 'all' ||
    Boolean(taskSearchQuery.trim());

  const filterSummaryLabel = useMemo(() => {
    const parts: string[] = [];
    if (stageFilter !== 'all') {
      parts.push(stageFilter === 'رياض أطفال' ? 'رياض الأطفال' : `المرحلة: ${stageFilter}`);
    }
    if (subjectFilter !== 'كافة المواد') {
      parts.push(subjectFilter);
    }
    if (selectedTaskCategory !== 'all') {
      parts.push(selectedTaskCategory);
    }
    if (selectedTaskStatus === 'completed') {
      parts.push('المهام المكتملة');
    } else if (selectedTaskStatus === 'in_progress') {
      parts.push('المهام قيد التنفيذ');
    }
    return parts.length > 0 ? parts.join(' · ') : 'نتائج البحث والفلتر الحالي';
  }, [stageFilter, subjectFilter, selectedTaskCategory, selectedTaskStatus]);

  return (
    <div className="space-y-5 animate-fade-in pb-24">
      {/* Master Header Card */}
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 text-white space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium flex-wrap">
                <span>العاصمة</span>
                <span aria-hidden="true">·</span>
                <span>جميع المراحل التعليمية الأربع</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5 tracking-tight">
                منظومة مهام المعلم والنصاب وتواقيت الدوام المدرسي
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                متابعة المهام التدريسية، أنصبة الحصص الأسبوعية، وجداول الدوام الرسمي (رياض الأطفال، الابتدائي، المتوسط، الثانوي، والدوام المرن)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleOpenAddTeacher}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة معلم ونصاب</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPrintModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="معاينة وطباعة الكشف الشامل بصيغة A4 وتنزيل PDF"
            >
              <Printer className="w-4 h-4 text-emerald-400" />
              <span>طباعة الكشف / PDF</span>
            </button>
          </div>
        </div>

        {/* Clean 3-Metric Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-4 border-t border-slate-800">
          <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700/70 flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-400 block font-medium">إجمالي المعلمين</span>
              <span className="text-lg font-bold font-mono tabular-nums text-white">
                {quotaStats.totalTeachers}
              </span>
            </div>
            <Users className="w-5 h-5 text-emerald-400 shrink-0" />
          </div>

          <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700/70 flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-400 block font-medium">أنصبة الحصص الأسبوعية</span>
              <span className="text-lg font-bold font-mono tabular-nums text-cyan-300">
                {quotaStats.totalAssignedClasses} / {quotaStats.totalWeeklyClasses}
              </span>
            </div>
            <BookOpen className="w-5 h-5 text-cyan-400 shrink-0" />
          </div>

          <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700/70 flex items-center justify-between">
            <div>
              <span className="text-[11px] text-slate-400 block font-medium">حصص الاحتياط</span>
              <span className="text-lg font-bold font-mono tabular-nums text-amber-300">
                {quotaStats.totalReserve}
              </span>
            </div>
            <Clock className="w-5 h-5 text-amber-400 shrink-0" />
          </div>
        </div>
      </section>

      {/* Main 4-Section Segmented Control */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-xs font-bold">
        <button
          type="button"
          onClick={() => setActiveSection('quotas')}
          className={`py-2.5 px-3 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
            activeSection === 'quotas'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <BookOpen className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>تواقيت الدوام والأنصبة ({teachers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('reducedHours')}
          className={`py-2.5 px-3 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
            activeSection === 'reducedHours'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Clock className="w-4 h-4 text-sky-600 shrink-0" />
          <span>تخفيف العمل والتغيب الجزئي</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('excellentDays')}
          className={`py-2.5 px-3 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
            activeSection === 'excellentDays'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Award className="w-4 h-4 text-amber-600 shrink-0" />
          <span>الأيام الفعلية (الأعمال الممتازة)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('tasks')}
          className={`py-2.5 px-3 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
            activeSection === 'tasks'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <ClipboardList className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>مهام المعلم والخطط ({tasks.length})</span>
        </button>
      </div>

      {/* SECTION 1: All-Stages School Timetables + Teacher Quotas */}
      {activeSection === 'quotas' && (
        <div className="space-y-5">
          {/* Official Kuwait School Timetables for All 4 Stages + Flexible Hours */}
          <AllStagesSchoolTimetable
            selectedStage={timetableStageTab}
            onChangeStage={(stg) => {
              setTimetableStageTab(stg);
              if (stg !== 'compare' && stg !== 'flexible') {
                setStageFilter(stg);
                setSecondaryStage(stg);
              }
            }}
            onOpenPresenceModal={onOpenPresenceModal}
          />

          {/* Teacher Quotas Controls Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                placeholder="ابحث باسم المعلم، الرقم المدني، المادة، أو المدرسة..."
                className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleOpenAddTeacher}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة معلم وتحديد النصاب</span>
            </button>
          </div>

          {/* Stage Filter Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
              <button
                type="button"
                onClick={() => setStageFilter('all')}
                className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  stageFilter === 'all'
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                جميع المراحل ({teachers.length})
              </button>
              {STAGE_ORDER.map((stg) => {
                const count = teachers.filter((t) => t.stage === stg).length;
                return (
                  <button
                    key={stg}
                    type="button"
                    onClick={() => {
                      setStageFilter(stg);
                      setTimetableStageTab(stg);
                    }}
                    className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 tabular-nums ${
                      stageFilter === stg
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {stg === 'رياض أطفال' ? 'رياض الأطفال' : stg} ({count})
                  </button>
                );
              })}
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="تصفية حسب المادة الدراسية"
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer shrink-0"
            >
              {ALL_SUBJECTS.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          {/* Action Feedback Alert */}
          {quotaFeedback && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{quotaFeedback}</span>
              </div>
              <button
                type="button"
                onClick={() => setQuotaFeedback(null)}
                className="p-1 rounded-lg text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 cursor-pointer shrink-0"
                title="إغلاق التنبيه"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Teachers Cards List */}
          {filteredTeachers.length === 0 ? (
            <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                لا يوجد معلمون مسجلون ضمن هذه المرحلة أو عوامل البحث الحالية
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStageFilter('all');
                    setSubjectFilter('كافة المواد');
                    setTeacherSearch('');
                  }}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  عرض جميع المعلمين
                </button>
                <button
                  type="button"
                  onClick={handleOpenAddTeacher}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                >
                  إضافة معلم جديد
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredTeachers.map((teacher) => {
                const quotaPercentage = Math.round(
                  (teacher.actualClassesAssigned / (teacher.weeklyQuota || 1)) * 100
                );
                const isFull = teacher.actualClassesAssigned >= teacher.weeklyQuota;

                return (
                  <div
                    key={teacher.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 transition-colors space-y-3.5"
                  >
                    {/* Top Teacher Bio */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl ${teacher.avatarColor || 'bg-emerald-600'} text-white font-bold text-sm flex items-center justify-center shrink-0`}
                        >
                          {teacher.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {teacher.name}
                            </h4>
                            {teacher.id === 'tq_1' && (
                              <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400">
                                · رئيس القسم
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {teacher.subject} · {teacher.department} · {teacher.stage}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
                            المدني: {teacher.civilId}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Quota Progress Meter */}
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-700 dark:text-slate-300">
                          نصاب الحصص الأسبوعي:
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                          {teacher.actualClassesAssigned} / {teacher.weeklyQuota} حصة ({quotaPercentage}%)
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isFull ? 'bg-emerald-600' : 'bg-amber-500'
                          }`}
                          style={{ width: `${Math.min(quotaPercentage, 100)}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-0.5 font-mono tabular-nums">
                        <span>
                          الاحتياط: <strong className="text-slate-800 dark:text-slate-200">{teacher.reserveClassesCount}</strong> حصة
                        </span>
                        <span>
                          نسبة الالتزام: <strong className="text-emerald-700 dark:text-emerald-400">{teacher.attendanceRate || 100}%</strong>
                        </span>
                      </div>
                    </div>

                    {/* Assigned Classes Grid */}
                    <div>
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mb-1.5">
                        الحصص والفصول المسندة ({teacher.assignedClasses.length}):
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {teacher.assignedClasses.map((cls, idx) => (
                          <div
                            key={idx}
                            className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-[11px] flex items-center justify-between gap-1.5"
                          >
                            <div className="truncate min-w-0">
                              <span className="font-bold text-slate-800 dark:text-slate-200 block truncate">
                                {cls.grade}
                              </span>
                              <span className="text-slate-500 dark:text-slate-400 text-[10px] block truncate">
                                {cls.period} · {cls.room}
                              </span>
                            </div>
                            <span className="text-emerald-700 dark:text-emerald-400 font-bold text-[10px] shrink-0">
                              {cls.dayOfWeek}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Footer: School Name + Edit Quota + Direct Cancel & Delete Action */}
                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      {pendingDeleteTeacherId === teacher.id ? (
                        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[11px] font-bold text-rose-800 dark:text-rose-200">
                            تأكيد إلغاء وحذف «{teacher.name}» نهائياً؟
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleDeleteTeacherQuota(teacher.id)}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              تأكيد الحذف النهائي
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteTeacherId(null)}
                              className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              تراجع
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[45%]">
                            {teacher.schoolName}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleOpenEditQuota(teacher)}
                              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                              title="تعديل نصاب الحصص وجدول المعلم"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>تعديل النصاب</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteTeacherId(teacher.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                              title="إلغاء وحذف المعلم ونصابه من الكشف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>إلغاء / حذف</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 1.75: Reduced Work Hours & Partial Absence Calculator (All 4 Stages) */}
      {activeSection === 'reducedHours' && (
        <StageReducedHoursSection
          activeUser={activeUser}
          selectedStage={
            timetableStageTab !== 'flexible' && timetableStageTab !== 'compare'
              ? timetableStageTab
              : secondaryStage
          }
          onStageChange={(stg) => {
            setTimetableStageTab(stg);
            setSecondaryStage(stg);
          }}
          onOpenPresenceModal={onOpenPresenceModal}
        />
      )}

      {/* SECTION 1.85: Actual Working Days for Excellent Performance (128 / 131 / 141 / 144) */}
      {activeSection === 'excellentDays' && (
        <TeacherExcellentWorkDaysSection
          activeUser={activeUser}
          selectedStage={
            timetableStageTab !== 'flexible' && timetableStageTab !== 'compare'
              ? timetableStageTab
              : undefined
          }
        />
      )}

      {/* SECTION 2: Teacher Tasks & Teaching Plans */}
      {activeSection === 'tasks' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={taskSearchQuery}
                onChange={(e) => setTaskSearchQuery(e.target.value)}
                placeholder="ابحث في عنوان المهمة، المادة، الصف، أو موقع المناوبة..."
                className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedTaskStatus}
                onChange={(e) => setSelectedTaskStatus(e.target.value)}
                aria-label="تصفية حسب حالة المهمة"
                className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">كل الحالات</option>
                <option value="in_progress">قيد التنفيذ ({taskStats.inProgress})</option>
                <option value="completed">مكتملة ({taskStats.completed})</option>
              </select>

              <button
                type="button"
                onClick={handleOpenAddTask}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة مهمة معلم</span>
              </button>
            </div>
          </div>

          {/* Task Categories filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            <button
              type="button"
              onClick={() => setSelectedTaskCategory('all')}
              className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                selectedTaskCategory === 'all'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
              }`}
            >
              الكل ({tasks.length})
            </button>
            {TASK_CATEGORIES.map((cat) => (
              <button
                key={cat.label}
                type="button"
                onClick={() => setSelectedTaskCategory(cat.label)}
                className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 flex items-center gap-1 ${
                  selectedTaskCategory === cat.label
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>

          {/* Tasks List */}
          <div className="space-y-3">
            {filteredTasks.length === 0 ? (
              <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  لا توجد مهام تدريسية مطابقة لعوامل التصفية الحالية
                </p>
                <button
                  type="button"
                  onClick={handleOpenAddTask}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                >
                  إضافة مهمة جديدة
                </button>
              </div>
            ) : (
              filteredTasks.map((task) => {
                const isCompleted = task.status === 'completed';
                const isExpanded = !!expandedTaskIds[task.id];
                const completedSubCount = task.subtasks.filter((s) => s.completed).length;

                return (
                  <div
                    key={task.id}
                    className={`p-4 rounded-2xl border transition-colors ${
                      isCompleted
                        ? 'bg-slate-50/80 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-90'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleStatus(task.id)}
                        className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600 transition-colors cursor-pointer"
                        title={isCompleted ? 'إعادة فتح المهمة' : 'اعتماد إنجاز المهمة'}
                      >
                        {isCompleted ? (
                          <CheckSquare className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-400 hover:text-emerald-500" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4
                            className={`text-sm font-bold ${
                              isCompleted
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {task.title}
                          </h4>
                          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            · {task.category}
                          </span>
                        </div>

                        {task.description && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {task.description}
                          </p>
                        )}

                        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap font-mono tabular-nums">
                          {task.subject && (
                            <span className="font-sans font-bold text-slate-700 dark:text-slate-200">
                              {task.subject}
                            </span>
                          )}
                          {task.gradeLevel && <span className="font-sans">· {task.gradeLevel}</span>}
                          {task.period && <span className="font-sans">· {task.period}</span>}
                          {task.dutyLocation && <span className="font-sans">· {task.dutyLocation}</span>}
                          {task.dueDate && <span>· {task.dueDate}</span>}
                        </div>

                        {task.subtasks.length > 0 && (
                          <div className="pt-1.5">
                            <button
                              type="button"
                              onClick={() => toggleExpand(task.id)}
                              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer tabular-nums"
                            >
                              <span>
                                خطوات الإنجاز ({completedSubCount}/{task.subtasks.length})
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3 h-3" />
                              ) : (
                                <ChevronDown className="w-3 h-3" />
                              )}
                            </button>

                            {isExpanded && (
                              <div className="mt-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1.5">
                                {task.subtasks.map((st) => (
                                  <label
                                    key={st.id}
                                    className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={st.completed}
                                      onChange={() => onToggleSubtask(task.id, st.id)}
                                      className="rounded text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5"
                                    />
                                    <span className={st.completed ? 'line-through text-slate-400' : ''}>
                                      {st.title}
                                    </span>
                                  </label>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEditTask(task)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          title="تعديل المهمة"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="حذف المهمة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Edit / Add Teacher Quota Modal */}
      <EditTeacherQuotaModal
        isOpen={isEditQuotaModalOpen}
        onClose={() => setIsEditQuotaModalOpen(false)}
        teacher={editingQuotaTeacher}
        onSave={handleSaveTeacherQuota}
        onDelete={handleDeleteTeacherQuota}
      />

      {/* Comprehensive A4 Print & Multi-Page PDF Preview Modal */}
      <TeacherComprehensivePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        activeUser={activeUser}
        filteredTeachers={filteredTeachers}
        allTeachers={teachers}
        filteredTasks={filteredTasks}
        allTasks={tasks}
        defaultStage={selectedReportStage}
        hasActiveFilters={hasActiveFilters}
        filterSummaryLabel={filterSummaryLabel}
      />

      {/* Task Creation Modal */}
      {isAddTaskModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {editingTask ? 'تعديل مهمة المعلم' : 'إضافة مهمة تدريسية جديدة'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    توثيق خطة المعلم وسجل الأداء بالعاصمة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddTaskModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTaskForm} className="overflow-y-auto p-4 sm:p-5 space-y-4">
              {!editingTask && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>نماذج سريعة لمهام المعلم:</span>
                  </span>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                    {QUICK_TEMPLATES.map((tpl, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleApplyQuickTemplate(tpl)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer"
                      >
                        {tpl.title.split(' ')[0]} {tpl.title.split(' ')[1]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  عنوان المهمة التدريسية *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="مثال: تحضير درس نموذج الكفايات لوحدة الطاقة"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    تصنيف المهمة
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as TeacherTaskCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-medium"
                  >
                    {TASK_CATEGORIES.map((cat) => (
                      <option key={cat.label} value={cat.label}>
                        {cat.icon} {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    المادة الدراسية
                  </label>
                  <input
                    type="text"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    placeholder="مثال: العلوم / الرياضيات"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    الصف والشعبة
                  </label>
                  <input
                    type="text"
                    value={formGradeLevel}
                    onChange={(e) => setFormGradeLevel(e.target.value)}
                    placeholder="مثال: ثامن / 1"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    تاريخ الاستحقاق
                  </label>
                  <input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  ملاحظات أو توصيات التوجيه
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="ملاحظات وتوجيهات رئيس القسم..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddTaskModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingTask ? 'حفظ التعديلات' : 'إضافة المهمة'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
