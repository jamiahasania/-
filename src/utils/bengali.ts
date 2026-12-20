import { DEFAULT_CONSTRUCTION_SECTORS } from '../constants/institution';
import type { ConstructionRecord } from '../types/accounting';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnDigits(value: string | number | null | undefined): string {
  if (value == null) return '';
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function toEnDigits(value: string | number | null | undefined): string {
  return String(value ?? '').replace(/[০-৯]/g, (d) => {
    const idx = BN_DIGITS.indexOf(d);
    return idx >= 0 ? String(idx) : d;
  });
}

export function formatTaka(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  const sign = num < 0 ? '-' : '';
  const formatted = Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}৳ ${toBnDigits(formatted)}`;
}

export function formatTakaCompact(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}৳ ${toBnDigits((abs / 1e7).toFixed(2))} কোটি`;
  if (abs >= 1e5) return `${sign}৳ ${toBnDigits((abs / 1e5).toFixed(2))} লাখ`;
  if (abs >= 1e3) return `${sign}৳ ${toBnDigits((abs / 1e3).toFixed(1))} হা.`;
  return `${sign}৳ ${toBnDigits(Math.round(abs))}`;
}

export function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

export function offsetDateIso(daysOffset: number): string {
  const now = new Date();
  now.setDate(now.getDate() + daysOffset);
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

export function getMonthBounds(year: number, month1To12: number): { start: string; end: string } {
  const m = String(month1To12).padStart(2, '0');
  const lastDay = new Date(year, month1To12, 0).getDate();
  return {
    start: `${year}-${m}-01`,
    end: `${year}-${m}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function isValidCalendarDate(y: number, m: number, d: number): boolean {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function parseFlexibleDate(input: string): string {
  const clean = toEnDigits(input).trim();
  if (!clean) return '';

  let match = clean.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (match) {
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    return isValidCalendarDate(y, m, d)
      ? `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      : '';
  }

  match = clean.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (match) {
    const d = Number(match[1]);
    const m = Number(match[2]);
    const y = Number(match[3]);
    return isValidCalendarDate(y, m, d)
      ? `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      : '';
  }

  return '';
}

export function formatDateBn(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return toBnDigits(isoDate);
  return toBnDigits(`${parts[2]}-${parts[1]}-${parts[0]}`);
}

export function formatDateEdit(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export function formatTimeBn(date: Date = new Date()): string {
  let hours = date.getHours();
  const period = hours >= 12 ? 'অপরাহ্ন' : 'পূর্বাহ্ন';
  hours = hours % 12 || 12;
  const clock = `${String(hours).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
  return `${toBnDigits(clock)} ${period}`;
}

const BN_NUM_WORDS = [
  '', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়', 'দশ',
  'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোল', 'সতেরো', 'আঠারো', 'উনিশ', 'বিশ',
  'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ', 'ত্রিশ',
  'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ', 'চল্লিশ',
  'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ', 'পঞ্চাশ',
  'একান্ন', 'বায়ান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট', 'ষাট',
  'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর', 'সত্তর',
  'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি', 'আশি',
  'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'ঊননব্বই', 'নব্বই',
  'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই',
];

export function numberToBengaliWords(amount: number): string {
  const isNegative = amount < 0;
  const intVal = Math.floor(Math.abs(Number(amount) || 0));
  if (!intVal) return 'শূন্য টাকা মাত্র';

  const convert = (n: number): string => {
    let out = '';
    if (n >= 1e7) {
      out += `${convert(Math.floor(n / 1e7))} কোটি `;
      n %= 1e7;
    }
    if (n >= 1e5) {
      out += `${convert(Math.floor(n / 1e5))} লাখ `;
      n %= 1e5;
    }
    if (n >= 1e3) {
      out += `${convert(Math.floor(n / 1e3))} হাজার `;
      n %= 1e3;
    }
    if (n >= 100) {
      out += `${BN_NUM_WORDS[Math.floor(n / 100)]} শত `;
      n %= 100;
    }
    if (n > 0) {
      out += `${BN_NUM_WORDS[n]} `;
    }
    return out.trim();
  };

  return `${isNegative ? 'ঘাটতি ' : ''}${convert(intVal)} টাকা মাত্র`;
}

export function exportCsv(
  filename: string,
  headers: (string | number)[],
  rows: (string | number)[][],
): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseConstructionBackup(raw: unknown): {
  records: ConstructionRecord[];
  sectors: string[];
} {
  if (!raw || typeof raw !== 'object') {
    throw new Error('ব্যাকআপ ফাইলটি সঠিক নয়।');
  }
  const obj = raw as Record<string, unknown>;
  let arr: unknown[] = [];

  if (Array.isArray(obj.constructionData)) arr = obj.constructionData;
  else if (Array.isArray(obj.trans)) arr = obj.trans;
  else if (Array.isArray(obj.transactions)) arr = obj.transactions;
  else throw new Error('নির্মাণ হিসাবের বৈধ ডাটা পাওয়া যায়নি।');

  const records: ConstructionRecord[] = arr
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const rawType = String(item.type ?? 'expense').toLowerCase();
      const type: 'income' | 'expense' =
        rawType === 'income' || rawType === 'in' || rawType === 'আয়' ? 'income' : 'expense';
      return {
        date: String(item.date || todayIso()).slice(0, 10),
        type,
        sector: String(item.sector || item.cat || item.category || 'অন্যান্য').trim() || 'অন্যান্য',
        person: String(item.person || item.name || '-').trim() || '-',
        amount: Number(item.amount || 0),
        note: String(item.note || item.desc || item.description || '-').trim() || '-',
      };
    })
    .filter((r) => Number.isFinite(r.amount) && r.amount > 0);

  const sectorSet = new Set<string>(DEFAULT_CONSTRUCTION_SECTORS);
  if (Array.isArray(obj.constructionSectors)) {
    obj.constructionSectors.forEach((s) => {
      if (typeof s === 'string' && s.trim()) sectorSet.add(s.trim());
    });
  }
  if (Array.isArray(obj.cats)) {
    obj.cats.forEach((s) => {
      if (typeof s === 'string' && s.trim()) sectorSet.add(s.trim());
    });
  }
  records.forEach((r) => sectorSet.add(r.sector));

  return { records, sectors: Array.from(sectorSet) };
}
