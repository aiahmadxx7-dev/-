/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  CloudOff,
  Copy,
  Database,
  Download,
  HardDrive,
  History,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  BackupPreferences,
  BackupScope,
  BackupSnapshot,
  UserProfile,
} from '../types.ts';
import { resetToDefaults } from '../utils/storage.ts';
import {
  buildScopedBackupPayload,
  canUserAccessFullSystemBackup,
  computeStableContentHash,
  createHybridBackupSnapshot,
  deleteHybridBackupSnapshot,
  formatBytesArabic,
  getBackupAuthFromUser,
  getBackupPreferences,
  loadHybridBackupSnapshots,
  parseImportedBackupJson,
  resolveSnapshotPayload,
  restoreFromBackupPayload,
  saveBackupPreferences,
  summarizeBackupPayload,
} from '../utils/backupMemory.ts';
import { pushCloudBackupSnapshot } from '../lib/cloudSync.ts';

interface BackupModalProps {
  isOpen: boolean;
  isAdmin?: boolean;
  activeUser: UserProfile;
  onClose: () => void;
  onDataChanged: () => void;
  onPreferencesChanged?: () => void;
}

type BackupModalTab = 'snapshots' | 'autosave' | 'files';
type SnapshotFilter = 'all' | 'auto' | 'manual' | 'cloud';

export const BackupModal: React.FC<BackupModalProps> = ({
  isOpen,
  isAdmin = false,
  activeUser,
  onClose,
  onDataChanged,
  onPreferencesChanged,
}) => {
  const canFullSystem = Boolean(isAdmin || canUserAccessFullSystemBackup(activeUser));

  const [activeTab, setActiveTab] = useState<BackupModalTab>('snapshots');
  const [selectedScope, setSelectedScope] = useState<BackupScope>(
    canFullSystem ? 'full_system' : 'personal'
  );
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>([]);
  const [isLoadingSnapshots, setIsLoadingSnapshots] = useState(false);
  const [cloudAvailable, setCloudAvailable] = useState<boolean | null>(null);
  const [snapshotFilter, setSnapshotFilter] = useState<SnapshotFilter>('all');
  const [customLabel, setCustomLabel] = useState('');
  const [isSavingSnapshot, setIsSavingSnapshot] = useState(false);
  const [busySnapshotId, setBusySnapshotId] = useState<string | null>(null);
  const [pendingRestoreSnapshot, setPendingRestoreSnapshot] = useState<BackupSnapshot | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [prefs, setPrefs] = useState<BackupPreferences>(() => getBackupPreferences());

  useEffect(() => {
    if (!canFullSystem && selectedScope !== 'personal') {
      setSelectedScope('personal');
    }
  }, [canFullSystem, selectedScope]);

  const refreshSnapshots = useCallback(async () => {
    setIsLoadingSnapshots(true);
    try {
      const res = await loadHybridBackupSnapshots(activeUser);
      setSnapshots(res.snapshots);
      setCloudAvailable(res.cloudAvailable);
    } finally {
      setIsLoadingSnapshots(false);
    }
  }, [activeUser]);

  useEffect(() => {
    if (!isOpen) return;
    setPrefs(getBackupPreferences());
    setPendingRestoreSnapshot(null);
    setConfirmingReset(false);
    setStatusMessage(null);
    void refreshSnapshots();
  }, [isOpen, refreshSnapshots]);

  const liveCountsSummary = useMemo(() => {
    const payload = buildScopedBackupPayload(activeUser, selectedScope);
    return summarizeBackupPayload(payload);
  }, [activeUser, selectedScope, snapshots]);

  const filteredSnapshots = useMemo(() => {
    return snapshots.filter((snap) => {
      if (canFullSystem) {
        // Admin views snapshots matching selected scope tab or shows all when personal/full toggle matches
        if (snap.scope !== selectedScope) return false;
      } else if (snap.scope !== 'personal') {
        return false;
      }

      if (snapshotFilter === 'auto') return snap.trigger === 'auto';
      if (snapshotFilter === 'manual') return snap.trigger === 'manual' || snap.trigger === 'pre_restore';
      if (snapshotFilter === 'cloud') {
        return snap.storageTarget === 'cloud' || snap.storageTarget === 'both';
      }
      return true;
    });
  }, [snapshots, canFullSystem, selectedScope, snapshotFilter]);

  if (!isOpen) return null;

  const formatTimestampAr = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('ar-KW', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const getTriggerLabel = (trigger: BackupSnapshot['trigger']) => {
    switch (trigger) {
      case 'auto':
        return 'حفظ تلقائي ذكي';
      case 'pre_restore':
        return 'نقطة أمان مسبقة';
      default:
        return 'حفظ يدوي';
    }
  };

  const getStorageLabel = (target: BackupSnapshot['storageTarget']) => {
    switch (target) {
      case 'both':
        return 'محلي وسحابي';
      case 'cloud':
        return 'قاعدة البيانات السحابية';
      default:
        return 'الذاكرة المحلية';
    }
  };

  const handleCreateManualSnapshot = async () => {
    setIsSavingSnapshot(true);
    setStatusMessage(null);
    try {
      const res = await createHybridBackupSnapshot(activeUser, {
        scope: selectedScope,
        trigger: 'manual',
        label: customLabel.trim() || undefined,
        syncToCloud: true,
      });

      if (!res.ok) {
        setStatusMessage({
          tone: 'error',
          text: res.error || 'تعذر إنشاء نقطة الاستعادة.',
        });
        return;
      }

      setCustomLabel('');
      await refreshSnapshots();
      setStatusMessage({
        tone: res.cloudSynced ? 'success' : 'info',
        text: res.cloudSynced
          ? 'تم حفظ نقطة الاستعادة في الذاكرة المحلية وقاعدة البيانات السحابية بنجاح.'
          : 'تم حفظ نقطة الاستعادة محلياً بنجاح (ستتم المزامنة مع القاعدة عند توفر الاتصال).',
      });
    } finally {
      setIsSavingSnapshot(false);
    }
  };

  const handleSyncToCloudSingle = async (snapshot: BackupSnapshot) => {
    setBusySnapshotId(snapshot.id);
    setStatusMessage(null);
    try {
      const payload = await resolveSnapshotPayload(activeUser, snapshot);
      if (!payload) {
        setStatusMessage({ tone: 'error', text: 'تعذر قراءة بيانات النسخة للمزامنة.' });
        return;
      }
      const res = await pushCloudBackupSnapshot(getBackupAuthFromUser(activeUser), {
        snapshotId: snapshot.id,
        scope: snapshot.scope,
        trigger: snapshot.trigger,
        label: snapshot.label,
        contentHash: snapshot.contentHash || computeStableContentHash(payload),
        countsSummary: snapshot.countsSummary,
        sizeBytes: snapshot.sizeBytes,
        payload,
        createdAt: snapshot.createdAt,
      });
      if (!res.ok) {
        setStatusMessage({
          tone: 'error',
          text: res.error || 'تعذر رفع النسخة إلى قاعدة البيانات السحابية.',
        });
        return;
      }
      setSnapshots((prev) =>
        prev.map((s) => (s.id === snapshot.id ? { ...s, storageTarget: 'both' } : s))
      );
      setStatusMessage({
        tone: 'success',
        text: 'تمت مزامنة نقطة الاستعادة مع قاعدة البيانات السحابية بنجاح.',
      });
    } finally {
      setBusySnapshotId(null);
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestoreSnapshot) return;
    setIsRestoring(true);
    setStatusMessage(null);
    try {
      const payload = await resolveSnapshotPayload(activeUser, pendingRestoreSnapshot);
      if (!payload) {
        setStatusMessage({
          tone: 'error',
          text: 'تعذر تحميل حزمة البيانات الكاملة لهذه النقطة.',
        });
        return;
      }
      const res = await restoreFromBackupPayload(activeUser, payload, {
        createSafetySnapshotFirst: true,
        syncSafetyToCloud: true,
      });
      if (!res.ok) {
        setStatusMessage({
          tone: 'error',
          text: res.error || 'تعذر استعادة البيانات من هذه النقطة.',
        });
        return;
      }

      setPendingRestoreSnapshot(null);
      onDataChanged();
      await refreshSnapshots();
      setStatusMessage({
        tone: 'success',
        text: res.safetySnapshotCreated
          ? 'تمت الاستعادة بنجاح مع إنشاء نقطة أمان لحالتك السابقة قبل الاسترجاع.'
          : 'تمت استعادة البيانات بنجاح.',
      });
    } finally {
      setIsRestoring(false);
    }
  };

  const handleDownloadSnapshot = async (snapshot: BackupSnapshot) => {
    setBusySnapshotId(snapshot.id);
    try {
      const payload = await resolveSnapshotPayload(activeUser, snapshot);
      if (!payload) {
        setStatusMessage({ tone: 'error', text: 'تعذر تجهيز ملف النسخة للتنزيل.' });
        return;
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `injaz_backup_${snapshot.scope}_${snapshot.createdAt.split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setBusySnapshotId(null);
    }
  };

  const handleDeleteSnapshot = async (snapshot: BackupSnapshot) => {
    setBusySnapshotId(snapshot.id);
    setStatusMessage(null);
    try {
      const res = await deleteHybridBackupSnapshot(activeUser, snapshot);
      if (!res.ok) {
        setStatusMessage({ tone: 'error', text: res.error || 'تعذر حذف نقطة الاستعادة.' });
        return;
      }
      setSnapshots((prev) => prev.filter((s) => s.id !== snapshot.id));
      if (pendingRestoreSnapshot?.id === snapshot.id) {
        setPendingRestoreSnapshot(null);
      }
      setStatusMessage({ tone: 'info', text: 'تم حذف نقطة الاستعادة المحددة.' });
    } finally {
      setBusySnapshotId(null);
    }
  };

  const handleUpdatePrefs = (patch: Partial<BackupPreferences>) => {
    const next = saveBackupPreferences({ ...prefs, ...patch });
    setPrefs(next);
    if (onPreferencesChanged) onPreferencesChanged();
  };

  const handleRunAutoCheckNow = async () => {
    setIsSavingSnapshot(true);
    setStatusMessage(null);
    try {
      const res = await createHybridBackupSnapshot(activeUser, {
        scope: selectedScope,
        trigger: 'auto',
        syncToCloud: prefs.syncAutoSnapshotsToCloud,
      });
      if (!res.ok) {
        setStatusMessage({ tone: 'error', text: res.error || 'تعذر فحص التغييرات.' });
        return;
      }
      await refreshSnapshots();
      setPrefs(getBackupPreferences());
      if (res.deduplicated) {
        setStatusMessage({
          tone: 'info',
          text: 'البيانات الحالية مطابقة لآخر نقطة محفوظة — لا توجد تغييرات جديدة تستدعي التكرار.',
        });
      } else {
        setStatusMessage({
          tone: 'success',
          text: res.cloudSynced
            ? 'تم رصد تغييرات جديدة وحفظ نقطة تلقائية محلياً وفي القاعدة السحابية.'
            : 'تم رصد تغييرات جديدة وحفظ نقطة تلقائية في الذاكرة المحلية.',
        });
      }
    } finally {
      setIsSavingSnapshot(false);
    }
  };

  const handleExportDownload = () => {
    const payload = buildScopedBackupPayload(activeUser, selectedScope);
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `injaz_kuwait_${selectedScope}_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMessage({
      tone: 'success',
      text:
        selectedScope === 'full_system'
          ? 'تم تنزيل ملف النسخة الاحتياطية الكاملة للنظام بنجاح.'
          : 'تم تنزيل ملف النسخة الاحتياطية لبياناتك الشخصية بنجاح.',
    });
  };

  const handleCopyJson = () => {
    const payload = buildScopedBackupPayload(activeUser, selectedScope);
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = String(event.target?.result || '');
      const parsed = parseImportedBackupJson(content, activeUser);
      if (!parsed.ok || !parsed.payload) {
        setStatusMessage({
          tone: 'error',
          text: parsed.error || 'الملف غير صالح أو تالف.',
        });
        return;
      }
      const restored = await restoreFromBackupPayload(activeUser, parsed.payload, {
        createSafetySnapshotFirst: true,
        syncSafetyToCloud: true,
      });
      if (!restored.ok) {
        setStatusMessage({
          tone: 'error',
          text: restored.error || 'تعذر استيراد البيانات.',
        });
        return;
      }
      onDataChanged();
      await refreshSnapshots();
      setStatusMessage({
        tone: 'success',
        text: 'تم استيراد الملف واستعادة البيانات مع حفظ نقطة أمان لحالتك السابقة.',
      });
    };
    reader.readAsText(file);
  };

  const latestScopedSnapshot = filteredSnapshots[0] || snapshots[0] || null;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-4 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 border border-emerald-600/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                الذاكرة الاحتياطية ونقاط الاستعادة
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {activeUser.name}
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{canFullSystem ? 'صلاحية مدير النظام (شخصي + شامل)' : 'حساب موظف (نسخ بياناتي الشخصية)'}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary & Scope Toolbar */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
            <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
              {cloudAvailable === false ? (
                <CloudOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              ) : (
                <Cloud className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              {cloudAvailable === false ? 'الذاكرة المحلية جاهزة' : 'مربوطة بقاعدة البيانات'}
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              نقاط الاستعادة: {filteredSnapshots.length}
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {latestScopedSnapshot
                ? `آخر حفظ: ${formatTimestampAr(latestScopedSnapshot.createdAt)}`
                : 'لم يُنشأ حفظ بعد'}
            </span>
          </div>

          {canFullSystem ? (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setSelectedScope('personal')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedScope === 'personal'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                بياناتي الشخصية
              </button>
              <button
                type="button"
                onClick={() => setSelectedScope('full_system')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedScope === 'full_system'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                النظام الكامل
              </button>
            </div>
          ) : (
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>نطاق الحفظ: بياناتي الشخصية</span>
            </div>
          )}
        </div>

        {/* Navigation Segmented Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('snapshots')}
            className={`pb-2.5 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'snapshots'
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            نقاط الاستعادة
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('autosave')}
            className={`pb-2.5 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'autosave'
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            الحفظ التلقائي والمزامنة
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('files')}
            className={`pb-2.5 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'files'
                ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            تصدير واستيراد الملفات
          </button>
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {statusMessage && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                statusMessage.tone === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : statusMessage.tone === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}
            >
              <span>{statusMessage.text}</span>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                className="text-current opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                aria-label="إغلاق التنبيه"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: Restore Points Timeline */}
          {activeTab === 'snapshots' && (
            <div className="space-y-4">
              {/* Live Data Summary Row */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {selectedScope === 'full_system'
                      ? 'البيانات المشمولة في النسخة الكاملة حالياً'
                      : 'البيانات المشمولة في نسختك الشخصية حالياً'}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {selectedScope === 'full_system' && `الموظفون: ${liveCountsSummary.usersCount} · `}
                    المهام: {liveCountsSummary.tasksCount + liveCountsSummary.teacherTasksCount} · البصمات:{' '}
                    {liveCountsSummary.presenceCount} · الإنجازات: {liveCountsSummary.achievementsCount}
                  </span>
                </div>

                {/* Create Manual Snapshot Form */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder={
                      selectedScope === 'full_system'
                        ? 'عنوان اختياري للنسخة (مثال: قبل تحديث نهاية الشهر)...'
                        : 'عنوان اختياري لنقطة الاستعادة (مثال: بعد رصد إنجازات اليوم)...'
                    }
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                  <button
                    type="button"
                    onClick={handleCreateManualSnapshot}
                    disabled={isSavingSnapshot}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {isSavingSnapshot ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    {isSavingSnapshot ? 'جاري الحفظ...' : 'حفظ نقطة استعادة الآن'}
                  </button>
                </div>
              </div>

              {/* Pre-Restore Confirmation Panel */}
              {pendingRestoreSnapshot && (
                <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/30 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-amber-950 dark:text-amber-200">
                        تأكيد استعادة نقطة الاستعادة: {pendingRestoreSnapshot.label}
                      </h4>
                      <p className="text-[11px] text-amber-900/90 dark:text-amber-300/90 leading-relaxed">
                        سيتم إنشاء نقطة أمان لحالتك الحالية تلقائياً قبل الاسترجاع حتى يمكنك التراجع في أي وقت.
                        {pendingRestoreSnapshot.scope === 'personal'
                          ? ' ستُستعاد بياناتك الشخصية فقط دون التأثير على بيانات الموظفين الآخرين.'
                          : ' ستُستعاد بيانات النظام الكاملة لجميع المستخدمين والسجلات.'}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-amber-800 dark:text-amber-400">
                        {formatTimestampAr(pendingRestoreSnapshot.createdAt)} ·{' '}
                        {formatBytesArabic(pendingRestoreSnapshot.sizeBytes)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingRestoreSnapshot(null)}
                      disabled={isRestoring}
                      className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmRestore}
                      disabled={isRestoring}
                      className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {isRestoring ? 'جاري الاستعادة...' : 'تأكيد الاستعادة الآمنة'}
                    </button>
                  </div>
                </div>
              )}

              {/* Filter Bar */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  {(
                    [
                      { id: 'all', label: 'الكل' },
                      { id: 'auto', label: 'تلقائي' },
                      { id: 'manual', label: 'يدوي وأمان' },
                      { id: 'cloud', label: 'محفوظ بالقاعدة' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSnapshotFilter(item.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        snapshotFilter === item.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void refreshSnapshots()}
                  disabled={isLoadingSnapshots}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isLoadingSnapshots ? 'animate-spin' : ''}`} />
                  تحديث السجل
                </button>
              </div>

              {/* Snapshots List */}
              {isLoadingSnapshots && snapshots.length === 0 ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-20 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/40 animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredSnapshots.length === 0 ? (
                <div className="py-10 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2.5">
                  <div className="w-10 h-10 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                    <History className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    لا توجد نقاط استعادة مطابقة حالياً
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    اضغط على «حفظ نقطة استعادة الآن» لحفظ نسخة فورية في الذاكرة المحلية وقاعدة البيانات السحابية.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {filteredSnapshots.map((snap) => {
                    const isBusy = busySnapshotId === snap.id;
                    const taskTotal =
                      (snap.countsSummary?.tasksCount || 0) +
                      (snap.countsSummary?.teacherTasksCount || 0);
                    return (
                      <div
                        key={snap.id}
                        className="p-3.5 bg-white dark:bg-slate-900 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {snap.label}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {getTriggerLabel(snap.trigger)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              {snap.storageTarget === 'local' ? (
                                <HardDrive className="w-3 h-3 text-slate-400" />
                              ) : (
                                <Cloud className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              )}
                              {getStorageLabel(snap.storageTarget)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatTimestampAr(snap.createdAt)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatBytesArabic(snap.sizeBytes)}
                            </span>
                          </div>

                          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {snap.scope === 'full_system' && `الموظفون: ${snap.countsSummary.usersCount} · `}
                            المهام: {taskTotal} · البصمات: {snap.countsSummary.presenceCount} · الإنجازات:{' '}
                            {snap.countsSummary.achievementsCount}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {snap.storageTarget === 'local' && (
                            <button
                              type="button"
                              onClick={() => void handleSyncToCloudSingle(snap)}
                              disabled={isBusy}
                              className="px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                              title="مزامنة هذه النقطة إلى قاعدة البيانات السحابية"
                            >
                              <Cloud className="w-3.5 h-3.5" />
                              رفع للسحابة
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setPendingRestoreSnapshot(snap)}
                            disabled={isBusy || isRestoring}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            استعادة
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleDownloadSnapshot(snap)}
                            disabled={isBusy}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            title="تنزيل كملف JSON"
                            aria-label="تنزيل"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleDeleteSnapshot(snap)}
                            disabled={isBusy}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-200 dark:hover:border-rose-900 cursor-pointer"
                            title="حذف نقطة الاستعادة"
                            aria-label="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Smart Auto-Save & Cloud Sync Settings */}
          {activeTab === 'autosave' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      تفعيل الحفظ التلقائي الذكي
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      يلتقط التطبيق نسخة تلقائياً عند وجود تعديلات جديدة في المهام أو البصمات أو الإنجازات دون تكرار النسخ المتطابقة.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUpdatePrefs({ autoBackupEnabled: !prefs.autoBackupEnabled })}
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                      prefs.autoBackupEnabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                    aria-pressed={prefs.autoBackupEnabled}
                    aria-label="تفعيل الحفظ التلقائي"
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                        prefs.autoBackupEnabled ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      مزامنة النسخ التلقائية مع القاعدة السحابية
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      حفظ كل نقطة تلقائية في قاعدة البيانات لضمان بقائها عند تسجيل الدخول من أي جهاز آخر.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdatePrefs({ syncAutoSnapshotsToCloud: !prefs.syncAutoSnapshotsToCloud })
                    }
                    className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                      prefs.syncAutoSnapshotsToCloud
                        ? 'bg-emerald-600'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                    aria-pressed={prefs.syncAutoSnapshotsToCloud}
                    aria-label="مزامنة النسخ التلقائية سحابياً"
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                        prefs.syncAutoSnapshotsToCloud ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      فترة الفحص والحفظ التلقائي
                    </label>
                    <select
                      value={prefs.autoBackupIntervalMinutes}
                      onChange={(e) =>
                        handleUpdatePrefs({ autoBackupIntervalMinutes: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    >
                      <option value={2}>كل دقيقتين عند التغيير</option>
                      <option value={5}>كل 5 دقائق عند التغيير</option>
                      <option value={15}>كل 15 دقيقة</option>
                      <option value={60}>كل ساعة</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      الحد الأقصى للنقاط التلقائية المحلية
                    </label>
                    <select
                      value={prefs.maxLocalSnapshots}
                      onChange={(e) =>
                        handleUpdatePrefs({ maxLocalSnapshots: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    >
                      <option value={5}>آخر 5 نقاط تلقائية</option>
                      <option value={10}>آخر 10 نقاط تلقائية</option>
                      <option value={20}>آخر 20 نقطة تلقائية</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                  <p className="font-bold text-slate-900 dark:text-white">
                    سجل المزامنة التلقائية
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {prefs.lastAutoBackupAt
                      ? `آخر حفظ تلقائي: ${formatTimestampAr(prefs.lastAutoBackupAt)}`
                      : 'لم يُنفذ حفظ تلقائي بعد'}
                    {prefs.lastCloudSyncAt &&
                      ` · آخر مزامنة سحابية: ${formatTimestampAr(prefs.lastCloudSyncAt)}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleRunAutoCheckNow()}
                  disabled={isSavingSnapshot}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSavingSnapshot ? 'animate-spin' : ''}`} />
                  فحص ومزامنة التغييرات الآن
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: JSON File Export / Import & Admin Reset */}
          {activeTab === 'files' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {selectedScope === 'full_system'
                      ? 'تصدير ملف النسخة الكاملة للنظام (JSON)'
                      : 'تصدير ملف نسختك الشخصية (JSON)'}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    مناسب لحفظ نسخة خارجية على جهازك أو نقل البيانات بين المتصفحات والأجهزة.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    onClick={handleExportDownload}
                    type="button"
                    className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    تنزيل ملف النسخة الاحتياطية
                  </button>

                  <button
                    onClick={handleCopyJson}
                    type="button"
                    className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'تم نسخ البيانات بنجاح' : 'نسخ محتوى النسخة للحافظة'}
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    استعادة من ملف JSON خارجي
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    يتم إنشاء نقطة أمان تلقائية لحالتك الحالية قبل تطبيق بيانات الملف المستورد.
                  </p>
                </div>

                <label className="w-full py-3 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-emerald-600" />
                  اختيار ملف JSON للاستيراد والاستعادة
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleFileImport}
                    className="hidden"
                  />
                </label>
              </div>

              {canFullSystem && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  {!confirmingReset ? (
                    <div className="flex items-center justify-between">
                      <button
                        onClick={() => setConfirmingReset(true)}
                        type="button"
                        className="text-xs text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1.5 font-semibold cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        استعادة البيانات النموذجية الأولية (خاص بمدير النظام)
                      </button>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 space-y-2.5">
                      <p className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                        هل تؤكد رغبتك كمدير نظام في استعادة البيانات النموذجية الافتراضية؟ سيتم حفظ نقطة أمان مسبقاً.
                      </p>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmingReset(false)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          تراجع
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await createHybridBackupSnapshot(activeUser, {
                              scope: 'full_system',
                              trigger: 'pre_restore',
                              label: 'نقطة أمان قبل إعادة الضبط الافتراضي',
                              syncToCloud: true,
                            });
                            resetToDefaults();
                            onDataChanged();
                            setConfirmingReset(false);
                            onClose();
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                        >
                          تأكيد الاستعادة
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            حماية فورية بنقطة أمان مسبقة عند كل استرجاع
          </span>
          <button
            onClick={onClose}
            type="button"
            className="px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
