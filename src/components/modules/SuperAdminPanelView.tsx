import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  Clock,
  CloudUpload,
  Database,
  DatabaseBackup,
  Download,
  History,
  ImagePlus,
  KeyRound,
  Lock,
  Megaphone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import type {
  AuditLogRecord,
  ConstructionRecord,
  ExpenseRecord,
  IncomeRecord,
  InstitutionSettings,
  MonthlyRecord,
  PrintOptions,
  UserPermissions,
  UserProfile,
  UserRole,
} from '../../types/accounting';
import { formatDateBn, formatTaka, formatTimeBn, toBnDigits } from '../../utils/bengali';
import {
  DEFAULT_VIEWER_PERMISSIONS,
  FULL_PERMISSIONS,
  PERMISSION_LABELS_BN,
  ROLE_DESCRIPTIONS_BN,
  ROLE_LABELS_BN,
  getDefaultPermissionsForRole,
} from '../../utils/permissions';
import { PrintOptionsBar } from '../print/PrintOptionsBar';
import { PageHeader } from '../ui/PageHeader';
import { PaginationBar } from '../ui/PaginationBar';

type ControlTab = 'overview' | 'users' | 'activity' | 'audit' | 'backup' | 'settings';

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

const PERMISSION_GROUPS: {
  title: string;
  keys: (keyof UserPermissions)[];
}[] = [
  {
    title: 'আয় নিয়ন্ত্রণ',
    keys: ['can_create_income', 'can_edit_income', 'can_delete_income'],
  },
  {
    title: 'ব্যয় নিয়ন্ত্রণ',
    keys: ['can_create_expense', 'can_edit_expense', 'can_delete_expense'],
  },
  {
    title: 'তহবিল ও খাত',
    keys: ['can_manage_monthly', 'can_manage_construction', 'can_manage_categories'],
  },
  {
    title: 'রিপোর্ট ও ব্যাকআপ',
    keys: ['can_view_reports', 'can_export_backup', 'can_restore_backup'],
  },
];

interface SuperAdminPanelViewProps {
  currentProfile: UserProfile;
  profiles: UserProfile[];
  auditLogs: AuditLogRecord[];
  incomeData: IncomeRecord[];
  expenseData: ExpenseRecord[];
  monthlyData: MonthlyRecord[];
  constructionData: ConstructionRecord[];
  incomeSectors: string[];
  expenseSectors: string[];
  constructionSectors: string[];
  settings: InstitutionSettings;
  printOptions: PrintOptions;
  isSupabaseMode: boolean;
  isOnline: boolean;
  offlineQueueCount: number;
  adminApiAvailable: boolean;
  loading: boolean;
  submitting: boolean;
  migrating: boolean;
  localMigrationCounts: {
    income: number;
    expense: number;
    monthly: number;
    construction: number;
  };
  onRefresh: () => void;
  onCreateUser: (payload: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    role: UserRole;
    permissions: UserPermissions;
  }) => Promise<{ ok: boolean; message: string }>;
  onApproveUser: (userId: string) => Promise<void>;
  onUpdateRole: (userId: string, role: UserRole) => Promise<void>;
  onUpdatePermissions: (userId: string, permissions: UserPermissions) => Promise<void>;
  onToggleActive: (userId: string, nextActive: boolean) => Promise<void>;
  onResetPassword: (userId: string, nextPassword: string) => Promise<{ ok: boolean; message: string }>;
  onDeleteUser: (userId: string) => void;
  onSaveSettings: (next: InstitutionSettings) => Promise<void> | void;
  onPrintOptionsChange: (next: PrintOptions) => void;
  onMigrateLocalToCloud: () => void;
  onExportFullBackup: () => void;
  onImportFullBackup: (file: File) => void;
  onExportConstructionBackup: () => void;
  onImportConstructionBackup: (file: File) => void;
  onLoadDemo: () => void;
  onResetGeneral: () => void;
  onOpenMigration?: () => void;
}

async function resizeImageToDataUrl(file: File, maxDim = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ছবি পড়া যায়নি।'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('সঠিক ইমেজ ফাইল নির্বাচন করুন।'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png', 0.92));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function SuperAdminPanelView({
  currentProfile,
  profiles,
  auditLogs,
  incomeData,
  expenseData,
  monthlyData,
  constructionData,
  incomeSectors,
  expenseSectors,
  constructionSectors,
  settings,
  printOptions,
  isSupabaseMode,
  isOnline,
  offlineQueueCount,
  adminApiAvailable,
  loading,
  submitting,
  migrating,
  localMigrationCounts,
  onRefresh,
  onCreateUser,
  onApproveUser,
  onUpdateRole,
  onUpdatePermissions,
  onToggleActive,
  onResetPassword,
  onDeleteUser,
  onSaveSettings,
  onPrintOptionsChange,
  onMigrateLocalToCloud,
  onExportFullBackup,
  onImportFullBackup,
  onExportConstructionBackup,
  onImportConstructionBackup,
  onLoadDemo,
  onResetGeneral,
  onOpenMigration,
}: SuperAdminPanelViewProps) {
  const [activeTab, setActiveTab] = useState<ControlTab>('overview');

  // Create user state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('accountant');
  const [password, setPassword] = useState('');
  const [newPerms, setNewPerms] = useState<UserPermissions>(() =>
    getDefaultPermissionsForRole('accountant'),
  );
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // User row editors
  const [permEditorId, setPermEditorId] = useState<string | null>(null);
  const [draftPerms, setDraftPerms] = useState<UserPermissions>(() =>
    getDefaultPermissionsForRole('accountant'),
  );
  const [passUserId, setPassUserId] = useState<string | null>(null);
  const [newPassVal, setNewPassVal] = useState('');

  // Activity & Audit Filters
  const [selectedActorEmail, setSelectedActorEmail] = useState<string>('all');
  const [auditTableFilter, setAuditTableFilter] = useState('all');
  const [auditActionFilter, setAuditActionFilter] = useState('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPageSize, setAuditPageSize] = useState(15);

  // Settings & Logo state
  const [instName, setInstName] = useState(settings.institutionName || INSTITUTION.name);
  const [shortName, setShortName] = useState(settings.shortName || INSTITUTION.shortName);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl || INSTITUTION.logo);
  const [address, setAddress] = useState(settings.address || INSTITUTION.address);
  const [mobile, setMobile] = useState(settings.mobile || INSTITUTION.mobile);
  const [office, setOffice] = useState(settings.office || INSTITUTION.office);
  const [notice, setNotice] = useState(settings.notice || '');
  const [logoUploadError, setLogoUploadError] = useState('');

  const logoInputRef = useRef<HTMLInputElement>(null);
  const fullRestoreRef = useRef<HTMLInputElement>(null);
  const conRestoreRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInstName(settings.institutionName || INSTITUTION.name);
    setShortName(settings.shortName || INSTITUTION.shortName);
    setLogoUrl(settings.logoUrl || INSTITUTION.logo);
    setAddress(settings.address || INSTITUTION.address);
    setMobile(settings.mobile || INSTITUTION.mobile);
    setOffice(settings.office || INSTITUTION.office);
    setNotice(settings.notice || '');
  }, [settings]);

  // Financial & DB metrics
  const dbMetrics = useMemo(() => {
    const totalIncome =
      incomeData.reduce((s, r) => s + Number(r.amount || 0), 0) +
      monthlyData
        .filter((r) => r.type === 'income')
        .reduce((s, r) => s + Number(r.amount || 0), 0);
    const totalExpense =
      expenseData.reduce((s, r) => s + Number(r.amount || 0), 0) +
      monthlyData
        .filter((r) => r.type === 'expense')
        .reduce((s, r) => s + Number(r.amount || 0), 0);
    const conIncome = constructionData
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const conExpense = constructionData
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + Number(r.amount || 0), 0);

    const activeUsers = profiles.filter((p) => p.isApproved && p.isActive).length;
    const pendingUsers = profiles.filter((p) => !p.isApproved).length;
    const totalRecords =
      incomeData.length +
      expenseData.length +
      monthlyData.length +
      constructionData.length +
      incomeSectors.length +
      expenseSectors.length +
      constructionSectors.length +
      profiles.length +
      auditLogs.length +
      1;

    return {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      conBalance: conIncome - conExpense,
      activeUsers,
      pendingUsers,
      totalRecords,
    };
  }, [
    incomeData,
    expenseData,
    monthlyData,
    constructionData,
    incomeSectors,
    expenseSectors,
    constructionSectors,
    profiles,
    auditLogs,
  ]);

  // Per-user activity stats computed from audit logs
  const userActivityStats = useMemo(() => {
    const map = new Map<
      string,
      {
        email: string;
        fullName: string;
        role: UserRole | string;
        inserts: number;
        updates: number;
        deletes: number;
        total: number;
        lastAt: string;
      }
    >();

    profiles.forEach((p) => {
      map.set(p.email.toLowerCase(), {
        email: p.email,
        fullName: p.fullName,
        role: p.role,
        inserts: 0,
        updates: 0,
        deletes: 0,
        total: 0,
        lastAt: '',
      });
    });

    auditLogs.forEach((log) => {
      const key = (log.actorEmail || 'সিস্টেম').toLowerCase();
      const existing = map.get(key) || {
        email: log.actorEmail || 'সিস্টেম',
        fullName: log.actorEmail || 'সিস্টেম',
        role: log.actorRole || '',
        inserts: 0,
        updates: 0,
        deletes: 0,
        total: 0,
        lastAt: '',
      };
      if (log.action === 'INSERT') existing.inserts += 1;
      else if (log.action === 'UPDATE') existing.updates += 1;
      else if (log.action === 'DELETE') existing.deletes += 1;
      existing.total += 1;
      if (!existing.lastAt || log.createdAt > existing.lastAt) {
        existing.lastAt = log.createdAt;
      }
      map.set(key, existing);
    });

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [profiles, auditLogs]);

  const filteredActivityLogs = useMemo(() => {
    if (selectedActorEmail === 'all') return auditLogs.slice(0, 60);
    return auditLogs
      .filter((l) => (l.actorEmail || 'সিস্টেম').toLowerCase() === selectedActorEmail.toLowerCase())
      .slice(0, 60);
  }, [auditLogs, selectedActorEmail]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (auditTableFilter !== 'all' && l.tableName !== auditTableFilter) return false;
      if (auditActionFilter !== 'all' && l.action !== auditActionFilter) return false;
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
  }, [auditLogs, auditTableFilter, auditActionFilter, auditSearch]);

  useEffect(() => {
    setAuditPage(1);
  }, [auditTableFilter, auditActionFilter, auditSearch]);

  const pagedAuditLogs = useMemo(() => {
    const start = (auditPage - 1) * auditPageSize;
    return filteredAuditLogs.slice(start, start + auditPageSize);
  }, [filteredAuditLogs, auditPage, auditPageSize]);

  const handleRoleSelectOnCreate = (nextRole: UserRole) => {
    setRole(nextRole);
    setNewPerms(getDefaultPermissionsForRole(nextRole));
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!fullName.trim()) {
      return setFeedback({ ok: false, text: 'ব্যবহারকারীর পূর্ণ নাম লিখুন।' });
    }
    if (!email.trim() || (isSupabaseMode && !email.includes('@'))) {
      return setFeedback({
        ok: false,
        text: isSupabaseMode
          ? 'সঠিক ইমেইল ঠিকানা লিখুন।'
          : 'ইউজারনেম বা ইমেইল ঠিকানা লিখুন।',
      });
    }
    if (password.trim().length < (isSupabaseMode ? 6 : 4)) {
      return setFeedback({
        ok: false,
        text: isSupabaseMode
          ? 'কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।'
          : 'কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।',
      });
    }

    setCreating(true);
    const res = await onCreateUser({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      role,
      password: password.trim(),
      permissions:
        role === 'super_admin'
          ? { ...FULL_PERMISSIONS }
          : role === 'viewer'
            ? { ...DEFAULT_VIEWER_PERMISSIONS, can_view_reports: newPerms.can_view_reports }
            : newPerms,
    });
    setCreating(false);

    if (res.ok) {
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setRole('accountant');
      setNewPerms(getDefaultPermissionsForRole('accountant'));
    }
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleLogoFileChange = async (file: File) => {
    setLogoUploadError('');
    try {
      const dataUrl = await resizeImageToDataUrl(file, 240);
      setLogoUrl(dataUrl);
    } catch (err) {
      setLogoUploadError(err instanceof Error ? err.message : 'লোগো আপলোড করা যায়নি।');
    }
  };

  const handleSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    await onSaveSettings({
      ...settings,
      institutionName: instName.trim() || INSTITUTION.name,
      shortName: shortName.trim() || INSTITUTION.shortName,
      logoUrl: logoUrl.trim() || INSTITUTION.logo,
      address: address.trim() || INSTITUTION.address,
      mobile: mobile.trim() || INSTITUTION.mobile,
      office: office.trim() || INSTITUTION.office,
      notice: notice.trim(),
    });
  };

  const pendingUsers = profiles.filter((p) => !p.isApproved);
  const localTotal =
    localMigrationCounts.income +
    localMigrationCounts.expense +
    localMigrationCounts.monthly +
    localMigrationCounts.construction;

  const tabs: { id: ControlTab; label: string; icon: typeof Database }[] = [
    { id: 'overview', label: 'ওভারভিউ ও ডেটাবেজ', icon: Database },
    { id: 'users', label: 'ব্যবহারকারী ও অনুমতি', icon: Users },
    { id: 'activity', label: 'ব্যবহারকারীর কার্যক্রম', icon: Activity },
    { id: 'audit', label: 'অডিট লগ', icon: History },
    { id: 'backup', label: 'ব্যাকআপ ও রিস্টোর', icon: DatabaseBackup },
    { id: 'settings', label: 'প্রতিষ্ঠান, লোগো ও সেটিংস', icon: Building2 },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'প্রশাসন ও সিস্টেম', 'সুপার অ্যাডমিন কন্ট্রোল প্যানেল']}
        title="সুপার অ্যাডমিন কন্ট্রোল প্যানেল"
        subtitle={`সর্বোচ্চ সিস্টেম নিয়ন্ত্রণ কেন্দ্র · লগইনকৃত সুপার অ্যাডমিন: ${currentProfile.fullName}`}
        actions={
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>তথ্য রিফ্রেশ</span>
          </button>
        }
      />

      {/* Control Panel Tab Navigation */}
      <div className="rounded-xl border border-slate-200 bg-white p-1.5 flex flex-wrap gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 min-h-[40px] py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
              <span>{tab.label}</span>
              {tab.id === 'users' && pendingUsers.length > 0 && (
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    isActive ? 'bg-amber-400 text-slate-950' : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {toBnDigits(pendingUsers.length)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: OVERVIEW & DATABASE STATUS                                     */}
      {/* ===================================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Top KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">মোট ডেটাবেজ রেকর্ড</div>
              <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {toBnDigits(dbMetrics.totalRecords)} টি
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                ১০ টি মূল টেবিলে সংরক্ষিত
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">সক্রিয় ব্যবহারকারী</div>
              <div className="mt-1 text-2xl font-bold text-blue-700 tabular-nums">
                {toBnDigits(dbMetrics.activeUsers)} জন
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                মোট নিবন্ধিত: {toBnDigits(profiles.length)} · অপেক্ষমাণ: {toBnDigits(dbMetrics.pendingUsers)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">সাধারণ তহবিল স্থিতি</div>
              <div className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
                {formatTaka(dbMetrics.netBalance)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                আয়: {formatTaka(dbMetrics.totalIncome)} · ব্যয়: {formatTaka(dbMetrics.totalExpense)}
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
              <div className="text-xs font-medium text-amber-900">নির্মাণ তহবিল স্থিতি</div>
              <div className="mt-1 text-2xl font-bold text-amber-900 tabular-nums">
                {formatTaka(dbMetrics.conBalance)}
              </div>
              <div className="mt-1 text-[11px] text-amber-800 tabular-nums">
                নির্মাণ এন্ট্রি: {toBnDigits(constructionData.length)} টি
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Database Tables Status Matrix */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database className="h-4.5 w-4.5 text-blue-700" />
                  <h2 className="text-sm font-bold text-slate-900">ডেটাবেজ টেবিলসমূহের অবস্থা</h2>
                </div>
                <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5">
                  {isSupabaseMode ? 'PostgreSQL + RLS সক্রিয়' : 'লোকাল স্টোরেজ মোড'}
                </span>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-2.5 text-left">টেবিল / বিভাগ</th>
                    <th className="px-4 py-2.5 text-right">মোট রেকর্ড</th>
                    <th className="px-4 py-2.5 text-right">নিরাপত্তা নীতি</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {[
                    { name: 'আয়ের হিসাব (income_records)', count: incomeData.length, rls: 'অনুমতি ভিত্তিক' },
                    { name: 'ব্যয়ের হিসাব (expense_records)', count: expenseData.length, rls: 'অনুমতি ভিত্তিক' },
                    { name: 'মাসিক হিসাব (monthly_accounts)', count: monthlyData.length, rls: 'অনুমতি ভিত্তিক' },
                    { name: 'নির্মাণ হিসাব (construction_records)', count: constructionData.length, rls: 'অনুমতি ভিত্তিক' },
                    {
                      name: 'আয়-ব্যয় ও নির্মাণ খাত (৩টি টেবিল)',
                      count:
                        incomeSectors.length + expenseSectors.length + constructionSectors.length,
                      rls: 'খাত ব্যবস্থাপনা',
                    },
                    { name: 'ব্যবহারকারী প্রোফাইল (user_profiles)', count: profiles.length, rls: 'শুধু Super Admin' },
                    { name: 'অডিট লগ (audit_logs)', count: auditLogs.length, rls: 'অপরিবর্তনীয়' },
                    { name: 'প্রতিষ্ঠান সেটিংস (app_settings)', count: 1, rls: 'শুধু Super Admin' },
                  ].map((row) => (
                    <tr key={row.name} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5 font-medium text-slate-800">{row.name}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900 tabular-nums">
                        {toBnDigits(row.count)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs font-medium text-slate-600">
                        {row.rls}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Security & Synchronization Posture */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-700" />
                <h2 className="text-sm font-bold text-slate-900">নিরাপত্তা ও সিস্টেম অবস্থান</h2>
              </div>

              <div className="space-y-2.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-600">ডেটাবেজ ও সিঙ্ক অবস্থা</span>
                  <span className={`font-bold ${isOnline ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {isSupabaseMode
                      ? isOnline
                        ? 'Supabase ক্লাউড সংযুক্ত (Realtime)'
                        : 'অফলাইন (সিঙ্ক অপেক্ষমাণ)'
                      : 'লোকাল ব্রাউজার মোড'}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-600">অফলাইন অপেক্ষমাণ কিউ</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {toBnDigits(offlineQueueCount)} টি
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-600">পাবলিক সাইন-আপ</span>
                  <span className="font-bold text-emerald-700">সম্পূর্ণ বন্ধ (নিরাপদ)</span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-600">Admin API (নতুন ইউজার তৈরি)</span>
                  <span
                    className={`font-bold ${
                      !isSupabaseMode || adminApiAvailable ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {!isSupabaseMode
                      ? 'লোকাল অ্যাকাউন্ট সক্রিয়'
                      : adminApiAvailable
                        ? 'সার্ভারে সক্রিয়'
                        : 'Service Role Key প্রয়োজন'}
                  </span>
                </div>
                <div className="flex items-center justify-between pb-1">
                  <span className="text-slate-600">সর্বশেষ অডিট ইভেন্ট</span>
                  <span className="font-medium text-slate-800 tabular-nums">
                    {auditLogs[0]?.createdAt
                      ? `${formatDateBn(auditLogs[0].createdAt.slice(0, 10))} ${formatTimeBn(
                          new Date(auditLogs[0].createdAt),
                        )}`
                      : 'কোনো লগ নেই'}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3.5 text-xs text-slate-700 leading-relaxed">
                <strong className="text-blue-950">Browser DevTools সুরক্ষা:</strong> PostgreSQL RLS ও{' '}
                <code className="font-mono text-[11px]">guard_user_profile_security()</code> ট্রিগার
                থাকায় কোনো Admin, Accountant বা Viewer ব্রাউজার কনসোল ব্যবহার করে নিজের Role বা
                অনুমতি পরিবর্তন করতে পারবে না।
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: USERS, ROLES & GRANULAR PERMISSIONS MATRIX                     */}
      {/* ===================================================================== */}
      {activeTab === 'users' && (
        <div className="space-y-5">
          {pendingUsers.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
                <Clock className="h-4.5 w-4.5 text-amber-700" />
                <span>অনুমোদনের অপেক্ষায় ({toBnDigits(pendingUsers.length)} জন)</span>
              </div>
              <div className="space-y-2">
                {pendingUsers.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-lg border border-amber-200 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{u.fullName}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApproveUser(u.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>অনুমোদন দিন</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Create New User Card */}
          <form
            onSubmit={handleCreateUserSubmit}
            className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
          >
            <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">নতুন ব্যবহারকারী তৈরি করুন</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Role নির্বাচন করলে স্বয়ংক্রিয়ভাবে মানানসই অনুমতি সেট হবে — চাইলে নিচে থেকে কাস্টমাইজ করুন
                </p>
              </div>
              {isSupabaseMode && !adminApiAvailable && (
                <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1">
                  সার্ভারে SUPABASE_SERVICE_ROLE_KEY সেট করলে সরাসরি Auth ইউজার তৈরি হবে
                </span>
              )}
            </div>

            {feedback && (
              <div
                className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${
                  feedback.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">পূর্ণ নাম</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="যেমন: মাওলানা আব্দুল্লাহ"
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isSupabaseMode ? 'ইমেইল ঠিকানা' : 'ইউজারনেম / ইমেইল'}
                </label>
                <input
                  type={isSupabaseMode ? 'email' : 'text'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={isSupabaseMode ? 'user@madrasah.org' : 'accountant1'}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  দায়িত্ব / ভূমিকা (Role)
                </label>
                <select
                  value={role}
                  onChange={(e) => handleRoleSelectOnCreate(e.target.value as UserRole)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="accountant">হিসাবরক্ষক (Accountant)</option>
                  <option value="admin">অ্যাডমিন (Admin)</option>
                  <option value="viewer">ভিউয়ার (শুধু দেখবে)</option>
                  <option value="super_admin">সুপার অ্যাডমিন (Super Admin)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  মোবাইল (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="০১৭..."
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  পাসওয়ার্ড ({isSupabaseMode ? '৬+' : '৪+'} অক্ষর)
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="নতুন পাসওয়ার্ড"
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    {ROLE_LABELS_BN[role]} — অনুমতি নির্ধারণ
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {ROLE_DESCRIPTIONS_BN[role]}
                  </div>
                </div>
              </div>

              {role === 'super_admin' ? (
                <div className="text-xs font-medium text-emerald-800">
                  সুপার অ্যাডমিন স্বয়ংক্রিয়ভাবে সিস্টেমের সকল ১২টি অনুমতি ও পূর্ণ নিয়ন্ত্রণ পাবেন।
                </div>
              ) : role === 'viewer' ? (
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPerms.can_view_reports}
                    onChange={(e) =>
                      setNewPerms((prev) => ({ ...prev, can_view_reports: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>{PERMISSION_LABELS_BN.can_view_reports}</span>
                </label>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {PERMISSION_GROUPS.map((grp) => (
                    <div key={grp.title} className="space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-500 border-b border-slate-200 pb-1">
                        {grp.title}
                      </div>
                      {grp.keys.map((key) => (
                        <label
                          key={key}
                          className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={newPerms[key]}
                            onChange={(e) =>
                              setNewPerms((prev) => ({ ...prev, [key]: e.target.checked }))
                            }
                            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                          />
                          <span>{PERMISSION_LABELS_BN[key]}</span>
                        </label>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creating}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>{creating ? 'তৈরি হচ্ছে...' : 'ব্যবহারকারী তৈরি করুন'}</span>
              </button>
            </div>
          </form>

          {/* Users & Permissions Matrix Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  নিবন্ধিত ব্যবহারকারী ও অনুমতি নিয়ন্ত্রণ ({toBnDigits(profiles.length)} জন)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Admin ও Accountant-এর প্রতিটি কাজ এখান থেকেই নিয়ন্ত্রণ করুন (ডেটাবেজ RLS দ্বারা সুরক্ষিত)
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 text-left">ব্যবহারকারী</th>
                    <th className="px-4 py-3 text-left">ভূমিকা (Role)</th>
                    <th className="px-4 py-3 text-center">অবস্থা</th>
                    <th className="px-4 py-3 text-left">প্রদত্ত অনুমতি সারসংক্ষেপ</th>
                    <th className="px-4 py-3 text-center">নিয়ন্ত্রণ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {profiles.map((u) => {
                    const isSelf = u.id === currentProfile.id;
                    const isEditingPerms = permEditorId === u.id;
                    const isEditingPass = passUserId === u.id;
                    const grantedCount =
                      u.role === 'super_admin'
                        ? 12
                        : u.role === 'viewer'
                          ? u.permissions.can_view_reports
                            ? 1
                            : 0
                          : (Object.keys(u.permissions) as (keyof UserPermissions)[]).filter(
                              (k) => u.permissions[k],
                            ).length;

                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70 align-top">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-50 text-xs font-bold text-blue-800">
                              {(u.fullName || 'U').slice(0, 1)}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900 flex items-center gap-2">
                                <span>{u.fullName}</span>
                                {isSelf && (
                                  <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    আপনি
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500">{u.email}</div>
                              {u.phone && (
                                <div className="text-[11px] text-slate-400 tabular-nums">
                                  {u.phone}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            disabled={isSelf}
                            onChange={(e) => onUpdateRole(u.id, e.target.value as UserRole)}
                            className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800 disabled:bg-slate-50"
                          >
                            {(Object.keys(ROLE_LABELS_BN) as UserRole[]).map((rk) => (
                              <option key={rk} value={rk}>
                                {ROLE_LABELS_BN[rk]}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-4 py-3 text-center">
                          {!u.isApproved ? (
                            <button
                              type="button"
                              onClick={() => onApproveUser(u.id)}
                              className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-700 px-2.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>অনুমোদন দিন</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => onToggleActive(u.id, !u.isActive)}
                              className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-default ${
                                u.isActive
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'border-rose-200 bg-rose-50 text-rose-800'
                              }`}
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              <span>{u.isActive ? 'সক্রিয়' : 'নিষ্ক্রিয়'}</span>
                            </button>
                          )}
                        </td>

                        <td className="px-4 py-3 text-xs text-slate-600">
                          {u.role === 'super_admin' ? (
                            <span className="font-semibold text-emerald-800">
                              পূর্ণ সিস্টেম নিয়ন্ত্রণ (১২/১২)
                            </span>
                          ) : u.role === 'viewer' ? (
                            <span>
                              শুধু দেখা {u.permissions.can_view_reports ? '· রিপোর্ট প্রিন্ট' : ''}
                            </span>
                          ) : (
                            <div className="space-y-0.5">
                              <div className="font-semibold text-slate-800 tabular-nums">
                                {toBnDigits(grantedCount)} / ১২ টি অনুমতি সক্রিয়
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {[
                                  u.permissions.can_create_income && 'আয় এন্ট্রি',
                                  u.permissions.can_create_expense && 'ব্যয় এন্ট্রি',
                                  (u.permissions.can_edit_income ||
                                    u.permissions.can_edit_expense) &&
                                    'সম্পাদনা',
                                  (u.permissions.can_delete_income ||
                                    u.permissions.can_delete_expense) &&
                                    'ডিলিট',
                                  u.permissions.can_view_reports && 'রিপোর্ট',
                                ]
                                  .filter(Boolean)
                                  .join(' · ') || 'কোনো এন্ট্রি অনুমতি নেই'}
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                              {u.role !== 'super_admin' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isEditingPerms) {
                                      setPermEditorId(null);
                                    } else {
                                      setPermEditorId(u.id);
                                      setDraftPerms(u.permissions);
                                    }
                                  }}
                                  className="inline-flex h-8 items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer"
                                >
                                  <SlidersHorizontal className="h-3.5 w-3.5" />
                                  <span>অনুমতি</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setPassUserId(isEditingPass ? null : u.id);
                                  setNewPassVal('');
                                }}
                                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                                <span>পাসওয়ার্ড</span>
                              </button>

                              {!isSelf && (
                                <button
                                  type="button"
                                  title="ব্যবহারকারী মুছুন"
                                  onClick={() => onDeleteUser(u.id)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>

                            {isEditingPass && (
                              <div className="flex items-center justify-center gap-1.5 pt-1">
                                <input
                                  type="password"
                                  value={newPassVal}
                                  onChange={(e) => setNewPassVal(e.target.value)}
                                  placeholder="নতুন পাসওয়ার্ড"
                                  className="h-8 w-36 rounded-md border border-slate-300 px-2 text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (newPassVal.trim().length < (isSupabaseMode ? 6 : 4)) return;
                                    const res = await onResetPassword(u.id, newPassVal.trim());
                                    setFeedback({ ok: res.ok, text: res.message });
                                    if (res.ok) {
                                      setPassUserId(null);
                                      setNewPassVal('');
                                    }
                                  }}
                                  className="h-8 rounded-md bg-blue-700 px-2.5 text-xs font-semibold text-white cursor-pointer"
                                >
                                  সেভ
                                </button>
                              </div>
                            )}

                            {isEditingPerms && (
                              <div className="mt-2 rounded-lg border border-blue-200 bg-blue-50/40 p-3 text-left space-y-3 min-w-[290px]">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="text-xs font-bold text-slate-800">
                                    {ROLE_LABELS_BN[u.role]} — অনুমতিসমূহ
                                  </div>
                                  {u.role !== 'viewer' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDraftPerms(getDefaultPermissionsForRole(u.role))
                                      }
                                      className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                                    >
                                      ডিফল্ট রিসেট
                                    </button>
                                  )}
                                </div>

                                {u.role === 'viewer' ? (
                                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={draftPerms.can_view_reports}
                                      onChange={(e) =>
                                        setDraftPerms((prev) => ({
                                          ...prev,
                                          can_view_reports: e.target.checked,
                                        }))
                                      }
                                      className="h-3.5 w-3.5 rounded border-slate-300"
                                    />
                                    <span>{PERMISSION_LABELS_BN.can_view_reports}</span>
                                  </label>
                                ) : (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {PERMISSION_GROUPS.map((grp) => (
                                      <div key={grp.title} className="space-y-1">
                                        <div className="text-[10.5px] font-bold text-slate-500">
                                          {grp.title}
                                        </div>
                                        {grp.keys.map((key) => (
                                          <label
                                            key={key}
                                            className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer"
                                          >
                                            <input
                                              type="checkbox"
                                              checked={draftPerms[key]}
                                              onChange={(e) =>
                                                setDraftPerms((prev) => ({
                                                  ...prev,
                                                  [key]: e.target.checked,
                                                }))
                                              }
                                              className="h-3.5 w-3.5 rounded border-slate-300"
                                            />
                                            <span>{PERMISSION_LABELS_BN[key]}</span>
                                          </label>
                                        ))}
                                      </div>
                                    ))}
                                  </div>
                                )}

                                <div className="flex justify-end gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setPermEditorId(null)}
                                    className="h-7 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 cursor-pointer"
                                  >
                                    বাতিল
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onUpdatePermissions(u.id, draftPerms);
                                      setPermEditorId(null);
                                    }}
                                    className="h-7 rounded-md bg-blue-700 px-3 text-xs font-semibold text-white cursor-pointer"
                                  >
                                    অনুমতি সংরক্ষণ
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: USER ACTIVITIES MONITOR                                        */}
      {/* ===================================================================== */}
      {activeTab === 'activity' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  ব্যবহারকারীভিত্তিক কার্যক্রম সারসংক্ষেপ
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  কে কতটি এন্ট্রি যোগ, সম্পাদনা বা মুছে ফেলেছেন এবং সর্বশেষ সক্রিয় ছিলেন কখন
                </p>
              </div>
              {selectedActorEmail !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedActorEmail('all')}
                  className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  সকল ব্যবহারকারী দেখুন
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3 text-left">ব্যবহারকারী</th>
                    <th className="px-4 py-3 text-left">ভূমিকা</th>
                    <th className="px-4 py-3 text-right">নতুন যোগ</th>
                    <th className="px-4 py-3 text-right">সম্পাদনা</th>
                    <th className="px-4 py-3 text-right">মুছে ফেলা</th>
                    <th className="px-4 py-3 text-right">মোট কাজ</th>
                    <th className="px-4 py-3 text-right">সর্বশেষ কার্যক্রম</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {userActivityStats.map((st) => {
                    const isSelected =
                      selectedActorEmail.toLowerCase() === st.email.toLowerCase();
                    return (
                      <tr
                        key={st.email}
                        onClick={() =>
                          setSelectedActorEmail(isSelected ? 'all' : st.email)
                        }
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{st.fullName}</div>
                          <div className="text-xs text-slate-500">{st.email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700">
                          {ROLE_LABELS_BN[st.role as UserRole] || st.role || '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700 tabular-nums">
                          {toBnDigits(st.inserts)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-blue-700 tabular-nums">
                          {toBnDigits(st.updates)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-rose-700 tabular-nums">
                          {toBnDigits(st.deletes)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                          {toBnDigits(st.total)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-slate-600 tabular-nums">
                          {st.lastAt
                            ? `${formatDateBn(st.lastAt.slice(0, 10))} · ${formatTimeBn(
                                new Date(st.lastAt),
                              )}`
                            : 'কার্যক্রম নেই'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Activity Timeline */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                সাম্প্রতিক কার্যক্রম টাইমলাইন
                {selectedActorEmail !== 'all' ? ` (${selectedActorEmail})` : ''}
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {toBnDigits(filteredActivityLogs.length)} টি ইভেন্ট
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {filteredActivityLogs.length === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-slate-500">
                  {isSupabaseMode
                    ? 'কোনো ব্যবহারকারী কার্যক্রম পাওয়া যায়নি।'
                    : 'Supabase ক্লাউড মোডে সংযুক্ত থাকলে প্রতিটি ব্যবহারকারীর বিস্তারিত অ্যাক্টিভিটি এখানে সংরক্ষিত হবে।'}
                </div>
              ) : (
                filteredActivityLogs.map((log) => {
                  const dt = new Date(log.createdAt);
                  return (
                    <div
                      key={log.id}
                      className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm hover:bg-slate-50/50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`inline-block w-18 text-center rounded px-2 py-0.5 text-[11px] font-bold shrink-0 ${
                            log.action === 'INSERT'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : log.action === 'UPDATE'
                                ? 'bg-blue-50 text-blue-800 border border-blue-200'
                                : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {ACTION_LABELS[log.action]}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {TABLE_LABELS[log.tableName] || log.tableName}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {log.actorEmail || 'সিস্টেম'}
                          </div>
                        </div>
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {Number.isNaN(dt.getTime())
                          ? log.createdAt
                          : `${formatDateBn(dt.toISOString().slice(0, 10))} · ${formatTimeBn(dt)}`}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: AUDIT LOG INSPECTOR                                            */}
      {/* ===================================================================== */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="ইমেইল বা পরিবর্তিত তথ্য খুঁজুন..."
                className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <select
              value={auditTableFilter}
              onChange={(e) => setAuditTableFilter(e.target.value)}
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
              value={auditActionFilter}
              onChange={(e) => setAuditActionFilter(e.target.value)}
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
                  {pagedAuditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                        কোনো অডিট লগ পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    pagedAuditLogs.map((log) => {
                      const dt = new Date(log.createdAt);
                      const datePart = Number.isNaN(dt.getTime())
                        ? log.createdAt
                        : formatDateBn(dt.toISOString().slice(0, 10));
                      const timePart = Number.isNaN(dt.getTime()) ? '' : formatTimeBn(dt);
                      const isExpanded = expandedAuditId === log.id;

                      return (
                        <tr key={log.id} className="hover:bg-slate-50/70 align-top">
                          <td className="px-4 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-slate-800">{datePart}</div>
                            <div className="text-[11px] text-slate-500">{timePart}</div>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                            {TABLE_LABELS[log.tableName] || log.tableName}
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
                                {ROLE_LABELS_BN[log.actorRole as UserRole] || log.actorRole}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAuditId(isExpanded ? null : log.id)
                              }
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
            <PaginationBar
              currentPage={auditPage}
              totalItems={filteredAuditLogs.length}
              pageSize={auditPageSize}
              onPageChange={setAuditPage}
              onPageSizeChange={setAuditPageSize}
            />
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: BACKUP & RESTORE GOVERNANCE                                    */}
      {/* ===================================================================== */}
      {activeTab === 'backup' && (
        <div className="space-y-5">
          {/* Backup Access Summary */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">ব্যাকআপ ও রিস্টোর অনুমতির তালিকা</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  কোন ব্যবহারকারী ব্যাকআপ ডাউনলোড বা রিস্টোর করতে পারবেন তা "ব্যবহারকারী ও অনুমতি" ট্যাব থেকে নির্ধারণ করা যায়
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>অনুমতি পরিবর্তন করুন</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {profiles.map((p) => {
                const canExp = p.role === 'super_admin' || p.permissions.can_export_backup;
                const canRes = p.role === 'super_admin' || p.permissions.can_restore_backup;
                return (
                  <div
                    key={p.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{p.fullName}</div>
                      <div className="text-[11px] text-slate-500">{ROLE_LABELS_BN[p.role]}</div>
                    </div>
                    <div className="text-right shrink-0 text-[11px] font-semibold">
                      <div className={canExp ? 'text-emerald-700' : 'text-slate-400'}>
                        {canExp ? 'ডাউনলোড: সক্রিয়' : 'ডাউনলোড: বন্ধ'}
                      </div>
                      <div className={canRes ? 'text-blue-700' : 'text-slate-400'}>
                        {canRes ? 'রিস্টোর: সক্রিয়' : 'রিস্টোর: বন্ধ'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {onOpenMigration && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-800">
                  <CloudUpload className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    পুরোনো HTML JSON ব্যাকআপ থেকে ডেটাবেজ মাইগ্রেশন
                  </h3>
                  <p className="text-xs text-slate-700 mt-0.5">
                    ফাইল আপলোড করে প্রিভিউ, ডুপ্লিকেট যাচাই এবং আয়-ব্যয় ও স্থিতির অঙ্ক মিলিয়ে সম্পূর্ণ মাইগ্রেশন রিপোর্ট তৈরি করুন।
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenMigration}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                <CloudUpload className="h-3.5 w-3.5" />
                <span>মাইগ্রেশন উইজার্ড খুলুন</span>
              </button>
            </div>
          )}

          {isSupabaseMode && localTotal > 0 && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                  <CloudUpload className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    লোকাল ব্রাউজারে {toBnDigits(localTotal)} টি এন্ট্রি পাওয়া গেছে
                  </h3>
                  <p className="text-xs text-slate-700 mt-0.5">
                    ডুপ্লিকেট ছাড়াই নিরাপদে Supabase ডেটাবেজে মাইগ্রেট করুন।
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={migrating}
                onClick={onMigrateLocalToCloud}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <CloudUpload className="h-4 w-4" />
                <span>{migrating ? 'মাইগ্রেট হচ্ছে...' : 'ক্লাউডে মাইগ্রেট করুন'}</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                সম্পূর্ণ মাদ্রাসা হিসাব (JSON ব্যাকআপ v3)
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                আয়, ব্যয়, মাসিক হিসাব, খাত, সেটিংস ও নির্মাণ হিসাব ডাউনলোড বা রিস্টোর করুন।
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onExportFullBackup}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>পূর্ণাঙ্গ ব্যাকআপ ডাউনলোড</span>
                </button>
                <button
                  type="button"
                  onClick={() => fullRestoreRef.current?.click()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  <span>JSON ফাইল রিস্টোর</span>
                </button>
                <input
                  ref={fullRestoreRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportFullBackup(file);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-white p-5 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                নির্মাণ হিসাব (পৃথক ব্যাকআপ ও রিস্টোর)
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                শুধুমাত্র নির্মাণ তহবিলের তথ্য আলাদা JSON ফাইলে ডাউনলোড বা রিস্টোর করুন।
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onExportConstructionBackup}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber-700 px-4 text-sm font-semibold text-white hover:bg-amber-800 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>নির্মাণ ব্যাকআপ ডাউনলোড</span>
                </button>
                <button
                  type="button"
                  onClick={() => conRestoreRef.current?.click()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-amber-300 bg-amber-50/60 px-4 text-sm font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  <span>নির্মাণ JSON রিস্টোর</span>
                </button>
                <input
                  ref={conRestoreRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportConstructionBackup(file);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Sparkles className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-slate-900">নমুনা হিসাব ডাটা (ডেমো)</div>
                  <div className="text-xs text-slate-600">পরীক্ষার জন্য নমুনা হিসাব যুক্ত করুন।</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onLoadDemo}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>ডেমো ডাটা লোড</span>
              </button>
            </div>

            <div className="rounded-xl border border-rose-200 bg-white p-5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Trash2 className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-rose-900">সাধারণ হিসাব রিসেট</div>
                  <div className="text-xs text-slate-600">সকল সাধারণ আয়, ব্যয় ও মাসিক হিসাব মুছবে।</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onResetGeneral}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>সব মুছুন</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 6: INSTITUTION, LOGO & SYSTEM SETTINGS                            */}
      {/* ===================================================================== */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSettingsSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Building2 className="h-5 w-5 text-blue-700" />
              <h2 className="text-base font-bold text-slate-900">প্রতিষ্ঠানের পরিচিতি ও লোগো</h2>
            </div>

            {/* Logo Manager */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-3">
              <div className="text-xs font-bold text-slate-800">প্রতিষ্ঠানের লোগো</div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 overflow-hidden">
                  <img
                    src={logoUrl || INSTITUTION.logo}
                    alt="প্রতিষ্ঠানের লোগো প্রিভিউ"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-blue-700" />
                    <span>নতুন লোগো আপলোড</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoUrl(INSTITUTION.logo)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>ডিফল্ট লোগো</span>
                  </button>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleLogoFileChange(f);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
              {logoUploadError && (
                <div className="text-xs font-medium text-rose-700">{logoUploadError}</div>
              )}
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  অথবা লোগো লিংক / পাথ
                </label>
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="/madrasah-logo.png"
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  প্রতিষ্ঠানের পূর্ণ নাম
                </label>
                <input
                  type="text"
                  value={instName}
                  onChange={(e) => setInstName(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  সংক্ষিপ্ত নাম (সাইডবার)
                </label>
                <input
                  type="text"
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ঠিকানা</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল</label>
                  <input
                    type="text"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">অফিস</label>
                  <input
                    type="text"
                    value={office}
                    onChange={(e) => setOffice(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Megaphone className="h-5 w-5 text-blue-700" />
                <h2 className="text-base font-bold text-slate-900">নোটিশ ও প্রিন্ট কনফিগারেশন</h2>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ড্যাশবোর্ড নোটিশ বোর্ড
                </label>
                <textarea
                  rows={5}
                  value={notice}
                  onChange={(e) => setNotice(e.target.value)}
                  placeholder="গুরুত্বপূর্ণ নির্দেশনা বা নোটিশ লিখুন..."
                  className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="border-t border-slate-100 pt-3">
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  A4 প্রিন্ট ও রশিদ ডিফল্ট সেটিংস
                </div>
                <PrintOptionsBar options={printOptions} onChange={onPrintOptionsChange} compact />
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Save className="h-4 w-4" />
                <span>{submitting ? 'সংরক্ষণ হচ্ছে...' : 'সকল সেটিংস সংরক্ষণ করুন'}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
