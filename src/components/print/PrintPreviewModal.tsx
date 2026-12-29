import { Printer, X } from 'lucide-react';
import type { InstitutionSettings, PrintOptions, PrintSpec } from '../../types/accounting';
import { A4PrintSheets } from './A4PrintSheets';
import { PrintOptionsBar } from './PrintOptionsBar';

interface PrintPreviewModalProps {
  spec: PrintSpec | null;
  options: PrintOptions;
  settings?: InstitutionSettings;
  onOptionsChange: (next: PrintOptions) => void;
  onClose: () => void;
  onPrint: () => void;
}

export function PrintPreviewModal({
  spec,
  options,
  settings,
  onOptionsChange,
  onClose,
  onPrint,
}: PrintPreviewModalProps) {
  if (!spec) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex flex-col bg-slate-900/75 backdrop-blur-[2px]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-slate-900 px-4 sm:px-6 py-3 text-white">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-sm sm:text-base font-bold whitespace-nowrap">
            A4 প্রিন্ট প্রিভিউ ও PDF রপ্তানি
          </span>
          <span className="hidden md:inline text-xs text-slate-400 truncate">
            প্রিন্ট বা PDF সংরক্ষণের আগে নিচের অপশন থেকে প্রিভিউ সাজিয়ে নিন
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-600 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4" />
            <span>A4 প্রিন্ট / PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            title="বন্ধ করুন"
            aria-label="বন্ধ করুন"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="border-b border-slate-200 bg-white px-4 sm:px-6 py-2.5">
        <PrintOptionsBar options={options} onChange={onOptionsChange} compact />
      </div>

      <div className="flex-1 overflow-auto p-4 sm:p-6">
        <div className="flex flex-col items-center gap-6">
          <div className="space-y-6 [&>.a4-sheet]:shadow-2xl [&>.a4-sheet]:rounded-sm">
            <A4PrintSheets spec={spec} options={options} settings={settings} />
          </div>
        </div>
      </div>
    </div>
  );
}
