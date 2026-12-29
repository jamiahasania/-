import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { AuditLogsView } from './components/modules/AuditLogsView';
import { AuthScreen } from './components/modules/AuthScreen';
import { BackupView } from './components/modules/BackupView';
import { ConstructionView } from './components/modules/ConstructionView';
import { DashboardView } from './components/modules/DashboardView';
import { DataMigrationView } from './components/modules/DataMigrationView';
import { ExpenseManagerView } from './components/modules/ExpenseManagerView';
import { IncomeManagerView } from './components/modules/IncomeManagerView';
import { AttendanceManagementView } from './components/modules/AttendanceManagementView';
import { CampusManagementView } from './components/modules/CampusManagementView';
import { LockScreen } from './components/modules/LockScreen';
import { MadrasahPortalView } from './components/modules/MadrasahPortalView';
import { MonthlyView } from './components/modules/MonthlyView';
import { ReportsView } from './components/modules/ReportsView';
import { RoutineManagementView } from './components/modules/RoutineManagementView';
import { SectorsView } from './components/modules/SectorsView';
import { SettingsView } from './components/modules/SettingsView';
import { StaffManagementView } from './components/modules/StaffManagementView';
import { StudentManagementView } from './components/modules/StudentManagementView';
import { SuperAdminPanelView } from './components/modules/SuperAdminPanelView';
import { SyllabusLessonView } from './components/modules/SyllabusLessonView';
import { UsersView } from './components/modules/UsersView';
import { VouchersView } from './components/modules/VouchersView';
import { A4PrintSheets } from './components/print/A4PrintSheets';
import { PrintPreviewModal } from './components/print/PrintPreviewModal';
import { PublicPortalShell } from './components/public/PublicPortalShell';
import { ConfirmModal } from './components/ui/ConfirmModal';
import { OfflineSyncBanner } from './components/ui/OfflineSyncBanner';
import { PromptModal } from './components/ui/PromptModal';
import { ToastContainer } from './components/ui/ToastContainer';
import {
  DEFAULT_PRINT_OPTIONS,
  DEFAULT_SETTINGS,
  DEFAULT_USERS,
  INSTITUTION,
  generateDemoData,
} from './constants/institution';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, authFetch, logOut as firebaseLogOut, signInWithGoogle } from './lib/firebase';
import { CloudSyncCard } from './components/ui/CloudSyncCard';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  computeClientTxId,
  enqueueOfflineMutation,
  fetchAllCloudData,
  flushOfflineQueue,
  generateUuidV4,
  mapAuditLogRow,
  mapConstructionRow,
  mapExpenseRow,
  mapIncomeRow,
  mapMonthlyRow,
  mapProfileRow,
  migrateRecordsToCloud,
  readOfflineQueue,
} from './services/supabaseSync';
import type {
  AuditLogRecord,
  ConfirmDialogState,
  ConstructionRecord,
  ExpenseRecord,
  IncomeRecord,
  InstitutionSettings,
  MonthlyRecord,
  NavPageId,
  PrintOptions,
  PrintSpec,
  PromptDialogState,
  ToastMessage,
  UserAccount,
  UserPermissions,
  UserProfile,
  UserRole,
} from './types/accounting';
import {
  downloadJson,
  parseConstructionBackup,
  todayIso,
} from './utils/bengali';
import {
  DEFAULT_VIEWER_PERMISSIONS,
  FULL_PERMISSIONS,
  canPerform,
  getDefaultPermissionsForRole,
  isSuperAdmin,
  normalizeRole,
} from './utils/permissions';
import {
  loadAllAppData,
  saveConstructionAppData,
  saveGeneralAppData,
  saveLastDate,
  savePrintOptions,
  saveUsersData,
} from './utils/storage';
import {
  countPortalRecords,
  getLastPortalSavedAt,
  loadPortalState,
  loadPortalStateAsync,
  normalizePortalState,
  requestPersistentBrowserStorage,
  savePortalStateAsync,
} from './utils/managementStorage';
import type { MadrasahPortalState } from './types/management';

function formatSupabaseError(err: unknown, fallback = 'অপারেশন সম্পন্ন করা যায়নি।'): string {
  if (!err || typeof err !== 'object') return fallback;
  const e = err as { code?: string; message?: string; details?: string };
  const msg = `${e.message || ''} ${e.details || ''}`.toLowerCase();
  if (e.code === '23505' || msg.includes('uq_income_date_book_receipt') || msg.includes('duplicate key')) {
    return 'এই তারিখ, বই নম্বর এবং রশিদ নম্বরের এন্ট্রি ইতিমধ্যে ডেটাবেজে সংরক্ষিত আছে।';
  }
  if (e.code === '42501' || msg.includes('row-level security') || msg.includes('permission denied')) {
    return 'নিরাপত্তা নীতি (RLS): আপনার এই কাজটি করার অনুমতি নেই।';
  }
  return e.message || fallback;
}

export default function App() {
  const isSupabaseMode = isSupabaseConfigured && Boolean(supabase);
  const [localSnapshot] = useState(() => loadAllAppData());

  // Persistent accounting states (initialized from localStorage only in local mode; cloud loads in Supabase mode)
  const [incomeData, setIncomeData] = useState<IncomeRecord[]>(() =>
    isSupabaseMode ? [] : localSnapshot.incomeData,
  );
  const [expenseData, setExpenseData] = useState<ExpenseRecord[]>(() =>
    isSupabaseMode ? [] : localSnapshot.expenseData,
  );
  const [monthlyData, setMonthlyData] = useState<MonthlyRecord[]>(() =>
    isSupabaseMode ? [] : localSnapshot.monthlyData,
  );
  const [incomeSectors, setIncomeSectors] = useState<string[]>(localSnapshot.incomeSectors);
  const [expenseSectors, setExpenseSectors] = useState<string[]>(localSnapshot.expenseSectors);
  const [constructionData, setConstructionData] = useState<ConstructionRecord[]>(() =>
    isSupabaseMode ? [] : localSnapshot.constructionData,
  );
  const [constructionSectors, setConstructionSectors] = useState<string[]>(
    localSnapshot.constructionSectors,
  );
  const [settings, setSettings] = useState<InstitutionSettings>(
    isSupabaseMode ? DEFAULT_SETTINGS : localSnapshot.settings,
  );
  const [printOptions, setPrintOptions] = useState<PrintOptions>(
    isSupabaseMode ? DEFAULT_PRINT_OPTIONS : localSnapshot.printOptions,
  );
  const [lastDate, setLastDate] = useState<string>(localSnapshot.lastDate);
  const [users, setUsers] = useState<UserAccount[]>(localSnapshot.users);
  const [portalState, setPortalState] = useState<MadrasahPortalState>(() => loadPortalState());
  const portalHydratedRef = useRef(false);
  const [lastPortalSavedAt, setLastPortalSavedAt] = useState<string | null>(() =>
    getLastPortalSavedAt(),
  );
  const [storageProtected, setStorageProtected] = useState(false);

  // Cloud SQL (PostgreSQL + Firebase Google Auth) persistence state
  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(null);
  const [cloudRole, setCloudRole] = useState<string | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<
    'disconnected' | 'connecting' | 'synced' | 'saving' | 'error' | 'pending_approval'
  >('disconnected');
  const [cloudLastSavedAt, setCloudLastSavedAt] = useState<string | null>(null);
  const [cloudRevision, setCloudRevision] = useState<number | null>(null);
  const [cloudError, setCloudError] = useState<string>('');
  const cloudReadyToPushRef = useRef(false);
  const cloudSuppressNextPushRef = useRef(false);

  // Supabase Auth & RBAC state
  const [session, setSession] = useState<Session | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(isSupabaseMode);
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');
  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudProfiles, setCloudProfiles] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminApiAvailable, setAdminApiAvailable] = useState(false);
  const [cloudDataLoading, setCloudDataLoading] = useState(false);

  // Offline / Sync / Double-submit lock states
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(
    () => readOfflineQueue().length,
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const submitLockRef = useRef(false);

  // Public vs Official Login Gate state (visitors always land on Public Website first)
  const [showLoginGate, setShowLoginGate] = useState<boolean>(false);

  // Local fallback lock state — locked by default until explicitly unlocked in this tab
  const [isLocked, setIsLocked] = useState<boolean>(
    () => !isSupabaseMode && sessionStorage.getItem('madrasah_unlocked') !== '1',
  );
  const [activeUserId, setActiveUserId] = useState<string>(
    () =>
      sessionStorage.getItem('madrasah_active_user_id') ||
      localSnapshot.users[0]?.id ||
      DEFAULT_USERS[0].id,
  );

  // UI Navigation & Modal states
  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [incomeInitialTab, setIncomeInitialTab] = useState<'list' | 'entry'>('list');
  const [expenseInitialTab, setExpenseInitialTab] = useState<'list' | 'entry'>('list');
  const [openAdmissionNonce, setOpenAdmissionNonce] = useState(0);
  const [incomeEditIdx, setIncomeEditIdx] = useState(-1);
  const [expenseEditIdx, setExpenseEditIdx] = useState(-1);

  // Print states
  const [previewSpec, setPreviewSpec] = useState<PrintSpec | null>(null);
  const [activePrintSpec, setActivePrintSpec] = useState<PrintSpec | null>(null);

  // Notifications & Dialogs
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState>({
    open: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });
  const [promptState, setPromptState] = useState<PromptDialogState>({
    open: false,
    title: '',
    label: '',
    initialValue: '',
    onSubmit: () => {},
  });

  const showToast = useCallback(
    (message: string, tone: ToastMessage['tone'] = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  // Local mode persistence ONLY (never overwrite legacy localStorage in Supabase mode)
  useEffect(() => {
    if (isSupabaseMode) return;
    saveGeneralAppData({
      incomeData,
      expenseData,
      monthlyData,
      incomeSectors,
      expenseSectors,
      settings,
    });
  }, [isSupabaseMode, incomeData, expenseData, monthlyData, incomeSectors, expenseSectors, settings]);

  useEffect(() => {
    if (isSupabaseMode) return;
    saveConstructionAppData({ constructionData, constructionSectors });
  }, [isSupabaseMode, constructionData, constructionSectors]);

  useEffect(() => {
    if (isSupabaseMode) return;
    saveUsersData(users);
  }, [isSupabaseMode, users]);

  useEffect(() => {
    savePrintOptions(printOptions);
  }, [printOptions]);

  // Hydrate full campus/portal state from high-capacity IndexedDB on startup & protect browser storage
  useEffect(() => {
    let active = true;
    void requestPersistentBrowserStorage().then((granted) => {
      if (active) setStorageProtected(granted);
    });
    void loadPortalStateAsync().then(({ state }) => {
      if (!active) return;
      setPortalState(state);
      portalHydratedRef.current = true;
    });
    return () => {
      active = false;
    };
  }, []);

  // Load latest cloud campus_portal_state in Supabase mode when approved staff logs in
  useEffect(() => {
    if (!isSupabaseMode || !supabase || !session || !cloudProfile?.isApproved || !cloudProfile?.isActive) {
      return;
    }
    let active = true;
    void supabase
      .from('campus_portal_state')
      .select('state, updated_at')
      .eq('id', 'main')
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active || error || !data?.state) return;
        setPortalState(normalizePortalState(data.state as Partial<MadrasahPortalState>));
        if (typeof data.updated_at === 'string') setLastPortalSavedAt(data.updated_at);
        portalHydratedRef.current = true;
      });
    return () => {
      active = false;
    };
  }, [isSupabaseMode, session, cloudProfile]);

  // Save full portalState to IndexedDB after hydration (+ debounced cloud upsert for admins in Supabase mode)
  useEffect(() => {
    if (!portalHydratedRef.current) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void savePortalStateAsync(portalState).then((res) => {
        if (cancelled) return;
        if (res.ok) {
          setLastPortalSavedAt(res.savedAt);
        } else if (res.error) {
          showToast(res.error, 'error');
        }
      });

      if (
        isSupabaseMode &&
        supabase &&
        session &&
        cloudProfile?.isApproved &&
        cloudProfile?.isActive &&
        (cloudProfile.role === 'super_admin' || cloudProfile.role === 'admin')
      ) {
        void supabase
          .from('campus_portal_state')
          .upsert({
            id: 'main',
            state: portalState,
            updated_at: new Date().toISOString(),
            updated_by: session.user.id,
          });
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [portalState, isSupabaseMode, session, cloudProfile, showToast]);

  // Helper to build a complete cloud backup payload containing ALL modules + photos
  const buildCloudPayload = useCallback(
    () => ({
      incomeData,
      expenseData,
      monthlyData,
      constructionData,
      incomeSectors,
      expenseSectors,
      constructionSectors,
      settings,
      printOptions,
      portalState,
    }),
    [
      incomeData,
      expenseData,
      monthlyData,
      constructionData,
      incomeSectors,
      expenseSectors,
      constructionSectors,
      settings,
      printOptions,
      portalState,
    ],
  );

  // Always keep latest refs synchronized so async auth callbacks never read stale closures
  const latestPayloadRef = useRef<ReturnType<typeof buildCloudPayload>>(buildCloudPayload());
  latestPayloadRef.current = buildCloudPayload();
  const latestCountsRef = useRef(0);
  latestCountsRef.current =
    incomeData.length + expenseData.length + monthlyData.length + constructionData.length;
  const explicitLockRef = useRef(
    typeof window !== 'undefined' && sessionStorage.getItem('madrasah_locked') === '1',
  );
  const pendingAutoUnlockRef = useRef(false);

  // Helper to merge pending public online admissions without duplicates
  const mergePendingAdmissions = useCallback(
    (basePortal: MadrasahPortalState, incoming: unknown[]) => {
      if (!Array.isArray(incoming) || incoming.length === 0) return basePortal;
      const existingIds = new Set(basePortal.admissions.map((a) => a.id));
      const extras = incoming.filter(
        (item): item is MadrasahPortalState['admissions'][number] =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof (item as { id?: string }).id === 'string' &&
              !existingIds.has((item as { id: string }).id),
          ),
      );
      if (extras.length === 0) return basePortal;
      return {
        ...basePortal,
        admissions: [...extras, ...basePortal.admissions],
      };
    },
    [],
  );

  // Push ALL current data to Cloud SQL PostgreSQL
  const pushAllToCloud = useCallback(
    async (summary = 'স্বয়ংক্রিয় ক্লাউড সংরক্ষণ', overridePayload?: ReturnType<typeof buildCloudPayload>) => {
      if (!auth.currentUser) return false;
      setCloudSyncStatus('saving');
      setCloudError('');
      try {
        const resp = await authFetch('/api/cloud/state', {
          method: 'PUT',
          body: JSON.stringify({
            ...(overridePayload || buildCloudPayload()),
            summary,
          }),
        });
        const json = (await resp.json().catch(() => ({}))) as {
          error?: string;
          revision?: number;
          updatedAt?: string;
        };
        if (!resp.ok) {
          setCloudSyncStatus(resp.status === 403 ? 'pending_approval' : 'error');
          setCloudError(json.error || 'ক্লাউডে সংরক্ষণ করা যায়নি।');
          return false;
        }
        if (typeof json.revision === 'number') setCloudRevision(json.revision);
        if (typeof json.updatedAt === 'string') setCloudLastSavedAt(json.updatedAt);
        setCloudSyncStatus('synced');
        return true;
      } catch {
        setCloudSyncStatus('error');
        setCloudError('ইন্টারনেট বা সার্ভারের সাথে সংযোগ করা যায়নি।');
        return false;
      }
    },
    [buildCloudPayload],
  );

  // Pull ALL saved data from Cloud SQL PostgreSQL (or initialize cloud if empty)
  const pullFromCloud = useCallback(
    async (allowInitialPush = false) => {
      if (!auth.currentUser) return;
      setCloudSyncStatus('connecting');
      setCloudError('');
      try {
        // Wait briefly for IndexedDB portal hydration so initial cloud check never sees stale empty state
        let waitedMs = 0;
        while (!portalHydratedRef.current && waitedMs < 1500) {
          await new Promise((r) => window.setTimeout(r, 50));
          waitedMs += 50;
        }

        const resp = await authFetch('/api/cloud/state');
        const json = (await resp.json().catch(() => ({}))) as {
          error?: string;
          role?: string;
          user?: { role?: string };
          canWrite?: boolean;
          pendingAdmissions?: unknown[];
          workspace?: {
            incomeData?: IncomeRecord[];
            expenseData?: ExpenseRecord[];
            monthlyData?: MonthlyRecord[];
            constructionData?: ConstructionRecord[];
            incomeSectors?: string[];
            expenseSectors?: string[];
            constructionSectors?: string[];
            settings?: Partial<InstitutionSettings>;
            printOptions?: Partial<PrintOptions>;
            portalState?: Partial<MadrasahPortalState>;
            revision?: number;
            updatedAt?: string;
          } | null;
        };
        if (!resp.ok) {
          setCloudRole(json.role || json.user?.role || 'viewer');
          cloudReadyToPushRef.current = false;
          pendingAutoUnlockRef.current = false;
          setCloudSyncStatus(resp.status === 403 ? 'pending_approval' : 'error');
          setCloudError(
            json.error ||
              (resp.status === 403
                ? 'এই Google অ্যাকাউন্টটি এখনো অ্যাডমিন কর্তৃক অনুমোদিত নয়।'
                : 'ক্লাউড তথ্য লোড করা যায়নি।'),
          );
          return;
        }

        const role = json.user?.role || 'viewer';
        setCloudRole(role);

        const canAutoUnlock =
          Boolean(json.canWrite) ||
          role === 'super_admin' ||
          role === 'admin' ||
          role === 'accountant';
        const completeAutoUnlock = (toastMsg: string) => {
          if (pendingAutoUnlockRef.current || (canAutoUnlock && !explicitLockRef.current)) {
            explicitLockRef.current = false;
            pendingAutoUnlockRef.current = false;
            sessionStorage.removeItem('madrasah_locked');
            sessionStorage.setItem('madrasah_unlocked', '1');
            setIsLocked(false);
            setShowLoginGate(false);
            showToast(toastMsg);
          }
        };

        const freshPayload = latestPayloadRef.current;

        if (!json.workspace) {
          cloudReadyToPushRef.current = true;
          if (allowInitialPush) {
            const mergedPortal = mergePendingAdmissions(
              freshPayload.portalState,
              json.pendingAdmissions || [],
            );
            if (mergedPortal !== freshPayload.portalState) {
              cloudSuppressNextPushRef.current = true;
              setPortalState(mergedPortal);
            }
            const ok = await pushAllToCloud('প্রথমবারের পূর্ণাঙ্গ ক্লাউড ব্যাকআপ', {
              ...freshPayload,
              portalState: mergedPortal,
            });
            if (ok) {
              completeAutoUnlock(
                'Google ক্লাউড চালু হয়েছে — আপনার সব হিসাব ও ছবি এখন সব ডিভাইসে পাওয়া যাবে।',
              );
              if (!pendingAutoUnlockRef.current && explicitLockRef.current) {
                showToast('আপনার সকল তথ্য স্থায়ীভাবে ক্লাউডে সংরক্ষিত হয়েছে।');
              }
            }
          } else {
            setCloudSyncStatus('synced');
            completeAutoUnlock('Google ক্লাউড অ্যাকাউন্টে লগইন সম্পন্ন হয়েছে।');
          }
          return;
        }

        const ws = json.workspace;
        const localTotal = latestCountsRef.current;
        const cloudTotal =
          (Array.isArray(ws.incomeData) ? ws.incomeData.length : 0) +
          (Array.isArray(ws.expenseData) ? ws.expenseData.length : 0) +
          (Array.isArray(ws.monthlyData) ? ws.monthlyData.length : 0) +
          (Array.isArray(ws.constructionData) ? ws.constructionData.length : 0);

        // If connecting for the first time and cloud is empty while local has records, push local up safely
        if (allowInitialPush && cloudTotal === 0 && localTotal > 0) {
          const mergedPortal = mergePendingAdmissions(
            freshPayload.portalState,
            json.pendingAdmissions || [],
          );
          if (mergedPortal !== freshPayload.portalState) {
            cloudSuppressNextPushRef.current = true;
            setPortalState(mergedPortal);
          }
          cloudReadyToPushRef.current = true;
          await pushAllToCloud('লোকাল হিসাব ও ক্যাম্পাস তথ্য ক্লাউডে স্থানান্তর', {
            ...freshPayload,
            portalState: mergedPortal,
          });
          completeAutoUnlock(
            'আপনার সব লোকাল হিসাব ও ছবি ক্লাউডে স্থানান্তর হয়েছে — এখন অন্য ডিভাইসেও দেখা যাবে।',
          );
          return;
        }

        // Apply authoritative cloud snapshot
        cloudSuppressNextPushRef.current = true;
        if (Array.isArray(ws.incomeData)) setIncomeData(ws.incomeData);
        if (Array.isArray(ws.expenseData)) setExpenseData(ws.expenseData);
        if (Array.isArray(ws.monthlyData)) setMonthlyData(ws.monthlyData);
        if (Array.isArray(ws.constructionData)) setConstructionData(ws.constructionData);
        if (Array.isArray(ws.incomeSectors) && ws.incomeSectors.length > 0) {
          setIncomeSectors(ws.incomeSectors);
        }
        if (Array.isArray(ws.expenseSectors) && ws.expenseSectors.length > 0) {
          setExpenseSectors(ws.expenseSectors);
        }
        if (Array.isArray(ws.constructionSectors) && ws.constructionSectors.length > 0) {
          setConstructionSectors(ws.constructionSectors);
        }
        if (ws.settings && typeof ws.settings === 'object') {
          setSettings((prev) => ({ ...prev, ...ws.settings }));
        }
        if (ws.printOptions && typeof ws.printOptions === 'object') {
          setPrintOptions((prev) => ({ ...prev, ...ws.printOptions }));
        }
        if (ws.portalState && typeof ws.portalState === 'object') {
          const hydratedPortal = normalizePortalState(ws.portalState);
          const mergedPortal = mergePendingAdmissions(
            hydratedPortal,
            json.pendingAdmissions || [],
          );
          setPortalState(mergedPortal);
          portalHydratedRef.current = true;
          void savePortalStateAsync(mergedPortal);
        }
        if (typeof ws.revision === 'number') setCloudRevision(ws.revision);
        if (typeof ws.updatedAt === 'string') setCloudLastSavedAt(ws.updatedAt);
        cloudReadyToPushRef.current = Boolean(json.canWrite);
        setCloudSyncStatus('synced');
        completeAutoUnlock(
          'সফলভাবে লগইন হয়েছে — আপনার সব হিসাব ও গ্যালারি ক্লাউড থেকে লোড হয়েছে।',
        );
      } catch {
        pendingAutoUnlockRef.current = false;
        setCloudSyncStatus('error');
        setCloudError('ক্লাউড সংযোগে সমস্যা হয়েছে।');
      }
    },
    [mergePendingAdmissions, pushAllToCloud, showToast],
  );

  // Listen to Firebase Auth state for Cloud SQL sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setCloudUser(fbUser);
      if (!fbUser) {
        setCloudRole(null);
        setCloudSyncStatus('disconnected');
        setCloudError('');
        cloudReadyToPushRef.current = false;
        return;
      }
      void pullFromCloud(true);
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load latest non-sensitive public portal content from Cloud SQL on initial visit
  useEffect(() => {
    let active = true;
    fetch('/api/public/portal')
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!active || !res?.data) return;
        const { settings: pubSettings, portal: pubPortal } = res.data as {
          settings?: Partial<InstitutionSettings>;
          portal?: Partial<MadrasahPortalState>;
        };
        if (pubSettings && typeof pubSettings === 'object') {
          setSettings((prev) => ({
            ...prev,
            institutionName: pubSettings.institutionName || prev.institutionName,
            shortName: pubSettings.shortName || prev.shortName,
            logoUrl: pubSettings.logoUrl || prev.logoUrl,
            heroImageUrl: pubSettings.heroImageUrl || prev.heroImageUrl,
            address: pubSettings.address || prev.address,
            mobile: pubSettings.mobile || prev.mobile,
            office: pubSettings.office || prev.office,
            notice: pubSettings.notice || prev.notice,
          }));
        }
        if (pubPortal && typeof pubPortal === 'object' && !auth.currentUser) {
          setPortalState((prev) => ({
            ...prev,
            gallery:
              Array.isArray(pubPortal.gallery) && pubPortal.gallery.length > 0
                ? pubPortal.gallery
                : prev.gallery,
            achievements:
              Array.isArray(pubPortal.achievements) && pubPortal.achievements.length > 0
                ? pubPortal.achievements
                : prev.achievements,
            notices:
              Array.isArray(pubPortal.notices) && pubPortal.notices.length > 0
                ? pubPortal.notices
                : prev.notices,
            books:
              Array.isArray(pubPortal.books) && pubPortal.books.length > 0
                ? pubPortal.books
                : prev.books,
            syllabus:
              Array.isArray(pubPortal.syllabus) && pubPortal.syllabus.length > 0
                ? pubPortal.syllabus
                : prev.syllabus,
            events:
              Array.isArray(pubPortal.events) && pubPortal.events.length > 0
                ? pubPortal.events
                : prev.events,
          }));
        }
      })
      .catch(() => {
        // Offline / unseeded fallback safely uses IndexedDB cache
      });
    return () => {
      active = false;
    };
  }, []);

  // Debounced auto-save of ALL app data to Cloud SQL whenever connected & online
  useEffect(() => {
    if (!cloudUser || !cloudReadyToPushRef.current || !isOnline || !portalHydratedRef.current) {
      return;
    }
    if (cloudSuppressNextPushRef.current) {
      cloudSuppressNextPushRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void pushAllToCloud('স্বয়ংক্রিয় ক্লাউড সংরক্ষণ');
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [
    cloudUser,
    isOnline,
    incomeData,
    expenseData,
    monthlyData,
    constructionData,
    incomeSectors,
    expenseSectors,
    constructionSectors,
    settings,
    printOptions,
    portalState,
    pushAllToCloud,
  ]);

  const handleConnectCloudGoogle = async () => {
    setCloudSyncStatus('connecting');
    setCloudError('');
    explicitLockRef.current = false;
    pendingAutoUnlockRef.current = true;
    try {
      await signInWithGoogle();
    } catch (err) {
      pendingAutoUnlockRef.current = false;
      setCloudSyncStatus('error');
      setCloudError(
        err instanceof Error && err.message.includes('popup-closed')
          ? 'লগইন উইন্ডোটি বন্ধ করা হয়েছে। পুনরায় চেষ্টা করুন।'
          : 'Google লগইন সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
      );
    }
  };

  const handleDisconnectCloud = async () => {
    await firebaseLogOut();
    setCloudUser(null);
    setCloudRole(null);
    setCloudSyncStatus('disconnected');
    cloudReadyToPushRef.current = false;
    showToast('ক্লাউড সংযোগ বিচ্ছিন্ন করা হয়েছে।', 'info');
  };

  const handleSubmitPublicAdmission = useCallback(
    (app: MadrasahPortalState['admissions'][number]) => {
      setPortalState((prev) => ({
        ...prev,
        admissions: [app, ...prev.admissions],
      }));
      void fetch('/api/public/admissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(app),
      }).catch(() => {
        // Offline safe: remains in local IndexedDB
      });
    },
    [],
  );

  // Health check for server-side Admin API availability
  useEffect(() => {
    if (!isSupabaseMode) return;
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.adminApiConfigured === 'boolean') {
          setAdminApiAvailable(data.adminApiConfigured);
        }
      })
      .catch(() => {
        setAdminApiAvailable(false);
      });
  }, [isSupabaseMode]);

  // Fetch caller profile in Supabase mode
  const fetchCallerProfile = useCallback(async (userId: string) => {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return mapProfileRow(data as Record<string, unknown>);
  }, []);

  // Load Super Admin-only lists (profiles & audit logs)
  const loadAdminLists = useCallback(async (prof: UserProfile | null) => {
    if (!supabase || !isSuperAdmin(prof)) return;
    setAdminLoading(true);
    try {
      const [profRes, logRes] = await Promise.all([
        supabase.from('user_profiles').select('*').order('created_at', { ascending: true }),
        supabase
          .from('audit_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(300),
      ]);
      if (!profRes.error && profRes.data) {
        setCloudProfiles(profRes.data.map((r) => mapProfileRow(r as Record<string, unknown>)));
      }
      if (!logRes.error && logRes.data) {
        setAuditLogs(logRes.data.map((r) => mapAuditLogRow(r as Record<string, unknown>)));
      }
    } finally {
      setAdminLoading(false);
    }
  }, []);

  // Load full cloud accounting data
  const loadCloudState = useCallback(
    async (prof: UserProfile | null) => {
      if (!isSupabaseMode || !prof || !prof.isApproved || !prof.isActive) return;
      setCloudDataLoading(true);
      try {
        const cloud = await fetchAllCloudData();
        setIncomeData(cloud.incomeData);
        setExpenseData(cloud.expenseData);
        setMonthlyData(cloud.monthlyData);
        setConstructionData(cloud.constructionData);
        if (cloud.incomeSectors.length) setIncomeSectors(cloud.incomeSectors);
        if (cloud.expenseSectors.length) setExpenseSectors(cloud.expenseSectors);
        if (cloud.constructionSectors.length) setConstructionSectors(cloud.constructionSectors);
        if (cloud.settings) setSettings(cloud.settings);
        if (cloud.printOptions) setPrintOptions(cloud.printOptions);
        await loadAdminLists(prof);
      } catch (err) {
        showToast(formatSupabaseError(err, 'ক্লাউড ডেটা লোড করতে সমস্যা হয়েছে।'), 'error');
      } finally {
        setCloudDataLoading(false);
      }
    },
    [isSupabaseMode, loadAdminLists, showToast],
  );

  // Supabase Auth Listener
  useEffect(() => {
    if (!isSupabaseMode || !supabase) {
      setAuthChecking(false);
      return;
    }

    let mounted = true;

    const syncSession = async (nextSession: Session | null) => {
      if (!mounted) return;
      setSession(nextSession);
      if (!nextSession?.user) {
        setCloudProfile(null);
        setCloudProfiles([]);
        setAuditLogs([]);
        setAuthChecking(false);
        return;
      }
      const prof = await fetchCallerProfile(nextSession.user.id);
      if (!mounted) return;
      setCloudProfile(prof);
      setAuthChecking(false);
    };

    supabase.auth.getSession().then(({ data }) => {
      syncSession(data.session);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      syncSession(nextSession);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [isSupabaseMode, fetchCallerProfile]);

  // Initial Cloud Load + Offline Queue Flush when Approved Profile becomes active
  useEffect(() => {
    if (!isSupabaseMode || !cloudProfile || !cloudProfile.isApproved || !cloudProfile.isActive) {
      return;
    }
    loadCloudState(cloudProfile);
  }, [isSupabaseMode, cloudProfile, loadCloudState]);

  // Offline Queue Sync Handler
  const handleSyncNow = useCallback(async () => {
    if (!isSupabaseMode || !isOnline || isSyncing) return;
    const pending = readOfflineQueue();
    if (pending.length === 0) {
      setOfflineQueueCount(0);
      return;
    }
    setIsSyncing(true);
    try {
      const res = await flushOfflineQueue();
      setOfflineQueueCount(res.remainingCount);
      if (res.syncedCount > 0) {
        showToast(`অফলাইনের ${res.syncedCount} টি পরিবর্তন সফলভাবে সিঙ্ক হয়েছে।`);
        await loadCloudState(cloudProfile);
      }
      if (res.errors.length > 0) {
        showToast(`কিছু পরিবর্তন সিঙ্ক হয়নি: ${res.errors[0]}`, 'error');
      }
    } finally {
      setIsSyncing(false);
    }
  }, [isSupabaseMode, isOnline, isSyncing, cloudProfile, loadCloudState, showToast]);

  // Online / Offline listeners
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (isSupabaseMode && cloudProfile?.isApproved && cloudProfile?.isActive) {
        if (readOfflineQueue().length > 0) {
          handleSyncNow();
        } else {
          loadCloudState(cloudProfile);
        }
      }
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast('ইন্টারনেট সংযোগ বিচ্ছিন্ন হয়েছে।', 'info');
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [isSupabaseMode, cloudProfile, handleSyncNow, loadCloudState, showToast]);

  // Supabase Realtime Subscriptions
  useEffect(() => {
    if (
      !isSupabaseMode ||
      !supabase ||
      !cloudProfile ||
      !cloudProfile.isApproved ||
      !cloudProfile.isActive
    ) {
      return;
    }

    let timer: number | null = null;
    const scheduleRefresh = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        loadCloudState(cloudProfile);
      }, 400);
    };

    const tables = [
      'income_records',
      'expense_records',
      'monthly_accounts',
      'construction_records',
      'income_categories',
      'expense_categories',
      'construction_categories',
      'app_settings',
    ];
    if (isSuperAdmin(cloudProfile)) {
      tables.push('user_profiles', 'audit_logs');
    }

    const channel = supabase.channel('madrasah-cloud-sync');
    tables.forEach((tbl) => {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: tbl },
        () => {
          scheduleRefresh();
        },
      );
    });
    channel.subscribe();

    return () => {
      if (timer) window.clearTimeout(timer);
      supabase?.removeChannel(channel);
    };
  }, [isSupabaseMode, cloudProfile, loadCloudState]);

  // Resolved Active UserProfile (Supabase or Local Fallback)
  const localActiveUser =
    users.find((u) => u.id === activeUserId) || users[0] || DEFAULT_USERS[0];

  const activeProfile: UserProfile = useMemo(() => {
    if (isSupabaseMode && cloudProfile) return cloudProfile;
    const baseRole = normalizeRole(localActiveUser.role);
    const role = !isSupabaseMode && cloudUser && cloudRole ? normalizeRole(cloudRole) : baseRole;
    const perms =
      role === 'super_admin'
        ? { ...FULL_PERMISSIONS }
        : !isSupabaseMode && cloudUser && cloudRole
          ? getDefaultPermissionsForRole(role)
          : localActiveUser.permissions
            ? { ...getDefaultPermissionsForRole(role), ...localActiveUser.permissions }
            : getDefaultPermissionsForRole(role);
    return {
      id: !isSupabaseMode && cloudUser ? cloudUser.uid : localActiveUser.id,
      email:
        !isSupabaseMode && cloudUser && cloudUser.email
          ? cloudUser.email
          : localActiveUser.username,
      fullName:
        !isSupabaseMode && cloudUser && cloudUser.displayName
          ? cloudUser.displayName
          : localActiveUser.fullName,
      phone: localActiveUser.phone || '',
      role,
      isApproved: true,
      isActive: localActiveUser.active,
      permissions: perms,
      createdAt: localActiveUser.createdAt,
    };
  }, [isSupabaseMode, cloudProfile, localActiveUser, cloudUser, cloudRole]);

  const effectiveProfiles: UserProfile[] = useMemo(() => {
    if (isSupabaseMode) return cloudProfiles;
    return users.map((u) => {
      const role = normalizeRole(u.role);
      const perms =
        role === 'super_admin'
          ? { ...FULL_PERMISSIONS }
          : u.permissions
            ? { ...getDefaultPermissionsForRole(role), ...u.permissions }
            : getDefaultPermissionsForRole(role);
      return {
        id: u.id,
        email: u.username,
        fullName: u.fullName,
        phone: u.phone || '',
        role,
        isApproved: true,
        isActive: u.active,
        permissions: perms,
        createdAt: u.createdAt,
      };
    });
  }, [isSupabaseMode, cloudProfiles, users]);

  // Derived permissions
  const canCreateIncome = canPerform(activeProfile, 'can_create_income');
  const canEditIncome = canPerform(activeProfile, 'can_edit_income');
  const canDeleteIncome = canPerform(activeProfile, 'can_delete_income');
  const canCreateExpense = canPerform(activeProfile, 'can_create_expense');
  const canEditExpense = canPerform(activeProfile, 'can_edit_expense');
  const canDeleteExpense = canPerform(activeProfile, 'can_delete_expense');
  const canManageMonthly = canPerform(activeProfile, 'can_manage_monthly');
  const canManageConstruction = canPerform(activeProfile, 'can_manage_construction');
  const canManageCategories = canPerform(activeProfile, 'can_manage_categories');
  const canViewReports = canPerform(activeProfile, 'can_view_reports');
  const canExportBackup = canPerform(activeProfile, 'can_export_backup');
  const canRestoreBackup = canPerform(activeProfile, 'can_restore_backup');
  const callerIsSuperAdmin = isSuperAdmin(activeProfile);
  const canAccessBackup = callerIsSuperAdmin || canExportBackup || canRestoreBackup;
  const canAccessMigration = callerIsSuperAdmin || canRestoreBackup;

  useEffect(() => {
    if (!callerIsSuperAdmin && (activePage === 'super-admin' || activePage === 'audit' || activePage === 'users')) {
      setActivePage('dashboard');
      return;
    }
    if (!canViewReports && (activePage === 'reports' || activePage === 'vouchers')) {
      setActivePage('dashboard');
      return;
    }
    if (!canAccessBackup && activePage === 'backup') {
      setActivePage('dashboard');
      return;
    }
    if (!canAccessMigration && activePage === 'migration') {
      setActivePage('dashboard');
    }
  }, [callerIsSuperAdmin, canViewReports, canAccessBackup, canAccessMigration, activePage]);

  const localMigrationCounts = useMemo(
    () => ({
      income: localSnapshot.incomeData.length,
      expense: localSnapshot.expenseData.length,
      monthly: localSnapshot.monthlyData.length,
      construction: localSnapshot.constructionData.length,
    }),
    [localSnapshot],
  );

  // Navigation & Print
  const navigateTo = useCallback((page: NavPageId) => {
    setActivePage(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleQuickEntry = useCallback(
    (type: 'income' | 'expense') => {
      if (type === 'income') {
        if (!canCreateIncome) {
          showToast('নতুন আয় যুক্ত করার অনুমতি নেই।', 'error');
          return;
        }
        setIncomeEditIdx(-1);
        setIncomeInitialTab('entry');
        setActivePage('income');
      } else {
        if (!canCreateExpense) {
          showToast('নতুন ব্যয় যুক্ত করার অনুমতি নেই।', 'error');
          return;
        }
        setExpenseEditIdx(-1);
        setExpenseInitialTab('entry');
        setActivePage('expense');
      }
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [canCreateIncome, canCreateExpense, showToast],
  );

  const triggerPrint = useCallback((spec: PrintSpec) => {
    setActivePrintSpec(spec);
    window.setTimeout(() => {
      window.print();
    }, 120);
  }, []);

  // Auth Actions
  const handleSignIn = async (email: string, password: string) => {
    if (!supabase) return;
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setAuthError(
          error.message.includes('Invalid login')
            ? 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।'
            : error.message,
        );
      }
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleRefreshProfile = async () => {
    if (!session?.user) return;
    setAuthSubmitting(true);
    try {
      const prof = await fetchCallerProfile(session.user.id);
      setCloudProfile(prof);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    if (isSupabaseMode && supabase) {
      await supabase.auth.signOut();
      setCloudProfile(null);
      setSession(null);
      setActivePage('dashboard');
      setShowLoginGate(false);
      return;
    }
    explicitLockRef.current = true;
    pendingAutoUnlockRef.current = false;
    sessionStorage.removeItem('madrasah_unlocked');
    sessionStorage.setItem('madrasah_locked', '1');
    setIsLocked(true);
    setActivePage('dashboard');
    setShowLoginGate(false);
  };

  const handleUnlockApp = (user: UserAccount) => {
    explicitLockRef.current = false;
    pendingAutoUnlockRef.current = false;
    sessionStorage.removeItem('madrasah_locked');
    sessionStorage.setItem('madrasah_unlocked', '1');
    sessionStorage.setItem('madrasah_active_user_id', user.id);
    setActiveUserId(user.id);
    setShowLoginGate(false);
    setIsLocked(false);
    setActivePage('dashboard');
    showToast(`স্বাগতম, ${user.fullName}`);
  };

  // Double-submit guard helper
  const withSubmitLock = async (fn: () => Promise<boolean>): Promise<boolean> => {
    if (submitLockRef.current) return false;
    submitLockRef.current = true;
    setIsSubmitting(true);
    try {
      return await fn();
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Income CRUD
  // ---------------------------------------------------------------------------
  const handleSaveIncome = (record: IncomeRecord, editIdx: number): Promise<boolean> =>
    withSubmitLock(async () => {
      if (editIdx >= 0 && !canEditIncome) {
        showToast('আয় সম্পাদনার অনুমতি নেই।', 'error');
        return false;
      }
      if (editIdx < 0 && !canCreateIncome) {
        showToast('নতুন আয় যুক্ত করার অনুমতি নেই।', 'error');
        return false;
      }

      const clientTxId =
        record.clientTxId ||
        computeClientTxId('inc', [
          record.date,
          record.bookNo,
          record.receiptRange,
          record.sector,
          record.amount,
          Date.now(),
        ]);
      const existing = editIdx >= 0 ? incomeData[editIdx] : undefined;

      if (isSupabaseMode && supabase) {
        if (!isOnline) {
          enqueueOfflineMutation({
            queueId: generateUuidV4(),
            createdAt: new Date().toISOString(),
            entity: 'income',
            op: editIdx >= 0 && existing?.id ? 'update' : 'insert',
            recordId: existing?.id,
            clientTxId,
            payload: { ...record, clientTxId },
          });
          setOfflineQueueCount(readOfflineQueue().length);
          setIncomeData((prev) => {
            const next = [...prev];
            if (editIdx >= 0) next[editIdx] = { ...record, id: existing?.id, clientTxId };
            else next.push({ ...record, clientTxId });
            return next;
          });
          setIncomeEditIdx(-1);
          setLastDate(record.date);
          saveLastDate(record.date);
          showToast('অফলাইনে সংরক্ষিত হয়েছে — নেটওয়ার্ক ফিরলে সিঙ্ক হবে।', 'info');
          return true;
        }

        if (editIdx >= 0 && existing?.id) {
          const { data, error } = await supabase
            .from('income_records')
            .update({
              entry_date: record.date,
              book_no: record.bookNo,
              receipt_range: record.receiptRange,
              category_name: record.sector,
              donor: record.donor,
              amount: record.amount,
            })
            .eq('id', existing.id)
            .select()
            .single();
          if (error) {
            showToast(formatSupabaseError(error), 'error');
            return false;
          }
          const mapped = mapIncomeRow(data as Record<string, unknown>);
          setIncomeData((prev) => prev.map((r, i) => (i === editIdx ? mapped : r)));
        } else {
          const { data, error } = await supabase
            .from('income_records')
            .insert({
              entry_date: record.date,
              book_no: record.bookNo,
              receipt_range: record.receiptRange,
              category_name: record.sector,
              donor: record.donor,
              amount: record.amount,
              client_tx_id: clientTxId,
            })
            .select()
            .single();
          if (error) {
            showToast(formatSupabaseError(error), 'error');
            return false;
          }
          const mapped = mapIncomeRow(data as Record<string, unknown>);
          setIncomeData((prev) => [...prev, mapped]);
        }
      } else {
        setIncomeData((prev) => {
          const next = [...prev];
          if (editIdx >= 0) next[editIdx] = record;
          else next.push(record);
          return next;
        });
      }

      setIncomeEditIdx(-1);
      setLastDate(record.date);
      saveLastDate(record.date);
      showToast(editIdx >= 0 ? 'আয় এন্ট্রি আপডেট হয়েছে।' : 'নতুন আয় সংরক্ষণ হয়েছে।');
      return true;
    });

  const handleDeleteIncome = (idx: number) => {
    if (!canDeleteIncome) {
      showToast('আয় মুছে ফেলার অনুমতি নেই।', 'error');
      return;
    }
    const target = incomeData[idx];
    if (!target) return;

    setConfirmState({
      open: true,
      title: 'আয় এন্ট্রি মুছবেন?',
      message: 'এই আয়ের রেকর্ডটি স্থায়ীভাবে মুছে ফেলা হবে। আপনি কি নিশ্চিত?',
      confirmLabel: 'হ্যাঁ, মুছুন',
      danger: true,
      onConfirm: async () => {
        if (isSupabaseMode && supabase && target.id) {
          if (!isOnline) {
            enqueueOfflineMutation({
              queueId: generateUuidV4(),
              createdAt: new Date().toISOString(),
              entity: 'income',
              op: 'delete',
              recordId: target.id,
            });
            setOfflineQueueCount(readOfflineQueue().length);
          } else {
            const { error } = await supabase.from('income_records').delete().eq('id', target.id);
            if (error) {
              showToast(formatSupabaseError(error), 'error');
              return;
            }
          }
        }
        setIncomeData((prev) => prev.filter((_, i) => i !== idx));
        showToast('আয় এন্ট্রি মুছে ফেলা হয়েছে।', 'info');
      },
    });
  };

  // ---------------------------------------------------------------------------
  // Expense CRUD
  // ---------------------------------------------------------------------------
  const handleSaveExpense = (record: ExpenseRecord, editIdx: number): Promise<boolean> =>
    withSubmitLock(async () => {
      if (editIdx >= 0 && !canEditExpense) {
        showToast('ব্যয় সম্পাদনার অনুমতি নেই।', 'error');
        return false;
      }
      if (editIdx < 0 && !canCreateExpense) {
        showToast('নতুন ব্যয় যুক্ত করার অনুমতি নেই।', 'error');
        return false;
      }

      const clientTxId =
        record.clientTxId ||
        computeClientTxId('exp', [
          record.date,
          record.sector,
          record.receiver,
          record.note,
          record.amount,
          Date.now(),
        ]);
      const existing = editIdx >= 0 ? expenseData[editIdx] : undefined;

      if (isSupabaseMode && supabase) {
        if (!isOnline) {
          enqueueOfflineMutation({
            queueId: generateUuidV4(),
            createdAt: new Date().toISOString(),
            entity: 'expense',
            op: editIdx >= 0 && existing?.id ? 'update' : 'insert',
            recordId: existing?.id,
            clientTxId,
            payload: { ...record, clientTxId },
          });
          setOfflineQueueCount(readOfflineQueue().length);
          setExpenseData((prev) => {
            const next = [...prev];
            if (editIdx >= 0) next[editIdx] = { ...record, id: existing?.id, clientTxId };
            else next.push({ ...record, clientTxId });
            return next;
          });
          setExpenseEditIdx(-1);
          setLastDate(record.date);
          saveLastDate(record.date);
          showToast('অফলাইনে সংরক্ষিত হয়েছে — নেটওয়ার্ক ফিরলে সিঙ্ক হবে।', 'info');
          return true;
        }

        if (editIdx >= 0 && existing?.id) {
          const { data, error } = await supabase
            .from('expense_records')
            .update({
              entry_date: record.date,
              category_name: record.sector,
              receiver: record.receiver,
              note: record.note,
              amount: record.amount,
            })
            .eq('id', existing.id)
            .select()
            .single();
          if (error) {
            showToast(formatSupabaseError(error), 'error');
            return false;
          }
          const mapped = mapExpenseRow(data as Record<string, unknown>);
          setExpenseData((prev) => prev.map((r, i) => (i === editIdx ? mapped : r)));
        } else {
          const { data, error } = await supabase
            .from('expense_records')
            .insert({
              entry_date: record.date,
              category_name: record.sector,
              receiver: record.receiver,
              note: record.note,
              amount: record.amount,
              client_tx_id: clientTxId,
            })
            .select()
            .single();
          if (error) {
            showToast(formatSupabaseError(error), 'error');
            return false;
          }
          const mapped = mapExpenseRow(data as Record<string, unknown>);
          setExpenseData((prev) => [...prev, mapped]);
        }
      } else {
        setExpenseData((prev) => {
          const next = [...prev];
          if (editIdx >= 0) next[editIdx] = record;
          else next.push(record);
          return next;
        });
      }

      setExpenseEditIdx(-1);
      setLastDate(record.date);
      saveLastDate(record.date);
      showToast(editIdx >= 0 ? 'ব্যয় এন্ট্রি আপডেট হয়েছে।' : 'নতুন ব্যয় সংরক্ষণ হয়েছে।');
      return true;
    });

  const handleDeleteExpense = (idx: number) => {
    if (!canDeleteExpense) {
      showToast('ব্যয় মুছে ফেলার অনুমতি নেই।', 'error');
      return;
    }
    const target = expenseData[idx];
    if (!target) return;

    setConfirmState({
      open: true,
      title: 'ব্যয় এন্ট্রি মুছবেন?',
      message: 'এই ব্যয়ের রেকর্ডটি স্থায়ীভাবে মুছে ফেলা হবে। আপনি কি নিশ্চিত?',
      confirmLabel: 'হ্যাঁ, মুছুন',
      danger: true,
      onConfirm: async () => {
        if (isSupabaseMode && supabase && target.id) {
          if (!isOnline) {
            enqueueOfflineMutation({
              queueId: generateUuidV4(),
              createdAt: new Date().toISOString(),
              entity: 'expense',
              op: 'delete',
              recordId: target.id,
            });
            setOfflineQueueCount(readOfflineQueue().length);
          } else {
            const { error } = await supabase.from('expense_records').delete().eq('id', target.id);
            if (error) {
              showToast(formatSupabaseError(error), 'error');
              return;
            }
          }
        }
        setExpenseData((prev) => prev.filter((_, i) => i !== idx));
        showToast('ব্যয় এন্ট্রি মুছে ফেলা হয়েছে।', 'info');
      },
    });
  };

  // ---------------------------------------------------------------------------
  // Monthly CRUD
  // ---------------------------------------------------------------------------
  const handleSaveMonthly = (record: MonthlyRecord, editIdx: number): Promise<boolean> =>
    withSubmitLock(async () => {
      if (!canManageMonthly) {
        showToast('মাসিক হিসাব পরিচালনার অনুমতি নেই।', 'error');
        return false;
      }

      const clientTxId =
        record.clientTxId ||
        computeClientTxId('mon', [
          record.date,
          record.monthYear,
          record.type,
          record.sector,
          record.title,
          record.amount,
          Date.now(),
        ]);
      const existing = editIdx >= 0 ? monthlyData[editIdx] : undefined;

      if (isSupabaseMode && supabase) {
        if (!isOnline) {
          enqueueOfflineMutation({
            queueId: generateUuidV4(),
            createdAt: new Date().toISOString(),
            entity: 'monthly',
            op: editIdx >= 0 && existing?.id ? 'update' : 'insert',
            recordId: existing?.id,
            clientTxId,
            payload: { ...record, clientTxId },
          });
          setOfflineQueueCount(readOfflineQueue().length);
          setMonthlyData((prev) => {
            const next = [...prev];
            if (editIdx >= 0) next[editIdx] = { ...record, id: existing?.id, clientTxId };
            else next.push({ ...record, clientTxId });
            return next;
          });
          setLastDate(record.date);
          saveLastDate(record.date);
          showToast('অফলাইনে সংরক্ষিত হয়েছে — নেটওয়ার্ক ফিরলে সিঙ্ক হবে।', 'info');
          return true;
        }

        if (editIdx >= 0 && existing?.id) {
          const { data, error } = await supabase
            .from('monthly_accounts')
            .update({
              entry_date: record.date,
              month_year: record.monthYear,
              record_type: record.type,
              category_name: record.sector,
              title: record.title,
              amount: record.amount,
            })
            .eq('id', existing.id)
            .select()
            .single();
          if (error) {
            showToast(formatSupabaseError(error), 'error');
            return false;
          }
          const mapped = mapMonthlyRow(data as Record<string, unknown>);
          setMonthlyData((prev) => prev.map((r, i) => (i === editIdx ? mapped : r)));
        } else {
          const { data, error } = await supabase
            .from('monthly_accounts')
            .insert({
              entry_date: record.date,
              month_year: record.monthYear,
              record_type: record.type,
              category_name: record.sector,
              title: record.title,
              amount: record.amount,
              client_tx_id: clientTxId,
            })
            .select()
            .single();
          if (error) {
            showToast(formatSupabaseError(error), 'error');
            return false;
          }
          const mapped = mapMonthlyRow(data as Record<string, unknown>);
          setMonthlyData((prev) => [...prev, mapped]);
        }
      } else {
        setMonthlyData((prev) => {
          const next = [...prev];
          if (editIdx >= 0) next[editIdx] = record;
          else next.push(record);
          return next;
        });
      }

      setLastDate(record.date);
      saveLastDate(record.date);
      showToast(editIdx >= 0 ? 'মাসিক হিসাব আপডেট হয়েছে।' : 'মাসিক হিসাব সংরক্ষণ হয়েছে।');
      return true;
    });

  const handleDeleteMonthly = (idx: number) => {
    if (!canManageMonthly) {
      showToast('মাসিক হিসাব মুছে ফেলার অনুমতি নেই।', 'error');
      return;
    }
    const target = monthlyData[idx];
    if (!target) return;

    setConfirmState({
      open: true,
      title: 'মাসিক এন্ট্রি মুছবেন?',
      message: 'এই মাসিক / প্রারম্ভিক হিসাবটি স্থায়ীভাবে মুছে যাবে। নিশ্চিত?',
      confirmLabel: 'হ্যাঁ, মুছুন',
      danger: true,
      onConfirm: async () => {
        if (isSupabaseMode && supabase && target.id) {
          if (!isOnline) {
            enqueueOfflineMutation({
              queueId: generateUuidV4(),
              createdAt: new Date().toISOString(),
              entity: 'monthly',
              op: 'delete',
              recordId: target.id,
            });
            setOfflineQueueCount(readOfflineQueue().length);
          } else {
            const { error } = await supabase.from('monthly_accounts').delete().eq('id', target.id);
            if (error) {
              showToast(formatSupabaseError(error), 'error');
              return;
            }
          }
        }
        setMonthlyData((prev) => prev.filter((_, i) => i !== idx));
        showToast('মাসিক এন্ট্রি মুছে ফেলা হয়েছে।', 'info');
      },
    });
  };

  // ---------------------------------------------------------------------------
  // Construction CRUD
  // ---------------------------------------------------------------------------
  const handleSaveConstruction = (
    record: ConstructionRecord,
    editIdx: number,
  ): Promise<boolean> =>
    withSubmitLock(async () => {
      if (!canManageConstruction) {
        showToast('নির্মাণ হিসাব পরিচালনার অনুমতি নেই।', 'error');
        return false;
      }

      const clientTxId =
        record.clientTxId ||
        computeClientTxId('con', [
          record.date,
          record.type,
          record.sector,
          record.person,
          record.amount,
          record.note,
          Date.now(),
        ]);
      const existing = editIdx >= 0 ? constructionData[editIdx] : undefined;

      if (isSupabaseMode && supabase) {
        if (!isOnline) {
          enqueueOfflineMutation({
            queueId: generateUuidV4(),
            createdAt: new Date().toISOString(),
            entity: 'construction',
            op: editIdx >= 0 && existing?.id ? 'update' : 'insert',
            recordId: existing?.id,
            clientTxId,
            payload: { ...record, clientTxId },
          });
          setOfflineQueueCount(readOfflineQueue().length);
          setConstructionData((prev) => {
            const next = [...prev];
            if (editIdx >= 0) next[editIdx] = { ...record, id: existing?.id, clientTxId };
            else next.push({ ...record, clientTxId });
            return next;
          });
          setLastDate(record.date);
          saveLastDate(record.date);
          showToast('অফলাইনে সংরক্ষিত হয়েছে — নেটওয়ার্ক ফিরলে সিঙ্ক হবে।', 'info');
          return true;
        }

        if (editIdx >= 0 && existing?.id) {
          const { data, error } = await supabase
            .from('construction_records')
            .update({
              entry_date: record.date,
              record_type: record.type,
              category_name: record.sector,
              person: record.person,
              amount: record.amount,
              note: record.note,
            })
            .eq('id', existing.id)
            .select()
            .single();
          if (error) {
            showToast(formatSupabaseError(error), 'error');
            return false;
          }
          const mapped = mapConstructionRow(data as Record<string, unknown>);
          setConstructionData((prev) => prev.map((r, i) => (i === editIdx ? mapped : r)));
        } else {
          const { data, error } = await supabase
            .from('construction_records')
            .insert({
              entry_date: record.date,
              record_type: record.type,
              category_name: record.sector,
              person: record.person,
              amount: record.amount,
              note: record.note,
              client_tx_id: clientTxId,
            })
            .select()
            .single();
          if (error) {
            showToast(formatSupabaseError(error), 'error');
            return false;
          }
          const mapped = mapConstructionRow(data as Record<string, unknown>);
          setConstructionData((prev) => [...prev, mapped]);
        }
      } else {
        setConstructionData((prev) => {
          const next = [...prev];
          if (editIdx >= 0) next[editIdx] = record;
          else next.push(record);
          return next;
        });
      }

      setLastDate(record.date);
      saveLastDate(record.date);
      showToast(editIdx >= 0 ? 'নির্মাণ হিসাব আপডেট হয়েছে।' : 'নির্মাণ হিসাব সংরক্ষণ হয়েছে।');
      return true;
    });

  const handleDeleteConstruction = (idx: number) => {
    if (!canManageConstruction) {
      showToast('নির্মাণ হিসাব মুছে ফেলার অনুমতি নেই।', 'error');
      return;
    }
    const target = constructionData[idx];
    if (!target) return;

    setConfirmState({
      open: true,
      title: 'নির্মাণ হিসাব মুছবেন?',
      message: 'এই নির্মাণ রেকর্ডটি স্থায়ীভাবে মুছে ফেলা হবে। নিশ্চিত?',
      confirmLabel: 'হ্যাঁ, মুছুন',
      danger: true,
      onConfirm: async () => {
        if (isSupabaseMode && supabase && target.id) {
          if (!isOnline) {
            enqueueOfflineMutation({
              queueId: generateUuidV4(),
              createdAt: new Date().toISOString(),
              entity: 'construction',
              op: 'delete',
              recordId: target.id,
            });
            setOfflineQueueCount(readOfflineQueue().length);
          } else {
            const { error } = await supabase
              .from('construction_records')
              .delete()
              .eq('id', target.id);
            if (error) {
              showToast(formatSupabaseError(error), 'error');
              return;
            }
          }
        }
        setConstructionData((prev) => prev.filter((_, i) => i !== idx));
        showToast('নির্মাণ হিসাব মুছে ফেলা হয়েছে।', 'info');
      },
    });
  };

  // ---------------------------------------------------------------------------
  // Sector CRUD (General & Construction)
  // ---------------------------------------------------------------------------
  const handleAddGeneralSector = async (dir: 'income' | 'expense', name: string) => {
    if (!canManageCategories) {
      showToast('খাত যুক্ত করার অনুমতি নেই।', 'error');
      return;
    }
    const target = dir === 'income' ? incomeSectors : expenseSectors;
    if (target.includes(name)) {
      showToast('এই খাতটি ইতিমধ্যে তালিকায় আছে।', 'error');
      return;
    }

    if (isSupabaseMode && supabase) {
      if (!isOnline) {
        enqueueOfflineMutation({
          queueId: generateUuidV4(),
          createdAt: new Date().toISOString(),
          entity: 'category',
          op: 'insert',
          kind: dir,
          name,
        });
        setOfflineQueueCount(readOfflineQueue().length);
      } else {
        const tbl = dir === 'income' ? 'income_categories' : 'expense_categories';
        const { error } = await supabase
          .from(tbl)
          .insert({ name, sort_order: target.length + 1 });
        if (error) {
          showToast(formatSupabaseError(error), 'error');
          return;
        }
      }
    }

    if (dir === 'income') setIncomeSectors((prev) => [...prev, name]);
    else setExpenseSectors((prev) => [...prev, name]);
    showToast('নতুন খাত যুক্ত হয়েছে।');
  };

  const handleRenameGeneralSector = (dir: 'income' | 'expense', idx: number) => {
    if (!canManageCategories) {
      showToast('খাত পরিবর্তনের অনুমতি নেই।', 'error');
      return;
    }
    const list = dir === 'income' ? incomeSectors : expenseSectors;
    const oldName = list[idx];
    if (!oldName) return;

    setPromptState({
      open: true,
      title: 'খাতের নাম পরিবর্তন',
      label: 'নতুন খাতের নাম লিখুন',
      initialValue: oldName,
      confirmLabel: 'আপডেট করুন',
      onSubmit: async (newName) => {
        if (newName === oldName) return;
        if (list.includes(newName)) {
          showToast('এই খাতটি ইতিমধ্যে আছে।', 'error');
          return;
        }

        if (isSupabaseMode && supabase) {
          if (!isOnline) {
            enqueueOfflineMutation({
              queueId: generateUuidV4(),
              createdAt: new Date().toISOString(),
              entity: 'category',
              op: 'rename',
              kind: dir,
              name: oldName,
              newName,
            });
            setOfflineQueueCount(readOfflineQueue().length);
          } else {
            const { error } = await supabase.rpc('rename_category_cascade', {
              p_kind: dir,
              p_old_name: oldName,
              p_new_name: newName,
            });
            if (error) {
              showToast(formatSupabaseError(error), 'error');
              return;
            }
          }
        }

        if (dir === 'income') {
          setIncomeSectors((prev) => prev.map((s, i) => (i === idx ? newName : s)));
          setIncomeData((prev) =>
            prev.map((r) => (r.sector === oldName ? { ...r, sector: newName } : r)),
          );
        } else {
          setExpenseSectors((prev) => prev.map((s, i) => (i === idx ? newName : s)));
          setExpenseData((prev) =>
            prev.map((r) => (r.sector === oldName ? { ...r, sector: newName } : r)),
          );
        }
        setMonthlyData((prev) =>
          prev.map((r) =>
            r.type === dir && r.sector === oldName ? { ...r, sector: newName } : r,
          ),
        );
        showToast('খাতের নাম সফলভাবে আপডেট হয়েছে।');
      },
    });
  };

  const handleDeleteGeneralSector = (dir: 'income' | 'expense', idx: number) => {
    if (!canManageCategories) {
      showToast('খাত মুছে ফেলার অনুমতি নেই।', 'error');
      return;
    }
    const name = (dir === 'income' ? incomeSectors : expenseSectors)[idx];
    if (!name) return;
    setConfirmState({
      open: true,
      title: `"${name}" খাতটি মুছবেন?`,
      message: 'খাতটি তালিকা থেকে মুছে যাবে, তবে পুরোনো এন্ট্রির তথ্য অক্ষত থাকবে।',
      confirmLabel: 'মুছুন',
      danger: true,
      onConfirm: async () => {
        if (isSupabaseMode && supabase) {
          if (!isOnline) {
            enqueueOfflineMutation({
              queueId: generateUuidV4(),
              createdAt: new Date().toISOString(),
              entity: 'category',
              op: 'delete',
              kind: dir,
              name,
            });
            setOfflineQueueCount(readOfflineQueue().length);
          } else {
            const tbl = dir === 'income' ? 'income_categories' : 'expense_categories';
            const { error } = await supabase.from(tbl).delete().eq('name', name);
            if (error) {
              showToast(formatSupabaseError(error), 'error');
              return;
            }
          }
        }
        if (dir === 'income') setIncomeSectors((prev) => prev.filter((_, i) => i !== idx));
        else setExpenseSectors((prev) => prev.filter((_, i) => i !== idx));
        showToast('খাত মুছে ফেলা হয়েছে।', 'info');
      },
    });
  };

  const handleAddConstructionSector = async (name: string) => {
    if (!canManageCategories) {
      showToast('নির্মাণ খাত যুক্ত করার অনুমতি নেই।', 'error');
      return;
    }
    if (constructionSectors.includes(name)) {
      showToast('এই নির্মাণ খাতটি ইতিমধ্যে আছে।', 'error');
      return;
    }
    if (isSupabaseMode && supabase) {
      if (!isOnline) {
        enqueueOfflineMutation({
          queueId: generateUuidV4(),
          createdAt: new Date().toISOString(),
          entity: 'category',
          op: 'insert',
          kind: 'construction',
          name,
        });
        setOfflineQueueCount(readOfflineQueue().length);
      } else {
        const { error } = await supabase
          .from('construction_categories')
          .insert({ name, sort_order: constructionSectors.length + 1 });
        if (error) {
          showToast(formatSupabaseError(error), 'error');
          return;
        }
      }
    }
    setConstructionSectors((prev) => [...prev, name]);
    showToast('নতুন নির্মাণ খাত যুক্ত হয়েছে।');
  };

  const handleRenameConstructionSector = (idx: number) => {
    if (!canManageCategories) {
      showToast('নির্মাণ খাত পরিবর্তনের অনুমতি নেই।', 'error');
      return;
    }
    const oldName = constructionSectors[idx];
    if (!oldName) return;
    setPromptState({
      open: true,
      title: 'নির্মাণ খাতের নাম পরিবর্তন',
      label: 'নতুন খাতের নাম লিখুন',
      initialValue: oldName,
      confirmLabel: 'আপডেট করুন',
      onSubmit: async (newName) => {
        if (newName === oldName) return;
        if (constructionSectors.includes(newName)) {
          showToast('এই নামের খাত ইতিমধ্যে আছে।', 'error');
          return;
        }
        if (isSupabaseMode && supabase) {
          if (!isOnline) {
            enqueueOfflineMutation({
              queueId: generateUuidV4(),
              createdAt: new Date().toISOString(),
              entity: 'category',
              op: 'rename',
              kind: 'construction',
              name: oldName,
              newName,
            });
            setOfflineQueueCount(readOfflineQueue().length);
          } else {
            const { error } = await supabase.rpc('rename_category_cascade', {
              p_kind: 'construction',
              p_old_name: oldName,
              p_new_name: newName,
            });
            if (error) {
              showToast(formatSupabaseError(error), 'error');
              return;
            }
          }
        }
        setConstructionSectors((prev) => prev.map((s, i) => (i === idx ? newName : s)));
        setConstructionData((prev) =>
          prev.map((r) => (r.sector === oldName ? { ...r, sector: newName } : r)),
        );
        showToast('নির্মাণ খাতের নাম আপডেট হয়েছে।');
      },
    });
  };

  const handleDeleteConstructionSector = (idx: number) => {
    if (!canManageCategories) {
      showToast('নির্মাণ খাত মুছে ফেলার অনুমতি নেই।', 'error');
      return;
    }
    const name = constructionSectors[idx];
    if (!name) return;
    setConfirmState({
      open: true,
      title: `"${name}" খাতটি মুছবেন?`,
      message: 'খাতের তালিকা থেকে মুছে যাবে, তবে পুরোনো নির্মাণ এন্ট্রিগুলো সুরক্ষিত থাকবে।',
      confirmLabel: 'মুছে ফেলুন',
      danger: true,
      onConfirm: async () => {
        if (isSupabaseMode && supabase) {
          if (!isOnline) {
            enqueueOfflineMutation({
              queueId: generateUuidV4(),
              createdAt: new Date().toISOString(),
              entity: 'category',
              op: 'delete',
              kind: 'construction',
              name,
            });
            setOfflineQueueCount(readOfflineQueue().length);
          } else {
            const { error } = await supabase
              .from('construction_categories')
              .delete()
              .eq('name', name);
            if (error) {
              showToast(formatSupabaseError(error), 'error');
              return;
            }
          }
        }
        setConstructionSectors((prev) => prev.filter((_, i) => i !== idx));
        showToast('নির্মাণ খাত মুছে ফেলা হয়েছে।', 'info');
      },
    });
  };

  // ---------------------------------------------------------------------------
  // Settings Save
  // ---------------------------------------------------------------------------
  const handleSaveSettings = async (next: InstitutionSettings) => {
    if (!callerIsSuperAdmin) {
      showToast('শুধুমাত্র Super Admin সেটিংস পরিবর্তন করতে পারবেন।', 'error');
      return;
    }
    if (isSupabaseMode && supabase) {
      setIsSubmitting(true);
      try {
        const { error } = await supabase
          .from('app_settings')
          .update({
            institution_name: next.institutionName || INSTITUTION.name,
            short_name: next.shortName || INSTITUTION.shortName,
            logo_url: next.logoUrl || INSTITUTION.logo,
            address: next.address || INSTITUTION.address,
            mobile: next.mobile || INSTITUTION.mobile,
            office: next.office || INSTITUTION.office,
            notice: next.notice || '',
            print_options: printOptions,
          })
          .eq('setting_key', 'default');
        if (error) {
          showToast(formatSupabaseError(error), 'error');
          return;
        }
      } finally {
        setIsSubmitting(false);
      }
    }
    setSettings(next);
    showToast('সেটিংস সফলভাবে সংরক্ষিত হয়েছে।');
  };

  // ---------------------------------------------------------------------------
  // Backup, Restore & Zero-Loss Migration
  // ---------------------------------------------------------------------------
  const handleMigrateLocalToCloud = async () => {
    if (!isSupabaseMode || !isOnline) {
      showToast('মাইগ্রেশনের জন্য সক্রিয় ইন্টারনেট সংযোগ প্রয়োজন।', 'error');
      return;
    }
    setMigrating(true);
    try {
      const { insertedTotal } = await migrateRecordsToCloud({
        incomeData: localSnapshot.incomeData,
        expenseData: localSnapshot.expenseData,
        monthlyData: localSnapshot.monthlyData,
        constructionData: localSnapshot.constructionData,
        incomeSectors: localSnapshot.incomeSectors,
        expenseSectors: localSnapshot.expenseSectors,
        constructionSectors: localSnapshot.constructionSectors,
      });
      await loadCloudState(cloudProfile);
      showToast(`সফলভাবে ${insertedTotal} টি রেকর্ড ক্লাউডে সিঙ্ক/মাইগ্রেট হয়েছে।`);
    } catch (err) {
      showToast(formatSupabaseError(err, 'লোকাল ডেটা মাইগ্রেশন ব্যর্থ হয়েছে।'), 'error');
    } finally {
      setMigrating(false);
    }
  };

  const handleExportFullBackup = () => {
    downloadJson(`Madrasah_Complete_Backup_${todayIso()}.json`, {
      incomeData,
      expenseData,
      monthlyData,
      incomeSectors,
      expenseSectors,
      settings,
      constructionData,
      constructionSectors,
      printOptions,
      portalState,
      ...(isSupabaseMode ? {} : { users }),
      backupVersion: 4,
      createdAt: new Date().toISOString(),
    });
    showToast('সব তথ্যের পূর্ণাঙ্গ ব্যাকআপ ফাইল (v4) ডাউনলোড শুরু হয়েছে।');
  };

  const handleImportFullBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!Array.isArray(parsed.incomeData) || !Array.isArray(parsed.expenseData)) {
          throw new Error('ব্যাকআপ ফাইলের কাঠামো সঠিক নয়।');
        }
        setConfirmState({
          open: true,
          title: 'ব্যাকআপ ফাইল রিস্টোর করবেন?',
          message: isSupabaseMode
            ? 'ফাইলের হিসাবসমূহ ডুপ্লিকেট ছাড়াই কেন্দ্রীয় Supabase ডেটাবেজে যুক্ত করা হবে।'
            : 'রিস্টোর করলে বর্তমান সংরক্ষিত হিসাবগুলো ব্যাকআপ ফাইলের ডাটা দ্বারা প্রতিস্থাপিত হবে।',
          confirmLabel: 'হ্যাঁ, রিস্টোর করুন',
          onConfirm: async () => {
            if (isSupabaseMode) {
              setMigrating(true);
              try {
                await migrateRecordsToCloud({
                  incomeData: parsed.incomeData,
                  expenseData: parsed.expenseData,
                  monthlyData: Array.isArray(parsed.monthlyData) ? parsed.monthlyData : [],
                  constructionData: Array.isArray(parsed.constructionData)
                    ? parsed.constructionData
                    : [],
                  incomeSectors: Array.isArray(parsed.incomeSectors) ? parsed.incomeSectors : [],
                  expenseSectors: Array.isArray(parsed.expenseSectors) ? parsed.expenseSectors : [],
                  constructionSectors: Array.isArray(parsed.constructionSectors)
                    ? parsed.constructionSectors
                    : [],
                });
                if (parsed.settings && typeof parsed.settings === 'object' && callerIsSuperAdmin) {
                  await handleSaveSettings({ ...settings, ...parsed.settings });
                }
                if (parsed.portalState && typeof parsed.portalState === 'object') {
                  setPortalState(
                    normalizePortalState(parsed.portalState as Partial<MadrasahPortalState>),
                  );
                }
                if (parsed.printOptions && typeof parsed.printOptions === 'object') {
                  setPrintOptions((prev) => ({ ...prev, ...parsed.printOptions }));
                }
                await loadCloudState(cloudProfile);
                showToast('সব তথ্য সফলভাবে ক্লাউডে রিস্টোর হয়েছে।');
              } catch (err) {
                showToast(formatSupabaseError(err), 'error');
              } finally {
                setMigrating(false);
              }
              return;
            }

            setIncomeData(parsed.incomeData);
            setExpenseData(parsed.expenseData);
            if (Array.isArray(parsed.monthlyData)) setMonthlyData(parsed.monthlyData);
            if (Array.isArray(parsed.incomeSectors)) setIncomeSectors(parsed.incomeSectors);
            if (Array.isArray(parsed.expenseSectors)) setExpenseSectors(parsed.expenseSectors);
            if (parsed.settings && typeof parsed.settings === 'object') {
              setSettings((prev) => ({ ...prev, ...parsed.settings }));
            }
            if (parsed.printOptions && typeof parsed.printOptions === 'object') {
              setPrintOptions((prev) => ({ ...prev, ...parsed.printOptions }));
            }
            if (Array.isArray(parsed.constructionData)) {
              setConstructionData(parsed.constructionData);
            }
            if (Array.isArray(parsed.constructionSectors)) {
              setConstructionSectors(parsed.constructionSectors);
            }
            if (parsed.portalState && typeof parsed.portalState === 'object') {
              setPortalState(
                normalizePortalState(parsed.portalState as Partial<MadrasahPortalState>),
              );
            }
            if (Array.isArray(parsed.users) && parsed.users.length > 0) {
              setUsers(parsed.users);
            }
            showToast('সব তথ্য সফলভাবে রিস্টোর করা হয়েছে।');
          },
        });
      } catch {
        showToast('সঠিক JSON ব্যাকআপ ফাইল নির্বাচন করুন।', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleExportConstructionBackup = () => {
    downloadJson(`Madrasah_Construction_Backup_${todayIso()}.json`, {
      constructionData,
      constructionSectors,
      backupType: 'madrasah_construction_only',
      backupVersion: 1,
      createdAt: new Date().toISOString(),
    });
    showToast('নির্মাণ হিসাব ব্যাকআপ ডাউনলোড হয়েছে।');
  };

  const handleImportConstructionBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const { records, sectors } = parseConstructionBackup(parsed);
        setConfirmState({
          open: true,
          title: 'নির্মাণ হিসাব রিস্টোর করবেন?',
          message:
            'রিস্টোর করলে শুধুমাত্র নির্মাণ হিসাব আপডেট হবে। সাধারণ আয়-ব্যয়ে কোনো পরিবর্তন হবে না।',
          confirmLabel: 'রিস্টোর করুন',
          onConfirm: async () => {
            if (isSupabaseMode) {
              setMigrating(true);
              try {
                await migrateRecordsToCloud({
                  incomeData: [],
                  expenseData: [],
                  monthlyData: [],
                  constructionData: records,
                  incomeSectors: [],
                  expenseSectors: [],
                  constructionSectors: sectors,
                });
                await loadCloudState(cloudProfile);
                showToast('নির্মাণ হিসাব ক্লাউডে রিস্টোর হয়েছে।');
              } catch (err) {
                showToast(formatSupabaseError(err), 'error');
              } finally {
                setMigrating(false);
              }
              return;
            }
            setConstructionData(records);
            setConstructionSectors(sectors);
            showToast('নির্মাণ হিসাব সফলভাবে রিস্টোর হয়েছে।');
          },
        });
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'নির্মাণ ব্যাকআপ ফাইলটি সঠিক নয়।',
          'error',
        );
      }
    };
    reader.readAsText(file);
  };

  const handleLoadDemo = () => {
    const applyDemo = async () => {
      const demo = generateDemoData();
      if (isSupabaseMode) {
        setMigrating(true);
        try {
          await migrateRecordsToCloud({
            incomeData: demo.incomeData,
            expenseData: demo.expenseData,
            monthlyData: demo.monthlyData,
            constructionData: demo.constructionData,
            incomeSectors,
            expenseSectors,
            constructionSectors,
          });
          await loadCloudState(cloudProfile);
          showToast('নমুনা মাদ্রাসা হিসাব ক্লাউডে যুক্ত হয়েছে।');
        } catch (err) {
          showToast(formatSupabaseError(err), 'error');
        } finally {
          setMigrating(false);
        }
        return;
      }
      setIncomeData(demo.incomeData);
      setExpenseData(demo.expenseData);
      setMonthlyData(demo.monthlyData);
      setConstructionData(demo.constructionData);
      showToast('নমুনা মাদ্রাসা হিসাব লোড হয়েছে — এখন সকল রিপোর্ট ও A4 প্রিন্ট দেখুন।');
    };

    if (incomeData.length > 0 || expenseData.length > 0 || monthlyData.length > 0) {
      setConfirmState({
        open: true,
        title: 'নমুনা হিসাব লোড করবেন?',
        message: isSupabaseMode
          ? 'বিদ্যমান হিসাবের সাথে নমুনা ডেমো হিসাবসমূহ যুক্ত করা হবে।'
          : 'বর্তমান হিসাবের বদলে ডেমো হিসাব লোড করা হবে। প্রয়োজনে আগে ব্যাকআপ নিয়ে নিন।',
        confirmLabel: 'লোড করুন',
        onConfirm: applyDemo,
      });
    } else {
      applyDemo();
    }
  };

  const handleResetGeneral = () => {
    setConfirmState({
      open: true,
      title: 'সকল সাধারণ হিসাব মুছে ফেলবেন?',
      message:
        'সকল সাধারণ আয়, ব্যয় এবং মাসিক হিসাব মুছে যাবে (নির্মাণ হিসাব অক্ষত থাকবে)। এটি আর ফিরিয়ে আনা যাবে না।',
      confirmLabel: 'সব মুছে ফেলুন',
      danger: true,
      onConfirm: async () => {
        if (isSupabaseMode && supabase) {
          if (!callerIsSuperAdmin && !canRestoreBackup) {
            showToast('সকল সাধারণ হিসাব রিসেট করার অনুমতি নেই।', 'error');
            return;
          }
          const nilId = '00000000-0000-0000-0000-000000000000';
          const [r1, r2, r3] = await Promise.all([
            supabase.from('income_records').delete().neq('id', nilId),
            supabase.from('expense_records').delete().neq('id', nilId),
            supabase.from('monthly_accounts').delete().neq('id', nilId),
          ]);
          const err = r1.error || r2.error || r3.error;
          if (err) {
            showToast(formatSupabaseError(err), 'error');
            return;
          }
        }
        setIncomeData([]);
        setExpenseData([]);
        setMonthlyData([]);
        showToast('সকল সাধারণ হিসাব মুছে ফেলা হয়েছে।', 'info');
      },
    });
  };

  // ---------------------------------------------------------------------------
  // User Management Handlers (Super Admin Controlled)
  // ---------------------------------------------------------------------------
  const handleCreateUser = async (payload: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    role: UserRole;
    permissions: UserPermissions;
  }): Promise<{ ok: boolean; message: string }> => {
    if (!callerIsSuperAdmin) {
      return { ok: false, message: 'শুধুমাত্র Super Admin নতুন ব্যবহারকারী তৈরি করতে পারবেন।' };
    }
    if (!isSupabaseMode) {
      const newUser: UserAccount = {
        id: `usr-${Date.now()}`,
        username: payload.email,
        fullName: payload.fullName,
        phone: payload.phone,
        role: payload.role,
        password: payload.password,
        active: true,
        permissions: payload.permissions,
        createdAt: todayIso(),
      };
      setUsers((prev) => [...prev, newUser]);
      return { ok: true, message: 'নতুন ব্যবহারকারী যুক্ত হয়েছে।' };
    }

    if (!session?.access_token) {
      return { ok: false, message: 'বৈধ সেশন পাওয়া যায়নি।' };
    }

    try {
      const resp = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          email: payload.email,
          password: payload.password,
          full_name: payload.fullName,
          phone: payload.phone,
          role: payload.role,
          permissions: payload.permissions,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        return { ok: false, message: json.error || 'ব্যবহারকারী তৈরি করা যায়নি।' };
      }
      await loadAdminLists(cloudProfile);
      return { ok: true, message: 'নতুন ব্যবহারকারী সফলভাবে তৈরি ও অনুমোদিত হয়েছে।' };
    } catch {
      return { ok: false, message: 'সার্ভারের সাথে সংযোগ করা যায়নি।' };
    }
  };

  const handleApproveUser = async (userId: string) => {
    if (!isSupabaseMode || !supabase || !callerIsSuperAdmin) return;
    const { error } = await supabase
      .from('user_profiles')
      .update({
        is_approved: true,
        is_active: true,
        approved_by: activeProfile.id,
        approved_at: new Date().toISOString(),
      })
      .eq('id', userId);
    if (error) {
      showToast(formatSupabaseError(error), 'error');
      return;
    }
    await loadAdminLists(cloudProfile);
    showToast('ব্যবহারকারী অনুমোদিত হয়েছে।');
  };

  const handleUpdateUserRole = async (userId: string, role: UserRole) => {
    if (!callerIsSuperAdmin) {
      showToast('শুধুমাত্র Super Admin ভূমিকা পরিবর্তন করতে পারবেন।', 'error');
      return;
    }
    const nextDefaultPerms = getDefaultPermissionsForRole(role);
    if (!isSupabaseMode || !supabase) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, role, permissions: nextDefaultPerms } : u,
        ),
      );
      showToast('ব্যবহারকারীর ভূমিকা ও ডিফল্ট অনুমতি আপডেট হয়েছে।');
      return;
    }
    const { error } = await supabase
      .from('user_profiles')
      .update({ role, permissions: nextDefaultPerms })
      .eq('id', userId);
    if (error) {
      showToast(formatSupabaseError(error), 'error');
      return;
    }
    await loadAdminLists(cloudProfile);
    showToast('ব্যবহারকারীর ভূমিকা ও ডিফল্ট অনুমতি আপডেট হয়েছে।');
  };

  const handleUpdateUserPermissions = async (
    userId: string,
    permissions: UserPermissions,
  ) => {
    if (!callerIsSuperAdmin) {
      showToast('শুধুমাত্র Super Admin অনুমতি পরিবর্তন করতে পারবেন।', 'error');
      return;
    }
    if (!isSupabaseMode || !supabase) {
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, permissions } : u)),
      );
      showToast('ব্যবহারকারীর অনুমতিসমূহ সংরক্ষিত হয়েছে।');
      return;
    }
    const { error } = await supabase
      .from('user_profiles')
      .update({ permissions })
      .eq('id', userId);
    if (error) {
      showToast(formatSupabaseError(error), 'error');
      return;
    }
    await loadAdminLists(cloudProfile);
    showToast('ব্যবহারকারীর অনুমতিসমূহ সংরক্ষিত হয়েছে।');
  };

  const handleToggleUserActive = async (userId: string, nextActive: boolean) => {
    if (!isSupabaseMode || !supabase) {
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, active: nextActive } : u)),
      );
      showToast('ব্যবহারকারীর অবস্থা পরিবর্তন করা হয়েছে।', 'info');
      return;
    }
    const { error } = await supabase
      .from('user_profiles')
      .update({ is_active: nextActive })
      .eq('id', userId);
    if (error) {
      showToast(formatSupabaseError(error), 'error');
      return;
    }
    await loadAdminLists(cloudProfile);
    showToast('ব্যবহারকারীর অবস্থা আপডেট হয়েছে।', 'info');
  };

  const handleResetUserPassword = async (
    userId: string,
    nextPassword: string,
  ): Promise<{ ok: boolean; message: string }> => {
    if (!isSupabaseMode) {
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, password: nextPassword } : u)),
      );
      return { ok: true, message: 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।' };
    }

    if (!session?.access_token) {
      return { ok: false, message: 'বৈধ সেশন পাওয়া যায়নি।' };
    }
    try {
      const resp = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/password`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ password: nextPassword }),
      });
      const json = (await resp.json().catch(() => ({}))) as { error?: string };
      if (!resp.ok) {
        return { ok: false, message: json.error || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।' };
      }
      return { ok: true, message: 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।' };
    } catch {
      return { ok: false, message: 'সার্ভারের সাথে সংযোগ করা যায়নি।' };
    }
  };

  const handleDeleteUser = (userId: string) => {
    setConfirmState({
      open: true,
      title: 'ব্যবহারকারী মুছবেন?',
      message: 'এই ব্যবহারকারীর অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলা হবে। নিশ্চিত?',
      confirmLabel: 'মুছুন',
      danger: true,
      onConfirm: async () => {
        if (!isSupabaseMode) {
          setUsers((prev) => prev.filter((u) => u.id !== userId));
          showToast('ব্যবহারকারী মুছে ফেলা হয়েছে।', 'info');
          return;
        }
        if (!session?.access_token) return;
        const resp = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        const json = (await resp.json().catch(() => ({}))) as { error?: string };
        if (!resp.ok) {
          showToast(json.error || 'ব্যবহারকারী মুছে ফেলা যায়নি।', 'error');
          return;
        }
        await loadAdminLists(cloudProfile);
        showToast('ব্যবহারকারী মুছে ফেলা হয়েছে।', 'info');
      },
    });
  };

  // ---------------------------------------------------------------------------
  // Gate Screens (Supabase Auth / Pending Approval / Local Lock)
  // ---------------------------------------------------------------------------
  if (isSupabaseMode && authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-4 text-sm font-semibold text-slate-700 shadow-xs">
          নিরাপদ ক্লাউড সেশন যাচাই করা হচ্ছে...
        </div>
      </div>
    );
  }

  if (isSupabaseMode && !session) {
    if (!showLoginGate) {
      return (
        <PublicPortalShell
          settings={settings}
          portalState={portalState}
          onOpenLogin={() => setShowLoginGate(true)}
          onSubmitAdmission={handleSubmitPublicAdmission}
        />
      );
    }
    return (
      <AuthScreen
        settings={settings}
        pendingProfile={null}
        authError={authError}
        loading={authSubmitting}
        onSignIn={handleSignIn}
        onRefreshProfile={handleRefreshProfile}
        onSignOut={handleSignOut}
        onBackToPublic={() => setShowLoginGate(false)}
      />
    );
  }

  if (
    isSupabaseMode &&
    session &&
    (!cloudProfile || !cloudProfile.isApproved || !cloudProfile.isActive)
  ) {
    const pendingView: UserProfile = cloudProfile || {
      id: session.user.id,
      email: session.user.email || '',
      fullName: String(session.user.user_metadata?.full_name || 'নতুন ব্যবহারকারী'),
      phone: '',
      role: 'viewer',
      isApproved: false,
      isActive: true,
      permissions: DEFAULT_VIEWER_PERMISSIONS,
      createdAt: session.user.created_at || new Date().toISOString(),
    };

    return (
      <AuthScreen
        settings={settings}
        pendingProfile={pendingView}
        authError={authError}
        loading={authSubmitting}
        onSignIn={handleSignIn}
        onRefreshProfile={handleRefreshProfile}
        onSignOut={handleSignOut}
        onBackToPublic={() => setShowLoginGate(false)}
      />
    );
  }

  if (!isSupabaseMode && isLocked) {
    if (!showLoginGate) {
      return (
        <PublicPortalShell
          settings={settings}
          portalState={portalState}
          onOpenLogin={() => setShowLoginGate(true)}
          onSubmitAdmission={handleSubmitPublicAdmission}
        />
      );
    }
    return (
      <LockScreen
        settings={settings}
        users={users}
        cloudSyncStatus={cloudSyncStatus}
        cloudError={cloudError}
        onGoogleSignIn={handleConnectCloudGoogle}
        onUnlock={handleUnlockApp}
        onBackToPublic={() => setShowLoginGate(false)}
      />
    );
  }

  return (
    <>
      <div className="no-print min-h-screen flex bg-[#f4f6f8] text-slate-900">
        <Sidebar
          activePage={activePage}
          mobileOpen={mobileMenuOpen}
          settings={settings}
          userRole={activeProfile.role}
          canViewReports={canViewReports}
          canAccessBackup={canAccessBackup}
          canAccessMigration={canAccessMigration}
          isSupabaseMode={isSupabaseMode}
          onSelectPage={navigateTo}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onLockOrLogout={handleSignOut}
        />

        <div className="flex-1 min-w-0 flex flex-col min-h-screen">
          <Topbar
            settings={settings}
            profile={activeProfile}
            canCreateIncome={canCreateIncome}
            canCreateExpense={canCreateExpense}
            isSupabaseMode={isSupabaseMode}
            cloudSyncStatus={cloudSyncStatus}
            onOpenCloudSync={() => navigateTo('backup')}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onNavigate={navigateTo}
            onQuickAction={handleQuickEntry}
            onLockOrLogout={handleSignOut}
          />

          <OfflineSyncBanner
            isOnline={isOnline}
            isSupabaseMode={isSupabaseMode}
            pendingCount={offlineQueueCount}
            isSyncing={isSyncing || cloudDataLoading}
            onSyncNow={handleSyncNow}
          />

          {!isSupabaseMode && !cloudUser && (
            <div className="no-print border-b border-emerald-200/90 bg-emerald-50/80 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
              <span className="font-medium leading-relaxed">
                আপনার সব হিসাব ও ছবি স্থায়ীভাবে জিমেইল অ্যাকাউন্টে জমা রাখতে একবার যুক্ত করুন — অন্য যেকোনো ফোন/কম্পিউটার থেকে দেখা যাবে।
              </span>
              <button
                type="button"
                disabled={cloudSyncStatus === 'connecting'}
                onClick={handleConnectCloudGoogle}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white hover:bg-emerald-900 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 transition-all active:scale-[0.98]"
              >
                {cloudSyncStatus === 'connecting' ? 'সংযোগ হচ্ছে...' : 'জিমেইল দিয়ে চালু করুন'}
              </button>
            </div>
          )}

          <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
            {activePage === 'portal' && (
              <MadrasahPortalView
                settings={settings}
                portalState={portalState}
                canManage={callerIsSuperAdmin || activeProfile.role === 'admin'}
                heroImageUrl={settings.heroImageUrl}
                cloudConnected={Boolean(cloudUser) && cloudReadyToPushRef.current}
                cloudSyncStatus={cloudSyncStatus}
                onSetHeroImage={(url) =>
                  setSettings((prev) => ({ ...prev, heroImageUrl: url }))
                }
                onConnectCloudGoogle={handleConnectCloudGoogle}
                onPublishPortalNow={() => {
                  void pushAllToCloud('গ্যালারি ও পাবলিক পোর্টাল প্রকাশ').then((ok) => {
                    if (ok) {
                      showToast('সব ছবি ও তথ্য সবার জন্য ক্লাউডে প্রকাশিত হয়েছে।');
                    } else {
                      showToast('প্রকাশ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
                    }
                  });
                }}
                onUpdateGallery={(gallery) =>
                  setPortalState((prev) => ({ ...prev, gallery }))
                }
                onUpdateAchievements={(achievements) =>
                  setPortalState((prev) => ({ ...prev, achievements }))
                }
                onNavigate={navigateTo}
                onNotify={showToast}
              />
            )}

            {activePage === 'students' && (
              <StudentManagementView
                settings={settings}
                portalState={portalState}
                canManage={callerIsSuperAdmin || activeProfile.role === 'admin'}
                openAdmissionNonce={openAdmissionNonce}
                onUpdateStudents={(students) =>
                  setPortalState((prev) => ({ ...prev, students }))
                }
                onUpdateAdmissions={(admissions) =>
                  setPortalState((prev) => ({ ...prev, admissions }))
                }
                onUpdateBooks={(books) =>
                  setPortalState((prev) => ({ ...prev, books }))
                }
                onAddSmsLog={(sms) =>
                  setPortalState((prev) => ({ ...prev, smsLogs: [sms, ...prev.smsLogs] }))
                }
                onNotify={showToast}
              />
            )}

            {activePage === 'staff' && (
              <StaffManagementView
                settings={settings}
                portalState={portalState}
                canManage={callerIsSuperAdmin || activeProfile.role === 'admin'}
                onUpdateTeachers={(teachers) =>
                  setPortalState((prev) => ({ ...prev, teachers }))
                }
                onUpdateLeaves={(leaveRequests) =>
                  setPortalState((prev) => ({ ...prev, leaveRequests }))
                }
                onUpdatePayroll={(payroll) =>
                  setPortalState((prev) => ({ ...prev, payroll }))
                }
                onUpdateRequisitions={(requisitions) =>
                  setPortalState((prev) => ({ ...prev, requisitions }))
                }
                onUpdateStore={(storeItems) =>
                  setPortalState((prev) => ({ ...prev, storeItems }))
                }
                onUpdateTasks={(staffTasks) =>
                  setPortalState((prev) => ({ ...prev, staffTasks }))
                }
                onNotify={showToast}
              />
            )}

            {activePage === 'routine' && (
              <RoutineManagementView
                portalState={portalState}
                canManage={callerIsSuperAdmin || activeProfile.role === 'admin'}
                onUpdateRoutine={(routineSlots) =>
                  setPortalState((prev) => ({ ...prev, routineSlots }))
                }
                onUpdateProxy={(proxyClasses) =>
                  setPortalState((prev) => ({ ...prev, proxyClasses }))
                }
                onNotify={showToast}
              />
            )}

            {activePage === 'academics' && (
              <SyllabusLessonView
                portalState={portalState}
                canManage={callerIsSuperAdmin || activeProfile.role === 'admin'}
                onUpdateSyllabus={(syllabus) =>
                  setPortalState((prev) => ({ ...prev, syllabus }))
                }
                onUpdateLessons={(lessonPlans) =>
                  setPortalState((prev) => ({ ...prev, lessonPlans }))
                }
                onUpdateOnlineClasses={(onlineClasses) =>
                  setPortalState((prev) => ({ ...prev, onlineClasses }))
                }
                onUpdateMcq={(mcqQuestions) =>
                  setPortalState((prev) => ({ ...prev, mcqQuestions }))
                }
                onUpdateEvents={(events) =>
                  setPortalState((prev) => ({ ...prev, events }))
                }
                onNotify={showToast}
              />
            )}

            {activePage === 'attendance' && (
              <AttendanceManagementView
                settings={settings}
                portalState={portalState}
                canManage={
                  callerIsSuperAdmin ||
                  activeProfile.role === 'admin' ||
                  activeProfile.role === 'accountant'
                }
                onUpdateAttendance={(attendance) =>
                  setPortalState((prev) => ({ ...prev, attendance }))
                }
                onAddSmsLog={(sms) =>
                  setPortalState((prev) => ({ ...prev, smsLogs: [sms, ...prev.smsLogs] }))
                }
                onMarkSmsSent={(smsId) =>
                  setPortalState((prev) => ({
                    ...prev,
                    smsLogs: prev.smsLogs.map((s) =>
                      s.id === smsId ? { ...s, status: 'কপি/প্রেরিত' } : s,
                    ),
                  }))
                }
                onNotify={showToast}
              />
            )}

            {activePage === 'campus' && (
              <CampusManagementView
                portalState={portalState}
                canManage={callerIsSuperAdmin || activeProfile.role === 'admin'}
                onUpdateStudents={(students) =>
                  setPortalState((prev) => ({ ...prev, students }))
                }
                onUpdateTeachers={(teachers) =>
                  setPortalState((prev) => ({ ...prev, teachers }))
                }
                onUpdateNotices={(notices) =>
                  setPortalState((prev) => ({ ...prev, notices }))
                }
                onNotify={showToast}
              />
            )}

            {activePage === 'dashboard' && (
              <DashboardView
                incomeData={incomeData}
                expenseData={expenseData}
                monthlyData={monthlyData}
                constructionData={constructionData}
                settings={settings}
                pendingAdmissionsCount={
                  portalState.admissions.filter((a) => a.status === 'অপেক্ষমান').length
                }
                studentCount={portalState.students.filter((s) => s.status === 'সক্রিয়').length}
                canCreateIncome={canCreateIncome}
                canCreateExpense={canCreateExpense}
                canLoadDemo={canCreateIncome && canCreateExpense}
                onNavigate={navigateTo}
                onOpenAdmission={() => {
                  setOpenAdmissionNonce((n) => n + 1);
                  navigateTo('students');
                }}
                onQuickEntry={handleQuickEntry}
                onLoadDemo={handleLoadDemo}
              />
            )}

            {activePage === 'income' && (
              <IncomeManagerView
                records={incomeData}
                sectors={incomeSectors}
                lastDate={lastDate}
                editIndex={incomeEditIdx}
                initialTab={incomeInitialTab}
                canCreate={canCreateIncome}
                canEdit={canEditIncome}
                canDelete={canDeleteIncome}
                canViewReports={canViewReports}
                submitting={isSubmitting}
                onSetEditIndex={setIncomeEditIdx}
                onSave={handleSaveIncome}
                onDelete={handleDeleteIncome}
                onPrintReport={setPreviewSpec}
              />
            )}

            {activePage === 'expense' && (
              <ExpenseManagerView
                records={expenseData}
                sectors={expenseSectors}
                lastDate={lastDate}
                editIndex={expenseEditIdx}
                initialTab={expenseInitialTab}
                canCreate={canCreateExpense}
                canEdit={canEditExpense}
                canDelete={canDeleteExpense}
                canViewReports={canViewReports}
                submitting={isSubmitting}
                onSetEditIndex={setExpenseEditIdx}
                onSave={handleSaveExpense}
                onDelete={handleDeleteExpense}
                onPrintReport={setPreviewSpec}
              />
            )}

            {activePage === 'monthly' && (
              <MonthlyView
                records={monthlyData}
                incomeSectors={incomeSectors}
                expenseSectors={expenseSectors}
                lastDate={lastDate}
                canManage={canManageMonthly}
                submitting={isSubmitting}
                onSave={handleSaveMonthly}
                onDelete={handleDeleteMonthly}
              />
            )}

            {activePage === 'construction' && (
              <ConstructionView
                records={constructionData}
                sectors={constructionSectors}
                lastDate={lastDate}
                printOptions={printOptions}
                settings={settings}
                canManage={canManageConstruction}
                canManageCategories={canManageCategories}
                canViewReports={canViewReports}
                submitting={isSubmitting}
                onSaveRecord={handleSaveConstruction}
                onDeleteRecord={handleDeleteConstruction}
                onAddSector={handleAddConstructionSector}
                onRenameSector={handleRenameConstructionSector}
                onDeleteSector={handleDeleteConstructionSector}
                onPrint={setPreviewSpec}
              />
            )}

            {activePage === 'sectors' && (
              <SectorsView
                incomeSectors={incomeSectors}
                expenseSectors={expenseSectors}
                constructionSectors={constructionSectors}
                canManage={canManageCategories}
                onAddGeneralSector={handleAddGeneralSector}
                onRenameGeneralSector={handleRenameGeneralSector}
                onDeleteGeneralSector={handleDeleteGeneralSector}
                onAddConstructionSector={handleAddConstructionSector}
                onRenameConstructionSector={handleRenameConstructionSector}
                onDeleteConstructionSector={handleDeleteConstructionSector}
              />
            )}

            {activePage === 'reports' && canViewReports && (
              <ReportsView
                incomeData={incomeData}
                expenseData={expenseData}
                monthlyData={monthlyData}
                incomeSectors={incomeSectors}
                expenseSectors={expenseSectors}
                printOptions={printOptions}
                settings={settings}
                onPrintOptionsChange={setPrintOptions}
                onPrint={setPreviewSpec}
              />
            )}

            {activePage === 'vouchers' && canViewReports && (
              <VouchersView
                incomeData={incomeData}
                expenseData={expenseData}
                constructionData={constructionData}
                onPrint={setPreviewSpec}
              />
            )}

            {activePage === 'super-admin' && callerIsSuperAdmin && (
              <SuperAdminPanelView
                currentProfile={activeProfile}
                profiles={effectiveProfiles}
                auditLogs={auditLogs}
                incomeData={incomeData}
                expenseData={expenseData}
                monthlyData={monthlyData}
                constructionData={constructionData}
                incomeSectors={incomeSectors}
                expenseSectors={expenseSectors}
                constructionSectors={constructionSectors}
                settings={settings}
                printOptions={printOptions}
                isSupabaseMode={isSupabaseMode}
                isOnline={isOnline}
                offlineQueueCount={offlineQueueCount}
                adminApiAvailable={adminApiAvailable}
                loading={adminLoading}
                submitting={isSubmitting}
                migrating={migrating}
                localMigrationCounts={localMigrationCounts}
                onRefresh={() => loadAdminLists(cloudProfile)}
                onCreateUser={handleCreateUser}
                onApproveUser={handleApproveUser}
                onUpdateRole={handleUpdateUserRole}
                onUpdatePermissions={handleUpdateUserPermissions}
                onToggleActive={handleToggleUserActive}
                onResetPassword={handleResetUserPassword}
                onDeleteUser={handleDeleteUser}
                onSaveSettings={handleSaveSettings}
                onPrintOptionsChange={setPrintOptions}
                onMigrateLocalToCloud={handleMigrateLocalToCloud}
                onExportFullBackup={handleExportFullBackup}
                onImportFullBackup={handleImportFullBackup}
                onExportConstructionBackup={handleExportConstructionBackup}
                onImportConstructionBackup={handleImportConstructionBackup}
                onLoadDemo={handleLoadDemo}
                onResetGeneral={handleResetGeneral}
                onOpenMigration={() => navigateTo('migration')}
              />
            )}

            {activePage === 'migration' && canAccessMigration && (
              <DataMigrationView
                isSupabaseMode={isSupabaseMode}
                isOnline={isOnline}
                canRestore={canAccessMigration}
                canManageCategories={canManageCategories}
                canManageSettings={callerIsSuperAdmin}
                existingState={{
                  incomeData,
                  expenseData,
                  monthlyData,
                  constructionData,
                  incomeSectors,
                  expenseSectors,
                  constructionSectors,
                  settings,
                }}
                localSnapshot={localSnapshot}
                onCommitLocalState={(next) => {
                  setIncomeData(next.incomeData);
                  setExpenseData(next.expenseData);
                  setMonthlyData(next.monthlyData);
                  setConstructionData(next.constructionData);
                  setIncomeSectors(next.incomeSectors);
                  setExpenseSectors(next.expenseSectors);
                  setConstructionSectors(next.constructionSectors);
                  setSettings(next.settings);
                }}
                onReloadCloud={async () => {
                  await loadCloudState(cloudProfile);
                }}
                onNotify={showToast}
              />
            )}

            {activePage === 'audit' && callerIsSuperAdmin && (
              <AuditLogsView
                logs={auditLogs}
                loading={adminLoading}
                onRefresh={() => loadAdminLists(cloudProfile)}
              />
            )}

            {activePage === 'users' && callerIsSuperAdmin && (
              <UsersView
                profiles={effectiveProfiles}
                currentProfile={activeProfile}
                isSupabaseMode={isSupabaseMode}
                adminApiAvailable={adminApiAvailable}
                loading={adminLoading}
                onRefresh={() => loadAdminLists(cloudProfile)}
                onCreateUser={handleCreateUser}
                onApproveUser={handleApproveUser}
                onUpdateRole={handleUpdateUserRole}
                onUpdatePermissions={handleUpdateUserPermissions}
                onToggleActive={handleToggleUserActive}
                onResetPassword={handleResetUserPassword}
                onDeleteUser={handleDeleteUser}
                onLockOrLogout={handleSignOut}
              />
            )}

            {activePage === 'backup' && canAccessBackup && (
              <BackupView
                counts={{
                  income: incomeData.length,
                  expense: expenseData.length,
                  monthly: monthlyData.length,
                  construction: constructionData.length,
                }}
                portalCounts={countPortalRecords(portalState)}
                lastSavedAt={cloudLastSavedAt || lastPortalSavedAt}
                storageProtected={storageProtected || Boolean(cloudUser && cloudSyncStatus === 'synced')}
                cloudSyncSection={
                  <CloudSyncCard
                    cloudUserEmail={cloudUser?.email || null}
                    cloudUserName={cloudUser?.displayName || null}
                    cloudRole={cloudRole}
                    cloudSyncStatus={cloudSyncStatus}
                    cloudLastSavedAt={cloudLastSavedAt}
                    cloudRevision={cloudRevision}
                    cloudError={cloudError}
                    isOnline={isOnline}
                    onConnectGoogle={handleConnectCloudGoogle}
                    onSyncPushNow={() => {
                      void pushAllToCloud('ম্যানুয়াল ক্লাউড সংরক্ষণ').then((ok) => {
                        if (ok) showToast('সব তথ্য সফলভাবে ক্লাউডে সংরক্ষিত হয়েছে।');
                      });
                    }}
                    onPullFromCloud={() => {
                      void pullFromCloud(false).then(() => {
                        showToast('ক্লাউড থেকে সর্বশেষ তথ্য আনা হয়েছে।', 'info');
                      });
                    }}
                    onEmailBackup={() => {
                      handleExportFullBackup();
                      const targetEmail = cloudUser?.email || 'jamiahasania2018@gmail.com';
                      const subject = encodeURIComponent(
                        `মাদ্রাসা হিসাব ও ক্যাম্পাস ব্যাকআপ (${todayIso()})`,
                      );
                      const body = encodeURIComponent(
                        `আসসালামু আলাইকুম,\n\n${settings.institutionName || 'জামিয়া হাসানিয়া কওমী মাদ্রাসা ও এতিমখানা'}-এর পূর্ণাঙ্গ ব্যাকআপ ফাইলটি এই ডিভাইসে ডাউনলোড হয়েছে।\n\n• আয় এন্ট্রি: ${incomeData.length} টি\n• ব্যয় এন্ট্রি: ${expenseData.length} টি\n• মাসিক হিসাব: ${monthlyData.length} টি\n• নির্মাণ তহবিল: ${constructionData.length} টি\n• শিক্ষার্থী: ${portalState.students.length} জন\n• গ্যালারি ছবি: ${portalState.gallery.length} টি\n\nনিরাপদ কপি রাখার জন্য ডাউনলোডকৃত JSON ফাইলটি এই ইমেইলে অ্যাটাচ করে নিজের জিমেইলে পাঠিয়ে দিন।`,
                      );
                      const link = document.createElement('a');
                      link.href = `mailto:${targetEmail}?subject=${subject}&body=${body}`;
                      link.click();
                      showToast(
                        'ব্যাকআপ ফাইল ডাউনলোড হয়েছে — জিমেইল খুলে ফাইলটি সংযুক্ত (Attach) করে নিজেকে পাঠিয়ে রাখুন।',
                      );
                    }}
                    onDisconnect={() => void handleDisconnectCloud()}
                  />
                }
                localMigrationCounts={localMigrationCounts}
                isSupabaseMode={isSupabaseMode}
                canWrite={callerIsSuperAdmin || canRestoreBackup}
                canExport={callerIsSuperAdmin || canExportBackup}
                canRestore={callerIsSuperAdmin || canRestoreBackup}
                migrating={migrating}
                onMigrateLocalToCloud={handleMigrateLocalToCloud}
                onExportFullBackup={handleExportFullBackup}
                onEmailBackup={() => {
                  handleExportFullBackup();
                  const targetEmail = cloudUser?.email || 'jamiahasania2018@gmail.com';
                  const subject = encodeURIComponent(
                    `মাদ্রাসা হিসাব ও ক্যাম্পাস ব্যাকআপ (${todayIso()})`,
                  );
                  const body = encodeURIComponent(
                    `আসসালামু আলাইকুম,\n\n${settings.institutionName || 'জামিয়া হাসানিয়া কওমী মাদ্রাসা ও এতিমখানা'}-এর পূর্ণাঙ্গ ব্যাকআপ ফাইলটি এই ডিভাইসে ডাউনলোড হয়েছে।\n\n• আয় এন্ট্রি: ${incomeData.length} টি\n• ব্যয় এন্ট্রি: ${expenseData.length} টি\n• মাসিক হিসাব: ${monthlyData.length} টি\n• নির্মাণ তহবিল: ${constructionData.length} টি\n• শিক্ষার্থী: ${portalState.students.length} জন\n• গ্যালারি ছবি: ${portalState.gallery.length} টি\n\nনিরাপদ কপি রাখার জন্য ডাউনলোডকৃত JSON ফাইলটি এই ইমেইলে অ্যাটাচ করে নিজের জিমেইলে পাঠিয়ে দিন।`,
                  );
                  const link = document.createElement('a');
                  link.href = `mailto:${targetEmail}?subject=${subject}&body=${body}`;
                  link.click();
                  showToast(
                    'ব্যাকআপ ফাইল ডাউনলোড হয়েছে — জিমেইল খুলে ফাইলটি সংযুক্ত (Attach) করে নিজেকে পাঠিয়ে রাখুন।',
                  );
                }}
                onImportFullBackup={handleImportFullBackup}
                onExportConstructionBackup={handleExportConstructionBackup}
                onImportConstructionBackup={handleImportConstructionBackup}
                onLoadDemo={handleLoadDemo}
                onResetGeneral={handleResetGeneral}
                onOpenMigration={() => navigateTo('migration')}
              />
            )}

            {activePage === 'settings' && (
              <SettingsView
                settings={settings}
                printOptions={printOptions}
                isSuperAdmin={callerIsSuperAdmin}
                isSupabaseMode={isSupabaseMode}
                submitting={isSubmitting}
                onSaveSettings={handleSaveSettings}
                onPrintOptionsChange={setPrintOptions}
              />
            )}
          </main>

          <footer className="border-t border-slate-200 bg-white px-4 sm:px-8 py-3 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-16 lg:mb-0">
            <span>{settings.institutionName || INSTITUTION.name}</span>
            <span>
              ডেভেলপমেন্ট ও সিস্টেম ডিজাইন: {INSTITUTION.developerName} ({INSTITUTION.developerPhone})
            </span>
          </footer>
        </div>
      </div>

      <MobileBottomNav
        activePage={activePage}
        canViewReports={canViewReports}
        onSelectPage={navigateTo}
        onOpenDrawer={() => setMobileMenuOpen(true)}
      />

      <PrintPreviewModal
        spec={previewSpec}
        options={printOptions}
        settings={settings}
        onOptionsChange={setPrintOptions}
        onClose={() => setPreviewSpec(null)}
        onPrint={() => previewSpec && triggerPrint(previewSpec)}
      />

      {/* Hidden A4 Print Root rendered only for @media print */}
      <div id="print-root" className="hidden print:block">
        {activePrintSpec && (
          <A4PrintSheets
            spec={activePrintSpec}
            options={printOptions}
            settings={settings}
          />
        )}
      </div>

      <ConfirmModal
        state={confirmState}
        onClose={() => setConfirmState((prev) => ({ ...prev, open: false }))}
      />

      <PromptModal
        state={promptState}
        onClose={() => setPromptState((prev) => ({ ...prev, open: false }))}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}
