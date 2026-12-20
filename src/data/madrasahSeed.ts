import campusHeroImg from '../assets/images/campus_hero_1797770730815.jpg';
import hifzClassImg from '../assets/images/hifz_class_1797770729569.jpg';
import libraryKitabImg from '../assets/images/library_kitab_1797770731659.jpg';
import prayerCourtyardImg from '../assets/images/prayer_courtyard_1797770732980.jpg';
import annualEventImg from '../assets/images/annual_event_clean_1797770755998.jpg';
import buildingWorkImg from '../assets/images/building_work_clean_1797770756190.jpg';
import type {
  AchievementItem,
  CampusNoticeItem,
  DepartmentItem,
  GalleryCategory,
  GalleryItem,
  MadrasahPortalState,
  StudentRecord,
  TeacherRecord,
} from '../types/management';

export const CAMPUS_HERO_IMAGE = campusHeroImg;

export const GALLERY_CATEGORY_LABELS: Record<GalleryCategory | 'all', string> = {
  all: 'সকল ছবি',
  campus: 'ক্যাম্পাস',
  education: 'শিক্ষা ও হিফজ',
  library: 'কিতাবখানা',
  prayer: 'মসজিদ ও ইবাদত',
  event: 'অনুষ্ঠান ও সভা',
  construction: 'নির্মাণ কাজ',
};

export const DEPARTMENTS: DepartmentItem[] = [
  {
    id: 'dept-nurani',
    name: 'নূরানী ও মক্তব বিভাগ',
    level: 'প্রাথমিক স্তর',
    seats: '১২০+ আসন',
    shortDesc:
      'শিশুদের শুদ্ধ তিলাওয়াত, কালিমা, দৈনন্দিন দোয়া ও প্রয়োজনীয় বাংলা-ইংরেজি-গণিত শিক্ষার নির্ভরযোগ্য ভিত্তি।',
    features: ['মাখরাজসহ তাজবিদ শিক্ষা', 'আদব ও নৈতিকতা চর্চা', 'মাসিক অগ্রগতি প্রতিবেদন'],
  },
  {
    id: 'dept-hifz',
    name: 'নাযেরা ও হিফজুল কুরআন বিভাগ',
    level: 'হিফজ স্তর',
    seats: '৮৫+ আসন',
    shortDesc:
      'অভিজ্ঞ হাফেজ উস্তাদগণের নিবিড় তত্ত্বাবধানে সাবক, সাবকি ও আমুখতা পদ্ধতির মাধ্যমে পূর্ণাঙ্গ কুরআন হিফজ।',
    features: ['দৈনিক তিনবার শোনা পদ্ধতি', 'আন্তর্জাতিক মানের লাহজা', 'বেফাক হিফজ পরীক্ষার প্রস্তুতি'],
  },
  {
    id: 'dept-kitab',
    name: 'কিতাব ও দাওরায়ে হাদিস প্রস্তুতি',
    level: 'মাধ্যমিক ও উচ্চতর',
    seats: '১১০+ আসন',
    shortDesc:
      'আরবি ব্যাকরণ, ফিকহ, তাফসির ও হাদিস শাস্ত্রের সুশৃঙ্খল পাঠদান ও গবেষণাভিত্তিক কিতাবখানা সুবিধা।',
    features: ['সমৃদ্ধ দারুল মুতালায়া', 'বাংলা ও আরবি সাহিত্য চর্চা', 'সাপ্তাহিক মুনাযারা ও বক্তব্য'],
  },
  {
    id: 'dept-orphanage',
    name: 'এতিমখানা ও লিল্লাহ বোর্ডিং',
    level: 'কল্যাণমূলক সেবা',
    seats: '৬০+ এতিম ছাত্র',
    shortDesc:
      'অসহায় ও এতিম শিক্ষার্থীদের সম্পূর্ণ বিনামূল্যে আবাসন, পুষ্টিকর খাদ্য, পোশাক ও উচ্চমানের দ্বীনি শিক্ষা।',
    features: ['৩ বেলা সুষম খাবার', 'বিনামূল্যে বই ও পোশাক', 'চিকিৎসা ও সার্বক্ষণিক তদারকি'],
  },
];

export const DEFAULT_GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-1',
    title: 'মাদ্রাসার প্রধান একাডেমিক ভবন ও সবুজ প্রাঙ্গণ',
    caption:
      'শান্ত, নিরিবিলি ও ছায়াঘেরা পরিবেশে গড়ে ওঠা আমাদের মূল ক্যাম্পাস ভবন—শিক্ষার্থীদের পড়াশোনা ও আত্মিক উন্নয়নের উপযোগী প্রাঙ্গণ।',
    category: 'campus',
    date: '২০২৫-০২-১৫',
    imageUrl: campusHeroImg,
  },
  {
    id: 'gal-2',
    title: 'নূরানী ও হিফজুল কুরআন ক্লাস কার্যক্রম',
    caption:
      'আলো-বাতাসপূর্ণ শ্রেণিকক্ষে উস্তাদদের সরাসরি তত্ত্বাবধানে শিক্ষার্থীরা মনোযোগসহকারে কুরআনুল কারিম হিফজ ও রিভিশন করছে।',
    category: 'education',
    date: '২০২৫-০১-২০',
    imageUrl: hifzClassImg,
  },
  {
    id: 'gal-3',
    title: 'দারুল মুতালায়া ও সমৃদ্ধ কিতাবখানা',
    caption:
      'তাফসির, হাদিস, ফিকহ ও বাংলা সাহিত্যের সহস্রাধিক গ্রন্থে সমৃদ্ধ পাঠাগারে শিক্ষার্থীদের নিয়মিত অধ্যয়ন ও গবেষণা।',
    category: 'library',
    date: '২০২৫-০১-০৮',
    imageUrl: libraryKitabImg,
  },
  {
    id: 'gal-4',
    title: 'জামে মসজিদ ও নামাজের প্রশান্ত পরিবেশ',
    caption:
      'পাঁচ ওয়াক্ত জামাত, ফজরের পর তিলাওয়াত ও সাপ্তাহিক ইসলাহী বয়ানের জন্য পরিচ্ছন্ন ও সুসজ্জিত মসজিদ প্রাঙ্গণ।',
    category: 'prayer',
    date: '২০২৪-১২-১২',
    imageUrl: prayerCourtyardImg,
  },
  {
    id: 'gal-5',
    title: 'বার্ষিক দস্তারবন্দী ও পুরস্কার বিতরণী মাহফিল',
    caption:
      'বছরের সেরা শিক্ষার্থী ও হিফজ সমাপনকারীদের সম্মাননা জানানোর জন্য মাদ্রাসা ময়দানে আয়োজিত বার্ষিক সভার প্রস্তুতি।',
    category: 'event',
    date: '২০২৪-১১-২৮',
    imageUrl: annualEventImg,
  },
  {
    id: 'gal-6',
    title: 'নতুন বহুতল ভবন নির্মাণ প্রকল্পের অগ্রগতি',
    caption:
      'মুসল্লি ও দাতাগণের আন্তরিক সহযোগিতায় পরিচালিত নতুন আবাসিক ও একাডেমিক ভবনের চলমান নির্মাণ কার্যক্রম।',
    category: 'construction',
    date: '২০২৫-০৩-০৫',
    imageUrl: buildingWorkImg,
  },
];

export const DEFAULT_ACHIEVEMENTS: AchievementItem[] = [
  {
    id: 'ach-1',
    year: '২০২৫',
    title: 'বেফাকুল মাদারিসিল আরাবিয়া বোর্ডে গৌরবোজ্জ্বল ফলাফল',
    description:
      'কেন্দ্রীয় পরীক্ষায় শতভাগ পাসসহ মেধা তালিকায় একাধিক শিক্ষার্থীর মুমতাজ (A+) ও জায়্যিদ জিদ্দান অর্জন।',
    metric: '৯৮% মুমতাজ',
    category: 'academic',
  },
  {
    id: 'ach-2',
    year: '২০২৪',
    title: 'হিফজুল কুরআন সমাপনী ও দস্তারবন্দী',
    description:
      'এক শিক্ষাবর্ষে ২২ জন কৃতি শিক্ষার্থী পূর্ণ ৩০ পারা কুরআনুল কারিম হিফজ সম্পন্ন করে পাগড়ি লাভ করেছে।',
    metric: '২২ জন হাফেজ',
    category: 'hifz',
  },
  {
    id: 'ach-3',
    year: '২০২৪',
    title: 'এতিম ও অসহায় শিক্ষার্থীদের পূর্ণাঙ্গ সহায়তা',
    description:
      'লিল্লাহ বোর্ডিং ও দাতা তহবিলের মাধ্যমে ৬০ জনেরও বেশি এতিম শিক্ষার্থীর আবাসন, খাদ্য ও শিক্ষার ব্যয় বহন।',
    metric: '৬০+ এতিম ছাত্র',
    category: 'welfare',
  },
  {
    id: 'ach-4',
    year: '২০২৫',
    title: 'নতুন বহুতল ভবনের ২য় তলার ছাদ ঢালাই সম্পন্ন',
    description:
      'স্বচ্ছ নির্মাণ হিসাব ও এলাকাবাসীর অনুদানের ফলে নির্ধারিত সময়েই নতুন একাডেমিক ভবনের কাজ দ্রুত এগিয়ে চলেছে।',
    metric: 'চলমান প্রকল্প',
    category: 'infrastructure',
  },
];

export const DEFAULT_STUDENTS: StudentRecord[] = [
  {
    id: 'stu-1',
    rollNo: '১০১',
    name: 'মুহাম্মদ আব্দুল্লাহ আল-মামুন',
    fatherName: 'মোঃ কামরুল ইসলাম',
    department: 'হিফজুল কুরআন',
    guardianPhone: '০১৭১১-২২৩৩৪৪',
    residence: 'আবাসিক',
    admissionDate: '2024-01-12',
    status: 'সক্রিয়',
    monthlyFee: 1500,
  },
  {
    id: 'stu-2',
    rollNo: '১০২',
    name: 'তাওহীদুল ইসলাম',
    fatherName: 'মরহুম রফিকুল ইসলাম',
    department: 'হিফজুল কুরআন',
    guardianPhone: '০১৮১২-৫৫৬৬৭৭',
    residence: 'এতিম / লিল্লাহ',
    admissionDate: '2023-07-05',
    status: 'সক্রিয়',
    monthlyFee: 0,
  },
  {
    id: 'stu-3',
    rollNo: '২০৪',
    name: 'আব্দুর রহমান সাইফ',
    fatherName: 'মাওলানা ইউসুফ আলী',
    department: 'কিতাব বিভাগ',
    guardianPhone: '০১৯১৩-৭৭৮৮৯৯',
    residence: 'আবাসিক',
    admissionDate: '2024-01-20',
    status: 'সক্রিয়',
    monthlyFee: 1800,
  },
  {
    id: 'stu-4',
    rollNo: '৩০৫',
    name: 'মুহাম্মদ আনাস বিন মালিক',
    fatherName: 'মোঃ জসিম উদ্দিন',
    department: 'নূরানী ও মক্তব',
    guardianPhone: '০১৭২৪-৩৩৪৪৫৫',
    residence: 'অনাবাসিক',
    admissionDate: '2025-01-08',
    status: 'সক্রিয়',
    monthlyFee: 800,
  },
  {
    id: 'stu-5',
    rollNo: '১০৮',
    name: 'সাদিকুর রহমান',
    fatherName: 'মরহুম আব্দুল হক',
    department: 'নূরানী ও মক্তব',
    guardianPhone: '০১৬৭৮-৯৯০০১১',
    residence: 'এতিম / লিল্লাহ',
    admissionDate: '2024-02-14',
    status: 'সক্রিয়',
    monthlyFee: 0,
  },
];

export const DEFAULT_TEACHERS: TeacherRecord[] = [
  {
    id: 'tch-1',
    name: 'মাওলানা মুফতি হাসান মাহমুদ',
    designation: 'মুহতামিম ও শাইখুল হাদিস',
    department: 'কিতাব ও প্রশাসন',
    qualification: 'দাওরায়ে হাদিস ও ইফতা',
    phone: '০১৭১২-৭০০১০৩',
    joinDate: '2018-01-01',
    salary: 22000,
    status: 'সক্রিয়',
  },
  {
    id: 'tch-2',
    name: 'হাফেজ মাওলানা ইব্রাহীম খলিল',
    designation: 'প্রধান হিফজ শিক্ষক',
    department: 'হিফজুল কুরআন',
    qualification: 'হাফেজ ও ক্বারী',
    phone: '০১৭৭৪-২৬২৯৬৫',
    joinDate: '2019-03-10',
    salary: 14500,
    status: 'সক্রিয়',
  },
  {
    id: 'tch-3',
    name: 'মাওলানা সাইফুল ইসলাম',
    designation: 'সিনিয়র উস্তাদ',
    department: 'কিতাব বিভাগ',
    qualification: 'দাওরায়ে হাদিস (মুমতাজ)',
    phone: '০১৮১৫-৪৪৫৫৬৬',
    joinDate: '2020-07-01',
    salary: 15000,
    status: 'সক্রিয়',
  },
  {
    id: 'tch-4',
    name: 'ক্বারী মোঃ নুরুল আমীন',
    designation: 'সহকারী শিক্ষক',
    department: 'নূরানী ও মক্তব',
    qualification: 'নূরানী মুআল্লিম প্রশিক্ষণপ্রাপ্ত',
    phone: '০১৯১২-৮৮৭৭৬৬',
    joinDate: '2021-01-15',
    salary: 11500,
    status: 'সক্রিয়',
  },
];

export const DEFAULT_CAMPUS_NOTICES: CampusNoticeItem[] = [
  {
    id: 'ntc-1',
    title: 'নতুন শিক্ষাবর্ষে ভর্তি কার্যক্রম শুরু',
    body: 'নূরানী, নাযেরা, হিফজুল কুরআন ও কিতাব বিভাগে সীমিত আসনে নতুন ছাত্র ভর্তি চলছে। আগ্রহী অভিভাবকগণ অফিসে যোগাযোগ করুন।',
    date: '2025-03-01',
    category: 'ভর্তি',
  },
  {
    id: 'ntc-2',
    title: 'সাপ্তাহিক মাসিক পরীক্ষা ও অভিভাবক মতবিনিময় সভা',
    body: 'আগামী বৃহস্পতিবার বাদ আসর সকল বিভাগের অভিভাবকদের সাথে শিক্ষার অগ্রগতি বিষয়ে সংক্ষিপ্ত মতবিনিময় সভা অনুষ্ঠিত হবে।',
    date: '2025-02-22',
    category: 'অনুষ্ঠান',
  },
  {
    id: 'ntc-3',
    title: 'অফলাইন ও অনলাইন হিসাব সিঙ্ক নির্দেশনা',
    body: 'ইন্টারনেট না থাকলেও মোবাইল বা কম্পিউটার থেকে সকল হিসাব ও তালিকা হালনাগাদ রাখা যাবে; সংযোগ ফিরলে ডেটা সংরক্ষিত থাকবে।',
    date: '2025-02-10',
    category: 'জরুরি',
  },
];

export function createDefaultPortalState(): MadrasahPortalState {
  return {
    gallery: DEFAULT_GALLERY_ITEMS,
    achievements: DEFAULT_ACHIEVEMENTS,
    students: DEFAULT_STUDENTS,
    teachers: DEFAULT_TEACHERS,
    notices: DEFAULT_CAMPUS_NOTICES,
  };
}
