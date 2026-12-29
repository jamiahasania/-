import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  BookOpenCheck,
  Building2,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  ImagePlus,
  LayoutDashboard,
  MapPin,
  Phone,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import {
  CAMPUS_HERO_IMAGE,
  DEPARTMENTS,
  GALLERY_CATEGORY_LABELS,
} from '../../data/madrasahSeed';
import type { InstitutionSettings, NavPageId } from '../../types/accounting';
import type {
  AchievementItem,
  GalleryCategory,
  GalleryItem,
  MadrasahPortalState,
} from '../../types/management';
import { formatDateBn, toBnDigits, todayIso } from '../../utils/bengali';

interface MadrasahPortalViewProps {
  settings: InstitutionSettings;
  portalState: MadrasahPortalState;
  canManage: boolean;
  isPublicView?: boolean;
  onUpdateGallery: (next: GalleryItem[]) => void;
  onUpdateAchievements: (next: AchievementItem[]) => void;
  onNavigate: (page: NavPageId) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const ACHIEVEMENT_CATEGORIES: Record<AchievementItem['category'], string> = {
  academic: 'বোর্ড ফলাফল',
  hifz: 'হিফজুল কুরআন',
  welfare: 'এতিমখানা ও কল্যাণ',
  infrastructure: 'ভবন ও উন্নয়ন',
};

const ACHIEVEMENT_STYLES: Record<
  AchievementItem['category'],
  { icon: typeof Award; boxCls: string; labelCls: string }
> = {
  academic: {
    icon: Award,
    boxCls: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    labelCls: 'text-emerald-800',
  },
  hifz: {
    icon: BookOpenCheck,
    boxCls: 'bg-teal-50 text-teal-800 border-teal-200/80',
    labelCls: 'text-teal-800',
  },
  welfare: {
    icon: HeartHandshake,
    boxCls: 'bg-amber-50 text-amber-800 border-amber-200/80',
    labelCls: 'text-amber-800',
  },
  infrastructure: {
    icon: Building2,
    boxCls: 'bg-slate-100 text-slate-700 border-slate-200',
    labelCls: 'text-slate-700',
  },
};

export function MadrasahPortalView({
  settings,
  portalState,
  canManage,
  isPublicView = false,
  onUpdateGallery,
  onUpdateAchievements,
  onNavigate,
  onNotify,
}: MadrasahPortalViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<GalleryCategory | 'all'>('all');
  const [selectedAchCategory, setSelectedAchCategory] = useState<
    AchievementItem['category'] | 'all'
  >('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [showAchievementModal, setShowAchievementModal] = useState(false);

  // Add photo form
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoCategory, setPhotoCategory] = useState<GalleryCategory>('campus');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoDate, setPhotoDate] = useState(todayIso());

  // Add achievement form
  const [achYear, setAchYear] = useState(toBnDigits(new Date().getFullYear()));
  const [achTitle, setAchTitle] = useState('');
  const [achDesc, setAchDesc] = useState('');
  const [achMetric, setAchMetric] = useState('');
  const [achCategory, setAchCategory] = useState<AchievementItem['category']>('academic');

  const filteredGallery = useMemo(() => {
    if (selectedCategory === 'all') return portalState.gallery;
    return portalState.gallery.filter((item) => item.category === selectedCategory);
  }, [portalState.gallery, selectedCategory]);

  const filteredAchievements = useMemo(() => {
    if (selectedAchCategory === 'all') return portalState.achievements;
    return portalState.achievements.filter((item) => item.category === selectedAchCategory);
  }, [portalState.achievements, selectedAchCategory]);

  const achievementCounts = useMemo(() => {
    const counts: Record<AchievementItem['category'] | 'all', number> = {
      all: portalState.achievements.length,
      academic: 0,
      hifz: 0,
      welfare: 0,
      infrastructure: 0,
    };
    portalState.achievements.forEach((a) => {
      counts[a.category] = (counts[a.category] || 0) + 1;
    });
    return counts;
  }, [portalState.achievements]);

  const activeLightboxItem =
    lightboxIdx !== null && filteredGallery[lightboxIdx] ? filteredGallery[lightboxIdx] : null;

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % filteredGallery.length,
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + filteredGallery.length) % filteredGallery.length,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, filteredGallery.length]);

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('অনুগ্রহ করে একটি বৈধ ছবি ফাইল (JPG/PNG) নির্বাচন করুন।', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setPhotoUrl(canvas.toDataURL('image/jpeg', 0.82));
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddPhoto = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) {
      onNotify('ছবি যুক্ত করার অনুমতি শুধুমাত্র অ্যাডমিনের রয়েছে।', 'error');
      return;
    }
    if (!photoTitle.trim() || !photoUrl.trim()) {
      onNotify('ছবির শিরোনাম এবং ছবি (ফাইল বা লিংক) দিন।', 'error');
      return;
    }
    if (!isSafeImageUrl(photoUrl)) {
      onNotify('শুধুমাত্র নিরাপদ http/https ছবির লিংক অথবা JPG/PNG/WebP ফাইল গ্রহণযোগ্য।', 'error');
      return;
    }
    const newItem: GalleryItem = {
      id: `gal-${Date.now()}`,
      title: photoTitle.trim(),
      caption: photoCaption.trim() || 'মাদ্রাসার কার্যক্রম ও প্রাঙ্গণের মুহূর্ত।',
      category: photoCategory,
      date: photoDate || todayIso(),
      imageUrl: photoUrl.trim(),
    };
    onUpdateGallery([newItem, ...portalState.gallery]);
    setPhotoTitle('');
    setPhotoCaption('');
    setPhotoUrl('');
    setShowPhotoModal(false);
    onNotify('গ্যালারিতে নতুন ছবি যুক্ত করা হয়েছে।');
  };

  const handleDeletePhoto = (id: string) => {
    onUpdateGallery(portalState.gallery.filter((g) => g.id !== id));
    setLightboxIdx(null);
    onNotify('ছবিটি গ্যালারি থেকে সরানো হয়েছে।', 'info');
  };

  const handleAddAchievement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!achTitle.trim() || !achDesc.trim()) {
      onNotify('সাফল্যের শিরোনাম এবং বিবরণ লিখুন।', 'error');
      return;
    }
    const newItem: AchievementItem = {
      id: `ach-${Date.now()}`,
      year: achYear.trim() || toBnDigits(new Date().getFullYear()),
      title: achTitle.trim(),
      description: achDesc.trim(),
      metric: achMetric.trim() || 'উল্লেখযোগ্য অর্জন',
      category: achCategory,
    };
    onUpdateAchievements([newItem, ...portalState.achievements]);
    setAchTitle('');
    setAchDesc('');
    setAchMetric('');
    setShowAchievementModal(false);
    onNotify('নতুন সাফল্য যুক্ত করা হয়েছে।');
  };

  const handleDeleteAchievement = (id: string) => {
    onUpdateAchievements(portalState.achievements.filter((a) => a.id !== id));
    onNotify('সাফল্যের তালিকা হালনাগাদ হয়েছে।', 'info');
  };

  const instName = settings.institutionName || INSTITUTION.name;
  const instAddress = settings.address || INSTITUTION.address;
  const instMobile = settings.mobile || INSTITUTION.mobile;
  const instOffice = settings.office || INSTITUTION.office;

  const activeStudents = portalState.students.filter((s) => s.status === 'সক্রিয়').length;
  const activeTeachers = portalState.teachers.filter((t) => t.status === 'সক্রিয়').length;
  const orphanStudents = portalState.students.filter((s) => s.residence === 'এতিম / লিল্লাহ').length;

  return (
    <div className="space-y-8">
      {/* Full-Width Campus Hero Showcase */}
      <section className="relative overflow-hidden rounded-2xl border border-emerald-900/20 bg-emerald-950 shadow-sm min-h-[340px] sm:min-h-[390px] flex items-end">
        <img
          src={CAMPUS_HERO_IMAGE}
          alt={instName}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#042f24]/95 via-[#064e3b]/65 to-[#064e3b]/20"
        />

        <div className="relative z-10 w-full p-6 sm:p-10 text-white">
          <div className="bismillah-line text-emerald-200 text-sm sm:text-base mb-2">
            بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold leading-tight tracking-tight max-w-3xl text-balance">
            {instName}
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-emerald-100/90 max-w-2xl leading-relaxed">
            দ্বীনি ইলম, আদব, আমল ও আধুনিক স্বচ্ছ ব্যবস্থাপনার সমন্বয়ে গড়ে ওঠা একটি নির্ভরযোগ্য কওমী শিক্ষা প্রতিষ্ঠান ও এতিমখানা।
          </p>

          {!isPublicView ? (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>হিসাব ড্যাশবোর্ড</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('campus')}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/35 bg-white/10 backdrop-blur-xs px-4 text-sm font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Users className="h-4 w-4" />
                <span>ছাত্র ও শিক্ষক ব্যবস্থাপনা</span>
              </button>
            </div>
          ) : (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#public-gallery"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0"
              >
                <span>গ্যালারি দেখুন</span>
              </a>
              <a
                href="#public-achievements"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/35 bg-white/10 backdrop-blur-xs px-4 text-sm font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
              >
                <span>আমাদের সাফল্য</span>
              </a>
            </div>
          )}
        </div>
      </section>

      {/* Quiet Institutional Key Figures Bar */}
      <section className="ledger-card px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 divide-y sm:divide-y-0 lg:divide-x divide-slate-200/80">
        <div className="pt-2 sm:pt-0 lg:pr-4">
          <div className="text-xs font-medium text-slate-500">তালিকাভুক্ত ছাত্র</div>
          <div className="mt-1 text-2xl font-bold text-emerald-900 tabular-nums">
            {toBnDigits(activeStudents)} জন
          </div>
          <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
            এতিম ও লিল্লাহ: {toBnDigits(orphanStudents)} জন
          </div>
        </div>
        <div className="pt-2 sm:pt-0 lg:px-6">
          <div className="text-xs font-medium text-slate-500">উস্তাদ ও কর্মচারী</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {toBnDigits(activeTeachers)} জন
          </div>
          <div className="text-xs text-slate-500 mt-0.5">অভিজ্ঞ ও প্রশিক্ষণপ্রাপ্ত</div>
        </div>
        <div className="pt-3 lg:pt-0 lg:px-6">
          <div className="text-xs font-medium text-slate-500">সাফল্য ও অর্জন</div>
          <div className="mt-1 text-2xl font-bold text-amber-800 tabular-nums">
            {toBnDigits(portalState.achievements.length)} টি
          </div>
          <div className="text-xs text-slate-500 mt-0.5">বেফাক, হিফজ ও উন্নয়ন</div>
        </div>
        <div className="pt-3 lg:pt-0 lg:pl-6">
          <div className="text-xs font-medium text-slate-500">গ্যালারি সংগ্রহে ছবি</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {toBnDigits(portalState.gallery.length)} টি
          </div>
          <div className="text-xs text-slate-500 mt-0.5">অনলাইন ও অফলাইনে সংরক্ষিত</div>
        </div>
      </section>

      {/* Academic Departments */}
      <section id="public-departments" className="space-y-4 scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-slate-200/90 pb-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">শিক্ষা বিভাগ ও সেবা</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              শিশু শ্রেণি থেকে উচ্চতর কিতাব ও এতিমখানা পরিচালনা
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
            <BookOpen className="h-4 w-4" />
            <span>{toBnDigits(DEPARTMENTS.length)} টি মূল বিভাগ</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {DEPARTMENTS.map((dept) => (
            <div key={dept.id} className="ledger-card p-5 flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold text-emerald-800">
                  {dept.level} · {dept.seats}
                </div>
                <h3 className="mt-1.5 text-base font-bold text-slate-900 leading-snug">
                  {dept.name}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{dept.shortDesc}</p>
              </div>
              <ul className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                {dept.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-700 shrink-0"
                    />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Achievements & Milestones (Category Organized) */}
      <section id="public-achievements" className="space-y-4 scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-slate-200/90 pb-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">সাফল্য ও উল্লেখযোগ্য অর্জন</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              ক্যাটাগরি অনুযায়ী বোর্ড ফলাফল, হিফজ সমাপনী, এতিমখানা ও উন্নয়ন মাইলফলক
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowAchievementModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <Plus className="h-3.5 w-3.5 text-emerald-800" />
              <span>নতুন সাফল্য যুক্ত করুন</span>
            </button>
          )}
        </div>

        {/* Achievement Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedAchCategory('all')}
            className={`h-9 rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              selectedAchCategory === 'all'
                ? 'border-emerald-800 bg-emerald-800 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            সকল সাফল্য ({toBnDigits(achievementCounts.all)})
          </button>
          {(Object.keys(ACHIEVEMENT_CATEGORIES) as AchievementItem['category'][]).map((cat) => {
            const active = selectedAchCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedAchCategory(cat)}
                className={`h-9 rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'border-emerald-800 bg-emerald-800 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {ACHIEVEMENT_CATEGORIES[cat]} ({toBnDigits(achievementCounts[cat])})
              </button>
            );
          })}
        </div>

        {filteredAchievements.length === 0 ? (
          <div className="ledger-card p-8 text-center text-sm text-slate-500">
            এই ক্যাটাগরিতে এখনো কোনো সাফল্য যুক্ত করা হয়নি।
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredAchievements.map((item) => {
              const style = ACHIEVEMENT_STYLES[item.category] || ACHIEVEMENT_STYLES.academic;
              const AchIcon = style.icon;
              return (
                <article
                  key={item.id}
                  className="ledger-card p-5 flex gap-4 items-start transition-shadow hover:shadow-sm"
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${style.boxCls}`}
                  >
                    <AchIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-500 tabular-nums leading-snug">
                        <span className={style.labelCls}>{ACHIEVEMENT_CATEGORIES[item.category]}</span>
                        <span> · {item.year}</span>
                        <span> · </span>
                        <span className="font-bold text-slate-800">{item.metric}</span>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAchievement(item.id)}
                          aria-label="সাফল্য মুছুন"
                          className="text-slate-400 hover:text-rose-600 p-1 rounded cursor-pointer shrink-0 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-slate-900 leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Interactive Photo Gallery */}
      <section id="public-gallery" className="space-y-4 scroll-mt-20">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 border-b border-slate-200/90 pb-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">ক্যাম্পাস ও কার্যক্রমের গ্যালারি</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              ছবিতে ক্লিক করলে বড় আকারে ও বিস্তারিত বিবরণসহ দেখা যাবে
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowPhotoModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-semibold text-white hover:bg-emerald-900 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>নতুন ছবি যোগ করুন</span>
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(GALLERY_CATEGORY_LABELS) as (GalleryCategory | 'all')[]).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setLightboxIdx(null);
                }}
                className={`h-9 rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-emerald-800 bg-emerald-800 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {GALLERY_CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>

        {filteredGallery.length === 0 ? (
          <div className="ledger-card p-10 text-center text-sm text-slate-500">
            এই বিভাগে এখনো কোনো ছবি যুক্ত করা হয়নি।
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredGallery.map((item, idx) => (
              <figure
                key={item.id}
                onClick={() => setLightboxIdx(idx)}
                className="ledger-card overflow-hidden group cursor-pointer flex flex-col transition-shadow hover:shadow-md"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-[11px] font-semibold text-emerald-800">
                      {GALLERY_CATEGORY_LABELS[item.category]} · {item.date}
                    </div>
                    <h3 className="mt-1 text-sm sm:text-[15px] font-bold text-slate-900 leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {item.caption}
                    </p>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      {/* Contact & Institutional Footer Card */}
      <section
        id="public-contact"
        className="emerald-lattice-surface rounded-2xl p-6 sm:p-8 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 scroll-mt-20"
      >
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold text-emerald-200/90">যোগাযোগ ও অনুদান সহায়তা</div>
          <h2 className="text-xl font-bold leading-snug">{instName}</h2>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-emerald-100/90 pt-1">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-emerald-300 shrink-0" />
              <span>{instAddress}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Phone className="h-4 w-4 text-emerald-300 shrink-0" />
              <span>
                {instMobile}
                {instOffice ? ` · অফিস: ${instOffice}` : ''}
              </span>
            </span>
          </div>
        </div>
        {!isPublicView && (
          <button
            type="button"
            onClick={() => onNavigate('construction')}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-amber-600 px-5 text-sm font-semibold text-white hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <Building2 className="h-4 w-4" />
            <span>নির্মাণ তহবিল দেখুন</span>
          </button>
        )}
      </section>

      {/* Lightbox Modal */}
      {activeLightboxItem && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-xs p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative w-full max-w-4xl rounded-2xl overflow-hidden bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-slate-900 flex items-center justify-center max-h-[68vh] overflow-hidden">
              <img
                src={activeLightboxItem.imageUrl}
                alt={activeLightboxItem.title}
                className="w-full max-h-[68vh] object-contain"
              />
              {filteredGallery.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="আগের ছবি"
                    onClick={() =>
                      setLightboxIdx(
                        (lightboxIdx - 1 + filteredGallery.length) % filteredGallery.length,
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 hover:bg-white shadow cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="পরের ছবি"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % filteredGallery.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 hover:bg-white shadow cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
              <button
                type="button"
                aria-label="বন্ধ করুন"
                onClick={() => setLightboxIdx(null)}
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900 cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <div className="p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-emerald-800">
                  {GALLERY_CATEGORY_LABELS[activeLightboxItem.category]} ·{' '}
                  {activeLightboxItem.date}
                </div>
                <h3 className="mt-1 text-base font-bold text-slate-900">
                  {activeLightboxItem.title}
                </h3>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  {activeLightboxItem.caption}
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => handleDeletePhoto(activeLightboxItem.id)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer whitespace-nowrap shrink-0 self-start"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>ছবি মুছুন</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Photo Modal */}
      {showPhotoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">গ্যালারিতে নতুন ছবি যোগ করুন</h3>
              <button
                type="button"
                onClick={() => setShowPhotoModal(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddPhoto} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ছবির শিরোনাম *
                </label>
                <input
                  type="text"
                  value={photoTitle}
                  onChange={(e) => setPhotoTitle(e.target.value)}
                  placeholder="যেমন: হিফজুল কুরআন সমাপনী অনুষ্ঠান"
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">বিভাগ</label>
                  <select
                    value={photoCategory}
                    onChange={(e) => setPhotoCategory(e.target.value as GalleryCategory)}
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  >
                    {(Object.keys(GALLERY_CATEGORY_LABELS) as (GalleryCategory | 'all')[])
                      .filter((c): c is GalleryCategory => c !== 'all')
                      .map((c) => (
                        <option key={c} value={c}>
                          {GALLERY_CATEGORY_LABELS[c]}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">তারিখ</label>
                  <input
                    type="date"
                    value={photoDate}
                    onChange={(e) => setPhotoDate(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ছবি আপলোড করুন (অফলাইনেও সেভ হবে) অথবা ছবির লিংক দিন *
                </label>
                <div className="flex flex-col gap-2">
                  <label className="inline-flex h-10 w-fit items-center gap-2 rounded-lg border border-dashed border-emerald-400 bg-emerald-50/70 px-4 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    <span>ফোন/কম্পিউটার থেকে ছবি বাছুন</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoFileChange}
                    />
                  </label>
                  <input
                    type="text"
                    value={photoUrl.startsWith('data:') ? '' : photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="অথবা https://... ছবির URL লিখুন"
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                  {photoUrl && (
                    <div className="mt-1 aspect-[16/9] w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                      <img src={photoUrl} alt="প্রিভিউ" className="h-full w-full object-cover" />
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  সংক্ষিপ্ত বিবরণ
                </label>
                <textarea
                  rows={2}
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder="ছবি সম্পর্কে সংক্ষেপে লিখুন..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPhotoModal(false)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 cursor-pointer"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Achievement Modal */}
      {showAchievementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">নতুন সাফল্য যুক্ত করুন</h3>
              <button
                type="button"
                onClick={() => setShowAchievementModal(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddAchievement} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">সাল</label>
                  <input
                    type="text"
                    value={achYear}
                    onChange={(e) => setAchYear(e.target.value)}
                    placeholder="২০২৫"
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">বিভাগ</label>
                  <select
                    value={achCategory}
                    onChange={(e) =>
                      setAchCategory(e.target.value as AchievementItem['category'])
                    }
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-emerald-700 focus:outline-none"
                  >
                    {(Object.keys(ACHIEVEMENT_CATEGORIES) as AchievementItem['category'][]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {ACHIEVEMENT_CATEGORIES[k]}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  সাফল্যের শিরোনাম *
                </label>
                <input
                  type="text"
                  value={achTitle}
                  onChange={(e) => setAchTitle(e.target.value)}
                  placeholder="যেমন: বেফাক পরীক্ষায় শতভাগ পাস"
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  মূল অর্জন / সংখ্যা
                </label>
                <input
                  type="text"
                  value={achMetric}
                  onChange={(e) => setAchMetric(e.target.value)}
                  placeholder="যেমন: ২২ জন হাফেজ / ৯৮% মুমতাজ"
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  বিস্তারিত বিবরণ *
                </label>
                <textarea
                  rows={3}
                  value={achDesc}
                  onChange={(e) => setAchDesc(e.target.value)}
                  placeholder="সাফল্যের সংক্ষিপ্ত বিবরণ লিখুন..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAchievementModal(false)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900 cursor-pointer"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
