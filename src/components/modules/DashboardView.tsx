import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarRange,
  Cloud,
  FileSpreadsheet,
  Images,
  Megaphone,
  Plus,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { BENGALI_MONTHS } from '../../constants/institution';
import { CAMPUS_HERO_IMAGE } from '../../data/madrasahSeed';
import type {
  ConstructionRecord,
  ExpenseRecord,
  IncomeRecord,
  InstitutionSettings,
  MonthlyRecord,
  NavPageId,
} from '../../types/accounting';
import {
  formatDateBn,
  formatTaka,
  formatTakaCompact,
  numberToBengaliWords,
  toBnDigits,
  todayIso,
} from '../../utils/bengali';
import { PageHeader } from '../ui/PageHeader';

interface DashboardViewProps {
  incomeData: IncomeRecord[];
  expenseData: ExpenseRecord[];
  monthlyData: MonthlyRecord[];
  constructionData: ConstructionRecord[];
  settings: InstitutionSettings;
  pendingAdmissionsCount?: number;
  studentCount?: number;
  canCreateIncome?: boolean;
  canCreateExpense?: boolean;
  canLoadDemo?: boolean;
  onNavigate: (page: NavPageId) => void;
  onOpenAdmission?: () => void;
  onQuickEntry: (type: 'income' | 'expense') => void;
  onLoadDemo: () => void;
}

export function DashboardView({
  incomeData,
  expenseData,
  monthlyData,
  constructionData,
  settings,
  pendingAdmissionsCount = 0,
  studentCount = 0,
  canCreateIncome = true,
  canCreateExpense = true,
  canLoadDemo = true,
  onNavigate,
  onOpenAdmission,
  onQuickEntry,
  onLoadDemo,
}: DashboardViewProps) {
  const today = todayIso();
  const currentMonthPrefix = today.slice(0, 7);
  const currentYear = new Date().getFullYear();

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    incomeData.forEach((r) => {
      const y = Number(r.date?.slice(0, 4));
      if (y >= 2000 && y <= 2100) years.add(y);
    });
    expenseData.forEach((r) => {
      const y = Number(r.date?.slice(0, 4));
      if (y >= 2000 && y <= 2100) years.add(y);
    });
    monthlyData.forEach((r) => {
      const y = Number(r.date?.slice(0, 4));
      if (y >= 2000 && y <= 2100) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [incomeData, expenseData, monthlyData, currentYear]);

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [showIncome, setShowIncome] = useState(true);
  const [showExpense, setShowExpense] = useState(true);

  const stats = useMemo(() => {
    const dailyInc = incomeData.reduce((s, r) => s + Number(r.amount || 0), 0);
    const monthlyInc = monthlyData
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const totalIncome = dailyInc + monthlyInc;

    const dailyExp = expenseData.reduce((s, r) => s + Number(r.amount || 0), 0);
    const monthlyExp = monthlyData
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const totalExpense = dailyExp + monthlyExp;

    const currentMonthLabel = `${BENGALI_MONTHS[new Date().getMonth()]} ${currentYear}`;
    const thisMonthIncome =
      incomeData
        .filter((r) => r.date?.startsWith(currentMonthPrefix))
        .reduce((s, r) => s + Number(r.amount || 0), 0) +
      monthlyData
        .filter(
          (r) =>
            r.type === 'income' &&
            (r.date?.startsWith(currentMonthPrefix) || r.monthYear === currentMonthLabel),
        )
        .reduce((s, r) => s + Number(r.amount || 0), 0);

    const thisMonthExpense =
      expenseData
        .filter((r) => r.date?.startsWith(currentMonthPrefix))
        .reduce((s, r) => s + Number(r.amount || 0), 0) +
      monthlyData
        .filter(
          (r) =>
            r.type === 'expense' &&
            (r.date?.startsWith(currentMonthPrefix) || r.monthYear === currentMonthLabel),
        )
        .reduce((s, r) => s + Number(r.amount || 0), 0);

    const todayIncome = incomeData
      .filter((r) => r.date === today)
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const todayExpense = expenseData
      .filter((r) => r.date === today)
      .reduce((s, r) => s + Number(r.amount || 0), 0);

    const conIncome = constructionData
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const conExpense = constructionData
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + Number(r.amount || 0), 0);

    return {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      thisMonthIncome,
      thisMonthExpense,
      todayIncome,
      todayExpense,
      totalCount: incomeData.length + expenseData.length + monthlyData.length,
      conIncome,
      conExpense,
      conBalance: conIncome - conExpense,
      conCount: constructionData.length,
    };
  }, [
    incomeData,
    expenseData,
    monthlyData,
    constructionData,
    today,
    currentMonthPrefix,
    currentYear,
  ]);

  const monthlyChart = useMemo(() => {
    const yearStr = String(selectedYear);
    const months = BENGALI_MONTHS.map((name, idx) => {
      const mPrefix = `${yearStr}-${String(idx + 1).padStart(2, '0')}`;
      const mLabel = `${name} ${yearStr}`;
      let inc = 0;
      let exp = 0;
      incomeData.forEach((r) => {
        if (r.date?.startsWith(mPrefix)) inc += Number(r.amount || 0);
      });
      expenseData.forEach((r) => {
        if (r.date?.startsWith(mPrefix)) exp += Number(r.amount || 0);
      });
      monthlyData.forEach((r) => {
        if (r.monthYear === mLabel || (!r.monthYear && r.date?.startsWith(mPrefix))) {
          if (r.type === 'income') inc += Number(r.amount || 0);
          else exp += Number(r.amount || 0);
        }
      });
      return { name, short: name.slice(0, 3), inc, exp };
    });

    const visibleMax = Math.max(
      1000,
      ...months.map((m) => Math.max(showIncome ? m.inc : 0, showExpense ? m.exp : 0)),
    );
    const yearInc = months.reduce((s, m) => s + m.inc, 0);
    const yearExp = months.reduce((s, m) => s + m.exp, 0);
    return { months, maxVal: visibleMax, yearInc, yearExp };
  }, [incomeData, expenseData, monthlyData, selectedYear, showIncome, showExpense]);

  const topSectors = useMemo(() => {
    const incMap = new Map<string, number>();
    const expMap = new Map<string, number>();
    incomeData.forEach((r) => {
      const key = r.sector || 'অন্যান্য';
      incMap.set(key, (incMap.get(key) || 0) + Number(r.amount || 0));
    });
    monthlyData
      .filter((r) => r.type === 'income')
      .forEach((r) => {
        const key = r.sector || 'অন্যান্য';
        incMap.set(key, (incMap.get(key) || 0) + Number(r.amount || 0));
      });
    expenseData.forEach((r) => {
      const key = r.sector || 'অন্যান্য';
      expMap.set(key, (expMap.get(key) || 0) + Number(r.amount || 0));
    });
    monthlyData
      .filter((r) => r.type === 'expense')
      .forEach((r) => {
        const key = r.sector || 'অন্যান্য';
        expMap.set(key, (expMap.get(key) || 0) + Number(r.amount || 0));
      });

    const topInc = Array.from(incMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const topExp = Array.from(expMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return { topInc, topExp };
  }, [incomeData, expenseData, monthlyData]);

  const latestTransactions = useMemo(() => {
    const combined = [
      ...incomeData.map((r, i) => ({
        id: `inc-${i}`,
        type: 'income' as const,
        date: r.date,
        sector: r.sector,
        details: r.donor && r.donor !== '-' ? r.donor : `বই ${toBnDigits(r.bookNo)}`,
        amount: Number(r.amount || 0),
      })),
      ...expenseData.map((r, i) => ({
        id: `exp-${i}`,
        type: 'expense' as const,
        date: r.date,
        sector: r.sector,
        details: r.receiver + (r.note && r.note !== '-' ? ` — ${r.note}` : ''),
        amount: Number(r.amount || 0),
      })),
      ...monthlyData.map((r, i) => ({
        id: `mon-${i}`,
        type: r.type,
        date: r.date,
        sector: r.sector,
        details: r.title || r.monthYear,
        amount: Number(r.amount || 0),
      })),
    ];
    return combined.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  }, [incomeData, expenseData, monthlyData]);

  const isEmpty =
    incomeData.length === 0 && expenseData.length === 0 && monthlyData.length === 0;

  const totalFlow = stats.totalIncome + stats.totalExpense;
  const incomePct = totalFlow > 0 ? Math.round((stats.totalIncome / totalFlow) * 100) : 50;
  const expensePct = totalFlow > 0 ? 100 - incomePct : 50;
  const monthNet = stats.thisMonthIncome - stats.thisMonthExpense;
  const hoveredMonth =
    hoveredMonthIdx !== null ? monthlyChart.months[hoveredMonthIdx] : null;
  const activeMonthLabel = BENGALI_MONTHS[new Date().getMonth()];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={['হোম', 'ড্যাশবোর্ড']}
        title="আর্থিক ড্যাশবোর্ড ও সারসংক্ষেপ"
        subtitle={`আজ ${formatDateBn(today)} · সাধারণ ও নির্মাণ তহবিলের তাৎক্ষণিক হিসাব চিত্র`}
        actions={
          <>
            {canCreateIncome && (
              <button
                type="button"
                onClick={() => onQuickEntry('income')}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>দ্রুত আয় এন্ট্রি</span>
              </button>
            )}
            {canCreateExpense && (
              <button
                type="button"
                onClick={() => onQuickEntry('expense')}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowUpRight className="h-4 w-4 text-rose-600" />
                <span>দ্রুত ব্যয় এন্ট্রি</span>
              </button>
            )}
          </>
        }
      />

      {/* Quiet Institutional Notice Banner */}
      {settings.notice && (
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-3 flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-800">
            <Megaphone className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-emerald-950">জরুরি নোটিশ ও নির্দেশনা</div>
            <p className="mt-0.5 text-sm text-slate-700 leading-relaxed">{settings.notice}</p>
          </div>
        </div>
      )}

      {/* Demo Data Prompt when completely empty */}
      {isEmpty && canLoadDemo && (
        <div className="ledger-card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-800">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                সফটওয়্যারটিতে এখনো কোনো লেনদেন এন্ট্রি নেই
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                রিপোর্ট, চার্ট ও A4 প্রিন্ট পরীক্ষা করতে নমুনা ডাটা লোড করতে পারেন অথবা সরাসরি নতুন আয়/ব্যয় এন্ট্রি শুরু করুন।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            <span>নমুনা হিসাব লোড করুন</span>
          </button>
        </div>
      )}

      {/* Asymmetric Executive Hero Balance Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Focal Net Balance Panel */}
        <div className="lg:col-span-5 emerald-lattice-surface rounded-2xl p-6 text-white flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-emerald-100/90">
                বর্তমান স্থিতি · সাধারণ তহবিল
              </span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-emerald-100">
                <Wallet className="h-4.5 w-4.5" />
              </span>
            </div>

            <div
              className={`mt-4 text-3xl sm:text-[2.25rem] font-bold tracking-tight tabular-nums leading-tight ${
                stats.netBalance >= 0 ? 'text-white' : 'text-rose-200'
              }`}
            >
              {formatTaka(stats.netBalance)}
            </div>

            <p className="mt-2 text-xs text-emerald-100/80 leading-relaxed line-clamp-2">
              কথায়: {numberToBengaliWords(stats.netBalance)}
            </p>

            {/* Slim Translucent Income-vs-Expense Balance Track */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-[11px] font-medium text-emerald-100/85 mb-1.5 tabular-nums">
                <span>মোট আয় {toBnDigits(incomePct)}%</span>
                <span>মোট ব্যয় {toBnDigits(expensePct)}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden flex">
                <div
                  className="bg-emerald-300 h-full transition-all duration-300"
                  style={{ width: `${incomePct}%` }}
                />
                <div
                  className="bg-rose-300/90 h-full transition-all duration-300"
                  style={{ width: `${expensePct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Hairline-separated Today's Summary */}
          <div className="mt-6 pt-4 border-t border-white/15 grid grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] font-medium text-emerald-100/75">
                আজকের আয় · {formatDateBn(today)}
              </div>
              <div className="mt-1 text-lg font-bold text-emerald-200 tabular-nums">
                {formatTaka(stats.todayIncome)}
              </div>
            </div>
            <div className="border-l border-white/15 pl-4">
              <div className="text-[11px] font-medium text-emerald-100/75">আজকের ব্যয়</div>
              <div className="mt-1 text-lg font-bold text-rose-200 tabular-nums">
                {formatTaka(stats.todayExpense)}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Clean 2x2 Ledger Metrics Grid */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* মোট আয় */}
          <div className="ledger-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-600">মোট আয়</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl sm:text-[1.75rem] font-bold text-emerald-800 tabular-nums leading-tight">
              {formatTaka(stats.totalIncome)}
            </div>
            <div className="mt-2 text-xs text-slate-500 tabular-nums">
              দৈনিক {toBnDigits(incomeData.length)} টি · মাসিক{' '}
              {toBnDigits(monthlyData.filter((m) => m.type === 'income').length)} টি
            </div>
          </div>

          {/* মোট ব্যয় */}
          <div className="ledger-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-600">মোট ব্যয়</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <TrendingDown className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl sm:text-[1.75rem] font-bold text-rose-700 tabular-nums leading-tight">
              {formatTaka(stats.totalExpense)}
            </div>
            <div className="mt-2 text-xs text-slate-500 tabular-nums">
              দৈনিক {toBnDigits(expenseData.length)} টি · মাসিক{' '}
              {toBnDigits(monthlyData.filter((m) => m.type === 'expense').length)} টি
            </div>
          </div>

          {/* চলতি মাসের আয় */}
          <div className="ledger-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-600">
                চলতি মাসের আয় · {activeMonthLabel}
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-emerald-700">
                <CalendarRange className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold text-slate-900 tabular-nums leading-tight">
              {formatTaka(stats.thisMonthIncome)}
            </div>
            <div className="mt-2 text-xs text-slate-500 tabular-nums">
              চলতি জের:{' '}
              <span
                className={
                  monthNet >= 0
                    ? 'font-semibold text-emerald-700'
                    : 'font-semibold text-rose-700'
                }
              >
                {monthNet >= 0 ? '+' : ''}
                {formatTaka(monthNet)}
              </span>
            </div>
          </div>

          {/* চলতি মাসের ব্যয় */}
          <div className="ledger-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-600">
                চলতি মাসের ব্যয় · {activeMonthLabel}
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-rose-600">
                <CalendarRange className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold text-slate-900 tabular-nums leading-tight">
              {formatTaka(stats.thisMonthExpense)}
            </div>
            <div className="mt-2 text-xs text-slate-500 tabular-nums">
              মোট সংরক্ষিত লেনদেন: {toBnDigits(stats.totalCount)} টি
            </div>
          </div>
        </div>
      </div>

      {/* Executive Admission Advertisement & Quick Services Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Highlighted Admission Advertisement Banner */}
        <div className="lg:col-span-6 emerald-lattice-surface rounded-2xl p-6 text-white shadow-sm flex flex-col justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-semibold text-emerald-200">
              <span>ভর্তি বিজ্ঞাপন · শিক্ষাবর্ষ ২০২৫</span>
              {pendingAdmissionsCount > 0 ? (
                <span className="tabular-nums text-amber-200">
                  অপেক্ষমাণ আবেদন: {toBnDigits(pendingAdmissionsCount)} টি
                </span>
              ) : (
                <span className="tabular-nums text-emerald-100/85">
                  মোট শিক্ষার্থী: {toBnDigits(studentCount)} জন
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold leading-snug text-white">
              নূরানী, হিফজুল কুরআন ও কিতাব বিভাগে ভর্তি চলছে
            </h2>
            <p className="text-xs sm:text-[13px] text-emerald-100/85 leading-relaxed">
              আবাসিক, অনাবাসিক ও এতিম/লিল্লাহ শিক্ষার্থীদের সরাসরি ভর্তি ফরম পূরণ, রসিদ প্রিন্ট ও অনলাইন আবেদন অনুমোদন করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15">
            <button
              type="button"
              onClick={() => (onOpenAdmission ? onOpenAdmission() : onNavigate('students'))}
              className="inline-flex h-10.5 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-bold text-emerald-950 hover:bg-emerald-50 transition-all duration-200 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
            >
              <UserPlus className="h-4 w-4 text-emerald-800" />
              <span>ভর্তি করতে ক্লিক করুন</span>
              <ArrowRight className="h-4 w-4 text-emerald-800" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="text-xs font-semibold text-emerald-100 hover:text-white underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              সকল আবেদন দেখুন
            </button>
          </div>
        </div>

        {/* Clean Uniform 2x2 Quick Services Grid */}
        <div className="lg:col-span-6 ledger-card p-5 sm:p-6 flex flex-col justify-between gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">দ্রুত সেবা ও নেভিগেশন</h2>
              <p className="text-xs text-slate-500 mt-0.5">প্রয়োজনীয় বিভাগসমূহে এক ক্লিকে প্রবেশ করুন</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 flex-1">
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-3 text-left hover:border-emerald-300 hover:bg-emerald-50/60 hover:-translate-y-0.5 transition-all duration-150 cursor-pointer group"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-emerald-800 group-hover:border-emerald-200 shadow-2xs">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-[13px] font-bold text-slate-900 truncate">আর্থিক রিপোর্ট</div>
                <div className="text-[11px] text-slate-500 truncate">লেজার ও প্রিন্ট</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('construction')}
              className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-3 text-left hover:border-amber-300 hover:bg-amber-50/60 hover:-translate-y-0.5 transition-all duration-150 cursor-pointer group"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-amber-700 group-hover:border-amber-200 shadow-2xs">
                <Building2 className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-[13px] font-bold text-slate-900 truncate">নির্মাণ হিসাব</div>
                <div className="text-[11px] text-slate-500 truncate">পৃথক তহবিল</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-3 text-left hover:border-emerald-300 hover:bg-emerald-50/60 hover:-translate-y-0.5 transition-all duration-150 cursor-pointer group"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-emerald-800 group-hover:border-emerald-200 shadow-2xs">
                <Images className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-[13px] font-bold text-slate-900 truncate">গ্যালারি ও সাফল্য</div>
                <div className="text-[11px] text-slate-500 truncate">ছবি পরিবর্তন</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('backup')}
              className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-3 text-left hover:border-emerald-300 hover:bg-emerald-50/60 hover:-translate-y-0.5 transition-all duration-150 cursor-pointer group"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-emerald-800 group-hover:border-emerald-200 shadow-2xs">
                <Cloud className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-[13px] font-bold text-slate-900 truncate">ক্লাউড ও ব্যাকআপ</div>
                <div className="text-[11px] text-slate-500 truncate">জিমেইল সিঙ্ক</div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Monthly Graph + Income/Expense Ratio & Top Sectors */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* 12-Month Grouped Bar Chart */}
        <div className="xl:col-span-2 ledger-card p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                মাসভিত্তিক আয়-ব্যয়ের হিসাব গ্রাফ
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {toBnDigits(selectedYear)} সালের আয়: {formatTaka(monthlyChart.yearInc)} · ব্যয়:{' '}
                {formatTaka(monthlyChart.yearExp)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowIncome((v) => !v || !showExpense)}
                aria-pressed={showIncome}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  showIncome
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-400 hover:text-slate-600'
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-xs ${
                    showIncome ? 'bg-emerald-700' : 'bg-slate-300'
                  }`}
                />
                <span>আয়</span>
              </button>
              <button
                type="button"
                onClick={() => setShowExpense((v) => !v || !showIncome)}
                aria-pressed={showExpense}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  showExpense
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-slate-200 bg-white text-slate-400 hover:text-slate-600'
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-xs ${
                    showExpense ? 'bg-rose-500' : 'bg-slate-300'
                  }`}
                />
                <span>ব্যয়</span>
              </button>
              <select
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(Number(e.target.value));
                  setHoveredMonthIdx(null);
                }}
                aria-label="বছর নির্বাচন"
                className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-emerald-700 focus:outline-none cursor-pointer"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {toBnDigits(yr)} সন
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="relative">
            {/* Floating Interactive Tooltip Bar */}
            <div className="mb-2 min-h-[2.25rem] flex items-center justify-between gap-3 rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-1.5 text-xs">
              {hoveredMonth ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 w-full tabular-nums">
                  <span className="font-bold text-slate-900">
                    {hoveredMonth.name} {toBnDigits(selectedYear)}
                  </span>
                  <span className="text-emerald-700 font-semibold">
                    আয়: {formatTaka(hoveredMonth.inc)}
                  </span>
                  <span className="text-rose-700 font-semibold">
                    ব্যয়: {formatTaka(hoveredMonth.exp)}
                  </span>
                  <span className="sm:ml-auto font-bold text-slate-800">
                    {hoveredMonth.inc - hoveredMonth.exp >= 0 ? 'উদ্বৃত্ত: ' : 'ঘাটতি: '}
                    <span
                      className={
                        hoveredMonth.inc - hoveredMonth.exp >= 0
                          ? 'text-emerald-800'
                          : 'text-rose-700'
                      }
                    >
                      {formatTaka(Math.abs(hoveredMonth.inc - hoveredMonth.exp))}
                    </span>
                  </span>
                </div>
              ) : (
                <span className="text-slate-500">
                  বিস্তারিত হিসাব দেখতে যেকোনো মাসের স্তম্ভে মাউস রাখুন বা ট্যাপ করুন
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox="0 0 760 226"
                className="w-full min-w-[580px] h-56 select-none"
                role="img"
                aria-label="মাসভিত্তিক আয় ও ব্যয়ের গ্রাফ"
                onMouseLeave={() => setHoveredMonthIdx(null)}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                  const y = 188 - ratio * 158;
                  const val = monthlyChart.maxVal * ratio;
                  return (
                    <g key={idx}>
                      <line
                        x1="62"
                        y1={y}
                        x2="748"
                        y2={y}
                        stroke={idx === 0 ? '#cbd5e1' : '#e2e8f0'}
                        strokeDasharray={idx === 0 ? undefined : '3 4'}
                      />
                      <text
                        x="54"
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] tabular-nums"
                      >
                        {formatTakaCompact(val)}
                      </text>
                    </g>
                  );
                })}

                {monthlyChart.months.map((m, idx) => {
                  const slotWidth = 684 / 12;
                  const groupX = 64 + idx * slotWidth;
                  const barW = showIncome && showExpense ? 15 : 22;
                  const groupCenter = groupX + slotWidth / 2;
                  const incH = showIncome ? (m.inc / monthlyChart.maxVal) * 158 : 0;
                  const expH = showExpense ? (m.exp / monthlyChart.maxVal) * 158 : 0;
                  const isActive = hoveredMonthIdx === idx;

                  const incX =
                    showIncome && showExpense ? groupCenter - barW - 2 : groupCenter - barW / 2;
                  const expX =
                    showIncome && showExpense ? groupCenter + 2 : groupCenter - barW / 2;

                  return (
                    <g
                      key={m.name}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredMonthIdx(idx)}
                      onClick={() => setHoveredMonthIdx(isActive ? null : idx)}
                    >
                      <rect
                        x={groupX + 2}
                        y={18}
                        width={slotWidth - 4}
                        height={196}
                        rx="8"
                        fill={isActive ? '#f1f5f9' : 'transparent'}
                        className="transition-colors"
                      />
                      {showIncome && (
                        <rect
                          x={incX}
                          y={188 - Math.max(incH, m.inc > 0 ? 3 : 0)}
                          width={barW}
                          height={Math.max(incH, m.inc > 0 ? 3 : 0)}
                          rx="4"
                          fill={isActive ? '#065f46' : '#047857'}
                          opacity={hoveredMonthIdx === null || isActive ? 1 : 0.65}
                          className="transition-all duration-200"
                        />
                      )}
                      {showExpense && (
                        <rect
                          x={expX}
                          y={188 - Math.max(expH, m.exp > 0 ? 3 : 0)}
                          width={barW}
                          height={Math.max(expH, m.exp > 0 ? 3 : 0)}
                          rx="4"
                          fill={isActive ? '#be123c' : '#e11d48'}
                          opacity={hoveredMonthIdx === null || isActive ? 1 : 0.65}
                          className="transition-all duration-200"
                        />
                      )}
                      <text
                        x={groupCenter}
                        y="207"
                        textAnchor="middle"
                        className={`text-[11px] transition-colors ${
                          isActive ? 'fill-slate-900 font-bold' : 'fill-slate-500 font-medium'
                        }`}
                      >
                        {m.short}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>

        {/* Top Sectors & Flow Ratio Card */}
        <div className="ledger-card p-5 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">আয়-ব্যয়ের অনুপাত ও শীর্ষ খাত</h2>
            <p className="text-xs text-slate-500 mt-0.5">সর্বমোট প্রবাহে খাতভিত্তিক অবদান</p>

            {/* Stacked Ratio Track */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs font-semibold mb-1.5 tabular-nums">
                <span className="text-emerald-800">আয় ({toBnDigits(incomePct)}%)</span>
                <span className="text-rose-700">ব্যয় ({toBnDigits(expensePct)}%)</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                <div
                  className="bg-emerald-700 h-full transition-all duration-300"
                  style={{ width: `${incomePct}%` }}
                />
                <div
                  className="bg-rose-500 h-full transition-all duration-300"
                  style={{ width: `${expensePct}%` }}
                />
              </div>
            </div>

            {/* Top Income Sectors */}
            <div className="mt-5">
              <div className="text-xs font-bold text-slate-700 mb-2.5">শীর্ষ আয়ের খাতসমূহ</div>
              {topSectors.topInc.length === 0 ? (
                <p className="text-xs text-slate-400">কোনো আয়ের তথ্য নেই।</p>
              ) : (
                <div className="space-y-3">
                  {topSectors.topInc.map(([sector, amt]) => {
                    const pct = stats.totalIncome > 0 ? (amt / stats.totalIncome) * 100 : 0;
                    return (
                      <div key={sector}>
                        <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
                          <span className="font-medium text-slate-800 truncate">{sector}</span>
                          <span className="shrink-0 tabular-nums">
                            <span className="font-semibold text-emerald-800">
                              {formatTaka(amt)}
                            </span>
                            <span className="text-slate-400 ml-1.5">
                              {toBnDigits(Math.round(pct))}%
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-700"
                            style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top Expense Sectors */}
            <div className="mt-5 pt-4 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-700 mb-2.5">শীর্ষ ব্যয়ের খাতসমূহ</div>
              {topSectors.topExp.length === 0 ? (
                <p className="text-xs text-slate-400">কোনো ব্যয়ের তথ্য নেই।</p>
              ) : (
                <div className="space-y-3">
                  {topSectors.topExp.map(([sector, amt]) => {
                    const pct = stats.totalExpense > 0 ? (amt / stats.totalExpense) * 100 : 0;
                    return (
                      <div key={sector}>
                        <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
                          <span className="font-medium text-slate-800 truncate">{sector}</span>
                          <span className="shrink-0 tabular-nums">
                            <span className="font-semibold text-rose-700">
                              {formatTaka(amt)}
                            </span>
                            <span className="text-slate-400 ml-1.5">
                              {toBnDigits(Math.round(pct))}%
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-rose-500"
                            style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Latest Transactions Table + Unified Separate Construction Fund */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 ledger-card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">সর্বশেষ লেনদেনসমূহ</h2>
              <p className="text-xs text-slate-500">সাম্প্রতিক ৮টি আয় ও ব্যয়ের রেকর্ড</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-800" />
              <span>পূর্ণাঙ্গ লেজার দেখুন</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-2.5 text-left">তারিখ</th>
                  <th className="px-4 py-2.5 text-left">ধরন</th>
                  <th className="px-4 py-2.5 text-left">খাত</th>
                  <th className="px-4 py-2.5 text-left">বিবরণ / দাতা / গ্রহীতা</th>
                  <th className="px-4 py-2.5 text-right">পরিমাণ (৳)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {latestTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                      এখনো কোনো লেনদেন সংরক্ষণ করা হয়নি।
                    </td>
                  </tr>
                ) : (
                  latestTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateBn(tx.date)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold text-xs ${
                            tx.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {tx.type === 'income' ? (
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          )}
                          {tx.type === 'income' ? 'আয়' : 'ব্যয়'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800 whitespace-nowrap">
                        {tx.sector}
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-[260px] truncate">
                        {tx.details}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                          tx.type === 'income' ? 'text-emerald-800' : 'text-rose-700'
                        }`}
                      >
                        {formatTaka(tx.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Unified Separate Construction Fund Ledger Card */}
        <div className="rounded-2xl border border-amber-200/90 bg-amber-50/45 p-5 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center gap-3 pb-4 border-b border-amber-200/70">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <Building2 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">নির্মাণ তহবিল (পৃথক)</h2>
                <p className="text-xs text-amber-900/75">
                  মোট সংরক্ষিত এন্ট্রি: {toBnDigits(stats.conCount)} টি
                </p>
              </div>
            </div>

            <dl className="mt-1 divide-y divide-amber-200/70">
              <div className="py-3.5 flex items-center justify-between gap-3">
                <dt className="text-xs font-medium text-slate-700">নির্মাণ তহবিল আয়</dt>
                <dd className="text-sm font-bold text-emerald-800 tabular-nums">
                  {formatTaka(stats.conIncome)}
                </dd>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-3">
                <dt className="text-xs font-medium text-slate-700">নির্মাণ তহবিল ব্যয়</dt>
                <dd className="text-sm font-bold text-rose-700 tabular-nums">
                  {formatTaka(stats.conExpense)}
                </dd>
              </div>
              <div className="pt-4 pb-1 flex items-baseline justify-between gap-3">
                <dt className="text-xs font-bold text-amber-950">বর্তমান নির্মাণ স্থিতি</dt>
                <dd className="text-xl font-bold text-amber-900 tabular-nums">
                  {formatTaka(stats.conBalance)}
                </dd>
              </div>
            </dl>

            <p className="mt-1 text-[11.5px] text-amber-900/75 leading-relaxed line-clamp-2">
              কথায়: {numberToBengaliWords(stats.conBalance)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('construction')}
            className="mt-5 w-full h-10 rounded-lg bg-amber-800 px-4 text-sm font-semibold text-white hover:bg-amber-900 transition-colors cursor-pointer"
          >
            নির্মাণ হিসাব পরিচালনা করুন
          </button>
        </div>
      </div>

      {/* Sleek Institutional Portal Summary Strip */}
      <div className="ledger-card overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-3 min-h-[120px] max-h-[160px] md:max-h-none bg-slate-100 relative overflow-hidden">
          <img
            src={settings.heroImageUrl || CAMPUS_HERO_IMAGE}
            alt="মাদ্রাসা ক্যাম্পাস"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="md:col-span-9 px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-emerald-800">প্রতিষ্ঠান ও পাবলিক পোর্টাল</div>
            <h2 className="mt-0.5 text-base font-bold text-slate-900 truncate">
              {settings.institutionName || 'জামিয়া হাসানিয়া কওমী মাদ্রাসা ও এতিমখানা'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {settings.address} · {settings.mobile}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className="inline-flex h-9.5 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Images className="h-3.5 w-3.5 text-emerald-800" />
              <span>গ্যালারি পরিচালনা</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
