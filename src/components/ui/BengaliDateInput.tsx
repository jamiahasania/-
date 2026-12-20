import { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import { formatDateEdit, parseFlexibleDate } from '../../utils/bengali';

interface BengaliDateInputProps {
  value: string;
  onChange: (isoDate: string) => void;
  id?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  onUserCommit?: (isoDate: string) => void;
}

export function BengaliDateInput({
  value,
  onChange,
  id,
  placeholder = 'দিন-মাস-বছর (যেমন ১৫-০৩-২০২৫)',
  className = '',
  disabled = false,
  onUserCommit,
}: BengaliDateInputProps) {
  const [text, setText] = useState(() => formatDateEdit(value));
  const [invalid, setInvalid] = useState(false);
  const nativeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setText(formatDateEdit(value));
    setInvalid(false);
  }, [value]);

  const commitText = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setInvalid(false);
      onChange('');
      return;
    }
    const parsed = parseFlexibleDate(trimmed);
    if (parsed) {
      setInvalid(false);
      setText(formatDateEdit(parsed));
      onChange(parsed);
      onUserCommit?.(parsed);
    } else {
      setInvalid(true);
    }
  };

  const openPicker = () => {
    const el = nativeInputRef.current;
    if (!el || disabled) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
      } catch {
        el.click();
      }
    } else {
      el.click();
    }
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        id={id}
        type="text"
        value={text}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          if (invalid) setInvalid(false);
        }}
        onBlur={(e) => commitText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commitText((e.target as HTMLInputElement).value);
          }
        }}
        className={`w-full h-10 rounded-lg border bg-white pl-3 pr-10 text-sm text-slate-900 tabular-nums transition-colors focus:outline-none focus:ring-2 ${
          invalid
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
            : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100'
        } disabled:bg-slate-50 disabled:text-slate-400`}
      />
      <button
        type="button"
        onClick={openPicker}
        disabled={disabled}
        title="ক্যালেন্ডার থেকে তারিখ বাছাই করুন"
        aria-label="তারিখ নির্বাচন"
        className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer disabled:opacity-40"
      >
        <Calendar className="h-4 w-4" />
      </button>
      <input
        ref={nativeInputRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        onChange={(e) => {
          const picked = e.target.value;
          setInvalid(false);
          setText(formatDateEdit(picked));
          onChange(picked);
          if (picked) onUserCommit?.(picked);
        }}
        className="sr-only pointer-events-none"
      />
    </div>
  );
}
