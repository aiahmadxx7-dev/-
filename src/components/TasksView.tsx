/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Task, TaskCategory, Circular, UserProfile } from '../types.ts';
import {
  Plus,
  Search,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Trash2,
  Edit2,
  ListCheck,
  School,
  User,
  Building,
} from 'lucide-react';
import { useLanguage, translateDomainTerm } from '../i18n/LanguageContext.tsx';

interface TasksViewProps {
  tasks: Task[];
  userName: string;
  users?: UserProfile[];
  onOpenTaskModal: (taskToEdit?: Task) => void;
  onToggleTaskStatus: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onOpenSchoolsDirectory: () => void;
  onSelectCircular?: (circular: Circular) => void;
  onOpenSchoolsDbModal?: () => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  userName,
  users = [],
  onOpenTaskModal,
  onToggleTaskStatus,
  onToggleSubtask,
  onDeleteTask,
  onOpenSchoolsDirectory,
  onOpenSchoolsDbModal,
}) => {
  const { isEn, t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'completed' | 'urgent'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedTaskIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((item) => {
      const matchesSearch =
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.schoolName && item.schoolName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.educationalDistrict &&
          item.educationalDistrict.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.notes && item.notes.toLowerCase().includes(searchQuery.toLowerCase()));

      let matchesStatus = true;
      if (statusFilter === 'in_progress') matchesStatus = item.status !== 'completed';
      if (statusFilter === 'completed') matchesStatus = item.status === 'completed';
      if (statusFilter === 'urgent')
        matchesStatus = item.priority === 'high' && item.status !== 'completed';

      let matchesCategory = true;
      if (categoryFilter !== 'all') matchesCategory = item.category === categoryFilter;

      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [tasks, searchQuery, statusFilter, categoryFilter]);

  const inProgressCount = tasks.filter((item) => item.status !== 'completed').length;
  const urgentCount = tasks.filter(
    (item) => item.priority === 'high' && item.status !== 'completed'
  ).length;

  const categories: TaskCategory[] = ['المدارس', 'مراسلات', 'تقارير', 'اجتماعات', 'مشاريع', 'متابعة', 'أخرى'];

  return (
    <div className="space-y-4 pb-24">
      {/* Title & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {t('مهام العمل اليومية', 'Daily Work Tasks')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('سجل ومتابعة المهام الوظيفية والمدارس للموظف:', 'Track work & school tasks for:')}{' '}
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">{userName}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={onOpenSchoolsDirectory}
            type="button"
            className="px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold text-xs flex items-center gap-1.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 active:scale-95 transition-all cursor-pointer shadow-sm whitespace-nowrap"
          >
            <School className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{t('دليل المدارس والمراحل', 'Schools Directory')}</span>
          </button>

          {onOpenSchoolsDbModal && (
            <button
              onClick={onOpenSchoolsDbModal}
              type="button"
              className="px-3 py-2 rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50/80 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-bold text-xs flex items-center gap-1.5 hover:bg-teal-100 dark:hover:bg-teal-900/60 active:scale-95 transition-all cursor-pointer shadow-sm whitespace-nowrap"
              title={t('ملف أرقام القواعد المدرسية الرسمية (DB_No)', 'Official School Database Numbers (DB_No)')}
            >
              <Building className="w-4 h-4 text-teal-600 shrink-0" />
              <span>{t('أرقام القواعد (DB)', 'School Codes (DB)')}</span>
            </button>
          )}

          <button
            onClick={() => onOpenTaskModal()}
            type="button"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950/20 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t('إضافة مهمة', 'Add Task')}</span>
          </button>
        </div>
      </div>

      {/* Quick Status Stats Strip */}
      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={() => setStatusFilter('all')}
          className={`p-3 rounded-xl border text-start transition-all cursor-pointer ${
            statusFilter === 'all'
              ? 'bg-slate-900 text-white dark:bg-slate-800 border-slate-900 dark:border-slate-700 shadow-sm'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <p className="text-[11px] text-slate-400">{t('كل المهام', 'All Tasks')}</p>
          <p className="text-lg font-bold font-mono tabular-nums mt-0.5">{tasks.length}</p>
        </button>

        <button
          onClick={() => setStatusFilter('in_progress')}
          className={`p-3 rounded-xl border text-start transition-all cursor-pointer ${
            statusFilter === 'in_progress'
              ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <p className="text-[11px] text-emerald-400">{t('قيد التنفيذ', 'In Progress')}</p>
          <p className="text-lg font-bold font-mono tabular-nums mt-0.5">{inProgressCount}</p>
        </button>

        <button
          onClick={() => setStatusFilter('urgent')}
          className={`p-3 rounded-xl border text-start transition-all cursor-pointer ${
            statusFilter === 'urgent'
              ? 'bg-rose-700 text-white border-rose-700 shadow-sm'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <p className="text-[11px] text-rose-400">{t('عاجلة', 'Urgent')}</p>
          <p className="text-lg font-bold font-mono tabular-nums mt-0.5">{urgentCount}</p>
        </button>
      </div>

      {/* Filter and Search Controls */}
      <div className="space-y-2">
        <div className="relative">
          <Search
            className={`w-4 h-4 absolute top-3 text-slate-400 pointer-events-none ${
              isEn ? 'left-3' : 'right-3'
            }`}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('البحث في عنوان المهمة أو الملاحظات...', 'Search task titles, schools, or notes...')}
            className={`w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/50 ${
              isEn ? 'pl-9 pr-14' : 'pr-9 pl-14'
            }`}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className={`absolute top-2.5 text-xs text-slate-400 hover:text-slate-600 cursor-pointer ${
                isEn ? 'right-3' : 'left-3'
              }`}
            >
              {t('مسح', 'Clear')}
            </button>
          )}
        </div>

        {/* Categories Bar */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer font-medium ${
              categoryFilter === 'all'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            {t('جميع التصنيفات', 'All Categories')}
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer font-medium ${
                categoryFilter === cat
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {translateDomainTerm(cat, isEn)}
            </button>
          ))}
        </div>
      </div>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <ListCheck className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {t('لا توجد مهام تطابق هذا التحديد', 'No tasks match this filter')}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            {t(
              'يمكنك إضافة مهام جديدة أو إعادة ضبط شروط البحث لمشاهدة جميع مهام العمل.',
              'Add a new task or reset filters to view all work tasks.'
            )}
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
              setCategoryFilter('all');
            }}
            className="text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
          >
            {t('إعادة ضبط الفلاتر', 'Reset Filters')}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const isCompleted = task.status === 'completed';
            const isExpanded = !!expandedTaskIds[task.id];
            const completedSubCount = task.subtasks.filter((s) => s.completed).length;

            return (
              <div
                key={task.id}
                className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isCompleted
                    ? 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/80 opacity-80'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm hover:border-emerald-500/40'
                }`}
              >
                <div className="p-4 flex items-start gap-3">
                  <button
                    onClick={() => onToggleTaskStatus(task.id)}
                    type="button"
                    className={`mt-1 w-6 h-6 rounded-lg flex items-center justify-center border transition-all cursor-pointer shrink-0 ${
                      isCompleted
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                        : 'border-slate-300 dark:border-slate-600 hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                    }`}
                    title={
                      isCompleted
                        ? t('إعادة إلى قيد التنفيذ', 'Reopen task')
                        : t('تعليم كمكتملة', 'Mark as completed')
                    }
                    aria-label={t('تحديد حالة المهمة', 'Toggle task status')}
                  >
                    {isCompleted ? <Check className="w-4 h-4 stroke-[3]" /> : null}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span
                        className={`text-[11px] font-bold ${
                          task.priority === 'high'
                            ? 'text-rose-700 dark:text-rose-400'
                            : task.priority === 'medium'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {task.priority === 'high'
                          ? t('أولوية عاجلة', 'Urgent')
                          : task.priority === 'medium'
                          ? t('أولوية متوسطة', 'Medium')
                          : t('عادية', 'Normal')}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 dark:text-slate-400 font-medium">
                        {translateDomainTerm(task.category, isEn)}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {t('استحقاق:', 'Due:')} {task.dueDate}
                      </span>
                      {users.find((u) => u.id === task.userId) && (
                        <>
                          <span className="text-slate-400">·</span>
                          <span className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                            <User className="w-3 h-3 text-slate-400" />
                            <span>
                              {t('المكلف:', 'Assignee:')}{' '}
                              <strong>{users.find((u) => u.id === task.userId)?.name}</strong>
                            </span>
                          </span>
                        </>
                      )}
                    </div>

                    <h3
                      className={`text-sm font-bold text-slate-900 dark:text-white mt-1.5 ${
                        isCompleted ? 'line-through text-slate-400 dark:text-slate-500' : ''
                      }`}
                    >
                      {task.title}
                    </h3>

                    {task.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                        {task.description}
                      </p>
                    )}

                    {task.schoolName && (
                      <div className="mt-2 inline-flex items-center gap-1.5 flex-wrap text-[11px] bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
                        <School className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="font-bold">{task.schoolName}</span>
                        {task.educationalDistrict && (
                          <>
                            <span className="text-emerald-400">·</span>
                            <span className="text-emerald-700 dark:text-emerald-300">
                              {task.educationalDistrict}
                            </span>
                          </>
                        )}
                        {task.schoolStage && (
                          <>
                            <span className="text-emerald-400">·</span>
                            <span className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                              {task.schoolStage}
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    {task.subtasks.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px]">
                            {t('الخطوات الفرعية:', 'Subtasks:')}{' '}
                            <strong className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {completedSubCount}/{task.subtasks.length}
                            </strong>
                          </span>
                          <div className="w-16 bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="bg-emerald-600 h-full rounded-full transition-all"
                              style={{
                                width: `${(completedSubCount / task.subtasks.length) * 100}%`,
                              }}
                            />
                          </div>
                        </div>

                        <button
                          onClick={() => toggleExpand(task.id)}
                          type="button"
                          className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          {isExpanded
                            ? t('إخفاء التفاصيل', 'Hide details')
                            : t('عرض الخطوات', 'Show steps')}
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => onOpenTaskModal(task)}
                      type="button"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title={t('تعديل المهمة', 'Edit task')}
                      aria-label={t('تعديل المهمة', 'Edit task')}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteTask(task.id)}
                      type="button"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      title={t('حذف المهمة', 'Delete task')}
                      aria-label={t('حذف المهمة', 'Delete task')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    {task.notes && (
                      <div className="text-xs bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800">
                        <strong className="block mb-0.5">
                          {t('ملاحظات العمل الإضافية:', 'Additional Notes:')}
                        </strong>
                        {task.notes}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        {t('قائمة المهام الفرعية:', 'Subtasks Checklist:')}
                      </p>
                      {task.subtasks.map((st) => (
                        <div
                          key={st.id}
                          onClick={() => onToggleSubtask(task.id, st.id)}
                          className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:border-emerald-500/50"
                        >
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center border transition-all ${
                              st.completed
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {st.completed && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <span
                            className={`flex-1 ${
                              st.completed
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {st.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
