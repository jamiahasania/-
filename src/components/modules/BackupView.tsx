import { useRef, type ReactNode } from 'react';
import {
  Building2,
  CloudUpload,
  DatabaseBackup,
  Download,
  Mail,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { toBnDigits } from '../../utils/bengali';
import { PageHeader } from '../ui/PageHeader';

interface BackupViewProps {
  counts: {
    income: number;
    expense: number;
    monthly: number;
    construction: number;
  };
  portalCounts?: {
    students: number;
    admissions: number;
    teachers: number;
    payroll: number;
    routineSlots: number;
    syllabus: number;
    events: number;
    attendance: number;
    smsLogs: number;
    gallery: number;
    notices: number;
    totalCampusRecords: number;
  };
  lastSavedAt?: string | null;
  storageProtected?: boolean;
  cloudSyncSection?: ReactNode;
  localMigrationCounts: {
    income: number;
    expense: number;
    monthly: number;
    construction: number;
  };
  isSupabaseMode: boolean;
  canWrite: boolean;
  canExport?: boolean;
  canRestore?: boolean;
  migrating: boolean;
  onMigrateLocalToCloud: () => void;
  onExportFullBackup: () => void;
  onEmailBackup?: () => void;
  onImportFullBackup: (file: File) => void;
  onExportConstructionBackup: () => void;
  onImportConstructionBackup: (file: File) => void;
  onLoadDemo: () => void;
  onResetGeneral: () => void;
  onOpenMigration?: () => void;
}

export function BackupView({
  counts,
  portalCounts,
  lastSavedAt,
  storageProtected = false,
  cloudSyncSection,
  localMigrationCounts,
  isSupabaseMode,
  canWrite,
  canExport = true,
  canRestore,
  migrating,
  onMigrateLocalToCloud,
  onExportFullBackup,
  onEmailBackup,
  onImportFullBackup,
  onExportConstructionBackup,
  onImportConstructionBackup,
  onLoadDemo,
  onResetGeneral,
  onOpenMigration,
}: BackupViewProps) {
  const allowRestore = canRestore ?? canWrite;
  const fullInputRef = useRef<HTMLInputElement>(null);
  const conInputRef = useRef<HTMLInputElement>(null);

  const localTotal =
    localMigrationCounts.income +
    localMigrationCounts.expense +
    localMigrationCounts.monthly +
    localMigrationCounts.construction;

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'প্রশাসন ও সিস্টেম', 'ব্যাকআপ ও রিস্টোর']}
        title="ব্যাকআপ, রিস্টোর ও ক্লাউড মাইগ্রেশন কেন্দ্র"
        subtitle="পূর্বের JSON ব্যাকআপ ফাইলের সাথে ১০০% সামঞ্জস্যপূর্ণ। লোকাল ডেটা নিরাপদে কেন্দ্রীয় ডেটাবেজে স্থানান্তর করুন।"
      />

      {cloudSyncSection}

      {/* Current Record Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">আয়ের এন্ট্রি</div>
          <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
            {toBnDigits(counts.income)} টি
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">ব্যয়ের এন্ট্রি</div>
          <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
            {toBnDigits(counts.expense)} টি
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">মাসিক / প্রারম্ভিক</div>
          <div className="mt-1 text-xl font-bold text-blue-700 tabular-nums">
            {toBnDigits(counts.monthly)} টি
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
          <div className="text-xs text-amber-900">নির্মাণ তহবিল</div>
          <div className="mt-1 text-xl font-bold text-amber-900 tabular-nums">
            {toBnDigits(counts.construction)} টি
          </div>
        </div>
      </div>

      {/* Full Campus & Academic Persistence Summary */}
      {portalCounts && (
        <div className="rounded-xl border border-emerald-200 bg-white p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                স্থায়ীভাবে সংরক্ষিত সব তথ্য ({toBnDigits(portalCounts.totalCampusRecords)} টি একাডেমিক ও ক্যাম্পাস রেকর্ড)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isSupabaseMode
                  ? 'ক্লাউড (Supabase) ও অফলাইন হাই-ক্যাপাসিটি IndexedDB স্টোরেজে স্বয়ংক্রিয়ভাবে সংরক্ষিত হচ্ছে।'
                  : storageProtected
                    ? 'ব্রাউজারের সুরক্ষিত হাই-ক্যাপাসিটি IndexedDB স্টোরেজে স্থায়ীভাবে সংরক্ষিত হচ্ছে (বড় ছবি ও হাজারো রেকর্ড নিরাপদ)।'
                    : 'হাই-ক্যাপাসিটি IndexedDB স্টোরেজে স্বয়ংক্রিয়ভাবে সংরক্ষিত হচ্ছে।'}
              </p>
            </div>
            {lastSavedAt && (
              <div className="text-xs font-semibold text-emerald-800 tabular-nums shrink-0">
                সর্বশেষ সংরক্ষণ: {new Date(lastSavedAt).toLocaleString('bn-BD')}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="rounded-lg bg-slate-50 p-2.5">
              <div className="text-slate-500">শিক্ষার্থী</div>
              <div className="font-bold text-slate-900 text-sm tabular-nums mt-0.5">
                {toBnDigits(portalCounts.students)} জন
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <div className="text-slate-500">ভর্তি আবেদন</div>
              <div className="font-bold text-slate-900 text-sm tabular-nums mt-0.5">
                {toBnDigits(portalCounts.admissions)} টি
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <div className="text-slate-500">শিক্ষক ও স্টাফ</div>
              <div className="font-bold text-slate-900 text-sm tabular-nums mt-0.5">
                {toBnDigits(portalCounts.teachers)} জন
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <div className="text-slate-500">রুটিন ও সিলেবাস</div>
              <div className="font-bold text-slate-900 text-sm tabular-nums mt-0.5">
                {toBnDigits(portalCounts.routineSlots + portalCounts.syllabus)} টি
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <div className="text-slate-500">উপস্থিতি ও SMS</div>
              <div className="font-bold text-slate-900 text-sm tabular-nums mt-0.5">
                {toBnDigits(portalCounts.attendance + portalCounts.smsLogs)} টি
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <div className="text-slate-500">গ্যালারি ও নোটিশ</div>
              <div className="font-bold text-slate-900 text-sm tabular-nums mt-0.5">
                {toBnDigits(portalCounts.gallery + portalCounts.notices + portalCounts.events)} টি
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive JSON Migration & Reconciliation Banner */}
      {allowRestore && onOpenMigration && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-800">
              <CloudUpload className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                পুরোনো JSON ব্যাকআপ মাইগ্রেশন উইজার্ড (Preview ও হিসাব মিল রিপোর্ট)
              </h2>
              <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                ইমপোর্টের আগে ডুপ্লিকেট শনাক্তকরণ, প্রতিটি টেবিলের প্রিভিউ এবং মাইগ্রেশন শেষে পুরোনো বনাম নতুন হিসাবের পূর্ণাঙ্গ মিল যাচাই রিপোর্ট দেখুন।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenMigration}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <CloudUpload className="h-4 w-4" />
            <span>মাইগ্রেশন উইজার্ড খুলুন</span>
          </button>
        </div>
      )}

      {/* Zero-Loss LocalStorage -> Supabase Migration Card */}
      {isSupabaseMode && localTotal > 0 && allowRestore && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
              <CloudUpload className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                এই ব্রাউজারে সংরক্ষিত পুরোনো লোকাল হিসাব পাওয়া গেছে ({toBnDigits(localTotal)} টি এন্ট্রি)
              </h2>
              <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                আয়: {toBnDigits(localMigrationCounts.income)} · ব্যয়:{' '}
                {toBnDigits(localMigrationCounts.expense)} · মাসিক:{' '}
                {toBnDigits(localMigrationCounts.monthly)} · নির্মাণ:{' '}
                {toBnDigits(localMigrationCounts.construction)} — ডুপ্লিকেট ছাড়াই নিরাপদভাবে Supabase ডেটাবেজে স্থানান্তর করুন।
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={migrating}
            onClick={onMigrateLocalToCloud}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <CloudUpload className="h-4 w-4" />
            <span>{migrating ? 'মাইগ্রেট হচ্ছে...' : 'ক্লাউডে মাইগ্রেট করুন'}</span>
          </button>
        </div>
      )}

      {/* Main Backup Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Full Backup */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <DatabaseBackup className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                সব তথ্যের পূর্ণাঙ্গ ব্যাকআপ (JSON ব্যাকআপ v4)
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                আয়, ব্যয়, মাসিক হিসাব, নির্মাণ তহবিল, খাত, সেটিংস এবং স্টুডেন্ট, ভর্তি আবেদন, শিক্ষক, পে-রোল, রুটিন, সিলেবাস, উপস্থিতি, SMS, গ্যালারি, সাফল্য ও নোটিশসহ ১০০% তথ্য এক ফাইলে সংরক্ষণ ও রিস্টোর করুন। (পুরোনো v1–v3 ব্যাকআপও সম্পূর্ণ সমর্থিত।)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            {canExport && (
              <>
                <button
                  type="button"
                  onClick={onExportFullBackup}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 transition-all active:scale-[0.98] cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>পূর্ণাঙ্গ ব্যাকআপ ডাউনলোড</span>
                </button>
                {onEmailBackup && (
                  <button
                    type="button"
                    onClick={onEmailBackup}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors cursor-pointer"
                  >
                    <Mail className="h-4 w-4" />
                    <span>জিমেইলে ব্যাকআপ পাঠান</span>
                  </button>
                )}
              </>
            )}
            {allowRestore && (
              <>
                <button
                  type="button"
                  onClick={() => fullInputRef.current?.click()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  <span>JSON ফাইল রিস্টোর</span>
                </button>
                <input
                  ref={fullInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportFullBackup(file);
                    e.target.value = '';
                  }}
                />
              </>
            )}
          </div>
        </div>

        {/* Construction Only Backup */}
        <div className="rounded-xl border border-amber-200 bg-white p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-800">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                নির্মাণ হিসাব (পৃথক ব্যাকআপ ও রিস্টোর)
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                শুধুমাত্র নির্মাণ তহবিলের ডাটা আলাদা JSON ফাইলে সংরক্ষণ করুন। পূর্বের ভার্সনের ফাইলও (trans / transactions / cats) স্বয়ংক্রিয়ভাবে রিস্টোর হবে।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            {canExport && (
              <button
                type="button"
                onClick={onExportConstructionBackup}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber-700 px-4 text-sm font-semibold text-white hover:bg-amber-800 transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>নির্মাণ ব্যাকআপ ডাউনলোড</span>
              </button>
            )}
            {allowRestore && (
              <>
                <button
                  type="button"
                  onClick={() => conInputRef.current?.click()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-amber-300 bg-amber-50/60 px-4 text-sm font-semibold text-amber-950 hover:bg-amber-100/80 transition-colors cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  <span>নির্মাণ JSON রিস্টোর</span>
                </button>
                <input
                  ref={conInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportConstructionBackup(file);
                    e.target.value = '';
                  }}
                />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Demo & Reset Cards */}
      {allowRestore && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">নমুনা হিসাব ডাটা (ডেমো)</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  রিপোর্ট, চার্ট ও A4 প্রিন্ট পরীক্ষা করতে নমুনা মাদ্রাসা হিসাব লোড করুন।
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>ডেমো ডাটা লোড</span>
            </button>
          </div>

          <div className="rounded-xl border border-rose-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <Trash2 className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-rose-900">সাধারণ হিসাব রিসেট</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  সকল সাধারণ আয়, ব্যয় ও মাসিক হিসাব মুছে ফেলবে (নির্মাণ তহবিল অক্ষত থাকবে)।
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onResetGeneral}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>সাধারণ হিসাব মুছুন</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
