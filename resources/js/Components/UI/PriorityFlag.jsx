import { IconFlag } from '../Icons';

export const PRIORITY_CONFIG = {
  urgent: {
    label: 'Urgent',
    color: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
  high: {
    label: 'High',
    color: 'text-amber-500 dark:text-amber-400',
    bg: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  normal: {
    label: 'Normal',
    color: 'text-indigo-500 dark:text-indigo-400',
    bg: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  },
  low: {
    label: 'Low',
    color: 'text-slate-400 dark:text-slate-500',
    bg: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  },
};

export default function PriorityFlag({ priority = 'normal', showLabel = true, compact = false }) {
  const cfg = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.normal;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${cfg.bg} ${
        compact ? 'px-1.5 py-0.5 text-[11px]' : ''
      }`}
    >
      <IconFlag className={`h-3 w-3 ${cfg.color}`} />
      {showLabel && <span>{cfg.label}</span>}
    </span>
  );
}
