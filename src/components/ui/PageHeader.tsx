import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

interface PageHeaderProps {
  breadcrumbs: string[];
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeader({ breadcrumbs, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200/90 pb-4">
      <div className="min-w-0">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5">
          {breadcrumbs.map((crumb, idx) => (
            <span key={`${crumb}-${idx}`} className="inline-flex items-center gap-1.5">
              {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-300 shrink-0" />}
              <span
                className={
                  idx === breadcrumbs.length - 1
                    ? 'font-semibold text-emerald-800'
                    : 'text-slate-500'
                }
              >
                {crumb}
              </span>
            </span>
          ))}
        </nav>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight leading-snug text-balance">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-xs sm:text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
