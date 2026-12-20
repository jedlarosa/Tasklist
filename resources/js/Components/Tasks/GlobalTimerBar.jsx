import { useEffect } from 'react';
import { Link, router } from '@inertiajs/react';
import { formatHMS, useTimeTracker } from '../../lib/TimeTrackerContext';
import { IconClock } from '../Icons';

export default function GlobalTimerBar() {
  const {
    activeTimer,
    elapsedSeconds,
    captureEnabled,
    captureStatus,
    snapshotDue,
    lastScreenshotAt,
    nextCaptureInSeconds,
    busy,
    hasElectronDesktop,
    refreshActiveTimer,
    captureNow,
    stopTimer,
  } = useTimeTracker();

  useEffect(() => {
    void refreshActiveTimer();
  }, [refreshActiveTimer]);

  if (!activeTimer?.is_running) return null;

  return (
    <div
      className={`border-b px-4 py-2 transition ${
        snapshotDue
          ? 'border-amber-300 bg-gradient-to-r from-amber-50 via-white to-amber-50/70 dark:border-amber-500/40 dark:from-amber-950/40 dark:via-[#111625] dark:to-amber-950/20'
          : 'border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-emerald-50/60 dark:border-indigo-500/30 dark:from-indigo-950/50 dark:via-[#111625] dark:to-emerald-950/30'
      }`}
    >
      <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-600" />
          </span>

          <span className="font-mono text-sm font-bold text-[#5b4ee4] dark:text-indigo-300">
            {formatHMS(elapsedSeconds)}
          </span>

          <Link
            href="/tasks"
            className="truncate font-semibold text-slate-900 hover:text-[#5b4ee4] dark:text-white dark:hover:text-indigo-300"
          >
            {activeTimer.task?.title || `Task #${activeTimer.task_id}`}
          </Link>

          {activeTimer.task?.project && (
            <span className="hidden rounded-md bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600 sm:inline-block dark:bg-white/[0.06] dark:text-slate-300">
              {activeTimer.task.project.name}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {snapshotDue && !hasElectronDesktop ? (
            <span className="inline-flex animate-pulse items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              Work Snapshot Due
            </span>
          ) : lastScreenshotAt ? (
            <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 sm:inline-flex dark:bg-emerald-500/15 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Last Snapshot{' '}
              {new Date(lastScreenshotAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              {nextCaptureInSeconds > 0 && (
                <span className="text-[10px] opacity-80">
                  ({hasElectronDesktop ? 'Auto' : 'Due'} in {formatHMS(nextCaptureInSeconds).slice(3)})
                </span>
              )}
            </span>
          ) : captureEnabled && captureStatus !== 'unsupported' ? (
            <span className="hidden items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-flex dark:bg-white/[0.06] dark:text-slate-300">
              {hasElectronDesktop ? 'Auto desktop snapshots active' : 'One-shot snapshots (no video stream)'}
            </span>
          ) : null}

          <button
            type="button"
            disabled={busy}
            onClick={() => void captureNow()}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              snapshotDue
                ? 'bg-amber-500 text-white hover:bg-amber-600'
                : 'border border-indigo-200 bg-white text-[#5b4ee4] hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-white/[0.04] dark:text-indigo-300'
            }`}
            title="Take a single static desktop snapshot (no continuous video recording)"
          >
            <IconClock className="h-3 w-3" /> {snapshotDue ? 'Take Snapshot Now' : 'Snap Desktop'}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void stopTimer().then(() => router.reload({ preserveScroll: true, preserveState: true }))
            }
            className="rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            Stop &amp; Save
          </button>
        </div>
      </div>
    </div>
  );
}
