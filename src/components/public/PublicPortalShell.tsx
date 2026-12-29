import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  BookOpenCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  HeartHandshake,
  Lock,
  MapPin,
  Phone,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import { INSTITUTION } from '../../constants/institution';
import {
  ACADEMIC_DEPARTMENTS,
  CAMPUS_HERO_IMAGE,
  DEPARTMENTS,
  GALLERY_CATEGORY_LABELS,
} from '../../data/madrasahSeed';
import type { InstitutionSettings } from '../../types/accounting';
import type {
  AchievementItem,
  AdmissionApplication,
  FinancialStatus,
  GalleryCategory,
  GuardianContact,
  MadrasahPortalState,
  ResidenceType,
  StudentGender,
} from '../../types/management';
import { formatDateBn, toBnDigits, todayIso } from '../../utils/bengali';
import { compressImageFile, isSafeWebLink } from '../../utils/campusHelpers';

interface PublicPortalShellProps {
  settings: InstitutionSettings;
  portalState: MadrasahPortalState;
  onOpenLogin: () => void;
  onSubmitAdmission: (app: AdmissionApplication) => void;
}

const ACHIEVEMENT_CATEGORIES: Record<AchievementItem['category'], string> = {
  academic: 'বোর্ড ফলাফল',
  hifz: 'হিফজুল কুরআন',
  welfare: 'এতিমখানা ও কল্যাণ',
  infrastructure: 'ভবন ও উন্নয়ন',
};

const ACHIEVEMENT_ICONS: Record<AchievementItem['category'], typeof Award> = {
  academic: Award,
  hifz: BookOpenCheck,
  welfare: HeartHandshake,
  infrastructure: Building2,
};

export function PublicPortalShell({
  settings,
  portalState,
  onOpenLogin,
  onSubmitAdmission,
}: PublicPortalShellProps) {
  const [selectedGalleryCat, setSelectedGalleryCat] = useState<GalleryCategory | 'all'>('all');
  const [selectedAchCat, setSelectedAchCat] = useState<AchievementItem['category'] | 'all'>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // Public Online Admission Form state
  const [studentName, setStudentName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [gender, setGender] = useState<StudentGender>('ছাত্র');
  const [department, setDepartment] = useState(ACADEMIC_DEPARTMENTS[0]);
  const [academicYear, setAcademicYear] = useState('২০২৫');
  const [residence, setResidence] = useState<ResidenceType>('আবাসিক');
  const [admissionType, setAdmissionType] = useState<'নতুন' | 'পুরাতন'>('নতুন');
  const [financialStatus, setFinancialStatus] = useState<FinancialStatus>('মধ্যবিত্ত');
  const [previousResult, setPreviousResult] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelation, setGuardianRelation] = useState<GuardianContact['relation']>('পিতা');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [address, setAddress] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [formErr, setFormErr] = useState('');
  const [submittedSlip, setSubmittedSlip] = useState<AdmissionApplication | null>(null);

  const instName = settings.institutionName || INSTITUTION.name;
  const instShort = settings.shortName || INSTITUTION.shortName;
  const instAddress = settings.address || INSTITUTION.address;
  const instMobile = settings.mobile || INSTITUTION.mobile;
  const instOffice = settings.office || INSTITUTION.office;

  const filteredGallery = useMemo(() => {
    if (selectedGalleryCat === 'all') return portalState.gallery;
    return portalState.gallery.filter((g) => g.category === selectedGalleryCat);
  }, [portalState.gallery, selectedGalleryCat]);

  const filteredAchievements = useMemo(() => {
    if (selectedAchCat === 'all') return portalState.achievements;
    return portalState.achievements.filter((a) => a.category === selectedAchCat);
  }, [portalState.achievements, selectedAchCat]);

  const publicSyllabus = useMemo(
    () => portalState.syllabus.filter((s) => s.publicVisible),
    [portalState.syllabus],
  );

  const publicEvents = useMemo(
    () => portalState.events.filter((e) => e.publicVisible).slice(0, 6),
    [portalState.events],
  );

  const activeLightbox =
    lightboxIdx !== null && filteredGallery[lightboxIdx] ? filteredGallery[lightboxIdx] : null;

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') {
        setLightboxIdx((p) => (p === null ? null : (p + 1) % filteredGallery.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((p) =>
          p === null ? null : (p - 1 + filteredGallery.length) % filteredGallery.length,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, filteredGallery.length]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormErr('');
    try {
      const dataUrl = await compressImageFile(file, 360, 0.8);
      setPhotoUrl(dataUrl);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।');
    }
  };

  const handleAdmissionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    if (!studentName.trim() || !fatherName.trim() || !guardianPhone.trim()) {
      setFormErr('শিক্ষার্থীর নাম, পিতার নাম এবং অভিভাবকের মোবাইল নম্বর আবশ্যক।');
      return;
    }
    const appNo = `ADM-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    const app: AdmissionApplication = {
      id: `adm-${Date.now()}`,
      applicationNo: appNo,
      submittedAt: todayIso(),
      studentName: studentName.trim(),
      fatherName: fatherName.trim(),
      motherName: motherName.trim(),
      gender,
      department,
      academicYear: academicYear.trim() || '২০২৫',
      residence,
      admissionType,
      financialStatus,
      previousResult: admissionType === 'পুরাতন' ? previousResult.trim() : '',
      guardianName: guardianName.trim() || fatherName.trim(),
      guardianRelation,
      guardianPhone: guardianPhone.trim(),
      address: address.trim(),
      photoUrl: photoUrl || undefined,
      status: 'অপেক্ষমান',
      smsSent: false,
    };
    onSubmitAdmission(app);
    setSubmittedSlip(app);
    setStudentName('');
    setFatherName('');
    setMotherName('');
    setPreviousResult('');
    setGuardianName('');
    setGuardianPhone('');
    setAddress('');
    setPhotoUrl('');
  };

  return (
    <div className="min-h-screen flex flex-col public-paper-canvas editorial-bn">
      {/* Strict 3-Zone Editorial Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-[#fbf9f5]/95 backdrop-blur-sm">
        <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <a
            href="#top"
            className="text-lg sm:text-xl font-bold tracking-tight text-emerald-950 whitespace-nowrap shrink-0"
          >
            {instShort}
          </a>

          {/* Zone 2: 5 clean single-line text nav links */}
          <nav
            aria-label="প্রধান নেভিগেশন"
            className="hidden md:flex items-center gap-6 text-[15px] font-medium text-stone-700"
          >
            <a
              href="#public-departments"
              className="hover:text-emerald-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              বিভাগসমূহ
            </a>
            <a
              href="#public-admission"
              className="hover:text-emerald-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              ভর্তি
            </a>
            <a
              href="#public-syllabus"
              className="hover:text-emerald-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              সিলেবাস
            </a>
            <a
              href="#public-gallery"
              className="hover:text-emerald-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              গ্যালারি
            </a>
            <a
              href="#public-contact"
              className="hover:text-emerald-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              যোগাযোগ
            </a>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-900 px-4 text-sm font-semibold text-white hover:bg-emerald-950 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>অফিশিয়াল লগইন</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-14">
        {/* Editorial Split Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center py-2 lg:py-6">
            <div className="bismillah-line text-lg sm:text-xl text-emerald-900/90 mb-3">
              بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ
            </div>
            <h1 className="text-[clamp(2rem,3.8vw,3.1rem)] font-bold leading-[1.22] text-stone-950 text-balance">
              {instName}
            </h1>
            <p className="mt-4 text-base sm:text-[17px] text-stone-600 leading-[1.8] max-w-[58ch]">
              দ্বীনি ইলম, সহিহ তিলাওয়াত, সুন্নাহভিত্তিক আদব ও স্বচ্ছ প্রাতিষ্ঠানিক পরিচালনার সমন্বয়ে গড়ে ওঠা একটি নির্ভরযোগ্য কওমী শিক্ষা প্রতিষ্ঠান ও এতিমখানা।
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-5">
              <a
                href="#public-admission"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-900 px-6 text-[15px] font-semibold text-white hover:bg-emerald-950 transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <span>ভর্তি করতে ক্লিক করুন</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#public-gallery"
                className="text-[15px] font-semibold text-emerald-900 underline underline-offset-4 hover:text-emerald-950 whitespace-nowrap shrink-0"
              >
                ক্যাম্পাস গ্যালারি দেখুন
              </a>
            </div>
            <div className="mt-8 pt-5 border-t border-stone-200/90 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-600">
              <span>{instAddress}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{instMobile}</span>
            </div>
          </div>

          <figure className="lg:col-span-6 flex flex-col">
            <div className="relative flex-1 min-h-[280px] sm:min-h-[360px] lg:min-h-[420px] overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
              <img
                src={settings.heroImageUrl || CAMPUS_HERO_IMAGE}
                alt={instName}
                referrerPolicy="no-referrer"
                className="h-full w-full lg:h-full object-cover object-center"
              />
            </div>
            <figcaption className="mt-2.5 text-xs text-stone-500">
              চিত্র ১ — {instShort}-এর মূল একাডেমিক ভবন ও সবুজ প্রাঙ্গণ
            </figcaption>
          </figure>
        </section>

        {/* Full-Width Operational Utility Ribbon */}
        <section className="border-y border-stone-200 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:divide-x divide-stone-200">
          <div className="lg:pr-6">
            <div className="text-xs text-stone-500">প্রতিষ্ঠাকাল</div>
            <div className="mt-1 text-2xl font-bold text-stone-900 tabular-nums">২০১৮ ঈসায়ী</div>
            <div className="text-xs text-stone-500 mt-0.5">নিরবচ্ছিন্ন দ্বীনি শিক্ষাসেবা</div>
          </div>
          <div className="lg:px-6">
            <div className="text-xs text-stone-500">শিক্ষা বিভাগসমূহ</div>
            <div className="mt-1 text-2xl font-bold text-emerald-900 tabular-nums">
              {toBnDigits(DEPARTMENTS.length)} টি বিভাগ
            </div>
            <div className="text-xs text-stone-500 mt-0.5">নূরানী · হিফজ · কিতাব · এতিমখানা</div>
          </div>
          <div className="lg:px-6">
            <div className="text-xs text-stone-500">প্রকাশিত সিলেবাস ও ইভেন্ট</div>
            <div className="mt-1 text-2xl font-bold text-stone-900 tabular-nums">
              {toBnDigits(publicSyllabus.length + publicEvents.length)} টি তথ্য
            </div>
            <div className="text-xs text-stone-500 mt-0.5">অভিভাবক ও শিক্ষার্থীদের জন্য উন্মুক্ত</div>
          </div>
          <div className="lg:pl-6">
            <div className="text-xs text-stone-500">অফিস যোগাযোগ</div>
            <div className="mt-1 text-xl font-bold text-amber-900 tabular-nums">{instMobile}</div>
            <div className="text-xs text-stone-500 mt-0.5 tabular-nums">
              অফিস: {instOffice || instMobile}
            </div>
          </div>
        </section>

        {/* Admission Advertisement Banner (ভর্তি বিজ্ঞাপন) */}
        <section className="emerald-lattice-surface rounded-2xl p-6 sm:p-9 lg:p-10 text-white shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-semibold text-emerald-200">
                <span className="bismillah-line">بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ</span>
                <span aria-hidden="true">·</span>
                <span>ভর্তি বিজ্ঞাপন · শিক্ষাবর্ষ ২০২৫</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold leading-snug text-white text-balance">
                নূরানী, হিফজুল কুরআন ও কিতাব বিভাগে নতুন শিক্ষার্থী ভর্তি চলছে
              </h2>
              <p className="text-sm sm:text-[15px] text-emerald-100/90 leading-relaxed max-w-2xl">
                অভিজ্ঞ উস্তাদদের তত্ত্বাবধানে সহিহ তিলাওয়াত, সুন্নাহভিত্তিক আদব ও মানসম্মত দ্বীনি শিক্ষার জন্য আজই আপনার সন্তানের অনলাইন ভর্তি আবেদন সম্পন্ন করুন।
              </p>

              <div className="pt-3 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/15 text-xs sm:text-sm">
                <div>
                  <div className="text-emerald-200/80 text-xs">ভর্তির বিভাগ</div>
                  <div className="font-semibold text-white mt-0.5">নূরানী · হিফজ · কিতাব</div>
                </div>
                <div className="sm:border-l sm:border-white/15 sm:pl-4">
                  <div className="text-emerald-200/80 text-xs">আবাসন সুবিধা</div>
                  <div className="font-semibold text-white mt-0.5">আবাসিক · অনাবাসিক · এতিম/লিল্লাহ</div>
                </div>
                <div className="sm:border-l sm:border-white/15 sm:pl-4">
                  <div className="text-emerald-200/80 text-xs">ভর্তি তথ্য ও যোগাযোগ</div>
                  <div className="font-semibold text-white mt-0.5 tabular-nums">{instMobile}</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-center gap-3">
              <a
                href="#public-admission"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-7 text-[15px] font-bold text-emerald-950 hover:bg-emerald-50 transition-all duration-200 active:scale-[0.98] whitespace-nowrap shadow-sm"
              >
                <span>ভর্তি করতে ক্লিক করুন</span>
                <ArrowRight className="h-4 w-4 text-emerald-800" />
              </a>
              <a
                href="#public-syllabus"
                className="inline-flex h-10 items-center justify-center text-sm font-semibold text-emerald-100 hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap"
              >
                সিলেবাস ও ইভেন্ট দেখুন
              </a>
            </div>
          </div>
        </section>

        {/* Academic Departments — Editorial Numbering */}
        <section id="public-departments" className="space-y-6 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-stone-200 pb-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-stone-900">শিক্ষা বিভাগ ও কল্যাণ সেবা</h2>
              <p className="text-sm sm:text-base text-stone-600 mt-1">
                প্রাথমিক কায়দা থেকে উচ্চতর কিতাব ও এতিমখানা পরিচালনা
              </p>
            </div>
            <span className="text-xs text-stone-500 tabular-nums">
              মোট {toBnDigits(DEPARTMENTS.length)} টি মূল বিভাগ
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {DEPARTMENTS.map((dept, index) => (
              <article key={dept.id} className="archival-card p-5 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-stone-500 tabular-nums">
                    ০{toBnDigits(index + 1)}. {dept.level} · {dept.seats}
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-stone-900 leading-snug">
                    {dept.name}
                  </h3>
                  <p className="mt-2 text-sm text-stone-600 leading-relaxed">{dept.shortDesc}</p>
                </div>
                <ul className="mt-4 pt-3 border-t border-stone-100 space-y-1.5 text-xs text-stone-600">
                  {dept.features.map((feat) => (
                    <li key={feat}>— {feat}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* Online Admission Application Section */}
        <section id="public-admission" className="scroll-mt-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-4">
              <div className="text-xs font-semibold text-emerald-900">শিক্ষাবর্ষ ২০২৫ · অনলাইন আবেদন</div>
              <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 leading-snug">
                অনলাইন ভর্তি আবেদন ফরম
              </h2>
              <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
                ঘরে বসেই আপনার সন্তানের ভর্তির প্রাথমিক আবেদন সম্পন্ন করুন। আবেদন জমা দেওয়ার পর একটি ট্র্যাকিং নম্বরসহ প্রিন্টযোগ্য আবেদন স্লিপ পাবেন।
              </p>
              <div className="border-t border-stone-200 pt-4 space-y-2 text-sm text-stone-600">
                <div>— আবাসিক, অনাবাসিক ও এতিম/লিল্লাহ আসন</div>
                <div>— পুরাতন শিক্ষার্থীদের পূর্ববর্তী পরীক্ষার ফলাফল সংযুক্ত করুন</div>
                <div>— অফিস অনুমোদনের পর অভিভাবকের মোবাইলে ভর্তি SMS বার্তা তৈরি হবে</div>
              </div>
            </div>

            <div className="lg:col-span-8 archival-card p-6 sm:p-8">
              {submittedSlip ? (
                <div className="space-y-5">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="h-6 w-6 text-emerald-800 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-xl font-bold text-stone-900">
                        ভর্তি আবেদন সফলভাবে জমা হয়েছে
                      </h3>
                      <p className="text-sm text-stone-600 mt-1">
                        আবেদন নম্বর:{' '}
                        <strong className="text-emerald-900 tabular-nums">
                          {submittedSlip.applicationNo}
                        </strong>{' '}
                        · তারিখ: {formatDateBn(submittedSlip.submittedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="border-y border-stone-200 py-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-stone-500">শিক্ষার্থীর নাম: </span>
                      <strong className="text-stone-900">{submittedSlip.studentName}</strong>
                    </div>
                    <div>
                      <span className="text-stone-500">পিতার নাম: </span>
                      <strong className="text-stone-900">{submittedSlip.fatherName}</strong>
                    </div>
                    <div>
                      <span className="text-stone-500">বিভাগ: </span>
                      <strong className="text-stone-900">{submittedSlip.department}</strong>
                    </div>
                    <div>
                      <span className="text-stone-500">ধরণ: </span>
                      <strong className="text-stone-900">
                        {submittedSlip.admissionType} · {submittedSlip.residence}
                      </strong>
                    </div>
                    <div>
                      <span className="text-stone-500">অভিভাবক: </span>
                      <strong className="text-stone-900 tabular-nums">
                        {submittedSlip.guardianName} ({submittedSlip.guardianRelation}) —{' '}
                        {submittedSlip.guardianPhone}
                      </strong>
                    </div>
                    <div>
                      <span className="text-stone-500">অবস্থা: </span>
                      <strong className="text-amber-900">অফিস অনুমোদনের অপেক্ষায়</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-900 px-5 text-sm font-semibold text-white hover:bg-emerald-950 cursor-pointer"
                    >
                      <Printer className="h-4 w-4" />
                      <span>আবেদন স্লিপ প্রিন্ট</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubmittedSlip(null)}
                      className="inline-flex h-10 items-center rounded-lg border border-stone-300 bg-white px-5 text-sm font-semibold text-stone-800 hover:bg-stone-50 cursor-pointer"
                    >
                      নতুন আবেদন করুন
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleAdmissionSubmit} className="space-y-4">
                  {formErr && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                      {formErr}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        শিক্ষার্থীর পূর্ণ নাম *
                      </label>
                      <input
                        type="text"
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        placeholder="যেমন: মুহাম্মদ হাসান"
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        পিতার নাম *
                      </label>
                      <input
                        type="text"
                        value={fatherName}
                        onChange={(e) => setFatherName(e.target.value)}
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        মাতার নাম
                      </label>
                      <input
                        type="text"
                        value={motherName}
                        onChange={(e) => setMotherName(e.target.value)}
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        ছাত্র / ছাত্রী
                      </label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value as StudentGender)}
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      >
                        <option value="ছাত্র">ছাত্র</option>
                        <option value="ছাত্রী">ছাত্রী</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        শিক্ষাবর্ষ
                      </label>
                      <input
                        type="text"
                        value={academicYear}
                        onChange={(e) => setAcademicYear(e.target.value)}
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        ভর্তির বিভাগ
                      </label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      >
                        {ACADEMIC_DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        আবাসনের ধরণ
                      </label>
                      <select
                        value={residence}
                        onChange={(e) => setResidence(e.target.value as ResidenceType)}
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      >
                        <option value="আবাসিক">আবাসিক</option>
                        <option value="অনাবাসিক">অনাবাসিক</option>
                        <option value="এতিম / লিল্লাহ">এতিম / লিল্লাহ</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        নতুন / পুরাতন
                      </label>
                      <select
                        value={admissionType}
                        onChange={(e) => setAdmissionType(e.target.value as 'নতুন' | 'পুরাতন')}
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      >
                        <option value="নতুন">নতুন</option>
                        <option value="পুরাতন">পুরাতন</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        আর্থিক অবস্থা
                      </label>
                      <select
                        value={financialStatus}
                        onChange={(e) => setFinancialStatus(e.target.value as FinancialStatus)}
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      >
                        <option value="সচ্ছল">সচ্ছল</option>
                        <option value="মধ্যবিত্ত">মধ্যবিত্ত</option>
                        <option value="গরিব">গরিব</option>
                        <option value="অসহায়">অসহায়</option>
                        <option value="এতিম">এতিম</option>
                      </select>
                    </div>
                  </div>

                  {admissionType === 'পুরাতন' && (
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        পূর্ববর্তী পরীক্ষার ফলাফল (পুরাতন শিক্ষার্থীর জন্য)
                      </label>
                      <input
                        type="text"
                        value={previousResult}
                        onChange={(e) => setPreviousResult(e.target.value)}
                        placeholder="যেমন: বার্ষিক পরীক্ষায় মুমতাজ / ১৮ পারা হিফজ সম্পন্ন"
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        অভিভাবকের নাম
                      </label>
                      <input
                        type="text"
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        placeholder="না লিখলে পিতার নাম নেওয়া হবে"
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        সম্পর্ক
                      </label>
                      <select
                        value={guardianRelation}
                        onChange={(e) =>
                          setGuardianRelation(e.target.value as GuardianContact['relation'])
                        }
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      >
                        <option value="পিতা">পিতা</option>
                        <option value="মাতা">মাতা</option>
                        <option value="চাচা">চাচা</option>
                        <option value="মামা">মামা</option>
                        <option value="বড় ভাই">বড় ভাই</option>
                        <option value="দাদা">দাদা</option>
                        <option value="অভিভাবক">অভিভাবক</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        অভিভাবকের মোবাইল *
                      </label>
                      <input
                        type="text"
                        value={guardianPhone}
                        onChange={(e) => setGuardianPhone(e.target.value)}
                        placeholder="০১৭XX-XXXXXX"
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm tabular-nums focus:border-emerald-800 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-stone-700 mb-1">
                        বর্তমান ও স্থায়ী ঠিকানা
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="গ্রাম, ডাকঘর, উপজেলা, জেলা"
                        className="w-full h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-emerald-800 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-emerald-800/40 bg-emerald-50/50 px-3 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{photoUrl ? 'ছবি যুক্ত হয়েছে' : 'ছবি আপলোড (ঐচ্ছিক)'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handlePhotoUpload}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-stone-500">
                      আবেদন জমা দিলে অফিস যাচাই শেষে ভর্তি রসিদ ও SMS প্রস্তুত হবে।
                    </span>
                    <button
                      type="submit"
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-900 px-6 text-sm font-semibold text-white hover:bg-emerald-950 cursor-pointer"
                    >
                      <span>আবেদন জমা দিন</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Public Syllabus & Event Calendar (2-Column Editorial Split) */}
        <section id="public-syllabus" className="grid grid-cols-1 lg:grid-cols-12 gap-8 scroll-mt-24">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-end justify-between border-b border-stone-200 pb-3">
              <div>
                <h2 className="text-2xl font-bold text-stone-900">প্রকাশিত সিলেবাস</h2>
                <p className="text-sm text-stone-600 mt-0.5">
                  শিক্ষার্থী ও অভিভাবকদের জন্য উন্মুক্ত পাঠ্যসূচি
                </p>
              </div>
              <BookOpen className="h-5 w-5 text-emerald-900 shrink-0" />
            </div>

            {publicSyllabus.length === 0 ? (
              <div className="archival-card p-6 text-sm text-stone-500">
                বর্তমানে কোনো সিলেবাস প্রকাশিত হয়নি।
              </div>
            ) : (
              <div className="divide-y divide-stone-200 archival-card px-5">
                {publicSyllabus.map((item) => (
                  <article key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-emerald-900 font-semibold">
                        {item.department} · {item.term}
                      </div>
                      <h3 className="mt-1 text-base font-bold text-stone-900">{item.title}</h3>
                      <p className="mt-1 text-sm text-stone-600 leading-relaxed">{item.chapters}</p>
                    </div>
                    {item.fileUrl && isSafeWebLink(item.fileUrl) && (
                      <a
                        href={item.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-stone-300 px-3 text-xs font-semibold text-stone-800 hover:bg-stone-50 shrink-0"
                      >
                        <FileText className="h-3.5 w-3.5 text-emerald-800" />
                        <span>ডাউনলোড</span>
                      </a>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-end justify-between border-b border-stone-200 pb-3">
              <div>
                <h2 className="text-2xl font-bold text-stone-900">ইভেন্ট ক্যালেন্ডার</h2>
                <p className="text-sm text-stone-600 mt-0.5">আসন্ন পরীক্ষা, ছুটি ও অনুষ্ঠানসমূহ</p>
              </div>
              <CalendarDays className="h-5 w-5 text-emerald-900 shrink-0" />
            </div>

            {publicEvents.length === 0 ? (
              <div className="archival-card p-6 text-sm text-stone-500">
                আসন্ন কোনো ইভেন্ট নেই।
              </div>
            ) : (
              <div className="divide-y divide-stone-200 archival-card px-5">
                {publicEvents.map((ev) => (
                  <article key={ev.id} className="py-4">
                    <div className="text-xs font-semibold text-amber-900 tabular-nums">
                      {ev.category} · {formatDateBn(ev.date)}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-stone-900">{ev.title}</h3>
                    <p className="mt-1 text-sm text-stone-600 leading-relaxed">{ev.description}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Achievements (Category Filters) */}
        <section id="public-achievements" className="space-y-5 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-stone-200 pb-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-stone-900">সাফল্য ও অর্জন</h2>
              <p className="text-sm sm:text-base text-stone-600 mt-0.5">
                বোর্ড ফলাফল, হিফজ সমাপনী, এতিমখানা ও উন্নয়ন মাইলফলক
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedAchCat('all')}
                className={`h-8.5 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedAchCat === 'all'
                    ? 'bg-emerald-900 text-white'
                    : 'bg-stone-200/70 text-stone-700 hover:bg-stone-200'
                }`}
              >
                সকল ({toBnDigits(portalState.achievements.length)})
              </button>
              {(Object.keys(ACHIEVEMENT_CATEGORIES) as AchievementItem['category'][]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedAchCat(cat)}
                  className={`h-8.5 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedAchCat === cat
                      ? 'bg-emerald-900 text-white'
                      : 'bg-stone-200/70 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {ACHIEVEMENT_CATEGORIES[cat]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredAchievements.map((item) => {
              const Icon = ACHIEVEMENT_ICONS[item.category] || Award;
              return (
                <article key={item.id} className="archival-card p-5 flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-emerald-900">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-stone-500 tabular-nums">
                      {ACHIEVEMENT_CATEGORIES[item.category]} · {item.year} ·{' '}
                      <strong className="text-stone-900">{item.metric}</strong>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-stone-900 leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-stone-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Campus Gallery with Lightbox */}
        <section id="public-gallery" className="space-y-5 scroll-mt-24">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 border-b border-stone-200 pb-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-stone-900">ক্যাম্পাস ও কার্যক্রমের গ্যালারি</h2>
              <p className="text-sm sm:text-base text-stone-600 mt-0.5">
                যেকোনো ছবিতে ক্লিক করে বড় আকারে দেখুন
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(GALLERY_CATEGORY_LABELS) as (GalleryCategory | 'all')[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedGalleryCat(cat);
                    setLightboxIdx(null);
                  }}
                  className={`h-8.5 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedGalleryCat === cat
                      ? 'bg-emerald-900 text-white'
                      : 'bg-stone-200/70 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {GALLERY_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGallery.map((item, idx) => (
              <figure
                key={item.id}
                onClick={() => setLightboxIdx(idx)}
                className="archival-card overflow-hidden group cursor-pointer flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <figcaption className="p-4">
                  <div className="text-xs text-stone-500">
                    {GALLERY_CATEGORY_LABELS[item.category]} · {item.date}
                  </div>
                  <h3 className="mt-1 text-base font-bold text-stone-900 leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm text-stone-600 line-clamp-2 leading-relaxed">
                    {item.caption}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Public Notices */}
        <section id="public-notices" className="space-y-4 scroll-mt-24">
          <div className="border-b border-stone-200 pb-3">
            <h2 className="text-2xl font-bold text-stone-900">সর্বশেষ নোটিশ বোর্ড</h2>
          </div>
          {portalState.notices.length === 0 ? (
            <div className="archival-card p-6 text-sm text-stone-500">বর্তমানে কোনো নোটিশ নেই।</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {portalState.notices.slice(0, 6).map((notice) => (
                <article key={notice.id} className="archival-card p-5">
                  <div className="text-xs font-semibold text-emerald-900 tabular-nums">
                    {notice.category} · {formatDateBn(notice.date)}
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-stone-900 leading-snug">
                    {notice.title}
                  </h3>
                  <p className="mt-2 text-sm text-stone-600 leading-relaxed">{notice.body}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Dignified Institutional Footer with Developer Attribution */}
      <footer id="public-contact" className="border-t border-stone-200 bg-white mt-12 scroll-mt-24">
        <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-stone-600">
          <div className="space-y-2">
            <div className="text-lg font-bold text-stone-900">{instName}</div>
            <div className="flex items-start gap-1.5">
              <MapPin className="h-4 w-4 text-emerald-900 shrink-0 mt-0.5" />
              <span>{instAddress}</span>
            </div>
            <div className="flex items-center gap-1.5 tabular-nums">
              <Phone className="h-4 w-4 text-emerald-900 shrink-0" />
              <span>
                {instMobile}
                {instOffice ? ` · অফিস: ${instOffice}` : ''}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-bold text-stone-900">সংরক্ষিত অফিস ব্যবস্থাপনা</div>
            <p className="text-xs leading-relaxed text-stone-500">
              হিসাব-নিকাশ, রশিদ, ভাউচার, ছাত্র-শিক্ষকের ব্যক্তিগত প্রোফাইল, হাজিরা, বেতন ও পে-রোল শুধুমাত্র অনুমোদিত কর্মকর্তাদের জন্য সংরক্ষিত।
            </p>
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-900 hover:text-emerald-950 underline underline-offset-4 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>অফিশিয়াল প্যানেলে প্রবেশ করুন</span>
            </button>
          </div>

          <div className="space-y-1.5 md:text-right">
            <div className="text-xs text-stone-500">ডেভেলপমেন্ট ও সিস্টেম ডিজাইন</div>
            <div className="text-base font-bold text-stone-900">{INSTITUTION.developerName}</div>
            <div className="text-sm font-semibold text-emerald-900 tabular-nums">
              মোবাইল: {INSTITUTION.developerPhone}
            </div>
          </div>
        </div>
      </footer>

      {/* Lightbox Modal */}
      {activeLightbox && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/85 p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative w-full max-w-4xl rounded-xl overflow-hidden bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-stone-950 flex items-center justify-center max-h-[70vh]">
              <img
                src={activeLightbox.imageUrl}
                alt={activeLightbox.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[70vh] object-contain"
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
                    className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-stone-900 cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="পরের ছবি"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % filteredGallery.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-stone-900 cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
              <button
                type="button"
                aria-label="বন্ধ করুন"
                onClick={() => setLightboxIdx(null)}
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-stone-900/80 text-white cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <div className="p-5">
              <div className="text-xs text-stone-500">
                {GALLERY_CATEGORY_LABELS[activeLightbox.category]} · {activeLightbox.date}
              </div>
              <h3 className="mt-1 text-lg font-bold text-stone-900">{activeLightbox.title}</h3>
              <p className="mt-1 text-sm text-stone-600">{activeLightbox.caption}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
