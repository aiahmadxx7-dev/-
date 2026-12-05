/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  FileText,
  Fingerprint,
  GraduationCap,
  CheckSquare,
  Award,
  ExternalLink,
  Coffee,
  Tent,
} from 'lucide-react';
import { AppNotification, NotificationType } from '../types.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';

interface NotificationsTickerProps {
  notifications: AppNotification[];
  onOpenNotifications: () => void;
  onMarkAsRead?: (id: string) => void;
  onNavigateTab?: (tab: string) => void;
  onOpenPresenceModal?: () => void;
  className?: string;
}

export const NotificationsTicker: React.FC<NotificationsTickerProps> = ({
  notifications,
  onOpenNotifications,
  onMarkAsRead,
  onNavigateTab,
  onOpenPresenceModal,
  className = '',
}) => {
  const { isEn, t } = useLanguage();
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [displayMode] = useState<'marquee' | 'slides'>('marquee');
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const activeItems =
    notifications.length > 0
      ? notifications
      : [
          {
            id: 'default_ticker_1',
            title: t(
              'نظام إنجاز: متابعة مهام وإنجازات الموظف والمدارس بالعاصمة',
              'Injaz Platform: Daily tasks, attendance, circulars & district services'
            ),
            message: t(
              'متابعة الخطط المدرسية وبصمة الحضور والانصراف والنشرات والقرارات الرسمية المعتمدة',
              'Track school schedules, flexible attendance punches, and official circulars'
            ),
            type: 'system' as NotificationType,
            timestamp: t('الآن', 'Now'),
            isRead: true,
          },
        ];

  useEffect(() => {
    if (displayMode === 'slides' && !isPaused && activeItems.length > 1) {
      const interval = setInterval(() => {
        setCurrentIndex((prev) => (prev + 1) % activeItems.length);
      }, 6500);
      return () => clearInterval(interval);
    }
  }, [displayMode, isPaused, activeItems.length]);

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev - 1 + activeItems.length) % activeItems.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev + 1) % activeItems.length);
  };

  const handleTogglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsPaused((prev) => !prev);
  };

  const handleItemClick = (notif: AppNotification) => {
    if (onMarkAsRead) {
      onMarkAsRead(notif.id);
    }
    if (notif.type === 'presence' && onOpenPresenceModal) {
      onOpenPresenceModal();
    } else if (notif.linkTab && onNavigateTab) {
      onNavigateTab(notif.linkTab);
    } else {
      onOpenNotifications();
    }
  };

  const isCoffeeNotification = (notif: Pick<AppNotification, 'id' | 'title'>) =>
    notif.id.includes('coffee') || notif.title.includes('القهوة العربية');

  const isKashtaNotification = (notif: Pick<AppNotification, 'id' | 'title'>) =>
    notif.id.includes('kashta') || notif.title.includes('كشتة');

  const getNotificationIcon = (notif: Pick<AppNotification, 'id' | 'title' | 'type'>) => {
    if (isCoffeeNotification(notif)) {
      return <Coffee className="w-3.5 h-3.5 text-amber-400" />;
    }
    if (isKashtaNotification(notif)) {
      return <Tent className="w-3.5 h-3.5 text-emerald-400" />;
    }
    switch (notif.type) {
      case 'circular':
        return <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
      case 'presence':
        return <Fingerprint className="w-3.5 h-3.5 text-emerald-500" />;
      case 'teacherTask':
        return <GraduationCap className="w-3.5 h-3.5 text-indigo-400" />;
      case 'task':
        return <CheckSquare className="w-3.5 h-3.5 text-teal-400" />;
      case 'achievement':
        return <Award className="w-3.5 h-3.5 text-purple-400" />;
      default:
        return <Bell className="w-3.5 h-3.5 text-cyan-400" />;
    }
  };

  const getBadgeLabel = (notif: Pick<AppNotification, 'id' | 'title' | 'type'>) => {
    if (isCoffeeNotification(notif)) {
      return t('استراحة قهوة', 'Coffee Break');
    }
    if (isKashtaNotification(notif)) {
      return t('كشتة وطقس', 'Outdoor & Weather');
    }
    switch (notif.type) {
      case 'circular':
        return t('نشرة وقرار', 'Circular');
      case 'presence':
        return t('بصمة وتواجد', 'Attendance');
      case 'teacherTask':
        return t('مهام المعلم', 'Teacher Task');
      case 'task':
        return t('مهمة وظيفية', 'Work Task');
      case 'achievement':
        return t('إنجاز رسمي', 'Achievement');
      default:
        return t('تنبيه نظام', 'System Alert');
    }
  };

  const marqueeItems = [...activeItems, ...activeItems];
  const tickerDurationClass =
    activeItems.length <= 1
      ? 'ticker-duration-1'
      : activeItems.length <= 3
      ? 'ticker-duration-sm'
      : activeItems.length <= 6
      ? 'ticker-duration-md'
      : activeItems.length <= 10
      ? 'ticker-duration-lg'
      : activeItems.length <= 15
      ? 'ticker-duration-xl'
      : 'ticker-duration-2xl';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-900/95 text-white select-none transition-colors ${className}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      <div className="flex items-center h-11 px-2 sm:px-3 gap-2.5">
        {/* Leading Fixed Button */}
        <button
          type="button"
          onClick={onOpenNotifications}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl theme-brand-btn text-xs font-bold shrink-0 cursor-pointer whitespace-nowrap"
          title={t('فتح مركز الإشعارات الكامل', 'Open full notifications center')}
        >
          <Bell className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[11px] sm:text-xs">{t('الإشعارات', 'Alerts')}</span>
          {unreadCount > 0 && (
            <span className="font-mono tabular-nums bg-white/20 text-white px-1.5 py-0.5 rounded-md text-[10px] font-bold leading-none">
              {unreadCount}
            </span>
          )}
        </button>

        {/* Center Moving Ticker Track */}
        <div className="flex-1 overflow-hidden relative h-full flex items-center">
          {displayMode === 'marquee' ? (
            <div
              ref={scrollContainerRef}
              className={`flex items-center gap-6 whitespace-nowrap animate-ticker-scroll ${tickerDurationClass} ${
                isPaused ? 'ticker-paused' : ''
              }`}
            >
              {marqueeItems.map((item, idx) => (
                <div
                  key={`${item.id}_${idx}`}
                  onClick={() => handleItemClick(item)}
                  className="inline-flex items-center gap-2 cursor-pointer group/item py-1 px-2 rounded-lg hover:bg-white/10 transition-colors"
                >
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      isCoffeeNotification(item) ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {getNotificationIcon(item)}
                    <span>{getBadgeLabel(item)}</span>
                  </span>

                  <span aria-hidden="true" className="text-slate-600">·</span>

                  <span
                    className={`text-xs leading-tight group-hover/item:text-emerald-300 transition-colors ${
                      !item.isRead ? 'text-white font-bold' : 'text-slate-300 font-medium'
                    }`}
                  >
                    {item.title}
                  </span>

                  <span className="text-[10.5px] font-mono tabular-nums text-slate-400">
                    {item.timestamp}
                  </span>

                  <span aria-hidden="true" className="text-slate-700 mx-1">/</span>
                </div>
              ))}
            </div>
          ) : (
            <div
              onClick={() => handleItemClick(activeItems[currentIndex])}
              className="w-full flex items-center justify-between gap-2 cursor-pointer group/slide px-1 animate-fade-in"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 border ${
                    isCoffeeNotification(activeItems[currentIndex])
                      ? 'bg-amber-950/70 border-amber-500/50 text-amber-200'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {getNotificationIcon(activeItems[currentIndex])}
                  <span>{getBadgeLabel(activeItems[currentIndex])}</span>
                </div>

                <p className="text-xs font-bold text-white truncate group-hover/slide:text-emerald-300 transition-colors">
                  {activeItems[currentIndex].title}
                </p>

                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  {activeItems[currentIndex].timestamp}
                </span>

                {!activeItems[currentIndex].isRead && (
                  <span className="px-1.5 py-0.2 rounded bg-rose-500 text-white text-[9px] font-bold shrink-0">
                    {t('جديد', 'New')}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-400 shrink-0">
                <span>{t('فتح', 'Open')}</span>
                {isEn ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
              </div>
            </div>
          )}
        </div>

        {/* Ticker Controls */}
        <div className="flex items-center gap-1 shrink-0 text-slate-400 border-s border-slate-800 ps-2">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="w-6 h-6 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer text-xs"
            title={
              isPaused
                ? t('تشغيل الحركة', 'Resume ticker')
                : t('إيقاف الحركة مؤقتاً', 'Pause ticker')
            }
            aria-label={isPaused ? t('تشغيل الحركة', 'Play') : t('إيقاف الحركة', 'Pause')}
          >
            {isPaused ? (
              <Play className="w-2.5 h-2.5 fill-current" />
            ) : (
              <Pause className="w-2.5 h-2.5 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="w-6 h-6 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title={t('التنبيه التالي', 'Next alert')}
            aria-label={t('التالي', 'Next')}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handlePrev}
            className="w-6 h-6 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title={t('التنبيه السابق', 'Previous alert')}
            aria-label={t('السابق', 'Previous')}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-400 hover:text-emerald-300 text-[10.5px] font-bold transition-colors cursor-pointer ms-1"
            title={t('فتح كافة الإشعارات في نافذة منفصلة', 'View all notifications')}
          >
            <span>{t('عرض الكل', 'View All')}</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
