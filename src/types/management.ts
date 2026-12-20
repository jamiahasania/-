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

export interface StudentRecord {
  id: string;
  rollNo: string;
  name: string;
  fatherName: string;
  department: string;
  guardianPhone: string;
  residence: 'আবাসিক' | 'অনাবাসিক' | 'এতিম / লিল্লাহ';
  admissionDate: string;
  status: 'সক্রিয়' | 'বিরত';
  monthlyFee: number;
}

export interface TeacherRecord {
  id: string;
  name: string;
  designation: string;
  department: string;
  qualification: string;
  phone: string;
  joinDate: string;
  salary: number;
  status: 'সক্রিয়' | 'ছুটিতে';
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
  teachers: TeacherRecord[];
  notices: CampusNoticeItem[];
}
