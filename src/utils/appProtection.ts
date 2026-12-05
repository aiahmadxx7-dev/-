/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  APP_DEV_PREVIEW_URL,
  APP_OFFICIAL_WEB_URL,
  APP_VERSION,
} from './appVersion.ts';
import { getOfficialWebUrl } from './appLinks.ts';

export const APP_COPYRIGHT_ID = 'KW-MOE-CR-2026-INJAZ-8492';

export interface DomainIntegrityResult {
  authorized: boolean;
  reason?: 'local_file_copy' | 'unauthorized_clone_host';
  officialUrl: string;
}

function extractHost(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).host.toLowerCase();
  } catch {
    return null;
  }
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.closest('[data-allow-context-menu="true"]')) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function isKnownOfficialOrigin(): boolean {
  if (typeof window === 'undefined') return true;
  if (!import.meta.env.PROD) return true;

  const { protocol, hostname, host } = window.location;
  if (protocol === 'capacitor:' || protocol === 'ionic:') return true;
  if (protocol === 'file:') return false;

  const normalizedHostname = hostname.toLowerCase();
  const normalizedHost = host.toLowerCase();

  if (
    normalizedHostname === 'localhost' ||
    normalizedHostname === '127.0.0.1' ||
    normalizedHostname === '[::1]'
  ) {
    return true;
  }

  const allowedHosts = new Set<string>();
  const officialHost = extractHost(APP_OFFICIAL_WEB_URL);
  const devHost = extractHost(APP_DEV_PREVIEW_URL);
  const savedOfficialHost = extractHost(getOfficialWebUrl());
  if (officialHost) allowedHosts.add(officialHost);
  if (devHost) allowedHosts.add(devHost);
  if (savedOfficialHost) allowedHosts.add(savedOfficialHost);

  return allowedHosts.has(normalizedHost);
}

/**
 * Verifies that the app is either running on an officially known origin
 * OR backed by the genuine same-origin application server (allowing the project
 * owner to deploy to a new Cloud Run/custom domain while locking out static
 * HTML/JS clones hosted on unauthorized domains or saved locally via file://).
 */
export async function verifyRuntimeDomainIntegrity(): Promise<DomainIntegrityResult> {
  const officialUrl = getOfficialWebUrl() || APP_OFFICIAL_WEB_URL;

  if (typeof window === 'undefined' || !import.meta.env.PROD) {
    return { authorized: true, officialUrl };
  }

  if (window.location.protocol === 'file:') {
    return {
      authorized: false,
      reason: 'local_file_copy',
      officialUrl,
    };
  }

  if (isKnownOfficialOrigin()) {
    return { authorized: true, officialUrl };
  }

  // If offline on an unrecognized host, do not falsely lock out transient offline PWA launches
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { authorized: true, officialUrl };
  }

  try {
    const res = await fetch(`/api/app/version?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });

    if (!res.ok) {
      return {
        authorized: false,
        reason: 'unauthorized_clone_host',
        officialUrl,
      };
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        authorized: false,
        reason: 'unauthorized_clone_host',
        officialUrl,
      };
    }

    const data = (await res.json()) as {
      version?: string;
      copyrightId?: string;
      integrityProof?: string;
    };

    const hasValidServerProof =
      typeof data?.version === 'string' &&
      data.version.length > 0 &&
      data.copyrightId === APP_COPYRIGHT_ID &&
      typeof data.integrityProof === 'string' &&
      data.integrityProof.length >= 16;

    if (!hasValidServerProof) {
      return {
        authorized: false,
        reason: 'unauthorized_clone_host',
        officialUrl,
      };
    }

    return { authorized: true, officialUrl };
  } catch {
    return {
      authorized: false,
      reason: 'unauthorized_clone_host',
      officialUrl,
    };
  }
}

/**
 * Installs lightweight production client-side anti-copy & source-deterrence guards
 * without interfering with normal form typing, copying, printing, or accessibility.
 */
export function installClientProjectProtection(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => undefined;
  }

  // Embed ownership marker on document root
  try {
    document.documentElement.setAttribute('data-injaz-rights', APP_COPYRIGHT_ID);
    document.documentElement.setAttribute('data-injaz-version', APP_VERSION);
  } catch {
    // Ignore DOM attribute errors
  }

  // Only enforce strict anti-inspect/anti-save guards in production builds
  if (!import.meta.env.PROD) {
    return () => undefined;
  }

  // Styled Console Ownership Warning
  try {
    // Use console.warn (preserved in production) for legal IP notice
    console.warn(
      '%c⚠️ تنبيه حقوق الملكية الفكرية — منظومة إنجاز',
      'color:#059669;font-size:16px;font-weight:800;font-family:Cairo,sans-serif;'
    );
    console.warn(
      `%cهذا المشروع محمي بالكامل (${APP_COPYRIGHT_ID}). يُمنع نسخ أو استنساخ أو إعادة نشر الكود البرمجي أو واجهات التطبيق أو استخدام واجهات الخادم خارج النطاق الرسمي المعتمد.`,
      'color:#64748b;font-size:12px;font-family:Cairo,sans-serif;'
    );
  } catch {
    // Ignore console restrictions
  }

  const handleContextMenu = (event: MouseEvent) => {
    if (isEditableElement(event.target)) return;
    event.preventDefault();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    const hasCtrlOrMeta = event.ctrlKey || event.metaKey;

    // Block View Source (Ctrl+U), Save Page (Ctrl+S), and DevTools shortcuts (F12 / Ctrl+Shift+I/J/C)
    if (event.key === 'F12') {
      event.preventDefault();
      return;
    }

    if (hasCtrlOrMeta && !event.shiftKey && !event.altKey && (key === 'u' || key === 's')) {
      event.preventDefault();
      return;
    }

    if (hasCtrlOrMeta && event.shiftKey && (key === 'i' || key === 'j' || key === 'c')) {
      event.preventDefault();
    }
  };

  const handleDragStart = (event: DragEvent) => {
    const target = event.target;
    if (target instanceof HTMLElement && (target.tagName === 'IMG' || target.closest('svg'))) {
      event.preventDefault();
    }
  };

  document.addEventListener('contextmenu', handleContextMenu);
  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('dragstart', handleDragStart);

  return () => {
    document.removeEventListener('contextmenu', handleContextMenu);
    document.removeEventListener('keydown', handleKeyDown);
    document.removeEventListener('dragstart', handleDragStart);
  };
}
