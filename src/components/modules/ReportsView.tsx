import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  Eye,
  Printer,
  RotateCcw,
  Search,
  Table2,
} from 'lucide-react';
import { BENGALI_MONTHS } from '../../constants/institution';
import type {
  AnnualMonthRow,
  ExpenseRecord,
  IncomeRecord,
  InstitutionSettings,
  LedgerRow,
  MonthlyRecord,
  PrintOptions,
  PrintSpec,
  SectorCombinedRow,
  SectorSingleRow,
} from '../../types/accounting';
import {
  exportCsv,
  formatDateBn,
  formatTaka,
  getMonthBounds,
  numberToBengaliWords,
  offsetDateIso,
  toBnDigits,
  toEnDigits,
  todayIso,
} from '../../utils/bengali';
import { A4PrintSheets } from '../print/A4PrintSheets';
import { PrintOptionsBar } from '../print/PrintOptionsBar';
import { BengaliDateInput } from '../ui/BengaliDateInput';
import { PageHeader } from '../ui/PageHeader';
import { PaginationBar } from '../ui/PaginationBar';

type GeneralReportMode =
  | 'all'
  | 'date'
  | 'month'
  | 'year'
  | 'sector'
  | 'sectorIncome'
  | 'sectorExpense'
  | 'sectorCombined';

const MODE_LABELS: Record<GeneralReportMode, string> = {
  all: 'সকল হিসাব (লেজার)',
  date: 'তারিখভিত্তিক হিসাব',
  month: 'মাসিক রিপোর্ট',
  year: 'বার্ষিক সারসংক্ষেপ',
  sector: 'খাতভিত্তিক লেজার',
  sectorIncome: 'খাতভিত্তিক আয়',
  sectorExpense: 'খাতভিত্তিক ব্যয়',
  sectorCombined: 'সমন্বিত খাত হিসাব',
};

interface ReportsViewProps {
  incomeData: IncomeRecord[];
  expenseData: ExpenseRecord[];
  monthlyData: MonthlyRecord[];
  incomeSectors: string[];
  expenseSectors: string[];
  printOptions: PrintOptions;
  settings: InstitutionSettings;
  onPrintOptionsChange: (next: PrintOptions) => void;
  onPrint: (spec: PrintSpec) => void;
}

export function ReportsView({
  incomeData,
  expenseData,
  monthlyData,
  incomeSectors,
  expenseSectors,
  printOptions,
  settings,
  onPrintOptionsChange,
  onPrint,
}: ReportsViewProps) {
  const [mode, setMode] = useState<GeneralReportMode>('all');
  const [category, setCategory] = useState<'both' | 'income' | 'expense'>('both');
  const [periodScope, setPeriodScope] = useState<'all' | 'date' | 'month' | 'year'>('all');
  const [fromDate, setFromDate] = useState(`${new Date().getFullYear()}-01-01`);
  const [toDate, setToDate] = useState(todayIso());
  const [monthNum, setMonthNum] = useState(new Date().getMonth() + 1);
  const [yearStr, setYearStr] = useState(String(new Date().getFullYear()));
  const [selectedSector, setSelectedSector] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'a4'>('table');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const effectiveCategory: 'both' | 'income' | 'expense' =
    mode === 'sectorIncome' ? 'income' : mode === 'sectorExpense' ? 'expense' : category;

  const isLockedSingleDirection = mode === 'sectorIncome' || mode === 'sectorExpense';

  const allSectors = useMemo(() => {
    const set = new Set<string>();
    if (effectiveCategory !== 'expense') {
      incomeSectors.forEach((s) => set.add(s));
      incomeData.forEach((r) => r.sector && set.add(r.sector));
      monthlyData.forEach((r) => r.type === 'income' && r.sector && set.add(r.sector));
    }
    if (effectiveCategory !== 'income') {
      expenseSectors.forEach((s) => set.add(s));
      expenseData.forEach((r) => r.sector && set.add(r.sector));
      monthlyData.forEach((r) => r.type === 'expense' && r.sector && set.add(r.sector));
    }
    return Array.from(set);
  }, [effectiveCategory, incomeSectors, expenseSectors, incomeData, expenseData, monthlyData]);

  // Clear stale selectedSector whenever category/mode narrows available sectors
  useEffect(() => {
    if (selectedSector && !allSectors.includes(selectedSector)) {
      setSelectedSector('');
    }
  }, [selectedSector, allSectors]);

  const handleModeChange = (nextMode: GeneralReportMode) => {
    setMode(nextMode);
    if (nextMode === 'date') setPeriodScope('date');
    else if (nextMode === 'month') setPeriodScope('month');
    else if (nextMode === 'year') setPeriodScope('year');
    else if (nextMode === 'all') setPeriodScope('all');
  };

  const resetFilters = () => {
    setCategory('both');
    setSelectedSector('');
    setSearch('');
    setPeriodScope(
      mode === 'date' ? 'date' : mode === 'month' ? 'month' : mode === 'year' ? 'year' : 'all',
    );
  };

  const hasActiveFilters =
    Boolean(selectedSector) ||
    Boolean(search.trim()) ||
    category !== 'both' ||
    (mode !== 'date' && mode !== 'month' && mode !== 'year' && periodScope !== 'all');

  const activePeriodLabel = useMemo(() => {
    const scope =
      mode === 'date' ? 'date' : mode === 'month' ? 'month' : mode === 'year' ? 'year' : periodScope;
    const yr = toEnDigits(yearStr).trim() || String(new Date().getFullYear());
    if (scope === 'date') {
      return `সময়কাল: ${formatDateBn(fromDate)} থেকে ${formatDateBn(toDate)}`;
    }
    if (scope === 'month') {
      return `মাস: ${BENGALI_MONTHS[monthNum - 1]} ${toBnDigits(yr)}`;
    }
    if (scope === 'year') {
      return `সন: ${toBnDigits(yr)}`;
    }
    return '';
  }, [mode, periodScope, fromDate, toDate, monthNum, yearStr]);

  const buildScopedSubtitle = (fallback: string) => {
    const parts: string[] = [];
    if (selectedSector) parts.push(`খাত: ${selectedSector}`);
    if (activePeriodLabel) parts.push(activePeriodLabel);
    if (search.trim()) parts.push(`অনুসন্ধান: "${search.trim()}"`);
    return parts.length ? parts.join(' · ') : fallback;
  };

  // Unified filtered source datasets (respecting effectiveCategory, selectedSector, and period)
  const filteredSources = useMemo(() => {
    const scope =
      mode === 'date' ? 'date' : mode === 'month' ? 'month' : mode === 'year' ? 'year' : periodScope;
    const yr = toEnDigits(yearStr).trim() || String(new Date().getFullYear());
    const prefix = `${yr}-${String(monthNum).padStart(2, '0')}`;
    const label = `${BENGALI_MONTHS[monthNum - 1]} ${yr}`;

    let inc = effectiveCategory === 'expense' ? [] : [...incomeData];
    let exp = effectiveCategory === 'income' ? [] : [...expenseData];
    let mon = monthlyData.filter((r) =>
      effectiveCategory === 'income'
        ? r.type === 'income'
        : effectiveCategory === 'expense'
          ? r.type === 'expense'
          : true,
    );

    if (selectedSector) {
      inc = inc.filter((r) => r.sector === selectedSector);
      exp = exp.filter((r) => r.sector === selectedSector);
      mon = mon.filter((r) => r.sector === selectedSector);
    }

    if (scope === 'date' && fromDate && toDate && fromDate <= toDate) {
      inc = inc.filter((r) => r.date >= fromDate && r.date <= toDate);
      exp = exp.filter((r) => r.date >= fromDate && r.date <= toDate);
      mon = mon.filter((r) => r.date >= fromDate && r.date <= toDate);
    } else if (scope === 'month') {
      inc = inc.filter((r) => r.date.startsWith(prefix));
      exp = exp.filter((r) => r.date.startsWith(prefix));
      mon = mon.filter((r) => r.monthYear === label || r.date.startsWith(prefix));
    } else if (scope === 'year') {
      inc = inc.filter((r) => r.date.startsWith(yr));
      exp = exp.filter((r) => r.date.startsWith(yr));
      mon = mon.filter(
        (r) => (r.monthYear && r.monthYear.endsWith(yr)) || r.date.startsWith(yr),
      );
    }

    return { inc, exp, mon };
  }, [
    incomeData,
    expenseData,
    monthlyData,
    mode,
    periodScope,
    effectiveCategory,
    selectedSector,
    fromDate,
    toDate,
    monthNum,
    yearStr,
  ]);

  const detailedLedger = useMemo(() => {
    const { inc, exp, mon } = filteredSources;

    const rows: LedgerRow[] = [];
    if (effectiveCategory !== 'expense') {
      mon
        .filter((r) => r.type === 'income')
        .forEach((r) =>
          rows.push({
            type: 'income',
            date: r.date,
            bookNo: '—',
            receiptRange: 'মাসিক',
            sector: r.sector,
            details: r.title || '—',
            amount: Number(r.amount || 0),
            source: 'monthly',
          }),
        );
      inc.forEach((r) =>
        rows.push({
          type: 'income',
          date: r.date,
          bookNo: r.bookNo,
          receiptRange: r.receiptRange,
          sector: r.sector,
          details: r.donor || '—',
          amount: Number(r.amount || 0),
          source: 'daily',
        }),
      );
    }

    if (effectiveCategory !== 'income') {
      mon
        .filter((r) => r.type === 'expense')
        .forEach((r) =>
          rows.push({
            type: 'expense',
            date: r.date,
            bookNo: '—',
            receiptRange: 'মাসিক',
            sector: r.sector,
            details: r.title || '—',
            receiver: r.title || '—',
            note: r.monthYear,
            amount: Number(r.amount || 0),
            source: 'monthly',
          }),
        );
      exp.forEach((r) =>
        rows.push({
          type: 'expense',
          date: r.date,
          bookNo: '—',
          receiptRange: '—',
          sector: r.sector,
          details: `${r.receiver}${r.note && r.note !== '-' ? ` — ${r.note}` : ''}`,
          receiver: r.receiver,
          note: r.note,
          amount: Number(r.amount || 0),
          source: 'daily',
        }),
      );
    }

    rows.sort((a, b) => a.date.localeCompare(b.date));

    const q = search.trim().toLowerCase();
    const filteredRows = q
      ? rows.filter((r) =>
          [r.date, r.bookNo, r.receiptRange, r.sector, r.details, r.receiver, r.note]
            .join(' ')
            .toLowerCase()
            .includes(q),
        )
      : rows;

    const totalIncome = filteredRows
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + r.amount, 0);
    const totalExpense = filteredRows
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + r.amount, 0);

    return { rows: filteredRows, totalIncome, totalExpense };
  }, [filteredSources, effectiveCategory, search]);

  useEffect(() => {
    setPage(1);
  }, [mode, category, periodScope, fromDate, toDate, monthNum, yearStr, selectedSector, search]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return detailedLedger.rows.slice(start, start + pageSize);
  }, [detailedLedger.rows, page, pageSize]);

  const annualSummary = useMemo(() => {
    const yr = toEnDigits(yearStr).trim() || String(new Date().getFullYear());
    const { inc, exp, mon } = filteredSources;
    const months: AnnualMonthRow[] = BENGALI_MONTHS.map((monthName, idx) => {
      const mPrefix = `${yr}-${String(idx + 1).padStart(2, '0')}`;
      const mLabel = `${monthName} ${yr}`;
      let income = 0;
      let expense = 0;

      if (effectiveCategory !== 'expense') {
        inc.forEach((r) => {
          if (r.date?.startsWith(mPrefix)) income += Number(r.amount || 0);
        });
      }
      if (effectiveCategory !== 'income') {
        exp.forEach((r) => {
          if (r.date?.startsWith(mPrefix)) expense += Number(r.amount || 0);
        });
      }
      mon.forEach((r) => {
        if (r.monthYear === mLabel || (!r.monthYear && r.date?.startsWith(mPrefix))) {
          if (r.type === 'income' && effectiveCategory !== 'expense') {
            income += Number(r.amount || 0);
          } else if (r.type === 'expense' && effectiveCategory !== 'income') {
            expense += Number(r.amount || 0);
          }
        }
      });

      return { monthIndex: idx + 1, monthName, income, expense };
    });

    const totalIncome = months.reduce((s, m) => s + m.income, 0);
    const totalExpense = months.reduce((s, m) => s + m.expense, 0);
    return { year: yr, months, totalIncome, totalExpense };
  }, [filteredSources, yearStr, effectiveCategory]);

  const sectorSummaries = useMemo(() => {
    const { inc, exp, mon } = filteredSources;
    const map = new Map<
      string,
      {
        sector: string;
        income: number;
        expense: number;
        count: number;
        incCount: number;
        expCount: number;
      }
    >();
    const ensure = (sec: string) => {
      const key = sec?.trim() || 'অন্যান্য';
      let obj = map.get(key);
      if (!obj) {
        obj = { sector: key, income: 0, expense: 0, count: 0, incCount: 0, expCount: 0 };
        map.set(key, obj);
      }
      return obj;
    };

    inc.forEach((r) => {
      const e = ensure(r.sector);
      e.income += Number(r.amount || 0);
      e.count += 1;
      e.incCount += 1;
    });
    exp.forEach((r) => {
      const e = ensure(r.sector);
      e.expense += Number(r.amount || 0);
      e.count += 1;
      e.expCount += 1;
    });
    mon.forEach((r) => {
      const e = ensure(r.sector);
      if (r.type === 'income') {
        e.income += Number(r.amount || 0);
        e.incCount += 1;
      } else {
        e.expense += Number(r.amount || 0);
        e.expCount += 1;
      }
      e.count += 1;
    });

    const all = Array.from(map.values()).filter((e) => e.income > 0 || e.expense > 0);
    const totalIncome = all.reduce((s, e) => s + e.income, 0);
    const totalExpense = all.reduce((s, e) => s + e.expense, 0);

    const incomeOnly: SectorSingleRow[] = all
      .filter((e) => e.income > 0)
      .sort((a, b) => b.income - a.income)
      .map((e) => ({
        sector: e.sector,
        count: e.incCount,
        share: totalIncome > 0 ? (e.income / totalIncome) * 100 : 0,
        amount: e.income,
      }));

    const expenseOnly: SectorSingleRow[] = all
      .filter((e) => e.expense > 0)
      .sort((a, b) => b.expense - a.expense)
      .map((e) => ({
        sector: e.sector,
        count: e.expCount,
        share: totalExpense > 0 ? (e.expense / totalExpense) * 100 : 0,
        amount: e.expense,
      }));

    const combined: SectorCombinedRow[] = all
      .sort((a, b) => b.income + b.expense - (a.income + a.expense))
      .map((e) => ({
        sector: e.sector,
        count: e.count,
        income: e.income,
        expense: e.expense,
      }));

    return { incomeOnly, expenseOnly, combined, totalIncome, totalExpense };
  }, [filteredSources]);

  const activePrintSpec = useMemo<PrintSpec>(() => {
    const sectorPrefix = selectedSector ? `${selectedSector} খাতের ` : '';

    if (mode === 'year') {
      const annualTitle =
        effectiveCategory === 'expense'
          ? `${sectorPrefix}বার্ষিক ব্যয়ের সারসংক্ষেপ রিপোর্ট`
          : effectiveCategory === 'income'
            ? `${sectorPrefix}বার্ষিক আয়ের সারসংক্ষেপ রিপোর্ট`
            : `${sectorPrefix}বার্ষিক আয়-ব্যয় মাসিক সারসংক্ষেপ রিপোর্ট`;
      const annualSubtitle = buildScopedSubtitle(
        `শিক্ষাবর্ষ / সন: ${toBnDigits(annualSummary.year)}`,
      );
      return {
        kind: 'general-annual',
        title: annualTitle,
        subtitle: annualSubtitle,
        category: effectiveCategory,
        year: annualSummary.year,
        months: annualSummary.months,
        totalIncome: annualSummary.totalIncome,
        totalExpense: annualSummary.totalExpense,
      };
    }

    if (mode === 'sectorIncome') {
      return {
        kind: 'general-sector-single',
        title: selectedSector
          ? `${selectedSector} খাতের আয়ের সারসংক্ষেপ`
          : 'খাতভিত্তিক আয়ের সারসংক্ষেপ রিপোর্ট',
        subtitle: buildScopedSubtitle('সকল সংরক্ষিত আয়ের খাতওয়ারী বিশ্লেষণ'),
        direction: 'income',
        rows: sectorSummaries.incomeOnly,
        total: sectorSummaries.totalIncome,
      };
    }

    if (mode === 'sectorExpense') {
      return {
        kind: 'general-sector-single',
        title: selectedSector
          ? `${selectedSector} খাতের ব্যয়ের সারসংক্ষেপ`
          : 'খাতভিত্তিক ব্যয়ের সারসংক্ষেপ রিপোর্ট',
        subtitle: buildScopedSubtitle('সকল সংরক্ষিত ব্যয়ের খাতওয়ারী বিশ্লেষণ'),
        direction: 'expense',
        rows: sectorSummaries.expenseOnly,
        total: sectorSummaries.totalExpense,
      };
    }

    if (mode === 'sectorCombined') {
      if (effectiveCategory === 'income') {
        return {
          kind: 'general-sector-single',
          title: selectedSector
            ? `${selectedSector} খাতের আয়ের সারসংক্ষেপ`
            : 'খাতভিত্তিক আয়ের সারসংক্ষেপ রিপোর্ট',
          subtitle: buildScopedSubtitle('সকল সংরক্ষিত আয়ের খাতওয়ারী বিশ্লেষণ'),
          direction: 'income',
          rows: sectorSummaries.incomeOnly,
          total: sectorSummaries.totalIncome,
        };
      }
      if (effectiveCategory === 'expense') {
        return {
          kind: 'general-sector-single',
          title: selectedSector
            ? `${selectedSector} খাতের ব্যয়ের সারসংক্ষেপ`
            : 'খাতভিত্তিক ব্যয়ের সারসংক্ষেপ রিপোর্ট',
          subtitle: buildScopedSubtitle('সকল সংরক্ষিত ব্যয়ের খাতওয়ারী বিশ্লেষণ'),
          direction: 'expense',
          rows: sectorSummaries.expenseOnly,
          total: sectorSummaries.totalExpense,
        };
      }
      return {
        kind: 'general-sector-combined',
        title: selectedSector
          ? `${selectedSector} খাতের আয়-ব্যয় সারসংক্ষেপ`
          : 'খাতভিত্তিক সমন্বিত আয়-ব্যয় সারসংক্ষেপ',
        subtitle: buildScopedSubtitle('প্রতিটি খাতের মোট আয়, ব্যয় ও অবশিষ্ট স্থিতি'),
        rows: sectorSummaries.combined,
        totalIncome: sectorSummaries.totalIncome,
        totalExpense: sectorSummaries.totalExpense,
      };
    }

    const title =
      effectiveCategory === 'income'
        ? `${sectorPrefix}আয়ের বিস্তারিত হিসাব বিবরণী`
        : effectiveCategory === 'expense'
          ? `${sectorPrefix}ব্যয়ের বিস্তারিত হিসাব বিবরণী`
          : `${sectorPrefix}আয় ও ব্যয়ের বিস্তারিত হিসাব বিবরণী`;
    const subtitle = buildScopedSubtitle('সকল সংরক্ষিত হিসাব');

    return {
      kind: 'general-detailed',
      title,
      subtitle,
      category: effectiveCategory,
      rows: detailedLedger.rows,
      totalIncome: detailedLedger.totalIncome,
      totalExpense: detailedLedger.totalExpense,
    };
  }, [
    mode,
    effectiveCategory,
    selectedSector,
    annualSummary,
    sectorSummaries,
    detailedLedger,
    activePeriodLabel,
    search,
  ]);

  const applyPreset = (preset: 'today' | '7d' | 'thisMonth' | 'lastMonth' | 'thisYear') => {
    const today = todayIso();
    const now = new Date();
    setPeriodScope('date');
    if (preset === 'today') {
      setFromDate(today);
      setToDate(today);
    } else if (preset === '7d') {
      setFromDate(offsetDateIso(-6));
      setToDate(today);
    } else if (preset === 'thisMonth') {
      const b = getMonthBounds(now.getFullYear(), now.getMonth() + 1);
      setFromDate(b.start);
      setToDate(b.end);
    } else if (preset === 'lastMonth') {
      const prevM = now.getMonth() === 0 ? 12 : now.getMonth();
      const prevY = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      const b = getMonthBounds(prevY, prevM);
      setFromDate(b.start);
      setToDate(b.end);
    } else if (preset === 'thisYear') {
      setFromDate(`${now.getFullYear()}-01-01`);
      setToDate(today);
    }
  };

  const handleExportCsv = () => {
    const sectorTag = selectedSector ? `_${selectedSector.replace(/\s+/g, '_')}` : '';

    if (mode === 'year') {
      if (effectiveCategory === 'expense') {
        exportCsv(
          `Madrasah_Annual_Expense${sectorTag}_${annualSummary.year}.csv`,
          ['মাস', 'মোট ব্যয় (৳)'],
          annualSummary.months.map((m) => [m.monthName, m.expense]),
        );
        return;
      }
      if (effectiveCategory === 'income') {
        exportCsv(
          `Madrasah_Annual_Income${sectorTag}_${annualSummary.year}.csv`,
          ['মাস', 'মোট আয় (৳)'],
          annualSummary.months.map((m) => [m.monthName, m.income]),
        );
        return;
      }
      exportCsv(
        `Madrasah_Annual${sectorTag}_${annualSummary.year}.csv`,
        ['মাস', 'আয়', 'ব্যয়', 'অবশিষ্ট'],
        annualSummary.months.map((m) => [m.monthName, m.income, m.expense, m.income - m.expense]),
      );
      return;
    }

    if (
      mode === 'sectorIncome' ||
      (mode === 'sectorCombined' && effectiveCategory === 'income')
    ) {
      exportCsv(
        `Madrasah_Sector_Income${sectorTag}_Summary.csv`,
        ['খাত', 'এন্ট্রি সংখ্যা', 'শতাংশ (%)', 'মোট আয়', 'কথায়'],
        sectorSummaries.incomeOnly.map((r) => [
          r.sector,
          r.count,
          r.share.toFixed(1),
          r.amount,
          numberToBengaliWords(r.amount),
        ]),
      );
      return;
    }

    if (
      mode === 'sectorExpense' ||
      (mode === 'sectorCombined' && effectiveCategory === 'expense')
    ) {
      exportCsv(
        `Madrasah_Sector_Expense${sectorTag}_Summary.csv`,
        ['খাত', 'এন্ট্রি সংখ্যা', 'শতাংশ (%)', 'মোট ব্যয়', 'কথায়'],
        sectorSummaries.expenseOnly.map((r) => [
          r.sector,
          r.count,
          r.share.toFixed(1),
          r.amount,
          numberToBengaliWords(r.amount),
        ]),
      );
      return;
    }

    if (mode === 'sectorCombined') {
      exportCsv(
        `Madrasah_Sector_Combined${sectorTag}_Summary.csv`,
        ['খাত', 'এন্ট্রি', 'মোট আয়', 'মোট ব্যয়', 'অবশিষ্ট'],
        sectorSummaries.combined.map((r) => [
          r.sector,
          r.count,
          r.income,
          r.expense,
          r.income - r.expense,
        ]),
      );
      return;
    }

    if (effectiveCategory === 'expense') {
      exportCsv(
        `Madrasah_Expense${sectorTag}_Report_${todayIso()}.csv`,
        ['তারিখ', 'ব্যয়ের খাত', 'গ্রহীতা', 'বিবরণ / নোট', 'ব্যয় (৳)'],
        detailedLedger.rows.map((r) => [
          r.date,
          r.sector,
          r.receiver || r.details,
          r.note || '—',
          r.amount,
        ]),
      );
      return;
    }
    if (effectiveCategory === 'income') {
      exportCsv(
        `Madrasah_Income${sectorTag}_Report_${todayIso()}.csv`,
        ['তারিখ', 'বই নং', 'রশিদ', 'আয়ের খাত', 'দাতা / উৎস', 'আয় (৳)'],
        detailedLedger.rows.map((r) => [
          r.date,
          r.bookNo,
          r.receiptRange,
          r.sector,
          r.details,
          r.amount,
        ]),
      );
      return;
    }
    exportCsv(
      `Madrasah_Ledger${sectorTag}_Report_${todayIso()}.csv`,
      ['তারিখ', 'ধরন', 'বই নং', 'রশিদ', 'খাত', 'বিবরণ / ব্যক্তি', 'আয়', 'ব্যয়'],
      detailedLedger.rows.map((r) => [
        r.date,
        r.type === 'income' ? 'আয়' : 'ব্যয়',
        r.bookNo,
        r.receiptRange,
        r.sector,
        r.details,
        r.type === 'income' ? r.amount : 0,
        r.type === 'expense' ? r.amount : 0,
      ]),
    );
  };

  const isSummaryMode =
    mode === 'year' ||
    mode === 'sectorIncome' ||
    mode === 'sectorExpense' ||
    mode === 'sectorCombined';

  const isExpenseOnly = effectiveCategory === 'expense';
  const isIncomeOnly = effectiveCategory === 'income';
  const activePeriodScope =
    mode === 'date' ? 'date' : mode === 'month' ? 'month' : mode === 'year' ? 'year' : periodScope;

  const activeCount =
    mode === 'sectorExpense' || (mode === 'sectorCombined' && effectiveCategory === 'expense')
      ? sectorSummaries.expenseOnly.length
      : mode === 'sectorIncome' || (mode === 'sectorCombined' && effectiveCategory === 'income')
        ? sectorSummaries.incomeOnly.length
        : mode === 'year'
          ? annualSummary.months.filter((m) =>
              effectiveCategory === 'expense'
                ? m.expense > 0
                : effectiveCategory === 'income'
                  ? m.income > 0
                  : m.income > 0 || m.expense > 0,
            ).length
          : detailedLedger.rows.length;

  const summaryIncome =
    mode === 'year'
      ? annualSummary.totalIncome
      : mode === 'sectorIncome'
        ? sectorSummaries.totalIncome
        : mode === 'sectorExpense'
          ? 0
          : mode === 'sectorCombined'
            ? sectorSummaries.totalIncome
            : detailedLedger.totalIncome;

  const summaryExpense =
    mode === 'year'
      ? annualSummary.totalExpense
      : mode === 'sectorIncome'
        ? 0
        : mode === 'sectorExpense'
          ? sectorSummaries.totalExpense
          : mode === 'sectorCombined'
            ? sectorSummaries.totalExpense
            : detailedLedger.totalExpense;

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'রিপোর্ট ও দলিলাদি', 'রিপোর্ট ও লেজার']}
        title="রিপোর্ট, লেজার ও A4 প্রিন্ট স্টুডিও"
        subtitle="সকল হিসাব, তারিখভিত্তিক, মাসিক, বার্ষিক ও খাতভিত্তিক পূর্ণাঙ্গ বিবরণী এবং A4 PDF প্রিন্ট"
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              <span>CSV এক্সপোর্ট</span>
            </button>
            <button
              type="button"
              onClick={() => onPrint(activePrintSpec)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-700 px-4 text-xs sm:text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" />
              <span>A4 প্রিন্ট / PDF</span>
            </button>
          </>
        }
      />

      {/* Filter & Mode Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(MODE_LABELS) as GeneralReportMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleModeChange(m)}
              className={`h-9 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mode === m
                  ? 'bg-blue-700 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>

        {/* Universal & mode-specific filter controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-slate-100 pt-4">
          {!isLockedSingleDirection && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">হিসাবের ধরন</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'both' | 'income' | 'expense')}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="both">আয় ও ব্যয় (সমন্বিত)</option>
                <option value="income">শুধু আয়</option>
                <option value="expense">শুধু ব্যয়</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">খাত বাছাই</label>
            <select
              value={selectedSector}
              onChange={(e) => setSelectedSector(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              <option value="">
                {effectiveCategory === 'expense'
                  ? 'সকল ব্যয়ের খাত'
                  : effectiveCategory === 'income'
                    ? 'সকল আয়ের খাত'
                    : 'সকল খাত'}
              </option>
              {allSectors.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {mode !== 'date' && mode !== 'month' && mode !== 'year' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">সময়কাল</label>
              <select
                value={periodScope}
                onChange={(e) =>
                  setPeriodScope(e.target.value as 'all' | 'date' | 'month' | 'year')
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

          {activePeriodScope === 'date' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  শুরুর তারিখ
                </label>
                <BengaliDateInput value={fromDate} onChange={setFromDate} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  শেষ তারিখ
                </label>
                <BengaliDateInput value={toDate} onChange={setToDate} />
              </div>
            </>
          )}

          {(activePeriodScope === 'month' || activePeriodScope === 'year') && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">সন / বছর</label>
              <input
                type="text"
                value={yearStr}
                onChange={(e) => setYearStr(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums"
              />
            </div>
          )}

          {activePeriodScope === 'month' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">মাস</label>
              <select
                value={monthNum}
                onChange={(e) => setMonthNum(Number(e.target.value))}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                {BENGALI_MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!isSummaryMode && (
            <div className="md:col-span-2 lg:col-span-1">
              <label className="block text-xs font-medium text-slate-600 mb-1">অনুসন্ধান</label>
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="বই, রশিদ, খাত বা বিবরণ..."
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900"
                />
              </div>
            </div>
          )}
        </div>

        {(activePeriodScope === 'date' || hasActiveFilters) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {activePeriodScope === 'date' ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500">দ্রুত সময়কাল:</span>
                {[
                  { id: 'today', label: 'আজ' },
                  { id: '7d', label: 'গত ৭ দিন' },
                  { id: 'thisMonth', label: 'চলতি মাস' },
                  { id: 'lastMonth', label: 'গত মাস' },
                  { id: 'thisYear', label: 'চলতি বছর' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      applyPreset(p.id as 'today' | '7d' | 'thisMonth' | 'lastMonth' | 'thisYear')
                    }
                    className="h-7 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-xs font-medium text-blue-800">
                সক্রিয় ফিল্টার:{' '}
                <span className="font-semibold">
                  {selectedSector ? `খাত "${selectedSector}"` : 'সকল খাত'}
                  {effectiveCategory === 'expense'
                    ? ' · শুধু ব্যয়'
                    : effectiveCategory === 'income'
                      ? ' · শুধু আয়'
                      : ''}
                  {activePeriodLabel ? ` · ${activePeriodLabel}` : ''}
                </span>
              </div>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>ফিল্টার রিসেট</span>
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <PrintOptionsBar options={printOptions} onChange={onPrintOptionsChange} compact />
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>ইন্টারঅ্যাক্টিভ টেবিল</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('a4')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold cursor-pointer ${
                viewMode === 'a4' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>A4 প্রিভিউ</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary Totals Strip */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {isExpenseOnly ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-4">
              <div className="text-xs font-medium text-slate-500">
                {selectedSector
                  ? `${selectedSector} খাতের মোট ব্যয়`
                  : 'রিপোর্ট অনুযায়ী মোট ব্যয়'}
              </div>
              <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
                {formatTaka(summaryExpense)}
              </div>
            </div>
            <div className="p-4 bg-rose-50/40">
              <div className="text-xs font-semibold text-rose-900">
                {mode === 'sectorExpense' ||
                (mode === 'sectorCombined' && effectiveCategory === 'expense')
                  ? 'সক্রিয় ব্যয়ের খাত'
                  : mode === 'year'
                    ? 'ব্যয় হয়েছে এমন মাস'
                    : 'মোট ব্যয়ের রেকর্ড'}
              </div>
              <div className="mt-1 text-xl font-bold text-rose-900 tabular-nums">
                {toBnDigits(activeCount)} টি
              </div>
            </div>
          </div>
        ) : isIncomeOnly ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-4">
              <div className="text-xs font-medium text-slate-500">
                {selectedSector
                  ? `${selectedSector} খাতের মোট আয়`
                  : 'রিপোর্ট অনুযায়ী মোট আয়'}
              </div>
              <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                {formatTaka(summaryIncome)}
              </div>
            </div>
            <div className="p-4 bg-emerald-50/40">
              <div className="text-xs font-semibold text-emerald-900">
                {mode === 'sectorIncome' ||
                (mode === 'sectorCombined' && effectiveCategory === 'income')
                  ? 'সক্রিয় আয়ের খাত'
                  : mode === 'year'
                    ? 'আয় হয়েছে এমন মাস'
                    : 'মোট আয়ের রেকর্ড'}
              </div>
              <div className="mt-1 text-xl font-bold text-emerald-900 tabular-nums">
                {toBnDigits(activeCount)} টি
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
            <div className="p-4">
              <div className="text-xs font-medium text-slate-500">রিপোর্ট অনুযায়ী মোট আয়</div>
              <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                {formatTaka(summaryIncome)}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs font-medium text-slate-500">রিপোর্ট অনুযায়ী মোট ব্যয়</div>
              <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
                {formatTaka(summaryExpense)}
              </div>
            </div>
            <div className="p-4 bg-blue-50/40">
              <div className="text-xs font-semibold text-blue-900">নিট স্থিতি / অবশিষ্ট</div>
              <div className="mt-1 text-xl font-bold text-blue-900 tabular-nums">
                {formatTaka(summaryIncome - summaryExpense)}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Data View: A4 or Interactive Table */}
      {viewMode === 'a4' ? (
        <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-200/75 p-4 sm:p-6">
          <div className="space-y-6 [&>.a4-sheet]:shadow-lg [&>.a4-sheet]:border [&>.a4-sheet]:border-slate-300">
            <A4PrintSheets spec={activePrintSpec} options={printOptions} settings={settings} />
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            {mode === 'year' && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 text-left">মাস</th>
                    {effectiveCategory !== 'expense' && (
                      <th className="px-4 py-3 text-right">মোট আয় (৳)</th>
                    )}
                    {effectiveCategory !== 'income' && (
                      <th className="px-4 py-3 text-right">মোট ব্যয় (৳)</th>
                    )}
                    {effectiveCategory === 'both' && (
                      <th className="px-4 py-3 text-right">অবশিষ্ট (৳)</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {annualSummary.months.map((m) => (
                    <tr key={m.monthIndex} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {m.monthName} {toBnDigits(annualSummary.year)}
                      </td>
                      {effectiveCategory !== 'expense' && (
                        <td className="px-4 py-2.5 text-right font-semibold text-emerald-700 tabular-nums">
                          {formatTaka(m.income)}
                        </td>
                      )}
                      {effectiveCategory !== 'income' && (
                        <td className="px-4 py-2.5 text-right font-semibold text-rose-700 tabular-nums">
                          {formatTaka(m.expense)}
                        </td>
                      )}
                      {effectiveCategory === 'both' && (
                        <td className="px-4 py-2.5 text-right font-bold text-slate-900 tabular-nums">
                          {formatTaka(m.income - m.expense)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-50 font-bold">
                    <td className="px-4 py-3 text-right text-slate-700">
                      {effectiveCategory === 'expense'
                        ? 'বার্ষিক সর্বমোট ব্যয়'
                        : effectiveCategory === 'income'
                          ? 'বার্ষিক সর্বমোট আয়'
                          : 'বার্ষিক সর্বমোট'}
                    </td>
                    {effectiveCategory !== 'expense' && (
                      <td className="px-4 py-3 text-right text-emerald-800 tabular-nums">
                        {formatTaka(annualSummary.totalIncome)}
                      </td>
                    )}
                    {effectiveCategory !== 'income' && (
                      <td className="px-4 py-3 text-right text-rose-800 tabular-nums">
                        {formatTaka(annualSummary.totalExpense)}
                      </td>
                    )}
                    {effectiveCategory === 'both' && (
                      <td className="px-4 py-3 text-right text-slate-950 tabular-nums">
                        {formatTaka(annualSummary.totalIncome - annualSummary.totalExpense)}
                      </td>
                    )}
                  </tr>
                </tfoot>
              </table>
            )}

            {(mode === 'sectorIncome' || mode === 'sectorExpense') && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 text-left">খাতের নাম</th>
                    <th className="px-4 py-3 text-center">এন্ট্রি সংখ্যা</th>
                    <th className="px-4 py-3 text-center">অংশ (%)</th>
                    <th className="px-4 py-3 text-right">
                      {mode === 'sectorIncome' ? 'মোট আয় (৳)' : 'মোট ব্যয় (৳)'}
                    </th>
                    <th className="px-4 py-3 text-center w-[110px]">বিস্তারিত</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(mode === 'sectorIncome'
                    ? sectorSummaries.incomeOnly
                    : sectorSummaries.expenseOnly
                  ).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                        {mode === 'sectorIncome'
                          ? 'এই ফিল্টারে কোনো আয়ের খাত পাওয়া যায়নি।'
                          : 'এই ফিল্টারে কোনো ব্যয়ের খাত পাওয়া যায়নি।'}
                      </td>
                    </tr>
                  ) : (
                    (mode === 'sectorIncome'
                      ? sectorSummaries.incomeOnly
                      : sectorSummaries.expenseOnly
                    ).map((r) => (
                      <tr key={r.sector} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{r.sector}</td>
                        <td className="px-4 py-2.5 text-center tabular-nums">
                          {toBnDigits(r.count)} টি
                        </td>
                        <td className="px-4 py-2.5 text-center tabular-nums">
                          {toBnDigits(r.share.toFixed(1))}%
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-bold tabular-nums ${
                            mode === 'sectorIncome' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {formatTaka(r.amount)}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setCategory(mode === 'sectorIncome' ? 'income' : 'expense');
                              setSelectedSector(r.sector);
                              setMode('sector');
                            }}
                            className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                              mode === 'sectorIncome'
                                ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
                            }`}
                          >
                            <span>বিস্তারিত</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {mode === 'sectorCombined' && (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 text-left">খাতের নাম</th>
                    <th className="px-4 py-3 text-center">এন্ট্রি</th>
                    {effectiveCategory !== 'expense' && (
                      <th className="px-4 py-3 text-right">মোট আয় (৳)</th>
                    )}
                    {effectiveCategory !== 'income' && (
                      <th className="px-4 py-3 text-right">মোট ব্যয় (৳)</th>
                    )}
                    {effectiveCategory === 'both' && (
                      <th className="px-4 py-3 text-right">অবশিষ্ট (৳)</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sectorSummaries.combined.length === 0 ? (
                    <tr>
                      <td
                        colSpan={effectiveCategory === 'both' ? 5 : 3}
                        className="px-4 py-10 text-center text-sm text-slate-500"
                      >
                        এই ফিল্টারে কোনো খাতের হিসাব পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    sectorSummaries.combined.map((r) => (
                      <tr key={r.sector} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{r.sector}</td>
                        <td className="px-4 py-2.5 text-center tabular-nums">
                          {toBnDigits(r.count)} টি
                        </td>
                        {effectiveCategory !== 'expense' && (
                          <td className="px-4 py-2.5 text-right font-semibold text-emerald-700 tabular-nums">
                            {formatTaka(r.income)}
                          </td>
                        )}
                        {effectiveCategory !== 'income' && (
                          <td className="px-4 py-2.5 text-right font-semibold text-rose-700 tabular-nums">
                            {formatTaka(r.expense)}
                          </td>
                        )}
                        {effectiveCategory === 'both' && (
                          <td className="px-4 py-2.5 text-right font-bold text-slate-900 tabular-nums">
                            {formatTaka(r.income - r.expense)}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
                {sectorSummaries.combined.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-slate-200 bg-slate-50 font-bold">
                      <td colSpan={2} className="px-4 py-3 text-right text-slate-700">
                        {effectiveCategory === 'expense'
                          ? 'খাতভিত্তিক সর্বমোট ব্যয়'
                          : effectiveCategory === 'income'
                            ? 'খাতভিত্তিক সর্বমোট আয়'
                            : 'খাতভিত্তিক সর্বমোট'}
                      </td>
                      {effectiveCategory !== 'expense' && (
                        <td className="px-4 py-3 text-right text-emerald-800 tabular-nums">
                          {formatTaka(sectorSummaries.totalIncome)}
                        </td>
                      )}
                      {effectiveCategory !== 'income' && (
                        <td className="px-4 py-3 text-right text-rose-800 tabular-nums">
                          {formatTaka(sectorSummaries.totalExpense)}
                        </td>
                      )}
                      {effectiveCategory === 'both' && (
                        <td className="px-4 py-3 text-right text-slate-950 tabular-nums">
                          {formatTaka(sectorSummaries.totalIncome - sectorSummaries.totalExpense)}
                        </td>
                      )}
                    </tr>
                  </tfoot>
                )}
              </table>
            )}

            {!isSummaryMode && (
              <>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-3 text-left">তারিখ</th>
                      {category === 'both' && <th className="px-4 py-3 text-center">ধরন</th>}
                      {category !== 'expense' && (
                        <th className="px-4 py-3 text-center">বই / রশিদ</th>
                      )}
                      <th className="px-4 py-3 text-left">
                        {category === 'expense'
                          ? 'ব্যয়ের খাত'
                          : category === 'income'
                            ? 'আয়ের খাত'
                            : 'খাত'}
                      </th>
                      {category === 'expense' ? (
                        <>
                          <th className="px-4 py-3 text-left">গ্রহীতা</th>
                          <th className="px-4 py-3 text-left">বিবরণ / নোট</th>
                        </>
                      ) : (
                        <th className="px-4 py-3 text-left">
                          {category === 'income' ? 'দাতা / উৎস' : 'বিবরণ / ব্যক্তি'}
                        </th>
                      )}
                      {category !== 'expense' && (
                        <th className="px-4 py-3 text-right">আয় (৳)</th>
                      )}
                      {category !== 'income' && (
                        <th className="px-4 py-3 text-right">ব্যয় (৳)</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={category === 'both' ? 7 : 5}
                          className="px-4 py-10 text-center text-sm text-slate-500"
                        >
                          {category === 'expense'
                            ? 'এই ফিল্টারে কোনো ব্যয়ের রেকর্ড পাওয়া যায়নি।'
                            : category === 'income'
                              ? 'এই ফিল্টারে কোনো আয়ের রেকর্ড পাওয়া যায়নি।'
                              : 'এই ফিল্টারে কোনো লেনদেন পাওয়া যায়নি।'}
                        </td>
                      </tr>
                    ) : (
                      pagedRows.map((r, i) => (
                        <tr key={i} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                            {formatDateBn(r.date)}
                          </td>
                          {category === 'both' && (
                            <td
                              className={`px-4 py-2.5 text-center text-xs font-bold whitespace-nowrap ${
                                r.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {r.type === 'income' ? 'আয়' : 'ব্যয়'}
                            </td>
                          )}
                          {category !== 'expense' && (
                            <td className="px-4 py-2.5 text-center text-xs text-slate-600 tabular-nums whitespace-nowrap">
                              {r.bookNo !== '—'
                                ? `বই ${toBnDigits(r.bookNo)} · ${toBnDigits(r.receiptRange)}`
                                : toBnDigits(r.receiptRange)}
                            </td>
                          )}
                          <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                            {r.sector}
                          </td>
                          {category === 'expense' ? (
                            <>
                              <td className="px-4 py-2.5 text-slate-800 whitespace-nowrap">
                                {r.receiver || r.details}
                              </td>
                              <td className="px-4 py-2.5 text-slate-600 max-w-[260px] truncate">
                                {r.note || '—'}
                              </td>
                            </>
                          ) : (
                            <td className="px-4 py-2.5 text-slate-600 max-w-[260px] truncate">
                              {r.details}
                            </td>
                          )}
                          {category !== 'expense' && (
                            <td className="px-4 py-2.5 text-right font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                              {r.type === 'income' ? formatTaka(r.amount) : '—'}
                            </td>
                          )}
                          {category !== 'income' && (
                            <td className="px-4 py-2.5 text-right font-semibold text-rose-700 tabular-nums whitespace-nowrap">
                              {r.type === 'expense' ? formatTaka(r.amount) : '—'}
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                <PaginationBar
                  currentPage={page}
                  totalItems={detailedLedger.rows.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
