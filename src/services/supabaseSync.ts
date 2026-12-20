import { INSTITUTION, DEFAULT_PRINT_OPTIONS } from '../constants/institution';
import { supabase } from '../lib/supabase';
import type {
  AuditLogRecord,
  ConstructionRecord,
  ExpenseRecord,
  IncomeRecord,
  InstitutionSettings,
  MonthlyRecord,
  OfflineMutation,
  PrintOptions,
  UserPermissions,
  UserProfile,
} from '../types/accounting';
import { getDefaultPermissionsForRole, normalizeRole } from '../utils/permissions';

const OFFLINE_QUEUE_KEY = 'madrasah_offline_queue_v1';

// Deterministic legacy hash to guarantee idempotent zero-loss migration & double-submit prevention
export function computeClientTxId(prefix: string, parts: (string | number)[]): string {
  const raw = `${prefix}::${parts.map((p) => String(p ?? '').trim()).join('|')}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${prefix}-${(hash >>> 0).toString(16)}`;
}

export function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ------------------------------------------------------------------------------
// Row Mappers (PostgreSQL <-> TypeScript Models)
// ------------------------------------------------------------------------------
export function mapProfileRow(row: Record<string, unknown>): UserProfile {
  const role = normalizeRole(row.role);
  const rawPerms = (row.permissions || {}) as Partial<UserPermissions>;
  return {
    id: String(row.id),
    email: String(row.email || ''),
    fullName: String(row.full_name || ''),
    phone: String(row.phone || ''),
    role,
    isApproved: Boolean(row.is_approved),
    isActive: row.is_active !== false,
    permissions: { ...getDefaultPermissionsForRole(role), ...rawPerms },
    approvedBy: row.approved_by ? String(row.approved_by) : null,
    approvedAt: row.approved_at ? String(row.approved_at) : null,
    createdAt: String(row.created_at || ''),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function mapIncomeRow(row: Record<string, unknown>): IncomeRecord {
  return {
    id: String(row.id),
    legacyId: row.legacy_id ? String(row.legacy_id) : undefined,
    date: String(row.entry_date).slice(0, 10),
    bookNo: String(row.book_no || ''),
    receiptRange: String(row.receipt_range || ''),
    sector: String(row.category_name || ''),
    donor: String(row.donor || '-'),
    amount: Number(row.amount || 0),
    clientTxId: row.client_tx_id ? String(row.client_tx_id) : undefined,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    createdBy: row.created_by ? String(row.created_by) : null,
    updatedBy: row.updated_by ? String(row.updated_by) : null,
  };
}

export function mapExpenseRow(row: Record<string, unknown>): ExpenseRecord {
  return {
    id: String(row.id),
    legacyId: row.legacy_id ? String(row.legacy_id) : undefined,
    date: String(row.entry_date).slice(0, 10),
    sector: String(row.category_name || ''),
    receiver: String(row.receiver || ''),
    note: String(row.note || '-'),
    amount: Number(row.amount || 0),
    clientTxId: row.client_tx_id ? String(row.client_tx_id) : undefined,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    createdBy: row.created_by ? String(row.created_by) : null,
    updatedBy: row.updated_by ? String(row.updated_by) : null,
  };
}

export function mapMonthlyRow(row: Record<string, unknown>): MonthlyRecord {
  return {
    id: String(row.id),
    legacyId: row.legacy_id ? String(row.legacy_id) : undefined,
    date: String(row.entry_date).slice(0, 10),
    monthYear: String(row.month_year || ''),
    type: row.record_type === 'expense' ? 'expense' : 'income',
    sector: String(row.category_name || ''),
    title: String(row.title || ''),
    amount: Number(row.amount || 0),
    clientTxId: row.client_tx_id ? String(row.client_tx_id) : undefined,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    createdBy: row.created_by ? String(row.created_by) : null,
    updatedBy: row.updated_by ? String(row.updated_by) : null,
  };
}

export function mapConstructionRow(row: Record<string, unknown>): ConstructionRecord {
  return {
    id: String(row.id),
    legacyId: row.legacy_id ? String(row.legacy_id) : undefined,
    voucherNo: row.voucher_no ? String(row.voucher_no) : undefined,
    date: String(row.entry_date).slice(0, 10),
    type: row.record_type === 'income' ? 'income' : 'expense',
    sector: String(row.category_name || ''),
    person: String(row.person || '-'),
    amount: Number(row.amount || 0),
    note: String(row.note || '-'),
    clientTxId: row.client_tx_id ? String(row.client_tx_id) : undefined,
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    createdBy: row.created_by ? String(row.created_by) : null,
    updatedBy: row.updated_by ? String(row.updated_by) : null,
  };
}

export function mapSettingsRow(row: Record<string, unknown>): {
  settings: InstitutionSettings;
  printOptions: PrintOptions;
} {
  const po = (row.print_options || {}) as Partial<PrintOptions>;
  return {
    settings: {
      id: String(row.id),
      institutionName: String(row.institution_name || INSTITUTION.name),
      shortName: String(row.short_name || INSTITUTION.shortName),
      logoUrl: String(row.logo_url || INSTITUTION.logo),
      address: String(row.address || INSTITUTION.address),
      mobile: String(row.mobile || INSTITUTION.mobile),
      office: String(row.office || INSTITUTION.office),
      notice: String(row.notice || INSTITUTION.defaultNotice),
      allowPublicSignup: Boolean(row.allow_public_signup),
    },
    printOptions: {
      showBismillah: po.showBismillah ?? DEFAULT_PRINT_OPTIONS.showBismillah,
      showWatermark: po.showWatermark ?? DEFAULT_PRINT_OPTIONS.showWatermark,
      showWords: po.showWords ?? DEFAULT_PRINT_OPTIONS.showWords,
      signatureCount: po.signatureCount === 2 ? 2 : 3,
    },
  };
}

export function mapAuditLogRow(row: Record<string, unknown>): AuditLogRecord {
  return {
    id: String(row.id),
    tableName: String(row.table_name || ''),
    recordId: row.record_id ? String(row.record_id) : null,
    action: (row.action as AuditLogRecord['action']) || 'INSERT',
    oldData: (row.old_data as Record<string, unknown>) || null,
    newData: (row.new_data as Record<string, unknown>) || null,
    actorId: row.actor_id ? String(row.actor_id) : null,
    actorEmail: row.actor_email ? String(row.actor_email) : null,
    actorRole: row.actor_role ? String(row.actor_role) : null,
    createdAt: String(row.created_at || ''),
  };
}

// ------------------------------------------------------------------------------
// Offline Queue Management
// ------------------------------------------------------------------------------
export function readOfflineQueue(): OfflineMutation[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineMutation[]) : [];
  } catch {
    return [];
  }
}

export function writeOfflineQueue(queue: OfflineMutation[]): void {
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
}

export function enqueueOfflineMutation(item: OfflineMutation): OfflineMutation[] {
  const queue = readOfflineQueue();
  const next = [...queue, item];
  writeOfflineQueue(next);
  return next;
}

export async function flushOfflineQueue(): Promise<{
  syncedCount: number;
  remainingCount: number;
  errors: string[];
}> {
  if (!supabase || !navigator.onLine) {
    const q = readOfflineQueue();
    return { syncedCount: 0, remainingCount: q.length, errors: [] };
  }

  const queue = readOfflineQueue();
  if (!queue.length) {
    return { syncedCount: 0, remainingCount: 0, errors: [] };
  }

  const remaining: OfflineMutation[] = [];
  const errors: string[] = [];
  let syncedCount = 0;

  for (const item of queue) {
    try {
      if (item.entity === 'income') {
        if (item.op === 'insert') {
          const rec = item.payload as IncomeRecord;
          const { error } = await supabase.from('income_records').upsert(
            {
              entry_date: rec.date,
              book_no: rec.bookNo,
              receipt_range: rec.receiptRange,
              category_name: rec.sector,
              donor: rec.donor,
              amount: rec.amount,
              client_tx_id: item.clientTxId || rec.clientTxId,
            },
            { onConflict: 'client_tx_id', ignoreDuplicates: true },
          );
          if (error) throw error;
        } else if (item.op === 'update' && item.recordId) {
          const rec = item.payload as IncomeRecord;
          const { error } = await supabase
            .from('income_records')
            .update({
              entry_date: rec.date,
              book_no: rec.bookNo,
              receipt_range: rec.receiptRange,
              category_name: rec.sector,
              donor: rec.donor,
              amount: rec.amount,
            })
            .eq('id', item.recordId);
          if (error) throw error;
        } else if (item.op === 'delete' && item.recordId) {
          const { error } = await supabase
            .from('income_records')
            .delete()
            .eq('id', item.recordId);
          if (error) throw error;
        }
      } else if (item.entity === 'expense') {
        if (item.op === 'insert') {
          const rec = item.payload as ExpenseRecord;
          const { error } = await supabase.from('expense_records').upsert(
            {
              entry_date: rec.date,
              category_name: rec.sector,
              receiver: rec.receiver,
              note: rec.note,
              amount: rec.amount,
              client_tx_id: item.clientTxId || rec.clientTxId,
            },
            { onConflict: 'client_tx_id', ignoreDuplicates: true },
          );
          if (error) throw error;
        } else if (item.op === 'update' && item.recordId) {
          const rec = item.payload as ExpenseRecord;
          const { error } = await supabase
            .from('expense_records')
            .update({
              entry_date: rec.date,
              category_name: rec.sector,
              receiver: rec.receiver,
              note: rec.note,
              amount: rec.amount,
            })
            .eq('id', item.recordId);
          if (error) throw error;
        } else if (item.op === 'delete' && item.recordId) {
          const { error } = await supabase
            .from('expense_records')
            .delete()
            .eq('id', item.recordId);
          if (error) throw error;
        }
      } else if (item.entity === 'monthly') {
        if (item.op === 'insert') {
          const rec = item.payload as MonthlyRecord;
          const { error } = await supabase.from('monthly_accounts').upsert(
            {
              entry_date: rec.date,
              month_year: rec.monthYear,
              record_type: rec.type,
              category_name: rec.sector,
              title: rec.title,
              amount: rec.amount,
              client_tx_id: item.clientTxId || rec.clientTxId,
            },
            { onConflict: 'client_tx_id', ignoreDuplicates: true },
          );
          if (error) throw error;
        } else if (item.op === 'update' && item.recordId) {
          const rec = item.payload as MonthlyRecord;
          const { error } = await supabase
            .from('monthly_accounts')
            .update({
              entry_date: rec.date,
              month_year: rec.monthYear,
              record_type: rec.type,
              category_name: rec.sector,
              title: rec.title,
              amount: rec.amount,
            })
            .eq('id', item.recordId);
          if (error) throw error;
        } else if (item.op === 'delete' && item.recordId) {
          const { error } = await supabase
            .from('monthly_accounts')
            .delete()
            .eq('id', item.recordId);
          if (error) throw error;
        }
      } else if (item.entity === 'construction') {
        if (item.op === 'insert') {
          const rec = item.payload as ConstructionRecord;
          const { error } = await supabase.from('construction_records').upsert(
            {
              entry_date: rec.date,
              record_type: rec.type,
              category_name: rec.sector,
              person: rec.person,
              amount: rec.amount,
              note: rec.note,
              client_tx_id: item.clientTxId || rec.clientTxId,
            },
            { onConflict: 'client_tx_id', ignoreDuplicates: true },
          );
          if (error) throw error;
        } else if (item.op === 'update' && item.recordId) {
          const rec = item.payload as ConstructionRecord;
          const { error } = await supabase
            .from('construction_records')
            .update({
              entry_date: rec.date,
              record_type: rec.type,
              category_name: rec.sector,
              person: rec.person,
              amount: rec.amount,
              note: rec.note,
            })
            .eq('id', item.recordId);
          if (error) throw error;
        } else if (item.op === 'delete' && item.recordId) {
          const { error } = await supabase
            .from('construction_records')
            .delete()
            .eq('id', item.recordId);
          if (error) throw error;
        }
      } else if (item.entity === 'category') {
        const tbl =
          item.kind === 'income'
            ? 'income_categories'
            : item.kind === 'expense'
              ? 'expense_categories'
              : 'construction_categories';
        if (item.op === 'insert') {
          const { error } = await supabase
            .from(tbl)
            .upsert({ name: item.name }, { onConflict: 'name', ignoreDuplicates: true });
          if (error) throw error;
        } else if (item.op === 'rename' && item.newName) {
          const { error } = await supabase.rpc('rename_category_cascade', {
            p_kind: item.kind,
            p_old_name: item.name,
            p_new_name: item.newName,
          });
          if (error) throw error;
        } else if (item.op === 'delete') {
          const { error } = await supabase.from(tbl).delete().eq('name', item.name);
          if (error) throw error;
        }
      }
      syncedCount += 1;
    } catch (err) {
      remaining.push(item);
      errors.push(err instanceof Error ? err.message : 'সিঙ্ক ত্রুটি');
    }
  }

  writeOfflineQueue(remaining);
  return { syncedCount, remainingCount: remaining.length, errors };
}

// ------------------------------------------------------------------------------
// Full Cloud Fetch & Zero-Loss Migration
// ------------------------------------------------------------------------------
export async function fetchAllCloudData() {
  if (!supabase) throw new Error('Supabase কনফিগার করা নেই।');

  const [incRes, expRes, monRes, conRes, incCatRes, expCatRes, conCatRes, setRes] =
    await Promise.all([
      supabase.from('income_records').select('*').order('entry_date', { ascending: true }),
      supabase.from('expense_records').select('*').order('entry_date', { ascending: true }),
      supabase.from('monthly_accounts').select('*').order('entry_date', { ascending: true }),
      supabase.from('construction_records').select('*').order('entry_date', { ascending: true }),
      supabase.from('income_categories').select('name').order('sort_order', { ascending: true }),
      supabase.from('expense_categories').select('name').order('sort_order', { ascending: true }),
      supabase
        .from('construction_categories')
        .select('name')
        .order('sort_order', { ascending: true }),
      supabase.from('app_settings').select('*').eq('setting_key', 'default').maybeSingle(),
    ]);

  if (incRes.error) throw incRes.error;
  if (expRes.error) throw expRes.error;
  if (monRes.error) throw monRes.error;
  if (conRes.error) throw conRes.error;
  if (incCatRes.error) throw incCatRes.error;
  if (expCatRes.error) throw expCatRes.error;
  if (conCatRes.error) throw conCatRes.error;

  const settingsParsed = setRes.data ? mapSettingsRow(setRes.data) : null;

  return {
    incomeData: (incRes.data || []).map(mapIncomeRow),
    expenseData: (expRes.data || []).map(mapExpenseRow),
    monthlyData: (monRes.data || []).map(mapMonthlyRow),
    constructionData: (conRes.data || []).map(mapConstructionRow),
    incomeSectors: (incCatRes.data || []).map((c) => String(c.name)),
    expenseSectors: (expCatRes.data || []).map((c) => String(c.name)),
    constructionSectors: (conCatRes.data || []).map((c) => String(c.name)),
    settings: settingsParsed?.settings,
    printOptions: settingsParsed?.printOptions,
  };
}

export async function migrateRecordsToCloud(payload: {
  incomeData: IncomeRecord[];
  expenseData: ExpenseRecord[];
  monthlyData: MonthlyRecord[];
  constructionData: ConstructionRecord[];
  incomeSectors: string[];
  expenseSectors: string[];
  constructionSectors: string[];
}): Promise<{ insertedTotal: number }> {
  if (!supabase) throw new Error('Supabase কনফিগার করা নেই।');

  let insertedTotal = 0;

  if (payload.incomeSectors.length) {
    const { error } = await supabase
      .from('income_categories')
      .upsert(
        payload.incomeSectors.map((name, i) => ({ name, sort_order: i + 1 })),
        { onConflict: 'name', ignoreDuplicates: true },
      );
    if (error) throw error;
  }

  if (payload.expenseSectors.length) {
    const { error } = await supabase
      .from('expense_categories')
      .upsert(
        payload.expenseSectors.map((name, i) => ({ name, sort_order: i + 1 })),
        { onConflict: 'name', ignoreDuplicates: true },
      );
    if (error) throw error;
  }

  if (payload.constructionSectors.length) {
    const { error } = await supabase
      .from('construction_categories')
      .upsert(
        payload.constructionSectors.map((name, i) => ({ name, sort_order: i + 1 })),
        { onConflict: 'name', ignoreDuplicates: true },
      );
    if (error) throw error;
  }

  if (payload.incomeData.length) {
    const rows = payload.incomeData.map((r, i) => ({
      entry_date: r.date,
      book_no: r.bookNo,
      receipt_range: r.receiptRange,
      category_name: r.sector || 'অন্যান্য',
      donor: r.donor || '-',
      amount: Number(r.amount),
      client_tx_id:
        r.clientTxId ||
        computeClientTxId('inc', [r.date, r.bookNo, r.receiptRange, r.sector, r.amount, i]),
    }));
    const { error } = await supabase
      .from('income_records')
      .upsert(rows, { onConflict: 'entry_date,book_no,receipt_range', ignoreDuplicates: true });
    if (error) throw error;
    insertedTotal += rows.length;
  }

  if (payload.expenseData.length) {
    const rows = payload.expenseData.map((r, i) => ({
      entry_date: r.date,
      category_name: r.sector || 'অন্যান্য',
      receiver: r.receiver || '-',
      note: r.note || '-',
      amount: Number(r.amount),
      client_tx_id:
        r.clientTxId ||
        computeClientTxId('exp', [r.date, r.sector, r.receiver, r.note, r.amount, i]),
    }));
    const { error } = await supabase
      .from('expense_records')
      .upsert(rows, { onConflict: 'client_tx_id', ignoreDuplicates: true });
    if (error) throw error;
    insertedTotal += rows.length;
  }

  if (payload.monthlyData.length) {
    const rows = payload.monthlyData.map((r, i) => ({
      entry_date: r.date,
      month_year: r.monthYear,
      record_type: r.type,
      category_name: r.sector || 'অন্যান্য',
      title: r.title || '-',
      amount: Number(r.amount),
      client_tx_id:
        r.clientTxId ||
        computeClientTxId('mon', [r.date, r.monthYear, r.type, r.sector, r.title, r.amount, i]),
    }));
    const { error } = await supabase
      .from('monthly_accounts')
      .upsert(rows, { onConflict: 'client_tx_id', ignoreDuplicates: true });
    if (error) throw error;
    insertedTotal += rows.length;
  }

  if (payload.constructionData.length) {
    const rows = payload.constructionData.map((r, i) => ({
      entry_date: r.date,
      record_type: r.type,
      category_name: r.sector || 'অন্যান্য',
      person: r.person || '-',
      amount: Number(r.amount),
      note: r.note || '-',
      client_tx_id:
        r.clientTxId ||
        computeClientTxId('con', [r.date, r.type, r.sector, r.person, r.amount, r.note, i]),
    }));
    const { error } = await supabase
      .from('construction_records')
      .upsert(rows, { onConflict: 'client_tx_id', ignoreDuplicates: true });
    if (error) throw error;
    insertedTotal += rows.length;
  }

  return { insertedTotal };
}
