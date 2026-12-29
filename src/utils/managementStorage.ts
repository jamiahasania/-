import { createDefaultPortalState } from '../data/madrasahSeed';
import type { MadrasahPortalState } from '../types/management';

const PORTAL_STORAGE_KEY = 'madrasah_portal_management_v1';
const IDB_NAME = 'madrasah_jamia_storage_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'kv_store';
const IDB_PORTAL_KEY = 'portal_state';
const LAST_SAVED_KEY = 'madrasah_portal_last_saved';

export interface PortalSaveResult {
  ok: boolean;
  backend: 'indexeddb' | 'localstorage' | 'memory';
  savedAt: string;
  error?: string;
}

export function normalizePortalState(
  parsed: Partial<MadrasahPortalState> | null | undefined,
): MadrasahPortalState {
  const fallback = createDefaultPortalState();
  if (!parsed || typeof parsed !== 'object') return fallback;
  const fallbackGalleryById = new Map(fallback.gallery.map((g) => [g.id, g.imageUrl]));
  const normalizedGallery =
    Array.isArray(parsed.gallery) && parsed.gallery.length > 0
      ? parsed.gallery.map((item) => {
          if (
            item &&
            typeof item.imageUrl === 'string' &&
            item.imageUrl.startsWith('/assets/') &&
            fallbackGalleryById.has(item.id)
          ) {
            return { ...item, imageUrl: fallbackGalleryById.get(item.id)! };
          }
          return item;
        })
      : fallback.gallery;
  return {
    gallery: normalizedGallery,
    achievements:
      Array.isArray(parsed.achievements) && parsed.achievements.length > 0
        ? parsed.achievements
        : fallback.achievements,
    students: Array.isArray(parsed.students) ? parsed.students : fallback.students,
    admissions: Array.isArray(parsed.admissions) ? parsed.admissions : fallback.admissions,
    books:
      Array.isArray(parsed.books) && parsed.books.length > 0 ? parsed.books : fallback.books,
    teachers: Array.isArray(parsed.teachers) ? parsed.teachers : fallback.teachers,
    leaveRequests: Array.isArray(parsed.leaveRequests)
      ? parsed.leaveRequests
      : fallback.leaveRequests,
    payroll: Array.isArray(parsed.payroll) ? parsed.payroll : fallback.payroll,
    requisitions: Array.isArray(parsed.requisitions)
      ? parsed.requisitions
      : fallback.requisitions,
    storeItems: Array.isArray(parsed.storeItems) ? parsed.storeItems : fallback.storeItems,
    staffTasks: Array.isArray(parsed.staffTasks) ? parsed.staffTasks : fallback.staffTasks,
    routineSlots: Array.isArray(parsed.routineSlots)
      ? parsed.routineSlots
      : fallback.routineSlots,
    proxyClasses: Array.isArray(parsed.proxyClasses)
      ? parsed.proxyClasses
      : fallback.proxyClasses,
    syllabus: Array.isArray(parsed.syllabus) ? parsed.syllabus : fallback.syllabus,
    lessonPlans: Array.isArray(parsed.lessonPlans) ? parsed.lessonPlans : fallback.lessonPlans,
    onlineClasses: Array.isArray(parsed.onlineClasses)
      ? parsed.onlineClasses
      : fallback.onlineClasses,
    mcqQuestions: Array.isArray(parsed.mcqQuestions)
      ? parsed.mcqQuestions
      : fallback.mcqQuestions,
    events: Array.isArray(parsed.events) ? parsed.events : fallback.events,
    attendance: Array.isArray(parsed.attendance) ? parsed.attendance : fallback.attendance,
    smsLogs: Array.isArray(parsed.smsLogs) ? parsed.smsLogs : fallback.smsLogs,
    notices: Array.isArray(parsed.notices) ? parsed.notices : fallback.notices,
  };
}

export function loadPortalState(): MadrasahPortalState {
  const fallback = createDefaultPortalState();
  try {
    const raw = localStorage.getItem(PORTAL_STORAGE_KEY);
    if (!raw) return fallback;
    return normalizePortalState(JSON.parse(raw) as Partial<MadrasahPortalState>);
  } catch {
    return fallback;
  }
}

export function getLastPortalSavedAt(): string | null {
  try {
    return localStorage.getItem(LAST_SAVED_KEY);
  } catch {
    return null;
  }
}

function openPortalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openPortalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openPortalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    store.put(value, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to write IndexedDB'));
    };
  });
}

export async function requestPersistentBrowserStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported browser permission checks
  }
  return false;
}

/**
 * Loads full portal state preferring high-capacity IndexedDB.
 * Automatically migrates existing localStorage records into IndexedDB on first run.
 */
export async function loadPortalStateAsync(): Promise<{
  state: MadrasahPortalState;
  source: 'indexeddb' | 'localstorage' | 'default';
}> {
  try {
    const stored = await idbGet<Partial<MadrasahPortalState>>(IDB_PORTAL_KEY);
    if (stored && typeof stored === 'object') {
      return { state: normalizePortalState(stored), source: 'indexeddb' };
    }
  } catch {
    // Fall back to localStorage below
  }

  try {
    const raw = localStorage.getItem(PORTAL_STORAGE_KEY);
    if (raw) {
      const normalized = normalizePortalState(
        JSON.parse(raw) as Partial<MadrasahPortalState>,
      );
      try {
        await idbSet(IDB_PORTAL_KEY, normalized);
      } catch {
        // Keep localStorage copy
      }
      return { state: normalized, source: 'localstorage' };
    }
  } catch {
    // Fall back to default
  }

  return { state: createDefaultPortalState(), source: 'default' };
}

/**
 * Saves full portal state to high-capacity IndexedDB (safe for large photos/records)
 * and keeps a lightweight mirror in localStorage when within quota (< 2.5MB).
 */
export async function savePortalStateAsync(
  state: MadrasahPortalState,
): Promise<PortalSaveResult> {
  const savedAt = new Date().toISOString();
  let serialized = '';
  try {
    serialized = JSON.stringify(state);
  } catch {
    return {
      ok: false,
      backend: 'memory',
      savedAt,
      error: 'ডেটা প্রক্রিয়াকরণে সমস্যা হয়েছে।',
    };
  }

  let savedToIdb = false;
  try {
    await idbSet(IDB_PORTAL_KEY, state);
    savedToIdb = true;
  } catch {
    savedToIdb = false;
  }

  let savedToLocal = false;
  // Mirror to localStorage only when safely below ~2.5MB UTF-16 limit so accounting keys always keep room
  if (serialized.length < 2_500_000) {
    try {
      localStorage.setItem(PORTAL_STORAGE_KEY, serialized);
      savedToLocal = true;
    } catch {
      savedToLocal = false;
    }
  }

  try {
    localStorage.setItem(LAST_SAVED_KEY, savedAt);
  } catch {
    // Ignore timestamp write error if localStorage is full
  }

  if (savedToIdb) {
    return { ok: true, backend: 'indexeddb', savedAt };
  }
  if (savedToLocal) {
    return { ok: true, backend: 'localstorage', savedAt };
  }
  return {
    ok: false,
    backend: 'memory',
    savedAt,
    error: 'ব্রাউজারের স্টোরেজ পূর্ণ হয়ে গেছে। অনুগ্রহ করে এখনই পূর্ণাঙ্গ JSON ব্যাকআপ ডাউনলোড করুন।',
  };
}

export function savePortalState(state: MadrasahPortalState): void {
  void savePortalStateAsync(state);
}

export function countPortalRecords(state: MadrasahPortalState) {
  return {
    students: state.students.length,
    admissions: state.admissions.length,
    books: state.books.length,
    teachers: state.teachers.length,
    leaveRequests: state.leaveRequests.length,
    payroll: state.payroll.length,
    requisitions: state.requisitions.length,
    storeItems: state.storeItems.length,
    staffTasks: state.staffTasks.length,
    routineSlots: state.routineSlots.length,
    proxyClasses: state.proxyClasses.length,
    syllabus: state.syllabus.length,
    lessonPlans: state.lessonPlans.length,
    onlineClasses: state.onlineClasses.length,
    mcqQuestions: state.mcqQuestions.length,
    events: state.events.length,
    attendance: state.attendance.length,
    smsLogs: state.smsLogs.length,
    gallery: state.gallery.length,
    achievements: state.achievements.length,
    notices: state.notices.length,
    totalCampusRecords:
      state.students.length +
      state.admissions.length +
      state.books.length +
      state.teachers.length +
      state.leaveRequests.length +
      state.payroll.length +
      state.requisitions.length +
      state.storeItems.length +
      state.staffTasks.length +
      state.routineSlots.length +
      state.proxyClasses.length +
      state.syllabus.length +
      state.lessonPlans.length +
      state.onlineClasses.length +
      state.mcqQuestions.length +
      state.events.length +
      state.attendance.length +
      state.smsLogs.length +
      state.gallery.length +
      state.achievements.length +
      state.notices.length,
  };
}
