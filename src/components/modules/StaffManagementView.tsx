import { useMemo, useState } from 'react';
import {
  Banknote,
  Briefcase,
  CalendarOff,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Package,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import { ACADEMIC_DEPARTMENTS } from '../../data/madrasahSeed';
import type { InstitutionSettings } from '../../types/accounting';
import type {
  LeaveRequestItem,
  MadrasahPortalState,
  PayrollRecord,
  RequisitionItem,
  StaffTaskItem,
  StoreItem,
  TeacherRecord,
} from '../../types/management';
import { formatDateBn, formatTaka, toBnDigits, todayIso } from '../../utils/bengali';
import { compressImageFile } from '../../utils/campusHelpers';
import { PageHeader } from '../ui/PageHeader';

interface StaffManagementViewProps {
  settings: InstitutionSettings;
  portalState: MadrasahPortalState;
  canManage: boolean;
  onUpdateTeachers: (next: TeacherRecord[]) => void;
  onUpdateLeaves: (next: LeaveRequestItem[]) => void;
  onUpdatePayroll: (next: PayrollRecord[]) => void;
  onUpdateRequisitions: (next: RequisitionItem[]) => void;
  onUpdateStore: (next: StoreItem[]) => void;
  onUpdateTasks: (next: StaffTaskItem[]) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type StaffTab = 'profiles' | 'idcards' | 'leaves' | 'payroll' | 'requisition' | 'store' | 'tasks';
type CardTheme = 'emerald' | 'gold' | 'slate';

export function StaffManagementView({
  settings,
  portalState,
  canManage,
  onUpdateTeachers,
  onUpdateLeaves,
  onUpdatePayroll,
  onUpdateRequisitions,
  onUpdateStore,
  onUpdateTasks,
  onNotify,
}: StaffManagementViewProps) {
  const [tab, setTab] = useState<StaffTab>('profiles');
  const [idTheme, setIdTheme] = useState<CardTheme>('emerald');
  const [slipRecord, setSlipRecord] = useState<PayrollRecord | null>(null);

  // Teacher modal
  const [tchOpen, setTchOpen] = useState(false);
  const [editTchId, setEditTchId] = useState<string | null>(null);
  const [tchForm, setTchForm] = useState<Omit<TeacherRecord, 'id'>>({
    empCode: '',
    rfidCode: '',
    name: '',
    designation: 'সহকারী শিক্ষক',
    department: ACADEMIC_DEPARTMENTS[0],
    qualification: '',
    phone: '',
    assignedClasses: [],
    bloodGroup: '',
    joinDate: todayIso(),
    salary: 12000,
    status: 'সক্রিয়',
  });
  const [assignedText, setAssignedText] = useState('');

  // Quick forms
  const [payrollMonth, setPayrollMonth] = useState('মার্চ ২০২৫');
  const [leaveForm, setLeaveForm] = useState({
    personName: '',
    fromDate: todayIso(),
    toDate: todayIso(),
    reason: '',
  });
  const [reqForm, setReqForm] = useState({
    requester: '',
    itemName: '',
    quantity: '',
    estimatedCost: 0,
    purpose: '',
  });
  const [storeForm, setStoreForm] = useState({
    name: '',
    category: 'খাদ্য' as StoreItem['category'],
    unit: 'কেজি',
    stockQty: 0,
    minQty: 10,
  });
  const [taskForm, setTaskForm] = useState({
    title: '',
    assigneeName: '',
    dueDate: todayIso(),
    priority: 'সাধারণ' as StaffTaskItem['priority'],
    followUpNote: '',
  });

  const totalMonthlyPayroll = useMemo(
    () =>
      portalState.teachers
        .filter((t) => t.status === 'সক্রিয়')
        .reduce((s, t) => s + Number(t.salary || 0), 0),
    [portalState.teachers],
  );

  const lowStockCount = portalState.storeItems.filter((i) => i.stockQty <= i.minQty).length;

  const openNewTeacher = () => {
    setEditTchId(null);
    setTchForm({
      empCode: `EMP-0${portalState.teachers.length + 1}`,
      rfidCode: '',
      name: '',
      designation: 'সহকারী শিক্ষক',
      department: ACADEMIC_DEPARTMENTS[0],
      qualification: '',
      phone: '',
      assignedClasses: [],
      bloodGroup: '',
      joinDate: todayIso(),
      salary: 12000,
      status: 'সক্রিয়',
    });
    setAssignedText('');
    setTchOpen(true);
  };

  const openEditTeacher = (t: TeacherRecord) => {
    setEditTchId(t.id);
    setTchForm({ ...t });
    setAssignedText((t.assignedClasses || []).join(', '));
    setTchOpen(true);
  };

  const handleTeacherPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file, 320, 0.8);
      setTchForm((p) => ({ ...p, photoUrl: url }));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।', 'error');
    }
  };

  const saveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tchForm.name.trim() || !tchForm.designation.trim()) {
      onNotify('শিক্ষকের নাম ও পদবি আবশ্যক।', 'error');
      return;
    }
    const payload: Omit<TeacherRecord, 'id'> = {
      ...tchForm,
      assignedClasses: assignedText
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    };
    if (editTchId) {
      onUpdateTeachers(
        portalState.teachers.map((t) => (t.id === editTchId ? { ...payload, id: editTchId } : t)),
      );
      onNotify('শিক্ষক/স্টাফ প্রোফাইল আপডেট হয়েছে।');
    } else {
      onUpdateTeachers([{ ...payload, id: `tch-${Date.now()}` }, ...portalState.teachers]);
      onNotify('নতুন শিক্ষক/স্টাফ যুক্ত করা হয়েছে।');
    }
    setTchOpen(false);
  };

  const handleGeneratePayroll = () => {
    const existingKeys = new Set(
      portalState.payroll
        .filter((p) => p.monthYear === payrollMonth)
        .map((p) => p.teacherId),
    );
    const additions: PayrollRecord[] = portalState.teachers
      .filter((t) => !existingKeys.has(t.id))
      .map((t) => ({
        id: `pay-${Date.now()}-${t.id}`,
        monthYear: payrollMonth,
        teacherId: t.id,
        teacherName: t.name,
        designation: t.designation,
        baseSalary: t.salary,
        bonus: 0,
        deduction: 0,
        netPay: t.salary,
        status: 'বকেয়া',
      }));
    if (additions.length === 0) {
      onNotify(`${payrollMonth}-এর পে-রোল ইতোমধ্যে তৈরি আছে।`, 'info');
      return;
    }
    onUpdatePayroll([...additions, ...portalState.payroll]);
    onNotify(`${payrollMonth}-এর জন্য ${toBnDigits(additions.length)} জনের পে-রোল তৈরি হয়েছে।`);
  };

  const themeCls: Record<CardTheme, { header: string; accent: string; border: string }> = {
    emerald: {
      header: 'bg-emerald-900 text-white',
      accent: 'text-emerald-900',
      border: 'border-emerald-900/30',
    },
    gold: {
      header: 'bg-amber-900 text-white',
      accent: 'text-amber-900',
      border: 'border-amber-700/40',
    },
    slate: {
      header: 'bg-slate-800 text-white',
      accent: 'text-slate-900',
      border: 'border-slate-300',
    },
  };

  const tabs: { id: StaffTab; label: string; icon: typeof UserCheck }[] = [
    { id: 'profiles', label: 'শিক্ষক ও স্টাফ', icon: UserCheck },
    { id: 'idcards', label: 'আইডি কার্ড', icon: CreditCard },
    { id: 'leaves', label: 'ছুটি ব্যবস্থাপনা', icon: CalendarOff },
    { id: 'payroll', label: 'পে-রোল ও বেতন', icon: Banknote },
    { id: 'requisition', label: 'অফিস রিকুইজিশন', icon: Briefcase },
    { id: 'store', label: `স্টোর (${toBnDigits(lowStockCount)} কম)`, icon: Package },
    { id: 'tasks', label: 'কাজের ফলোআপ', icon: ClipboardCheck },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={['একাডেমিক ও প্রশাসন', 'টিচার ও স্টাফ ম্যানেজমেন্ট']}
        title="টিচার ও স্টাফ ম্যানেজমেন্ট"
        subtitle="প্রোফাইল, ক্লাস এসাইনমেন্ট, আইডি কার্ড, ছুটি, পে-রোল ও বেতন স্লিপ, রিকুইজিশন, স্টোর ও কাজের ফলোআপ"
        actions={
          canManage ? (
            <button
              type="button"
              onClick={openNewTeacher}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>নতুন শিক্ষক/স্টাফ</span>
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <div className="ledger-card p-4">
          <div className="text-xs text-slate-500">মোট শিক্ষক ও স্টাফ</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {toBnDigits(portalState.teachers.length)} জন
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-xs text-slate-500">মাসিক নির্ধারিত বেতন</div>
          <div className="mt-1 text-2xl font-bold text-emerald-900 tabular-nums">
            {formatTaka(totalMonthlyPayroll)}
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-xs text-slate-500">অপেক্ষমান ছুটি</div>
          <div className="mt-1 text-2xl font-bold text-amber-800 tabular-nums">
            {toBnDigits(portalState.leaveRequests.filter((l) => l.status === 'অপেক্ষমান').length)} টি
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-xs text-slate-500">স্টোর কম স্টক সতর্কতা</div>
          <div className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
            {toBnDigits(lowStockCount)} টি
          </div>
        </div>
      </div>

      <div className="ledger-card overflow-hidden">
        <div className="border-b border-slate-200 px-3 sm:px-5 pt-2 flex items-center gap-1 overflow-x-auto no-print">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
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

        {/* PROFILES */}
        {tab === 'profiles' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 text-left">নাম ও যোগ্যতা</th>
                  <th className="px-4 py-3 text-left">পদবি ও বিভাগ</th>
                  <th className="px-4 py-3 text-left">ক্লাস এসাইনমেন্ট</th>
                  <th className="px-4 py-3 text-left">যোগাযোগ ও RFID</th>
                  <th className="px-4 py-3 text-right">বেতন</th>
                  {canManage && <th className="px-4 py-3 text-right">ব্যবস্থা</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {portalState.teachers.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/60 align-top">
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-3">
                        <div className="h-10 w-10 rounded-lg border border-slate-200 bg-emerald-50 text-emerald-900 font-bold flex items-center justify-center overflow-hidden shrink-0">
                          {t.photoUrl ? (
                            <img src={t.photoUrl} alt={t.name} className="h-full w-full object-cover" />
                          ) : (
                            t.name.slice(0, 1)
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{t.name}</div>
                          <div className="text-xs text-slate-500">{t.qualification || '—'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{t.designation}</div>
                      <div className="text-xs text-slate-500">{t.department}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 max-w-[200px]">
                      {t.assignedClasses?.length ? t.assignedClasses.join(' · ') : 'নির্ধারিত হয়নি'}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      <div>{t.phone}</div>
                      <div className="text-slate-400">
                        {t.empCode || '—'} {t.rfidCode ? `· ${t.rfidCode}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-900 tabular-nums whitespace-nowrap">
                      {formatTaka(t.salary)}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditTeacher(t)}
                          className="h-8 w-8 rounded inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-emerald-800 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateTeachers(portalState.teachers.filter((x) => x.id !== t.id));
                            onNotify('শিক্ষকের তথ্য মুছে ফেলা হয়েছে।', 'info');
                          }}
                          className="h-8 w-8 rounded inline-flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TEACHER ID CARDS */}
        {tab === 'idcards' && (
          <div className="p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 no-print">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">ডিজাইন:</span>
                {(
                  [
                    { id: 'emerald', label: 'এমেরাল্ড ক্লাসিক' },
                    { id: 'gold', label: 'রয়েল গোল্ড' },
                    { id: 'slate', label: 'স্লেট অফিসিয়াল' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setIdTheme(d.id)}
                    className={`h-8.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer ${
                      idTheme === d.id
                        ? 'border-emerald-800 bg-emerald-800 text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5 text-emerald-800" />
                <span>কার্ড প্রিন্ট</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 print-card-grid">
              {portalState.teachers.map((t) => {
                const th = themeCls[idTheme];
                return (
                  <div
                    key={t.id}
                    className={`rounded-xl border-2 ${th.border} bg-white overflow-hidden break-inside-avoid`}
                  >
                    <div className={`px-4 py-3 text-center ${th.header}`}>
                      <div className="text-[11px] opacity-90">শিক্ষক ও স্টাফ পরিচয়পত্র</div>
                      <div className="text-sm font-bold mt-0.5">
                        {settings.shortName || INSTITUTION.shortName}
                      </div>
                    </div>
                    <div className="p-4 flex items-center gap-4">
                      <div className="h-20 w-16 rounded-lg border border-slate-300 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center text-xl font-bold text-emerald-900">
                        {t.photoUrl ? (
                          <img src={t.photoUrl} alt={t.name} className="h-full w-full object-cover" />
                        ) : (
                          t.name.slice(0, 1)
                        )}
                      </div>
                      <div className="text-xs space-y-1 min-w-0">
                        <div className={`text-sm font-bold ${th.accent}`}>{t.name}</div>
                        <div className="font-semibold text-slate-800">{t.designation}</div>
                        <div>বিভাগ: {t.department}</div>
                        <div className="tabular-nums">কোড: {t.empCode || '—'} · রক্ত: {t.bloodGroup || '—'}</div>
                        <div className="tabular-nums font-semibold">মোবাইল: {t.phone}</div>
                      </div>
                    </div>
                    <div className="border-t border-slate-200 px-4 py-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>যোগদান: {formatDateBn(t.joinDate)}</span>
                      <span className="font-semibold text-slate-700">মুহতামিম</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* LEAVES */}
        {tab === 'leaves' && (
          <div className="p-4 sm:p-6 space-y-5">
            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!leaveForm.personName.trim() || !leaveForm.reason.trim()) return;
                  onUpdateLeaves([
                    {
                      id: `lv-${Date.now()}`,
                      personType: 'teacher',
                      personId: '',
                      personName: leaveForm.personName.trim(),
                      fromDate: leaveForm.fromDate,
                      toDate: leaveForm.toDate,
                      reason: leaveForm.reason.trim(),
                      status: 'অপেক্ষমান',
                    },
                    ...portalState.leaveRequests,
                  ]);
                  setLeaveForm({ personName: '', fromDate: todayIso(), toDate: todayIso(), reason: '' });
                  onNotify('ছুটির আবেদন নথিভুক্ত হয়েছে।');
                }}
                className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm"
              >
                <input
                  placeholder="শিক্ষক/স্টাফের নাম"
                  value={leaveForm.personName}
                  onChange={(e) => setLeaveForm({ ...leaveForm, personName: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  type="date"
                  value={leaveForm.fromDate}
                  onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  type="date"
                  value={leaveForm.toDate}
                  onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="ছুটির কারণ"
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <button
                  type="submit"
                  className="h-9.5 rounded-lg bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
                >
                  আবেদন যুক্ত করুন
                </button>
              </form>
            )}
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
              {portalState.leaveRequests.map((lv) => (
                <div key={lv.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{lv.personName}</div>
                    <div className="text-xs text-slate-600 tabular-nums">
                      {formatDateBn(lv.fromDate)} থেকে {formatDateBn(lv.toDate)} · {lv.reason}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">{lv.status}</span>
                    {canManage && lv.status === 'অপেক্ষমান' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateLeaves(
                              portalState.leaveRequests.map((x) =>
                                x.id === lv.id ? { ...x, status: 'অনুমোদিত' } : x,
                              ),
                            )
                          }
                          className="h-8 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white cursor-pointer"
                        >
                          অনুমোদন
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateLeaves(
                              portalState.leaveRequests.map((x) =>
                                x.id === lv.id ? { ...x, status: 'বাতিল' } : x,
                              ),
                            )
                          }
                          className="h-8 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 cursor-pointer"
                        >
                          বাতিল
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PAYROLL */}
        {tab === 'payroll' && (
          <div className="p-4 sm:p-6 space-y-4">
            {canManage && (
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  value={payrollMonth}
                  onChange={(e) => setPayrollMonth(e.target.value)}
                  placeholder="মাস ও সাল (যেমন: এপ্রিল ২০২৫)"
                  className="h-9.5 rounded-lg border border-slate-300 px-3 text-sm"
                />
                <button
                  type="button"
                  onClick={handleGeneratePayroll}
                  className="h-9.5 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white cursor-pointer"
                >
                  মাসিক পে-রোল তৈরি করুন
                </button>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 text-left">মাস</th>
                    <th className="px-4 py-3 text-left">শিক্ষক / স্টাফ</th>
                    <th className="px-4 py-3 text-right">মূল বেতন</th>
                    <th className="px-4 py-3 text-right">বোনাস / কর্তন</th>
                    <th className="px-4 py-3 text-right">প্রদেয়</th>
                    <th className="px-4 py-3 text-center">অবস্থা</th>
                    <th className="px-4 py-3 text-right">স্লিপ ও ব্যবস্থা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {portalState.payroll.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3">{p.monthYear}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{p.teacherName}</div>
                        <div className="text-xs text-slate-500">{p.designation}</div>
                      </td>
                      <td className="px-4 py-3 text-right">{formatTaka(p.baseSalary)}</td>
                      <td className="px-4 py-3 text-right text-xs">
                        +{formatTaka(p.bonus)} / -{formatTaka(p.deduction)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-900">
                        {formatTaka(p.netPay)}
                      </td>
                      <td className="px-4 py-3 text-center text-xs font-semibold">{p.status}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => setSlipRecord(p)}
                          className="h-8 rounded border border-slate-300 px-2.5 text-xs font-semibold cursor-pointer"
                        >
                          স্লিপ
                        </button>
                        {canManage && p.status === 'বকেয়া' && (
                          <button
                            type="button"
                            onClick={() => {
                              onUpdatePayroll(
                                portalState.payroll.map((x) =>
                                  x.id === p.id
                                    ? { ...x, status: 'পরিশোধিত', paidDate: todayIso() }
                                    : x,
                                ),
                              );
                              onNotify(`${p.teacherName}-এর বেতন পরিশোধিত হিসেবে চিহ্নিত হয়েছে।`);
                            }}
                            className="h-8 rounded bg-emerald-800 px-2.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            পরিশোধ
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* OFFICE REQUISITIONS */}
        {tab === 'requisition' && (
          <div className="p-4 sm:p-6 space-y-4">
            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reqForm.itemName.trim()) return;
                  onUpdateRequisitions([
                    {
                      id: `req-${Date.now()}`,
                      date: todayIso(),
                      requester: reqForm.requester || 'অফিস',
                      itemName: reqForm.itemName.trim(),
                      quantity: reqForm.quantity || '১ টি',
                      estimatedCost: Number(reqForm.estimatedCost || 0),
                      purpose: reqForm.purpose,
                      status: 'অপেক্ষমান',
                    },
                    ...portalState.requisitions,
                  ]);
                  setReqForm({ requester: '', itemName: '', quantity: '', estimatedCost: 0, purpose: '' });
                  onNotify('অফিস রিকুইজিশন জমা হয়েছে।');
                }}
                className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm"
              >
                <input
                  placeholder="আবেদনকারী"
                  value={reqForm.requester}
                  onChange={(e) => setReqForm({ ...reqForm, requester: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="প্রয়োজনীয় সামগ্রী *"
                  value={reqForm.itemName}
                  onChange={(e) => setReqForm({ ...reqForm, itemName: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="পরিমাণ"
                  value={reqForm.quantity}
                  onChange={(e) => setReqForm({ ...reqForm, quantity: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="সম্ভাব্য খরচ"
                  value={reqForm.estimatedCost || ''}
                  onChange={(e) => setReqForm({ ...reqForm, estimatedCost: Number(e.target.value || 0) })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <button
                  type="submit"
                  className="h-9.5 rounded-lg bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
                >
                  রিকুইজিশন দিন
                </button>
              </form>
            )}
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
              {portalState.requisitions.map((r) => (
                <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {r.itemName} ({r.quantity})
                    </div>
                    <div className="text-xs text-slate-600 tabular-nums">
                      আবেদনকারী: {r.requester} · {formatDateBn(r.date)} · সম্ভাব্য:{' '}
                      {formatTaka(r.estimatedCost)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">{r.status}</span>
                    {canManage && r.status === 'অপেক্ষমান' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRequisitions(
                            portalState.requisitions.map((x) =>
                              x.id === r.id ? { ...x, status: 'অনুমোদিত' } : x,
                            ),
                          )
                        }
                        className="h-8 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white cursor-pointer"
                      >
                        অনুমোদন
                      </button>
                    )}
                    {canManage && r.status === 'অনুমোদিত' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateRequisitions(
                            portalState.requisitions.map((x) =>
                              x.id === r.id ? { ...x, status: 'সরবরাহকৃত' } : x,
                            ),
                          )
                        }
                        className="h-8 rounded-lg border border-emerald-700/30 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 cursor-pointer"
                      >
                        সরবরাহ সম্পন্ন
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STORE INVENTORY */}
        {tab === 'store' && (
          <div className="p-4 sm:p-6 space-y-4">
            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!storeForm.name.trim()) return;
                  onUpdateStore([
                    {
                      ...storeForm,
                      id: `str-${Date.now()}`,
                      lastUpdated: todayIso(),
                    },
                    ...portalState.storeItems,
                  ]);
                  setStoreForm({ name: '', category: 'খাদ্য', unit: 'কেজি', stockQty: 0, minQty: 10 });
                  onNotify('স্টোর সামগ্রী যুক্ত হয়েছে।');
                }}
                className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm"
              >
                <input
                  placeholder="পণ্যের নাম *"
                  value={storeForm.name}
                  onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <select
                  value={storeForm.category}
                  onChange={(e) =>
                    setStoreForm({ ...storeForm, category: e.target.value as StoreItem['category'] })
                  }
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-2"
                >
                  <option value="খাদ্য">খাদ্য</option>
                  <option value="শিক্ষা উপকরণ">শিক্ষা উপকরণ</option>
                  <option value="পরিচ্ছন্নতা">পরিচ্ছন্নতা</option>
                  <option value="আসবাব ও ইলেকট্রিক">আসবাব ও ইলেকট্রিক</option>
                  <option value="অন্যান্য">অন্যান্য</option>
                </select>
                <input
                  type="number"
                  min="0"
                  placeholder="মজুদ পরিমাণ"
                  value={storeForm.stockQty || ''}
                  onChange={(e) => setStoreForm({ ...storeForm, stockQty: Number(e.target.value || 0) })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="একক (কেজি/টি)"
                  value={storeForm.unit}
                  onChange={(e) => setStoreForm({ ...storeForm, unit: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <button
                  type="submit"
                  className="h-9.5 rounded-lg bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
                >
                  যুক্ত করুন
                </button>
              </form>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 text-left">পণ্যের নাম</th>
                    <th className="px-4 py-3 text-left">ক্যাটাগরি</th>
                    <th className="px-4 py-3 text-center">বর্তমান মজুদ</th>
                    <th className="px-4 py-3 text-center">অবস্থা</th>
                    {canManage && <th className="px-4 py-3 text-right">স্টক আপডেট</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {portalState.storeItems.map((it) => {
                    const low = it.stockQty <= it.minQty;
                    return (
                      <tr key={it.id}>
                        <td className="px-4 py-3 font-bold text-slate-900">{it.name}</td>
                        <td className="px-4 py-3">{it.category}</td>
                        <td className="px-4 py-3 text-center font-bold">
                          {toBnDigits(it.stockQty)} {it.unit}
                        </td>
                        <td className={`px-4 py-3 text-center text-xs font-semibold ${low ? 'text-rose-700' : 'text-emerald-800'}`}>
                          {low ? 'কম স্টক' : 'পর্যাপ্ত'}
                        </td>
                        {canManage && (
                          <td className="px-4 py-3 text-right space-x-1">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateStore(
                                  portalState.storeItems.map((x) =>
                                    x.id === it.id
                                      ? { ...x, stockQty: x.stockQty + 5, lastUpdated: todayIso() }
                                      : x,
                                  ),
                                )
                              }
                              className="h-7 rounded border border-slate-300 px-2 text-xs font-semibold cursor-pointer"
                            >
                              +৫
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateStore(
                                  portalState.storeItems.map((x) =>
                                    x.id === it.id
                                      ? {
                                          ...x,
                                          stockQty: Math.max(0, x.stockQty - 5),
                                          lastUpdated: todayIso(),
                                        }
                                      : x,
                                  ),
                                )
                              }
                              className="h-7 rounded border border-slate-300 px-2 text-xs font-semibold cursor-pointer"
                            >
                              -৫
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* STAFF TASKS */}
        {tab === 'tasks' && (
          <div className="p-4 sm:p-6 space-y-4">
            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!taskForm.title.trim()) return;
                  onUpdateTasks([
                    {
                      id: `tsk-${Date.now()}`,
                      title: taskForm.title.trim(),
                      assigneeName: taskForm.assigneeName || 'কর্মচারী',
                      dueDate: taskForm.dueDate,
                      priority: taskForm.priority,
                      status: 'বাকি',
                      followUpNote: taskForm.followUpNote,
                    },
                    ...portalState.staffTasks,
                  ]);
                  setTaskForm({
                    title: '',
                    assigneeName: '',
                    dueDate: todayIso(),
                    priority: 'সাধারণ',
                    followUpNote: '',
                  });
                  onNotify('কাজের দায়িত্ব নির্ধারণ করা হয়েছে।');
                }}
                className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm"
              >
                <input
                  placeholder="কাজের বিবরণ *"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3 sm:col-span-2"
                />
                <input
                  placeholder="দায়িত্বপ্রাপ্ত ব্যক্তি"
                  value={taskForm.assigneeName}
                  onChange={(e) => setTaskForm({ ...taskForm, assigneeName: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <button
                  type="submit"
                  className="h-9.5 rounded-lg bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
                >
                  দায়িত্ব দিন
                </button>
              </form>
            )}
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
              {portalState.staffTasks.map((tk) => (
                <div key={tk.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{tk.title}</div>
                    <div className="text-xs text-slate-600 tabular-nums">
                      দায়িত্বে: {tk.assigneeName} · শেষ তারিখ: {formatDateBn(tk.dueDate)} ·{' '}
                      {tk.followUpNote || 'ফলোআপ নোট নেই'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">{tk.status}</span>
                    {canManage && tk.status !== 'সম্পন্ন' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTasks(
                            portalState.staffTasks.map((x) =>
                              x.id === tk.id ? { ...x, status: 'সম্পন্ন' } : x,
                            ),
                          )
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>সম্পন্ন</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Teacher Modal */}
      {tchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={saveTeacher}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-3.5 text-sm max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-base font-bold text-slate-900">
                {editTchId ? 'শিক্ষক/স্টাফ সম্পাদনা' : 'নতুন শিক্ষক/স্টাফ যুক্ত করুন'}
              </h3>
              <button type="button" onClick={() => setTchOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              placeholder="পূর্ণ নাম *"
              value={tchForm.name}
              onChange={(e) => setTchForm({ ...tchForm, name: e.target.value })}
              className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="পদবি *"
                value={tchForm.designation}
                onChange={(e) => setTchForm({ ...tchForm, designation: e.target.value })}
                className="h-9.5 rounded-lg border border-slate-300 px-3"
              />
              <select
                value={tchForm.department}
                onChange={(e) => setTchForm({ ...tchForm, department: e.target.value })}
                className="h-9.5 rounded-lg border border-slate-300 bg-white px-2.5"
              >
                {ACADEMIC_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="যোগ্যতা"
                value={tchForm.qualification}
                onChange={(e) => setTchForm({ ...tchForm, qualification: e.target.value })}
                className="h-9.5 rounded-lg border border-slate-300 px-3"
              />
              <input
                placeholder="মোবাইল"
                value={tchForm.phone}
                onChange={(e) => setTchForm({ ...tchForm, phone: e.target.value })}
                className="h-9.5 rounded-lg border border-slate-300 px-3"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input
                placeholder="কোড (EMP-05)"
                value={tchForm.empCode || ''}
                onChange={(e) => setTchForm({ ...tchForm, empCode: e.target.value })}
                className="h-9.5 rounded-lg border border-slate-300 px-3"
              />
              <input
                placeholder="RFID কোড"
                value={tchForm.rfidCode || ''}
                onChange={(e) => setTchForm({ ...tchForm, rfidCode: e.target.value })}
                className="h-9.5 rounded-lg border border-slate-300 px-3"
              />
              <input
                type="number"
                min="0"
                placeholder="বেতন (৳)"
                value={tchForm.salary}
                onChange={(e) => setTchForm({ ...tchForm, salary: Number(e.target.value || 0) })}
                className="h-9.5 rounded-lg border border-slate-300 px-3"
              />
            </div>
            <input
              placeholder="ক্লাস এসাইনমেন্ট (কমা দিয়ে লিখুন)"
              value={assignedText}
              onChange={(e) => setAssignedText(e.target.value)}
              className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <label className="inline-flex h-9 items-center gap-2 rounded-lg border border-dashed border-emerald-700/40 bg-emerald-50/50 px-3 text-xs font-semibold text-emerald-900 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span>{tchForm.photoUrl ? 'ছবি পরিবর্তন' : 'ছবি আপলোড'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleTeacherPhoto} />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTchOpen(false)}
                  className="h-9.5 rounded-lg border border-slate-300 px-4 text-xs font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="h-9.5 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white cursor-pointer"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Printable Salary Slip Modal */}
      {slipRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-4 editorial-bn">
            <div className="flex items-center justify-between no-print">
              <h3 className="text-base font-bold">বেতন স্লিপ</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-8.5 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white cursor-pointer"
                >
                  প্রিন্ট
                </button>
                <button
                  type="button"
                  onClick={() => setSlipRecord(null)}
                  className="h-8.5 w-8.5 rounded-lg border flex items-center justify-center cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="border border-slate-300 p-5 space-y-3 text-sm">
              <div className="text-center border-b border-slate-300 pb-2">
                <div className="font-bold text-lg">{settings.institutionName || INSTITUTION.name}</div>
                <div className="text-xs text-slate-600">বেতন ভাতা পরিশোধ স্লিপ — {slipRecord.monthYear}</div>
              </div>
              <table className="a4-table w-full text-sm">
                <tbody>
                  <tr>
                    <th className="text-left">নাম</th>
                    <td>{slipRecord.teacherName}</td>
                  </tr>
                  <tr>
                    <th className="text-left">পদবি</th>
                    <td>{slipRecord.designation}</td>
                  </tr>
                  <tr>
                    <th className="text-left">মূল বেতন</th>
                    <td className="tabular-nums">{formatTaka(slipRecord.baseSalary)}</td>
                  </tr>
                  <tr>
                    <th className="text-left">বোনাস / কর্তন</th>
                    <td className="tabular-nums">
                      +{formatTaka(slipRecord.bonus)} / -{formatTaka(slipRecord.deduction)}
                    </td>
                  </tr>
                  <tr>
                    <th className="text-left">মোট প্রদেয়</th>
                    <td className="font-bold text-emerald-900 tabular-nums">
                      {formatTaka(slipRecord.netPay)}
                    </td>
                  </tr>
                  <tr>
                    <th className="text-left">অবস্থা</th>
                    <td>
                      {slipRecord.status}
                      {slipRecord.paidDate ? ` (${formatDateBn(slipRecord.paidDate)})` : ''}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
