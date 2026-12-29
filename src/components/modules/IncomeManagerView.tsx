import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  ListChecks,
  PenLine,
  Plus,
  Printer,
  ReceiptText,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { IncomeRecord, PrintSpec } from '../../types/accounting';
import {
  exportCsv,
  formatDateBn,
  formatTaka,
  numberToBengaliWords,
  toBnDigits,
  toEnDigits,
} from '../../utils/bengali';
import { BengaliDateInput } from '../ui/BengaliDateInput';
import { PageHeader } from '../ui/PageHeader';
import { PaginationBar } from '../ui/PaginationBar';

interface IncomeManagerViewProps {
  records: IncomeRecord[];
  sectors: string[];
  lastDate: string;
  editIndex: number;
  initialTab?: 'list' | 'entry';
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canViewReports?: boolean;
  submitting?: boolean;
  onSetEditIndex: (idx: number) => void;
  onSave: (record: IncomeRecord, editIdx: number) => Promise<boolean> | boolean | void;
  onDelete: (idx: number) => void;
  onPrintReport: (spec: PrintSpec) => void;
}

export function IncomeManagerView({
  records,
  sectors,
  lastDate,
  editIndex,
  initialTab = 'list',
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canViewReports = true,
  submitting = false,
  onSetEditIndex,
  onSave,
  onDelete,
  onPrintReport,
}: IncomeManagerViewProps) {
  const [subTab, setSubTab] = useState<'list' | 'entry'>(
    editIndex >= 0 && canEdit ? 'entry' : initialTab === 'entry' && canCreate ? 'entry' : 'list',
  );

  // Entry form state
  const [date, setDate] = useState(lastDate);
  const [bookNo, setBookNo] = useState('');
  const [receiptStart, setReceiptStart] = useState('');
  const [receiptEnd, setReceiptEnd] = useState('');
  const [sector, setSector] = useState('');
  const [donor, setDonor] = useState('');
  const [amount, setAmount] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // List filter state
  const [search, setSearch] = useState('');
  const [sectorFilter, setSectorFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  useEffect(() => {
    if (editIndex >= 0 && canEdit) setSubTab('entry');
    else if (initialTab === 'entry' && canCreate) setSubTab('entry');
    else setSubTab('list');
  }, [initialTab, editIndex, canCreate, canEdit]);

  useEffect(() => {
    if (editIndex >= 0 && records[editIndex]) {
      const rec = records[editIndex];
      const rangeParts = (rec.receiptRange || '').split('-').map((s) => s.trim());
      setDate(rec.date || lastDate);
      setBookNo(rec.bookNo || '');
      setReceiptStart(rangeParts[0] || '');
      setReceiptEnd(rangeParts[1] || rangeParts[0] || '');
      setSector(rec.sector || '');
      setDonor(rec.donor === '-' ? '' : rec.donor || '');
      setAmount(String(rec.amount || ''));
      setSubTab('entry');
      setFeedback(null);
    } else if (editIndex === -1) {
      setDate(lastDate);
    }
  }, [editIndex, records, lastDate]);

  const resetForm = (nextDate = lastDate) => {
    onSetEditIndex(-1);
    setDate(nextDate);
    setBookNo('');
    setReceiptStart('');
    setReceiptEnd('');
    setSector('');
    setDonor('');
    setAmount('');
  };

  const dailySummary = useMemo(() => {
    const items = records.filter((r) => r.date === date);
    const total = items.reduce((s, r) => s + Number(r.amount || 0), 0);
    return { items, total };
  }, [records, date]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);

    if (editIndex >= 0 && !canEdit) {
      return setFeedback({ ok: false, text: 'আপনার আয় সম্পাদনা করার অনুমতি নেই।' });
    }
    if (editIndex < 0 && !canCreate) {
      return setFeedback({ ok: false, text: 'আপনার নতুন আয় যুক্ত করার অনুমতি নেই।' });
    }

    const startNum = Number(toEnDigits(receiptStart));
    const endNum = Number(toEnDigits(receiptEnd || receiptStart));
    const amtNum = Number(toEnDigits(amount));

    if (!date) {
      return setFeedback({ ok: false, text: 'সঠিক তারিখ নির্বাচন করুন।' });
    }
    if (!bookNo.trim()) {
      return setFeedback({ ok: false, text: 'রশিদ বই নম্বর লিখুন।' });
    }
    if (!receiptStart.trim() || Number.isNaN(startNum) || Number.isNaN(endNum)) {
      return setFeedback({ ok: false, text: 'সঠিক রশিদ নম্বর লিখুন।' });
    }
    if (startNum > endNum) {
      return setFeedback({
        ok: false,
        text: 'শুরুর রশিদ নম্বর শেষ রশিদ নম্বরের চেয়ে বড় হতে পারবে না।',
      });
    }
    if (!sector) {
      return setFeedback({ ok: false, text: 'আয়ের খাত নির্বাচন করুন।' });
    }
    if (!Number.isFinite(amtNum) || amtNum <= 0) {
      return setFeedback({ ok: false, text: 'সঠিক টাকার পরিমাণ লিখুন।' });
    }

    const receiptRange = `${receiptStart.trim()} - ${(receiptEnd || receiptStart).trim()}`;
    const isDuplicate = records.some(
      (r, idx) =>
        idx !== editIndex &&
        r.date === date &&
        r.bookNo.trim() === bookNo.trim() &&
        r.receiptRange === receiptRange,
    );
    if (isDuplicate) {
      return setFeedback({
        ok: false,
        text: 'একই তারিখ, বই নম্বর এবং রশিদ নম্বরের এন্ট্রি ইতিমধ্যে সংরক্ষিত আছে।',
      });
    }

    const record: IncomeRecord = {
      id: editIndex >= 0 ? records[editIndex]?.id : undefined,
      clientTxId: editIndex >= 0 ? records[editIndex]?.clientTxId : undefined,
      date,
      bookNo: bookNo.trim(),
      receiptRange,
      sector,
      donor: donor.trim() || '-',
      amount: amtNum,
    };

    const wasEditing = editIndex >= 0;
    const saved = await Promise.resolve(onSave(record, editIndex));
    if (saved === false) {
      return setFeedback({
        ok: false,
        text: 'সংরক্ষণ করা যায়নি। অনুগ্রহ করে তথ্য বা সংযোগ যাচাই করুন।',
      });
    }
    resetForm(date);
    setFeedback({
      ok: true,
      text: wasEditing ? 'আয়ের রেকর্ড সফলভাবে আপডেট হয়েছে।' : 'নতুন আয় সফলভাবে সংরক্ষণ হয়েছে।',
    });
  };

  // Filtered records (preserve original index for Edit/Delete!)
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => {
        if (sectorFilter !== 'all' && item.sector !== sectorFilter) return false;
        if (startDate && item.date < startDate) return false;
        if (endDate && item.date > endDate) return false;
        if (q) {
          const hay = [item.date, item.bookNo, item.receiptRange, item.sector, item.donor]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .reverse();
  }, [records, search, sectorFilter, startDate, endDate]);

  useEffect(() => {
    setPage(1);
  }, [search, sectorFilter, startDate, endDate]);

  const filteredTotal = useMemo(
    () => filtered.reduce((s, { item }) => s + Number(item.amount || 0), 0),
    [filtered],
  );

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const buildFilterSubtitle = () => {
    const parts: string[] = [];
    if (startDate || endDate) {
      parts.push(
        `সময়কাল: ${startDate ? formatDateBn(startDate) : 'শুরু'} থেকে ${
          endDate ? formatDateBn(endDate) : 'বর্তমান'
        }`,
      );
    }
    if (sectorFilter !== 'all') parts.push(`খাত: ${sectorFilter}`);
    if (search.trim()) parts.push(`অনুসন্ধান: "${search.trim()}"`);
    return parts.length ? parts.join(' · ') : 'সকল সংরক্ষিত আয়ের এন্ট্রি';
  };

  const handlePrintAllFiltered = () => {
    onPrintReport({
      kind: 'general-detailed',
      title: sectorFilter !== 'all' ? `${sectorFilter} খাতের আয়ের হিসাব` : 'আয়ের হিসাব তালিকা',
      subtitle: buildFilterSubtitle(),
      category: 'income',
      rows: filtered.map(({ item }) => ({
        type: 'income',
        date: item.date,
        bookNo: item.bookNo,
        receiptRange: item.receiptRange,
        sector: item.sector,
        details: item.donor,
        amount: Number(item.amount || 0),
      })),
      totalIncome: filteredTotal,
      totalExpense: 0,
    });
  };

  const handleExportCsv = () => {
    exportCsv(
      'Madrasah_Income_Records.csv',
      ['তারিখ', 'বই নং', 'রশিদ নং', 'আয়ের খাত', 'দাতা / উৎস', 'পরিমাণ (৳)'],
      filtered.map(({ item }) => [
        item.date,
        item.bookNo,
        item.receiptRange,
        item.sector,
        item.donor,
        item.amount,
      ]),
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'হিসাব পরিচালনা', 'আয় ব্যবস্থাপনা']}
        title="আয় ব্যবস্থাপনা ও তালিকা"
        subtitle="নতুন আয় এন্ট্রি করুন, রশিদ প্রিন্ট করুন অথবা সংরক্ষিত সকল আয় অনুসন্ধান করুন"
        actions={
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setSubTab('list')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === 'list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              <span>সকল আয় তালিকা ({toBnDigits(records.length)})</span>
            </button>
            {(canCreate || (editIndex >= 0 && canEdit)) && (
              <button
                type="button"
                onClick={() => setSubTab('entry')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  subTab === 'entry'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{editIndex >= 0 ? 'আয় এন্ট্রি সম্পাদনা' : 'নতুন আয় এন্ট্রি'}</span>
              </button>
            )}
          </div>
        }
      />

      {subTab === 'entry' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editIndex >= 0 ? 'আয়ের রেকর্ড সম্পাদনা করুন' : 'নতুন আয় সংরক্ষণ ফরম'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  রশিদ বই নম্বর ও রশিদ রেঞ্জসহ সঠিক তথ্য লিখুন (বাংলা বা ইংরেজি অঙ্ক গ্রহণযোগ্য)
                </p>
              </div>
              {editIndex >= 0 && (
                <button
                  type="button"
                  onClick={() => resetForm(lastDate)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>সম্পাদনা বাতিল</span>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  তারিখ <span className="text-rose-600">*</span>
                </label>
                <BengaliDateInput value={date} onChange={setDate} />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  রশিদ বই নম্বর <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={bookNo}
                  onChange={(e) => setBookNo(e.target.value)}
                  placeholder="যেমন: ১০১"
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  রশিদ নম্বর (শুরু - শেষ) <span className="text-rose-600">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={receiptStart}
                    onChange={(e) => setReceiptStart(e.target.value)}
                    placeholder="শুরু (যেমন: ১)"
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                  <input
                    type="text"
                    value={receiptEnd}
                    onChange={(e) => setReceiptEnd(e.target.value)}
                    placeholder="শেষ (যেমন: ২৫)"
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  আয়ের খাত <span className="text-rose-600">*</span>
                </label>
                <select
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                >
                  <option value="">-- খাত নির্বাচন করুন --</option>
                  {sectors.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  দাতা / উৎস / বিবরণ
                </label>
                <input
                  type="text"
                  value={donor}
                  onChange={(e) => setDonor(e.target.value)}
                  placeholder="দাতার নাম বা উৎস (ঐচ্ছিক)"
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  টাকার পরিমাণ (৳) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="যেমন: ৫০০০"
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-emerald-800 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>

            {Number(toEnDigits(amount)) > 0 && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3.5 py-2 text-xs text-emerald-900">
                কথায়: <strong>{numberToBengaliWords(Number(toEnDigits(amount)))}</strong>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSubTab('list')}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                তালিকায় ফিরে যান
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {submitting
                  ? 'সংরক্ষণ হচ্ছে...'
                  : editIndex >= 0
                    ? 'আয় আপডেট করুন'
                    : 'আয় সংরক্ষণ করুন'}
              </button>
            </div>
          </form>

          {/* Daily Summary Sidebar */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                নির্বাচিত তারিখের সারসংক্ষেপ ({formatDateBn(date)})
              </h3>
              <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
                <div className="text-xs text-slate-600">এই তারিখের মোট আয়</div>
                <div className="mt-1 text-2xl font-bold text-emerald-800 tabular-nums">
                  {formatTaka(dailySummary.total)}
                </div>
                <div className="mt-1 text-xs text-slate-500 tabular-nums">
                  মোট এন্ট্রি: {toBnDigits(dailySummary.items.length)} টি
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-600 mb-2">
                এই তারিখের সাম্প্রতিক এন্ট্রি
              </div>
              {dailySummary.items.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                  এই তারিখে কোনো আয়ের এন্ট্রি নেই।
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {dailySummary.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-800 truncate">
                          {item.sector}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          বই {toBnDigits(item.bookNo)} · রশিদ {toBnDigits(item.receiptRange)}
                        </div>
                      </div>
                      <div className="text-xs font-bold text-emerald-700 tabular-nums shrink-0">
                        {formatTaka(item.amount)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search & Date Range Filter Bar */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="বই নং, রশিদ, খাত বা দাতা খুঁজুন..."
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <select
                value={sectorFilter}
                onChange={(e) => setSectorFilter(e.target.value)}
                aria-label="খাত অনুযায়ী ফিল্টার"
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                <option value="all">সকল আয়ের খাত</option>
                {sectors.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <BengaliDateInput
                value={startDate}
                onChange={setStartDate}
                placeholder="শুরুর তারিখ (দিন-মাস-বছর)"
              />

              <BengaliDateInput
                value={endDate}
                onChange={setEndDate}
                placeholder="শেষ তারিখ (দিন-মাস-বছর)"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="text-xs sm:text-sm text-slate-700 tabular-nums">
                ফিল্টারকৃত মোট আয়:{' '}
                <strong className="text-emerald-700 font-bold">{formatTaka(filteredTotal)}</strong>{' '}
                <span className="text-slate-500 hidden sm:inline">
                  ({numberToBengaliWords(filteredTotal)})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(search || sectorFilter !== 'all' || startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setSectorFilter('all');
                      setStartDate('');
                      setEndDate('');
                    }}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    ফিল্টার রিসেট
                  </button>
                )}
                {canViewReports && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>CSV ডাউনলোড</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintAllFiltered}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>A4 প্রিন্ট / PDF</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Records Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 text-left">তারিখ</th>
                    <th className="px-4 py-3 text-center">বই নং</th>
                    <th className="px-4 py-3 text-center">রশিদ নং</th>
                    <th className="px-4 py-3 text-left">আয়ের খাত</th>
                    <th className="px-4 py-3 text-left">দাতা / উৎস</th>
                    <th className="px-4 py-3 text-right">পরিমাণ (৳)</th>
                    <th className="px-4 py-3 text-center">কার্যক্রম</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center">
                        <p className="text-sm text-slate-500">
                          এই ফিল্টারে কোনো আয়ের রেকর্ড পাওয়া যায়নি।
                        </p>
                        {canCreate && (
                          <button
                            type="button"
                            onClick={() => setSubTab('entry')}
                            className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>প্রথম আয় এন্ট্রি করুন</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    pagedRows.map(({ item, origIdx }) => (
                      <tr key={origIdx} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateBn(item.date)}
                        </td>
                        <td className="px-4 py-2.5 text-center font-medium text-slate-800 tabular-nums whitespace-nowrap">
                          {toBnDigits(item.bookNo)}
                        </td>
                        <td className="px-4 py-2.5 text-center text-slate-600 tabular-nums whitespace-nowrap">
                          {toBnDigits(item.receiptRange)}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                          {item.sector}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 max-w-[240px] truncate">
                          {item.donor}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                          {formatTaka(item.amount)}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-center gap-1">
                            {canViewReports && (
                              <button
                                type="button"
                                title="রশিদ প্রিন্ট"
                                onClick={() =>
                                  onPrintReport({
                                    kind: 'general-voucher',
                                    voucherType: 'income',
                                    voucherNo: `IR-${String(origIdx + 1).padStart(4, '0')}`,
                                    date: item.date,
                                    sector: item.sector,
                                    person: item.donor,
                                    bookNo: item.bookNo,
                                    receiptRange: item.receiptRange,
                                    note: `বই নং ${toBnDigits(item.bookNo)}, রশিদ ${toBnDigits(
                                      item.receiptRange,
                                    )}`,
                                    amount: item.amount,
                                  })
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                              >
                                <ReceiptText className="h-4 w-4" />
                              </button>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                title="সম্পাদনা"
                                onClick={() => {
                                  onSetEditIndex(origIdx);
                                  setSubTab('entry');
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                              >
                                <PenLine className="h-4 w-4" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                title="মুছে ফেলুন"
                                onClick={() => onDelete(origIdx)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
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
      )}
    </div>
  );
}
