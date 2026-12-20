import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { UserPermissions, UserProfile, UserRole } from '../../types/accounting';
import { toBnDigits } from '../../utils/bengali';
import {
  DEFAULT_VIEWER_PERMISSIONS,
  FULL_PERMISSIONS,
  PERMISSION_LABELS_BN,
  ROLE_LABELS_BN,
  getDefaultPermissionsForRole,
} from '../../utils/permissions';
import { PageHeader } from '../ui/PageHeader';

interface UsersViewProps {
  profiles: UserProfile[];
  currentProfile: UserProfile;
  isSupabaseMode: boolean;
  adminApiAvailable: boolean;
  loading: boolean;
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
  onLockOrLogout: () => void;
}

export function UsersView({
  profiles,
  currentProfile,
  isSupabaseMode,
  adminApiAvailable,
  loading,
  onRefresh,
  onCreateUser,
  onApproveUser,
  onUpdateRole,
  onUpdatePermissions,
  onToggleActive,
  onResetPassword,
  onDeleteUser,
  onLockOrLogout,
}: UsersViewProps) {
  const isSuperAdmin = currentProfile.role === 'super_admin' && currentProfile.isApproved;

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('accountant');
  const [password, setPassword] = useState('');
  const [newPerms, setNewPerms] = useState<UserPermissions>(() =>
    getDefaultPermissionsForRole('accountant'),
  );
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [permEditorId, setPermEditorId] = useState<string | null>(null);
  const [draftPerms, setDraftPerms] = useState<UserPermissions>(() =>
    getDefaultPermissionsForRole('accountant'),
  );

  const [passUserId, setPassUserId] = useState<string | null>(null);
  const [newPassVal, setNewPassVal] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!isSuperAdmin) {
      return setFeedback({
        ok: false,
        text: 'শুধুমাত্র Super Admin নতুন ব্যবহারকারী তৈরি করতে পারবেন।',
      });
    }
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

    setSubmitting(true);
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
    setSubmitting(false);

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

  const pendingUsers = profiles.filter((p) => !p.isApproved);

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'প্রশাসন ও সিস্টেম', 'ব্যবহারকারী ব্যবস্থাপনা']}
        title="ব্যবহারকারী ও ভূমিকা (RBAC) ব্যবস্থাপনা"
        subtitle="Super Admin দ্বারা ব্যবহারকারী তৈরি, অনুমোদন, Role ও অনুমতি নিয়ন্ত্রণ"
        actions={
          <>
            {isSupabaseMode && (
              <button
                type="button"
                disabled={loading}
                onClick={onRefresh}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                <span>রিফ্রেশ</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLockOrLogout}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Lock className="h-4 w-4 text-slate-600" />
              <span>{isSupabaseMode ? 'লগআউট' : 'সেশন লক'}</span>
            </button>
          </>
        }
      />

      {!isSuperAdmin && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs sm:text-sm text-amber-950 font-medium">
          নিরাপত্তা নীতি: শুধুমাত্র <strong>Super Admin</strong> নতুন ব্যবহারকারী তৈরি, অনুমোদন, ভূমিকা (Role) এবং অনুমতি পরিবর্তন করতে পারেন।
        </div>
      )}

      {/* Pending Approvals Alert */}
      {isSuperAdmin && pendingUsers.length > 0 && (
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

      {/* Create User Form (Super Admin Only) */}
      {isSuperAdmin && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">নতুন ব্যবহারকারী তৈরি করুন</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                পাবলিক সাইন-আপ বন্ধ থাকায় শুধুমাত্র এখান থেকেই নতুন ব্যবহারকারী যুক্ত করা যাবে
              </p>
            </div>
            {isSupabaseMode && !adminApiAvailable && (
              <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1">
                সার্ভার সিক্রেট (SUPABASE_SERVICE_ROLE_KEY) সেট করা হলে সরাসরি Auth ইউজার তৈরি হবে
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
                দায়িত্ব / ভূমিকা
              </label>
              <select
                value={role}
                onChange={(e) => {
                  const next = e.target.value as UserRole;
                  setRole(next);
                  setNewPerms(getDefaultPermissionsForRole(next));
                }}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="accountant">হিসাবরক্ষক (Accountant)</option>
                <option value="admin">অ্যাডমিন</option>
                <option value="viewer">ভিউয়ার (শুধু দেখবে)</option>
                <option value="super_admin">সুপার অ্যাডমিন</option>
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

          {(role === 'admin' || role === 'accountant' || role === 'viewer') && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
              <div className="text-xs font-bold text-slate-800">
                {ROLE_LABELS_BN[role]}-এর নির্ধারিত অনুমতিসমূহ (Super Admin কর্তৃক নিয়ন্ত্রিত):
              </div>
              {role === 'viewer' ? (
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {(Object.keys(PERMISSION_LABELS_BN) as (keyof UserPermissions)[]).map((key) => (
                    <label
                      key={key}
                      className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={newPerms[key]}
                        onChange={(e) =>
                          setNewPerms((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-700"
                      />
                      <span>{PERMISSION_LABELS_BN[key]}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>{submitting ? 'তৈরি হচ্ছে...' : 'ব্যবহারকারী তৈরি করুন'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Users Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            নিবন্ধিত ব্যবহারকারীর তালিকা ({toBnDigits(profiles.length)} জন)
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3 text-left">নাম ও ইমেইল</th>
                <th className="px-4 py-3 text-left">ভূমিকা (Role)</th>
                <th className="px-4 py-3 text-center">অনুমোদন ও অবস্থা</th>
                <th className="px-4 py-3 text-center">কার্যক্রম</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profiles.map((u) => {
                const isSelf = u.id === currentProfile.id;
                const isEditingPerms = permEditorId === u.id;
                const isEditingPass = passUserId === u.id;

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
                            <div className="text-[11px] text-slate-400 tabular-nums">{u.phone}</div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        disabled={!isSuperAdmin || isSelf}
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
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {!u.isApproved ? (
                          isSuperAdmin ? (
                            <button
                              type="button"
                              onClick={() => onApproveUser(u.id)}
                              className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-700 px-2.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>অনুমোদন দিন</span>
                            </button>
                          ) : (
                            <span className="text-xs font-semibold text-amber-700">অপেক্ষমাণ</span>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={!isSuperAdmin || isSelf}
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
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {isSuperAdmin ? (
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
                            <div className="mt-2 rounded-lg border border-blue-200 bg-blue-50/40 p-3 text-left space-y-2">
                              <div className="text-xs font-bold text-slate-800">
                                {ROLE_LABELS_BN[u.role]} অনুমতি নির্ধারণ করুন:
                              </div>
                              {u.role === 'viewer' ? (
                                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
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
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {(
                                    Object.keys(
                                      PERMISSION_LABELS_BN,
                                    ) as (keyof UserPermissions)[]
                                  ).map((key) => (
                                    <label
                                      key={key}
                                      className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer"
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
                      ) : (
                        <div className="text-center text-xs text-slate-400">সীমাবদ্ধ</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
