import { useEffect, useMemo, useState } from 'react';
import { PenLine, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { BENGALI_MONTHS } from '../../constants/institution';
import type { MonthlyRecord } from '../../types/accounting';
import {
  formatDateBn,
  formatTaka,
  numberToBengaliWords,
  toBnDigits,
  toEnDigits,
} from '../../utils/bengali';
import { BengaliDateInput } from '../ui/BengaliDateInput';
import { PageHeader } from '../ui/PageHeader';
import { PaginationBar } from '../ui/PaginationBar';

interface MonthlyViewProps {
  records: MonthlyRecord[];
  incomeSectors: string[];
  expenseSectors: string[];
  lastDate: string;
  canManage?: boolean;
  submitting?: boolean;
  onSave: (record: MonthlyRecord, editIdx: number) => Promise<boolean> | boolean | void;
  onDelete: (idx: number) => void;
}

export function MonthlyView({
  records,
  incomeSectors,
  expenseSectors,
  lastDate,
  canManage = true,
  submitting = false,
  onSave,
  onDelete,
}: MonthlyViewProps) {
  const [editIdx, setEditIdx] = useState(-1);
  const [date, setDate] = useState(lastDate);
  const [monthIdx, setMonthIdx] = useState(new Date().getMonth());
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [type, setType] = useState<'income' | 'expense'>('income');
  const [sector, setSector] = useState('');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const availableSectors = type === 'income' ? incomeSectors : expenseSectors;

  useEffect(() => {
    if (sector && !availableSectors.includes(sector)) {
      setSector('');
    }
  }, [type, availableSectors, sector]);

  const resetForm = (nextDate = lastDate) => {
    setEditIdx(-1);
    setDate(nextDate);
    setMonthIdx(new Date().getMonth());
    setYear(String(new Date().getFullYear()));
    setType('income');
    setSector('');
    setTitle('');
    setAmount('');
  };

  const handleEdit = (origIdx: number) => {
    const rec = records[origIdx];
    if (!rec) return;
    setEditIdx(origIdx);
    setDate(rec.date || lastDate);
    const parts = (rec.monthYear || '').split(' ');
    const mPos = BENGALI_MONTHS.indexOf(parts[0]);
    if (mPos >= 0) setMonthIdx(mPos);
    if (parts[1]) setYear(toEnDigits(parts[1]));
    setType(rec.type);
    setSector(rec.sector || '');
    setTitle(rec.title || '');
    setAmount(String(rec.amount || ''));
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !canManage) return;
    setFeedback(null);

    const amtNum = Number(toEnDigits(amount));
    const yrClean = toEnDigits(year).trim();
    if (!date) return setFeedback({ ok: false, text: 'সঠিক তারিখ নির্বাচন করুন।' });
    if (!yrClean || yrClean.length !== 4) {
      return setFeedback({ ok: false, text: 'সঠিক ৪ অঙ্কের বছর লিখুন।' });
    }
    if (!sector) return setFeedback({ ok: false, text: 'খাত নির্বাচন করুন।' });
    if (!title.trim()) return setFeedback({ ok: false, text: 'শিরোনাম / বিবরণ লিখুন।' });
    if (!Number.isFinite(amtNum) || amtNum <= 0) {
      return setFeedback({ ok: false, text: 'সঠিক টাকার পরিমাণ লিখুন।' });
    }

    const record: MonthlyRecord = {
      id: editIdx >= 0 ? records[editIdx]?.id : undefined,
      clientTxId: editIdx >= 0 ? records[editIdx]?.clientTxId : undefined,
      date,
      monthYear: `${BENGALI_MONTHS[monthIdx]} ${yrClean}`,
      type,
      sector,
      title: title.trim(),
      amount: amtNum,
    };

    const wasEditing = editIdx >= 0;
    const saved = await Promise.resolve(onSave(record, editIdx));
    if (saved === false) {
      return setFeedback({ ok: false, text: 'মাসিক হিসাব সংরক্ষণ করা যায়নি।' });
    }
    resetForm(date);
    setFeedback({
      ok: true,
      text: wasEditing
        ? 'মাসিক হিসাব সফলভাবে আপডেট হয়েছে।'
        : 'মাসিক হিসাব সফলভাবে সংরক্ষণ হয়েছে।',
    });
  };

  const totals = useMemo(() => {
    const inc = records
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const exp = records
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    return { inc, exp, net: inc - exp };
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        if (q) {
          const hay = [item.date, item.monthYear, item.sector, item.title]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .reverse();
  }, [records, search, typeFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, typeFilter]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'হিসাব পরিচালনা', 'মাসিক হিসাব']}
        title="মাসিক ও প্রারম্ভিক হিসাব"
        subtitle="পূর্ববর্তী বছরের জের, মাসভিত্তিক সমন্বিত আয়-ব্যয় এবং বিশেষ এন্ট্রি (মূল ড্যাশবোর্ডে যুক্ত হয়)"
      />

      {/* Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">মাসিক / প্রারম্ভিক আয়</div>
          <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
            {formatTaka(totals.inc)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">মাসিক / সমন্বিত ব্যয়</div>
          <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
            {formatTaka(totals.exp)}
          </div>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
          <div className="text-xs font-medium text-blue-900">মাসিক নিট জের</div>
          <div className="mt-1 text-xl font-bold text-blue-900 tabular-nums">
            {formatTaka(totals.net)}
          </div>
        </div>
      </div>

      {/* Entry Form */}
      {canManage && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            {editIdx >= 0 ? 'মাসিক হিসাব সম্পাদনা' : 'নতুন মাসিক / প্রারম্ভিক এন্ট্রি'}
          </h2>
          {editIdx >= 0 && (
            <button
              type="button"
              onClick={() => resetForm(lastDate)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>বাতিল</span>
            </button>
          )}
        </div>

        {feedback && (
          <div
            className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${
              feedback.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">তারিখ</label>
            <BengaliDateInput value={date} onChange={setDate} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              মাস ও সন
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={monthIdx}
                onChange={(e) => setMonthIdx(Number(e.target.value))}
                className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {BENGALI_MONTHS.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="২০২৬"
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">ধরন</label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 border border-slate-200 h-10">
              <button
                type="button"
                onClick={() => setType('income')}
                className={`rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  type === 'income'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                আয় / জের
              </button>
              <button
                type="button"
                onClick={() => setType('expense')}
                className={`rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  type === 'expense'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                ব্যয়
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">খাত</label>
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="">-- খাত নির্বাচন করুন --</option>
              {availableSectors.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              বিবরণ / শিরোনাম
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: গত বছরের প্রারম্ভিক জের"
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              টাকার পরিমাণ (৳)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="যেমন: ১২৫০০০"
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="text-xs text-slate-600">
            {Number(toEnDigits(amount)) > 0 && (
              <>কথায়: {numberToBengaliWords(Number(toEnDigits(amount)))}</>
            )}
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>
              {submitting ? 'সংরক্ষণ হচ্ছে...' : editIdx >= 0 ? 'আপডেট করুন' : 'সংরক্ষণ করুন'}
            </span>
          </button>
        </div>
      </form>
      )}

      {/* Filter & List */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="মাস, খাত বা শিরোনাম খুঁজুন..."
              className="w-full h-9 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 self-start sm:self-auto">
            {(['all', 'income', 'expense'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`h-7 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  typeFilter === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'all' ? 'সকল' : t === 'income' ? 'আয়' : 'ব্যয়'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3 text-left">তারিখ</th>
                <th className="px-4 py-3 text-left">মাস ও সন</th>
                <th className="px-4 py-3 text-center">ধরন</th>
                <th className="px-4 py-3 text-left">খাত</th>
                <th className="px-4 py-3 text-left">বিবরণ / শিরোনাম</th>
                <th className="px-4 py-3 text-right">পরিমাণ (৳)</th>
                {canManage && <th className="px-4 py-3 text-center">কার্যক্রম</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    কোনো মাসিক বা প্রারম্ভিক হিসাব পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                pagedRows.map(({ item, origIdx }) => (
                  <tr key={origIdx} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateBn(item.date)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-800 whitespace-nowrap">
                      {toBnDigits(item.monthYear)}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-center font-semibold text-xs whitespace-nowrap ${
                        item.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {item.type === 'income' ? 'আয়' : 'ব্যয়'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800 whitespace-nowrap">
                      {item.sector}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 max-w-[240px] truncate">
                      {item.title}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                        item.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatTaka(item.amount)}
                    </td>
                    {canManage && (
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            title="সম্পাদনা"
                            onClick={() => handleEdit(origIdx)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                          >
                            <PenLine className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="মুছে ফেলুন"
                            onClick={() => onDelete(origIdx)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          currentPage={page}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>
    </div>
  );
}
