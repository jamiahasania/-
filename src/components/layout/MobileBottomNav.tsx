import {
  ArrowDownLeft,
  ArrowUpRight,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
} from 'lucide-react';
import type { NavPageId } from '../../types/accounting';

interface MobileBottomNavProps {
  activePage: NavPageId;
  canViewReports?: boolean;
  onSelectPage: (page: NavPageId) => void;
  onOpenDrawer: () => void;
}

export function MobileBottomNav({
  activePage,
  canViewReports = true,
  onSelectPage,
  onOpenDrawer,
}: MobileBottomNavProps) {
  const items: {
    id: NavPageId | 'menu';
    label: string;
    icon: typeof LayoutDashboard;
  }[] = [
    { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
    { id: 'income', label: 'আয়', icon: ArrowDownLeft },
    { id: 'expense', label: 'ব্যয়', icon: ArrowUpRight },
    ...(canViewReports
      ? [{ id: 'reports' as const, label: 'রিপোর্ট', icon: FileSpreadsheet }]
      : []),
    { id: 'menu', label: 'সকল মেনু', icon: Menu },
  ];

  return (
    <nav
      aria-label="মোবাইল ন্যাভিগেশন"
      className={`no-print fixed bottom-0 left-0 right-0 z-30 h-15 border-t border-slate-200 bg-white/95 backdrop-blur-sm lg:hidden grid items-center ${
        items.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
      }`}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = item.id !== 'menu' && activePage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              if (item.id === 'menu') onOpenDrawer();
              else onSelectPage(item.id);
            }}
            className={`relative flex flex-col items-center justify-center min-h-[48px] px-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              isActive ? 'text-emerald-800' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 rounded-b-full bg-emerald-800"
              />
            )}
            <Icon className={`h-4.5 w-4.5 ${isActive ? 'text-emerald-800' : 'text-slate-400'}`} />
            <span className="mt-0.5 truncate max-w-full">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
