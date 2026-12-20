import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  CloudUpload,
  Database,
  Download,
  FileJson,
  HardDriveUpload,
  Info,
  RefreshCw,
  ShieldAlert,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  buildMigrationPreview,
  computeAccountingTotals,
  executeBackupMigration,
} from '../../services/migrationService';
import type {
  ConstructionRecord,
  ExpenseRecord,
  IncomeRecord,
  InstitutionSettings,
  MigrationPreviewResult,
  MigrationReportResult,
  MigrationRowStatus,
  MonthlyRecord,
} from '../../types/accounting';
import { downloadJson, formatDateBn, formatTaka, toBnDigits, todayIso } from '../../utils/bengali';
import { PageHeader } from '../ui/PageHeader';
import { PaginationBar } from '../ui/PaginationBar';

type PreviewTab = 'income' | 'expense' | 'monthly' | 'construction' | 'sectors' | 'errors';

interface DataMigrationViewProps {
  isSupabaseMode: boolean;
  isOnline: boolean;
  canRestore: boolean;
  canManageCategories: boolean;
  canManageSettings: boolean;
  existingState: {
    incomeData: IncomeRecord[];
    expenseData: ExpenseRecord[];
    monthlyData: MonthlyRecord[];
    constructionData: ConstructionRecord[];
    incomeSectors: string[];
    expenseSectors: string[];
    constructionSectors: string[];
    settings: InstitutionSettings;
  };
  localSnapshot: {
    incomeData: IncomeRecord[];
    expenseData: ExpenseRecord[];
    monthlyData: MonthlyRecord[];
    constructionData: ConstructionRecord[];
    incomeSectors: string[];
    expenseSectors: string[];
    constructionSectors: string[];
    settings: InstitutionSettings;
  };
  onCommitLocalState: (next: {
    incomeData: IncomeRecord[];
    expenseData: ExpenseRecord[];
    monthlyData: MonthlyRecord[];
    constructionData: ConstructionRecord[];
    incomeSectors: string[];
    expenseSectors: string[];
    constructionSectors: string[];
    settings: InstitutionSettings;
  }) => void;
  onReloadCloud: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

const STATUS_BADGE: Record<MigrationRowStatus, { label: string; cls: string }> = {
  new: { label: 'নতুন (ইমপোর্ট হবে)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  duplicate_db: { label: 'ডুপ্লিকেট (ডেটাবেজে আছে)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  duplicate_file: { label: 'ডুপ্লিকেট (ফাইলে)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  invalid: { label: 'ত্রুটিপূর্ণ', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export function DataMigrationView({
  isSupabaseMode,
  isOnline,
  canRestore,
  canManageCategories,
  canManageSettings,
  existingState,
  localSnapshot,
  onCommitLocalState,
  onReloadCloud,
  onNotify,
}: DataMigrationViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [parseError, setParseError] = useState<string>('');
  const [preview, setPreview] = useState<MigrationPreviewResult | null>(null);
  const [report, setReport] = useState<MigrationReportResult | null>(null);
  const [migrateSettings, setMigrateSettings] = useState(true);
  const [running, setRunning] = useState(false);
  const [progressStage, setProgressStage] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);

  // Preview table browsing
  const [previewTab, setPreviewTab] = useState<PreviewTab>('income');
  const [statusFilter, setStatusFilter] = useState<'all' | MigrationRowStatus>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const localTotalCount =
    localSnapshot.incomeData.length +
    localSnapshot.expenseData.length +
    localSnapshot.monthlyData.length +
    localSnapshot.constructionData.length;

  const currentDbTotals = useMemo(
    () =>
      computeAccountingTotals({
        incomeData: existingState.incomeData,
        expenseData: existingState.expenseData,
        monthlyData: existingState.monthlyData,
        constructionData: existingState.constructionData,
      }),
    [existingState],
  );

  const handleParseObject = (rawJson: unknown, fileName: string, fileSizeBytes: number) => {
    setParseError('');
    setReport(null);
    try {
      const nextPreview = buildMigrationPreview({
        rawJson,
        fileName,
        fileSizeBytes,
        existing: existingState,
      });
      setPreview(nextPreview);
      setStatusFilter('all');
      setPage(1);
      if (nextPreview.counts.income.totalInBackup > 0) setPreviewTab('income');
      else if (nextPreview.counts.expense.totalInBackup > 0) setPreviewTab('expense');
      else if (nextPreview.counts.monthly.totalInBackup > 0) setPreviewTab('monthly');
      else if (nextPreview.counts.construction.totalInBackup > 0) setPreviewTab('construction');
      else setPreviewTab('sectors');
    } catch (err) {
      setPreview(null);
      setParseError(
        err instanceof Error ? err.message : 'JSON ফাইলটি বিশ্লেষণ করা সম্ভব হয়নি।',
      );
    }
  };

  const handleFileChange = (file: File) => {
    const reader = new FileReader();
    reader.onerror = () => {
      setParseError('ফাইলটি পড়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    };
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        handleParseObject(parsed, file.name, file.size);
      } catch {
        setPreview(null);
        setParseError('নির্বাচিত ফাইলটি বৈধ JSON ফরম্যাটে নেই।');
      }
    };
    reader.readAsText(file);
  };

  const handleLoadBrowserLocal = () => {
    const payload = {
      incomeData: localSnapshot.incomeData,
      expenseData: localSnapshot.expenseData,
      monthlyData: localSnapshot.monthlyData,
      incomeSectors: localSnapshot.incomeSectors,
      expenseSectors: localSnapshot.expenseSectors,
      settings: localSnapshot.settings,
      constructionData: localSnapshot.constructionData,
      constructionSectors: localSnapshot.constructionSectors,
      backupVersion: 'localStorage',
      createdAt: new Date().toISOString(),
    };
    handleParseObject(payload, 'Browser_LocalStorage_Data.json', JSON.stringify(payload).length);
  };

  const handleStartMigration = async () => {
    if (!preview || running) return;
    if (!canRestore) {
      onNotify('ডেটা মাইগ্রেশন করার অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (isSupabaseMode && !isOnline) {
      onNotify('Supabase ডেটাবেজে মাইগ্রেশনের জন্য সক্রিয় ইন্টারনেট সংযোগ প্রয়োজন।', 'error');
      return;
    }

    setRunning(true);
    setProgressStage('মাইগ্রেশন শুরু হচ্ছে...');
    setProgressPercent(5);

    try {
      const result = await executeBackupMigration({
        preview,
        migrateSettings: migrateSettings && canManageSettings,
        isSupabaseMode,
        canManageCategories,
        canManageSettings,
        currentLocalState: existingState,
        onProgress: (stage, pct) => {
          setProgressStage(stage);
          setProgressPercent(pct);
        },
        onCommitLocalState,
      });

      if (isSupabaseMode) {
        await onReloadCloud();
      }

      setReport(result);
      if (result.isComplete) {
        onNotify('মাইগ্রেশন সফলভাবে সম্পন্ন হয়েছে ও সকল হিসাব ১০০% মিলেছে।');
      } else {
        onNotify(
          'মাইগ্রেশন প্রক্রিয়া শেষ হয়েছে, তবে হিসাব অমিল বা ত্রুটি রয়েছে — বিস্তারিত রিপোর্ট দেখুন।',
          'info',
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'মাইগ্রেশন চলাকালীন অপ্রত্যাশিত ত্রুটি হয়েছে।',
        'error',
      );
    } finally {
      setRunning(false);
    }
  };

  const handleResetWizard = () => {
    setPreview(null);
    setReport(null);
    setParseError('');
    setProgressPercent(0);
    setProgressStage('');
  };

  const filteredRows = useMemo(() => {
    if (!preview) return [];
    const byStatus = <T extends { status: MigrationRowStatus }>(rows: T[]) =>
      statusFilter === 'all' ? rows : rows.filter((r) => r.status === statusFilter);

    if (previewTab === 'income') return byStatus(preview.incomeRows);
    if (previewTab === 'expense') return byStatus(preview.expenseRows);
    if (previewTab === 'monthly') return byStatus(preview.monthlyRows);
    if (previewTab === 'construction') return byStatus(preview.constructionRows);
    return [];
  }, [preview, previewTab, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'প্রশাসন ও সিস্টেম', 'ডেটা মাইগ্রেশন']}
        title="পুরোনো JSON ব্যাকআপ থেকে ডেটাবেজ মাইগ্রেশন"
        subtitle="বিদ্যমান HTML সফটওয়্যারের JSON ব্যাকআপ যাচাই, ডুপ্লিকেট শনাক্তকরণ, প্রিভিউ এবং পূর্ণাঙ্গ হিসাব মিলিয়ে নিরাপদ স্থানান্তর।"
        actions={
          preview || report ? (
            <button
              type="button"
              disabled={running}
              onClick={handleResetWizard}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>নতুন ফাইল নির্বাচন</span>
            </button>
          ) : null
        }
      />

      {/* Safety & Target Mode Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              isSupabaseMode ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-800'
            }`}
          >
            <Database className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">
              টার্গেট ডেটাবেজ:{' '}
              {isSupabaseMode
                ? 'Supabase PostgreSQL (ক্লাউড কেন্দ্রীয় ডেটাবেজ)'
                : 'লোকাল স্টোরেজ মোড (Supabase কনফিগার করা হলে সরাসরি PostgreSQL-এ যাবে)'}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              সুরক্ষা নীতি: মাইগ্রেশন সফল ও হিসাব যাচাই না হওয়া পর্যন্ত পুরোনো কোনো ডেটা মুছে ফেলা বা পরিবর্তন করা হবে না।
              বর্তমান ডেটাবেজ মোট — আয়: {formatTaka(currentDbTotals.generalIncomeTotal)} · ব্যয়:{' '}
              {formatTaka(currentDbTotals.generalExpenseTotal)} · নির্মাণ:{' '}
              {toBnDigits(currentDbTotals.constructionCount)} টি।
            </p>
          </div>
        </div>
        {!canRestore && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 shrink-0">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>আপনার মাইগ্রেশন চালানোর অনুমতি নেই</span>
          </span>
        )}
      </div>

      {/* Step 1: Upload Screen */}
      {!preview && !report && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <FileJson className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ১. পুরোনো JSON ব্যাকআপ ফাইল আপলোড করুন
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  পুরোনো HTML সফটওয়্যার থেকে ডাউনলোড করা{' '}
                  <code className="px-1 py-0.5 rounded bg-slate-100 text-slate-800">
                    Madrasah_Accounts_Backup_*.json
                  </code>{' '}
                  ফাইল নির্বাচন করুন। ফাইলটি আপলোড করার সাথে সাথে সরাসরি ডেটাবেজে যাবে না — আগে পূর্ণাঙ্গ প্রিভিউ ও ডুপ্লিকেট বিশ্লেষণ দেখানো হবে।
                </p>
              </div>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileChange(file);
              }}
              className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:border-blue-500 hover:bg-blue-50/30 transition-colors p-8 text-center cursor-pointer"
            >
              <Upload className="h-8 w-8 text-blue-700 mx-auto" />
              <div className="mt-3 text-sm font-bold text-slate-900">
                JSON ব্যাকআপ ফাইল এখানে ড্র্যাগ করুন অথবা ক্লিক করে নির্বাচন করুন
              </div>
              <p className="mt-1 text-xs text-slate-500">
                সমর্থিত বিভাগ: incomeData, expenseData, monthlyData, incomeSectors, expenseSectors, settings, constructionData, constructionSectors
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileChange(f);
                  e.target.value = '';
                }}
              />
            </div>

            {parseError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 flex items-start gap-2">
                <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{parseError}</span>
              </div>
            )}

            {localTotalCount > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <HardDriveUpload className="h-4.5 w-4.5 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-emerald-950">
                      এই ব্রাউজারে পুরোনো লোকাল হিসাব সংরক্ষিত আছে ({toBnDigits(localTotalCount)} টি রেকর্ড)
                    </div>
                    <p className="text-[11px] text-emerald-800 mt-0.5">
                      আলাদা JSON ফাইল না থাকলে সরাসরি এই ব্রাউজারের পুরোনো হিসাব প্রিভিউ করে মাইগ্রেট করতে পারেন।
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLoadBrowserLocal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>লোকাল ডেটা প্রিভিউ করুন</span>
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">মাইগ্রেশন নিরাপত্তা ও নিয়মাবলি</h3>
            <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0 mt-0.5" />
                <span>প্রতিটি রেকর্ড নির্দিষ্ট টেবিলে (income, expense, monthly, construction, categories, settings) যাবে।</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0 mt-0.5" />
                <span>পুরোনো ID, তারিখ, বই ও রশিদ নম্বর, খাত, দাতা/গ্রহীতা, বিবরণ ও সময়কাল অক্ষত রাখা হবে।</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0 mt-0.5" />
                <span>ইমপোর্টের আগে ডুপ্লিকেট এবং অবৈধ তারিখ/অঙ্ক চিহ্নিত করে প্রিভিউ দেখানো হবে।</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0 mt-0.5" />
                <span>নতুন ডেটাবেজের আয়, ব্যয় ও স্থিতি পুরোনো ডেটার সাথে ১০০% না মিললে Migration Complete দেখাবে না।</span>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Step 2: Pre-Import Preview */}
      {preview && !report && (
        <div className="space-y-5">
          {/* File Summary Header */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-bold text-blue-800">
                    <FileJson className="h-3.5 w-3.5" />
                    <span>{preview.fileName}</span>
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    ({toBnDigits((preview.fileSizeBytes / 1024).toFixed(1))} KB)
                  </span>
                  {preview.backupVersion !== undefined && (
                    <span className="text-xs text-slate-500">
                      · ভার্সন: {toBnDigits(String(preview.backupVersion))}
                    </span>
                  )}
                  {preview.backupCreatedAt && (
                    <span className="text-xs text-slate-500">
                      · তৈরির তারিখ: {formatDateBn(preview.backupCreatedAt.slice(0, 10))}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-1.5">
                  শনাক্তকৃত বিভাগ: {preview.detectedSections.join(', ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {preview.settingsPayload && canManageSettings && (
                  <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={migrateSettings}
                      onChange={(e) => setMigrateSettings(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>সেটিংস ও নোটিশও মাইগ্রেট করুন</span>
                  </label>
                )}
                <button
                  type="button"
                  disabled={running || !canRestore || preview.counts.totalBackupRecords === 0}
                  onClick={handleStartMigration}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-bold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <CloudUpload className="h-4 w-4" />
                  <span>
                    {running
                      ? 'মাইগ্রেশন চলছে...'
                      : `নিরাপদ মাইগ্রেশন শুরু করুন (${toBnDigits(preview.counts.totalNewToImport)} টি নতুন)`}
                  </span>
                </button>
              </div>
            </div>

            {running && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
                  <span>{progressStage}</span>
                  <span className="tabular-nums">{toBnDigits(progressPercent)}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-blue-100 overflow-hidden">
                  <div
                    className="h-full bg-blue-700 transition-all duration-200"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Pre-Import Record & Financial Preview Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">আয় (incomeData)</div>
                <div className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
                  {toBnDigits(preview.counts.income.totalInBackup)} টি
                </div>
                <div className="mt-1 text-[11px] text-slate-600 tabular-nums">
                  নতুন: {toBnDigits(preview.counts.income.newToImport)} · ডুপ্লিকেট:{' '}
                  {toBnDigits(preview.counts.income.duplicateCount)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">ব্যয় (expenseData)</div>
                <div className="mt-1 text-lg font-bold text-rose-700 tabular-nums">
                  {toBnDigits(preview.counts.expense.totalInBackup)} টি
                </div>
                <div className="mt-1 text-[11px] text-slate-600 tabular-nums">
                  নতুন: {toBnDigits(preview.counts.expense.newToImport)} · ডুপ্লিকেট:{' '}
                  {toBnDigits(preview.counts.expense.duplicateCount)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">মাসিক (monthlyData)</div>
                <div className="mt-1 text-lg font-bold text-blue-700 tabular-nums">
                  {toBnDigits(preview.counts.monthly.totalInBackup)} টি
                </div>
                <div className="mt-1 text-[11px] text-slate-600 tabular-nums">
                  নতুন: {toBnDigits(preview.counts.monthly.newToImport)} · ডুপ্লিকেট:{' '}
                  {toBnDigits(preview.counts.monthly.duplicateCount)}
                </div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3.5">
                <div className="text-[11px] font-semibold text-amber-900">নির্মাণ (constructionData)</div>
                <div className="mt-1 text-lg font-bold text-amber-900 tabular-nums">
                  {toBnDigits(preview.counts.construction.totalInBackup)} টি
                </div>
                <div className="mt-1 text-[11px] text-amber-800 tabular-nums">
                  নতুন: {toBnDigits(preview.counts.construction.newToImport)} · ডুপ্লিকেট:{' '}
                  {toBnDigits(preview.counts.construction.duplicateCount)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 col-span-2 lg:col-span-1">
                <div className="text-[11px] font-semibold text-slate-500">মোট ত্রুটি / ডুপ্লিকেট</div>
                <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                  {toBnDigits(preview.counts.totalInvalid)} / {toBnDigits(preview.counts.totalDuplicates)}
                </div>
                <div className="mt-1 text-[11px] text-slate-600">
                  ত্রুটিপূর্ণ সারি · ডুপ্লিকেট সারি
                </div>
              </div>
            </div>

            {/* Source Totals Preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="text-xs font-bold text-slate-700 mb-2">
                  পুরোনো ব্যাকআপের সাধারণ হিসাব সারসংক্ষেপ
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-slate-500">মোট আয়</div>
                    <div className="font-bold text-emerald-700 tabular-nums mt-0.5">
                      {formatTaka(preview.sourceTotals.generalIncomeTotal)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">মোট ব্যয়</div>
                    <div className="font-bold text-rose-700 tabular-nums mt-0.5">
                      {formatTaka(preview.sourceTotals.generalExpenseTotal)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">স্থিতি</div>
                    <div className="font-bold text-blue-700 tabular-nums mt-0.5">
                      {formatTaka(preview.sourceTotals.generalBalance)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50/20 p-4">
                <div className="text-xs font-bold text-amber-900 mb-2">
                  পুরোনো ব্যাকআপের নির্মাণ তহবিল সারসংক্ষেপ
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <div className="text-slate-600">নির্মাণ আয়</div>
                    <div className="font-bold text-emerald-700 tabular-nums mt-0.5">
                      {formatTaka(preview.sourceTotals.constructionIncomeTotal)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600">নির্মাণ ব্যয়</div>
                    <div className="font-bold text-rose-700 tabular-nums mt-0.5">
                      {formatTaka(preview.sourceTotals.constructionExpenseTotal)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600">নির্মাণ স্থিতি</div>
                    <div className="font-bold text-amber-900 tabular-nums mt-0.5">
                      {formatTaka(preview.sourceTotals.constructionBalance)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {preview.counts.totalDuplicates > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 flex items-start gap-2">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  মোট {toBnDigits(preview.counts.totalDuplicates)} টি ডুপ্লিকেট রেকর্ড শনাক্ত হয়েছে। ডাবল এন্ট্রি এড়াতে এগুলো বাদ দিয়ে শুধু নতুন রেকর্ড ইমপোর্ট করা হবে।
                </span>
              </div>
            )}
          </div>

          {/* Preview Tabs & Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'income', label: `আয় (${toBnDigits(preview.counts.income.totalInBackup)})` },
                    { id: 'expense', label: `ব্যয় (${toBnDigits(preview.counts.expense.totalInBackup)})` },
                    { id: 'monthly', label: `মাসিক (${toBnDigits(preview.counts.monthly.totalInBackup)})` },
                    { id: 'construction', label: `নির্মাণ (${toBnDigits(preview.counts.construction.totalInBackup)})` },
                    { id: 'sectors', label: 'খাত ও সেটিংস' },
                    { id: 'errors', label: `ত্রুটি (${toBnDigits(preview.validationErrors.length)})` },
                  ] as { id: PreviewTab; label: string }[]
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setPreviewTab(t.id);
                      setPage(1);
                    }}
                    className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      previewTab === t.id
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {previewTab !== 'sectors' && previewTab !== 'errors' && (
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as 'all' | MigrationRowStatus);
                    setPage(1);
                  }}
                  className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700"
                >
                  <option value="all">সকল অবস্থা</option>
                  <option value="new">শুধু নতুন</option>
                  <option value="duplicate_db">ডুপ্লিকেট (ডেটাবেজ)</option>
                  <option value="duplicate_file">ডুপ্লিকেট (ফাইল)</option>
                  <option value="invalid">ত্রুটিপূর্ণ</option>
                </select>
              )}
            </div>

            {previewTab === 'sectors' ? (
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-lg border border-slate-200 p-4 space-y-2">
                  <div className="font-bold text-slate-900">আয়ের খাত ({toBnDigits(preview.incomeSectors.length)})</div>
                  <div className="flex flex-wrap gap-1.5">
                    {preview.incomeSectors.map((s) => (
                      <span
                        key={s.name}
                        className={`rounded-md border px-2 py-1 font-medium ${
                          s.isNew
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {s.name} {s.isNew ? '(নতুন)' : ''}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 space-y-2">
                  <div className="font-bold text-slate-900">ব্যয়ের খাত ({toBnDigits(preview.expenseSectors.length)})</div>
                  <div className="flex flex-wrap gap-1.5">
                    {preview.expenseSectors.map((s) => (
                      <span
                        key={s.name}
                        className={`rounded-md border px-2 py-1 font-medium ${
                          s.isNew
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {s.name} {s.isNew ? '(নতুন)' : ''}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 space-y-2">
                  <div className="font-bold text-slate-900">নির্মাণ খাত ({toBnDigits(preview.constructionSectors.length)})</div>
                  <div className="flex flex-wrap gap-1.5">
                    {preview.constructionSectors.map((s) => (
                      <span
                        key={s.name}
                        className={`rounded-md border px-2 py-1 font-medium ${
                          s.isNew
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {s.name} {s.isNew ? '(নতুন)' : ''}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 space-y-1.5">
                  <div className="font-bold text-slate-900">সেটিংস (settings)</div>
                  {preview.settingsPayload ? (
                    <div className="space-y-1 text-slate-600">
                      <div>প্রতিষ্ঠান: {preview.settingsPayload.institutionName || '—'}</div>
                      <div>ঠিকানা: {preview.settingsPayload.address || '—'}</div>
                      <div>মোবাইল: {preview.settingsPayload.mobile || '—'}</div>
                      <div>নোটিশ: {preview.settingsPayload.notice || '—'}</div>
                    </div>
                  ) : (
                    <div className="text-slate-500">ফাইলে কোনো সেটিংস তথ্য পাওয়া যায়নি।</div>
                  )}
                </div>
              </div>
            ) : previewTab === 'errors' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="px-4 py-2.5 text-left">বিভাগ</th>
                      <th className="px-4 py-2.5 text-center">সারি</th>
                      <th className="px-4 py-2.5 text-left">বিবরণ</th>
                      <th className="px-4 py-2.5 text-left">ত্রুটির কারণ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.validationErrors.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                          প্রাথমিক যাচাইয়ে কোনো ত্রুটিপূর্ণ সারি পাওয়া যায়নি।
                        </td>
                      </tr>
                    ) : (
                      preview.validationErrors.map((err, i) => (
                        <tr key={i}>
                          <td className="px-4 py-2.5 font-semibold text-slate-800">{err.tableLabel}</td>
                          <td className="px-4 py-2.5 text-center tabular-nums">{toBnDigits(err.rowIndex)}</td>
                          <td className="px-4 py-2.5 text-slate-700">{err.summary}</td>
                          <td className="px-4 py-2.5 text-rose-700 font-medium">{err.reason}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                        <th className="px-4 py-2.5 text-center">সারি</th>
                        <th className="px-4 py-2.5 text-left">তারিখ</th>
                        <th className="px-4 py-2.5 text-left">বিবরণ ও পুরোনো ID</th>
                        <th className="px-4 py-2.5 text-right">পরিমাণ (৳)</th>
                        <th className="px-4 py-2.5 text-center">অবস্থা</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedRows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                            এই ফিল্টারে কোনো রেকর্ড নেই।
                          </td>
                        </tr>
                      ) : (
                        pagedRows.map((row) => {
                          const r = row.record as {
                            date?: string;
                            amount?: number;
                            id?: string;
                            legacyId?: string;
                          };
                          const badge = STATUS_BADGE[row.status];
                          return (
                            <tr key={`${previewTab}-${row.rowIndex}`} className="hover:bg-slate-50/70">
                              <td className="px-4 py-2.5 text-center tabular-nums text-slate-500">
                                {toBnDigits(row.rowIndex)}
                              </td>
                              <td className="px-4 py-2.5 tabular-nums text-slate-700 whitespace-nowrap">
                                {r.date ? formatDateBn(r.date) : '—'}
                              </td>
                              <td className="px-4 py-2.5 text-slate-800">
                                <div className="font-medium">{row.rawSummary}</div>
                                {(r.id || r.legacyId) && (
                                  <div className="text-[11px] text-slate-400">
                                    ID: {r.id || r.legacyId}
                                  </div>
                                )}
                                {(row.reason || row.duplicateOf) && (
                                  <div className="text-[11px] text-rose-700 mt-0.5">
                                    {row.reason || row.duplicateOf}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-right font-bold tabular-nums text-slate-900 whitespace-nowrap">
                                {formatTaka(r.amount || 0)}
                              </td>
                              <td className="px-4 py-2.5 text-center whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                <PaginationBar
                  currentPage={safePage}
                  pageSize={pageSize}
                  totalItems={filteredRows.length}
                  onPageChange={setPage}
                  onPageSizeChange={(n) => {
                    setPageSize(n);
                    setPage(1);
                  }}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* Step 4: Final Migration Report & Reconciliation */}
      {report && (
        <div className="space-y-5">
          {/* Strict Complete vs Incomplete Verdict */}
          <div
            className={`rounded-xl border p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 ${
              report.isComplete
                ? 'border-emerald-300 bg-emerald-50/70'
                : 'border-rose-300 bg-rose-50/70'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  report.isComplete ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                }`}
              >
                {report.isComplete ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
              </div>
              <div>
                <h2
                  className={`text-base font-bold ${
                    report.isComplete ? 'text-emerald-950' : 'text-rose-950'
                  }`}
                >
                  {report.isComplete
                    ? 'মাইগ্রেশন সম্পূর্ণ (Migration Complete — সকল হিসাব ১০০% মিলেছে)'
                    : 'মাইগ্রেশন অসম্পূর্ণ / হিসাব অমিল (Migration Incomplete)'}
                </h2>
                <p
                  className={`text-xs mt-1 ${
                    report.isComplete ? 'text-emerald-800' : 'text-rose-800'
                  }`}
                >
                  ফাইল: {report.fileName} · টার্গেট:{' '}
                  {report.targetMode === 'supabase' ? 'Supabase PostgreSQL' : 'লোকাল ডেটাবেজ'}
                </p>
                {!report.isComplete && report.incompleteReasons.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-rose-900 list-disc list-inside">
                    {report.incompleteReasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                downloadJson(`Migration_Report_${todayIso()}.json`, report)
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>রিপোর্ট ডাউনলোড (JSON)</span>
            </button>
          </div>

          {/* Required 8 Migration Report Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">মোট আয় রেকর্ড (উৎস / DB)</div>
              <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                {toBnDigits(report.summaryCounts.totalIncomeRecords)} /{' '}
                {toBnDigits(report.newDbTotals.incomeCount)} টি
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">মোট ব্যয় রেকর্ড (উৎস / DB)</div>
              <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
                {toBnDigits(report.summaryCounts.totalExpenseRecords)} /{' '}
                {toBnDigits(report.newDbTotals.expenseCount)} টি
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">মোট মাসিক রেকর্ড (উৎস / DB)</div>
              <div className="mt-1 text-xl font-bold text-blue-700 tabular-nums">
                {toBnDigits(report.summaryCounts.totalMonthlyRecords)} /{' '}
                {toBnDigits(report.newDbTotals.monthlyCount)} টি
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
              <div className="text-xs text-amber-900">মোট নির্মাণ রেকর্ড (উৎস / DB)</div>
              <div className="mt-1 text-xl font-bold text-amber-900 tabular-nums">
                {toBnDigits(report.summaryCounts.totalConstructionRecords)} /{' '}
                {toBnDigits(report.newDbTotals.constructionCount)} টি
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-white p-4">
              <div className="text-xs text-slate-500">মোট Import সফল</div>
              <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                {toBnDigits(report.summaryCounts.totalImportSuccess)} টি
              </div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-white p-4">
              <div className="text-xs text-slate-500">মোট Import ব্যর্থ</div>
              <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
                {toBnDigits(report.summaryCounts.totalImportFailed)} টি
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-white p-4">
              <div className="text-xs text-slate-500">Duplicate সংখ্যা (বাদ পড়েছে)</div>
              <div className="mt-1 text-xl font-bold text-amber-800 tabular-nums">
                {toBnDigits(report.summaryCounts.totalDuplicateCount)} টি
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">পুরোনো ও নতুন স্থিতির পার্থক্য</div>
              <div
                className={`mt-1 text-xl font-bold tabular-nums ${
                  Math.abs(report.differences.generalBalanceDiff) < 0.01 &&
                  Math.abs(report.differences.constructionBalanceDiff) < 0.01
                    ? 'text-emerald-700'
                    : 'text-rose-700'
                }`}
              >
                {formatTaka(report.differences.generalBalanceDiff)}
              </div>
            </div>
          </div>

          {/* Financial Reconciliation Table (Old vs New DB Totals) */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  পুরোনো ও নতুন হিসাবের পূর্ণাঙ্গ মিল যাচাই (Reconciliation Report)
                </h3>
              </div>
              <span
                className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
                  report.isReconciled
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                {report.isReconciled ? 'সকল অঙ্ক মিলেছে' : 'অঙ্ক অমিল আছে'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 text-left">হিসাবের খাত</th>
                    <th className="px-4 py-3 text-right">পুরোনো ডেটা (JSON)</th>
                    <th className="px-4 py-3 text-right">নতুন Database হিসাব</th>
                    <th className="px-4 py-3 text-right">পার্থক্য (নতুন − পুরোনো)</th>
                    <th className="px-4 py-3 text-center">যাচাই অবস্থা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    {
                      label: 'সাধারণ মোট আয় (দৈনিক + মাসিক আয়)',
                      oldVal: report.oldTotals.generalIncomeTotal,
                      newVal: report.newDbTotals.generalIncomeTotal,
                      diff: report.differences.generalIncomeDiff,
                    },
                    {
                      label: 'সাধারণ মোট ব্যয় (দৈনিক + মাসিক ব্যয়)',
                      oldVal: report.oldTotals.generalExpenseTotal,
                      newVal: report.newDbTotals.generalExpenseTotal,
                      diff: report.differences.generalExpenseDiff,
                    },
                    {
                      label: 'সাধারণ বর্তমান স্থিতি (আয় − ব্যয়)',
                      oldVal: report.oldTotals.generalBalance,
                      newVal: report.newDbTotals.generalBalance,
                      diff: report.differences.generalBalanceDiff,
                    },
                    {
                      label: 'নির্মাণ তহবিল মোট আয়',
                      oldVal: report.oldTotals.constructionIncomeTotal,
                      newVal: report.newDbTotals.constructionIncomeTotal,
                      diff: report.differences.constructionIncomeDiff,
                    },
                    {
                      label: 'নির্মাণ তহবিল মোট ব্যয়',
                      oldVal: report.oldTotals.constructionExpenseTotal,
                      newVal: report.newDbTotals.constructionExpenseTotal,
                      diff: report.differences.constructionExpenseDiff,
                    },
                    {
                      label: 'নির্মাণ তহবিল বর্তমান স্থিতি',
                      oldVal: report.oldTotals.constructionBalance,
                      newVal: report.newDbTotals.constructionBalance,
                      diff: report.differences.constructionBalanceDiff,
                    },
                  ].map((row) => {
                    const matched = Math.abs(row.diff) < 0.01;
                    return (
                      <tr key={row.label} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-semibold text-slate-800">{row.label}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                          {formatTaka(row.oldVal)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-bold text-slate-900">
                          {formatTaka(row.newVal)}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right tabular-nums font-bold ${
                            matched ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {formatTaka(row.diff)}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
                              matched
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-rose-200 bg-rose-50 text-rose-700'
                            }`}
                          >
                            {matched ? 'সঠিক' : 'অমিল'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Per-Table Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">
                টেবিলভিত্তিক ইমপোর্ট ফলাফল
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="px-4 py-2.5 text-left">ডেটাবেজ টেবিল</th>
                    <th className="px-4 py-2.5 text-center">ব্যাকআপে মোট</th>
                    <th className="px-4 py-2.5 text-center">নতুন সফল</th>
                    <th className="px-4 py-2.5 text-center">ডুপ্লিকেট</th>
                    <th className="px-4 py-2.5 text-center">ব্যর্থ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    { name: 'আয়ের হিসাব (income_records)', s: report.sections.income },
                    { name: 'ব্যয়ের হিসাব (expense_records)', s: report.sections.expense },
                    { name: 'মাসিক হিসাব (monthly_accounts)', s: report.sections.monthly },
                    { name: 'নির্মাণ হিসাব (construction_records)', s: report.sections.construction },
                  ].map((item) => (
                    <tr key={item.name}>
                      <td className="px-4 py-2.5 font-semibold text-slate-800">{item.name}</td>
                      <td className="px-4 py-2.5 text-center tabular-nums">{toBnDigits(item.s.totalInBackup)}</td>
                      <td className="px-4 py-2.5 text-center tabular-nums font-bold text-emerald-700">
                        {toBnDigits(item.s.importedSuccess)}
                      </td>
                      <td className="px-4 py-2.5 text-center tabular-nums font-semibold text-amber-800">
                        {toBnDigits(item.s.duplicateCount)}
                      </td>
                      <td className="px-4 py-2.5 text-center tabular-nums font-bold text-rose-700">
                        {toBnDigits(item.s.importedFailed)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Error Report */}
          {report.errors.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-white overflow-hidden">
              <div className="border-b border-rose-200 bg-rose-50/70 px-5 py-3.5 flex items-center gap-2">
                <XCircle className="h-4 w-4 text-rose-700" />
                <h3 className="text-sm font-bold text-rose-950">
                  Error Report ({toBnDigits(report.errors.length)} টি ত্রুটি)
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="px-4 py-2.5 text-left">টেবিল / বিভাগ</th>
                      <th className="px-4 py-2.5 text-center">সারি নং</th>
                      <th className="px-4 py-2.5 text-left">রেকর্ড বিবরণ</th>
                      <th className="px-4 py-2.5 text-right">টাকা</th>
                      <th className="px-4 py-2.5 text-left">ত্রুটির কারণ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.errors.map((err, i) => (
                      <tr key={i}>
                        <td className="px-4 py-2.5 font-semibold text-slate-800">{err.tableLabel}</td>
                        <td className="px-4 py-2.5 text-center tabular-nums">
                          {err.rowIndex ? toBnDigits(err.rowIndex) : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">{err.summary}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {err.amount !== undefined ? formatTaka(err.amount) : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-rose-700 font-medium">{err.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
