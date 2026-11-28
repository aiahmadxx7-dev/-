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
  Sparkles,
  ExternalLink,
  Volume2,
  Coffee,
} from 'lucide-react';
import { AppNotification, NotificationType } from '../types.ts';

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
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [displayMode, setDisplayMode] = useState<'marquee' | 'slides'>('marquee');
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // Use notifications or fallback if empty
  const activeItems = notifications.length > 0 ? notifications : [
    {
      id: 'default_ticker_1',
      title: 'نظام إنجاز: متابعة مهام وإنجازات الموظف والمدارس بالعاصمة',
      message: 'متابعة الخطط المدرسية وبصمة الحضور والانصراف والنشرات والقرارات الرسمية المعتمدة',
      type: 'system' as NotificationType,
      timestamp: 'الآن',
      isRead: true,
    },
  ];

  // For slide mode auto-advance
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

  const getNotificationIcon = (notif: Pick<AppNotification, 'id' | 'title' | 'type'>) => {
    if (isCoffeeNotification(notif)) {
      return <Coffee className="w-3.5 h-3.5 text-amber-400" />;
    }
    switch (notif.type) {
      case 'circular':
        return (
          <span className="inline-flex items-center gap-1">
            <img
              src="/kuwait_official_circular_1793636433802.jpg"
              alt=""
              className="w-3.5 h-3.5 rounded object-cover border border-amber-400/80 shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/moe-injaz-official-logo.jpeg';
              }}
            />
            <FileText className="w-3 h-3 text-amber-400" />
          </span>
        );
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
      return 'استراحة قهوة';
    }
    switch (notif.type) {
      case 'circular':
        return 'نشرة وقرار';
      case 'presence':
        return 'بصمة وتواجد';
      case 'teacherTask':
        return 'مهام المعلم';
      case 'task':
        return 'مهمة وظيفية';
      case 'achievement':
        return 'إنجاز رسمي';
      default:
        return 'تنبيه نظام';
    }
  };

  // Duplicate items for continuous seamless CSS marquee loop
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
      className={`relative overflow-hidden rounded-2xl border border-emerald-500/40 bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 shadow-lg text-white select-none transition-colors ${className}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      <div className="flex items-center h-11 sm:h-12 px-2 sm:px-3 gap-2">
        {/* Leading Fixed Badge: 'شريط الإشعارات' with Pulsing Dot */}
        <button
          type="button"
          onClick={onOpenNotifications}
          className="flex items-center gap-1.5 px-2.5 py-1 sm:py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white font-bold text-xs shrink-0 shadow-md transition-all cursor-pointer group active:scale-95"
          title="انقر لفتح مركز الإشعارات والتنبيهات الكامل"
        >
          <div className="relative">
            <Bell className="w-3.5 h-3.5 group-hover:rotate-12 transition-transform" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            )}
          </div>
          <span className="font-black text-[11px] sm:text-xs">الإشعارات</span>
          {unreadCount > 0 ? (
            <span className="font-mono bg-rose-500 text-white px-1.5 py-0.2 rounded-full text-[9.5px] font-black leading-tight">
              {unreadCount}
            </span>
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
          )}
        </button>

        {/* Center Moving Ticker Track (Marquee / Slides) */}
        <div className="flex-1 overflow-hidden relative h-full flex items-center">
          {displayMode === 'marquee' ? (
            /* Continuous CSS Marquee Animation */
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
                  {/* Category icon & label */}
                  <div
                    className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                      isCoffeeNotification(item)
                        ? 'bg-amber-950/70 border-amber-500/50 text-amber-200'
                        : 'bg-slate-800/90 border-slate-700/80 text-slate-300'
                    }`}
                  >
                    {getNotificationIcon(item)}
                    <span>{getBadgeLabel(item)}</span>
                  </div>

                  {/* Title */}
                  <span className={`text-xs font-bold leading-tight group-hover/item:text-emerald-300 transition-colors ${
                    !item.isRead ? 'text-white font-black' : 'text-slate-300'
                  }`}>
                    {item.title}
                  </span>

                  {/* Timestamp */}
                  <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    ({item.timestamp})
                  </span>

                  {/* Red unread dot */}
                  {!item.isRead && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  )}

                  {/* Separator diamond */}
                  <span className="text-emerald-500/50 text-xs font-bold mx-1">◆</span>
                </div>
              ))}
            </div>
          ) : (
            /* Single Animated Slide Transition */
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
                    جديد
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-400 shrink-0 group-hover/slide:translate-x-[-2px] transition-transform">
                <span>فتح</span>
                <ChevronLeft className="w-3 h-3" />
              </div>
            </div>
          )}
        </div>

        {/* Ticker Controls (Play/Pause, Next/Prev, Mode toggle) */}
        <div className="flex items-center gap-1 shrink-0 text-slate-400 border-r border-slate-800 pr-2">
          {/* Pause / Play Button */}
          <button
            type="button"
            onClick={handleTogglePlay}
            className="w-6 h-6 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer text-xs"
            title={isPaused ? 'تشغيل الحركة' : 'إيقاف الحركة مؤقتاً'}
            aria-label={isPaused ? 'تشغيل الحركة' : 'إيقاف الحركة'}
          >
            {isPaused ? <Play className="w-2.5 h-2.5 fill-current" /> : <Pause className="w-2.5 h-2.5 fill-current" />}
          </button>

          {/* Previous / Next Slide Buttons */}
          <button
            type="button"
            onClick={handleNext}
            className="w-6 h-6 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title="التنبيه التالي"
            aria-label="التالي"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handlePrev}
            className="w-6 h-6 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title="التنبيه السابق"
            aria-label="السابق"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          {/* View All Notifications Button */}
          <button
            type="button"
            onClick={onOpenNotifications}
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-400 hover:text-emerald-300 text-[10.5px] font-bold transition-colors cursor-pointer ml-1"
            title="فتح كافة الإشعارات في نافذة منفصلة"
          >
            <span>عرض الكل</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
