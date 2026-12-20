import { useMemo, useState } from 'react';
import {
  Download,
  GraduationCap,
  Megaphone,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  CampusNoticeItem,
  MadrasahPortalState,
  StudentRecord,
  TeacherRecord,
} from '../../types/management';
import { downloadJson, formatDateBn, formatTaka, toBnDigits, todayIso } from '../../utils/bengali';
import { PageHeader } from '../ui/PageHeader';

interface CampusManagementViewProps {
  portalState: MadrasahPortalState;
  canManage: boolean;
  onUpdateStudents: (next: StudentRecord[]) => void;
  onUpdateTeachers: (next: TeacherRecord[]) => void;
  onUpdateNotices: (next: CampusNoticeItem[]) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type CampusTab = 'students' | 'teachers' | 'notices';

export function CampusManagementView({
  portalState,
  canManage,
  onUpdateStudents,
  onUpdateTeachers,
  onUpdateNotices,
  onNotify,
}: CampusManagementViewProps) {
  const [tab, setTab] = useState<CampusTab>('students');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');

  // Student Modal State
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [stuForm, setStuForm] = useState<Omit<StudentRecord, 'id'>>({
    rollNo: '',
    name: '',
    fatherName: '',
    department: 'হিফজুল কুরআন',
    guardianPhone: '',
    residence: 'আবাসিক',
    admissionDate: todayIso(),
    status: 'সক্রিয়',
    monthlyFee: 1500,
  });

  // Teacher Modal State
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [tchForm, setTchForm] = useState<Omit<TeacherRecord, 'id'>>({
    name: '',
    designation: 'সহকারী শিক্ষক',
    department: 'কিতাব বিভাগ',
    qualification: '',
    phone: '',
    joinDate: todayIso(),
    salary: 12000,
    status: 'সক্রিয়',
  });

  // Notice Modal State
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [ntcForm, setNtcForm] = useState<Omit<CampusNoticeItem, 'id'>>({
    title: '',
    body: '',
    date: todayIso(),
    category: 'একাডেমিক',
  });

  const studentDepartments = useMemo(() => {
    const s = new Set<string>(['নূরানী ও মক্তব', 'হিফজুল কুরআন', 'কিতাব বিভাগ']);
    portalState.students.forEach((st) => s.add(st.department));
    return Array.from(s);
  }, [portalState.students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return portalState.students.filter((st) => {
      if (deptFilter !== 'all' && st.department !== deptFilter) return false;
      if (!q) return true;
      return (
        st.name.toLowerCase().includes(q) ||
        st.rollNo.toLowerCase().includes(q) ||
        st.fatherName.toLowerCase().includes(q) ||
        st.guardianPhone.toLowerCase().includes(q)
      );
    });
  }, [portalState.students, search, deptFilter]);

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return portalState.teachers.filter((t) => {
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.designation.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.phone.toLowerCase().includes(q)
      );
    });
  }, [portalState.teachers, search]);

  const totalMonthlyFeeExpected = portalState.students
    .filter((s) => s.status === 'সক্রিয়')
    .reduce((sum, s) => sum + Number(s.monthlyFee || 0), 0);
  const totalTeacherSalary = portalState.teachers
    .filter((t) => t.status === 'সক্রিয়')
    .reduce((sum, t) => sum + Number(t.salary || 0), 0);
  const orphanCount = portalState.students.filter(
    (s) => s.status === 'সক্রিয়' && s.residence === 'এতিম / লিল্লাহ',
  ).length;

  const openNewStudent = () => {
    setEditingStudentId(null);
    setStuForm({
      rollNo: '',
      name: '',
      fatherName: '',
      department: 'হিফজুল কুরআন',
      guardianPhone: '',
      residence: 'আবাসিক',
      admissionDate: todayIso(),
      status: 'সক্রিয়',
      monthlyFee: 1500,
    });
    setStudentModalOpen(true);
  };

  const openEditStudent = (st: StudentRecord) => {
    setEditingStudentId(st.id);
    setStuForm({
      rollNo: st.rollNo,
      name: st.name,
      fatherName: st.fatherName,
      department: st.department,
      guardianPhone: st.guardianPhone,
      residence: st.residence,
      admissionDate: st.admissionDate,
      status: st.status,
      monthlyFee: st.monthlyFee,
    });
    setStudentModalOpen(true);
  };

  const saveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuForm.name.trim() || !stuForm.rollNo.trim()) {
      onNotify('ছাত্রের নাম এবং রোল নম্বর আবশ্যক।', 'error');
      return;
    }
    if (editingStudentId) {
      onUpdateStudents(
        portalState.students.map((s) =>
          s.id === editingStudentId ? { ...stuForm, id: editingStudentId } : s,
        ),
      );
      onNotify('ছাত্রের তথ্য আপডেট করা হয়েছে।');
    } else {
      onUpdateStudents([{ ...stuForm, id: `stu-${Date.now()}` }, ...portalState.students]);
      onNotify('নতুন ছাত্র যুক্ত করা হয়েছে।');
    }
    setStudentModalOpen(false);
  };

  const openNewTeacher = () => {
    setEditingTeacherId(null);
    setTchForm({
      name: '',
      designation: 'সহকারী শিক্ষক',
      department: 'কিতাব বিভাগ',
      qualification: '',
      phone: '',
      joinDate: todayIso(),
      salary: 12000,
      status: 'সক্রিয়',
    });
    setTeacherModalOpen(true);
  };

  const openEditTeacher = (t: TeacherRecord) => {
    setEditingTeacherId(t.id);
    setTchForm({
      name: t.name,
      designation: t.designation,
      department: t.department,
      qualification: t.qualification,
      phone: t.phone,
      joinDate: t.joinDate,
      salary: t.salary,
      status: t.status,
    });
    setTeacherModalOpen(true);
  };

  const saveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tchForm.name.trim() || !tchForm.designation.trim()) {
      onNotify('শিক্ষকের নাম ও পদবি আবশ্যক।', 'error');
      return;
    }
    if (editingTeacherId) {
      onUpdateTeachers(
        portalState.teachers.map((t) =>
          t.id === editingTeacherId ? { ...tchForm, id: editingTeacherId } : t,
        ),
      );
      onNotify('শিক্ষকের তথ্য আপডেট করা হয়েছে।');
    } else {
      onUpdateTeachers([{ ...tchForm, id: `tch-${Date.now()}` }, ...portalState.teachers]);
      onNotify('নতুন শিক্ষক যুক্ত করা হয়েছে।');
    }
    setTeacherModalOpen(false);
  };

  const saveNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ntcForm.title.trim() || !ntcForm.body.trim()) {
      onNotify('নোটিশের শিরোনাম ও বিবরণ লিখুন।', 'error');
      return;
    }
    onUpdateNotices([{ ...ntcForm, id: `ntc-${Date.now()}` }, ...portalState.notices]);
    setNtcForm({ title: '', body: '', date: todayIso(), category: 'একাডেমিক' });
    setNoticeModalOpen(false);
    onNotify('নতুন নোটিশ প্রকাশ করা হয়েছে।');
  };

  const handleExportCampusJson = () => {
    downloadJson(`madrasah_campus_data_${todayIso()}.json`, portalState);
    onNotify('ছাত্র, শিক্ষক, গ্যালারি ও নোটিশের ব্যাকআপ ডাউনলোড হয়েছে।');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={['প্রতিষ্ঠান ও ক্যাম্পাস', 'ছাত্র ও শিক্ষক ব্যবস্থাপনা']}
        title="ছাত্র, শিক্ষক ও ক্যাম্পাস প্রশাসন"
        subtitle="ভর্তি তালিকা, আবাসন, শিক্ষক বেতন কাঠামো ও প্রাতিষ্ঠানিক নোটিশ — অনলাইন ও অফলাইনে সংরক্ষিত"
        actions={
          <button
            type="button"
            onClick={handleExportCampusJson}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 text-emerald-800" />
            <span>ব্যাকআপ ডাউনলোড</span>
          </button>
        }
      />

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ledger-card p-4">
          <div className="text-xs font-semibold text-slate-500">মোট ছাত্র</div>
          <div className="mt-2 text-2xl font-bold text-emerald-800 tabular-nums">
            {toBnDigits(portalState.students.filter((s) => s.status === 'সক্রিয়').length)} জন
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            এতিম / লিল্লাহ: {toBnDigits(orphanCount)} জন
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-xs font-semibold text-slate-500">সম্ভাব্য মাসিক ছাত্র বেতন</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatTaka(totalMonthlyFeeExpected)}
          </div>
          <div className="mt-1 text-xs text-slate-500">সক্রিয় শিক্ষার্থীদের হিসাব</div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-xs font-semibold text-slate-500">উস্তাদ ও কর্মচারী</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {toBnDigits(portalState.teachers.filter((t) => t.status === 'সক্রিয়').length)} জন
          </div>
          <div className="mt-1 text-xs text-slate-500">মোট তালিকাভুক্ত শিক্ষক</div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-xs font-semibold text-slate-500">মাসিক নির্ধারিত বেতন</div>
          <div className="mt-2 text-2xl font-bold text-rose-700 tabular-nums">
            {formatTaka(totalTeacherSalary)}
          </div>
          <div className="mt-1 text-xs text-slate-500">সক্রিয় শিক্ষক ও কর্মচারী</div>
        </div>
      </div>

      {/* Tabs & Action Bar */}
      <div className="ledger-card overflow-hidden">
        <div className="border-b border-slate-200 px-4 sm:px-5 pt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto">
            {[
              { id: 'students' as const, label: 'ছাত্র তালিকা', icon: GraduationCap },
              { id: 'teachers' as const, label: 'শিক্ষক ও কর্মচারী', icon: UserCheck },
              { id: 'notices' as const, label: 'নোটিশ বোর্ড', icon: Megaphone },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setSearch('');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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

          {canManage && (
            <div className="pb-2 sm:pb-2.5">
              {tab === 'students' && (
                <button
                  type="button"
                  onClick={openNewStudent}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white hover:bg-emerald-900 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>নতুন ছাত্র যোগ</span>
                </button>
              )}
              {tab === 'teachers' && (
                <button
                  type="button"
                  onClick={openNewTeacher}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white hover:bg-emerald-900 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>নতুন শিক্ষক যোগ</span>
                </button>
              )}
              {tab === 'notices' && (
                <button
                  type="button"
                  onClick={() => setNoticeModalOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white hover:bg-emerald-900 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>নতুন নোটিশ</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Search & Filter Controls */}
        {tab !== 'notices' && (
          <div className="border-b border-slate-100 bg-slate-50/60 px-4 sm:px-5 py-3 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  tab === 'students'
                    ? 'নাম, রোল, পিতার নাম বা মোবাইল খুঁজুন...'
                    : 'শিক্ষকের নাম, পদবি বা বিভাগ খুঁজুন...'
                }
                className="w-full h-9.5 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </div>
            {tab === 'students' && (
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="h-9.5 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-emerald-700 focus:outline-none"
              >
                <option value="all">সকল বিভাগ</option>
                {studentDepartments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Students Table */}
        {tab === 'students' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 text-left">রোল</th>
                  <th className="px-4 py-3 text-left">ছাত্রের নাম</th>
                  <th className="px-4 py-3 text-left">বিভাগ</th>
                  <th className="px-4 py-3 text-left">আবাসন</th>
                  <th className="px-4 py-3 text-left">অভিভাবকের মোবাইল</th>
                  <th className="px-4 py-3 text-right">মাসিক ফি</th>
                  {canManage && <th className="px-4 py-3 text-right">ব্যবস্থা</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 7 : 6} className="px-4 py-10 text-center text-slate-500">
                      কোনো ছাত্রের তথ্য পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                        {st.rollNo}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{st.name}</div>
                        <div className="text-xs text-slate-500">পিতা: {st.fatherName || '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{st.department}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            st.residence === 'এতিম / লিল্লাহ'
                              ? 'text-amber-800'
                              : 'text-slate-700'
                          }`}
                        >
                          {st.residence}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {st.guardianPhone || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-800 tabular-nums whitespace-nowrap">
                        {st.monthlyFee > 0 ? formatTaka(st.monthlyFee) : 'বিনামূল্যে'}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditStudent(st)}
                              aria-label="সম্পাদনা"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-emerald-800 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateStudents(portalState.students.filter((x) => x.id !== st.id));
                                onNotify('ছাত্রের রেকর্ড মুছে ফেলা হয়েছে।', 'info');
                              }}
                              aria-label="মুছুন"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Teachers Table */}
        {tab === 'teachers' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 text-left">নাম ও যোগ্যতা</th>
                  <th className="px-4 py-3 text-left">পদবি</th>
                  <th className="px-4 py-3 text-left">বিভাগ</th>
                  <th className="px-4 py-3 text-left">মোবাইল</th>
                  <th className="px-4 py-3 text-right">নির্ধারিত বেতন</th>
                  {canManage && <th className="px-4 py-3 text-right">ব্যবস্থা</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTeachers.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 6 : 5} className="px-4 py-10 text-center text-slate-500">
                      কোনো শিক্ষকের তথ্য পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  filteredTeachers.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{t.name}</div>
                        <div className="text-xs text-slate-500">{t.qualification || '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{t.designation}</td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{t.department}</td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {t.phone || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatTaka(t.salary)}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditTeacher(t)}
                              aria-label="সম্পাদনা"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-emerald-800 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateTeachers(portalState.teachers.filter((x) => x.id !== t.id));
                                onNotify('শিক্ষকের রেকর্ড মুছে ফেলা হয়েছে।', 'info');
                              }}
                              aria-label="মুছুন"
                              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Notices List */}
        {tab === 'notices' && (
          <div className="divide-y divide-slate-100">
            {portalState.notices.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                কোনো নোটিশ প্রকাশ করা হয়নি।
              </div>
            ) : (
              portalState.notices.map((n) => (
                <article key={n.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-emerald-800 tabular-nums">
                      {n.category} · {formatDateBn(n.date)}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900">{n.title}</h3>
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{n.body}</p>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateNotices(portalState.notices.filter((x) => x.id !== n.id));
                        onNotify('নোটিশটি মুছে ফেলা হয়েছে।', 'info');
                      }}
                      aria-label="নোটিশ মুছুন"
                      className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </article>
              ))
            )}
          </div>
        )}
      </div>

      {/* Add/Edit Student Modal */}
      {studentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingStudentId ? 'ছাত্রের তথ্য সম্পাদনা' : 'নতুন ছাত্র ভর্তি করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setStudentModalOpen(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={saveStudent} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">রোল *</label>
                  <input
                    type="text"
                    value={stuForm.rollNo}
                    onChange={(e) => setStuForm({ ...stuForm, rollNo: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ছাত্রের নাম *
                  </label>
                  <input
                    type="text"
                    value={stuForm.name}
                    onChange={(e) => setStuForm({ ...stuForm, name: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">পিতার নাম</label>
                  <input
                    type="text"
                    value={stuForm.fatherName}
                    onChange={(e) => setStuForm({ ...stuForm, fatherName: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    অভিভাবকের মোবাইল
                  </label>
                  <input
                    type="text"
                    value={stuForm.guardianPhone}
                    onChange={(e) => setStuForm({ ...stuForm, guardianPhone: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">বিভাগ</label>
                  <input
                    type="text"
                    value={stuForm.department}
                    onChange={(e) => setStuForm({ ...stuForm, department: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">আবাসন</label>
                  <select
                    value={stuForm.residence}
                    onChange={(e) =>
                      setStuForm({
                        ...stuForm,
                        residence: e.target.value as StudentRecord['residence'],
                      })
                    }
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="আবাসিক">আবাসিক</option>
                    <option value="অনাবাসিক">অনাবাসিক</option>
                    <option value="এতিম / লিল্লাহ">এতিম / লিল্লাহ</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    মাসিক ফি (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={stuForm.monthlyFee}
                    onChange={(e) =>
                      setStuForm({ ...stuForm, monthlyFee: Number(e.target.value || 0) })
                    }
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ভর্তির তারিখ
                  </label>
                  <input
                    type="date"
                    value={stuForm.admissionDate}
                    onChange={(e) => setStuForm({ ...stuForm, admissionDate: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 cursor-pointer"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Edit Teacher Modal */}
      {teacherModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingTeacherId ? 'শিক্ষকের তথ্য সম্পাদনা' : 'নতুন শিক্ষক / কর্মচারী যুক্ত করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setTeacherModalOpen(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={saveTeacher} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">নাম *</label>
                <input
                  type="text"
                  value={tchForm.name}
                  onChange={(e) => setTchForm({ ...tchForm, name: e.target.value })}
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">পদবি *</label>
                  <input
                    type="text"
                    value={tchForm.designation}
                    onChange={(e) => setTchForm({ ...tchForm, designation: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">বিভাগ</label>
                  <input
                    type="text"
                    value={tchForm.department}
                    onChange={(e) => setTchForm({ ...tchForm, department: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    শিক্ষাগত যোগ্যতা
                  </label>
                  <input
                    type="text"
                    value={tchForm.qualification}
                    onChange={(e) => setTchForm({ ...tchForm, qualification: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল</label>
                  <input
                    type="text"
                    value={tchForm.phone}
                    onChange={(e) => setTchForm({ ...tchForm, phone: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    নির্ধারিত মাসিক বেতন (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={tchForm.salary}
                    onChange={(e) => setTchForm({ ...tchForm, salary: Number(e.target.value || 0) })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    যোগদানের তারিখ
                  </label>
                  <input
                    type="date"
                    value={tchForm.joinDate}
                    onChange={(e) => setTchForm({ ...tchForm, joinDate: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTeacherModalOpen(false)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 cursor-pointer"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Notice Modal */}
      {noticeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">নতুন নোটিশ প্রকাশ করুন</h3>
              <button
                type="button"
                onClick={() => setNoticeModalOpen(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={saveNotice} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ধরন</label>
                  <select
                    value={ntcForm.category}
                    onChange={(e) =>
                      setNtcForm({
                        ...ntcForm,
                        category: e.target.value as CampusNoticeItem['category'],
                      })
                    }
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="একাডেমিক">একাডেমিক</option>
                    <option value="ভর্তি">ভর্তি</option>
                    <option value="অনুষ্ঠান">অনুষ্ঠান</option>
                    <option value="জরুরি">জরুরি</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">তারিখ</label>
                  <input
                    type="date"
                    value={ntcForm.date}
                    onChange={(e) => setNtcForm({ ...ntcForm, date: e.target.value })}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  নোটিশের শিরোনাম *
                </label>
                <input
                  type="text"
                  value={ntcForm.title}
                  onChange={(e) => setNtcForm({ ...ntcForm, title: e.target.value })}
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">বিবরণ *</label>
                <textarea
                  rows={3}
                  value={ntcForm.body}
                  onChange={(e) => setNtcForm({ ...ntcForm, body: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNoticeModalOpen(false)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 cursor-pointer"
                >
                  প্রকাশ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Subtle footer note */}
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Users className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
        <span>
          সকল ছাত্র, শিক্ষক ও নোটিশ তথ্য ব্রাউজারে অফলাইন-সক্ষম অবস্থায় সংরক্ষিত থাকে এবং যেকোনো সময় JSON ব্যাকআপ ডাউনলোড করা যায়।
        </span>
      </div>
    </div>
  );
}
