import type { UserPermissions, UserProfile, UserRole } from '../types/accounting';

export const FULL_PERMISSIONS: UserPermissions = {
  can_create_income: true,
  can_edit_income: true,
  can_delete_income: true,
  can_create_expense: true,
  can_edit_expense: true,
  can_delete_expense: true,
  can_manage_monthly: true,
  can_manage_construction: true,
  can_manage_categories: true,
  can_view_reports: true,
  can_export_backup: true,
  can_restore_backup: true,
};

export const DEFAULT_ADMIN_PERMISSIONS: UserPermissions = {
  can_create_income: true,
  can_edit_income: true,
  can_delete_income: false,
  can_create_expense: true,
  can_edit_expense: true,
  can_delete_expense: false,
  can_manage_monthly: true,
  can_manage_construction: true,
  can_manage_categories: true,
  can_view_reports: true,
  can_export_backup: true,
  can_restore_backup: false,
};

export const DEFAULT_ACCOUNTANT_PERMISSIONS: UserPermissions = {
  can_create_income: true,
  can_edit_income: false,
  can_delete_income: false,
  can_create_expense: true,
  can_edit_expense: false,
  can_delete_expense: false,
  can_manage_monthly: false,
  can_manage_construction: false,
  can_manage_categories: false,
  can_view_reports: true,
  can_export_backup: false,
  can_restore_backup: false,
};

export const DEFAULT_VIEWER_PERMISSIONS: UserPermissions = {
  can_create_income: false,
  can_edit_income: false,
  can_delete_income: false,
  can_create_expense: false,
  can_edit_expense: false,
  can_delete_expense: false,
  can_manage_monthly: false,
  can_manage_construction: false,
  can_manage_categories: false,
  can_view_reports: true,
  can_export_backup: false,
  can_restore_backup: false,
};

export const DEFAULT_EDITOR_PERMISSIONS = DEFAULT_ACCOUNTANT_PERMISSIONS;

export function getDefaultPermissionsForRole(role: UserRole): UserPermissions {
  switch (role) {
    case 'super_admin':
      return { ...FULL_PERMISSIONS };
    case 'admin':
      return { ...DEFAULT_ADMIN_PERMISSIONS };
    case 'accountant':
      return { ...DEFAULT_ACCOUNTANT_PERMISSIONS };
    case 'viewer':
    default:
      return { ...DEFAULT_VIEWER_PERMISSIONS };
  }
}

export const ROLE_LABELS_BN: Record<UserRole, string> = {
  super_admin: 'সুপার অ্যাডমিন',
  admin: 'অ্যাডমিন',
  accountant: 'হিসাবরক্ষক (Accountant)',
  viewer: 'ভিউয়ার (শুধু দেখবে)',
};

export const ROLE_DESCRIPTIONS_BN: Record<UserRole, string> = {
  super_admin: 'সর্বোচ্চ ক্ষমতা: ব্যবহারকারী, ভূমিকা, অনুমতি, ডেটাবেজ, ব্যাকআপ ও সেটিংসসহ পূর্ণ নিয়ন্ত্রণ',
  admin: 'সুপার অ্যাডমিনের দেওয়া নির্ধারিত অনুমতি অনুযায়ী হিসাব ও তহবিল পরিচালনা',
  accountant: 'দৈনন্দিন আয়-ব্যয় এন্ট্রি ও রিপোর্ট দেখা (অনুমতি সাপেক্ষে পরিবর্তনযোগ্য)',
  viewer: 'শুধুমাত্র হিসাব দেখতে পারবে (কোনো এন্ট্রি, সম্পাদনা বা ডিলিট করতে পারবে না)',
};

export const PERMISSION_LABELS_BN: Record<keyof UserPermissions, string> = {
  can_create_income: 'নতুন আয় এন্ট্রি',
  can_edit_income: 'আয় সম্পাদনা',
  can_delete_income: 'আয় মুছে ফেলা',
  can_create_expense: 'নতুন ব্যয় এন্ট্রি',
  can_edit_expense: 'ব্যয় সম্পাদনা',
  can_delete_expense: 'ব্যয় মুছে ফেলা',
  can_manage_monthly: 'মাসিক হিসাব পরিচালনা',
  can_manage_construction: 'নির্মাণ তহবিল পরিচালনা',
  can_manage_categories: 'আয়-ব্যয়ের খাত পরিচালনা',
  can_view_reports: 'রিপোর্ট, লেজার ও প্রিন্ট দেখা',
  can_export_backup: 'ব্যাকআপ ডাউনলোড (Export)',
  can_restore_backup: 'ব্যাকআপ রিস্টোর ও রিসেট',
};

export function normalizeRole(rawRole: unknown): UserRole {
  const r = String(rawRole || '').trim();
  if (r === 'super_admin' || r === 'admin' || r === 'accountant' || r === 'viewer') return r;
  if (r === 'editor') return 'accountant';
  return 'viewer';
}

export function isSuperAdmin(profile: UserProfile | null): boolean {
  return Boolean(
    profile && profile.isApproved && profile.isActive && profile.role === 'super_admin',
  );
}

export function isAdminOrSuper(profile: UserProfile | null): boolean {
  return Boolean(
    profile &&
      profile.isApproved &&
      profile.isActive &&
      (profile.role === 'super_admin' || profile.role === 'admin'),
  );
}

export function canPerform(
  profile: UserProfile | null,
  permission: keyof UserPermissions,
): boolean {
  if (!profile || !profile.isApproved || !profile.isActive) return false;
  if (profile.role === 'super_admin') return true;
  if (profile.role === 'viewer') {
    if (permission === 'can_view_reports') {
      return profile.permissions?.can_view_reports ?? true;
    }
    return false;
  }
  return Boolean(profile.permissions?.[permission]);
}
