/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Per-user Workspace Preferences:
 * - Role-based sidebar focus ('all' | 'admin_staff' | 'teacher')
 * - Pinned favorite navigation tabs
 * - First-time Onboarding Wizard completion status
 */

import type { TabType } from '../components/Navigation.tsx';

export type WorkspaceRoleMode = 'all' | 'admin_staff' | 'teacher';

export interface WorkspacePreferences {
  roleMode: WorkspaceRoleMode;
  pinnedTabs: TabType[];
  onboardingCompleted: boolean;
}

export const WORKSPACE_PREFS_UPDATED_EVENT = 'injaz_workspace_prefs_updated';
const STORAGE_PREFIX = 'injaz_workspace_prefs_v1_';

const VALID_TABS = new Set<TabType>([
  'home',
  'attendance',
  'teacherAttendance',
  'lessonPrep',
  'overtime',
  'leaves',
  'calendar',
  'tasks',
  'achievements',
  'archive',
  'aiAssistant',
  'services',
  'circulars',
  'suggestions',
]);

export function inferDefaultRoleModeFromJob(jobTitle?: string): WorkspaceRoleMode {
  const jt = (jobTitle || '').trim();
  if (/معلم|معلّم|مدرس|مدرّس|هيئة تعليمية|محضر علوم|توجيه فني/.test(jt)) {
    return 'teacher';
  }
  return 'all';
}

export function getWorkspacePreferences(
  userId: string,
  jobTitle?: string
): WorkspacePreferences {
  const fallback: WorkspacePreferences = {
    roleMode: inferDefaultRoleModeFromJob(jobTitle),
    pinnedTabs: [],
    onboardingCompleted: false,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId || 'default'}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WorkspacePreferences>;
    const roleMode: WorkspaceRoleMode =
      parsed.roleMode === 'all' ||
      parsed.roleMode === 'admin_staff' ||
      parsed.roleMode === 'teacher'
        ? parsed.roleMode
        : fallback.roleMode;
    const pinnedTabs = Array.isArray(parsed.pinnedTabs)
      ? parsed.pinnedTabs.filter((id): id is TabType => VALID_TABS.has(id as TabType)).slice(0, 6)
      : [];
    return {
      roleMode,
      pinnedTabs,
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
    };
  } catch {
    return fallback;
  }
}

export function saveWorkspacePreferences(
  userId: string,
  prefs: WorkspacePreferences
): WorkspacePreferences {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${userId || 'default'}`, JSON.stringify(prefs));
      window.dispatchEvent(
        new CustomEvent(WORKSPACE_PREFS_UPDATED_EVENT, {
          detail: { userId, prefs },
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return prefs;
}

export function isTabVisibleForRole(tabId: TabType, roleMode: WorkspaceRoleMode): boolean {
  if (roleMode === 'all') return true;
  if (roleMode === 'teacher') {
    // Teacher view focuses on teaching, stages attendance, lesson prep & shared tools
    return tabId !== 'overtime' && tabId !== 'services';
  }
  // Admin / HQ staff view hides teacher-only lesson prep & school-stage attendance
  return tabId !== 'teacherAttendance' && tabId !== 'lessonPrep';
}
