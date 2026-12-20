import { RefreshCw, WifiOff } from 'lucide-react';
import { toBnDigits } from '../../utils/bengali';

interface OfflineSyncBannerProps {
  isOnline: boolean;
  isSupabaseMode: boolean;
  pendingCount: number;
  isSyncing: boolean;
  onSyncNow: () => void;
}

export function OfflineSyncBanner({
  isOnline,
  isSupabaseMode,
  pendingCount,
  isSyncing,
  onSyncNow,
}: OfflineSyncBannerProps) {
  if (isOnline && pendingCount === 0 && isSupabaseMode) {
    return null;
  }

  if (!isOnline) {
    return (
      <div className="no-print border-b border-amber-300 bg-amber-50 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-amber-950">
        <div className="flex items-center gap-2 font-medium">
          <WifiOff className="h-4 w-4 text-amber-700 shrink-0" />
          <span>
            ইন্টারনেট সংযোগ বিচ্ছিন্ন রয়েছে (অফলাইন মোড)।
            {isSupabaseMode
              ? ' নতুন পরিবর্তনগুলো লোকাল কিউ-তে সংরক্ষিত থাকবে এবং নেটওয়ার্ক ফিরলে স্বয়ংক্রিয়ভাবে সিঙ্ক হবে।'
              : ' লোকাল ব্রাউজার স্টোরেজে সংরক্ষিত হচ্ছে।'}
          </span>
        </div>
        {pendingCount > 0 && (
          <span className="font-bold text-amber-900 tabular-nums shrink-0">
            অপেক্ষমাণ পরিবর্তন: {toBnDigits(pendingCount)} টি
          </span>
        )}
      </div>
    );
  }

  if (isSupabaseMode && pendingCount > 0) {
    return (
      <div className="no-print border-b border-emerald-200 bg-emerald-50/80 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-emerald-950">
        <div className="flex items-center gap-2 font-medium">
          <RefreshCw className={`h-4 w-4 text-emerald-700 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>
            অফলাইনে করা <strong>{toBnDigits(pendingCount)}</strong> টি পরিবর্তন Supabase ক্লাউড ডেটাবেজে সিঙ্ক করার জন্য প্রস্তুত।
          </span>
        </div>
        <button
          type="button"
          disabled={isSyncing}
          onClick={onSyncNow}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? 'সিঙ্ক হচ্ছে...' : 'এখন সিঙ্ক করুন'}</span>
        </button>
      </div>
    );
  }

  return null;
}
