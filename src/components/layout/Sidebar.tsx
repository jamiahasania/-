import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpenCheck,
  Building2,
  CalendarClock,
  CalendarDays,
  CloudUpload,
  DatabaseBackup,
  FileSpreadsheet,
  Fingerprint,
  FolderCog,
  GraduationCap,
  History,
  Images,
  Landmark,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import type { InstitutionSettings, NavPageId, UserRole } from '../../types/accounting';

interface NavItem {
  id: NavPageId;
  label: string;
  icon: LucideIcon;
  accent?: 'amber' | 'emerald' | 'blue';
  roles?: UserRole[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const SIDEBAR_GROUPS: NavGroup[] = [
  {
    title: 'প্রতিষ্ঠান ও একাডেমিক',
    items: [
      { id: 'portal', label: 'পরিচিতি, গ্যালারি ও সাফল্য', icon: Images, accent: 'emerald' },
      { id: 'students', label: 'স্টুডেন্ট ম্যানেজমেন্ট', icon: GraduationCap, accent: 'emerald' },
      { id: 'staff', label: 'টিচার ও স্টাফ', icon: UserCheck },
      { id: 'routine', label: 'ক্লাস রুটিন ও প্রক্সি', icon: CalendarDays },
      { id: 'academics', label: 'সিলেবাস ও পাঠ পরিকল্পনা', icon: BookOpenCheck },
      { id: 'attendance', label: 'উপস্থিতি (Attendance)', icon: Fingerprint },
      { id: 'campus', label: 'নোটিশ ও দ্রুত তালিকা', icon: Users },
    ],
  },
  {
    title: 'হিসাব পরিচালনা',
    items: [
      { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
      { id: 'income', label: 'আয় ব্যবস্থাপনা', icon: ArrowDownLeft, accent: 'emerald' },
      { id: 'expense', label: 'ব্যয় ব্যবস্থাপনা', icon: ArrowUpRight },
      { id: 'monthly', label: 'মাসিক হিসাব', icon: CalendarClock },
    ],
  },
  {
    title: 'তহবিল ও খাত',
    items: [
      { id: 'construction', label: 'নির্মাণ হিসাব', icon: Building2, accent: 'amber' },
      { id: 'sectors', label: 'আয়-ব্যয়ের খাত', icon: FolderCog },
    ],
  },
  {
    title: 'রিপোর্ট ও দলিলাদি',
    items: [
      { id: 'reports', label: 'রিপোর্ট ও লেজার', icon: FileSpreadsheet },
      { id: 'vouchers', label: 'রশিদ ও ভাউচার', icon: ReceiptText },
    ],
  },
  {
    title: 'প্রশাসন ও সিস্টেম',
    items: [
      {
        id: 'super-admin',
        label: 'সুপার অ্যাডমিন প্যানেল',
        icon: ShieldCheck,
        accent: 'blue',
        roles: ['super_admin'],
      },
      {
        id: 'migration',
        label: 'ডেটা মাইগ্রেশন',
        icon: CloudUpload,
        accent: 'blue',
      },
      {
        id: 'audit',
        label: 'অডিট লগ',
        icon: History,
        roles: ['super_admin'],
      },
      {
        id: 'users',
        label: 'ব্যবহারকারী ব্যবস্থাপনা',
        icon: Users,
        roles: ['super_admin'],
      },
      { id: 'backup', label: 'ব্যাকআপ ও রিস্টোর', icon: DatabaseBackup },
      { id: 'settings', label: 'সেটিংস', icon: Settings },
    ],
  },
];

export const PAGE_TITLES: Record<NavPageId, { title: string; group: string }> = {
  portal: { title: 'পরিচিতি, গ্যালারি ও সাফল্য', group: 'প্রতিষ্ঠান ও একাডেমিক' },
  students: { title: 'স্টুডেন্ট ম্যানেজমেন্ট', group: 'প্রতিষ্ঠান ও একাডেমিক' },
  staff: { title: 'টিচার ও স্টাফ ম্যানেজমেন্ট', group: 'প্রতিষ্ঠান ও একাডেমিক' },
  routine: { title: 'ক্লাস রুটিন ও প্রক্সি', group: 'প্রতিষ্ঠান ও একাডেমিক' },
  academics: { title: 'সিলেবাস ও পাঠ পরিকল্পনা', group: 'প্রতিষ্ঠান ও একাডেমিক' },
  attendance: { title: 'উপস্থিতি (Attendance)', group: 'প্রতিষ্ঠান ও একাডেমিক' },
  campus: { title: 'নোটিশ ও দ্রুত তালিকা', group: 'প্রতিষ্ঠান ও একাডেমিক' },
  dashboard: { title: 'ড্যাশবোর্ড', group: 'হিসাব পরিচালনা' },
  income: { title: 'আয় ব্যবস্থাপনা', group: 'হিসাব পরিচালনা' },
  expense: { title: 'ব্যয় ব্যবস্থাপনা', group: 'হিসাব পরিচালনা' },
  monthly: { title: 'মাসিক হিসাব', group: 'হিসাব পরিচালনা' },
  construction: { title: 'নির্মাণ হিসাব', group: 'তহবিল ও খাত' },
  sectors: { title: 'আয়-ব্যয়ের খাত', group: 'তহবিল ও খাত' },
  reports: { title: 'রিপোর্ট ও লেজার', group: 'রিপোর্ট ও দলিলাদি' },
  vouchers: { title: 'রশিদ ও ভাউচার', group: 'রিপোর্ট ও দলিলাদি' },
  'super-admin': { title: 'সুপার অ্যাডমিন কন্ট্রোল প্যানেল', group: 'প্রশাসন ও সিস্টেম' },
  migration: { title: 'ডেটা মাইগ্রেশন', group: 'প্রশাসন ও সিস্টেম' },
  audit: { title: 'অডিট লগ', group: 'প্রশাসন ও সিস্টেম' },
  users: { title: 'ব্যবহারকারী ব্যবস্থাপনা', group: 'প্রশাসন ও সিস্টেম' },
  backup: { title: 'ব্যাকআপ ও রিস্টোর', group: 'প্রশাসন ও সিস্টেম' },
  settings: { title: 'সেটিংস', group: 'প্রশাসন ও সিস্টেম' },
};

interface SidebarProps {
  activePage: NavPageId;
  mobileOpen: boolean;
  settings: InstitutionSettings;
  userRole: UserRole;
  canViewReports?: boolean;
  canAccessBackup?: boolean;
  canAccessMigration?: boolean;
  isSupabaseMode: boolean;
  onSelectPage: (id: NavPageId) => void;
  onCloseMobile: () => void;
  onLockOrLogout: () => void;
}

export function Sidebar({
  activePage,
  mobileOpen,
  settings,
  userRole,
  canViewReports = true,
  canAccessBackup = true,
  canAccessMigration = true,
  isSupabaseMode,
  onSelectPage,
  onCloseMobile,
  onLockOrLogout,
}: SidebarProps) {
  const [logoError, setLogoError] = useState(false);
  const logoSrc = settings.logoUrl || INSTITUTION.logo;

  useEffect(() => {
    setLogoError(false);
  }, [logoSrc]);

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[264px] shrink-0 border-r border-slate-200/90 bg-white flex flex-col transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-2.5 border-b border-slate-100 px-4 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-1 overflow-hidden">
              {!logoError ? (
                <img
                  src={logoSrc}
                  alt="মাদ্রাসার লোগো"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <Landmark className="h-5 w-5 text-emerald-800" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold text-slate-900 truncate leading-tight">
                {settings.shortName || INSTITUTION.shortName}
              </div>
              <div className="text-[11px] font-medium text-slate-500 truncate mt-0.5">
                {isSupabaseMode ? 'ক্লাউড হিসাব ব্যবস্থাপনা' : 'হিসাব ব্যবস্থাপনা'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="মেনু বন্ধ করুন"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden cursor-pointer shrink-0 transition-colors"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="প্রধান মেনু">
          {SIDEBAR_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => {
              if (item.roles && !item.roles.includes(userRole)) return false;
              if ((item.id === 'reports' || item.id === 'vouchers') && !canViewReports) {
                return false;
              }
              if (item.id === 'backup' && !canAccessBackup) {
                return false;
              }
              if (item.id === 'migration' && !canAccessMigration) {
                return false;
              }
              return true;
            });
            if (!visibleItems.length) return null;

            return (
              <div key={group.title}>
                <div className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400">
                  {group.title}
                </div>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activePage === item.id;
                    const isAmber = item.accent === 'amber';

                    let activeCls = 'bg-emerald-800 text-white shadow-xs';
                    if (isAmber) activeCls = 'bg-amber-800 text-white shadow-xs';

                    let iconColor = 'text-slate-400';
                    if (isActive) iconColor = 'text-emerald-100';
                    else if (isAmber) iconColor = 'text-amber-700';
                    else if (item.accent === 'emerald') iconColor = 'text-emerald-700';
                    else if (item.accent === 'blue') iconColor = 'text-slate-600';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectPage(item.id)}
                        className={`w-full flex items-center gap-2.5 rounded-lg px-3 min-h-[40px] py-2 text-[13.5px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                          isActive
                            ? `${activeCls} font-semibold`
                            : 'text-slate-700 hover:bg-slate-100/90 hover:text-slate-950'
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${isActive && isAmber ? 'text-amber-100' : iconColor}`} />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={onLockOrLogout}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 min-h-[40px] py-2 text-xs font-semibold text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span>{isSupabaseMode ? 'নিরাপদ লগআউট' : 'স্ক্রিন লক / লগআউট'}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
