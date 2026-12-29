import { useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Eye,
  EyeOff,
  Landmark,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Phone,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import type { InstitutionSettings, UserProfile } from '../../types/accounting';

interface AuthScreenProps {
  settings: InstitutionSettings;
  pendingProfile: UserProfile | null;
  authError: string;
  loading: boolean;
  onSignIn: (email: string, password: string) => Promise<void>;
  onRefreshProfile: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onBackToPublic?: () => void;
}

export function AuthScreen({
  settings,
  pendingProfile,
  authError,
  loading,
  onSignIn,
  onRefreshProfile,
  onSignOut,
  onBackToPublic,
}: AuthScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localErr, setLocalErr] = useState('');
  const [logoError, setLogoError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr('');
    if (!email.trim() || !email.includes('@')) {
      setLocalErr('সঠিক ইমেইল ঠিকানা লিখুন।');
      return;
    }
    if (!password) {
      setLocalErr('পাসওয়ার্ড লিখুন।');
      return;
    }
    await onSignIn(email.trim(), password);
  };

  const instName = settings.institutionName || INSTITUTION.name;
  const instAddress = settings.address || INSTITUTION.address;
  const instMobile = settings.mobile || INSTITUTION.mobile;

  // Signed in, but awaiting Super Admin approval or deactivated
  if (pendingProfile) {
    const isDeactivated = !pendingProfile.isActive;
    return (
      <div className="min-h-screen bg-[#f4f6f8] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm text-center space-y-4">
          <div
            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-xl border ${
              isDeactivated
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {isDeactivated ? <ShieldAlert className="h-7 w-7" /> : <Clock className="h-7 w-7" />}
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            {isDeactivated
              ? 'আপনার অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে'
              : 'Super Admin-এর অনুমোদনের অপেক্ষায়'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isDeactivated
              ? `ইমেইল: ${pendingProfile.email} — হিসাব ব্যবস্থা ব্যবহারের জন্য অনুগ্রহ করে প্রধান মুহতামিম / Super Admin-এর সাথে যোগাযোগ করুন।`
              : `আপনার অ্যাকাউন্ট (${pendingProfile.email}) তৈরি হয়েছে, তবে এখনো অনুমোদিত হয়নি। শুধুমাত্র Super Admin অনুমোদন দিলে আপনি তথ্য দেখতে বা পরিচালনা করতে পারবেন।`}
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              disabled={loading}
              onClick={onRefreshProfile}
              className="flex-1 h-10 rounded-lg bg-emerald-800 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>অবস্থা যাচাই করুন</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex-1 h-10 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>লগআউট</span>
            </button>
          </div>
          {onBackToPublic && (
            <button
              type="button"
              onClick={onBackToPublic}
              className="w-full h-9 rounded-lg border border-transparent text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>পাবলিক ওয়েবসাইটে ফিরে যান</span>
            </button>
          )}
        </div>
      </div>
    );
  }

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

        {/* Right Sign-In Form Panel */}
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
            <h2 className="text-xl font-bold text-slate-900">অফিশিয়াল ক্লাউড লগইন</h2>
            <p className="mt-1 text-sm text-slate-500">
              হিসাব খাতা ও প্রশাসনিক প্যানেলে প্রবেশ করতে অনুমোদিত ইমেইল ও পাসওয়ার্ড দিন
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {(localErr || authError) && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                {localErr || authError}
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                ইমেইল ঠিকানা
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-11 rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="পাসওয়ার্ড লিখুন"
                  className="w-full h-11 rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none transition-colors"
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
              disabled={loading}
              className="w-full h-11 rounded-lg bg-emerald-800 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              <span>{loading ? 'যাচাই করা হচ্ছে...' : 'লগইন করুন'}</span>
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500 leading-relaxed">
            <Lock className="h-3.5 w-3.5 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              সর্বসাধারণের জন্য স্বয়ংক্রিয় সাইন-আপ বন্ধ রাখা হয়েছে। শুধুমাত্র Super Admin নতুন ব্যবহারকারী তৈরি ও অনুমোদন করতে পারবেন।
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
