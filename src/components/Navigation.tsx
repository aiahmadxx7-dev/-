/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { CheckSquare, Award, FileText, Clock, LayoutDashboard, Briefcase } from 'lucide-react';

export type TabType = 'home' | 'tasks' | 'achievements' | 'services' | 'circulars' | 'prayer';

interface NavigationProps {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  pendingTasksCount: number;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onChangeTab,
  pendingTasksCount,
}) => {
  const tabs = [
    {
      id: 'home' as TabType,
      label: 'الرئيسية',
      icon: LayoutDashboard,
    },
    {
      id: 'tasks' as TabType,
      label: 'المهام',
      icon: CheckSquare,
      badge: pendingTasksCount > 0 ? pendingTasksCount : undefined,
    },
    {
      id: 'achievements' as TabType,
      label: 'إنجازاتي',
      icon: Award,
    },
    {
      id: 'services' as TabType,
      label: 'خدمات',
      icon: Briefcase,
    },
    {
      id: 'circulars' as TabType,
      label: 'القرارات',
      icon: FileText,
    },
    {
      id: 'prayer' as TabType,
      label: 'المواقيت',
      icon: Clock,
    },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 pb-safe shadow-lg transition-colors"
      role="navigation"
      aria-label="شريط التنقل الرئيسي"
    >
      <div className="max-w-xl mx-auto grid grid-cols-6 items-center h-16 px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              type="button"
              className={`min-h-[48px] flex flex-col items-center justify-center relative py-1 px-1 rounded-xl transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'theme-brand-text font-bold scale-[1.03]'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <div className="relative">
                <Icon
                  className={`w-4.5 h-4.5 sm:w-5 sm:h-5 transition-transform duration-150 ${
                    isActive ? 'scale-110 stroke-[2.4]' : 'stroke-[1.8]'
                  }`}
                />
                {tab.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-3.5 px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[9.5px] sm:text-[10px] tracking-tight mt-0.5 whitespace-nowrap truncate max-w-full">
                {tab.label}
              </span>
              {isActive && (
                <span className="absolute bottom-1 w-4 h-0.5 rounded-full theme-brand-btn" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
