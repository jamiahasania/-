import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Cloud,
  Eye,
  EyeOff,
  Landmark,
  Loader2,
  Lock,
  LogIn,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import type { InstitutionSettings, UserAccount } from '../../types/accounting';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

interface LockScreenProps {
  settings: InstitutionSettings;
  users: UserAccount[];
  cloudSyncStatus?: 'disconnected' | 'connecting' | 'synced' | 'saving' | 'error' | 'pending_approval';
  cloudError?: string;
  onGoogleSignIn?: () => void;
  onUnlock: (user: UserAccount) => void;
  onBackToPublic?: () => void;
}

export function LockScreen({
  settings,
  users,
  cloudSyncStatus = 'disconnected',
  cloudError = '',
  onGoogleSignIn,
  onUnlock,
  onBackToPublic,
}: LockScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [logoError, setLogoError] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState<number>(0);
  const [remainingSec, setRemainingSec] = useState(0);

  useEffect(() => {
    if (!lockUntil) {
      setRemainingSec(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000));
      setRemainingSec(left);
      if (left === 0) {
        setLockUntil(0);
        setFailedAttempts(0);
        setError('');
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [lockUntil]);

  const isCooldown = remainingSec > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isCooldown) return;
    setError('');
    const trimmedUser = username.trim().toLowerCase();
    if (!trimmedUser || !password) {
      setError('ইউজারনেম এবং পাসওয়ার্ড দুটিই লিখুন।');
      return;
    }
    const matched = users.find(
      (u) => u.username.toLowerCase() === trimmedUser && u.password === password,
    );
    if (!matched) {
      const nextFails = failedAttempts + 1;
      setFailedAttempts(nextFails);
      if (nextFails >= MAX_FAILED_ATTEMPTS) {
        setLockUntil(Date.now() + LOCKOUT_SECONDS * 1000);
        setError(
          `একাধিকবার ভুল তথ্য দেওয়ায় নিরাপত্তার স্বার্থে ${LOCKOUT_SECONDS} সেকেন্ডের জন্য লগইন স্থগিত করা হয়েছে।`,
        );
      } else {
        setError('ইউজারনেম বা পাসওয়ার্ড সঠিক নয়।');
      }
      return;
    }
    if (!matched.active) {
      setError('এই অ্যাকাউন্টটি নিষ্ক্রিয় রয়েছে। অ্যাডমিনের সাথে যোগাযোগ করুন।');
      return;
    }
    setFailedAttempts(0);
    setLockUntil(0);
    onUnlock(matched);
  };

  const instName = settings.institutionName || INSTITUTION.name;
  const instAddress = settings.address || INSTITUTION.address;
  const instMobile = settings.mobile || INSTITUTION.mobile;

  return (
    <div className="min-h-screen bg-[#f4f6f8] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Institutional Identity Panel */}
        <div className="md:col-span-5 emerald-lattice-surface p-7 sm:p-8 text-white flex flex-col justify-between gap-8">
          <div>
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/95 p-2 shadow-sm border border-emerald-200/40">
              {!logoError ? (
                <img
                  src={settings.logoUrl || INSTITUTION.logo}
                  alt="মাদ্রাসার লোগো"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <Landmark className="h-8 w-8 text-emerald-800" />
              )}
            </div>

            <div className="mt-5 bismillah-line text-emerald-200/90 text-sm">
              بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ
            </div>

            <h1 className="mt-2 text-xl font-bold leading-snug text-white text-balance">
              {instName}
            </h1>

            <p className="mt-3 text-sm text-emerald-100/85 leading-relaxed">
              স্বচ্ছ, নিরাপদ ও নির্ভরযোগ্য হিসাব ব্যবস্থাপনা
            </p>
          </div>

          <div className="space-y-2 pt-5 border-t border-white/15 text-xs text-emerald-100/85">
            {instAddress && (
              <div className="flex items-start gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-300" />
                <span>{instAddress}</span>
              </div>
            )}
            {instMobile && (
              <div className="flex items-center gap-2 tabular-nums">
                <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                <span>{instMobile}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Local Login Form Panel */}
        <div className="md:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
          {onBackToPublic && (
            <div className="mb-5">
              <button
                type="button"
                onClick={onBackToPublic}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-emerald-900 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>পাবলিক ওয়েবসাইটে ফিরে যান</span>
              </button>
            </div>
          )}

          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 mb-2">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>অফিশিয়াল সংরক্ষিত এলাকা</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">অফিশিয়াল হিসাব ও প্রশাসন লগইন</h2>
            <p className="mt-1 text-sm text-slate-500">
              সব ফোন ও কম্পিউটারে একই হিসাব ও গ্যালারি দেখতে Google অ্যাকাউন্ট দিয়ে লগইন করুন।
            </p>
          </div>

          {onGoogleSignIn && (
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={cloudSyncStatus === 'connecting'}
                onClick={onGoogleSignIn}
                className="w-full h-11 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shadow-xs"
              >
                {cloudSyncStatus === 'connecting' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Cloud className="h-4 w-4" />
                )}
                <span>
                  {cloudSyncStatus === 'connecting'
                    ? 'জিমেইল অ্যাকাউন্ট যাচাই হচ্ছে...'
                    : 'Google / জিমেইল দিয়ে লগইন করুন'}
                </span>
              </button>
              <p className="text-[11.5px] leading-relaxed text-emerald-900/80 bg-emerald-50/70 border border-emerald-200/70 rounded-lg px-3 py-2">
                সব ফোন ও কম্পিউটারে একই হিসাব ও গ্যালারির ছবি দেখতে এবং জিমেইলে স্থায়ীভাবে সেভ রাখতে একই Google অ্যাকাউন্ট ব্যবহার করুন।
              </p>
              {cloudError && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                  {cloudError}
                </div>
              )}

              <div className="relative py-2 flex items-center">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-[11px] font-medium text-slate-400">
                  অথবা শুধু এই ডিভাইসের লোকাল পাসওয়ার্ড
                </span>
                <div className="flex-1 border-t border-slate-200" />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className={onGoogleSignIn ? 'mt-2 space-y-4' : 'mt-6 space-y-4'}>
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                {error}
                {isCooldown ? ` (${remainingSec} সেকেন্ড অপেক্ষা করুন)` : ''}
              </div>
            )}

            <div>
              <label
                htmlFor="lock-username"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                ইউজারনেম
              </label>
              <input
                id="lock-username"
                type="text"
                autoComplete="username"
                autoFocus
                disabled={isCooldown}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ইউজারনেম লিখুন"
                className="w-full h-11 rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none transition-colors disabled:bg-slate-50 disabled:text-slate-400"
              />
            </div>

            <div>
              <label
                htmlFor="lock-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <input
                  id="lock-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={isCooldown}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="পাসওয়ার্ড লিখুন"
                  className="w-full h-11 rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none transition-colors disabled:bg-slate-50 disabled:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isCooldown}
              className="w-full h-11 rounded-lg bg-emerald-800 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <LogIn className="h-4 w-4" />
              <span>{isCooldown ? `অপেক্ষা করুন (${remainingSec} সে.)` : 'প্রবেশ করুন'}</span>
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
            <span>শুধুমাত্র অনুমোদিত কর্মকর্তা ও হিসাবরক্ষকগণের জন্য।</span>
          </div>
        </div>
      </div>
    </div>
  );
}
