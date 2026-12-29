export type GalleryCategory =
  | 'campus'
  | 'education'
  | 'library'
  | 'prayer'
  | 'event'
  | 'construction';

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  category: GalleryCategory;
  date: string;
  imageUrl: string;
}

export interface AchievementItem {
  id: string;
  year: string;
  title: string;
  description: string;
  metric: string;
  category: 'academic' | 'hifz' | 'welfare' | 'infrastructure';
}

export interface DepartmentItem {
  id: string;
  name: string;
  shortDesc: string;
  level: string;
  seats: string;
  features: string[];
}

export interface GuardianContact {
  relation: 'পিতা' | 'মাতা' | 'চাচা' | 'মামা' | 'বড় ভাই' | 'দাদা' | 'অভিভাবক';
  name: string;
  phone: string;
}

export type ResidenceType = 'আবাসিক' | 'অনাবাসিক' | 'এতিম / লিল্লাহ';
export type AdmissionKind = 'নতুন' | 'পুরাতন';
export type FinancialStatus = 'সচ্ছল' | 'মধ্যবিত্ত' | 'গরিব' | 'অসহায়' | 'এতিম';
export type StudentGender = 'ছাত্র' | 'ছাত্রী';

export interface StudentRecord {
  id: string;
  rollNo: string;
  regNo?: string;
  rfidCode?: string;
  name: string;
  fatherName: string;
  motherName?: string;
  gender?: StudentGender;
  department: string;
  academicYear?: string;
  groupName?: string;
  section?: string;
  shift?: 'সকাল' | 'দিবা' | 'আবাসিক সার্বক্ষণিক';
  guardianPhone: string;
  guardianContacts?: GuardianContact[];
  address?: string;
  bloodGroup?: string;
  photoUrl?: string;
  residence: ResidenceType;
  admissionType?: AdmissionKind;
  financialStatus?: FinancialStatus;
  admissionDate: string;
  admissionFeePaid?: number;
  previousResult?: string;
  academicProgress?: string;
  booksList?: string;
  akhlaqRating?: 'উত্তম' | 'ভালো' | 'সন্তোষজনক' | 'মনোযোগ প্রয়োজন';
  conductNote?: string;
  status: 'সক্রিয়' | 'বিরত';
  monthlyFee: number;
}

export interface AdmissionApplication {
  id: string;
  applicationNo: string;
  submittedAt: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  gender: StudentGender;
  department: string;
  academicYear: string;
  residence: ResidenceType;
  admissionType: AdmissionKind;
  financialStatus: FinancialStatus;
  previousResult: string;
  guardianName: string;
  guardianRelation: GuardianContact['relation'];
  guardianPhone: string;
  address: string;
  photoUrl?: string;
  status: 'অপেক্ষমান' | 'অনুমোদিত' | 'বাতিল';
  receiptNo?: string;
  admissionFee?: number;
  smsSent?: boolean;
  approvedAt?: string;
}

export interface BookItem {
  id: string;
  department: string;
  title: string;
  author: string;
  code: string;
  type: 'কিতাব' | 'পাঠ্যবই' | 'সহায়ক';
}

export interface TeacherRecord {
  id: string;
  empCode?: string;
  rfidCode?: string;
  name: string;
  designation: string;
  department: string;
  qualification: string;
  phone: string;
  assignedClasses?: string[];
  photoUrl?: string;
  bloodGroup?: string;
  joinDate: string;
  salary: number;
  status: 'সক্রিয়' | 'ছুটিতে';
}

export interface LeaveRequestItem {
  id: string;
  personType: 'teacher' | 'student';
  personId: string;
  personName: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: 'অপেক্ষমান' | 'অনুমোদিত' | 'বাতিল';
}

export interface PayrollRecord {
  id: string;
  monthYear: string;
  teacherId: string;
  teacherName: string;
  designation: string;
  baseSalary: number;
  bonus: number;
  deduction: number;
  netPay: number;
  paidDate?: string;
  status: 'বকেয়া' | 'পরিশোধিত';
}

export interface RequisitionItem {
  id: string;
  date: string;
  requester: string;
  itemName: string;
  quantity: string;
  estimatedCost: number;
  purpose: string;
  status: 'অপেক্ষমান' | 'অনুমোদিত' | 'সরবরাহকৃত' | 'বাতিল';
}

export interface StoreItem {
  id: string;
  name: string;
  category: 'খাদ্য' | 'শিক্ষা উপকরণ' | 'পরিচ্ছন্নতা' | 'আসবাব ও ইলেকট্রিক' | 'অন্যান্য';
  unit: string;
  stockQty: number;
  minQty: number;
  lastUpdated: string;
}

export interface StaffTaskItem {
  id: string;
  title: string;
  assigneeName: string;
  dueDate: string;
  priority: 'জরুরি' | 'সাধারণ';
  status: 'বাকি' | 'চলমান' | 'সম্পন্ন';
  followUpNote: string;
}

export interface RoutineSlot {
  id: string;
  department: string;
  day: 'শনিবার' | 'রবিবার' | 'সোমবার' | 'মঙ্গলবার' | 'বুধবার' | 'বৃহস্পতিবার';
  periodNo: number;
  timeRange: string;
  subject: string;
  teacherName: string;
  roomNo: string;
  published: boolean;
}

export interface ProxyClassItem {
  id: string;
  date: string;
  department: string;
  periodNo: number;
  timeRange: string;
  subject: string;
  originalTeacher: string;
  proxyTeacher: string;
  reason: string;
  status: 'নির্ধারিত' | 'সম্পন্ন';
}

export interface SyllabusItem {
  id: string;
  department: string;
  subject: string;
  title: string;
  chapters: string;
  term: string;
  fileUrl?: string;
  publicVisible: boolean;
  updatedAt: string;
}

export interface LessonPlanItem {
  id: string;
  date: string;
  department: string;
  subject: string;
  teacherName: string;
  topic: string;
  objective: string;
  status: 'পরিকল্পিত' | 'চলমান' | 'সম্পন্ন';
}

export interface OnlineClassItem {
  id: string;
  department: string;
  subject: string;
  teacherName: string;
  title: string;
  scheduleText: string;
  meetingUrl: string;
}

export interface McqQuestionItem {
  id: string;
  department: string;
  subject: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

export interface CampusEventItem {
  id: string;
  date: string;
  title: string;
  category: 'পরীক্ষা' | 'ছুটি' | 'অভিভাবক সভা' | 'মাহফিল' | 'ভর্তি';
  description: string;
  publicVisible: boolean;
}

export type AttendanceStatus = 'উপস্থিত' | 'অনুপস্থিত' | 'দেরি' | 'ছুটি';

export interface AttendanceRecord {
  id: string;
  date: string;
  personType: 'student' | 'teacher';
  personId: string;
  personName: string;
  rollOrCode: string;
  department: string;
  sessionName: string;
  status: AttendanceStatus;
  inTime?: string;
  outTime?: string;
  method?: 'ম্যানুয়াল' | 'RFID' | 'ফিঙ্গারপ্রিন্ট';
  note?: string;
}

export interface SmsLogItem {
  id: string;
  createdAt: string;
  recipientName: string;
  phone: string;
  category: 'ভর্তি' | 'উপস্থিতি' | 'অনুপস্থিতি' | 'দেরি' | 'ইন/আউট' | 'নোটিশ';
  message: string;
  status: 'কিউতে সংরক্ষিত' | 'কপি/প্রেরিত';
}

export interface CampusNoticeItem {
  id: string;
  title: string;
  body: string;
  date: string;
  category: 'একাডেমিক' | 'অনুষ্ঠান' | 'জরুরি' | 'ভর্তি';
}

export interface MadrasahPortalState {
  gallery: GalleryItem[];
  achievements: AchievementItem[];
  students: StudentRecord[];
  admissions: AdmissionApplication[];
  books: BookItem[];
  teachers: TeacherRecord[];
  leaveRequests: LeaveRequestItem[];
  payroll: PayrollRecord[];
  requisitions: RequisitionItem[];
  storeItems: StoreItem[];
  staffTasks: StaffTaskItem[];
  routineSlots: RoutineSlot[];
  proxyClasses: ProxyClassItem[];
  syllabus: SyllabusItem[];
  lessonPlans: LessonPlanItem[];
  onlineClasses: OnlineClassItem[];
  mcqQuestions: McqQuestionItem[];
  events: CampusEventItem[];
  attendance: AttendanceRecord[];
  smsLogs: SmsLogItem[];
  notices: CampusNoticeItem[];
}
