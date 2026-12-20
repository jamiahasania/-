import { useEffect, useState } from 'react';
import type { PromptDialogState } from '../../types/accounting';

interface PromptModalProps {
  state: PromptDialogState;
  onClose: () => void;
}

export function PromptModal({ state, onClose }: PromptModalProps) {
  const [value, setValue] = useState(state.initialValue);

  useEffect(() => {
    if (state.open) {
      setValue(state.initialValue);
    }
  }, [state.open, state.initialValue]);

  if (!state.open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = value.trim();
          if (!trimmed) return;
          state.onSubmit(trimmed);
          onClose();
        }}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <h3 className="text-base font-bold text-slate-900">{state.title}</h3>
        <div className="mt-4">
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            {state.label}
          </label>
          <input
            type="text"
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            বাতিল
          </button>
          <button
            type="submit"
            className="h-10 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {state.confirmLabel || 'সংরক্ষণ করুন'}
          </button>
        </div>
      </form>
    </div>
  );
}
