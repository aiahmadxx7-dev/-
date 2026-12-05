/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AppNotification } from '../types.ts';
import {
  Bell,
  X,
  CheckCheck,
  Trash2,
  FileText,
  Fingerprint,
  CheckSquare,
  GraduationCap,
  Award,
  Info,
  ChevronLeft,
  ChevronRight,
  Coffee,
  BellRing,
  BellOff,
  Tent,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext.tsx';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onDeleteNotification: (id: string) => void;
  onNavigateTab: (tab: string) => void;
  onOpenPresenceModal?: () => void;
  onSendCoffeeBreak?: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onDeleteNotification,
  onNavigateTab,
  onOpenPresenceModal,
  onSendCoffeeBreak,
}) => {
  const { isEn, t } = useLanguage();
  const [activeFilter, setActiveFilter] = useState<'all' | 'unread' | 'circulars' | 'tasks'>('all');
  const [browserPermission, setBrowserPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const DirectionalChevron = isEn ? ChevronRight : ChevronLeft;

  const handleRequestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPermission('unsupported');
      setPermissionNotice(
        t(
          'المتصفح الحالي لا يدعم إشعارات النظام الفورية.',
          'This browser does not support instant OS notifications.'
        )
      );
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setBrowserPermission(result);
      if (result === 'granted') {
        setPermissionNotice(
          t(
            'تم تفعيل إشعارات المتصفح الفورية بنجاح.',
            'Instant browser notifications enabled successfully.'
          )
        );
      } else if (result === 'denied') {
        setPermissionNotice(
          t(
            'تم حظر الإشعارات من إعدادات المتصفح. يمكنك تفعيلها من شريط العنوان.',
            'Notifications are blocked in browser settings. Enable them from the address bar.'
          )
        );
      }
    } catch {
      setPermissionNotice(
        t(
          'تعذر طلب صلاحية إشعارات المتصفح في هذا الوضع.',
          'Could not request notification permission in this view.'
        )
      );
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const filteredNotifications = notifications.filter((n) => {
    if (activeFilter === 'unread') return !n.isRead;
    if (activeFilter === 'circulars') return n.type === 'circular';
    if (activeFilter === 'tasks')
      return n.type === 'task' || n.type === 'teacherTask' || n.type === 'presence';
    return true;
  });

  const isCoffeeNotification = (notif: AppNotification) =>
    notif.id.includes('coffee') || notif.title.includes('القهوة العربية');

  const isKashtaNotification = (notif: AppNotification) =>
    notif.id.includes('kashta') || notif.title.includes('كشتة');

  const getNotificationIcon = (notif: AppNotification) => {
    if (isKashtaNotification(notif)) {
      return <Tent className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    }
    if (isCoffeeNotification(notif)) {
      return <Coffee className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    }
    switch (notif.type) {
      case 'circular':
        return <FileText className="w-4 h-4 text-amber-500" />;
      case 'presence':
        return <Fingerprint className="w-4 h-4 text-emerald-500" />;
      case 'teacherTask':
        return <GraduationCap className="w-4 h-4 text-indigo-500" />;
      case 'task':
        return <CheckSquare className="w-4 h-4 text-teal-500" />;
      case 'achievement':
        return <Award className="w-4 h-4 text-amber-500" />;
      default:
        return <Bell className="w-4 h-4 text-blue-500" />;
    }
  };

  const getNotificationTypeBadge = (notif: AppNotification) => {
    if (isKashtaNotification(notif)) {
      return {
        label: t('أجواء وكشتة', 'Great Weather'),
        color: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
      };
    }
    if (isCoffeeNotification(notif)) {
      return {
        label: t('استراحة قهوة', 'Coffee Break'),
        color: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
      };
    }
    switch (notif.type) {
      case 'circular':
        return {
          label: t('نشرة وقرار', 'Circular'),
          color: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
        };
      case 'presence':
        return {
          label: t('بصمة وتواجد', 'Attendance'),
          color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
        };
      case 'teacherTask':
        return {
          label: t('مهام المعلم', 'Teacher Task'),
          color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
        };
      case 'task':
        return {
          label: t('مهمة وظيفية', 'Work Task'),
          color: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300',
        };
      case 'achievement':
        return {
          label: t('إنجاز رسمي', 'Achievement'),
          color: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300',
        };
      default:
        return {
          label: t('تنبيه نظام', 'System Alert'),
          color: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
        };
    }
  };

  const handleItemClick = (notif: AppNotification) => {
    onMarkAsRead(notif.id);
    if (notif.type === 'presence' && onOpenPresenceModal) {
      onClose();
      onOpenPresenceModal();
    } else if (notif.linkTab) {
      onNavigateTab(notif.linkTab);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-4 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center font-bold shadow-md shadow-emerald-950/20 shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  {t('مركز الإشعارات والتنبيهات', 'Notifications & Alerts Center')}
                </h3>
                {unreadCount > 0 ? (
                  <span className="text-[10px] bg-rose-500 text-white font-bold px-2 py-0.5 rounded-full shadow-xs">
                    {isEn ? `${unreadCount} new` : `${unreadCount} جديد`}
                  </span>
                ) : (
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full">
                    {t('محدث بالكامل ✓', 'All caught up ✓')}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {t(
                  'تنبيهات البصمة، النشرات الجديدة، التكليفات الإدارية، ومواعيد الدوام',
                  'Attendance alerts, new circulars, administrative tasks, and shift schedules'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onSendCoffeeBreak && (
              <button
                type="button"
                onClick={onSendCoffeeBreak}
                className="px-2.5 py-1.5 rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                title={t('إرسال تنبيه استراحة القهوة العربية', 'Send Arabic coffee break reminder')}
              >
                <Coffee className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span className="hidden sm:inline">{t('استراحة قهوة', 'Coffee')}</span>
              </button>
            )}

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllAsRead}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                title={t('تحديد الكل كمقروء', 'Mark all as read')}
              >
                <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span className="hidden sm:inline">{t('قراءة الكل', 'Mark all')}</span>
              </button>
            )}

            <button
              onClick={onClose}
              type="button"
              className="w-8 h-8 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 flex items-center justify-center text-sm font-bold cursor-pointer transition-colors"
              title={t('إغلاق', 'Close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Browser Notifications Opt-In Strip */}
        <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {browserPermission === 'granted' ? (
              <BellRing className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <BellOff className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
            )}
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
              {browserPermission === 'granted'
                ? t(
                    'تنبيهات المتصفح مفعلة — ستصلك إشعارات الردود والتعاميم فوراً',
                    'Browser alerts enabled — replies & circulars arrive instantly'
                  )
                : browserPermission === 'denied'
                  ? t(
                      'تنبيهات المتصفح محظورة حالياً من إعدادات المتصفح',
                      'Browser alerts are currently blocked in browser settings'
                    )
                  : browserPermission === 'unsupported'
                    ? t(
                        'إشعارات المتصفح غير مدعومة في هذا المتصفح',
                        'Browser alerts are not supported in this browser'
                      )
                    : t(
                        'فعّل تنبيهات المتصفح لتصلك الردود والتعاميم الجديدة فوراً',
                        'Enable browser notifications to get instant alerts'
                      )}
            </span>
          </div>
          {browserPermission !== 'granted' && browserPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleRequestBrowserNotifications()}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {t('تفعيل تنبيهات المتصفح', 'Enable Alerts')}
            </button>
          )}
          {permissionNotice && (
            <p className="w-full text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              {permissionNotice}
            </p>
          )}
        </div>

        {/* Filter Segmented Bar */}
        <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 flex items-center gap-1.5 overflow-x-auto text-xs shrink-0">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
              activeFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-700 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            {isEn ? `All (${notifications.length})` : `جميع الإشعارات (${notifications.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('unread')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1 ${
              activeFilter === 'unread'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <span>{t('غير مقروءة', 'Unread')}</span>
            <span>({unreadCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('circulars')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
              activeFilter === 'circulars'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            {t('نشرات وقرارات', 'Circulars')}
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('tasks')}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
              activeFilter === 'tasks'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            {t('المهام والبصمة', 'Tasks & Shifts')}
          </button>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filteredNotifications.length === 0 ? (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400 space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                <Bell className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                {t('لا توجد إشعارات في هذا التصنيف', 'No notifications in this category')}
              </p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                {t(
                  'جميع الإشعارات والتنبيهات المحدثة تظهر هنا تلقائياً لجميع المستخدمين',
                  'All updated alerts and notifications appear here automatically'
                )}
              </p>
            </div>
          ) : (
            filteredNotifications.map((notif) => {
              const badge = getNotificationTypeBadge(notif);
              const isCoffee = isCoffeeNotification(notif);
              const isKashta = isKashtaNotification(notif);
              return (
                <div
                  key={notif.id}
                  onClick={() => handleItemClick(notif)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 relative group ${
                    notif.isRead
                      ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      : isCoffee
                        ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 hover:border-amber-500 shadow-2xs'
                        : isKashta
                          ? 'bg-teal-50/80 dark:bg-teal-950/30 border-teal-300 dark:border-teal-800 hover:border-teal-500 shadow-2xs'
                          : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 hover:border-emerald-500 shadow-2xs'
                  }`}
                >
                  {/* Category Icon */}
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 shadow-2xs ${
                      isCoffee
                        ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800'
                        : isKashta
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {getNotificationIcon(notif)}
                  </div>

                  {/* Notification Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[9.5px] font-bold px-2 py-0.5 rounded-md ${badge.color}`}>
                          {badge.label}
                        </span>
                        {notif.priority === 'high' && (
                          <span className="text-[9.5px] font-black bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 px-1.5 py-0.5 rounded-md">
                            {t('عاجل', 'Urgent')}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        {notif.timestamp}
                      </span>
                    </div>

                    <h4
                      className={`text-xs font-bold mt-1 leading-snug ${
                        notif.isRead
                          ? 'text-slate-800 dark:text-slate-200'
                          : 'text-slate-950 dark:text-white font-black'
                      }`}
                    >
                      {notif.title}
                    </h4>

                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
                      {notif.message}
                    </p>

                    {/* Action link preview */}
                    {notif.type === 'presence' ? (
                      <div className="mt-2.5 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMarkAsRead(notif.id);
                            onClose();
                            if (onOpenPresenceModal) onOpenPresenceModal();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-xs cursor-pointer transition-colors"
                        >
                          <Fingerprint className="w-3.5 h-3.5" />
                          <span>
                            {t('تسجيل بصمة الحضور والانصراف', 'Log Attendance Punch')}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteNotification(notif.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition-opacity"
                          title={t('حذف الإشعار', 'Delete notification')}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ) : notif.linkTab ? (
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-0.5 group-hover:underline">
                          <span>{t('انقر للفتح والمتابعة', 'Click to open')}</span>
                          <DirectionalChevron className="w-3 h-3" />
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteNotification(notif.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition-opacity"
                          title={t('حذف الإشعار', 'Delete notification')}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 shrink-0">
          <div className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="text-[11px]">
              {t(
                'يتم تحديث الإشعارات تلقائياً بحسب المهام والنشرات الرسمية المعتمدة',
                'Alerts update automatically based on your tasks and official circulars'
              )}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-xs"
          >
            {t('إغلاق', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
};
