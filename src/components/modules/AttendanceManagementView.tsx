import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Fingerprint,
  MessageSquare,
  Printer,
  UserCheck,
  Users,
} from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import { ACADEMIC_DEPARTMENTS, ATTENDANCE_SESSIONS } from '../../data/madrasahSeed';
import type { InstitutionSettings } from '../../types/accounting';
import type {
  AttendanceRecord,
  AttendanceStatus,
  MadrasahPortalState,
  SmsLogItem,
} from '../../types/management';
import { formatDateBn, toBnDigits, todayIso } from '../../utils/bengali';
import { buildSmsHref } from '../../utils/campusHelpers';
import { PageHeader } from '../ui/PageHeader';

interface AttendanceManagementViewProps {
  settings: InstitutionSettings;
  portalState: MadrasahPortalState;
  canManage: boolean;
  onUpdateAttendance: (next: AttendanceRecord[]) => void;
  onAddSmsLog: (sms: SmsLogItem) => void;
  onMarkSmsSent: (smsId: string) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type AttTab = 'students' | 'teachers' | 'rfid' | 'sms' | 'reports';

export function AttendanceManagementView({
  settings,
  portalState,
  canManage,
  onUpdateAttendance,
  onAddSmsLog,
  onMarkSmsSent,
  onNotify,
}: AttendanceManagementViewProps) {
  const [tab, setTab] = useState<AttTab>('students');
  const [date, setDate] = useState(todayIso());
  const [dept, setDept] = useState(ACADEMIC_DEPARTMENTS[0]);
  const [session, setSession] = useState(ATTENDANCE_SESSIONS[1]);
  const [scanCode, setScanCode] = useState('');
  const [scanMethod, setScanMethod] = useState<'RFID' | 'ফিঙ্গারপ্রিন্ট'>('RFID');
  const [scanMode, setScanMode] = useState<'in' | 'out'>('in');

  const instShort = settings.shortName || INSTITUTION.shortName;

  const deptStudents = useMemo(
    () => portalState.students.filter((s) => s.department === dept),
    [portalState.students, dept],
  );

  const getRecord = (
    personType: 'student' | 'teacher',
    personId: string,
    sess = session,
  ): AttendanceRecord | undefined =>
    portalState.attendance.find(
      (a) =>
        a.date === date &&
        a.personType === personType &&
        a.personId === personId &&
        a.sessionName === sess,
    );

  const markAttendance = (
    personType: 'student' | 'teacher',
    personId: string,
    personName: string,
    rollOrCode: string,
    department: string,
    status: AttendanceStatus,
    phone?: string,
    method: AttendanceRecord['method'] = 'ম্যানুয়াল',
  ) => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    const existing = getRecord(personType, personId);
    const record: AttendanceRecord = existing
      ? { ...existing, status, method, inTime: existing.inTime || nowTime }
      : {
          id: `att-${Date.now()}-${personId}`,
          date,
          personType,
          personId,
          personName,
          rollOrCode,
          department,
          sessionName: session,
          status,
          inTime: status === 'উপস্থিত' || status === 'দেরি' ? nowTime : undefined,
          method,
        };

    const rest = portalState.attendance.filter((a) => a.id !== existing?.id);
    onUpdateAttendance([record, ...rest]);

    if (personType === 'student' && phone && (status === 'অনুপস্থিত' || status === 'দেরি')) {
      const cat = status === 'অনুপস্থিত' ? 'অনুপস্থিতি' : 'দেরি';
      onAddSmsLog({
        id: `sms-${Date.now()}-${personId}`,
        createdAt: new Date().toISOString(),
        recipientName: `${personName}-এর অভিভাবক`,
        phone,
        category: cat,
        message: `আসসালামু আলাইকুম। আপনার সন্তান ${personName} আজ (${formatDateBn(date)}) ${session}-এ ${status}। — ${instShort}।`,
        status: 'কিউতে সংরক্ষিত',
      });
    }
  };

  const handleRfidScan = (e: React.FormEvent) => {
    e.preventDefault();
    const code = scanCode.trim().toLowerCase();
    if (!code) return;
    const nowTime = new Date().toTimeString().slice(0, 5);

    const stu = portalState.students.find(
      (s) =>
        (s.rfidCode || '').toLowerCase() === code ||
        s.rollNo.toLowerCase() === code,
    );
    if (stu) {
      const existing = getRecord('student', stu.id);
      const updated: AttendanceRecord = existing
        ? {
            ...existing,
            status: 'উপস্থিত',
            method: scanMethod,
            inTime: scanMode === 'in' ? nowTime : existing.inTime || nowTime,
            outTime: scanMode === 'out' ? nowTime : existing.outTime,
          }
        : {
            id: `att-${Date.now()}-${stu.id}`,
            date,
            personType: 'student',
            personId: stu.id,
            personName: stu.name,
            rollOrCode: stu.rollNo,
            department: stu.department,
            sessionName: session,
            status: 'উপস্থিত',
            inTime: scanMode === 'in' ? nowTime : undefined,
            outTime: scanMode === 'out' ? nowTime : undefined,
            method: scanMethod,
          };
      onUpdateAttendance([
        updated,
        ...portalState.attendance.filter((x) => x.id !== existing?.id),
      ]);
      if (stu.guardianPhone) {
        onAddSmsLog({
          id: `sms-${Date.now()}`,
          createdAt: new Date().toISOString(),
          recipientName: `${stu.name}-এর অভিভাবক`,
          phone: stu.guardianPhone,
          category: 'ইন/আউট',
          message: `আসসালামু আলাইকুম। ${stu.name} আজ ${nowTime} মিনিটে মাদ্রাসায় ${scanMode === 'in' ? 'প্রবেশ করেছে' : 'ছুটি হয়েছে'} (${scanMethod})। — ${instShort}।`,
          status: 'কিউতে সংরক্ষিত',
        });
      }
      setScanCode('');
      onNotify(`${stu.name}-এর ${scanMode === 'in' ? 'ইন' : 'আউট'} হাজিরা ও SMS প্রস্তুত হয়েছে।`);
      return;
    }

    const tch = portalState.teachers.find(
      (t) =>
        (t.rfidCode || '').toLowerCase() === code ||
        (t.empCode || '').toLowerCase() === code,
    );
    if (tch) {
      const existing = getRecord('teacher', tch.id);
      const updated: AttendanceRecord = existing
        ? {
            ...existing,
            status: 'উপস্থিত',
            method: scanMethod,
            inTime: scanMode === 'in' ? nowTime : existing.inTime || nowTime,
            outTime: scanMode === 'out' ? nowTime : existing.outTime,
          }
        : {
            id: `att-${Date.now()}-${tch.id}`,
            date,
            personType: 'teacher',
            personId: tch.id,
            personName: tch.name,
            rollOrCode: tch.empCode || '—',
            department: tch.department,
            sessionName: session,
            status: 'উপস্থিত',
            inTime: scanMode === 'in' ? nowTime : undefined,
            outTime: scanMode === 'out' ? nowTime : undefined,
            method: scanMethod,
          };
      onUpdateAttendance([
        updated,
        ...portalState.attendance.filter((x) => x.id !== existing?.id),
      ]);
      setScanCode('');
      onNotify(`${tch.name}-এর ${scanMode === 'in' ? 'ইন' : 'আউট'} হাজিরা সম্পন্ন হয়েছে।`);
      return;
    }

    onNotify('এই কোডে কোনো শিক্ষার্থী বা শিক্ষক পাওয়া যায়নি।', 'error');
  };

  // Attendance analytics per student
  const studentStats = useMemo(() => {
    return portalState.students.map((st) => {
      const rows = portalState.attendance.filter(
        (a) => a.personType === 'student' && a.personId === st.id,
      );
      const total = rows.length;
      const present = rows.filter((r) => r.status === 'উপস্থিত' || r.status === 'দেরি').length;
      const absent = rows.filter((r) => r.status === 'অনুপস্থিত').length;
      const late = rows.filter((r) => r.status === 'দেরি').length;
      const leave = rows.filter((r) => r.status === 'ছুটি').length;
      const pct = total > 0 ? Math.round((present / total) * 100) : 100;
      return { student: st, total, present, absent, late, leave, pct };
    });
  }, [portalState.students, portalState.attendance]);

  const lowAttendance = studentStats.filter((x) => x.total > 0 && x.pct < 75);

  const todayPresent = portalState.attendance.filter(
    (a) => a.date === date && (a.status === 'উপস্থিত' || a.status === 'দেরি'),
  ).length;
  const todayAbsent = portalState.attendance.filter(
    (a) => a.date === date && a.status === 'অনুপস্থিত',
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={['একাডেমিক ও প্রশাসন', 'উপস্থিতি (Attendance)']}
        title="শিক্ষার্থী ও শিক্ষক উপস্থিতি ব্যবস্থাপনা"
        subtitle="সেশন ও পিরিয়ডভিত্তিক হাজিরা, RFID/ফিঙ্গারপ্রিন্ট স্ক্যান, ইন/আউট SMS কিউ ও উপস্থিতি বিশ্লেষণ রিপোর্ট"
        actions={
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="h-4 w-4 text-emerald-800" />
            <span>রিপোর্ট প্রিন্ট</span>
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <div className="ledger-card p-4">
          <div className="text-xs text-slate-500">আজকের উপস্থিত (সকল সেশন)</div>
          <div className="mt-1 text-2xl font-bold text-emerald-900 tabular-nums">
            {toBnDigits(todayPresent)} জন
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-xs text-slate-500">আজকের অনুপস্থিত</div>
          <div className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
            {toBnDigits(todayAbsent)} জন
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-xs text-slate-500">কম উপস্থিতির তালিকা (&lt;৭৫%)</div>
          <div className="mt-1 text-2xl font-bold text-amber-800 tabular-nums">
            {toBnDigits(lowAttendance.length)} জন
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-xs text-slate-500">তৈরি SMS নোটিফিকেশন</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {toBnDigits(portalState.smsLogs.length)} টি
          </div>
        </div>
      </div>

      <div className="ledger-card overflow-hidden">
        <div className="border-b border-slate-200 px-3 sm:px-5 pt-2 flex items-center gap-1 overflow-x-auto no-print">
          {[
            { id: 'students' as const, label: 'ছাত্র হাজিরা', icon: Users },
            { id: 'teachers' as const, label: 'শিক্ষক হাজিরা', icon: UserCheck },
            { id: 'rfid' as const, label: 'RFID / ফিঙ্গারপ্রিন্ট স্ক্যান', icon: Fingerprint },
            { id: 'sms' as const, label: `SMS লগ (${toBnDigits(portalState.smsLogs.length)})`, icon: MessageSquare },
            { id: 'reports' as const, label: 'রিপোর্ট ও বিশ্লেষণ', icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-semibold border-b-2 cursor-pointer whitespace-nowrap shrink-0 ${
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

        {(tab === 'students' || tab === 'teachers' || tab === 'rfid') && (
          <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 flex flex-wrap gap-3 no-print">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-9.5 rounded-lg border border-slate-300 bg-white px-3 text-sm"
            />
            {tab === 'students' && (
              <select
                value={dept}
                onChange={(e) => setDept(e.target.value)}
                className="h-9.5 rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                {ACADEMIC_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}
            <select
              value={session}
              onChange={(e) => setSession(e.target.value)}
              className="h-9.5 rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              {ATTENDANCE_SESSIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* STUDENT ATTENDANCE ENTRY */}
        {tab === 'students' && (
          <div className="p-4 sm:p-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 text-left">রোল</th>
                  <th className="px-4 py-3 text-left">শিক্ষার্থী</th>
                  <th className="px-4 py-3 text-center">ইন/আউট</th>
                  <th className="px-4 py-3 text-right">উপস্থিতি নির্বাচন করুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deptStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      এই বিভাগে কোনো শিক্ষার্থী নেই।
                    </td>
                  </tr>
                ) : (
                  deptStudents.map((st) => {
                    const rec = getRecord('student', st.id);
                    return (
                      <tr key={st.id}>
                        <td className="px-4 py-3 font-bold tabular-nums">{st.rollNo}</td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{st.name}</div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            {st.guardianPhone}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center text-xs tabular-nums text-slate-600">
                          {rec?.inTime || '—'} {rec?.outTime ? `/ ${rec.outTime}` : ''}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1.5">
                            {(['উপস্থিত', 'দেরি', 'অনুপস্থিত', 'ছুটি'] as AttendanceStatus[]).map(
                              (status) => {
                                const active = rec?.status === status;
                                let activeCls = 'bg-emerald-800 text-white border-emerald-800';
                                if (status === 'অনুপস্থিত') activeCls = 'bg-rose-700 text-white border-rose-700';
                                if (status === 'দেরি') activeCls = 'bg-amber-700 text-white border-amber-700';
                                if (status === 'ছুটি') activeCls = 'bg-slate-700 text-white border-slate-700';
                                return (
                                  <button
                                    key={status}
                                    type="button"
                                    disabled={!canManage}
                                    onClick={() =>
                                      markAttendance(
                                        'student',
                                        st.id,
                                        st.name,
                                        st.rollNo,
                                        st.department,
                                        status,
                                        st.guardianPhone,
                                      )
                                    }
                                    className={`h-8 rounded-md border px-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60 ${
                                      active
                                        ? activeCls
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                    }`}
                                  >
                                    {status}
                                  </button>
                                );
                              },
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TEACHER ATTENDANCE */}
        {tab === 'teachers' && (
          <div className="p-4 sm:p-6 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 text-left">শিক্ষক / স্টাফ</th>
                  <th className="px-4 py-3 text-left">পদবি</th>
                  <th className="px-4 py-3 text-center">ইন/আউট</th>
                  <th className="px-4 py-3 text-right">অবস্থা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {portalState.teachers.map((t) => {
                  const rec = getRecord('teacher', t.id);
                  return (
                    <tr key={t.id}>
                      <td className="px-4 py-3 font-bold text-slate-900">{t.name}</td>
                      <td className="px-4 py-3 text-slate-600">{t.designation}</td>
                      <td className="px-4 py-3 text-center text-xs tabular-nums">
                        {rec?.inTime || '—'} {rec?.outTime ? `/ ${rec.outTime}` : ''}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1.5">
                          {(['উপস্থিত', 'দেরি', 'অনুপস্থিত', 'ছুটি'] as AttendanceStatus[]).map(
                            (status) => {
                              const active = rec?.status === status;
                              return (
                                <button
                                  key={status}
                                  type="button"
                                  disabled={!canManage}
                                  onClick={() =>
                                    markAttendance(
                                      'teacher',
                                      t.id,
                                      t.name,
                                      t.empCode || '—',
                                      t.department,
                                      status,
                                    )
                                  }
                                  className={`h-8 rounded-md border px-2.5 text-xs font-semibold cursor-pointer ${
                                    active
                                      ? 'bg-emerald-800 text-white border-emerald-800'
                                      : 'border-slate-200 bg-white text-slate-700'
                                  }`}
                                >
                                  {status}
                                </button>
                              );
                            },
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* RFID / FINGERPRINT SCAN */}
        {tab === 'rfid' && (
          <div className="p-6 max-w-xl space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                RFID কার্ড ও ফিঙ্গারপ্রিন্ট দ্রুত হাজিরা
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                USB RFID রিডার বা ফিঙ্গারপ্রিন্ট ডিভাইস থেকে প্রাপ্ত কার্ড/আইডি কোড (যেমন: <strong>RF-1001</strong> বা <strong>TF-2001</strong>) স্ক্যান বা লিখে Enter চাপুন।
              </p>
            </div>

            <form onSubmit={handleRfidScan} className="space-y-3">
              <div className="flex gap-2">
                <select
                  value={scanMethod}
                  onChange={(e) => setScanMethod(e.target.value as 'RFID' | 'ফিঙ্গারপ্রিন্ট')}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="RFID">RFID কার্ড</option>
                  <option value="ফিঙ্গারপ্রিন্ট">ফিঙ্গারপ্রিন্ট</option>
                </select>
                <select
                  value={scanMode}
                  onChange={(e) => setScanMode(e.target.value as 'in' | 'out')}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="in">প্রবেশ (In)</option>
                  <option value="out">প্রস্থান (Out)</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  autoFocus
                  value={scanCode}
                  onChange={(e) => setScanCode(e.target.value)}
                  placeholder="RFID কোড বা রোল লিখুন (যেমন: RF-1001)"
                  className="flex-1 h-11 rounded-lg border border-slate-300 px-3.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={!canManage}
                  className="h-11 rounded-lg bg-emerald-800 px-5 text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  হাজিরা দিন
                </button>
              </div>
            </form>
          </div>
        )}

        {/* SMS LOGS */}
        {tab === 'sms' && (
          <div className="p-4 sm:p-6 space-y-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              অনুপস্থিতি, দেরি, ভর্তি ও ইন/আউট সময়ের SMS বার্তা এখানে স্বয়ংক্রিয়ভাবে প্রস্তুত থাকে। প্রতিটি বার্তার <strong>SMS পাঠান</strong> বাটনে ক্লিক করে আপনার মোবাইল থেকে সরাসরি পাঠাতে পারবেন। (স্বয়ংক্রিয় বাল্ক SMS গেটওয়ের জন্য আলাদা SMS API যুক্ত করা যাবে।)
            </div>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
              {portalState.smsLogs.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  কোনো SMS বার্তা তৈরি হয়নি।
                </div>
              ) : (
                portalState.smsLogs.map((sms) => (
                  <div key={sms.id} className="p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-emerald-900 tabular-nums">
                        {sms.category} · {sms.recipientName} ({sms.phone}) · {sms.status}
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">{sms.message}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={buildSmsHref(sms.phone, sms.message)}
                        onClick={() => onMarkSmsSent(sms.id)}
                        className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>SMS পাঠান</span>
                      </a>
                      {sms.status === 'কপি/প্রেরিত' && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* REPORTS & ANALYTICS */}
        {tab === 'reports' && (
          <div className="p-4 sm:p-6 space-y-6">
            {lowAttendance.length > 0 && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-rose-900">
                  <AlertTriangle className="h-4 w-4" />
                  <span>কম উপস্থিতির সতর্ক তালিকা (&lt; ৭৫%)</span>
                </div>
                <div className="text-xs text-rose-800 space-y-1">
                  {lowAttendance.map((row) => (
                    <div key={row.student.id} className="tabular-nums">
                      — {row.student.name} ({row.student.department}, রোল {row.student.rollNo}):{' '}
                      <strong>{toBnDigits(row.pct)}%</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="a4-table w-full text-sm">
                <thead>
                  <tr>
                    <th className="text-left">শিক্ষার্থী</th>
                    <th>বিভাগ</th>
                    <th>মোট রেকর্ড</th>
                    <th>উপস্থিত</th>
                    <th>দেরি</th>
                    <th>অনুপস্থিত</th>
                    <th>ছুটি</th>
                    <th>শতকরা হার</th>
                  </tr>
                </thead>
                <tbody className="text-center tabular-nums">
                  {studentStats.map((row) => (
                    <tr key={row.student.id}>
                      <td className="text-left font-bold">
                        {row.student.name} (রোল {row.student.rollNo})
                      </td>
                      <td>{row.student.department}</td>
                      <td>{toBnDigits(row.total)}</td>
                      <td>{toBnDigits(row.present)}</td>
                      <td>{toBnDigits(row.late)}</td>
                      <td className={row.absent > 0 ? 'text-rose-700 font-semibold' : ''}>
                        {toBnDigits(row.absent)}
                      </td>
                      <td>{toBnDigits(row.leave)}</td>
                      <td className={`font-bold ${row.pct < 75 ? 'text-rose-700' : 'text-emerald-900'}`}>
                        {toBnDigits(row.pct)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
