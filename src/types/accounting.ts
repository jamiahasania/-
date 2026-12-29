export type NavPageId =
  | 'portal'
  | 'campus'
  | 'students'
  | 'staff'
  | 'routine'
  | 'academics'
  | 'attendance'
  | 'dashboard'
  | 'income'
  | 'expense'
  | 'monthly'
  | 'construction'
  | 'sectors'
  | 'reports'
  | 'vouchers'
  | 'super-admin'
  | 'migration'
  | 'audit'
  | 'users'
  | 'backup'
  | 'settings';

export type UserRole = 'super_admin' | 'admin' | 'accountant' | 'viewer';

export interface UserPermissions {
  can_create_income: boolean;
  can_edit_income: boolean;
  can_delete_income: boolean;
  can_create_expense: boolean;
  can_edit_expense: boolean;
  can_delete_expense: boolean;
  can_manage_monthly: boolean;
  can_manage_construction: boolean;
  can_manage_categories: boolean;
  can_view_reports: boolean;
  can_export_backup: boolean;
  can_restore_backup: boolean;
}

export type EditorPermissions = UserPermissions;

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  isApproved: boolean;
  isActive: boolean;
  permissions: UserPermissions;
  approvedBy?: string | null;
  approvedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

// Local fallback account model
export interface UserAccount {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  password: string;
  active: boolean;
  phone?: string;
  permissions?: UserPermissions;
  createdAt: string;
}

export interface IncomeRecord {
  id?: string;
  legacyId?: string;
  date: string;
  bookNo: string;
  receiptRange: string;
  sector: string;
  donor: string;
  amount: number;
  clientTxId?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface ExpenseRecord {
  id?: string;
  legacyId?: string;
  date: string;
  sector: string;
  receiver: string;
  note: string;
  amount: number;
  clientTxId?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface MonthlyRecord {
  id?: string;
  legacyId?: string;
  date: string;
  monthYear: string;
  type: 'income' | 'expense';
  sector: string;
  title: string;
  amount: number;
  clientTxId?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface ConstructionRecord {
  id?: string;
  legacyId?: string;
  voucherNo?: string;
  date: string;
  type: 'income' | 'expense';
  sector: string;
  person: string;
  amount: number;
  note: string;
  clientTxId?: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface AuditLogRecord {
  id: string;
  tableName: string;
  recordId: string | null;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  oldData: Record<string, unknown> | null;
  newData: Record<string, unknown> | null;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  createdAt: string;
}

export interface InstitutionSettings {
  id?: string;
  notice: string;
  institutionName?: string;
  shortName?: string;
  logoUrl?: string;
  heroImageUrl?: string;
  address?: string;
  mobile?: string;
  office?: string;
  allowPublicSignup?: boolean;
}

export interface PrintOptions {
  showBismillah: boolean;
  showWatermark: boolean;
  showWords: boolean;
  signatureCount: 2 | 3;
}

export interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

export interface ConfirmDialogState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

export interface PromptDialogState {
  open: boolean;
  title: string;
  label: string;
  initialValue: string;
  confirmLabel?: string;
  onSubmit: (value: string) => void;
}

export interface LedgerRow {
  type: 'income' | 'expense';
  date: string;
  bookNo: string;
  receiptRange: string;
  sector: string;
  details: string;
  receiver?: string;
  note?: string;
  amount: number;
  source?: 'daily' | 'monthly';
}

export interface AnnualMonthRow {
  monthIndex: number;
  monthName: string;
  income: number;
  expense: number;
}

export interface SectorSingleRow {
  sector: string;
  count: number;
  share: number;
  amount: number;
}

export interface SectorCombinedRow {
  sector: string;
  count: number;
  income: number;
  expense: number;
}

export type OfflineMutation =
  | {
      queueId: string;
      createdAt: string;
      entity: 'income' | 'expense' | 'monthly' | 'construction';
      op: 'insert' | 'update' | 'delete';
      recordId?: string;
      clientTxId?: string;
      payload?: unknown;
    }
  | {
      queueId: string;
      createdAt: string;
      entity: 'category';
      op: 'insert' | 'rename' | 'delete';
      kind: 'income' | 'expense' | 'construction';
      name: string;
      newName?: string;
    };

export type PrintSpec =
  | {
      kind: 'general-detailed';
      title: string;
      subtitle: string;
      category: 'income' | 'expense' | 'both';
      rows: LedgerRow[];
      totalIncome: number;
      totalExpense: number;
    }
  | {
      kind: 'general-annual';
      title: string;
      subtitle?: string;
      category?: 'income' | 'expense' | 'both';
      year: string;
      months: AnnualMonthRow[];
      totalIncome: number;
      totalExpense: number;
    }
  | {
      kind: 'general-sector-single';
      title: string;
      subtitle: string;
      direction: 'income' | 'expense';
      rows: SectorSingleRow[];
      total: number;
    }
  | {
      kind: 'general-sector-combined';
      title: string;
      subtitle: string;
      rows: SectorCombinedRow[];
      totalIncome: number;
      totalExpense: number;
    }
  | {
      kind: 'construction-detailed';
      title: string;
      subtitle: string;
      category?: 'income' | 'expense' | 'both';
      rows: ConstructionRecord[];
      totalIncome: number;
      totalExpense: number;
    }
  | {
      kind: 'construction-sector-combined';
      title: string;
      subtitle: string;
      category?: 'income' | 'expense' | 'both';
      rows: SectorCombinedRow[];
      totalIncome: number;
      totalExpense: number;
    }
  | {
      kind: 'construction-voucher';
      record: ConstructionRecord;
      voucherNo: string;
    }
  | {
      kind: 'general-voucher';
      voucherType: 'income' | 'expense';
      voucherNo: string;
      date: string;
      sector: string;
      person: string;
      bookNo?: string;
      receiptRange?: string;
      note: string;
      amount: number;
    };

export type MigrationTableKind =
  | 'income'
  | 'expense'
  | 'monthly'
  | 'construction'
  | 'income_sector'
  | 'expense_sector'
  | 'construction_sector'
  | 'settings';

export type MigrationRowStatus =
  | 'new'
  | 'duplicate_db'
  | 'duplicate_file'
  | 'invalid';

export interface MigrationPreviewRow<T> {
  rowIndex: number;
  status: MigrationRowStatus;
  reason?: string;
  duplicateOf?: string;
  record: T;
  rawSummary: string;
}

export interface MigrationErrorItem {
  table: MigrationTableKind;
  tableLabel: string;
  rowIndex: number;
  summary: string;
  amount?: number;
  reason: string;
}

export interface AccountingTotalsSummary {
  incomeCount: number;
  expenseCount: number;
  monthlyCount: number;
  constructionCount: number;
  dailyIncomeAmount: number;
  monthlyIncomeAmount: number;
  generalIncomeTotal: number;
  dailyExpenseAmount: number;
  monthlyExpenseAmount: number;
  generalExpenseTotal: number;
  generalBalance: number;
  constructionIncomeTotal: number;
  constructionExpenseTotal: number;
  constructionBalance: number;
}

export interface MigrationSectionStats {
  totalInBackup: number;
  validCount: number;
  newToImport: number;
  duplicateCount: number;
  invalidCount: number;
  importedSuccess: number;
  importedFailed: number;
}

export interface MigrationPreviewResult {
  fileName: string;
  fileSizeBytes: number;
  backupVersion?: string | number;
  backupCreatedAt?: string;
  detectedSections: string[];
  incomeRows: MigrationPreviewRow<IncomeRecord>[];
  expenseRows: MigrationPreviewRow<ExpenseRecord>[];
  monthlyRows: MigrationPreviewRow<MonthlyRecord>[];
  constructionRows: MigrationPreviewRow<ConstructionRecord>[];
  incomeSectors: { name: string; isNew: boolean }[];
  expenseSectors: { name: string; isNew: boolean }[];
  constructionSectors: { name: string; isNew: boolean }[];
  settingsPayload: Partial<InstitutionSettings> | null;
  sourceTotals: AccountingTotalsSummary;
  preDbTotals: AccountingTotalsSummary;
  validationErrors: MigrationErrorItem[];
  counts: {
    income: MigrationSectionStats;
    expense: MigrationSectionStats;
    monthly: MigrationSectionStats;
    construction: MigrationSectionStats;
    totalBackupRecords: number;
    totalNewToImport: number;
    totalDuplicates: number;
    totalInvalid: number;
  };
}

export interface MigrationReportResult {
  executedAt: string;
  targetMode: 'supabase' | 'local';
  fileName: string;
  isComplete: boolean;
  isReconciled: boolean;
  incompleteReasons: string[];
  settingsMigrated: boolean;
  categoriesAdded: {
    income: number;
    expense: number;
    construction: number;
  };
  sections: {
    income: MigrationSectionStats;
    expense: MigrationSectionStats;
    monthly: MigrationSectionStats;
    construction: MigrationSectionStats;
  };
  summaryCounts: {
    totalIncomeRecords: number;
    totalExpenseRecords: number;
    totalMonthlyRecords: number;
    totalConstructionRecords: number;
    totalImportSuccess: number;
    totalImportFailed: number;
    totalDuplicateCount: number;
  };
  oldTotals: AccountingTotalsSummary;
  preDbTotals: AccountingTotalsSummary;
  newDbTotals: AccountingTotalsSummary;
  differences: {
    generalIncomeDiff: number;
    generalExpenseDiff: number;
    generalBalanceDiff: number;
    constructionIncomeDiff: number;
    constructionExpenseDiff: number;
    constructionBalanceDiff: number;
  };
  errors: MigrationErrorItem[];
}

