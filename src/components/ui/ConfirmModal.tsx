import { AlertTriangle } from 'lucide-react';
import type { ConfirmDialogState } from '../../types/accounting';

interface ConfirmModalProps {
  state: ConfirmDialogState;
  onClose: () => void;
}

export function ConfirmModal({ state, onClose }: ConfirmModalProps) {
  if (!state.open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
              state.danger ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-800'
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-slate-900">{state.title}</h3>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{state.message}</p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            বাতিল করুন
          </button>
          <button
            type="button"
            onClick={() => {
              state.onConfirm();
              onClose();
            }}
            className={`h-10 rounded-lg px-4 text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              state.danger
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-emerald-800 hover:bg-emerald-900'
            }`}
          >
            {state.confirmLabel || 'নিশ্চিত করুন'}
          </button>
        </div>
      </div>
    </div>
  );
}
