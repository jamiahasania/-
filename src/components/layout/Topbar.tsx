import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  Cloud,
  CloudOff,
  History,
  Landmark,
  Loader2,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import type { InstitutionSettings, NavPageId, UserProfile } from '../../types/accounting';
import { ROLE_LABELS_BN } from '../../utils/permissions';
import { PWAInstallButton } from '../ui/PWAInstallButton';

interface TopbarProps {
  settings: InstitutionSettings;
  profile: UserProfile;
  canCreateIncome: boolean;
  canCreateExpense: boolean;
  isSupabaseMode: boolean;
  cloudSyncStatus?: 'disconnected' | 'connecting' | 'synced' | 'saving' | 'error' | 'pending_approval';
  onOpenCloudSync?: () => void;
  onOpenMobileMenu: () => void;
  onNavigate: (page: NavPageId) => void;
  onQuickAction: (type: 'income' | 'expense') => void;
  onLockOrLogout: () => void;
}

export function Topbar({
  settings,
  profile,
  canCreateIncome,
  canCreateExpense,
  isSupabaseMode,
  cloudSyncStatus,
  onOpenCloudSync,
  onOpenMobileMenu,
  onNavigate,
  onQuickAction,
  onLockOrLogout,
}: TopbarProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const logoSrc = settings.logoUrl || INSTITUTION.logo;

  useEffect(() => {
    setLogoError(false);
  }, [logoSrc]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const instName = settings.institutionName || INSTITUTION.name;
  const callerIsSuperAdmin = profile.role === 'super_admin' && profile.isApproved && profile.isActive;

  return (
    <header className="sticky top-0 z-30 h-15 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm px-3 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="মেনু খুলুন"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden cursor-pointer shrink-0 transition-colors"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex lg:hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200/70 bg-emerald-50/70 p-0.5 overflow-hidden">
            {!logoError ? (
              <img
                src={logoSrc}
                alt="লোগো"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-full w-full object-contain"
              />
            ) : (
              <Landmark className="h-4 w-4 text-emerald-800" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm sm:text-[15px] font-bold text-slate-900 truncate leading-tight">
              {instName}
            </div>
            <div className="hidden sm:block text-[11px] text-slate-500 truncate mt-0.5">
              {settings.address || INSTITUTION.address} · {settings.mobile || INSTITUTION.mobile}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {!isSupabaseMode && cloudSyncStatus && (
          <button
            type="button"
            onClick={() => (onOpenCloudSync ? onOpenCloudSync() : onNavigate('backup'))}
            title="ক্লাউড সিঙ্ক অবস্থা দেখুন"
            className={`hidden sm:inline-flex h-8.5 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              cloudSyncStatus === 'synced'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : cloudSyncStatus === 'saving' || cloudSyncStatus === 'connecting'
                  ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  : cloudSyncStatus === 'error' || cloudSyncStatus === 'pending_approval'
                    ? 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                    : 'border-amber-300 bg-amber-50/90 text-amber-900 hover:bg-amber-100'
            }`}
          >
            {cloudSyncStatus === 'synced' ? (
              <>
                <Cloud className="h-3.5 w-3.5" />
                <span>ক্লাউডে সেভ আছে</span>
              </>
            ) : cloudSyncStatus === 'saving' || cloudSyncStatus === 'connecting' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>সেভ হচ্ছে...</span>
              </>
            ) : cloudSyncStatus === 'error' || cloudSyncStatus === 'pending_approval' ? (
              <>
                <CloudOff className="h-3.5 w-3.5" />
                <span>সিঙ্ক হয়নি</span>
              </>
            ) : (
              <>
                <CloudOff className="h-3.5 w-3.5" />
                <span>লোকাল মোড — ক্লাউড চালু করুন</span>
              </>
            )}
          </button>
        )}
        <PWAInstallButton compact />
        {canCreateIncome && (
          <button
            type="button"
            onClick={() => onQuickAction('income')}
            className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white hover:bg-emerald-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowDownLeft className="h-3.5 w-3.5" />
            <span>দ্রুত আয়</span>
          </button>
        )}
        {canCreateExpense && (
          <button
            type="button"
            onClick={() => onQuickAction('expense')}
            className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowUpRight className="h-3.5 w-3.5 text-rose-600" />
            <span>দ্রুত ব্যয়</span>
          </button>
        )}

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((p) => !p)}
            aria-expanded={profileOpen}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 text-left hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-emerald-800 text-xs font-bold text-white">
              {(profile.fullName || 'U').slice(0, 1)}
            </div>
            <div className="hidden sm:block min-w-0 max-w-[140px]">
              <div className="text-xs font-semibold text-slate-900 truncate leading-tight">
                {profile.fullName}
              </div>
              <div className="text-[10.5px] text-slate-500 truncate">
                {ROLE_LABELS_BN[profile.role]}
              </div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg z-40">
              <div className="border-b border-slate-100 px-3 py-2.5">
                <div className="text-xs font-bold text-slate-900 truncate">{profile.fullName}</div>
                <div className="text-[11px] text-slate-500 mt-0.5 truncate">{profile.email}</div>
                <div className="text-[11px] font-semibold text-emerald-800 mt-0.5">
                  {ROLE_LABELS_BN[profile.role]}
                </div>
              </div>

              <div className="py-1 space-y-0.5">
                {callerIsSuperAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onNavigate('super-admin');
                      }}
                      className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50/70 hover:bg-emerald-50 cursor-pointer transition-colors"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-800" />
                      <span>সুপার অ্যাডমিন কন্ট্রোল প্যানেল</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onNavigate('users');
                      }}
                      className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950 cursor-pointer transition-colors"
                    >
                      <Users className="h-3.5 w-3.5 text-slate-500" />
                      <span>ব্যবহারকারী ব্যবস্থাপনা</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onNavigate('audit');
                      }}
                      className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950 cursor-pointer transition-colors"
                    >
                      <History className="h-3.5 w-3.5 text-slate-500" />
                      <span>অডিট লগ</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('settings');
                  }}
                  className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950 cursor-pointer transition-colors"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-500" />
                  <span>প্রতিষ্ঠান ও নোটিশ সেটিংস</span>
                </button>
              </div>

              <div className="border-t border-slate-100 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onLockOrLogout();
                  }}
                  className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{isSupabaseMode ? 'লগআউট করুন' : 'স্ক্রিন লক / লগআউট'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
