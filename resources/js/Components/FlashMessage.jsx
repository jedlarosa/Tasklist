import { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { IconClose } from './Icons';

export default function FlashMessage({ message }) {
  const { flash } = usePage().props;
  const successMsg = message || flash?.success;
  const errorMsg = flash?.error;

  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(false);
  }, [successMsg, errorMsg]);

  if (dismissed || (!successMsg && !errorMsg)) {
    return null;
  }

  return (
    <div className="space-y-2">
      {successMsg && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-sm font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setDismissed(true)} className="ml-3 opacity-60 hover:opacity-100">
            <IconClose className="h-4 w-4" />
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-2.5 text-sm font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setDismissed(true)} className="ml-3 opacity-60 hover:opacity-100">
            <IconClose className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
