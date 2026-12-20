import { useEffect, useMemo, useState } from 'react';
import { History, RefreshCw, Search } from 'lucide-react';
import type { AuditLogRecord } from '../../types/accounting';
import { ROLE_LABELS_BN } from '../../utils/permissions';
import { formatDateBn, formatTimeBn, toBnDigits } from '../../utils/bengali';
import { PageHeader } from '../ui/PageHeader';
import { PaginationBar } from '../ui/PaginationBar';

const TABLE_LABELS: Record<string, string> = {
  income_records: 'আয়ের হিসাব',
  expense_records: 'ব্যয়ের হিসাব',
  monthly_accounts: 'মাসিক হিসাব',
  construction_records: 'নির্মাণ হিসাব',
  income_categories: 'আয়ের খাত',
  expense_categories: 'ব্যয়ের খাত',
  construction_categories: 'নির্মাণ খাত',
  app_settings: 'অ্যাপ সেটিংস',
  user_profiles: 'ব্যবহারকারী প্রোফাইল',
};

const ACTION_LABELS: Record<AuditLogRecord['action'], string> = {
  INSERT: 'নতুন যোগ',
  UPDATE: 'সম্পাদনা',
  DELETE: 'মুছে ফেলা',
};

interface AuditLogsViewProps {
  logs: AuditLogRecord[];
  loading: boolean;
  onRefresh: () => void;
}

export function AuditLogsView({ logs, loading, onRefresh }: AuditLogsViewProps) {
  const [tableFilter, setTableFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (tableFilter !== 'all' && l.tableName !== tableFilter) return false;
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (q) {
        const hay = [
          l.actorEmail,
          l.tableName,
          TABLE_LABELS[l.tableName],
          JSON.stringify(l.newData || {}),
          JSON.stringify(l.oldData || {}),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [logs, tableFilter, actionFilter, search]);

  useEffect(() => {
    setPage(1);
  }, [tableFilter, actionFilter, search]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'প্রশাসন ও সিস্টেম', 'অডিট লগ']}
        title="আর্থিক পরিবর্তন ও নিরাপত্তা অডিট লগ"
        subtitle="প্রতিটি যোগ, সম্পাদনা ও মুছে ফেলার অপরিবর্তনীয় ইতিহাস (শুধুমাত্র Super Admin দৃশ্যমান)"
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>রিফ্রেশ করুন</span>
          </button>
        }
      />

      <div className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ইমেইল বা পরিবর্তিত তথ্য খুঁজুন..."
            className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <select
          value={tableFilter}
          onChange={(e) => setTableFilter(e.target.value)}
          className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
        >
          <option value="all">সকল টেবিল</option>
          {Object.entries(TABLE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
        >
          <option value="all">সকল কার্যক্রম</option>
          <option value="INSERT">নতুন যোগ</option>
          <option value="UPDATE">সম্পাদনা</option>
          <option value="DELETE">মুছে ফেলা</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3 text-left">সময়</th>
                <th className="px-4 py-3 text-left">বিভাগ / টেবিল</th>
                <th className="px-4 py-3 text-center">কার্যক্রম</th>
                <th className="px-4 py-3 text-left">ব্যবহারকারী</th>
                <th className="px-4 py-3 text-center">বিস্তারিত</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                    কোনো অডিট লগ পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                paged.map((log) => {
                  const dt = new Date(log.createdAt);
                  const datePart = Number.isNaN(dt.getTime())
                    ? log.createdAt
                    : formatDateBn(dt.toISOString().slice(0, 10));
                  const timePart = Number.isNaN(dt.getTime()) ? '' : formatTimeBn(dt);
                  const isExpanded = expandedId === log.id;

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{datePart}</div>
                        <div className="text-[11px] text-slate-500">{timePart}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <History className="h-3.5 w-3.5 text-slate-400" />
                          {TABLE_LABELS[log.tableName] || log.tableName}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 text-center text-xs font-bold whitespace-nowrap ${
                          log.action === 'INSERT'
                            ? 'text-emerald-700'
                            : log.action === 'UPDATE'
                              ? 'text-blue-700'
                              : 'text-rose-700'
                        }`}
                      >
                        {ACTION_LABELS[log.action]}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <div className="font-medium text-slate-900">
                          {log.actorEmail || 'সিস্টেম'}
                        </div>
                        {log.actorRole && (
                          <div className="text-[11px] text-slate-500">
                            {ROLE_LABELS_BN[log.actorRole as keyof typeof ROLE_LABELS_BN] ||
                              log.actorRole}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : log.id)}
                          className="h-7 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {isExpanded ? 'বন্ধ করুন' : 'তথ্য দেখুন'}
                        </button>
                        {isExpanded && (
                          <div className="mt-2 text-left grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                            {log.oldData && (
                              <pre className="rounded-lg border border-rose-200 bg-rose-50/40 p-2 overflow-x-auto max-h-40 text-slate-800">
                                {`পূর্বের তথ্য:\n${JSON.stringify(log.oldData, null, 2)}`}
                              </pre>
                            )}
                            {log.newData && (
                              <pre className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2 overflow-x-auto max-h-40 text-slate-800">
                                {`নতুন তথ্য:\n${JSON.stringify(log.newData, null, 2)}`}
                              </pre>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2 text-[11px] text-slate-500 border-t border-slate-100 bg-slate-50/40">
          মোট রেকর্ড: {toBnDigits(filtered.length)} টি
        </div>
        <PaginationBar
          currentPage={page}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>
    </div>
  );
}
