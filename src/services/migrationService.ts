import { INSTITUTION } from '../constants/institution';
import { supabase } from '../lib/supabase';
import type {
  AccountingTotalsSummary,
  ConstructionRecord,
  ExpenseRecord,
  IncomeRecord,
  InstitutionSettings,
  MigrationErrorItem,
  MigrationPreviewResult,
  MigrationPreviewRow,
  MigrationReportResult,
  MigrationSectionStats,
  MonthlyRecord,
} from '../types/accounting';
import { parseFlexibleDate, toBnDigits, toEnDigits } from '../utils/bengali';
import { computeClientTxId, fetchAllCloudData } from './supabaseSync';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(val: unknown): val is string {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

function roundMoney(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function normalizeStr(val: unknown): string {
  return String(val ?? '').trim();
}

function normalizeCmp(val: unknown): string {
  return toEnDigits(String(val ?? ''))
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function parseAmountStrict(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? roundMoney(raw) : null;
  }
  const clean = toEnDigits(String(raw ?? ''))
    .replace(/[,৳\s]/g, '')
    .trim();
  if (!clean) return null;
  const num = Number(clean);
  if (!Number.isFinite(num) || num <= 0) return null;
  return roundMoney(num);
}

function parseIsoTimestamp(raw: unknown): string | undefined {
  const s = normalizeStr(raw);
  if (!s) return undefined;
  const dt = new Date(s);
  return Number.isNaN(dt.getTime()) ? undefined : dt.toISOString();
}

export function computeAccountingTotals(data: {
  incomeData: IncomeRecord[];
  expenseData: ExpenseRecord[];
  monthlyData: MonthlyRecord[];
  constructionData: ConstructionRecord[];
}): AccountingTotalsSummary {
  const dailyIncomeAmount = roundMoney(
    data.incomeData.reduce((s, r) => s + (Number(r.amount) || 0), 0),
  );
  const monthlyIncomeAmount = roundMoney(
    data.monthlyData
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + (Number(r.amount) || 0), 0),
  );
  const generalIncomeTotal = roundMoney(dailyIncomeAmount + monthlyIncomeAmount);

  const dailyExpenseAmount = roundMoney(
    data.expenseData.reduce((s, r) => s + (Number(r.amount) || 0), 0),
  );
  const monthlyExpenseAmount = roundMoney(
    data.monthlyData
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + (Number(r.amount) || 0), 0),
  );
  const generalExpenseTotal = roundMoney(dailyExpenseAmount + monthlyExpenseAmount);

  const constructionIncomeTotal = roundMoney(
    data.constructionData
      .filter((r) => r.type === 'income')
      .reduce((s, r) => s + (Number(r.amount) || 0), 0),
  );
  const constructionExpenseTotal = roundMoney(
    data.constructionData
      .filter((r) => r.type === 'expense')
      .reduce((s, r) => s + (Number(r.amount) || 0), 0),
  );

  return {
    incomeCount: data.incomeData.length,
    expenseCount: data.expenseData.length,
    monthlyCount: data.monthlyData.length,
    constructionCount: data.constructionData.length,
    dailyIncomeAmount,
    monthlyIncomeAmount,
    generalIncomeTotal,
    dailyExpenseAmount,
    monthlyExpenseAmount,
    generalExpenseTotal,
    generalBalance: roundMoney(generalIncomeTotal - generalExpenseTotal),
    constructionIncomeTotal,
    constructionExpenseTotal,
    constructionBalance: roundMoney(constructionIncomeTotal - constructionExpenseTotal),
  };
}

function incomeBookReceiptKey(r: Pick<IncomeRecord, 'date' | 'bookNo' | 'receiptRange'>): string | null {
  const b = normalizeCmp(r.bookNo);
  const rec = normalizeCmp(r.receiptRange);
  if (!b && !rec) return null;
  return `${r.date}::${b}::${rec}`;
}

function incomeExactSig(r: IncomeRecord): string {
  return [
    r.date,
    normalizeCmp(r.bookNo),
    normalizeCmp(r.receiptRange),
    normalizeCmp(r.sector),
    normalizeCmp(r.donor),
    roundMoney(r.amount).toFixed(2),
  ].join('|');
}

function expenseExactSig(r: ExpenseRecord): string {
  return [
    r.date,
    normalizeCmp(r.sector),
    normalizeCmp(r.receiver),
    normalizeCmp(r.note),
    roundMoney(r.amount).toFixed(2),
  ].join('|');
}

function monthlyExactSig(r: MonthlyRecord): string {
  return [
    r.date,
    normalizeCmp(r.monthYear),
    r.type,
    normalizeCmp(r.sector),
    normalizeCmp(r.title),
    roundMoney(r.amount).toFixed(2),
  ].join('|');
}

function constructionExactSig(r: ConstructionRecord): string {
  return [
    r.date,
    r.type,
    normalizeCmp(r.sector),
    normalizeCmp(r.person),
    roundMoney(r.amount).toFixed(2),
    normalizeCmp(r.note),
  ].join('|');
}

function buildSectionStats<T>(rows: MigrationPreviewRow<T>[]): MigrationSectionStats {
  const duplicateCount = rows.filter(
    (r) => r.status === 'duplicate_db' || r.status === 'duplicate_file',
  ).length;
  const invalidCount = rows.filter((r) => r.status === 'invalid').length;
  const newToImport = rows.filter((r) => r.status === 'new').length;
  return {
    totalInBackup: rows.length,
    validCount: rows.length - invalidCount,
    newToImport,
    duplicateCount,
    invalidCount,
    importedSuccess: 0,
    importedFailed: invalidCount,
  };
}

export function buildMigrationPreview(params: {
  rawJson: unknown;
  fileName: string;
  fileSizeBytes: number;
  existing: {
    incomeData: IncomeRecord[];
    expenseData: ExpenseRecord[];
    monthlyData: MonthlyRecord[];
    constructionData: ConstructionRecord[];
    incomeSectors: string[];
    expenseSectors: string[];
    constructionSectors: string[];
  };
}): MigrationPreviewResult {
  const { rawJson, fileName, fileSizeBytes, existing } = params;

  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    throw new Error('আপলোডকৃত JSON ফাইলের কাঠামো সঠিক নয় (একটি অবজেক্ট হতে হবে)।');
  }

  const root = rawJson as Record<string, unknown>;
  const hasAnyKnownKey =
    Array.isArray(root.incomeData) ||
    Array.isArray(root.expenseData) ||
    Array.isArray(root.monthlyData) ||
    Array.isArray(root.constructionData) ||
    Array.isArray(root.trans) ||
    Array.isArray(root.transactions) ||
    Array.isArray(root.incomeSectors) ||
    Array.isArray(root.expenseSectors) ||
    Array.isArray(root.constructionSectors) ||
    (root.settings && typeof root.settings === 'object');

  if (!hasAnyKnownKey) {
    throw new Error(
      'এই JSON ফাইলে মাদ্রাসা হিসাব সফটওয়্যারের কোনো পরিচিত বিভাগ (incomeData, expenseData, monthlyData, constructionData ইত্যাদি) পাওয়া যায়নি।',
    );
  }

  const detectedSections: string[] = [];
  if (Array.isArray(root.incomeData)) detectedSections.push('incomeData');
  if (Array.isArray(root.expenseData)) detectedSections.push('expenseData');
  if (Array.isArray(root.monthlyData)) detectedSections.push('monthlyData');
  if (
    Array.isArray(root.constructionData) ||
    Array.isArray(root.trans) ||
    Array.isArray(root.transactions)
  ) {
    detectedSections.push('constructionData');
  }
  if (Array.isArray(root.incomeSectors)) detectedSections.push('incomeSectors');
  if (Array.isArray(root.expenseSectors)) detectedSections.push('expenseSectors');
  if (Array.isArray(root.constructionSectors) || Array.isArray(root.cats)) {
    detectedSections.push('constructionSectors');
  }
  if (root.settings && typeof root.settings === 'object' && !Array.isArray(root.settings)) {
    detectedSections.push('settings');
  }

  const validationErrors: MigrationErrorItem[] = [];

  // ---------------------------------------------------------------------------
  // 1. Existing DB Lookup Sets for Duplicate Detection
  // ---------------------------------------------------------------------------
  const dbIncomeIds = new Set<string>();
  const dbIncomeBookKeys = new Set<string>();
  const dbIncomeSigs = new Set<string>();
  existing.incomeData.forEach((r) => {
    if (r.id) dbIncomeIds.add(r.id);
    if (r.legacyId) dbIncomeIds.add(`legacy:${r.legacyId}`);
    if (r.clientTxId) dbIncomeIds.add(`tx:${r.clientTxId}`);
    const bk = incomeBookReceiptKey(r);
    if (bk) dbIncomeBookKeys.add(bk);
    dbIncomeSigs.add(incomeExactSig(r));
  });

  const dbExpenseIds = new Set<string>();
  const dbExpenseSigs = new Set<string>();
  existing.expenseData.forEach((r) => {
    if (r.id) dbExpenseIds.add(r.id);
    if (r.legacyId) dbExpenseIds.add(`legacy:${r.legacyId}`);
    if (r.clientTxId) dbExpenseIds.add(`tx:${r.clientTxId}`);
    dbExpenseSigs.add(expenseExactSig(r));
  });

  const dbMonthlyIds = new Set<string>();
  const dbMonthlySigs = new Set<string>();
  existing.monthlyData.forEach((r) => {
    if (r.id) dbMonthlyIds.add(r.id);
    if (r.legacyId) dbMonthlyIds.add(`legacy:${r.legacyId}`);
    if (r.clientTxId) dbMonthlyIds.add(`tx:${r.clientTxId}`);
    dbMonthlySigs.add(monthlyExactSig(r));
  });

  const dbConIds = new Set<string>();
  const dbConSigs = new Set<string>();
  existing.constructionData.forEach((r) => {
    if (r.id) dbConIds.add(r.id);
    if (r.legacyId) dbConIds.add(`legacy:${r.legacyId}`);
    if (r.clientTxId) dbConIds.add(`tx:${r.clientTxId}`);
    dbConSigs.add(constructionExactSig(r));
  });

  // ---------------------------------------------------------------------------
  // 2. Parse & Analyze incomeData
  // ---------------------------------------------------------------------------
  const rawIncome = Array.isArray(root.incomeData) ? root.incomeData : [];
  const fileIncomeIds = new Set<string>();
  const fileIncomeBookKeys = new Set<string>();
  const fileIncomeSigs = new Set<string>();
  const validSourceIncome: IncomeRecord[] = [];

  const incomeRows: MigrationPreviewRow<IncomeRecord>[] = rawIncome.map((entry, idx) => {
    const rowNo = idx + 1;
    if (!entry || typeof entry !== 'object') {
      const rec: IncomeRecord = {
        date: '',
        bookNo: '',
        receiptRange: '',
        sector: '',
        donor: '',
        amount: 0,
      };
      validationErrors.push({
        table: 'income',
        tableLabel: 'আয় (incomeData)',
        rowIndex: rowNo,
        summary: 'অবৈধ অবজেক্ট',
        reason: 'রেকর্ডের ডেটা অবজেক্ট আকারে নেই।',
      });
      return {
        rowIndex: rowNo,
        status: 'invalid',
        reason: 'রেকর্ডের ডেটা অবজেক্ট আকারে নেই।',
        record: rec,
        rawSummary: `সারি ${toBnDigits(rowNo)}`,
      };
    }

    const obj = entry as Record<string, unknown>;
    const rawId = obj.id != null ? normalizeStr(obj.id) : '';
    const legacyId = normalizeStr(obj.legacyId ?? obj.legacy_id) || (rawId || undefined);
    const parsedDate = parseFlexibleDate(normalizeStr(obj.date ?? obj.entry_date));
    const parsedAmount = parseAmountStrict(obj.amount);
    const bookNo = normalizeStr(obj.bookNo ?? obj.book_no);
    const receiptRange = normalizeStr(obj.receiptRange ?? obj.receipt_range ?? obj.receipt);
    const sector = normalizeStr(obj.sector ?? obj.category_name ?? obj.category) || 'অন্যান্য';
    const donor = normalizeStr(obj.donor ?? obj.source ?? obj.name) || '-';
    const createdAt = parseIsoTimestamp(obj.createdAt ?? obj.created_at);
    const updatedAt = parseIsoTimestamp(obj.updatedAt ?? obj.updated_at);
    const existingClientTxId = normalizeStr(obj.clientTxId ?? obj.client_tx_id);

    const rec: IncomeRecord = {
      id: isUuid(rawId) ? rawId : undefined,
      legacyId,
      date: parsedDate,
      bookNo,
      receiptRange,
      sector,
      donor,
      amount: parsedAmount ?? 0,
      createdAt,
      updatedAt,
      clientTxId:
        existingClientTxId ||
        (legacyId
          ? `mig-inc-${legacyId}`
          : computeClientTxId('inc', [
              parsedDate,
              bookNo,
              receiptRange,
              sector,
              donor,
              parsedAmount ?? 0,
            ])),
    };

    const summary = `${parsedDate || 'তারিখহীন'} · বই ${bookNo || '-'} · ${sector} (${donor})`;

    if (!parsedDate) {
      const reason = 'বৈধ তারিখ (YYYY-MM-DD) অনুপস্থিত বা ভুল।';
      validationErrors.push({
        table: 'income',
        tableLabel: 'আয় (incomeData)',
        rowIndex: rowNo,
        summary,
        amount: Number(obj.amount || 0) || undefined,
        reason,
      });
      return { rowIndex: rowNo, status: 'invalid', reason, record: rec, rawSummary: summary };
    }
    if (parsedAmount === null) {
      const reason = 'টাকার পরিমাণ ০-এর বেশি বৈধ সংখ্যা হতে হবে।';
      validationErrors.push({
        table: 'income',
        tableLabel: 'আয় (incomeData)',
        rowIndex: rowNo,
        summary,
        amount: Number(obj.amount || 0) || undefined,
        reason,
      });
      return { rowIndex: rowNo, status: 'invalid', reason, record: rec, rawSummary: summary };
    }

    validSourceIncome.push(rec);

    const bk = incomeBookReceiptKey(rec);
    const sig = incomeExactSig(rec);
    const idTokens = [
      rec.id || '',
      rec.legacyId ? `legacy:${rec.legacyId}` : '',
      rec.clientTxId ? `tx:${rec.clientTxId}` : '',
    ].filter(Boolean);

    if (
      idTokens.some((t) => dbIncomeIds.has(t)) ||
      (bk && dbIncomeBookKeys.has(bk)) ||
      dbIncomeSigs.has(sig)
    ) {
      return {
        rowIndex: rowNo,
        status: 'duplicate_db',
        duplicateOf: bk ? 'তারিখ/বই/রশিদ বা ID ডেটাবেজে বিদ্যমান' : 'অনুরূপ রেকর্ড ডেটাবেজে বিদ্যমান',
        record: rec,
        rawSummary: summary,
      };
    }

    if (
      idTokens.some((t) => fileIncomeIds.has(t)) ||
      (bk && fileIncomeBookKeys.has(bk)) ||
      fileIncomeSigs.has(sig)
    ) {
      return {
        rowIndex: rowNo,
        status: 'duplicate_file',
        duplicateOf: 'একই JSON ফাইলের ভেতর পুনরাবৃত্তি',
        record: rec,
        rawSummary: summary,
      };
    }

    idTokens.forEach((t) => fileIncomeIds.add(t));
    if (bk) fileIncomeBookKeys.add(bk);
    fileIncomeSigs.add(sig);

    return { rowIndex: rowNo, status: 'new', record: rec, rawSummary: summary };
  });

  // ---------------------------------------------------------------------------
  // 3. Parse & Analyze expenseData
  // ---------------------------------------------------------------------------
  const rawExpense = Array.isArray(root.expenseData) ? root.expenseData : [];
  const fileExpenseIds = new Set<string>();
  const fileExpenseSigs = new Set<string>();
  const validSourceExpense: ExpenseRecord[] = [];

  const expenseRows: MigrationPreviewRow<ExpenseRecord>[] = rawExpense.map((entry, idx) => {
    const rowNo = idx + 1;
    if (!entry || typeof entry !== 'object') {
      const rec: ExpenseRecord = { date: '', sector: '', receiver: '', note: '', amount: 0 };
      validationErrors.push({
        table: 'expense',
        tableLabel: 'ব্যয় (expenseData)',
        rowIndex: rowNo,
        summary: 'অবৈধ অবজেক্ট',
        reason: 'রেকর্ডের ডেটা অবজেক্ট আকারে নেই।',
      });
      return {
        rowIndex: rowNo,
        status: 'invalid',
        reason: 'রেকর্ডের ডেটা অবজেক্ট আকারে নেই।',
        record: rec,
        rawSummary: `সারি ${toBnDigits(rowNo)}`,
      };
    }

    const obj = entry as Record<string, unknown>;
    const rawId = obj.id != null ? normalizeStr(obj.id) : '';
    const legacyId = normalizeStr(obj.legacyId ?? obj.legacy_id) || (rawId || undefined);
    const parsedDate = parseFlexibleDate(normalizeStr(obj.date ?? obj.entry_date));
    const parsedAmount = parseAmountStrict(obj.amount);
    const sector = normalizeStr(obj.sector ?? obj.category_name ?? obj.category) || 'অন্যান্য';
    const receiver = normalizeStr(obj.receiver ?? obj.person ?? obj.recipient) || '-';
    const note = normalizeStr(obj.note ?? obj.description ?? obj.desc) || '-';
    const createdAt = parseIsoTimestamp(obj.createdAt ?? obj.created_at);
    const updatedAt = parseIsoTimestamp(obj.updatedAt ?? obj.updated_at);
    const existingClientTxId = normalizeStr(obj.clientTxId ?? obj.client_tx_id);

    const rec: ExpenseRecord = {
      id: isUuid(rawId) ? rawId : undefined,
      legacyId,
      date: parsedDate,
      sector,
      receiver,
      note,
      amount: parsedAmount ?? 0,
      createdAt,
      updatedAt,
      clientTxId:
        existingClientTxId ||
        (legacyId
          ? `mig-exp-${legacyId}`
          : computeClientTxId('exp', [parsedDate, sector, receiver, note, parsedAmount ?? 0])),
    };

    const summary = `${parsedDate || 'তারিখহীন'} · ${sector} · ${receiver}`;

    if (!parsedDate) {
      const reason = 'বৈধ তারিখ (YYYY-MM-DD) অনুপস্থিত বা ভুল।';
      validationErrors.push({
        table: 'expense',
        tableLabel: 'ব্যয় (expenseData)',
        rowIndex: rowNo,
        summary,
        amount: Number(obj.amount || 0) || undefined,
        reason,
      });
      return { rowIndex: rowNo, status: 'invalid', reason, record: rec, rawSummary: summary };
    }
    if (parsedAmount === null) {
      const reason = 'টাকার পরিমাণ ০-এর বেশি বৈধ সংখ্যা হতে হবে।';
      validationErrors.push({
        table: 'expense',
        tableLabel: 'ব্যয় (expenseData)',
        rowIndex: rowNo,
        summary,
        amount: Number(obj.amount || 0) || undefined,
        reason,
      });
      return { rowIndex: rowNo, status: 'invalid', reason, record: rec, rawSummary: summary };
    }

    validSourceExpense.push(rec);

    const sig = expenseExactSig(rec);
    const idTokens = [
      rec.id || '',
      rec.legacyId ? `legacy:${rec.legacyId}` : '',
      rec.clientTxId ? `tx:${rec.clientTxId}` : '',
    ].filter(Boolean);

    if (idTokens.some((t) => dbExpenseIds.has(t)) || dbExpenseSigs.has(sig)) {
      return {
        rowIndex: rowNo,
        status: 'duplicate_db',
        duplicateOf: 'অনুরূপ ব্যয় রেকর্ড ডেটাবেজে বিদ্যমান',
        record: rec,
        rawSummary: summary,
      };
    }

    if (idTokens.some((t) => fileExpenseIds.has(t)) || fileExpenseSigs.has(sig)) {
      return {
        rowIndex: rowNo,
        status: 'duplicate_file',
        duplicateOf: 'একই JSON ফাইলের ভেতর পুনরাবৃত্তি',
        record: rec,
        rawSummary: summary,
      };
    }

    idTokens.forEach((t) => fileExpenseIds.add(t));
    fileExpenseSigs.add(sig);

    return { rowIndex: rowNo, status: 'new', record: rec, rawSummary: summary };
  });

  // ---------------------------------------------------------------------------
  // 4. Parse & Analyze monthlyData
  // ---------------------------------------------------------------------------
  const rawMonthly = Array.isArray(root.monthlyData) ? root.monthlyData : [];
  const fileMonthlyIds = new Set<string>();
  const fileMonthlySigs = new Set<string>();
  const validSourceMonthly: MonthlyRecord[] = [];

  const monthlyRows: MigrationPreviewRow<MonthlyRecord>[] = rawMonthly.map((entry, idx) => {
    const rowNo = idx + 1;
    if (!entry || typeof entry !== 'object') {
      const rec: MonthlyRecord = {
        date: '',
        monthYear: '',
        type: 'income',
        sector: '',
        title: '',
        amount: 0,
      };
      validationErrors.push({
        table: 'monthly',
        tableLabel: 'মাসিক (monthlyData)',
        rowIndex: rowNo,
        summary: 'অবৈধ অবজেক্ট',
        reason: 'রেকর্ডের ডেটা অবজেক্ট আকারে নেই।',
      });
      return {
        rowIndex: rowNo,
        status: 'invalid',
        reason: 'রেকর্ডের ডেটা অবজেক্ট আকারে নেই।',
        record: rec,
        rawSummary: `সারি ${toBnDigits(rowNo)}`,
      };
    }

    const obj = entry as Record<string, unknown>;
    const rawId = obj.id != null ? normalizeStr(obj.id) : '';
    const legacyId = normalizeStr(obj.legacyId ?? obj.legacy_id) || (rawId || undefined);
    const parsedDate = parseFlexibleDate(normalizeStr(obj.date ?? obj.entry_date));
    const parsedAmount = parseAmountStrict(obj.amount);
    const monthYear = normalizeStr(obj.monthYear ?? obj.month_year) || (parsedDate ? parsedDate.slice(0, 7) : '');
    const rawType = normalizeCmp(obj.type ?? obj.record_type);
    const type: 'income' | 'expense' =
      rawType === 'expense' || rawType === 'out' || rawType === 'ব্যয়' ? 'expense' : 'income';
    const sector = normalizeStr(obj.sector ?? obj.category_name ?? obj.category) || 'অন্যান্য';
    const title = normalizeStr(obj.title ?? obj.note ?? obj.name) || '-';
    const createdAt = parseIsoTimestamp(obj.createdAt ?? obj.created_at);
    const updatedAt = parseIsoTimestamp(obj.updatedAt ?? obj.updated_at);
    const existingClientTxId = normalizeStr(obj.clientTxId ?? obj.client_tx_id);

    const rec: MonthlyRecord = {
      id: isUuid(rawId) ? rawId : undefined,
      legacyId,
      date: parsedDate,
      monthYear,
      type,
      sector,
      title,
      amount: parsedAmount ?? 0,
      createdAt,
      updatedAt,
      clientTxId:
        existingClientTxId ||
        (legacyId
          ? `mig-mon-${legacyId}`
          : computeClientTxId('mon', [
              parsedDate,
              monthYear,
              type,
              sector,
              title,
              parsedAmount ?? 0,
            ])),
    };

    const summary = `${parsedDate || 'তারিখহীন'} · ${monthYear} · ${type === 'income' ? 'আয়' : 'ব্যয়'} · ${title}`;

    if (!parsedDate) {
      const reason = 'বৈধ তারিখ (YYYY-MM-DD) অনুপস্থিত বা ভুল।';
      validationErrors.push({
        table: 'monthly',
        tableLabel: 'মাসিক (monthlyData)',
        rowIndex: rowNo,
        summary,
        amount: Number(obj.amount || 0) || undefined,
        reason,
      });
      return { rowIndex: rowNo, status: 'invalid', reason, record: rec, rawSummary: summary };
    }
    if (parsedAmount === null) {
      const reason = 'টাকার পরিমাণ ০-এর বেশি বৈধ সংখ্যা হতে হবে।';
      validationErrors.push({
        table: 'monthly',
        tableLabel: 'মাসিক (monthlyData)',
        rowIndex: rowNo,
        summary,
        amount: Number(obj.amount || 0) || undefined,
        reason,
      });
      return { rowIndex: rowNo, status: 'invalid', reason, record: rec, rawSummary: summary };
    }

    validSourceMonthly.push(rec);

    const sig = monthlyExactSig(rec);
    const idTokens = [
      rec.id || '',
      rec.legacyId ? `legacy:${rec.legacyId}` : '',
      rec.clientTxId ? `tx:${rec.clientTxId}` : '',
    ].filter(Boolean);

    if (idTokens.some((t) => dbMonthlyIds.has(t)) || dbMonthlySigs.has(sig)) {
      return {
        rowIndex: rowNo,
        status: 'duplicate_db',
        duplicateOf: 'অনুরূপ মাসিক রেকর্ড ডেটাবেজে বিদ্যমান',
        record: rec,
        rawSummary: summary,
      };
    }

    if (idTokens.some((t) => fileMonthlyIds.has(t)) || fileMonthlySigs.has(sig)) {
      return {
        rowIndex: rowNo,
        status: 'duplicate_file',
        duplicateOf: 'একই JSON ফাইলের ভেতর পুনরাবৃত্তি',
        record: rec,
        rawSummary: summary,
      };
    }

    idTokens.forEach((t) => fileMonthlyIds.add(t));
    fileMonthlySigs.add(sig);

    return { rowIndex: rowNo, status: 'new', record: rec, rawSummary: summary };
  });

  // ---------------------------------------------------------------------------
  // 5. Parse & Analyze constructionData (supports constructionData | trans | transactions)
  // ---------------------------------------------------------------------------
  const rawCon = Array.isArray(root.constructionData)
    ? root.constructionData
    : Array.isArray(root.trans)
      ? root.trans
      : Array.isArray(root.transactions)
        ? root.transactions
        : [];
  const fileConIds = new Set<string>();
  const fileConSigs = new Set<string>();
  const validSourceCon: ConstructionRecord[] = [];

  const constructionRows: MigrationPreviewRow<ConstructionRecord>[] = rawCon.map((entry, idx) => {
    const rowNo = idx + 1;
    if (!entry || typeof entry !== 'object') {
      const rec: ConstructionRecord = {
        date: '',
        type: 'expense',
        sector: '',
        person: '',
        amount: 0,
        note: '',
      };
      validationErrors.push({
        table: 'construction',
        tableLabel: 'নির্মাণ (constructionData)',
        rowIndex: rowNo,
        summary: 'অবৈধ অবজেক্ট',
        reason: 'রেকর্ডের ডেটা অবজেক্ট আকারে নেই।',
      });
      return {
        rowIndex: rowNo,
        status: 'invalid',
        reason: 'রেকর্ডের ডেটা অবজেক্ট আকারে নেই।',
        record: rec,
        rawSummary: `সারি ${toBnDigits(rowNo)}`,
      };
    }

    const obj = entry as Record<string, unknown>;
    const rawId = obj.id != null ? normalizeStr(obj.id) : '';
    const voucherNo = normalizeStr(obj.voucherNo ?? obj.voucher_no) || undefined;
    const legacyId = normalizeStr(obj.legacyId ?? obj.legacy_id) || (rawId || voucherNo || undefined);
    const parsedDate = parseFlexibleDate(normalizeStr(obj.date ?? obj.entry_date));
    const parsedAmount = parseAmountStrict(obj.amount);
    const rawType = normalizeCmp(obj.type ?? obj.record_type);
    const type: 'income' | 'expense' =
      rawType === 'income' || rawType === 'in' || rawType === 'আয়' ? 'income' : 'expense';
    const sector =
      normalizeStr(obj.sector ?? obj.category_name ?? obj.cat ?? obj.category) || 'অন্যান্য';
    const person = normalizeStr(obj.person ?? obj.name) || '-';
    const note = normalizeStr(obj.note ?? obj.desc ?? obj.description) || '-';
    const createdAt = parseIsoTimestamp(obj.createdAt ?? obj.created_at);
    const updatedAt = parseIsoTimestamp(obj.updatedAt ?? obj.updated_at);
    const existingClientTxId = normalizeStr(obj.clientTxId ?? obj.client_tx_id);

    const rec: ConstructionRecord = {
      id: isUuid(rawId) ? rawId : undefined,
      legacyId,
      voucherNo,
      date: parsedDate,
      type,
      sector,
      person,
      amount: parsedAmount ?? 0,
      note,
      createdAt,
      updatedAt,
      clientTxId:
        existingClientTxId ||
        (legacyId
          ? `mig-con-${legacyId}`
          : computeClientTxId('con', [
              parsedDate,
              type,
              sector,
              person,
              parsedAmount ?? 0,
              note,
            ])),
    };

    const summary = `${parsedDate || 'তারিখহীন'} · ${type === 'income' ? 'আয়' : 'ব্যয়'} · ${sector} (${person})`;

    if (!parsedDate) {
      const reason = 'বৈধ তারিখ (YYYY-MM-DD) অনুপস্থিত বা ভুল।';
      validationErrors.push({
        table: 'construction',
        tableLabel: 'নির্মাণ (constructionData)',
        rowIndex: rowNo,
        summary,
        amount: Number(obj.amount || 0) || undefined,
        reason,
      });
      return { rowIndex: rowNo, status: 'invalid', reason, record: rec, rawSummary: summary };
    }
    if (parsedAmount === null) {
      const reason = 'টাকার পরিমাণ ০-এর বেশি বৈধ সংখ্যা হতে হবে।';
      validationErrors.push({
        table: 'construction',
        tableLabel: 'নির্মাণ (constructionData)',
        rowIndex: rowNo,
        summary,
        amount: Number(obj.amount || 0) || undefined,
        reason,
      });
      return { rowIndex: rowNo, status: 'invalid', reason, record: rec, rawSummary: summary };
    }

    validSourceCon.push(rec);

    const sig = constructionExactSig(rec);
    const idTokens = [
      rec.id || '',
      rec.legacyId ? `legacy:${rec.legacyId}` : '',
      rec.clientTxId ? `tx:${rec.clientTxId}` : '',
    ].filter(Boolean);

    if (idTokens.some((t) => dbConIds.has(t)) || dbConSigs.has(sig)) {
      return {
        rowIndex: rowNo,
        status: 'duplicate_db',
        duplicateOf: 'অনুরূপ নির্মাণ রেকর্ড ডেটাবেজে বিদ্যমান',
        record: rec,
        rawSummary: summary,
      };
    }

    if (idTokens.some((t) => fileConIds.has(t)) || fileConSigs.has(sig)) {
      return {
        rowIndex: rowNo,
        status: 'duplicate_file',
        duplicateOf: 'একই JSON ফাইলের ভেতর পুনরাবৃত্তি',
        record: rec,
        rawSummary: summary,
      };
    }

    idTokens.forEach((t) => fileConIds.add(t));
    fileConSigs.add(sig);

    return { rowIndex: rowNo, status: 'new', record: rec, rawSummary: summary };
  });

  // ---------------------------------------------------------------------------
  // 6. Collect Sectors (including sectors referenced by migrated records)
  // ---------------------------------------------------------------------------
  const collectSectorList = (
    explicitArr: unknown,
    referenced: string[],
    existingSectors: string[],
  ) => {
    const existingSet = new Set(existingSectors);
    const seen = new Set<string>();
    const out: { name: string; isNew: boolean }[] = [];

    const push = (val: unknown) => {
      const name = normalizeStr(val);
      if (!name || seen.has(name)) return;
      seen.add(name);
      out.push({ name, isNew: !existingSet.has(name) });
    };

    if (Array.isArray(explicitArr)) explicitArr.forEach(push);
    referenced.forEach(push);
    return out;
  };

  const incomeSectors = collectSectorList(
    root.incomeSectors,
    [
      ...validSourceIncome.map((r) => r.sector),
      ...validSourceMonthly.filter((r) => r.type === 'income').map((r) => r.sector),
    ],
    existing.incomeSectors,
  );
  const expenseSectors = collectSectorList(
    root.expenseSectors,
    [
      ...validSourceExpense.map((r) => r.sector),
      ...validSourceMonthly.filter((r) => r.type === 'expense').map((r) => r.sector),
    ],
    existing.expenseSectors,
  );
  const constructionSectors = collectSectorList(
    Array.isArray(root.constructionSectors) ? root.constructionSectors : root.cats,
    validSourceCon.map((r) => r.sector),
    existing.constructionSectors,
  );

  // ---------------------------------------------------------------------------
  // 7. Parse settings
  // ---------------------------------------------------------------------------
  let settingsPayload: Partial<InstitutionSettings> | null = null;
  if (root.settings && typeof root.settings === 'object' && !Array.isArray(root.settings)) {
    const s = root.settings as Record<string, unknown>;
    const parsedSettings: Partial<InstitutionSettings> = {};
    if (typeof s.institutionName === 'string' && s.institutionName.trim()) {
      parsedSettings.institutionName = s.institutionName.trim();
    }
    if (typeof s.shortName === 'string' && s.shortName.trim()) {
      parsedSettings.shortName = s.shortName.trim();
    }
    if (typeof s.logoUrl === 'string' && s.logoUrl.trim()) {
      parsedSettings.logoUrl = s.logoUrl.trim();
    } else if (typeof s.logo === 'string' && s.logo.trim()) {
      parsedSettings.logoUrl = s.logo.trim();
    }
    if (typeof s.address === 'string' && s.address.trim()) {
      parsedSettings.address = s.address.trim();
    }
    if (typeof s.mobile === 'string' && s.mobile.trim()) {
      parsedSettings.mobile = s.mobile.trim();
    }
    if (typeof s.office === 'string' && s.office.trim()) {
      parsedSettings.office = s.office.trim();
    }
    if (typeof s.notice === 'string') {
      parsedSettings.notice = s.notice;
    }
    if (Object.keys(parsedSettings).length > 0) {
      settingsPayload = parsedSettings;
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Compute Totals & Counts
  // ---------------------------------------------------------------------------
  const sourceTotals = computeAccountingTotals({
    incomeData: validSourceIncome,
    expenseData: validSourceExpense,
    monthlyData: validSourceMonthly,
    constructionData: validSourceCon,
  });

  const preDbTotals = computeAccountingTotals(existing);

  const incomeStats = buildSectionStats(incomeRows);
  const expenseStats = buildSectionStats(expenseRows);
  const monthlyStats = buildSectionStats(monthlyRows);
  const constructionStats = buildSectionStats(constructionRows);

  return {
    fileName,
    fileSizeBytes,
    backupVersion:
      typeof root.backupVersion === 'string' || typeof root.backupVersion === 'number'
        ? root.backupVersion
        : undefined,
    backupCreatedAt: typeof root.createdAt === 'string' ? root.createdAt : undefined,
    detectedSections,
    incomeRows,
    expenseRows,
    monthlyRows,
    constructionRows,
    incomeSectors,
    expenseSectors,
    constructionSectors,
    settingsPayload,
    sourceTotals,
    preDbTotals,
    validationErrors,
    counts: {
      income: incomeStats,
      expense: expenseStats,
      monthly: monthlyStats,
      construction: constructionStats,
      totalBackupRecords:
        incomeStats.totalInBackup +
        expenseStats.totalInBackup +
        monthlyStats.totalInBackup +
        constructionStats.totalInBackup,
      totalNewToImport:
        incomeStats.newToImport +
        expenseStats.newToImport +
        monthlyStats.newToImport +
        constructionStats.newToImport,
      totalDuplicates:
        incomeStats.duplicateCount +
        expenseStats.duplicateCount +
        monthlyStats.duplicateCount +
        constructionStats.duplicateCount,
      totalInvalid:
        incomeStats.invalidCount +
        expenseStats.invalidCount +
        monthlyStats.invalidCount +
        constructionStats.invalidCount,
    },
  };
}

// Helper: Check if Supabase error is because legacy_id column doesn't exist yet (schema pre-003)
function isMissingLegacyIdColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; details?: string };
  const text = `${e.code || ''} ${e.message || ''} ${e.details || ''}`.toLowerCase();
  return text.includes('legacy_id') && (text.includes('does not exist') || text.includes('42703') || text.includes('schema cache'));
}

function isDuplicateDbError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; details?: string };
  const text = `${e.code || ''} ${e.message || ''} ${e.details || ''}`.toLowerCase();
  return e.code === '23505' || text.includes('duplicate key') || text.includes('unique constraint');
}

function formatDbErrorMessage(err: unknown): string {
  if (!err || typeof err !== 'object') return 'অজানা ডেটাবেজ ত্রুটি।';
  const e = err as { code?: string; message?: string; details?: string };
  if (e.code === '42501') return 'RLS অনুমতি নীতি অনুযায়ী এই টেবিলে লেখার অধিকার নেই।';
  if (e.code === '23514') return 'ডেটাবেজ ভ্যালিডেশন শর্ত পূরণ হয়নি (যেমন: শূন্য বা ঋণাত্মক অঙ্ক)।';
  if (e.code === '23505') return 'ডেটাবেজে ডুপ্লিকেট রেকর্ড ইতিমধ্যে বিদ্যমান।';
  return e.message || e.details || 'ডেটাবেজ সংযোগ বা লেখায় ত্রুটি।';
}

async function insertBatchWithFallback<T extends Record<string, unknown>>(params: {
  table: string;
  tableKind: MigrationErrorItem['table'];
  tableLabel: string;
  items: { rowIndex: number; summary: string; amount: number; payload: T }[];
  onProgress?: (done: number, total: number) => void;
}): Promise<{
  successCount: number;
  duplicateCount: number;
  failedCount: number;
  errors: MigrationErrorItem[];
}> {
  const { table, tableKind, tableLabel, items, onProgress } = params;
  if (!supabase || items.length === 0) {
    return { successCount: 0, duplicateCount: 0, failedCount: 0, errors: [] };
  }

  let successCount = 0;
  let duplicateCount = 0;
  let failedCount = 0;
  const errors: MigrationErrorItem[] = [];
  let supportsLegacyId = true;
  const BATCH_SIZE = 40;

  const stripLegacyId = (row: T): Record<string, unknown> => {
    const copy = { ...row };
    delete copy.legacy_id;
    return copy;
  };

  for (let start = 0; start < items.length; start += BATCH_SIZE) {
    const slice = items.slice(start, start + BATCH_SIZE);
    const batchPayloads = slice.map((it) =>
      supportsLegacyId ? it.payload : stripLegacyId(it.payload),
    );

    let batchRes = await supabase.from(table).insert(batchPayloads).select('id');

    if (batchRes.error && supportsLegacyId && isMissingLegacyIdColumnError(batchRes.error)) {
      supportsLegacyId = false;
      batchRes = await supabase
        .from(table)
        .insert(slice.map((it) => stripLegacyId(it.payload)))
        .select('id');
    }

    if (!batchRes.error) {
      successCount += slice.length;
    } else {
      // Fall back to row-by-row insert to isolate exact duplicates vs real errors
      for (const it of slice) {
        const singlePayload = supportsLegacyId ? it.payload : stripLegacyId(it.payload);
        let singleRes = await supabase.from(table).insert(singlePayload).select('id');
        if (singleRes.error && supportsLegacyId && isMissingLegacyIdColumnError(singleRes.error)) {
          supportsLegacyId = false;
          singleRes = await supabase.from(table).insert(stripLegacyId(it.payload)).select('id');
        }

        if (!singleRes.error) {
          successCount += 1;
        } else if (isDuplicateDbError(singleRes.error)) {
          duplicateCount += 1;
        } else {
          failedCount += 1;
          errors.push({
            table: tableKind,
            tableLabel,
            rowIndex: it.rowIndex,
            summary: it.summary,
            amount: it.amount,
            reason: formatDbErrorMessage(singleRes.error),
          });
        }
      }
    }

    onProgress?.(Math.min(items.length, start + slice.length), items.length);
  }

  return { successCount, duplicateCount, failedCount, errors };
}

export async function executeBackupMigration(params: {
  preview: MigrationPreviewResult;
  migrateSettings: boolean;
  isSupabaseMode: boolean;
  canManageCategories: boolean;
  canManageSettings: boolean;
  currentLocalState: {
    incomeData: IncomeRecord[];
    expenseData: ExpenseRecord[];
    monthlyData: MonthlyRecord[];
    constructionData: ConstructionRecord[];
    incomeSectors: string[];
    expenseSectors: string[];
    constructionSectors: string[];
    settings: InstitutionSettings;
  };
  onProgress?: (stageLabel: string, percent: number) => void;
  onCommitLocalState?: (next: {
    incomeData: IncomeRecord[];
    expenseData: ExpenseRecord[];
    monthlyData: MonthlyRecord[];
    constructionData: ConstructionRecord[];
    incomeSectors: string[];
    expenseSectors: string[];
    constructionSectors: string[];
    settings: InstitutionSettings;
  }) => void;
}): Promise<MigrationReportResult> {
  const {
    preview,
    migrateSettings,
    isSupabaseMode,
    canManageCategories,
    canManageSettings,
    currentLocalState,
    onProgress,
    onCommitLocalState,
  } = params;

  const allErrors: MigrationErrorItem[] = [...preview.validationErrors];
  const categoriesAdded = { income: 0, expense: 0, construction: 0 };
  let settingsMigrated = false;

  const incNewRows = preview.incomeRows.filter((r) => r.status === 'new');
  const expNewRows = preview.expenseRows.filter((r) => r.status === 'new');
  const monNewRows = preview.monthlyRows.filter((r) => r.status === 'new');
  const conNewRows = preview.constructionRows.filter((r) => r.status === 'new');

  const incSection: MigrationSectionStats = { ...preview.counts.income };
  const expSection: MigrationSectionStats = { ...preview.counts.expense };
  const monSection: MigrationSectionStats = { ...preview.counts.monthly };
  const conSection: MigrationSectionStats = { ...preview.counts.construction };

  let newDbTotals: AccountingTotalsSummary;

  if (isSupabaseMode && supabase) {
    // Stage 1: Categories
    onProgress?.('খাতসমূহ সংরক্ষণ করা হচ্ছে...', 10);
    const newIncSectors = preview.incomeSectors.filter((s) => s.isNew).map((s) => s.name);
    const newExpSectors = preview.expenseSectors.filter((s) => s.isNew).map((s) => s.name);
    const newConSectors = preview.constructionSectors.filter((s) => s.isNew).map((s) => s.name);

    if (canManageCategories) {
      if (newIncSectors.length > 0) {
        const { error } = await supabase
          .from('income_categories')
          .upsert(
            newIncSectors.map((name, i) => ({
              name,
              sort_order: currentLocalState.incomeSectors.length + i + 1,
            })),
            { onConflict: 'name', ignoreDuplicates: true },
          );
        if (error) {
          allErrors.push({
            table: 'income_sector',
            tableLabel: 'আয়ের খাত',
            rowIndex: 0,
            summary: newIncSectors.join(', '),
            reason: formatDbErrorMessage(error),
          });
        } else {
          categoriesAdded.income = newIncSectors.length;
        }
      }

      if (newExpSectors.length > 0) {
        const { error } = await supabase
          .from('expense_categories')
          .upsert(
            newExpSectors.map((name, i) => ({
              name,
              sort_order: currentLocalState.expenseSectors.length + i + 1,
            })),
            { onConflict: 'name', ignoreDuplicates: true },
          );
        if (error) {
          allErrors.push({
            table: 'expense_sector',
            tableLabel: 'ব্যয়ের খাত',
            rowIndex: 0,
            summary: newExpSectors.join(', '),
            reason: formatDbErrorMessage(error),
          });
        } else {
          categoriesAdded.expense = newExpSectors.length;
        }
      }

      if (newConSectors.length > 0) {
        const { error } = await supabase
          .from('construction_categories')
          .upsert(
            newConSectors.map((name, i) => ({
              name,
              sort_order: currentLocalState.constructionSectors.length + i + 1,
            })),
            { onConflict: 'name', ignoreDuplicates: true },
          );
        if (error) {
          allErrors.push({
            table: 'construction_sector',
            tableLabel: 'নির্মাণ খাত',
            rowIndex: 0,
            summary: newConSectors.join(', '),
            reason: formatDbErrorMessage(error),
          });
        } else {
          categoriesAdded.construction = newConSectors.length;
        }
      }
    }

    // Stage 2: Income Records
    onProgress?.('আয় রেকর্ড স্থানান্তর হচ্ছে...', 25);
    const incRes = await insertBatchWithFallback({
      table: 'income_records',
      tableKind: 'income',
      tableLabel: 'আয় (incomeData)',
      items: incNewRows.map((row) => {
        const r = row.record;
        const payload: Record<string, unknown> = {
          entry_date: r.date,
          book_no: r.bookNo,
          receipt_range: r.receiptRange,
          category_name: r.sector,
          donor: r.donor || '-',
          amount: r.amount,
          client_tx_id: r.clientTxId,
        };
        if (r.id) payload.id = r.id;
        if (r.legacyId) payload.legacy_id = r.legacyId;
        if (r.createdAt) payload.created_at = r.createdAt;
        return { rowIndex: row.rowIndex, summary: row.rawSummary, amount: r.amount, payload };
      }),
    });
    incSection.importedSuccess = incRes.successCount;
    incSection.duplicateCount += incRes.duplicateCount;
    incSection.importedFailed += incRes.failedCount;
    allErrors.push(...incRes.errors);

    // Stage 3: Expense Records
    onProgress?.('ব্যয় রেকর্ড স্থানান্তর হচ্ছে...', 45);
    const expRes = await insertBatchWithFallback({
      table: 'expense_records',
      tableKind: 'expense',
      tableLabel: 'ব্যয় (expenseData)',
      items: expNewRows.map((row) => {
        const r = row.record;
        const payload: Record<string, unknown> = {
          entry_date: r.date,
          category_name: r.sector,
          receiver: r.receiver || '-',
          note: r.note || '-',
          amount: r.amount,
          client_tx_id: r.clientTxId,
        };
        if (r.id) payload.id = r.id;
        if (r.legacyId) payload.legacy_id = r.legacyId;
        if (r.createdAt) payload.created_at = r.createdAt;
        return { rowIndex: row.rowIndex, summary: row.rawSummary, amount: r.amount, payload };
      }),
    });
    expSection.importedSuccess = expRes.successCount;
    expSection.duplicateCount += expRes.duplicateCount;
    expSection.importedFailed += expRes.failedCount;
    allErrors.push(...expRes.errors);

    // Stage 4: Monthly Accounts
    onProgress?.('মাসিক হিসাব স্থানান্তর হচ্ছে...', 65);
    const monRes = await insertBatchWithFallback({
      table: 'monthly_accounts',
      tableKind: 'monthly',
      tableLabel: 'মাসিক (monthlyData)',
      items: monNewRows.map((row) => {
        const r = row.record;
        const payload: Record<string, unknown> = {
          entry_date: r.date,
          month_year: r.monthYear,
          record_type: r.type,
          category_name: r.sector,
          title: r.title || '-',
          amount: r.amount,
          client_tx_id: r.clientTxId,
        };
        if (r.id) payload.id = r.id;
        if (r.legacyId) payload.legacy_id = r.legacyId;
        if (r.createdAt) payload.created_at = r.createdAt;
        return { rowIndex: row.rowIndex, summary: row.rawSummary, amount: r.amount, payload };
      }),
    });
    monSection.importedSuccess = monRes.successCount;
    monSection.duplicateCount += monRes.duplicateCount;
    monSection.importedFailed += monRes.failedCount;
    allErrors.push(...monRes.errors);

    // Stage 5: Construction Records
    onProgress?.('নির্মাণ হিসাব স্থানান্তর হচ্ছে...', 80);
    const conRes = await insertBatchWithFallback({
      table: 'construction_records',
      tableKind: 'construction',
      tableLabel: 'নির্মাণ (constructionData)',
      items: conNewRows.map((row) => {
        const r = row.record;
        const payload: Record<string, unknown> = {
          entry_date: r.date,
          record_type: r.type,
          category_name: r.sector,
          person: r.person || '-',
          amount: r.amount,
          note: r.note || '-',
          client_tx_id: r.clientTxId,
        };
        if (r.id) payload.id = r.id;
        if (r.legacyId) payload.legacy_id = r.legacyId;
        if (r.createdAt) payload.created_at = r.createdAt;
        return { rowIndex: row.rowIndex, summary: row.rawSummary, amount: r.amount, payload };
      }),
    });
    conSection.importedSuccess = conRes.successCount;
    conSection.duplicateCount += conRes.duplicateCount;
    conSection.importedFailed += conRes.failedCount;
    allErrors.push(...conRes.errors);

    // Stage 6: Settings (only if Super Admin + explicitly opted in + payload exists)
    if (migrateSettings && canManageSettings && preview.settingsPayload) {
      onProgress?.('প্রতিষ্ঠান সেটিংস আপডেট হচ্ছে...', 90);
      const merged = { ...currentLocalState.settings, ...preview.settingsPayload };
      const { error } = await supabase
        .from('app_settings')
        .update({
          institution_name: merged.institutionName || INSTITUTION.name,
          short_name: merged.shortName || INSTITUTION.shortName,
          logo_url: merged.logoUrl || INSTITUTION.logo,
          address: merged.address || INSTITUTION.address,
          mobile: merged.mobile || INSTITUTION.mobile,
          office: merged.office || INSTITUTION.office,
          notice: merged.notice || '',
        })
        .eq('setting_key', 'default');
      if (error) {
        allErrors.push({
          table: 'settings',
          tableLabel: 'সেটিংস (settings)',
          rowIndex: 1,
          summary: 'প্রতিষ্ঠানের সেটিংস ও নোটিশ',
          reason: formatDbErrorMessage(error),
        });
      } else {
        settingsMigrated = true;
      }
    }

    // Stage 7: Fresh Read-Back Verification directly from PostgreSQL
    onProgress?.('নতুন ডেটাবেজ থেকে হিসাব পুনরায় যাচাই হচ্ছে...', 96);
    const freshCloud = await fetchAllCloudData();
    newDbTotals = computeAccountingTotals({
      incomeData: freshCloud.incomeData,
      expenseData: freshCloud.expenseData,
      monthlyData: freshCloud.monthlyData,
      constructionData: freshCloud.constructionData,
    });
  } else {
    // Non-destructive Local Fallback Mode (never deletes existing data; only merges new valid records)
    onProgress?.('লোকাল ডেটাবেজে নিরাপদ মাইগ্রেশন যাচাই চলছে...', 50);

    const nextIncSectors = [...currentLocalState.incomeSectors];
    preview.incomeSectors.forEach((s) => {
      if (s.isNew && !nextIncSectors.includes(s.name)) {
        nextIncSectors.push(s.name);
        categoriesAdded.income += 1;
      }
    });

    const nextExpSectors = [...currentLocalState.expenseSectors];
    preview.expenseSectors.forEach((s) => {
      if (s.isNew && !nextExpSectors.includes(s.name)) {
        nextExpSectors.push(s.name);
        categoriesAdded.expense += 1;
      }
    });

    const nextConSectors = [...currentLocalState.constructionSectors];
    preview.constructionSectors.forEach((s) => {
      if (s.isNew && !nextConSectors.includes(s.name)) {
        nextConSectors.push(s.name);
        categoriesAdded.construction += 1;
      }
    });

    const nextIncome = [...currentLocalState.incomeData, ...incNewRows.map((r) => r.record)];
    const nextExpense = [...currentLocalState.expenseData, ...expNewRows.map((r) => r.record)];
    const nextMonthly = [...currentLocalState.monthlyData, ...monNewRows.map((r) => r.record)];
    const nextCon = [...currentLocalState.constructionData, ...conNewRows.map((r) => r.record)];

    incSection.importedSuccess = incNewRows.length;
    expSection.importedSuccess = expNewRows.length;
    monSection.importedSuccess = monNewRows.length;
    conSection.importedSuccess = conNewRows.length;

    let nextSettings = currentLocalState.settings;
    if (migrateSettings && canManageSettings && preview.settingsPayload) {
      nextSettings = { ...currentLocalState.settings, ...preview.settingsPayload };
      settingsMigrated = true;
    }

    onCommitLocalState?.({
      incomeData: nextIncome,
      expenseData: nextExpense,
      monthlyData: nextMonthly,
      constructionData: nextCon,
      incomeSectors: nextIncSectors,
      expenseSectors: nextExpSectors,
      constructionSectors: nextConSectors,
      settings: nextSettings,
    });

    newDbTotals = computeAccountingTotals({
      incomeData: nextIncome,
      expenseData: nextExpense,
      monthlyData: nextMonthly,
      constructionData: nextCon,
    });
  }

  onProgress?.('মাইগ্রেশন রিপোর্ট তৈরি হচ্ছে...', 100);

  const oldTotals = preview.sourceTotals;
  const differences = {
    generalIncomeDiff: roundMoney(newDbTotals.generalIncomeTotal - oldTotals.generalIncomeTotal),
    generalExpenseDiff: roundMoney(newDbTotals.generalExpenseTotal - oldTotals.generalExpenseTotal),
    generalBalanceDiff: roundMoney(newDbTotals.generalBalance - oldTotals.generalBalance),
    constructionIncomeDiff: roundMoney(
      newDbTotals.constructionIncomeTotal - oldTotals.constructionIncomeTotal,
    ),
    constructionExpenseDiff: roundMoney(
      newDbTotals.constructionExpenseTotal - oldTotals.constructionExpenseTotal,
    ),
    constructionBalanceDiff: roundMoney(
      newDbTotals.constructionBalance - oldTotals.constructionBalance,
    ),
  };

  const isReconciled =
    Math.abs(differences.generalIncomeDiff) < 0.01 &&
    Math.abs(differences.generalExpenseDiff) < 0.01 &&
    Math.abs(differences.generalBalanceDiff) < 0.01 &&
    Math.abs(differences.constructionIncomeDiff) < 0.01 &&
    Math.abs(differences.constructionExpenseDiff) < 0.01 &&
    Math.abs(differences.constructionBalanceDiff) < 0.01;

  const totalImportSuccess =
    incSection.importedSuccess +
    expSection.importedSuccess +
    monSection.importedSuccess +
    conSection.importedSuccess;

  const totalImportFailed =
    incSection.importedFailed +
    expSection.importedFailed +
    monSection.importedFailed +
    conSection.importedFailed;

  const totalDuplicateCount =
    incSection.duplicateCount +
    expSection.duplicateCount +
    monSection.duplicateCount +
    conSection.duplicateCount;

  const incompleteReasons: string[] = [];
  if (totalImportFailed > 0) {
    incompleteReasons.push(
      `${toBnDigits(totalImportFailed)} টি রেকর্ড ত্রুটি বা বাধার কারণে ইমপোর্ট করা যায়নি (নিচের Error Report দেখুন)।`,
    );
  }
  if (!isReconciled) {
    incompleteReasons.push(
      'পুরোনো JSON ব্যাকআপের মোট হিসাবের সাথে নতুন ডেটাবেজের মোট হিসাবের অঙ্ক পুরোপুরি মেলেনি।',
    );
    const hadPreExisting =
      preview.preDbTotals.incomeCount +
        preview.preDbTotals.expenseCount +
        preview.preDbTotals.monthlyCount +
        preview.preDbTotals.constructionCount >
      0;
    if (hadPreExisting) {
      incompleteReasons.push(
        'লক্ষ্য করুন: মাইগ্রেশনের আগেই ডেটাবেজে পূর্বের কিছু রেকর্ড সংরক্ষিত ছিল, যার ফলে নতুন মোট হিসাব পুরোনো ফাইলের চেয়ে ভিন্ন হতে পারে।',
      );
    }
    const hadIntraDuplicates =
      preview.incomeRows.some((r) => r.status === 'duplicate_file') ||
      preview.expenseRows.some((r) => r.status === 'duplicate_file') ||
      preview.monthlyRows.some((r) => r.status === 'duplicate_file') ||
      preview.constructionRows.some((r) => r.status === 'duplicate_file');
    if (hadIntraDuplicates) {
      incompleteReasons.push(
        'আপলোডকৃত JSON ফাইলের ভেতর ডুপ্লিকেট রেকর্ড থাকায় সেগুলো বাদ পড়েছে এবং অঙ্কের পার্থক্য তৈরি হয়েছে।',
      );
    }
  }

  return {
    executedAt: new Date().toISOString(),
    targetMode: isSupabaseMode ? 'supabase' : 'local',
    fileName: preview.fileName,
    isComplete: isReconciled && totalImportFailed === 0,
    isReconciled,
    incompleteReasons,
    settingsMigrated,
    categoriesAdded,
    sections: {
      income: incSection,
      expense: expSection,
      monthly: monSection,
      construction: conSection,
    },
    summaryCounts: {
      totalIncomeRecords: incSection.totalInBackup,
      totalExpenseRecords: expSection.totalInBackup,
      totalMonthlyRecords: monSection.totalInBackup,
      totalConstructionRecords: conSection.totalInBackup,
      totalImportSuccess,
      totalImportFailed,
      totalDuplicateCount,
    },
    oldTotals,
    preDbTotals: preview.preDbTotals,
    newDbTotals,
    differences,
    errors: allErrors,
  };
}
