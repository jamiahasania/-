import { useMemo, useState } from 'react';
import { CalendarDays, Plus, Printer, Repeat2, Trash2 } from 'lucide-react';
import { ACADEMIC_DEPARTMENTS, ROUTINE_DAYS } from '../../data/madrasahSeed';
import type { MadrasahPortalState, ProxyClassItem, RoutineSlot } from '../../types/management';
import { formatDateBn, toBnDigits, todayIso } from '../../utils/bengali';
import { PageHeader } from '../ui/PageHeader';

interface RoutineManagementViewProps {
  portalState: MadrasahPortalState;
  canManage: boolean;
  onUpdateRoutine: (next: RoutineSlot[]) => void;
  onUpdateProxy: (next: ProxyClassItem[]) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function RoutineManagementView({
  portalState,
  canManage,
  onUpdateRoutine,
  onUpdateProxy,
  onNotify,
}: RoutineManagementViewProps) {
  const [tab, setTab] = useState<'routine' | 'proxy' | 'rooms'>('routine');
  const [dept, setDept] = useState(ACADEMIC_DEPARTMENTS[0]);

  const [slotForm, setSlotForm] = useState<Omit<RoutineSlot, 'id'>>({
    department: ACADEMIC_DEPARTMENTS[0],
    day: 'শনিবার',
    periodNo: 1,
    timeRange: '০৮:০০ - ০৯:০০',
    subject: '',
    teacherName: portalState.teachers[0]?.name || '',
    roomNo: 'কক্ষ-১০১',
    published: true,
  });

  const [proxyForm, setProxyForm] = useState<Omit<ProxyClassItem, 'id'>>({
    date: todayIso(),
    department: ACADEMIC_DEPARTMENTS[0],
    periodNo: 1,
    timeRange: '০৮:০০ - ০৯:০০',
    subject: '',
    originalTeacher: portalState.teachers[0]?.name || '',
    proxyTeacher: portalState.teachers[1]?.name || '',
    reason: '',
    status: 'নির্ধারিত',
  });

  const deptSlots = useMemo(
    () =>
      portalState.routineSlots
        .filter((s) => s.department === dept)
        .sort((a, b) => a.periodNo - b.periodNo),
    [portalState.routineSlots, dept],
  );

  const roomSummary = useMemo(() => {
    const map = new Map<string, { room: string; slots: number; teachers: Set<string> }>();
    portalState.routineSlots.forEach((s) => {
      if (!map.has(s.roomNo)) {
        map.set(s.roomNo, { room: s.roomNo, slots: 0, teachers: new Set() });
      }
      const r = map.get(s.roomNo)!;
      r.slots += 1;
      r.teachers.add(s.teacherName);
    });
    return Array.from(map.values());
  }, [portalState.routineSlots]);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={['একাডেমিক ও প্রশাসন', 'ক্লাস রুটিন ব্যবস্থাপনা']}
        title="ক্লাস রুটিন ও প্রক্সি ব্যবস্থাপনা"
        subtitle="শ্রেণিভিত্তিক দৈনিক রুটিন তৈরি ও প্রকাশ, প্রক্সি ক্লাস বরাদ্দ এবং শিক্ষক ও শ্রেণিকক্ষ বিন্যাস"
        actions={
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="h-4 w-4 text-emerald-800" />
            <span>রুটিন প্রিন্ট</span>
          </button>
        }
      />

      <div className="ledger-card overflow-hidden">
        <div className="border-b border-slate-200 px-4 pt-2 flex items-center gap-1 overflow-x-auto no-print">
          {[
            { id: 'routine' as const, label: 'দৈনিক ক্লাস রুটিন', icon: CalendarDays },
            { id: 'proxy' as const, label: 'প্রক্সি ক্লাস', icon: Repeat2 },
            { id: 'rooms' as const, label: 'শ্রেণিকক্ষ ও শিক্ষক বরাদ্দ', icon: CalendarDays },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold border-b-2 cursor-pointer whitespace-nowrap ${
                  tab === item.id
                    ? 'border-emerald-800 text-emerald-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'routine' && (
          <div className="p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2 no-print">
              {ACADEMIC_DEPARTMENTS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDept(d);
                    setSlotForm((p) => ({ ...p, department: d }));
                  }}
                  className={`h-9 rounded-lg border px-3.5 text-xs font-semibold cursor-pointer ${
                    dept === d
                      ? 'border-emerald-800 bg-emerald-800 text-white'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!slotForm.subject.trim()) return;
                  onUpdateRoutine([{ ...slotForm, id: `rt-${Date.now()}` }, ...portalState.routineSlots]);
                  setSlotForm((p) => ({ ...p, subject: '' }));
                  onNotify('নতুন ক্লাস পিরিয়ড রুটিনে যুক্ত হয়েছে।');
                }}
                className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm no-print"
              >
                <select
                  value={slotForm.day}
                  onChange={(e) => setSlotForm({ ...slotForm, day: e.target.value as RoutineSlot['day'] })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-2.5"
                >
                  {ROUTINE_DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="সময় (০৮:০০ - ০৯:০০)"
                  value={slotForm.timeRange}
                  onChange={(e) => setSlotForm({ ...slotForm, timeRange: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="বিষয় / কিতাব *"
                  value={slotForm.subject}
                  onChange={(e) => setSlotForm({ ...slotForm, subject: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="শিক্ষকের নাম"
                  value={slotForm.teacherName}
                  onChange={(e) => setSlotForm({ ...slotForm, teacherName: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="কক্ষ নং"
                  value={slotForm.roomNo}
                  onChange={(e) => setSlotForm({ ...slotForm, roomNo: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <button
                  type="submit"
                  className="inline-flex h-9.5 items-center justify-center gap-1 rounded-lg bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>যোগ করুন</span>
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {ROUTINE_DAYS.map((day) => {
                const items = deptSlots.filter((s) => s.day === day);
                return (
                  <div key={day} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h3 className="font-bold text-emerald-950">{day}</h3>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {toBnDigits(items.length)} টি ক্লাস
                      </span>
                    </div>
                    {items.length === 0 ? (
                      <div className="text-xs text-slate-400 py-2">কোনো পিরিয়ড যুক্ত নেই।</div>
                    ) : (
                      items.map((slot) => (
                        <div
                          key={slot.id}
                          className="rounded-lg bg-slate-50 border border-slate-100 p-2.5 flex items-start justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-900">{slot.subject}</div>
                            <div className="text-slate-600">{slot.teacherName}</div>
                            <div className="text-slate-500 tabular-nums mt-0.5">
                              {slot.timeRange} · {slot.roomNo}
                            </div>
                          </div>
                          {canManage && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateRoutine(portalState.routineSlots.filter((x) => x.id !== slot.id))
                              }
                              className="text-slate-400 hover:text-rose-700 cursor-pointer no-print"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'proxy' && (
          <div className="p-4 sm:p-6 space-y-4">
            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!proxyForm.subject.trim() || !proxyForm.proxyTeacher.trim()) return;
                  onUpdateProxy([{ ...proxyForm, id: `px-${Date.now()}` }, ...portalState.proxyClasses]);
                  setProxyForm((p) => ({ ...p, subject: '', reason: '' }));
                  onNotify('প্রক্সি ক্লাস নির্ধারণ করা হয়েছে।');
                }}
                className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm"
              >
                <input
                  type="date"
                  value={proxyForm.date}
                  onChange={(e) => setProxyForm({ ...proxyForm, date: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-2.5"
                />
                <input
                  placeholder="বিষয় *"
                  value={proxyForm.subject}
                  onChange={(e) => setProxyForm({ ...proxyForm, subject: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="মূল শিক্ষক"
                  value={proxyForm.originalTeacher}
                  onChange={(e) => setProxyForm({ ...proxyForm, originalTeacher: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="প্রক্সি শিক্ষক *"
                  value={proxyForm.proxyTeacher}
                  onChange={(e) => setProxyForm({ ...proxyForm, proxyTeacher: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="কারণ"
                  value={proxyForm.reason}
                  onChange={(e) => setProxyForm({ ...proxyForm, reason: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <button
                  type="submit"
                  className="h-9.5 rounded-lg bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
                >
                  প্রক্সি দিন
                </button>
              </form>
            )}
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
              {portalState.proxyClasses.map((px) => (
                <div key={px.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {px.subject} — {px.department} ({px.timeRange})
                    </div>
                    <div className="text-xs text-slate-600 tabular-nums">
                      তারিখ: {formatDateBn(px.date)} · মূল: {px.originalTeacher} → প্রক্সি:{' '}
                      <strong>{px.proxyTeacher}</strong>
                    </div>
                    {px.reason && <div className="text-xs text-slate-500">কারণ: {px.reason}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-emerald-800">{px.status}</span>
                    {canManage && px.status === 'নির্ধারিত' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProxy(
                            portalState.proxyClasses.map((x) =>
                              x.id === px.id ? { ...x, status: 'সম্পন্ন' } : x,
                            ),
                          )
                        }
                        className="h-8 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white cursor-pointer"
                      >
                        সম্পন্ন
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'rooms' && (
          <div className="p-4 sm:p-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 text-left">শ্রেণিকক্ষ</th>
                  <th className="px-4 py-3 text-center">বরাদ্দকৃত পিরিয়ড</th>
                  <th className="px-4 py-3 text-left">পাঠদানকারী শিক্ষকগণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roomSummary.map((r) => (
                  <tr key={r.room}>
                    <td className="px-4 py-3 font-bold text-slate-900">{r.room}</td>
                    <td className="px-4 py-3 text-center tabular-nums">{toBnDigits(r.slots)} টি</td>
                    <td className="px-4 py-3 text-slate-700">{Array.from(r.teachers).join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
