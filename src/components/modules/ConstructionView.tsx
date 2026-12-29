import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Download,
  Eye,
  FileSpreadsheet,
  FolderCog,
  PenLine,
  Plus,
  Printer,
  ReceiptText,
  RotateCcw,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import { BENGALI_MONTHS } from '../../constants/institution';
import type {
  ConstructionRecord,
  InstitutionSettings,
  PrintOptions,
  PrintSpec,
  SectorCombinedRow,
} from '../../types/accounting';
import {
  exportCsv,
  formatDateBn,
  formatTaka,
  numberToBengaliWords,
  toBnDigits,
  toEnDigits,
  todayIso,
} from '../../utils/bengali';
import { A4PrintSheets } from '../print/A4PrintSheets';
import { BengaliDateInput } from '../ui/BengaliDateInput';
import { PageHeader } from '../ui/PageHeader';
import { PaginationBar } from '../ui/PaginationBar';

type ConstructionReportMode =
  | 'all'
  | 'date'
  | 'income'
  | 'expense'
  | 'sector'
  | 'month'
  | 'year'
  | 'sectorCombined';

const REPORT_LABELS: Record<ConstructionReportMode, string> = {
  all: 'সকল নির্মাণ হিসাব',
  date: 'তারিখ অনুযায়ী রিপোর্ট',
  income: 'শুধু নির্মাণ আয়',
  expense: 'শুধু নির্মাণ ব্যয়',
  sector: 'খাতভিত্তিক বিস্তারিত',
  month: 'মাসভিত্তিক রিপোর্ট',
  year: 'বার্ষিক রিপোর্ট',
  sectorCombined: 'খাতভিত্তিক আয়-ব্যয় সারসংক্ষেপ',
};

interface ConstructionViewProps {
  records: ConstructionRecord[];
  sectors: string[];
  lastDate: string;
  printOptions: PrintOptions;
  settings: InstitutionSettings;
  canManage?: boolean;
  canManageCategories?: boolean;
  canViewReports?: boolean;
  submitting?: boolean;
  onSaveRecord: (
    record: ConstructionRecord,
    editIdx: number,
  ) => Promise<boolean> | boolean | void;
  onDeleteRecord: (idx: number) => void;
  onAddSector: (name: string) => void;
  onRenameSector: (idx: number) => void;
  onDeleteSector: (idx: number) => void;
  onPrint: (spec: PrintSpec) => void;
}

export function ConstructionView({
  records,
  sectors,
  lastDate,
  printOptions,
  settings,
  canManage = true,
  canManageCategories = true,
  canViewReports = true,
  submitting = false,
  onSaveRecord,
  onDeleteRecord,
  onAddSector,
  onRenameSector,
  onDeleteSector,
  onPrint,
}: ConstructionViewProps) {
  const [subTab, setSubTab] = useState<'ledger' | 'report' | 'sectors'>('ledger');

  useEffect(() => {
    if (!canViewReports && subTab === 'report') {
      setSubTab('ledger');
    }
  }, [canViewReports, subTab]);

  // Form state
  const [editIdx, setEditIdx] = useState(-1);
  const [date, setDate] = useState(lastDate);
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [sector, setSector] = useState('');
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Ledger filters + pagination
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Report state
  const [reportMode, setReportMode] = useState<ConstructionReportMode>('all');
  const [reportCategory, setReportCategory] = useState<'both' | 'income' | 'expense'>('both');
  const [reportPeriodScope, setReportPeriodScope] = useState<'all' | 'date' | 'month' | 'year'>(
    'all',
  );
  const [reportSector, setReportSector] = useState('all');
  const [reportMonth, setReportMonth] = useState(todayIso().slice(0, 7));
  const [reportYear, setReportYear] = useState(String(new Date().getFullYear()));
  const [repFromDate, setRepFromDate] = useState(`${new Date().getFullYear()}-01-01`);
  const [repToDate, setRepToDate] = useState(todayIso());
  const [viewMode, setViewMode] = useState<'table' | 'a4'>('table');

  // Sector add
  const [newSector, setNewSector] = useState('');

  const summary = useMemo(() => {
    const inc = records
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const exp = records
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    return { inc, exp, bal: inc - exp };
  }, [records]);

  const resetForm = (nextDate = lastDate) => {
    setEditIdx(-1);
    setDate(nextDate);
    setType('expense');
    setSector('');
    setPerson('');
    setAmount('');
    setNote('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !canManage) return;
    setFeedback(null);

    const amtNum = Number(toEnDigits(amount));
    if (!date) return setFeedback({ ok: false, text: 'সঠিক তারিখ নির্বাচন করুন।' });
    if (!sector) return setFeedback({ ok: false, text: 'নির্মাণ খাত নির্বাচন করুন।' });
    if (!person.trim()) {
      return setFeedback({ ok: false, text: 'ব্যক্তি / দাতা / ঠিকাদারের নাম লিখুন।' });
    }
    if (!Number.isFinite(amtNum) || amtNum <= 0) {
      return setFeedback({ ok: false, text: 'সঠিক টাকার পরিমাণ লিখুন।' });
    }

    const record: ConstructionRecord = {
      id: editIdx >= 0 ? records[editIdx]?.id : undefined,
      clientTxId: editIdx >= 0 ? records[editIdx]?.clientTxId : undefined,
      date,
      type,
      sector,
      person: person.trim(),
      amount: amtNum,
      note: note.trim() || '-',
    };

    const wasEditing = editIdx >= 0;
    const saved = await Promise.resolve(onSaveRecord(record, editIdx));
    if (saved === false) {
      return setFeedback({ ok: false, text: 'নির্মাণ হিসাব সংরক্ষণ করা যায়নি।' });
    }
    resetForm(date);
    setFeedback({
      ok: true,
      text: wasEditing
        ? 'নির্মাণ হিসাব আপডেট হয়েছে।'
        : 'নির্মাণ হিসাব সফলভাবে সংরক্ষণ হয়েছে।',
    });
  };

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        if (startDate && item.date < startDate) return false;
        if (endDate && item.date > endDate) return false;
        if (q) {
          const hay = [item.date, item.sector, item.person, item.note].join(' ').toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .reverse();
  }, [records, search, typeFilter, startDate, endDate]);

  useEffect(() => {
    setPage(1);
  }, [search, typeFilter, startDate, endDate]);

  const pagedLedger = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredLedger.slice(start, start + pageSize);
  }, [filteredLedger, page, pageSize]);

  const effectiveConCat: 'both' | 'income' | 'expense' =
    reportMode === 'income' ? 'income' : reportMode === 'expense' ? 'expense' : reportCategory;

  const activeConPeriodScope: 'all' | 'date' | 'month' | 'year' =
    reportMode === 'date'
      ? 'date'
      : reportMode === 'month'
        ? 'month'
        : reportMode === 'year'
          ? 'year'
          : reportPeriodScope;

  const handleReportModeChange = (nextMode: ConstructionReportMode) => {
    setReportMode(nextMode);
    if (nextMode === 'income') setReportCategory('income');
    else if (nextMode === 'expense') setReportCategory('expense');
    if (nextMode === 'date') setReportPeriodScope('date');
    else if (nextMode === 'month') setReportPeriodScope('month');
    else if (nextMode === 'year') setReportPeriodScope('year');
    else if (nextMode === 'all') setReportPeriodScope('all');
  };

  const resetReportFilters = () => {
    if (reportMode !== 'income' && reportMode !== 'expense') setReportCategory('both');
    setReportSector('all');
    setReportPeriodScope(
      reportMode === 'date'
        ? 'date'
        : reportMode === 'month'
          ? 'month'
          : reportMode === 'year'
            ? 'year'
            : 'all',
    );
  };

  const hasConReportFilters =
    reportSector !== 'all' ||
    (reportMode !== 'income' && reportMode !== 'expense' && reportCategory !== 'both') ||
    (reportMode !== 'date' &&
      reportMode !== 'month' &&
      reportMode !== 'year' &&
      reportPeriodScope !== 'all');

  // Report computations (strictly filtered by category + sector + period)
  const reportFiltered = useMemo(() => {
    return records.filter((r) => {
      if (effectiveConCat === 'income' && r.type !== 'income') return false;
      if (effectiveConCat === 'expense' && r.type !== 'expense') return false;
      if (activeConPeriodScope === 'date') {
        if (repFromDate && r.date < repFromDate) return false;
        if (repToDate && r.date > repToDate) return false;
      }
      if (activeConPeriodScope === 'month' && reportMonth && !r.date.startsWith(reportMonth)) {
        return false;
      }
      if (
        activeConPeriodScope === 'year' &&
        reportYear &&
        !r.date.startsWith(toEnDigits(reportYear))
      ) {
        return false;
      }
      if (reportSector !== 'all' && r.sector !== reportSector) {
        return false;
      }
      return true;
    });
  }, [
    records,
    effectiveConCat,
    activeConPeriodScope,
    reportSector,
    reportMonth,
    reportYear,
    repFromDate,
    repToDate,
  ]);

  const reportTotals = useMemo(() => {
    const inc = reportFiltered
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const exp = reportFiltered
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    return { inc, exp, bal: inc - exp };
  }, [reportFiltered]);

  const sectorCombinedRows = useMemo<SectorCombinedRow[]>(() => {
    const map = new Map<string, SectorCombinedRow>();
    reportFiltered.forEach((r) => {
      const key = r.sector || 'অন্যান্য';
      const entry = map.get(key) || { sector: key, count: 0, income: 0, expense: 0 };
      if (r.type === 'income') entry.income += Number(r.amount || 0);
      else entry.expense += Number(r.amount || 0);
      entry.count += 1;
      map.set(key, entry);
    });
    return Array.from(map.values()).sort((a, b) => b.income + b.expense - (a.income + a.expense));
  }, [reportFiltered]);

  const activePrintSpec = useMemo<PrintSpec>(() => {
    const subParts: string[] = [];
    if (reportSector !== 'all') subParts.push(`খাত: ${reportSector}`);
    if (activeConPeriodScope === 'date') {
      subParts.push(`সময়কাল: ${formatDateBn(repFromDate)} থেকে ${formatDateBn(repToDate)}`);
    } else if (activeConPeriodScope === 'month' && reportMonth) {
      const [y, m] = reportMonth.split('-');
      const mName = BENGALI_MONTHS[Number(m) - 1] || m;
      subParts.push(`মাস: ${mName} ${toBnDigits(y)}`);
    } else if (activeConPeriodScope === 'year' && reportYear) {
      subParts.push(`সন: ${toBnDigits(reportYear)}`);
    }
    const sub = subParts.length ? subParts.join(' · ') : REPORT_LABELS[reportMode];
    const sectorPrefix = reportSector !== 'all' ? `${reportSector} খাতের ` : '';

    if (reportMode === 'sectorCombined') {
      const title =
        effectiveConCat === 'expense'
          ? `${sectorPrefix}নির্মাণ ব্যয়ের খাতভিত্তিক সারসংক্ষেপ`
          : effectiveConCat === 'income'
            ? `${sectorPrefix}নির্মাণ আয়ের খাতভিত্তিক সারসংক্ষেপ`
            : `${sectorPrefix}নির্মাণ খাতভিত্তিক সমন্বিত আয়-ব্যয় সারসংক্ষেপ`;
      return {
        kind: 'construction-sector-combined',
        title,
        subtitle: sub,
        category: effectiveConCat,
        rows: sectorCombinedRows,
        totalIncome: reportTotals.inc,
        totalExpense: reportTotals.exp,
      };
    }

    const title =
      effectiveConCat === 'expense'
        ? `${sectorPrefix}নির্মাণ ব্যয়ের হিসাব বিবরণী`
        : effectiveConCat === 'income'
          ? `${sectorPrefix}নির্মাণ আয়ের হিসাব বিবরণী`
          : `${sectorPrefix}${REPORT_LABELS[reportMode]}`;

    return {
      kind: 'construction-detailed',
      title,
      subtitle: sub,
      category: effectiveConCat,
      rows: reportFiltered,
      totalIncome: reportTotals.inc,
      totalExpense: reportTotals.exp,
    };
  }, [
    reportMode,
    effectiveConCat,
    activeConPeriodScope,
    repFromDate,
    repToDate,
    reportMonth,
    reportYear,
    reportSector,
    sectorCombinedRows,
    reportFiltered,
    reportTotals,
  ]);

  const handleExportCsv = () => {
    const sectorTag = reportSector !== 'all' ? `_${reportSector.replace(/\s+/g, '_')}` : '';

    if (reportMode === 'sectorCombined') {
      if (effectiveConCat === 'expense') {
        exportCsv(
          `Madrasah_Construction_Expense_Sector${sectorTag}.csv`,
          ['নির্মাণ খাত', 'এন্ট্রি', 'মোট ব্যয় (৳)'],
          sectorCombinedRows.map((r) => [r.sector, r.count, r.expense]),
        );
        return;
      }
      if (effectiveConCat === 'income') {
        exportCsv(
          `Madrasah_Construction_Income_Sector${sectorTag}.csv`,
          ['নির্মাণ খাত', 'এন্ট্রি', 'মোট আয় (৳)'],
          sectorCombinedRows.map((r) => [r.sector, r.count, r.income]),
        );
        return;
      }
      exportCsv(
        `Madrasah_Construction_Sector_Summary${sectorTag}.csv`,
        ['নির্মাণ খাত', 'এন্ট্রি', 'মোট আয়', 'মোট ব্যয়', 'অবশিষ্ট'],
        sectorCombinedRows.map((r) => [r.sector, r.count, r.income, r.expense, r.income - r.expense]),
      );
      return;
    }
    if (effectiveConCat === 'expense') {
      exportCsv(
        `Madrasah_Construction_Expense${sectorTag}_${todayIso()}.csv`,
        ['তারিখ', 'নির্মাণ খাত', 'ব্যক্তি / ঠিকাদার', 'বিবরণ', 'ব্যয়ের পরিমাণ (৳)'],
        reportFiltered.map((r) => [r.date, r.sector, r.person, r.note, r.amount]),
      );
      return;
    }
    if (effectiveConCat === 'income') {
      exportCsv(
        `Madrasah_Construction_Income${sectorTag}_${todayIso()}.csv`,
        ['তারিখ', 'নির্মাণ খাত', 'দাতা / উৎস', 'বিবরণ', 'আয়ের পরিমাণ (৳)'],
        reportFiltered.map((r) => [r.date, r.sector, r.person, r.note, r.amount]),
      );
      return;
    }
    exportCsv(
      `Madrasah_Construction_Report${sectorTag}_${todayIso()}.csv`,
      ['তারিখ', 'ধরন', 'নির্মাণ খাত', 'ব্যক্তি / ঠিকাদার', 'বিবরণ', 'পরিমাণ (৳)'],
      reportFiltered.map((r) => [
        r.date,
        r.type === 'income' ? 'আয়' : 'ব্যয়',
        r.sector,
        r.person,
        r.note,
        r.amount,
      ]),
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'তহবিল ও খাত', 'নির্মাণ হিসাব']}
        title="নির্মাণ তহবিল হিসাব (পৃথক তহবিল)"
        subtitle="ভবন নির্মাণ ও উন্নয়ন তহবিলের স্বতন্ত্র আয়-ব্যয়, ভাউচার ও A4 রিপোর্ট"
        actions={
          <div className="flex items-center gap-1 p-1 bg-amber-50 rounded-lg border border-amber-200">
            <button
              type="button"
              onClick={() => setSubTab('ledger')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === 'ledger'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'text-amber-900 hover:bg-amber-100/70'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>হিসাব লেজার</span>
            </button>
            {canViewReports && (
              <button
                type="button"
                onClick={() => setSubTab('report')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  subTab === 'report'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'text-amber-900 hover:bg-amber-100/70'
                }`}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>রিপোর্ট ও A4</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSubTab('sectors')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === 'sectors'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'text-amber-900 hover:bg-amber-100/70'
              }`}
            >
              <FolderCog className="h-3.5 w-3.5" />
              <span>নির্মাণ খাত</span>
            </button>
          </div>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">মোট নির্মাণ আয়</div>
          <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
            {formatTaka(summary.inc)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">মোট নির্মাণ ব্যয়</div>
          <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
            {formatTaka(summary.exp)}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <div className="text-xs font-semibold text-amber-950">নির্মাণ তহবিল অবশিষ্ট</div>
          <div className="mt-1 text-xl font-bold text-amber-900 tabular-nums">
            {formatTaka(summary.bal)}
          </div>
        </div>
      </div>

      {subTab === 'ledger' && (
        <div className="space-y-5">
          {/* Entry Form */}
          {canManage && (
            <form
              onSubmit={handleSubmit}
              className="rounded-xl border border-amber-200 bg-white p-5 sm:p-6 space-y-4"
            >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editIdx >= 0 ? 'নির্মাণ হিসাব সম্পাদনা' : 'নতুন নির্মাণ আয় / ব্যয় এন্ট্রি'}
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
                    নির্মাণ আয়
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('expense')}
                    className={`rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      type === 'expense'
                        ? 'bg-amber-700 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    নির্মাণ ব্যয়
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  নির্মাণের খাত
                </label>
                <select
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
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
                  ব্যক্তি / দাতা / ঠিকাদার
                </label>
                <input
                  type="text"
                  value={person}
                  onChange={(e) => setPerson(e.target.value)}
                  placeholder="যেমন: মেসার্স আল-আমিন ট্রেডার্স"
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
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
                  placeholder="যেমন: ৪৬০০০"
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 tabular-nums focus:border-amber-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  বিস্তারিত বিবরণ
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="মালামাল বা কাজের বিবরণ"
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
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
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-amber-700 px-5 text-sm font-semibold text-white hover:bg-amber-800 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {submitting ? 'সংরক্ষণ হচ্ছে...' : editIdx >= 0 ? 'আপডেট করুন' : 'সংরক্ষণ করুন'}
                </span>
              </button>
            </div>
          </form>
          )}

          {/* Filter + Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="খাত, ব্যক্তি বা বিবরণ খুঁজুন..."
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | 'income' | 'expense')}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-amber-600 focus:outline-none"
              >
                <option value="all">সকল ধরন (আয় ও ব্যয়)</option>
                <option value="income">শুধু নির্মাণ আয়</option>
                <option value="expense">শুধু নির্মাণ ব্যয়</option>
              </select>
              <BengaliDateInput
                value={startDate}
                onChange={setStartDate}
                placeholder="শুরুর তারিখ"
              />
              <BengaliDateInput value={endDate} onChange={setEndDate} placeholder="শেষ তারিখ" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-amber-50/60 text-xs font-semibold text-amber-950">
                    <th className="px-4 py-3 text-left">ভাউচার</th>
                    <th className="px-4 py-3 text-left">তারিখ</th>
                    <th className="px-4 py-3 text-center">ধরন</th>
                    <th className="px-4 py-3 text-left">খাত</th>
                    <th className="px-4 py-3 text-left">ব্যক্তি / ঠিকাদার</th>
                    <th className="px-4 py-3 text-left">বিবরণ</th>
                    <th className="px-4 py-3 text-right">পরিমাণ (৳)</th>
                    <th className="px-4 py-3 text-center">কার্যক্রম</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedLedger.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                        কোনো নির্মাণ হিসাব পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    pagedLedger.map(({ item, origIdx }) => {
                      const voucherNo = `CV-${String(origIdx + 1).padStart(4, '0')}`;
                      return (
                        <tr key={origIdx} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 text-xs font-semibold text-slate-500 tabular-nums whitespace-nowrap">
                            {toBnDigits(voucherNo)}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                            {formatDateBn(item.date)}
                          </td>
                          <td
                            className={`px-4 py-2.5 text-center text-xs font-bold whitespace-nowrap ${
                              item.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {item.type === 'income' ? 'আয়' : 'ব্যয়'}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                            {item.sector}
                          </td>
                          <td className="px-4 py-2.5 text-slate-800 whitespace-nowrap">
                            {item.person}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600 max-w-[200px] truncate">
                            {item.note}
                          </td>
                          <td
                            className={`px-4 py-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                              item.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {formatTaka(item.amount)}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-center gap-1">
                              {canViewReports && (
                                <button
                                  type="button"
                                  title="ভাউচার A4 প্রিন্ট"
                                  onClick={() =>
                                    onPrint({
                                      kind: 'construction-voucher',
                                      record: item,
                                      voucherNo,
                                    })
                                  }
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-amber-50 hover:text-amber-800 cursor-pointer"
                                >
                                  <ReceiptText className="h-4 w-4" />
                                </button>
                              )}
                              {canManage && (
                                <>
                                  <button
                                    type="button"
                                    title="সম্পাদনা"
                                    onClick={() => {
                                      setEditIdx(origIdx);
                                      setDate(item.date);
                                      setType(item.type);
                                      setSector(item.sector);
                                      setPerson(item.person);
                                      setAmount(String(item.amount));
                                      setNote(item.note === '-' ? '' : item.note);
                                      window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                                  >
                                    <PenLine className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    title="মুছে ফেলুন"
                                    onClick={() => onDeleteRecord(origIdx)}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <PaginationBar
              currentPage={page}
              totalItems={filteredLedger.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        </div>
      )}

      {subTab === 'report' && (
        <div className="space-y-5">
          {/* Report Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(REPORT_LABELS) as ConstructionReportMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleReportModeChange(mode)}
                  className={`h-9 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    reportMode === mode
                      ? 'bg-amber-700 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {REPORT_LABELS[mode]}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-slate-100 pt-3">
              {reportMode !== 'income' && reportMode !== 'expense' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    হিসাবের ধরন
                  </label>
                  <select
                    value={reportCategory}
                    onChange={(e) =>
                      setReportCategory(e.target.value as 'both' | 'income' | 'expense')
                    }
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    <option value="both">আয় ও ব্যয় (সমন্বিত)</option>
                    <option value="income">শুধু নির্মাণ আয়</option>
                    <option value="expense">শুধু নির্মাণ ব্যয়</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  খাত নির্বাচন
                </label>
                <select
                  value={reportSector}
                  onChange={(e) => setReportSector(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="all">সকল নির্মাণ খাত</option>
                  {sectors.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {reportMode !== 'date' && reportMode !== 'month' && reportMode !== 'year' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">সময়কাল</label>
                  <select
                    value={reportPeriodScope}
                    onChange={(e) =>
                      setReportPeriodScope(e.target.value as 'all' | 'date' | 'month' | 'year')
                    }
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    <option value="all">সব সময়</option>
                    <option value="date">নির্দিষ্ট তারিখ সীমা</option>
                    <option value="month">নির্দিষ্ট মাস</option>
                    <option value="year">নির্দিষ্ট বছর</option>
                  </select>
                </div>
              )}

              {activeConPeriodScope === 'date' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      শুরুর তারিখ
                    </label>
                    <BengaliDateInput value={repFromDate} onChange={setRepFromDate} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      শেষ তারিখ
                    </label>
                    <BengaliDateInput value={repToDate} onChange={setRepToDate} />
                  </div>
                </>
              )}

              {activeConPeriodScope === 'month' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    মাস নির্বাচন
                  </label>
                  <input
                    type="month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  />
                </div>
              )}

              {activeConPeriodScope === 'year' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">সন</label>
                  <input
                    type="text"
                    value={reportYear}
                    onChange={(e) => setReportYear(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-2">
                {hasConReportFilters && (
                  <button
                    type="button"
                    onClick={resetReportFilters}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>ফিল্টার রিসেট</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold cursor-pointer ${
                      viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    <Table2 className="h-3.5 w-3.5" />
                    <span>টেবিল</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('a4')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold cursor-pointer ${
                      viewMode === 'a4' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>A4 প্রিভিউ</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPrint(activePrintSpec)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-700 px-3.5 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>A4 প্রিন্ট / PDF</span>
                </button>
              </div>
            </div>
          </div>

          {/* Filtered Report Summary Strip */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {effectiveConCat === 'expense' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="p-4">
                  <div className="text-xs font-medium text-slate-500">
                    {reportSector !== 'all'
                      ? `${reportSector} খাতের মোট নির্মাণ ব্যয়`
                      : 'রিপোর্ট অনুযায়ী মোট নির্মাণ ব্যয়'}
                  </div>
                  <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
                    {formatTaka(reportTotals.exp)}
                  </div>
                </div>
                <div className="p-4 bg-rose-50/40">
                  <div className="text-xs font-semibold text-rose-900">মোট ব্যয়ের রেকর্ড</div>
                  <div className="mt-1 text-xl font-bold text-rose-900 tabular-nums">
                    {toBnDigits(reportFiltered.length)} টি
                  </div>
                </div>
              </div>
            ) : effectiveConCat === 'income' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="p-4">
                  <div className="text-xs font-medium text-slate-500">
                    {reportSector !== 'all'
                      ? `${reportSector} খাতের মোট নির্মাণ আয়`
                      : 'রিপোর্ট অনুযায়ী মোট নির্মাণ আয়'}
                  </div>
                  <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                    {formatTaka(reportTotals.inc)}
                  </div>
                </div>
                <div className="p-4 bg-emerald-50/40">
                  <div className="text-xs font-semibold text-emerald-900">মোট আয়ের রেকর্ড</div>
                  <div className="mt-1 text-xl font-bold text-emerald-900 tabular-nums">
                    {toBnDigits(reportFiltered.length)} টি
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="p-4">
                  <div className="text-xs font-medium text-slate-500">রিপোর্ট অনুযায়ী মোট নির্মাণ আয়</div>
                  <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                    {formatTaka(reportTotals.inc)}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-xs font-medium text-slate-500">রিপোর্ট অনুযায়ী মোট নির্মাণ ব্যয়</div>
                  <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
                    {formatTaka(reportTotals.exp)}
                  </div>
                </div>
                <div className="p-4 bg-amber-50/50">
                  <div className="text-xs font-semibold text-amber-950">নির্মাণ নিট স্থিতি</div>
                  <div className="mt-1 text-xl font-bold text-amber-900 tabular-nums">
                    {formatTaka(reportTotals.bal)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {viewMode === 'a4' ? (
            <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-200/70 p-4 sm:p-6">
              <div className="space-y-6 [&>.a4-sheet]:shadow-lg [&>.a4-sheet]:border [&>.a4-sheet]:border-slate-300">
                <A4PrintSheets
                  spec={activePrintSpec}
                  options={printOptions}
                  settings={settings}
                />
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
                {reportMode === 'sectorCombined' ? (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-amber-50/70 text-xs font-semibold text-amber-950">
                        <th className="px-4 py-3 text-left">নির্মাণ খাত</th>
                        <th className="px-4 py-3 text-center">এন্ট্রি</th>
                        {effectiveConCat !== 'expense' && (
                          <th className="px-4 py-3 text-right">মোট আয় (৳)</th>
                        )}
                        {effectiveConCat !== 'income' && (
                          <th className="px-4 py-3 text-right">মোট ব্যয় (৳)</th>
                        )}
                        {effectiveConCat === 'both' && (
                          <th className="px-4 py-3 text-right">অবশিষ্ট (৳)</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sectorCombinedRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={effectiveConCat === 'both' ? 5 : 3}
                            className="px-4 py-10 text-center text-sm text-slate-500"
                          >
                            এই ফিল্টারে কোনো নির্মাণ খাতের হিসাব পাওয়া যায়নি।
                          </td>
                        </tr>
                      ) : (
                        sectorCombinedRows.map((r) => (
                          <tr key={r.sector}>
                            <td className="px-4 py-2.5 font-semibold text-slate-900">{r.sector}</td>
                            <td className="px-4 py-2.5 text-center tabular-nums">
                              {toBnDigits(r.count)} টি
                            </td>
                            {effectiveConCat !== 'expense' && (
                              <td className="px-4 py-2.5 text-right font-semibold text-emerald-700 tabular-nums">
                                {formatTaka(r.income)}
                              </td>
                            )}
                            {effectiveConCat !== 'income' && (
                              <td className="px-4 py-2.5 text-right font-semibold text-rose-700 tabular-nums">
                                {formatTaka(r.expense)}
                              </td>
                            )}
                            {effectiveConCat === 'both' && (
                              <td className="px-4 py-2.5 text-right font-bold text-slate-900 tabular-nums">
                                {formatTaka(r.income - r.expense)}
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                    {sectorCombinedRows.length > 0 && (
                      <tfoot>
                        <tr className="border-t border-slate-200 bg-slate-50 font-bold">
                          <td colSpan={2} className="px-4 py-3 text-right text-slate-700">
                            {effectiveConCat === 'expense'
                              ? 'সর্বমোট নির্মাণ ব্যয়'
                              : effectiveConCat === 'income'
                                ? 'সর্বমোট নির্মাণ আয়'
                                : 'সর্বমোট'}
                          </td>
                          {effectiveConCat !== 'expense' && (
                            <td className="px-4 py-3 text-right text-emerald-800 tabular-nums">
                              {formatTaka(reportTotals.inc)}
                            </td>
                          )}
                          {effectiveConCat !== 'income' && (
                            <td className="px-4 py-3 text-right text-rose-800 tabular-nums">
                              {formatTaka(reportTotals.exp)}
                            </td>
                          )}
                          {effectiveConCat === 'both' && (
                            <td className="px-4 py-3 text-right text-slate-950 tabular-nums">
                              {formatTaka(reportTotals.bal)}
                            </td>
                          )}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-amber-50/70 text-xs font-semibold text-amber-950">
                        <th className="px-4 py-3 text-left">তারিখ</th>
                        {effectiveConCat === 'both' && (
                          <th className="px-4 py-3 text-center">ধরন</th>
                        )}
                        <th className="px-4 py-3 text-left">খাত</th>
                        <th className="px-4 py-3 text-left">
                          {effectiveConCat === 'income' ? 'দাতা / উৎস' : 'ব্যক্তি / ঠিকাদার'}
                        </th>
                        <th className="px-4 py-3 text-left">বিবরণ</th>
                        <th className="px-4 py-3 text-right">
                          {effectiveConCat === 'expense'
                            ? 'ব্যয় (৳)'
                            : effectiveConCat === 'income'
                              ? 'আয় (৳)'
                              : 'পরিমাণ (৳)'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reportFiltered.length === 0 ? (
                        <tr>
                          <td
                            colSpan={effectiveConCat === 'both' ? 6 : 5}
                            className="px-4 py-10 text-center text-sm text-slate-500"
                          >
                            {effectiveConCat === 'expense'
                              ? 'এই ফিল্টারে কোনো নির্মাণ ব্যয়ের রেকর্ড পাওয়া যায়নি।'
                              : effectiveConCat === 'income'
                                ? 'এই ফিল্টারে কোনো নির্মাণ আয়ের রেকর্ড পাওয়া যায়নি।'
                                : 'এই ফিল্টারে কোনো নির্মাণ হিসাব পাওয়া যায়নি।'}
                          </td>
                        </tr>
                      ) : (
                        reportFiltered.map((r, i) => (
                          <tr key={i}>
                            <td className="px-4 py-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                              {formatDateBn(r.date)}
                            </td>
                            {effectiveConCat === 'both' && (
                              <td
                                className={`px-4 py-2.5 text-center font-bold text-xs ${
                                  r.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                                }`}
                              >
                                {r.type === 'income' ? 'আয়' : 'ব্যয়'}
                              </td>
                            )}
                            <td className="px-4 py-2.5 font-semibold text-slate-900">{r.sector}</td>
                            <td className="px-4 py-2.5 text-slate-700">{r.person}</td>
                            <td className="px-4 py-2.5 text-slate-600">{r.note}</td>
                            <td
                              className={`px-4 py-2.5 text-right font-bold tabular-nums ${
                                r.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {formatTaka(r.amount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {(effectiveConCat === 'expense' || effectiveConCat === 'income') &&
                      reportFiltered.length > 0 && (
                        <tfoot>
                          <tr className="border-t border-slate-200 bg-slate-50 font-bold">
                            <td colSpan={4} className="px-4 py-3 text-right text-slate-700">
                              {effectiveConCat === 'expense'
                                ? 'সর্বমোট নির্মাণ ব্যয়'
                                : 'সর্বমোট নির্মাণ আয়'}
                            </td>
                            <td
                              className={`px-4 py-3 text-right tabular-nums ${
                                effectiveConCat === 'expense' ? 'text-rose-700' : 'text-emerald-700'
                              }`}
                            >
                              {formatTaka(
                                effectiveConCat === 'expense' ? reportTotals.exp : reportTotals.inc,
                              )}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'sectors' && (
        <div className="space-y-4">
          {canManageCategories && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSector.trim()) return;
                onAddSector(newSector.trim());
                setNewSector('');
              }}
              className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row gap-3"
            >
              <input
                type="text"
                value={newSector}
                onChange={(e) => setNewSector(e.target.value)}
                placeholder="নতুন নির্মাণ খাতের নাম লিখুন..."
                className="flex-1 h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-amber-600 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-5 text-sm font-semibold text-white hover:bg-amber-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>খাত যুক্ত করুন</span>
              </button>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {sectors.map((s, idx) => (
              <div key={s} className="flex items-center justify-between gap-3 px-5 py-3">
                <span className="text-sm font-semibold text-slate-900">
                  {toBnDigits(idx + 1)}. {s}
                </span>
                {canManageCategories && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onRenameSector(idx)}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <PenLine className="h-3.5 w-3.5" />
                      <span>নাম পরিবর্তন</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSector(idx)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
