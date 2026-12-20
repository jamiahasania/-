import { useState } from 'react';
import { Eye, EyeOff, Landmark, Lock, LogIn, MapPin, Phone } from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import type { InstitutionSettings, UserAccount } from '../../types/accounting';

interface LockScreenProps {
  settings: InstitutionSettings;
  users: UserAccount[];
  onUnlock: (user: UserAccount) => void;
}

export function LockScreen({ settings, users, onUnlock }: LockScreenProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [logoError, setLogoError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const matched = users.find(
      (u) =>
        u.username.toLowerCase() === username.trim().toLowerCase() &&
        u.password === password,
    );
    if (!matched) {
      setError('ইউজারনেম বা পাসওয়ার্ড সঠিক নয়।');
      return;
    }
    if (!matched.active) {
      setError('এই অ্যাকাউন্টটি নিষ্ক্রিয় রয়েছে। অ্যাডমিনের সাথে যোগাযোগ করুন।');
      return;
    }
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
          <div>
            <h2 className="text-xl font-bold text-slate-900">হিসাব ব্যবস্থাপনায় প্রবেশ করুন</h2>
            <p className="mt-1 text-sm text-slate-500">
              ড্যাশবোর্ড ও লেজার খুলতে আপনার ইউজারনেম ও পাসওয়ার্ড দিন
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                {error}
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
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full h-11 rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none transition-colors"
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
                  autoFocus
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
              className="w-full h-11 rounded-lg bg-emerald-800 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              <span>প্রবেশ করুন</span>
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
            <span>পূর্বনির্ধারিত অ্যাডমিন: admin / 12345</span>
          </div>
        </div>
      </div>
    </div>
  );
}
