import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 font-semibold hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'h-9 px-3 text-xs' : 'h-10 px-4 text-sm'
        }`}
        title="মোবাইল বা কম্পিউটারে অ্যাপ হিসেবে ইনস্টল করুন"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>অ্যাপ ইনস্টল</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 font-semibold hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            compact ? 'h-9 px-3 text-xs' : 'h-10 px-4 text-sm'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
          <span>অ্যাপ ইনস্টল</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-bold text-slate-900">
                  আইফোন / আইপ্যাডে ইনস্টল করুন
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="বন্ধ করুন"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm text-slate-700 leading-relaxed list-decimal list-inside">
                <li>
                  Safari ব্রাউজারের নিচের <strong className="inline-flex items-center gap-1"><Share className="h-3.5 w-3.5" /> Share</strong> বাটনে ট্যাপ করুন।
                </li>
                <li>
                  নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।
                </li>
                <li>
                  উপরে ডানদিকের <strong>Add</strong> বাটনে ট্যাপ করলেই হোম স্ক্রিনে অ্যাপটি যুক্ত হয়ে যাবে এবং অফলাইনেও চলবে।
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full h-10 rounded-lg bg-emerald-800 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors cursor-pointer"
              >
                বুঝেছি
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
