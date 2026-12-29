import { CheckCircle2, Cloud, CloudOff, DownloadCloud, LogIn, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { toBnDigits } from '../../utils/bengali';

interface CloudSyncCardProps {
  cloudUserEmail: string | null;
  cloudUserName: string | null;
  cloudRole: string | null;
  cloudSyncStatus: 'disconnected' | 'connecting' | 'synced' | 'saving' | 'error' | 'pending_approval';
  cloudLastSavedAt: string | null;
  cloudRevision: number | null;
  cloudError: string;
  isOnline: boolean;
  onConnectGoogle: () => void;
  onSyncPushNow: () => void;
  onPullFromCloud: () => void;
  onDisconnect: () => void;
}

export function CloudSyncCard({
  cloudUserEmail,
  cloudUserName,
  cloudRole,
  cloudSyncStatus,
  cloudLastSavedAt,
  cloudRevision,
  cloudError,
  isOnline,
  onConnectGoogle,
  onSyncPushNow,
  onPullFromCloud,
  onDisconnect,
}: CloudSyncCardProps) {
  const isConnected = Boolean(cloudUserEmail);
  const canWrite = cloudRole === 'super_admin' || cloudRole === 'admin' || cloudRole === 'accountant';

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-white">
            {isConnected && isOnline ? (
              <Cloud className="h-5 w-5" />
            ) : (
              <CloudOff className="h-5 w-5" />
            )}
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              স্থায়ী ক্লাউড সংরক্ষণ (সব ডিভাইসে স্বয়ংক্রিয় ব্যাকআপ)
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {!isConnected
                ? 'একবার আপনার Google অ্যাকাউন্ট দিয়ে যুক্ত করলেই মাদ্রাসার হিসাব, শিক্ষার্থী, ভর্তি আবেদন, শিক্ষক, রুটিন, সিলেবাস, ছবি ও সকল তথ্য স্থায়ীভাবে ক্লাউডে সংরক্ষিত হবে।'
                : cloudSyncStatus === 'pending_approval'
                  ? 'এই Google অ্যাকাউন্টটি যুক্ত হয়েছে, তবে এখনো অনুমোদিত নয়। অনুগ্রহ করে মূল অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।'
                  : 'আপনার সকল তথ্য এখন ক্লাউডে স্থায়ীভাবে সংরক্ষিত হচ্ছে। যেকোনো ফোন বা কম্পিউটার থেকে একই Google অ্যাকাউন্টে লগইন করলেই সব তথ্য পাওয়া যাবে।'}
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {!isConnected ? (
            <button
              type="button"
              disabled={cloudSyncStatus === 'connecting'}
              onClick={onConnectGoogle}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <LogIn className="h-4 w-4" />
              <span>
                {cloudSyncStatus === 'connecting' ? 'সংযোগ হচ্ছে...' : 'Google দিয়ে চালু করুন'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onDisconnect}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>সংযোগ বিচ্ছিন্ন</span>
            </button>
          )}
        </div>
      </div>

      {cloudError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
          {cloudError}
        </div>
      )}

      {isConnected && (
        <div className="rounded-lg border border-emerald-200/80 bg-white p-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              <span>{cloudUserName || cloudUserEmail}</span>
            </span>
            <span className="text-slate-500">{cloudUserEmail}</span>
            {cloudSyncStatus === 'saving' && (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>সংরক্ষণ হচ্ছে...</span>
              </span>
            )}
            {cloudSyncStatus === 'synced' && cloudLastSavedAt && (
              <span className="font-semibold text-emerald-800 tabular-nums">
                সর্বশেষ ক্লাউড সংরক্ষণ: {new Date(cloudLastSavedAt).toLocaleString('bn-BD')}
                {cloudRevision ? ` (সংস্করণ ${toBnDigits(cloudRevision)})` : ''}
              </span>
            )}
            {cloudRole === 'super_admin' && (
              <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>মূল মালিক (Super Admin)</span>
              </span>
            )}
          </div>

          {canWrite && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={!isOnline || cloudSyncStatus === 'saving'}
                onClick={onSyncPushNow}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${cloudSyncStatus === 'saving' ? 'animate-spin' : ''}`}
                />
                <span>এখনই ক্লাউডে সেভ</span>
              </button>
              <button
                type="button"
                disabled={!isOnline || cloudSyncStatus === 'saving'}
                onClick={onPullFromCloud}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <DownloadCloud className="h-3.5 w-3.5" />
                <span>ক্লাউড থেকে আনুন</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
