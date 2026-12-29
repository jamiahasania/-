import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { cloudAuditLogs, madrasahState, publicAdmissions, users } from './schema.ts';

export type CloudRole = 'super_admin' | 'admin' | 'accountant' | 'viewer';

const WORKSPACE_ID = 'main';

export interface CloudUserRow {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: CloudRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface FullCloudStatePayload {
  incomeData: unknown[];
  expenseData: unknown[];
  monthlyData: unknown[];
  constructionData: unknown[];
  incomeSectors: string[];
  expenseSectors: string[];
  constructionSectors: string[];
  settings: Record<string, unknown>;
  printOptions: Record<string, unknown>;
  portalState: Record<string, unknown>;
}

function normalizeRoleValue(val: string | null | undefined): CloudRole {
  if (val === 'super_admin' || val === 'admin' || val === 'accountant' || val === 'viewer') {
    return val;
  }
  return 'viewer';
}

export async function getOrCreateCloudUser(
  uid: string,
  email: string,
  displayName: string,
): Promise<{ user: CloudUserRow; isFirstUser: boolean }> {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email,
          displayName: displayName || existing[0].displayName,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return {
        user: { ...updated[0], role: normalizeRoleValue(updated[0].role) },
        isFirstUser: false,
      };
    }

    // Check whether any user exists yet; the very first authenticated account becomes super_admin owner
    const anyUser = await db.select({ id: users.id }).from(users).limit(1);
    const assignedRole: CloudRole = anyUser.length === 0 ? 'super_admin' : 'viewer';

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || email.split('@')[0] || 'User',
        role: assignedRole,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName: displayName || email.split('@')[0] || 'User', updatedAt: new Date() },
      })
      .returning();

    return {
      user: { ...inserted[0], role: normalizeRoleValue(inserted[0].role) },
      isFirstUser: anyUser.length === 0,
    };
  } catch (error) {
    console.error('Database user sync failed:', error);
    throw new Error('ব্যবহারকারীর তথ্য যাচাই করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', {
      cause: error,
    });
  }
}

export async function getWorkspaceState() {
  try {
    const rows = await db
      .select()
      .from(madrasahState)
      .where(eq(madrasahState.id, WORKSPACE_ID))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database workspace read failed:', error);
    throw new Error('সংরক্ষিত তথ্য লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', {
      cause: error,
    });
  }
}

export async function saveWorkspaceState(
  actor: { uid: string; email: string },
  payload: FullCloudStatePayload,
  summary = 'সব তথ্য স্বয়ংক্রিয়ভাবে সংরক্ষিত হয়েছে',
) {
  try {
    const existing = await db
      .select({
        id: madrasahState.id,
        ownerUid: madrasahState.ownerUid,
        revision: madrasahState.revision,
      })
      .from(madrasahState)
      .where(eq(madrasahState.id, WORKSPACE_ID))
      .limit(1);

    const now = new Date();
    const nextRevision = existing.length > 0 ? existing[0].revision + 1 : 1;

    const saved = await db
      .insert(madrasahState)
      .values({
        id: WORKSPACE_ID,
        ownerUid: existing.length > 0 ? existing[0].ownerUid : actor.uid,
        incomeData: payload.incomeData,
        expenseData: payload.expenseData,
        monthlyData: payload.monthlyData,
        constructionData: payload.constructionData,
        incomeSectors: payload.incomeSectors,
        expenseSectors: payload.expenseSectors,
        constructionSectors: payload.constructionSectors,
        settings: payload.settings,
        printOptions: payload.printOptions,
        portalState: payload.portalState,
        revision: nextRevision,
        updatedByUid: actor.uid,
        updatedByEmail: actor.email,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: madrasahState.id,
        set: {
          incomeData: payload.incomeData,
          expenseData: payload.expenseData,
          monthlyData: payload.monthlyData,
          constructionData: payload.constructionData,
          incomeSectors: payload.incomeSectors,
          expenseSectors: payload.expenseSectors,
          constructionSectors: payload.constructionSectors,
          settings: payload.settings,
          printOptions: payload.printOptions,
          portalState: payload.portalState,
          revision: nextRevision,
          updatedByUid: actor.uid,
          updatedByEmail: actor.email,
          updatedAt: now,
        },
      })
      .returning({
        id: madrasahState.id,
        revision: madrasahState.revision,
        updatedAt: madrasahState.updatedAt,
      });

    await db.insert(cloudAuditLogs).values({
      actorUid: actor.uid,
      actorEmail: actor.email,
      action: existing.length > 0 ? 'SYNC_UPDATE' : 'INITIAL_CLOUD_BACKUP',
      summary,
      revision: saved[0].revision,
    });

    return saved[0];
  } catch (error) {
    console.error('Database workspace save failed:', error);
    throw new Error('ক্লাউডে তথ্য সংরক্ষণ করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', {
      cause: error,
    });
  }
}

export async function insertPublicAdmission(id: string, payload: Record<string, unknown>) {
  try {
    const inserted = await db
      .insert(publicAdmissions)
      .values({
        id,
        payload,
        status: 'অপেক্ষমান',
      })
      .onConflictDoNothing()
      .returning({ id: publicAdmissions.id, createdAt: publicAdmissions.createdAt });
    return inserted[0] ?? null;
  } catch (error) {
    console.error('Database admission insert failed:', error);
    throw new Error('ভর্তি আবেদন সংরক্ষণ করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', {
      cause: error,
    });
  }
}

export async function listPublicAdmissions() {
  try {
    return await db
      .select()
      .from(publicAdmissions)
      .orderBy(desc(publicAdmissions.createdAt))
      .limit(300);
  } catch (error) {
    console.error('Database admissions read failed:', error);
    throw new Error('ভর্তি আবেদন লোড করতে সমস্যা হয়েছে।', { cause: error });
  }
}

export async function listCloudUsers(): Promise<CloudUserRow[]> {
  try {
    const rows = await db.select().from(users).orderBy(users.createdAt);
    return rows.map((r) => ({ ...r, role: normalizeRoleValue(r.role) }));
  } catch (error) {
    console.error('Database users list failed:', error);
    throw new Error('ব্যবহারকারী তালিকা লোড করতে সমস্যা হয়েছে।', { cause: error });
  }
}

export async function updateCloudUserRole(targetUid: string, role: CloudRole) {
  try {
    const rows = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.uid, targetUid))
      .returning();
    return rows[0] ? { ...rows[0], role: normalizeRoleValue(rows[0].role) } : null;
  } catch (error) {
    console.error('Database role update failed:', error);
    throw new Error('ভূমিকা পরিবর্তন করতে সমস্যা হয়েছে।', { cause: error });
  }
}

export async function listCloudAuditLogs() {
  try {
    return await db
      .select()
      .from(cloudAuditLogs)
      .orderBy(desc(cloudAuditLogs.createdAt))
      .limit(100);
  } catch (error) {
    console.error('Database audit logs read failed:', error);
    throw new Error('অডিট লগ লোড করতে সমস্যা হয়েছে।', { cause: error });
  }
}

export async function getPublicPortalSnapshot() {
  try {
    const row = await db
      .select({
        settings: madrasahState.settings,
        portalState: madrasahState.portalState,
        updatedAt: madrasahState.updatedAt,
      })
      .from(madrasahState)
      .where(eq(madrasahState.id, WORKSPACE_ID))
      .limit(1);

    if (!row[0]) return null;

    const rawPortal = (row[0].portalState || {}) as Record<string, unknown>;
    const rawSettings = (row[0].settings || {}) as Record<string, unknown>;

    const syllabusArr = Array.isArray(rawPortal.syllabus)
      ? rawPortal.syllabus.filter(
          (item) =>
            item &&
            typeof item === 'object' &&
            (item as { publicVisible?: boolean; published?: boolean }).publicVisible !== false &&
            (item as { publicVisible?: boolean; published?: boolean }).published !== false,
        )
      : [];
    const eventsArr = Array.isArray(rawPortal.events)
      ? rawPortal.events.filter(
          (item) =>
            item &&
            typeof item === 'object' &&
            (item as { publicVisible?: boolean; published?: boolean }).publicVisible !== false &&
            (item as { publicVisible?: boolean; published?: boolean }).published !== false,
        )
      : [];

    // Strict allowlist: never leak accounting ledgers, students, staff salaries, passwords, or private applications
    return {
      settings: {
        institutionName: rawSettings.institutionName,
        shortName: rawSettings.shortName,
        logoUrl: rawSettings.logoUrl,
        heroImageUrl: rawSettings.heroImageUrl,
        address: rawSettings.address,
        mobile: rawSettings.mobile,
        office: rawSettings.office,
        notice: rawSettings.notice,
      },
      portal: {
        gallery: Array.isArray(rawPortal.gallery) ? rawPortal.gallery : [],
        achievements: Array.isArray(rawPortal.achievements) ? rawPortal.achievements : [],
        notices: Array.isArray(rawPortal.notices) ? rawPortal.notices : [],
        books: Array.isArray(rawPortal.books) ? rawPortal.books : [],
        syllabus: syllabusArr,
        events: eventsArr,
      },
      updatedAt: row[0].updatedAt,
    };
  } catch (error) {
    console.error('Database public portal read failed:', error);
    throw new Error('পাবলিক তথ্য লোড করতে সমস্যা হয়েছে।', { cause: error });
  }
}
