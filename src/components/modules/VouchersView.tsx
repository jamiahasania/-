import { useEffect, useMemo, useState } from 'react';
import { Printer, ReceiptText, Search } from 'lucide-react';
import type {
  ConstructionRecord,
  ExpenseRecord,
  IncomeRecord,
  PrintSpec,
} from '../../types/accounting';
import { formatDateBn, formatTaka, toBnDigits } from '../../utils/bengali';
import { BengaliDateInput } from '../ui/BengaliDateInput';
import { PageHeader } from '../ui/PageHeader';
import { PaginationBar } from '../ui/PaginationBar';

interface UnifiedVoucherItem {
  id: string;
  voucherNo: string;
  fund: 'general-income' | 'general-expense' | 'construction';
  fundLabel: string;
  direction: 'income' | 'expense';
  date: string;
  sector: string;
  person: string;
  refInfo: string;
  note: string;
  amount: number;
  printSpec: PrintSpec;
}

interface VouchersViewProps {
  incomeData: IncomeRecord[];
  expenseData: ExpenseRecord[];
  constructionData: ConstructionRecord[];
  onPrint: (spec: PrintSpec) => void;
}

export function VouchersView({
  incomeData,
  expenseData,
  constructionData,
  onPrint,
}: VouchersViewProps) {
  const [fundFilter, setFundFilter] = useState<
    'all' | 'general-income' | 'general-expense' | 'construction'
  >('all');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const allVouchers = useMemo<UnifiedVoucherItem[]>(() => {
    const items: UnifiedVoucherItem[] = [];

    incomeData.forEach((r, idx) => {
      const voucherNo = `IR-${String(idx + 1).padStart(4, '0')}`;
      items.push({
        id: `ir-${idx}`,
        voucherNo,
        fund: 'general-income',
        fundLabel: 'সাধারণ আয় রশিদ',
        direction: 'income',
        date: r.date,
        sector: r.sector,
        person: r.donor || '—',
        refInfo: `বই ${toBnDigits(r.bookNo)} · রশিদ ${toBnDigits(r.receiptRange)}`,
        note: `বই নং ${toBnDigits(r.bookNo)}, রশিদ ${toBnDigits(r.receiptRange)}`,
        amount: Number(r.amount || 0),
        printSpec: {
          kind: 'general-voucher',
          voucherType: 'income',
          voucherNo,
          date: r.date,
          sector: r.sector,
          person: r.donor || '—',
          bookNo: r.bookNo,
          receiptRange: r.receiptRange,
          note: `বই নং ${toBnDigits(r.bookNo)}, রশিদ ${toBnDigits(r.receiptRange)}`,
          amount: Number(r.amount || 0),
        },
      });
    });

    expenseData.forEach((r, idx) => {
      const voucherNo = `EV-${String(idx + 1).padStart(4, '0')}`;
      items.push({
        id: `ev-${idx}`,
        voucherNo,
        fund: 'general-expense',
        fundLabel: 'সাধারণ ব্যয় ভাউচার',
        direction: 'expense',
        date: r.date,
        sector: r.sector,
        person: r.receiver,
        refInfo: r.note || '—',
        note: r.note || '—',
        amount: Number(r.amount || 0),
        printSpec: {
          kind: 'general-voucher',
          voucherType: 'expense',
          voucherNo,
          date: r.date,
          sector: r.sector,
          person: r.receiver,
          note: r.note || '—',
          amount: Number(r.amount || 0),
        },
      });
    });

    constructionData.forEach((r, idx) => {
      const voucherNo = `CV-${String(idx + 1).padStart(4, '0')}`;
      items.push({
        id: `cv-${idx}`,
        voucherNo,
        fund: 'construction',
        fundLabel: r.type === 'income' ? 'নির্মাণ আয় ভাউচার' : 'নির্মাণ ব্যয় ভাউচার',
        direction: r.type,
        date: r.date,
        sector: r.sector,
        person: r.person,
        refInfo: r.note || '—',
        note: r.note || '—',
        amount: Number(r.amount || 0),
        printSpec: {
          kind: 'construction-voucher',
          record: r,
          voucherNo,
        },
      });
    });

    return items.sort((a, b) => b.date.localeCompare(a.date));
  }, [incomeData, expenseData, constructionData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allVouchers.filter((v) => {
      if (fundFilter !== 'all' && v.fund !== fundFilter) return false;
      if (startDate && v.date < startDate) return false;
      if (endDate && v.date > endDate) return false;
      if (q) {
        const hay = [v.voucherNo, v.fundLabel, v.sector, v.person, v.refInfo, v.date]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [allVouchers, fundFilter, startDate, endDate, search]);

  useEffect(() => {
    setPage(1);
  }, [fundFilter, startDate, endDate, search]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'রিপোর্ট ও দলিলাদি', 'রশিদ ও ভাউচার']}
        title="অফিসিয়াল রশিদ ও ভাউচার কেন্দ্র"
        subtitle="সাধারণ আয় রশিদ, ব্যয় ভাউচার এবং নির্মাণ তহবিল ভাউচার অনুসন্ধান ও A4 প্রিন্ট করুন"
      />

      {/* Filter Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `সকল দলিলাদি (${toBnDigits(allVouchers.length)})` },
            {
              id: 'general-income',
              label: `আয় রশিদ (${toBnDigits(incomeData.length)})`,
            },
            {
              id: 'general-expense',
              label: `ব্যয় ভাউচার (${toBnDigits(expenseData.length)})`,
            },
            {
              id: 'construction',
              label: `নির্মাণ ভাউচার (${toBnDigits(constructionData.length)})`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() =>
                setFundFilter(
                  t.id as 'all' | 'general-income' | 'general-expense' | 'construction',
                )
              }
              className={`h-9 rounded-lg px-3.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                fundFilter === t.id
                  ? 'bg-blue-700 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ভাউচার নং, বই নং, খাত বা নাম..."
              className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <BengaliDateInput value={startDate} onChange={setStartDate} placeholder="শুরুর তারিখ" />
          <BengaliDateInput value={endDate} onChange={setEndDate} placeholder="শেষ তারিখ" />
        </div>
      </div>

      {/* Vouchers Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3 text-left">নম্বর</th>
                <th className="px-4 py-3 text-left">তারিখ</th>
                <th className="px-4 py-3 text-left">ধরন</th>
                <th className="px-4 py-3 text-left">খাত</th>
                <th className="px-4 py-3 text-left">দাতা / গ্রহীতা</th>
                <th className="px-4 py-3 text-left">রেফারেন্স / বিবরণ</th>
                <th className="px-4 py-3 text-right">পরিমাণ (৳)</th>
                <th className="px-4 py-3 text-center">প্রিন্ট</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    কোনো রশিদ বা ভাউচার পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                paged.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <ReceiptText className="h-3.5 w-3.5 text-slate-400" />
                        {toBnDigits(v.voucherNo)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateBn(v.date)}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          v.fund === 'construction'
                            ? 'text-amber-700'
                            : v.direction === 'income'
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                        }
                      >
                        {v.fundLabel}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-800 whitespace-nowrap">
                      {v.sector}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">{v.person}</td>
                    <td className="px-4 py-2.5 text-slate-500 max-w-[200px] truncate">
                      {v.refInfo}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                        v.direction === 'income' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatTaka(v.amount)}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => onPrint(v.printSpec)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer whitespace-nowrap"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>A4 প্রিন্ট</span>
                      </button>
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
  );
}
