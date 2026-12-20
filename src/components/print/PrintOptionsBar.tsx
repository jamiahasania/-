import { SlidersHorizontal } from 'lucide-react';
import type { PrintOptions } from '../../types/accounting';
import { toBnDigits } from '../../utils/bengali';

interface PrintOptionsBarProps {
  options: PrintOptions;
  onChange: (next: PrintOptions) => void;
  compact?: boolean;
}

export function PrintOptionsBar({ options, onChange, compact = false }: PrintOptionsBarProps) {
  const toggleKey = (key: 'showBismillah' | 'showWatermark' | 'showWords') => {
    onChange({ ...options, [key]: !options[key] });
  };

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${compact ? 'text-xs' : 'text-xs sm:text-sm'}`}
    >
      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 mr-1 whitespace-nowrap shrink-0">
        <SlidersHorizontal className="h-3.5 w-3.5 text-blue-700" />
        <span>প্রিন্ট সেটিংস:</span>
      </span>

      <button
        type="button"
        onClick={() => toggleKey('showBismillah')}
        className={`h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          options.showBismillah
            ? 'border-blue-600 bg-blue-50 text-blue-800'
            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
        }`}
      >
        বিসমিল্লাহ {options.showBismillah ? '✓' : ''}
      </button>

      <button
        type="button"
        onClick={() => toggleKey('showWatermark')}
        className={`h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          options.showWatermark
            ? 'border-blue-600 bg-blue-50 text-blue-800'
            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
        }`}
      >
        জলছাপ {options.showWatermark ? '✓' : ''}
      </button>

      <button
        type="button"
        onClick={() => toggleKey('showWords')}
        className={`h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          options.showWords
            ? 'border-blue-600 bg-blue-50 text-blue-800'
            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
        }`}
      >
        কথায় টাকা {options.showWords ? '✓' : ''}
      </button>

      <button
        type="button"
        onClick={() =>
          onChange({
            ...options,
            signatureCount: options.signatureCount === 3 ? 2 : 3,
          })
        }
        className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        স্বাক্ষর: {toBnDigits(options.signatureCount)} জন
      </button>
    </div>
  );
}
