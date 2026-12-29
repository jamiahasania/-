import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileText,
  GraduationCap,
  MessageSquare,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import { ACADEMIC_DEPARTMENTS } from '../../data/madrasahSeed';
import type { InstitutionSettings } from '../../types/accounting';
import type {
  AdmissionApplication,
  BookItem,
  FinancialStatus,
  GuardianContact,
  MadrasahPortalState,
  ResidenceType,
  SmsLogItem,
  StudentGender,
  StudentRecord,
} from '../../types/management';
import { formatDateBn, formatTaka, toBnDigits, todayIso } from '../../utils/bengali';
import { buildSmsHref, compressImageFile } from '../../utils/campusHelpers';
import { PageHeader } from '../ui/PageHeader';

interface StudentManagementViewProps {
  settings: InstitutionSettings;
  portalState: MadrasahPortalState;
  canManage: boolean;
  initialTab?: StudentTab;
  openAdmissionNonce?: number;
  onUpdateStudents: (next: StudentRecord[]) => void;
  onUpdateAdmissions: (next: AdmissionApplication[]) => void;
  onUpdateBooks: (next: BookItem[]) => void;
  onAddSmsLog: (sms: SmsLogItem) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type StudentTab =
  | 'profiles'
  | 'admissions'
  | 'register'
  | 'stats'
  | 'khajira'
  | 'idcards'
  | 'books';

type IdCardTheme = 'emerald' | 'gold' | 'minimal';

type PrintDocState =
  | { type: 'certificate'; student: StudentRecord }
  | { type: 'character'; student: StudentRecord }
  | { type: 'admission-form'; student: StudentRecord }
  | { type: 'receipt'; app: AdmissionApplication }
  | null;

const emptyStudentForm = (): Omit<StudentRecord, 'id'> => ({
  rollNo: '',
  regNo: `JH-${new Date().getFullYear()}-${String(Date.now()).slice(-3)}`,
  rfidCode: '',
  name: '',
  fatherName: '',
  motherName: '',
  gender: 'ছাত্র',
  department: ACADEMIC_DEPARTMENTS[0],
  academicYear: '২০২৫',
  groupName: '',
  section: 'ক',
  shift: 'সকাল',
  guardianPhone: '',
  guardianContacts: [{ relation: 'পিতা', name: '', phone: '' }],
  address: '',
  bloodGroup: '',
  photoUrl: '',
  residence: 'আবাসিক',
  admissionType: 'নতুন',
  financialStatus: 'মধ্যবিত্ত',
  admissionDate: todayIso(),
  admissionFeePaid: 1200,
  previousResult: '',
  academicProgress: '',
  booksList: '',
  akhlaqRating: 'ভালো',
  conductNote: '',
  status: 'সক্রিয়',
  monthlyFee: 1200,
});

export function StudentManagementView({
  settings,
  portalState,
  canManage,
  initialTab,
  openAdmissionNonce = 0,
  onUpdateStudents,
  onUpdateAdmissions,
  onUpdateBooks,
  onAddSmsLog,
  onNotify,
}: StudentManagementViewProps) {
  const [tab, setTab] = useState<StudentTab>(initialTab || 'profiles');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [idTheme, setIdTheme] = useState<IdCardTheme>('emerald');
  const [printDoc, setPrintDoc] = useState<PrintDocState>(null);

  // Student Profile Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [stuForm, setStuForm] = useState<Omit<StudentRecord, 'id'>>(emptyStudentForm);

  // Book Form Modal
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [bookForm, setBookForm] = useState<Omit<BookItem, 'id'>>({
    department: ACADEMIC_DEPARTMENTS[0],
    title: '',
    author: '',
    code: '',
    type: 'কিতাব',
  });

  // Admission quick-approve fee
  const [approveApp, setApproveApp] = useState<AdmissionApplication | null>(null);
  const [approveRoll, setApproveRoll] = useState('');
  const [approveFee, setApproveFee] = useState(1200);
  const [approveMonthly, setApproveMonthly] = useState(1200);

  const instName = settings.institutionName || INSTITUTION.name;
  const instAddress = settings.address || INSTITUTION.address;
  const instMobile = settings.mobile || INSTITUTION.mobile;

  const departments = useMemo(() => {
    const s = new Set<string>(ACADEMIC_DEPARTMENTS);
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
        (st.fatherName || '').toLowerCase().includes(q) ||
        (st.guardianPhone || '').toLowerCase().includes(q) ||
        (st.rfidCode || '').toLowerCase().includes(q)
      );
    });
  }, [portalState.students, search, deptFilter]);

  const statsByClass = useMemo(() => {
    const map = new Map<
      string,
      {
        department: string;
        total: number;
        residential: number;
        nonResidential: number;
        orphan: number;
        newCount: number;
        oldCount: number;
        male: number;
        female: number;
      }
    >();
    portalState.students.forEach((st) => {
      const key = st.department || 'অন্যান্য';
      if (!map.has(key)) {
        map.set(key, {
          department: key,
          total: 0,
          residential: 0,
          nonResidential: 0,
          orphan: 0,
          newCount: 0,
          oldCount: 0,
          male: 0,
          female: 0,
        });
      }
      const row = map.get(key)!;
      row.total += 1;
      if (st.residence === 'আবাসিক') row.residential += 1;
      else if (st.residence === 'অনাবাসিক') row.nonResidential += 1;
      else row.orphan += 1;
      if (st.admissionType === 'পুরাতন') row.oldCount += 1;
      else row.newCount += 1;
      if (st.gender === 'ছাত্রী') row.female += 1;
      else row.male += 1;
    });
    return Array.from(map.values());
  }, [portalState.students]);

  const pendingAdmissions = portalState.admissions.filter((a) => a.status === 'অপেক্ষমান').length;

  const openNewStudent = () => {
    setEditingId(null);
    setStuForm(emptyStudentForm());
    setModalOpen(true);
  };

  useEffect(() => {
    if (!openAdmissionNonce) return;
    setTab('admissions');
    if (canManage) {
      setEditingId(null);
      setStuForm(emptyStudentForm());
      setModalOpen(true);
    }
  }, [openAdmissionNonce, canManage]);

  const openEditStudent = (st: StudentRecord) => {
    setEditingId(st.id);
    setStuForm({
      ...emptyStudentForm(),
      ...st,
      guardianContacts:
        st.guardianContacts && st.guardianContacts.length > 0
          ? st.guardianContacts
          : [{ relation: 'পিতা', name: st.fatherName || '', phone: st.guardianPhone || '' }],
    });
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file, 320, 0.8);
      setStuForm((p) => ({ ...p, photoUrl: url }));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ছবি আপলোড ব্যর্থ হয়েছে।', 'error');
    }
  };

  const updateGuardianRow = (idx: number, patch: Partial<GuardianContact>) => {
    setStuForm((prev) => {
      const list = [...(prev.guardianContacts || [])];
      list[idx] = { ...list[idx], ...patch };
      return {
        ...prev,
        guardianContacts: list,
        guardianPhone: list[0]?.phone || prev.guardianPhone,
      };
    });
  };

  const saveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuForm.name.trim() || !stuForm.rollNo.trim()) {
      onNotify('শিক্ষার্থীর নাম ও রোল নম্বর আবশ্যক।', 'error');
      return;
    }
    const cleanContacts = (stuForm.guardianContacts || []).filter((c) => c.phone.trim());
    const primaryPhone = cleanContacts[0]?.phone || stuForm.guardianPhone.trim();
    const recordData: Omit<StudentRecord, 'id'> = {
      ...stuForm,
      guardianPhone: primaryPhone,
      guardianContacts: cleanContacts,
    };

    if (editingId) {
      onUpdateStudents(
        portalState.students.map((s) => (s.id === editingId ? { ...recordData, id: editingId } : s)),
      );
      onNotify('শিক্ষার্থীর প্রোফাইল আপডেট হয়েছে।');
    } else {
      const newStu: StudentRecord = { ...recordData, id: `stu-${Date.now()}` };
      onUpdateStudents([newStu, ...portalState.students]);
      if (primaryPhone) {
        const msg = `আসসালামু আলাইকুম। ${newStu.name}-এর ভর্তি ${newStu.department} বিভাগে (রোল: ${newStu.rollNo}) সম্পন্ন হয়েছে। — ${settings.shortName || INSTITUTION.shortName}।`;
        onAddSmsLog({
          id: `sms-${Date.now()}`,
          createdAt: new Date().toISOString(),
          recipientName: `${cleanContacts[0]?.name || newStu.fatherName || 'অভিভাবক'} (${cleanContacts[0]?.relation || 'পিতা'})`,
          phone: primaryPhone,
          category: 'ভর্তি',
          message: msg,
          status: 'কিউতে সংরক্ষিত',
        });
      }
      onNotify('নতুন শিক্ষার্থী ভর্তি সম্পন্ন হয়েছে এবং অভিভাবকের SMS বার্তা প্রস্তুত করা হয়েছে।');
    }
    setModalOpen(false);
  };

  const handleConfirmApproveAdmission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveApp) return;
    const roll = approveRoll.trim() || toBnDigits(100 + portalState.students.length + 1);
    const receiptNo = `RCP-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    const newStudent: StudentRecord = {
      id: `stu-${Date.now()}`,
      rollNo: roll,
      regNo: `JH-${new Date().getFullYear()}-${String(Date.now()).slice(-3)}`,
      name: approveApp.studentName,
      fatherName: approveApp.fatherName,
      motherName: approveApp.motherName,
      gender: approveApp.gender,
      department: approveApp.department,
      academicYear: approveApp.academicYear,
      residence: approveApp.residence,
      admissionType: approveApp.admissionType,
      financialStatus: approveApp.financialStatus,
      guardianPhone: approveApp.guardianPhone,
      guardianContacts: [
        {
          relation: approveApp.guardianRelation,
          name: approveApp.guardianName,
          phone: approveApp.guardianPhone,
        },
      ],
      address: approveApp.address,
      photoUrl: approveApp.photoUrl,
      previousResult: approveApp.previousResult,
      admissionDate: todayIso(),
      admissionFeePaid: approveFee,
      monthlyFee: approveMonthly,
      akhlaqRating: 'ভালো',
      status: 'সক্রিয়',
    };
    onUpdateStudents([newStudent, ...portalState.students]);

    const updatedApp: AdmissionApplication = {
      ...approveApp,
      status: 'অনুমোদিত',
      receiptNo,
      admissionFee: approveFee,
      smsSent: true,
      approvedAt: todayIso(),
    };
    onUpdateAdmissions(
      portalState.admissions.map((a) => (a.id === approveApp.id ? updatedApp : a)),
    );

    const smsMsg = `আসসালামু আলাইকুম। আপনার সন্তান ${approveApp.studentName}-এর ভর্তি (${approveApp.department}, রোল: ${roll}, রসিদ: ${receiptNo}) সম্পন্ন হয়েছে। ভর্তি ফি: ${formatTaka(approveFee)}। — ${settings.shortName || INSTITUTION.shortName}।`;
    onAddSmsLog({
      id: `sms-${Date.now()}`,
      createdAt: new Date().toISOString(),
      recipientName: `${approveApp.guardianName} (${approveApp.guardianRelation})`,
      phone: approveApp.guardianPhone,
      category: 'ভর্তি',
      message: smsMsg,
      status: 'কিউতে সংরক্ষিত',
    });

    setApproveApp(null);
    setPrintDoc({ type: 'receipt', app: updatedApp });
    onNotify('ভর্তি অনুমোদিত, রসিদ তৈরি ও অভিভাবকের SMS বার্তা প্রস্তুত হয়েছে।');
  };

  const handleAddBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookForm.title.trim()) {
      onNotify('কিতাব / বইয়ের নাম লিখুন।', 'error');
      return;
    }
    onUpdateBooks([{ ...bookForm, id: `bk-${Date.now()}` }, ...portalState.books]);
    setBookForm({
      department: ACADEMIC_DEPARTMENTS[0],
      title: '',
      author: '',
      code: '',
      type: 'কিতাব',
    });
    setBookModalOpen(false);
    onNotify('কিতাব / বই তালিকাভুক্ত হয়েছে।');
  };

  const cardThemeClass: Record<IdCardTheme, { header: string; accent: string; border: string }> = {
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
    minimal: {
      header: 'bg-slate-100 text-slate-900 border-b border-slate-300',
      accent: 'text-slate-900',
      border: 'border-slate-300',
    },
  };

  const tabs: { id: StudentTab; label: string; icon: typeof GraduationCap }[] = [
    { id: 'profiles', label: 'শিক্ষার্থী প্রোফাইল', icon: GraduationCap },
    {
      id: 'admissions',
      label: `ভর্তি আবেদন (${toBnDigits(pendingAdmissions)})`,
      icon: UserPlus,
    },
    { id: 'register', label: 'ছবিসহ রেজিস্ট্রার', icon: ClipboardList },
    { id: 'stats', label: 'ভর্তির পরিসংখ্যান', icon: Award },
    { id: 'khajira', label: 'খাজিরা খাতা', icon: FileText },
    { id: 'idcards', label: 'আইডি কার্ড', icon: CreditCard },
    { id: 'books', label: 'কিতাব তালিকা', icon: BookOpen },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={['একাডেমিক ও প্রশাসন', 'স্টুডেন্ট ম্যানেজমেন্ট']}
        title="স্টুডেন্ট ম্যানেজমেন্ট"
        subtitle="প্রোফাইল, অনলাইন ভর্তি ও রসিদ, পরিসংখ্যান, ছবিসহ খাজিরা খাতা, আইডি কার্ড, প্রত্যয়নপত্র ও আখলাকী রিপোর্ট"
        actions={
          canManage ? (
            <button
              type="button"
              onClick={openNewStudent}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>নতুন শিক্ষার্থী ভর্তি</span>
            </button>
          ) : undefined
        }
      />

      {/* Tabs */}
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

        {/* Search & Dept filter for student-based tabs */}
        {['profiles', 'register', 'khajira', 'idcards'].includes(tab) && (
          <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 flex flex-col sm:flex-row gap-3 justify-between no-print">
            <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="নাম, রোল, পিতা, মোবাইল বা RFID খুঁজুন..."
                  className="w-full h-9.5 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="h-9.5 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-emerald-700 focus:outline-none"
              >
                <option value="all">সকল বিভাগ</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            {['register', 'khajira', 'idcards'].includes(tab) && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9.5 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer shrink-0"
              >
                <Printer className="h-4 w-4 text-emerald-800" />
                <span>প্রিন্ট করুন</span>
              </button>
            )}
          </div>
        )}

        {/* TAB 1: PROFILES */}
        {tab === 'profiles' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 text-left">ছবি ও শিক্ষার্থী</th>
                  <th className="px-4 py-3 text-left">বিভাগ / রোল</th>
                  <th className="px-4 py-3 text-left">ভর্তির ধরণ ও অবস্থা</th>
                  <th className="px-4 py-3 text-left">অভিভাবকের যোগাযোগ (সম্পর্কসহ)</th>
                  <th className="px-4 py-3 text-left">আখলাক ও অগ্রগতি</th>
                  <th className="px-4 py-3 text-right">সনদ ও ব্যবস্থা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-3">
                          <div className="h-11 w-11 rounded-lg border border-slate-200 bg-emerald-50 text-emerald-900 font-bold flex items-center justify-center overflow-hidden shrink-0">
                            {st.photoUrl ? (
                              <img
                                src={st.photoUrl}
                                alt={st.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              st.name.slice(0, 1)
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900">{st.name}</div>
                            <div className="text-xs text-slate-500">
                              পিতা: {st.fatherName || '—'} · {st.gender || 'ছাত্র'}
                            </div>
                            {st.rfidCode && (
                              <div className="text-[11px] text-slate-400 tabular-nums">
                                RFID: {st.rfidCode}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{st.department}</div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          রোল: {st.rollNo} · {st.academicYear || '২০২৫'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs leading-relaxed">
                        <div className="font-semibold text-slate-800">
                          {st.residence} · {st.admissionType || 'নতুন'}
                        </div>
                        <div className="text-slate-500">
                          আর্থিক: {st.financialStatus || 'মধ্যবিত্ত'}
                        </div>
                        <div className="text-emerald-800 font-semibold tabular-nums">
                          ফি: {st.monthlyFee > 0 ? formatTaka(st.monthlyFee) : 'বিনামূল্যে'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs space-y-1">
                        {st.guardianContacts && st.guardianContacts.length > 0 ? (
                          st.guardianContacts.map((gc, i) => (
                            <div key={i} className="tabular-nums text-slate-700">
                              <strong>{gc.relation}:</strong> {gc.phone}
                            </div>
                          ))
                        ) : (
                          <div className="tabular-nums text-slate-700">
                            {st.guardianPhone || '—'}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs max-w-[200px]">
                        <div className="font-semibold text-emerald-900">
                          আখলাক: {st.akhlaqRating || 'ভালো'}
                        </div>
                        <div className="text-slate-500 line-clamp-2 mt-0.5">
                          {st.academicProgress || st.previousResult || 'তথ্য সংযুক্ত হয়নি'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap justify-end gap-1">
                          <button
                            type="button"
                            title="প্রত্যয়নপত্র"
                            onClick={() => setPrintDoc({ type: 'certificate', student: st })}
                            className="h-8 rounded border border-slate-200 px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            প্রত্যয়ন
                          </button>
                          <button
                            type="button"
                            title="আখলাকী রিপোর্ট"
                            onClick={() => setPrintDoc({ type: 'character', student: st })}
                            className="h-8 rounded border border-slate-200 px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            আখলাক
                          </button>
                          <button
                            type="button"
                            title="ভর্তি ফরম প্রিন্ট"
                            onClick={() => setPrintDoc({ type: 'admission-form', student: st })}
                            className="h-8 rounded border border-slate-200 px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            ফরম
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                aria-label="সম্পাদনা"
                                onClick={() => openEditStudent(st)}
                                className="h-8 w-8 rounded inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-emerald-800 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="মুছুন"
                                onClick={() => {
                                  onUpdateStudents(
                                    portalState.students.filter((x) => x.id !== st.id),
                                  );
                                  onNotify('শিক্ষার্থীর রেকর্ড মুছে ফেলা হয়েছে।', 'info');
                                }}
                                className="h-8 w-8 rounded inline-flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: ONLINE ADMISSIONS */}
        {tab === 'admissions' && (
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3.5">
              <div className="text-sm text-slate-700 leading-relaxed">
                পাবলিক ওয়েবসাইট থেকে অভিভাবকদের পাঠানো অনলাইন ভর্তি আবেদনসমূহ এখানে জমা হয়। অনুমোদন করলে স্বয়ংক্রিয়ভাবে রোল নম্বর, <strong>ভর্তির রসিদ</strong> ও <strong>অভিভাবকের ভর্তি SMS বার্তা</strong> তৈরি হবে।
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={openNewStudent}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>ভর্তি করতে ক্লিক করুন</span>
                </button>
              )}
            </div>

            {portalState.admissions.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                কোনো অনলাইন ভর্তি আবেদন নেই।
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {portalState.admissions.map((app) => (
                  <div
                    key={app.id}
                    className="p-4 bg-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-slate-500 tabular-nums">
                        {app.applicationNo} · {formatDateBn(app.submittedAt)} ·{' '}
                        <span
                          className={
                            app.status === 'অনুমোদিত'
                              ? 'text-emerald-800'
                              : app.status === 'বাতিল'
                                ? 'text-rose-700'
                                : 'text-amber-800'
                          }
                        >
                          {app.status}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">
                        {app.studentName} — {app.department}
                      </h3>
                      <div className="text-xs text-slate-600">
                        পিতা: {app.fatherName} · {app.residence} · {app.admissionType} · আর্থিক:{' '}
                        {app.financialStatus}
                      </div>
                      <div className="text-xs text-slate-600 tabular-nums">
                        অভিভাবক ({app.guardianRelation}): {app.guardianName} — {app.guardianPhone}
                      </div>
                      {app.previousResult && (
                        <div className="text-xs text-emerald-900">
                          পূর্ববর্তী ফলাফল: {app.previousResult}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {app.status === 'অনুমোদিত' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPrintDoc({ type: 'receipt', app })}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-800/30 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 cursor-pointer"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>ভর্তির রসিদ</span>
                          </button>
                          <a
                            href={buildSmsHref(
                              app.guardianPhone,
                              `আসসালামু আলাইকুম। ${app.studentName}-এর ভর্তি (${app.department}) সম্পন্ন হয়েছে। রসিদ: ${app.receiptNo || ''}`,
                            )}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            <MessageSquare className="h-3.5 w-3.5 text-emerald-800" />
                            <span>SMS পাঠান</span>
                          </a>
                        </>
                      )}
                      {canManage && app.status === 'অপেক্ষমান' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setApproveApp(app);
                              setApproveRoll(toBnDigits(101 + portalState.students.length));
                              setApproveFee(app.admissionFee || 1200);
                              setApproveMonthly(app.residence === 'এতিম / লিল্লাহ' ? 0 : 1200);
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white hover:bg-emerald-900 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>অনুমোদন ও ভর্তি সম্পন্ন</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateAdmissions(
                                portalState.admissions.map((a) =>
                                  a.id === app.id ? { ...a, status: 'বাতিল' } : a,
                                ),
                              );
                              onNotify('আবেদন বাতিল করা হয়েছে।', 'info');
                            }}
                            className="inline-flex h-9 items-center rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 cursor-pointer"
                          >
                            বাতিল
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PHOTO ADMISSION REGISTER */}
        {tab === 'register' && (
          <div className="p-4 sm:p-6 overflow-x-auto">
            <div className="text-center mb-4">
              <h3 className="text-lg font-bold text-slate-900">{instName}</h3>
              <p className="text-sm text-slate-600">ছবিসহ ভর্তি রেজিস্ট্রার খাতা</p>
            </div>
            <table className="a4-table w-full text-sm">
              <thead>
                <tr>
                  <th>ছবি</th>
                  <th>রোল / রেজি</th>
                  <th>শিক্ষার্থী ও পিতা-মাতা</th>
                  <th>বিভাগ / শিক্ষাবর্ষ</th>
                  <th>ধরণ ও আর্থিক অবস্থা</th>
                  <th>অভিভাবক (সম্পর্কসহ)</th>
                  <th>ঠিকানা</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st) => (
                  <tr key={st.id}>
                    <td className="text-center">
                      <div className="h-12 w-12 mx-auto rounded border border-slate-300 bg-slate-100 flex items-center justify-center overflow-hidden text-xs font-bold">
                        {st.photoUrl ? (
                          <img src={st.photoUrl} alt={st.name} className="h-full w-full object-cover" />
                        ) : (
                          st.name.slice(0, 1)
                        )}
                      </div>
                    </td>
                    <td className="tabular-nums">
                      <div>রোল: {st.rollNo}</div>
                      <div className="text-xs text-slate-500">{st.regNo || '—'}</div>
                    </td>
                    <td>
                      <div className="font-bold">{st.name}</div>
                      <div>পিতা: {st.fatherName}</div>
                      {st.motherName && <div>মাতা: {st.motherName}</div>}
                    </td>
                    <td>
                      <div>{st.department}</div>
                      <div>
                        {st.academicYear || '২০২৫'} · {st.gender || 'ছাত্র'}
                      </div>
                    </td>
                    <td>
                      <div>{st.residence}</div>
                      <div>
                        {st.admissionType || 'নতুন'} · {st.financialStatus || 'মধ্যবিত্ত'}
                      </div>
                    </td>
                    <td className="tabular-nums">
                      {st.guardianContacts?.length
                        ? st.guardianContacts.map((g, i) => (
                            <div key={i}>
                              {g.relation}: {g.phone}
                            </div>
                          ))
                        : st.guardianPhone}
                    </td>
                    <td>{st.address || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 4: SUMMARY ADMISSION STATS */}
        {tab === 'stats' && (
          <div className="p-4 sm:p-6 space-y-5 overflow-x-auto">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                শ্রেণি ও বিভাগভিত্তিক সংক্ষিপ্ত ভর্তির পরিসংখ্যান
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                মোট ভর্তি, আবাসিক, অনাবাসিক, এতিম, নতুন, পুরাতন, ছাত্র ও ছাত্রী সংখ্যা
              </p>
            </div>
            <table className="a4-table w-full text-sm text-center">
              <thead>
                <tr>
                  <th className="text-left">বিভাগ / শ্রেণি</th>
                  <th>মোট</th>
                  <th>আবাসিক</th>
                  <th>অনাবাসিক</th>
                  <th>এতিম/লিল্লাহ</th>
                  <th>নতুন</th>
                  <th>পুরাতন</th>
                  <th>ছাত্র</th>
                  <th>ছাত্রী</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {statsByClass.map((row) => (
                  <tr key={row.department}>
                    <td className="text-left font-bold">{row.department}</td>
                    <td className="font-bold">{toBnDigits(row.total)}</td>
                    <td>{toBnDigits(row.residential)}</td>
                    <td>{toBnDigits(row.nonResidential)}</td>
                    <td>{toBnDigits(row.orphan)}</td>
                    <td>{toBnDigits(row.newCount)}</td>
                    <td>{toBnDigits(row.oldCount)}</td>
                    <td>{toBnDigits(row.male)}</td>
                    <td>{toBnDigits(row.female)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="tabular-nums">
                <tr>
                  <td className="text-left">সর্বমোট</td>
                  <td>{toBnDigits(portalState.students.length)}</td>
                  <td>
                    {toBnDigits(portalState.students.filter((s) => s.residence === 'আবাসিক').length)}
                  </td>
                  <td>
                    {toBnDigits(
                      portalState.students.filter((s) => s.residence === 'অনাবাসিক').length,
                    )}
                  </td>
                  <td>
                    {toBnDigits(
                      portalState.students.filter((s) => s.residence === 'এতিম / লিল্লাহ').length,
                    )}
                  </td>
                  <td>
                    {toBnDigits(
                      portalState.students.filter((s) => s.admissionType !== 'পুরাতন').length,
                    )}
                  </td>
                  <td>
                    {toBnDigits(
                      portalState.students.filter((s) => s.admissionType === 'পুরাতন').length,
                    )}
                  </td>
                  <td>
                    {toBnDigits(portalState.students.filter((s) => s.gender !== 'ছাত্রী').length)}
                  </td>
                  <td>
                    {toBnDigits(portalState.students.filter((s) => s.gender === 'ছাত্রী').length)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* TAB 5: PHOTO KHAJIRA / ATTENDANCE SHEET */}
        {tab === 'khajira' && (
          <div className="p-4 sm:p-6 overflow-x-auto">
            <div className="text-center mb-4">
              <h3 className="text-lg font-bold text-slate-900">{instName}</h3>
              <p className="text-sm text-slate-600">
                ছবিসহ মাসিক খাজিরা ও হাজিরা খাতা ({deptFilter === 'all' ? 'সকল বিভাগ' : deptFilter})
              </p>
            </div>
            <table className="a4-table w-full text-xs">
              <thead>
                <tr>
                  <th className="w-14">ছবি</th>
                  <th className="w-14">রোল</th>
                  <th className="text-left">শিক্ষার্থীর নাম</th>
                  {Array.from({ length: 15 }, (_, i) => (
                    <th key={i} className="w-7 text-center tabular-nums">
                      {toBnDigits(i + 1)}
                    </th>
                  ))}
                  <th className="w-16">মোট</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st) => (
                  <tr key={st.id}>
                    <td className="text-center">
                      <div className="h-9 w-9 mx-auto rounded border border-slate-300 bg-slate-100 overflow-hidden flex items-center justify-center font-bold">
                        {st.photoUrl ? (
                          <img src={st.photoUrl} alt={st.name} className="h-full w-full object-cover" />
                        ) : (
                          st.name.slice(0, 1)
                        )}
                      </div>
                    </td>
                    <td className="text-center tabular-nums font-bold">{st.rollNo}</td>
                    <td className="font-semibold whitespace-nowrap">{st.name}</td>
                    {Array.from({ length: 15 }, (_, i) => (
                      <td key={i} className="h-10" />
                    ))}
                    <td />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 6: AUTO ID CARD GENERATOR */}
        {tab === 'idcards' && (
          <div className="p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2 no-print">
              <span className="text-xs font-semibold text-slate-600 mr-1">কার্ডের ডিজাইন:</span>
              {(
                [
                  { id: 'emerald', label: 'এমেরাল্ড ক্লাসিক' },
                  { id: 'gold', label: 'রয়েল গোল্ড' },
                  { id: 'minimal', label: 'মিনিমাল সাদা' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setIdTheme(t.id)}
                  className={`h-8.5 rounded-lg px-3.5 text-xs font-semibold border cursor-pointer ${
                    idTheme === t.id
                      ? 'border-emerald-800 bg-emerald-800 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 print-card-grid">
              {filteredStudents.map((st) => {
                const th = cardThemeClass[idTheme];
                return (
                  <div
                    key={st.id}
                    className={`rounded-xl border-2 ${th.border} bg-white overflow-hidden shadow-xs break-inside-avoid`}
                  >
                    <div className={`px-4 py-3 text-center ${th.header}`}>
                      <div className="text-[11px] opacity-90">শিক্ষার্থী পরিচয়পত্র</div>
                      <div className="text-sm font-bold leading-snug mt-0.5">
                        {settings.shortName || INSTITUTION.shortName}
                      </div>
                    </div>
                    <div className="p-4 flex items-center gap-4">
                      <div className="h-20 w-16 rounded-lg border border-slate-300 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center text-xl font-bold text-emerald-900">
                        {st.photoUrl ? (
                          <img src={st.photoUrl} alt={st.name} className="h-full w-full object-cover" />
                        ) : (
                          st.name.slice(0, 1)
                        )}
                      </div>
                      <div className="min-w-0 text-xs space-y-1">
                        <div className={`text-sm font-bold ${th.accent}`}>{st.name}</div>
                        <div>পিতা: {st.fatherName}</div>
                        <div>বিভাগ: {st.department}</div>
                        <div className="tabular-nums">
                          রোল: <strong>{st.rollNo}</strong> · রক্ত: {st.bloodGroup || '—'}
                        </div>
                        <div className="tabular-nums font-semibold">
                          মোবাইল: {st.guardianPhone}
                        </div>
                      </div>
                    </div>
                    <div className="border-t border-slate-200 px-4 py-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="tabular-nums">{st.regNo || st.rfidCode || st.academicYear}</span>
                      <span className="font-semibold text-slate-700">স্বাক্ষর: মুহতামিম</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 7: BOOKS / KITABS */}
        {tab === 'books' && (
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">বই / বিষয় / কিতাবের তালিকা</h3>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setBookModalOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>কিতাব যোগ করুন</span>
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 text-left">কোড</th>
                    <th className="px-4 py-3 text-left">কিতাব / বইয়ের নাম</th>
                    <th className="px-4 py-3 text-left">বিভাগ</th>
                    <th className="px-4 py-3 text-left">লেখক / প্রকাশনী</th>
                    <th className="px-4 py-3 text-left">ধরণ</th>
                    {canManage && <th className="px-4 py-3 text-right">মুছুন</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {portalState.books.map((bk) => (
                    <tr key={bk.id}>
                      <td className="px-4 py-3 tabular-nums font-semibold">{bk.code}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{bk.title}</td>
                      <td className="px-4 py-3">{bk.department}</td>
                      <td className="px-4 py-3 text-slate-600">{bk.author}</td>
                      <td className="px-4 py-3">{bk.type}</td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBooks(portalState.books.filter((b) => b.id !== bk.id))
                            }
                            className="text-slate-400 hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Student Profile Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'শিক্ষার্থীর প্রোফাইল সম্পাদনা' : 'নতুন শিক্ষার্থী ভর্তি ফরম'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={saveStudent} className="mt-4 space-y-3.5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">রোল *</label>
                  <input
                    value={stuForm.rollNo}
                    onChange={(e) => setStuForm({ ...stuForm, rollNo: e.target.value })}
                    className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">শিক্ষার্থীর নাম *</label>
                  <input
                    value={stuForm.name}
                    onChange={(e) => setStuForm({ ...stuForm, name: e.target.value })}
                    className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">পিতার নাম</label>
                  <input
                    value={stuForm.fatherName}
                    onChange={(e) => setStuForm({ ...stuForm, fatherName: e.target.value })}
                    className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">মাতার নাম</label>
                  <input
                    value={stuForm.motherName || ''}
                    onChange={(e) => setStuForm({ ...stuForm, motherName: e.target.value })}
                    className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">ছাত্র / ছাত্রী</label>
                  <select
                    value={stuForm.gender || 'ছাত্র'}
                    onChange={(e) =>
                      setStuForm({ ...stuForm, gender: e.target.value as StudentGender })
                    }
                    className="w-full h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                  >
                    <option value="ছাত্র">ছাত্র</option>
                    <option value="ছাত্রী">ছাত্রী</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">বিভাগ</label>
                  <select
                    value={stuForm.department}
                    onChange={(e) => setStuForm({ ...stuForm, department: e.target.value })}
                    className="w-full h-9.5 rounded-lg border border-slate-300 bg-white px-2.5"
                  >
                    {ACADEMIC_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">আবাসন</label>
                  <select
                    value={stuForm.residence}
                    onChange={(e) =>
                      setStuForm({ ...stuForm, residence: e.target.value as ResidenceType })
                    }
                    className="w-full h-9.5 rounded-lg border border-slate-300 bg-white px-2.5"
                  >
                    <option value="আবাসিক">আবাসিক</option>
                    <option value="অনাবাসিক">অনাবাসিক</option>
                    <option value="এতিম / লিল্লাহ">এতিম / লিল্লাহ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">নতুন / পুরাতন</label>
                  <select
                    value={stuForm.admissionType || 'নতুন'}
                    onChange={(e) =>
                      setStuForm({ ...stuForm, admissionType: e.target.value as 'নতুন' | 'পুরাতন' })
                    }
                    className="w-full h-9.5 rounded-lg border border-slate-300 bg-white px-2.5"
                  >
                    <option value="নতুন">নতুন</option>
                    <option value="পুরাতন">পুরাতন</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">আর্থিক অবস্থা</label>
                  <select
                    value={stuForm.financialStatus || 'মধ্যবিত্ত'}
                    onChange={(e) =>
                      setStuForm({
                        ...stuForm,
                        financialStatus: e.target.value as FinancialStatus,
                      })
                    }
                    className="w-full h-9.5 rounded-lg border border-slate-300 bg-white px-2.5"
                  >
                    <option value="সচ্ছল">সচ্ছল</option>
                    <option value="মধ্যবিত্ত">মধ্যবিত্ত</option>
                    <option value="গরিব">গরিব</option>
                    <option value="অসহায়">অসহায়</option>
                    <option value="এতিম">এতিম</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">শিক্ষাবর্ষ</label>
                  <input
                    value={stuForm.academicYear || '২০২৫'}
                    onChange={(e) => setStuForm({ ...stuForm, academicYear: e.target.value })}
                    className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">RFID কোড</label>
                  <input
                    value={stuForm.rfidCode || ''}
                    onChange={(e) => setStuForm({ ...stuForm, rfidCode: e.target.value })}
                    placeholder="RF-1006"
                    className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">মাসিক ফি (৳)</label>
                  <input
                    type="number"
                    min="0"
                    value={stuForm.monthlyFee}
                    onChange={(e) =>
                      setStuForm({ ...stuForm, monthlyFee: Number(e.target.value || 0) })
                    }
                    className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">রক্তের গ্রুপ</label>
                  <input
                    value={stuForm.bloodGroup || ''}
                    onChange={(e) => setStuForm({ ...stuForm, bloodGroup: e.target.value })}
                    placeholder="O+"
                    className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                  />
                </div>
              </div>

              {/* Guardian Contacts with Relationships */}
              <div className="rounded-lg border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    অভিভাবকের মোবাইল নম্বর (সম্পর্কসহ)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setStuForm((p) => ({
                        ...p,
                        guardianContacts: [
                          ...(p.guardianContacts || []),
                          { relation: 'মাতা', name: '', phone: '' },
                        ],
                      }))
                    }
                    className="text-xs font-semibold text-emerald-800 cursor-pointer"
                  >
                    + আরও নম্বর
                  </button>
                </div>
                {(stuForm.guardianContacts || []).map((gc, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={gc.relation}
                      onChange={(e) =>
                        updateGuardianRow(idx, {
                          relation: e.target.value as GuardianContact['relation'],
                        })
                      }
                      className="h-9 rounded border border-slate-300 bg-white px-2 text-xs"
                    >
                      <option value="পিতা">পিতা</option>
                      <option value="মাতা">মাতা</option>
                      <option value="চাচা">চাচা</option>
                      <option value="মামা">মামা</option>
                      <option value="বড় ভাই">বড় ভাই</option>
                      <option value="দাদা">দাদা</option>
                      <option value="অভিভাবক">অভিভাবক</option>
                    </select>
                    <input
                      placeholder="নাম"
                      value={gc.name}
                      onChange={(e) => updateGuardianRow(idx, { name: e.target.value })}
                      className="h-9 rounded border border-slate-300 px-2.5 text-xs"
                    />
                    <input
                      placeholder="মোবাইল নম্বর"
                      value={gc.phone}
                      onChange={(e) => updateGuardianRow(idx, { phone: e.target.value })}
                      className="h-9 rounded border border-slate-300 px-2.5 text-xs tabular-nums"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">আখলাকী মান</label>
                  <select
                    value={stuForm.akhlaqRating || 'ভালো'}
                    onChange={(e) =>
                      setStuForm({
                        ...stuForm,
                        akhlaqRating: e.target.value as StudentRecord['akhlaqRating'],
                      })
                    }
                    className="w-full h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                  >
                    <option value="উত্তম">উত্তম</option>
                    <option value="ভালো">ভালো</option>
                    <option value="সন্তোষজনক">সন্তোষজনক</option>
                    <option value="মনোযোগ প্রয়োজন">মনোযোগ প্রয়োজন</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">পূর্ববর্তী ফলাফল</label>
                  <input
                    value={stuForm.previousResult || ''}
                    onChange={(e) => setStuForm({ ...stuForm, previousResult: e.target.value })}
                    className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">শিক্ষা প্রগ্রেস নোট</label>
                  <input
                    value={stuForm.academicProgress || ''}
                    onChange={(e) => setStuForm({ ...stuForm, academicProgress: e.target.value })}
                    className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">আখলাকী মন্তব্য</label>
                  <input
                    value={stuForm.conductNote || ''}
                    onChange={(e) => setStuForm({ ...stuForm, conductNote: e.target.value })}
                    className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-dashed border-emerald-700/50 bg-emerald-50/60 px-3.5 text-xs font-semibold text-emerald-900 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{stuForm.photoUrl ? 'ছবি পরিবর্তন করুন' : 'ছবি আপলোড'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                </label>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    className="h-10 rounded-lg bg-emerald-800 px-5 text-sm font-semibold text-white cursor-pointer"
                  >
                    সংরক্ষণ করুন
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approve Online Admission Modal */}
      {approveApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleConfirmApproveAdmission}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">ভর্তি অনুমোদন ও রসিদ তৈরি</h3>
            <p className="text-xs text-slate-600">
              শিক্ষার্থী: <strong>{approveApp.studentName}</strong> ({approveApp.department})
            </p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-semibold mb-1">নির্ধারিত রোল নম্বর</label>
                <input
                  value={approveRoll}
                  onChange={(e) => setApproveRoll(e.target.value)}
                  className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">ভর্তি ফি (৳)</label>
                <input
                  type="number"
                  min="0"
                  value={approveFee}
                  onChange={(e) => setApproveFee(Number(e.target.value || 0))}
                  className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">মাসিক নির্ধারিত বেতন (৳)</label>
              <input
                type="number"
                min="0"
                value={approveMonthly}
                onChange={(e) => setApproveMonthly(Number(e.target.value || 0))}
                className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setApproveApp(null)}
                className="h-9.5 rounded-lg border border-slate-300 px-4 text-xs font-semibold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="h-9.5 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white cursor-pointer"
              >
                অনুমোদন, রসিদ ও SMS তৈরি
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Book Modal */}
      {bookModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddBook}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-3.5 text-sm"
          >
            <h3 className="text-base font-bold text-slate-900">নতুন কিতাব / বই যুক্ত করুন</h3>
            <input
              placeholder="কিতাব / বইয়ের নাম *"
              value={bookForm.title}
              onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
              className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="কোড (যেমন KT-304)"
                value={bookForm.code}
                onChange={(e) => setBookForm({ ...bookForm, code: e.target.value })}
                className="h-9.5 rounded-lg border border-slate-300 px-3"
              />
              <select
                value={bookForm.department}
                onChange={(e) => setBookForm({ ...bookForm, department: e.target.value })}
                className="h-9.5 rounded-lg border border-slate-300 bg-white px-2"
              >
                {ACADEMIC_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <input
              placeholder="লেখক / প্রকাশনী"
              value={bookForm.author}
              onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
              className="w-full h-9.5 rounded-lg border border-slate-300 px-3"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBookModalOpen(false)}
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
          </form>
        </div>
      )}

      {/* Printable Formal Document Modal (Certificate, Character Report, Admission Form, Receipt) */}
      {printDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 sm:p-8 shadow-2xl space-y-5 editorial-bn">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <h3 className="text-base font-bold text-slate-900">প্রিন্ট প্রিভিউ (কালপুরুষ ফন্ট)</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>প্রিন্ট</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintDoc(null)}
                  className="h-9 w-9 rounded-lg border border-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="border border-slate-300 p-6 sm:p-8 space-y-5 text-[15px] leading-relaxed text-slate-900">
              <div className="text-center border-b-2 border-emerald-900 pb-3">
                <div className="bismillah-line text-base text-emerald-900">
                  بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ
                </div>
                <h2 className="text-xl font-bold text-emerald-950 mt-1">{instName}</h2>
                <div className="text-sm text-slate-700">
                  {instAddress} · মোবাইল: {instMobile}
                </div>
              </div>

              {printDoc.type === 'certificate' && (
                <div className="space-y-4">
                  <div className="text-center text-lg font-bold underline underline-offset-4">
                    প্রত্যয়নপত্র
                  </div>
                  <p>
                    এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, <strong>{printDoc.student.name}</strong>, পিতা:{' '}
                    <strong>{printDoc.student.fatherName}</strong>, মাতা:{' '}
                    <strong>{printDoc.student.motherName || '—'}</strong>, অত্র প্রতিষ্ঠানের{' '}
                    <strong>{printDoc.student.department}</strong> বিভাগের{' '}
                    <strong>{printDoc.student.academicYear || '২০২৫'}</strong> শিক্ষাবর্ষের একজন নিয়মিত{' '}
                    {printDoc.student.gender || 'ছাত্র'} (রোল নং:{' '}
                    <strong className="tabular-nums">{printDoc.student.rollNo}</strong>)।
                  </p>
                  <p>
                    তার আখলাকী ও চারিত্রিক মান: <strong>{printDoc.student.akhlaqRating || 'ভালো'}</strong>। আমরা তার সার্বিক উজ্জ্বল ভবিষ্যৎ ও দ্বীনি উন্নতি কামনা করি।
                  </p>
                </div>
              )}

              {printDoc.type === 'character' && (
                <div className="space-y-4">
                  <div className="text-center text-lg font-bold underline underline-offset-4">
                    আখলাকী ও চারিত্রিক মূল্যায়ন রিপোর্ট
                  </div>
                  <table className="a4-table w-full text-sm">
                    <tbody>
                      <tr>
                        <th className="text-left w-44">শিক্ষার্থীর নাম</th>
                        <td>{printDoc.student.name}</td>
                      </tr>
                      <tr>
                        <th className="text-left">বিভাগ ও রোল</th>
                        <td>
                          {printDoc.student.department} · রোল: {printDoc.student.rollNo}
                        </td>
                      </tr>
                      <tr>
                        <th className="text-left">আখলাকী মান</th>
                        <td>{printDoc.student.akhlaqRating || 'ভালো'}</td>
                      </tr>
                      <tr>
                        <th className="text-left">শিক্ষাগত অগ্রগতি</th>
                        <td>{printDoc.student.academicProgress || 'সন্তোষজনক'}</td>
                      </tr>
                      <tr>
                        <th className="text-left">উস্তাদের মন্তব্য</th>
                        <td>{printDoc.student.conductNote || 'ভালো ও শৃঙ্খলাপরায়ণ।'}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {printDoc.type === 'admission-form' && (
                <div className="space-y-4">
                  <div className="text-center text-lg font-bold underline underline-offset-4">
                    ভর্তি ফরম
                  </div>
                  <table className="a4-table w-full text-sm">
                    <tbody>
                      <tr>
                        <th className="text-left w-44">নাম ও রোল</th>
                        <td>
                          {printDoc.student.name} (রোল: {printDoc.student.rollNo})
                        </td>
                      </tr>
                      <tr>
                        <th className="text-left">পিতা / মাতা</th>
                        <td>
                          {printDoc.student.fatherName} / {printDoc.student.motherName || '—'}
                        </td>
                      </tr>
                      <tr>
                        <th className="text-left">ভর্তির ধরণ</th>
                        <td>
                          {printDoc.student.residence} · {printDoc.student.admissionType || 'নতুন'} ·{' '}
                          {printDoc.student.financialStatus || 'মধ্যবিত্ত'}
                        </td>
                      </tr>
                      <tr>
                        <th className="text-left">পূর্ববর্তী পরীক্ষার ফলাফল</th>
                        <td>{printDoc.student.previousResult || 'প্রযোজ্য নয় (নতুন শিক্ষার্থী)'}</td>
                      </tr>
                      <tr>
                        <th className="text-left">অভিভাবকের মোবাইল</th>
                        <td>{printDoc.student.guardianPhone}</td>
                      </tr>
                      <tr>
                        <th className="text-left">ঠিকানা</th>
                        <td>{printDoc.student.address || '—'}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {printDoc.type === 'receipt' && (
                <div className="space-y-4">
                  <div className="text-center text-lg font-bold underline underline-offset-4">
                    ভর্তির রসিদ
                  </div>
                  <table className="a4-table w-full text-sm">
                    <tbody>
                      <tr>
                        <th className="text-left w-44">রসিদ নং / তারিখ</th>
                        <td className="tabular-nums">
                          {printDoc.app.receiptNo} · {formatDateBn(printDoc.app.approvedAt || todayIso())}
                        </td>
                      </tr>
                      <tr>
                        <th className="text-left">শিক্ষার্থীর নাম</th>
                        <td>{printDoc.app.studentName}</td>
                      </tr>
                      <tr>
                        <th className="text-left">বিভাগ ও ধরণ</th>
                        <td>
                          {printDoc.app.department} · {printDoc.app.residence}
                        </td>
                      </tr>
                      <tr>
                        <th className="text-left">অভিভাবকের মোবাইল</th>
                        <td className="tabular-nums">
                          {printDoc.app.guardianName} ({printDoc.app.guardianRelation}) —{' '}
                          {printDoc.app.guardianPhone}
                        </td>
                      </tr>
                      <tr>
                        <th className="text-left">পরিশোধিত ভর্তি ফি</th>
                        <td className="font-bold text-emerald-900 tabular-nums">
                          {formatTaka(printDoc.app.admissionFee || 0)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              <div className="pt-10 flex items-center justify-between text-sm">
                <div className="border-t border-slate-400 pt-1 px-3">তারিখ: {formatDateBn(todayIso())}</div>
                <div className="border-t border-slate-400 pt-1 px-3">স্বাক্ষর: মুহতামিম</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
