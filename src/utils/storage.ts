import {
  DEFAULT_CONSTRUCTION_SECTORS,
  DEFAULT_EXPENSE_SECTORS,
  DEFAULT_INCOME_SECTORS,
  DEFAULT_PRINT_OPTIONS,
  DEFAULT_USERS,
  INSTITUTION,
  STORAGE_KEYS,
} from '../constants/institution';
import type {
  ConstructionRecord,
  ExpenseRecord,
  IncomeRecord,
  InstitutionSettings,
  MonthlyRecord,
  PrintOptions,
  UserAccount,
} from '../types/accounting';
import { todayIso } from './bengali';
import { getDefaultPermissionsForRole, normalizeRole } from './permissions';

export function readArrayStorage<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function readObjectStorage<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? { ...fallback, ...(parsed as Partial<T>) }
      : fallback;
  } catch {
    return fallback;
  }
}

export function loadAllAppData() {
  const incomeData = readArrayStorage<IncomeRecord>(STORAGE_KEYS.income);
  const expenseData = readArrayStorage<ExpenseRecord>(STORAGE_KEYS.expense);
  const monthlyData = readArrayStorage<MonthlyRecord>(STORAGE_KEYS.monthly);
  const savedIncSectors = readArrayStorage<string>(STORAGE_KEYS.incomeSectors);
  const savedExpSectors = readArrayStorage<string>(STORAGE_KEYS.expenseSectors);
  const constructionData = readArrayStorage<ConstructionRecord>(STORAGE_KEYS.constructionData);
  const savedConSectors = readArrayStorage<string>(STORAGE_KEYS.constructionSectors);
  const savedUsers = readArrayStorage<UserAccount>(STORAGE_KEYS.users);

  const incomeSectors = savedIncSectors.length ? savedIncSectors : [...DEFAULT_INCOME_SECTORS];
  const expenseSectors = savedExpSectors.length ? savedExpSectors : [...DEFAULT_EXPENSE_SECTORS];

  const constructionSectors = [...savedConSectors];
  DEFAULT_CONSTRUCTION_SECTORS.forEach((s) => {
    if (!constructionSectors.includes(s)) constructionSectors.push(s);
  });
  constructionData.forEach((r) => {
    if (r.sector && !constructionSectors.includes(r.sector)) constructionSectors.push(r.sector);
  });

  const settings = readObjectStorage<InstitutionSettings>(STORAGE_KEYS.settings, {
    notice: INSTITUTION.defaultNotice,
    institutionName: INSTITUTION.name,
    shortName: INSTITUTION.shortName,
    logoUrl: INSTITUTION.logo,
    address: INSTITUTION.address,
    mobile: INSTITUTION.mobile,
    office: INSTITUTION.office,
  });

  const printOptions = readObjectStorage<PrintOptions>(
    STORAGE_KEYS.printOptions,
    DEFAULT_PRINT_OPTIONS,
  );

  const users = (savedUsers.length ? savedUsers : [...DEFAULT_USERS]).map((u) => {
    const role = normalizeRole(u.role);
    return {
      ...u,
      role,
      permissions: u.permissions
        ? { ...getDefaultPermissionsForRole(role), ...u.permissions }
        : getDefaultPermissionsForRole(role),
    };
  });
  const lastDate = localStorage.getItem(STORAGE_KEYS.lastDate) || todayIso();

  return {
    incomeData,
    expenseData,
    monthlyData,
    incomeSectors,
    expenseSectors,
    constructionData,
    constructionSectors,
    settings,
    printOptions,
    users,
    lastDate,
  };
}

export function saveGeneralAppData(payload: {
  incomeData: IncomeRecord[];
  expenseData: ExpenseRecord[];
  monthlyData: MonthlyRecord[];
  incomeSectors: string[];
  expenseSectors: string[];
  settings: InstitutionSettings;
}): void {
  localStorage.setItem(STORAGE_KEYS.income, JSON.stringify(payload.incomeData));
  localStorage.setItem(STORAGE_KEYS.expense, JSON.stringify(payload.expenseData));
  localStorage.setItem(STORAGE_KEYS.monthly, JSON.stringify(payload.monthlyData));
  localStorage.setItem(STORAGE_KEYS.incomeSectors, JSON.stringify(payload.incomeSectors));
  localStorage.setItem(STORAGE_KEYS.expenseSectors, JSON.stringify(payload.expenseSectors));
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(payload.settings));
}

export function saveConstructionAppData(payload: {
  constructionData: ConstructionRecord[];
  constructionSectors: string[];
}): void {
  localStorage.setItem(STORAGE_KEYS.constructionData, JSON.stringify(payload.constructionData));
  localStorage.setItem(
    STORAGE_KEYS.constructionSectors,
    JSON.stringify(payload.constructionSectors),
  );
}

export function saveUsersData(users: UserAccount[]): void {
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
}

export function savePrintOptions(options: PrintOptions): void {
  localStorage.setItem(STORAGE_KEYS.printOptions, JSON.stringify(options));
}

export function saveLastDate(dateIso: string): void {
  if (dateIso) localStorage.setItem(STORAGE_KEYS.lastDate, dateIso);
}
