/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { isDynamicImportFetchError, purgeStaleAppCaches } from '../utils/lazyWithRetry.ts';

interface ChunkErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
  isRefreshing: boolean;
  errorDetail: string;
}

function formatErrorDetail(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`.slice(0, 220);
  }
  return String(error || '').slice(0, 220);
}

async function hardResetCachesAndReload(): Promise<void> {
  await purgeStaleAppCaches();
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
  } catch {
    // Ignore SW unregister errors
  }
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('_r', String(Date.now()));
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}

export class ChunkErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ChunkErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      isChunkError: false,
      isRefreshing: false,
      errorDetail: '',
    };
  }

  static getDerivedStateFromError(error: unknown): Partial<ChunkErrorBoundaryState> {
    return {
      hasError: true,
      isChunkError: isDynamicImportFetchError(error),
      isRefreshing: false,
      errorDetail: formatErrorDetail(error),
    };
  }

  componentDidCatch(error: unknown) {
    console.error('[AppErrorBoundary]', error);
  }

  private handleReload = async () => {
    this.setState({ isRefreshing: true });
    await hardResetCachesAndReload();
  };

  private handleRetry = () => {
    this.setState({
      hasError: false,
      isChunkError: false,
      isRefreshing: false,
      errorDetail: '',
    });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4"
      >
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {this.state.isChunkError
                ? 'تم تحديث ملفات التطبيق'
                : 'حدث خطأ مؤقت أثناء تحميل الصفحة'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {this.state.isChunkError
                ? 'تعذّر تحميل إحدى وحدات الصفحة بسبب تحديث التطبيق أو انقطاع لحظي في الاتصال. اضغط «تحديث الصفحة» لتفريغ الكاش والمتابعة فوراً.'
                : 'يرجى إعادة المحاولة أو تحديث الصفحة لاستكمال العمل.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              disabled={this.state.isRefreshing}
              onClick={() => void this.handleReload()}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${this.state.isRefreshing ? 'animate-spin' : ''}`}
              />
              <span>{this.state.isRefreshing ? 'جاري التحديث...' : 'تحديث الصفحة'}</span>
            </button>
            <button
              type="button"
              onClick={this.handleRetry}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
          {this.state.errorDetail && (
            <details className="text-right pt-2 border-t border-slate-100 dark:border-slate-800">
              <summary className="text-[11px] text-slate-400 cursor-pointer select-none">
                التفاصيل الفنية للخطأ
              </summary>
              <p
                dir="ltr"
                className="mt-1.5 text-[10.5px] font-mono text-left text-slate-500 dark:text-slate-400 break-words bg-slate-50 dark:bg-slate-950 p-2 rounded-lg"
              >
                {this.state.errorDetail}
              </p>
            </details>
          )}
        </div>
      </div>
    );
  }
}

interface TabErrorBoundaryProps {
  children: React.ReactNode;
  tabLabel: string;
  resetKey?: string;
}

export class TabErrorBoundary extends React.Component<
  TabErrorBoundaryProps,
  ChunkErrorBoundaryState
> {
  constructor(props: TabErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      isChunkError: false,
      isRefreshing: false,
      errorDetail: '',
    };
  }

  static getDerivedStateFromError(error: unknown): Partial<ChunkErrorBoundaryState> {
    return {
      hasError: true,
      isChunkError: isDynamicImportFetchError(error),
      isRefreshing: false,
      errorDetail: formatErrorDetail(error),
    };
  }

  componentDidUpdate(prevProps: TabErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({
        hasError: false,
        isChunkError: false,
        isRefreshing: false,
        errorDetail: '',
      });
    }
  }

  componentDidCatch(error: unknown) {
    console.error(`[TabErrorBoundary:${this.props.tabLabel}]`, error);
  }

  private handleReload = async () => {
    this.setState({ isRefreshing: true });
    await hardResetCachesAndReload();
  };

  private handleRetry = () => {
    this.setState({
      hasError: false,
      isChunkError: false,
      isRefreshing: false,
      errorDetail: '',
    });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-4 my-4">
        <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            تعذّر فتح قسم «{this.props.tabLabel}» مؤقتاً
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {this.state.isChunkError
              ? 'يبدو أن هناك تحديثاً جديداً للتطبيق في المتصفح. اضغط «تحديث التطبيق» لتفريغ الذاكرة المؤقتة وفتح القسم فوراً.'
              : 'حدث خطأ غير متوقع أثناء عرض هذا القسم. يمكنك إعادة المحاولة أو تحديث التطبيق.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            disabled={this.state.isRefreshing}
            onClick={() => void this.handleReload()}
            className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${this.state.isRefreshing ? 'animate-spin' : ''}`}
            />
            <span>{this.state.isRefreshing ? 'جاري التحديث...' : 'تحديث التطبيق'}</span>
          </button>
          <button
            type="button"
            onClick={this.handleRetry}
            className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
        {this.state.errorDetail && (
          <details className="max-w-md mx-auto text-right pt-2 border-t border-slate-100 dark:border-slate-800">
            <summary className="text-[11px] text-slate-400 cursor-pointer select-none">
              التفاصيل الفنية للخطأ
            </summary>
            <p
              dir="ltr"
              className="mt-1.5 text-[10.5px] font-mono text-left text-slate-500 dark:text-slate-400 break-words bg-slate-50 dark:bg-slate-950 p-2 rounded-lg"
            >
              {this.state.errorDetail}
            </p>
          </details>
        )}
      </div>
    );
  }
}
