import type {
  ConstructionRecord,
  ExpenseRecord,
  IncomeRecord,
  InstitutionSettings,
  MonthlyRecord,
  PrintOptions,
  UserAccount,
} from '../types/accounting';

export const INSTITUTION = {
  name: 'গয়েশপুর জামিয়া হাসানিয়া মমতাজুল উলূম কওমী মাদরাসা ও এতিমখানা',
  shortName: 'জামিয়া হাসানিয়া মমতাজুল উলূম',
  address: 'গয়েশপুর, চরগোয়ালী, দাউদকান্দি, কুমিল্লা',
  mobile: '০১৭১২-৭০০১০৩',
  office: '০১৭৭৪২৬২৯৬৫',
  contactLine: 'মোবাইল: ০১৭১২-৭০০১০৩ | অফিস: ০১৭৭৪২৬২৯৬৫',
  developerName: 'মাওলানা রুহুল আমীন',
  developerPhone: '০১৭৭৪-২৬২৯৬৫',
  defaultNotice:
    'মাদ্রাসার আয়-ব্যয়ের হিসাব নিয়মিত সংরক্ষণ করুন এবং প্রতি সপ্তাহে একবার ব্যাকআপ ফাইল নিরাপদে সংরক্ষণ করুন।',
  logo: '/madrasah-logo.png',
};

export const DEFAULT_SETTINGS: InstitutionSettings = {
  notice: INSTITUTION.defaultNotice,
  institutionName: INSTITUTION.name,
  shortName: INSTITUTION.shortName,
  logoUrl: INSTITUTION.logo,
  address: INSTITUTION.address,
  mobile: INSTITUTION.mobile,
  office: INSTITUTION.office,
  allowPublicSignup: false,
};

export const STORAGE_KEYS = {
  income: 'madrasah_income',
  expense: 'madrasah_expense',
  monthly: 'madrasah_monthly',
  incomeSectors: 'madrasah_inc_sectors',
  expenseSectors: 'madrasah_exp_sectors',
  lastDate: 'madrasah_last_date',
  settings: 'madrasah_settings',
  constructionData: 'madrasah_construction_accounts',
  constructionSectors: 'madrasah_construction_sectors',
  users: 'madrasah_users',
  printOptions: 'madrasah_print_options',
} as const;

export const DEFAULT_INCOME_SECTORS = [
  'দান / সদকা',
  'যাকাত',
  'মাসিক ফি',
  'পরীক্ষার ফি',
  'ভর্তি ফি',
  'বোর্ডিং চার্জ/খোরাকী',
  'অন্যান্য',
];

export const DEFAULT_EXPENSE_SECTORS = [
  'বেতন ও ভাতা',
  'বিদ্যুৎ ও পানি বিল',
  'খাদ্য ও বন্টন',
  'মেরামত ও রক্ষণাবেক্ষণ',
  'অন্যান্য',
];

export const DEFAULT_CONSTRUCTION_SECTORS = [
  'ইট/বালু/সিমেন্ট',
  'রড ও স্টিল',
  'ফাউন্ডেশন',
  'ছাদ ঢালাই',
  'মিস্ত্রি/শ্রমিক',
  'বিদ্যুৎ/প্লাম্বিং',
  'দরজা-জানালা',
  'রং/টাইলস',
  'স্যানিটারি',
  'পরিবহন',
  'অন্যান্য',
];

export const BENGALI_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export const DEFAULT_PRINT_OPTIONS: PrintOptions = {
  showBismillah: true,
  showWatermark: true,
  showWords: true,
  signatureCount: 3,
};

export const DEFAULT_USERS: UserAccount[] = [
  {
    id: 'usr-admin-1',
    username: 'admin',
    fullName: 'মুহতামিম / প্রধান হিসাবরক্ষক',
    role: 'super_admin',
    password: '12345',
    active: true,
    phone: '০১৭১২-৭০০১০৩',
    createdAt: '2025-01-01',
  },
];

export const ROLE_LABELS: Record<UserAccount['role'], string> = {
  super_admin: 'সুপার অ্যাডমিন',
  admin: 'অ্যাডমিন',
  accountant: 'হিসাবরক্ষক (Accountant)',
  viewer: 'ভিউয়ার (শুধু দেখবে)',
};

export function generateDemoData(): {
  incomeData: IncomeRecord[];
  expenseData: ExpenseRecord[];
  monthlyData: MonthlyRecord[];
  constructionData: ConstructionRecord[];
} {
  const now = new Date();
  const year = now.getFullYear();
  const yearStr = String(year);
  const currMonthStr = String(now.getMonth() + 1).padStart(2, '0');
  const prevMonthNum = now.getMonth() === 0 ? 12 : now.getMonth();
  const prevYearNum = now.getMonth() === 0 ? year - 1 : year;
  const prevMonthStr = String(prevMonthNum).padStart(2, '0');

  const incomeData: IncomeRecord[] = [
    {
      date: `${yearStr}-01-05`,
      bookNo: '১০১',
      receiptRange: '১ - ২৫',
      sector: 'ভর্তি ফি',
      donor: 'নবীন ও পুরাতন ছাত্রবৃন্দ',
      amount: 48500,
    },
    {
      date: `${yearStr}-01-12`,
      bookNo: '১০২',
      receiptRange: '২৬ - ৪০',
      sector: 'দান / সদকা',
      donor: 'হাজী আব্দুল করিম ও এলাকাবাসী',
      amount: 65000,
    },
    {
      date: `${yearStr}-01-24`,
      bookNo: '১০৩',
      receiptRange: '৪১ - ৫৫',
      sector: 'বোর্ডিং চার্জ/খোরাকী',
      donor: 'এতিমখানা ও লিল্লাহ বোর্ডিং',
      amount: 34200,
    },
    {
      date: `${yearStr}-02-08`,
      bookNo: '১০৪',
      receiptRange: '৫৬ - ৭২',
      sector: 'মাসিক ফি',
      donor: 'জানুয়ারি-ফেব্রুয়ারি মাসিক বেতন',
      amount: 41800,
    },
    {
      date: `${yearStr}-02-19`,
      bookNo: '১০৫',
      receiptRange: '৭৩ - ৮৫',
      sector: 'যাকাত',
      donor: 'আলহাজ্ব মিজানুর রহমান',
      amount: 85000,
    },
    {
      date: `${yearStr}-03-04`,
      bookNo: '১০৬',
      receiptRange: '৮৬ - ১০৫',
      sector: 'দান / সদকা',
      donor: 'জুমার কালেকশন ও সাধারণ দান',
      amount: 52400,
    },
    {
      date: `${yearStr}-03-18`,
      bookNo: '১০৭',
      receiptRange: '১০৬ - ১২৫',
      sector: 'পরীক্ষার ফি',
      donor: '১ম সাময়িক পরীক্ষা ফি',
      amount: 28900,
    },
    {
      date: `${prevYearNum}-${prevMonthStr}-11`,
      bookNo: '১১২',
      receiptRange: '১৮০ - ১৯৮',
      sector: 'মাসিক ফি',
      donor: 'কিতাব ও হেফজ বিভাগ',
      amount: 44600,
    },
    {
      date: `${prevYearNum}-${prevMonthStr}-22`,
      bookNo: '১১৩',
      receiptRange: '১৯৯ - ২১০',
      sector: 'যাকাত',
      donor: 'ডা. মাহবুবুল আলম',
      amount: 70000,
    },
    {
      date: `${yearStr}-${currMonthStr}-03`,
      bookNo: '১১৫',
      receiptRange: '২১১ - ২২৮',
      sector: 'দান / সদকা',
      donor: 'গয়েশপুর বাজার কমিটি',
      amount: 58000,
    },
    {
      date: `${yearStr}-${currMonthStr}-09`,
      bookNo: '১১৬',
      receiptRange: '২২৯ - ২৪৫',
      sector: 'বোর্ডিং চার্জ/খোরাকী',
      donor: 'আবাসিক ছাত্র খোরাকী',
      amount: 39500,
    },
    {
      date: `${yearStr}-${currMonthStr}-14`,
      bookNo: '১১৭',
      receiptRange: '২৪৬ - ২৬০',
      sector: 'মাসিক ফি',
      donor: 'চলতি মাসের বেতন আদায়',
      amount: 46200,
    },
  ];

  const expenseData: ExpenseRecord[] = [
    {
      date: `${yearStr}-01-10`,
      sector: 'খাদ্য ও বন্টন',
      receiver: 'মাওলানা ইব্রাহীম',
      note: 'চাল, ডাল ও তেল ক্রয় (জানুয়ারি)',
      amount: 42000,
    },
    {
      date: `${yearStr}-01-30`,
      sector: 'বেতন ও ভাতা',
      receiver: 'শিক্ষক ও কর্মচারীবৃন্দ',
      note: 'জানুয়ারি মাসের বেতন',
      amount: 68000,
    },
    {
      date: `${yearStr}-02-12`,
      sector: 'বিদ্যুৎ ও পানি বিল',
      receiver: 'পল্লী বিদ্যুৎ অফিস',
      note: 'জানুয়ারি মাসের বিদ্যুৎ বিল',
      amount: 8450,
    },
    {
      date: `${yearStr}-02-28`,
      sector: 'বেতন ও ভাতা',
      receiver: 'শিক্ষক ও কর্মচারীবৃন্দ',
      note: 'ফেব্রুয়ারি মাসের বেতন',
      amount: 68000,
    },
    {
      date: `${yearStr}-03-09`,
      sector: 'খাদ্য ও বন্টন',
      receiver: 'হাফেজ সাইফুল ইসলাম',
      note: 'বাজার খরচ ও মাছ-গোশত',
      amount: 39800,
    },
    {
      date: `${yearStr}-03-21`,
      sector: 'মেরামত ও রক্ষণাবেক্ষণ',
      receiver: 'মোঃ জসিম মিস্ত্রি',
      note: 'অযুখানার পানির লাইন মেরামত',
      amount: 11200,
    },
    {
      date: `${prevYearNum}-${prevMonthStr}-14`,
      sector: 'খাদ্য ও বন্টন',
      receiver: 'মাওলানা ইব্রাহীম',
      note: 'মাসিক বাজার ও জ্বালানি গ্যাস',
      amount: 43500,
    },
    {
      date: `${prevYearNum}-${prevMonthStr}-27`,
      sector: 'বেতন ও ভাতা',
      receiver: 'শিক্ষক ও কর্মচারীবৃন্দ',
      note: 'গত মাসের বেতন ভাতা',
      amount: 71000,
    },
    {
      date: `${yearStr}-${currMonthStr}-05`,
      sector: 'বিদ্যুৎ ও পানি বিল',
      receiver: 'মোঃ কামাল',
      note: 'মাদ্রাসা ও এতিমখানা বিদ্যুৎ বিল',
      amount: 9150,
    },
    {
      date: `${yearStr}-${currMonthStr}-11`,
      sector: 'খাদ্য ও বন্টন',
      receiver: 'হাফেজ সাইফুল ইসলাম',
      note: 'চলতি মাসের চাল ও বাজার খরচ',
      amount: 41200,
    },
    {
      date: `${yearStr}-${currMonthStr}-15`,
      sector: 'মেরামত ও রক্ষণাবেক্ষণ',
      receiver: 'মদিনা ইলেকট্রিক',
      note: 'শ্রেণিকক্ষের ফ্যান ও লাইট পরিবর্তন',
      amount: 6800,
    },
  ];

  const monthlyData: MonthlyRecord[] = [
    {
      date: `${yearStr}-01-01`,
      monthYear: `জানুয়ারি ${yearStr}`,
      type: 'income',
      sector: 'অন্যান্য',
      title: 'গত বছরের প্রারম্ভিক জের',
      amount: 125000,
    },
  ];

  const constructionData: ConstructionRecord[] = [
    {
      date: `${yearStr}-01-15`,
      type: 'income',
      sector: 'ফাউন্ডেশন',
      person: 'প্রবাসী কল্যাণ তহবিল',
      amount: 250000,
      note: 'নতুন ৩ তলা ভবনের ফাউন্ডেশন অনুদান',
    },
    {
      date: `${yearStr}-02-04`,
      type: 'expense',
      sector: 'ইট/বালু/সিমেন্ট',
      person: 'মেসার্স আল-আমিন ট্রেডার্স',
      amount: 118000,
      note: '২০০ ব্যাগ সিমেন্ট ও ২ গাড়ি সিলেট বালু',
    },
    {
      date: `${yearStr}-02-18`,
      type: 'expense',
      sector: 'রড ও স্টিল',
      person: 'দাউদকান্দি স্টিল হাউজ',
      amount: 94500,
      note: '১৬ মিমি ও ১২ মিমি বিএসআরএম রড',
    },
    {
      date: `${yearStr}-${currMonthStr}-04`,
      type: 'income',
      sector: 'ছাদ ঢালাই',
      person: 'হাজী নুরুল ইসলাম ও গ্রামবাসী',
      amount: 180000,
      note: '২য় তলার ছাদ ঢালাইয়ের বিশেষ দান',
    },
    {
      date: `${yearStr}-${currMonthStr}-10`,
      type: 'expense',
      sector: 'মিস্ত্রি/শ্রমিক',
      person: 'মোঃ রফিক রাজমিস্ত্রি',
      amount: 46000,
      note: 'সাটারিং ও রড বাইন্ডিং মজুরি',
    },
  ];

  return { incomeData, expenseData, monthlyData, constructionData };
}
