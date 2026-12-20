import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastMessage } from '../../types/accounting';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (!toasts.length) return null;

  return (
    <div className="no-print fixed bottom-20 lg:bottom-5 right-4 lg:right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
      {toasts.map((t) => {
        const isError = t.tone === 'error';
        const isInfo = t.tone === 'info';
        return (
          <div
            key={t.id}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 shadow-lg bg-white transition-all ${
              isError
                ? 'border-rose-200 text-rose-900'
                : isInfo
                  ? 'border-slate-200 text-slate-900'
                  : 'border-emerald-200 text-emerald-950'
            }`}
          >
            {isError ? (
              <XCircle className="h-4.5 w-4.5 shrink-0 text-rose-600" />
            ) : isInfo ? (
              <Info className="h-4.5 w-4.5 shrink-0 text-slate-600" />
            ) : (
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-700" />
            )}
            <p className="flex-1 text-sm font-medium leading-snug">{t.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="বন্ধ করুন"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
