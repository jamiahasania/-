import { useEffect, useRef, useState } from 'react';
import { Building2, ImagePlus, Megaphone, Phone, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import type { InstitutionSettings, PrintOptions } from '../../types/accounting';
import { PrintOptionsBar } from '../print/PrintOptionsBar';
import { PageHeader } from '../ui/PageHeader';

interface SettingsViewProps {
  settings: InstitutionSettings;
  printOptions: PrintOptions;
  isSuperAdmin?: boolean;
  isSupabaseMode?: boolean;
  submitting?: boolean;
  onSaveSettings: (next: InstitutionSettings) => Promise<void> | void;
  onPrintOptionsChange: (next: PrintOptions) => void;
}

async function resizeLogoFile(file: File, maxDim = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ছবি পড়া যায়নি।'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('সঠিক ইমেজ ফাইল নির্বাচন করুন।'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png', 0.92));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function SettingsView({
  settings,
  printOptions,
  isSuperAdmin = true,
  isSupabaseMode = false,
  submitting = false,
  onSaveSettings,
  onPrintOptionsChange,
}: SettingsViewProps) {
  const [notice, setNotice] = useState(settings.notice || '');
  const [institutionName, setInstitutionName] = useState(
    settings.institutionName || INSTITUTION.name,
  );
  const [shortName, setShortName] = useState(settings.shortName || INSTITUTION.shortName);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl || INSTITUTION.logo);
  const [address, setAddress] = useState(settings.address || INSTITUTION.address);
  const [mobile, setMobile] = useState(settings.mobile || INSTITUTION.mobile);
  const [office, setOffice] = useState(settings.office || INSTITUTION.office);
  const [logoErr, setLogoErr] = useState('');
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNotice(settings.notice || '');
    setInstitutionName(settings.institutionName || INSTITUTION.name);
    setShortName(settings.shortName || INSTITUTION.shortName);
    setLogoUrl(settings.logoUrl || INSTITUTION.logo);
    setAddress(settings.address || INSTITUTION.address);
    setMobile(settings.mobile || INSTITUTION.mobile);
    setOffice(settings.office || INSTITUTION.office);
  }, [settings]);

  const canEditCritical = isSuperAdmin;

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditCritical || submitting) return;
    await onSaveSettings({
      ...settings,
      notice: notice.trim(),
      institutionName: institutionName.trim() || INSTITUTION.name,
      shortName: shortName.trim() || INSTITUTION.shortName,
      logoUrl: logoUrl.trim() || INSTITUTION.logo,
      address: address.trim() || INSTITUTION.address,
      mobile: mobile.trim() || INSTITUTION.mobile,
      office: office.trim() || INSTITUTION.office,
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'প্রশাসন ও সিস্টেম', 'সেটিংস']}
        title="প্রতিষ্ঠান, লোগো, নোটিশ ও সফটওয়্যার সেটিংস"
        subtitle="প্রতিষ্ঠানের পরিচিতি, লোগো, ড্যাশবোর্ড নোটিশ, A4 প্রিন্ট ডিফল্ট ও ডেভেলপার তথ্য"
      />

      {!canEditCritical && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs sm:text-sm text-amber-950 font-medium">
          নিরাপত্তা নীতি: শুধুমাত্র <strong>Super Admin</strong> প্রতিষ্ঠানের মূল তথ্য, লোগো, নোটিশ ও ক্লাউড সেটিংস পরিবর্তন করতে পারবেন। তবে আপনি A4 প্রিন্ট বিকল্প নিজের প্রয়োজনমতো ব্যবহার করতে পারবেন।
        </div>
      )}

      <form onSubmit={handleSaveAll} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Institution & Logo Editor */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <Building2 className="h-5 w-5 text-blue-700" />
            <h2 className="text-base font-bold text-slate-900">প্রতিষ্ঠানের তথ্য ও লোগো</h2>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
            <div className="text-xs font-semibold text-slate-700">প্রতিষ্ঠানের লোগো</div>
            <div className="flex flex-wrap items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-1 overflow-hidden">
                <img
                  src={logoUrl || INSTITUTION.logo}
                  alt="লোগো প্রিভিউ"
                  className="h-full w-full object-contain"
                />
              </div>
              {canEditCritical && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-blue-700" />
                    <span>লোগো পরিবর্তন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoUrl(INSTITUTION.logo)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>ডিফল্ট</span>
                  </button>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      setLogoErr('');
                      try {
                        const res = await resizeLogoFile(f);
                        setLogoUrl(res);
                      } catch (err) {
                        setLogoErr(err instanceof Error ? err.message : 'লোগো পড়া যায়নি।');
                      }
                    }}
                  />
                </div>
              )}
            </div>
            {logoErr && <div className="text-xs text-rose-700">{logoErr}</div>}
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                প্রতিষ্ঠানের পূর্ণ নাম
              </label>
              <input
                type="text"
                disabled={!canEditCritical}
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                সংক্ষিপ্ত নাম (সাইডবারের জন্য)
              </label>
              <input
                type="text"
                disabled={!canEditCritical}
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ঠিকানা</label>
              <input
                type="text"
                disabled={!canEditCritical}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল</label>
                <input
                  type="text"
                  disabled={!canEditCritical}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">অফিস</label>
                <input
                  type="text"
                  disabled={!canEditCritical}
                  value={office}
                  onChange={(e) => setOffice(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Notice Board + Print Options */}
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <Megaphone className="h-5 w-5 text-blue-700" />
              <h2 className="text-base font-bold text-slate-900">ড্যাশবোর্ড নোটিশ বোর্ড</h2>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                গুরুত্বপূর্ণ বার্তা (ড্যাশবোর্ডের শীর্ষে প্রদর্শিত হবে)
              </label>
              <textarea
                rows={4}
                disabled={!canEditCritical}
                value={notice}
                onChange={(e) => setNotice(e.target.value)}
                placeholder="কোনো জরুরি নোটিশ বা নির্দেশনা লিখুন..."
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="text-xs font-semibold text-slate-700 mb-2">
                A4 প্রিন্ট ডিফল্ট সেটিংস
              </div>
              <PrintOptionsBar options={printOptions} onChange={onPrintOptionsChange} compact />
            </div>

            {canEditCritical && (
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span>{submitting ? 'সংরক্ষণ হচ্ছে...' : 'সেটিংস সংরক্ষণ করুন'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Software & Developer Info */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4.5 w-4.5 text-emerald-700" />
              <span>সফটওয়্যার, ক্লাউড ও কারিগরি সহায়তা</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              ডেটাবেজ মোড:{' '}
              <strong className={isSupabaseMode ? 'text-emerald-700' : 'text-slate-800'}>
                {isSupabaseMode
                  ? 'Supabase PostgreSQL কেন্দ্রীয় ক্লাউড ও RLS সক্রিয়'
                  : 'লোকাল ব্রাউজার স্টোরেজ মোড'}
              </strong>
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              ডেভেলপার ও সিস্টেম ডিজাইন: <strong className="text-slate-900">{INSTITUTION.developerName}</strong>
            </p>
            <p className="text-xs text-slate-600 inline-flex items-center gap-1.5 tabular-nums">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              <span>যোগাযোগ: {INSTITUTION.developerPhone}</span>
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
