import { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  HelpCircle,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import { ACADEMIC_DEPARTMENTS } from '../../data/madrasahSeed';
import type {
  CampusEventItem,
  LessonPlanItem,
  MadrasahPortalState,
  McqQuestionItem,
  OnlineClassItem,
  SyllabusItem,
} from '../../types/management';
import { formatDateBn, toBnDigits, todayIso } from '../../utils/bengali';
import { isSafeWebLink } from '../../utils/campusHelpers';
import { PageHeader } from '../ui/PageHeader';

interface SyllabusLessonViewProps {
  portalState: MadrasahPortalState;
  canManage: boolean;
  onUpdateSyllabus: (next: SyllabusItem[]) => void;
  onUpdateLessons: (next: LessonPlanItem[]) => void;
  onUpdateOnlineClasses: (next: OnlineClassItem[]) => void;
  onUpdateMcq: (next: McqQuestionItem[]) => void;
  onUpdateEvents: (next: CampusEventItem[]) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type AcadTab = 'syllabus' | 'lessons' | 'classroom' | 'mcq' | 'events';

export function SyllabusLessonView({
  portalState,
  canManage,
  onUpdateSyllabus,
  onUpdateLessons,
  onUpdateOnlineClasses,
  onUpdateMcq,
  onUpdateEvents,
  onNotify,
}: SyllabusLessonViewProps) {
  const [tab, setTab] = useState<AcadTab>('syllabus');

  // Forms
  const [sylForm, setSylForm] = useState({
    department: ACADEMIC_DEPARTMENTS[0],
    subject: '',
    title: '',
    chapters: '',
    term: '১ম সাময়িক ২০২৫',
    fileUrl: '',
    publicVisible: true,
  });

  const [lpForm, setLpForm] = useState({
    date: todayIso(),
    department: ACADEMIC_DEPARTMENTS[0],
    subject: '',
    teacherName: portalState.teachers[0]?.name || '',
    topic: '',
    objective: '',
  });

  const [ocForm, setOcForm] = useState({
    department: ACADEMIC_DEPARTMENTS[0],
    subject: '',
    teacherName: portalState.teachers[0]?.name || '',
    title: '',
    scheduleText: '',
    meetingUrl: 'https://meet.google.com/',
  });

  const [mcqForm, setMcqForm] = useState({
    department: ACADEMIC_DEPARTMENTS[0],
    subject: '',
    question: '',
    o0: '',
    o1: '',
    o2: '',
    o3: '',
    correctIndex: 0 as 0 | 1 | 2 | 3,
  });

  const [evForm, setEvForm] = useState({
    date: todayIso(),
    title: '',
    category: 'পরীক্ষা' as CampusEventItem['category'],
    description: '',
    publicVisible: true,
  });

  // Self-test interactive state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedQuiz, setSubmittedQuiz] = useState(false);

  const quizScore = portalState.mcqQuestions.reduce(
    (s, q) => s + (answers[q.id] === q.correctIndex ? 1 : 0),
    0,
  );

  const lessonDone = portalState.lessonPlans.filter((l) => l.status === 'সম্পন্ন').length;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={['একাডেমিক ও প্রশাসন', 'সিলেবাস ও পাঠ পরিকল্পনা']}
        title="সিলেবাস, পাঠ পরিকল্পনা ও ক্যালেন্ডার"
        subtitle="সিলেবাস প্রকাশ, শিক্ষকদের পাঠ পরিকল্পনা ট্র্যাকার, অনলাইন ক্লাসরুম, স্ব-মূল্যায়ন MCQ/MCA টেস্ট ও ইভেন্ট ক্যালেন্ডার"
      />

      <div className="ledger-card overflow-hidden">
        <div className="border-b border-slate-200 px-3 sm:px-5 pt-2 flex items-center gap-1 overflow-x-auto">
          {[
            { id: 'syllabus' as const, label: 'সিলেবাস', icon: BookOpen },
            { id: 'lessons' as const, label: `পাঠ পরিকল্পনা (${toBnDigits(lessonDone)}/${toBnDigits(portalState.lessonPlans.length)})`, icon: ClipboardList },
            { id: 'classroom' as const, label: 'অনলাইন ক্লাসরুম', icon: Video },
            { id: 'mcq' as const, label: 'স্ব-মূল্যায়ন ও MCA টেস্ট', icon: HelpCircle },
            { id: 'events' as const, label: 'ইভেন্ট ক্যালেন্ডার', icon: CalendarDays },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-semibold border-b-2 cursor-pointer whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'border-emerald-800 text-emerald-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* SYLLABUS */}
        {tab === 'syllabus' && (
          <div className="p-4 sm:p-6 space-y-4">
            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!sylForm.title.trim()) return;
                  if (sylForm.fileUrl && !isSafeWebLink(sylForm.fileUrl)) {
                    onNotify('বৈধ http/https ফাইল লিংক দিন।', 'error');
                    return;
                  }
                  onUpdateSyllabus([
                    {
                      ...sylForm,
                      id: `syl-${Date.now()}`,
                      fileUrl: sylForm.fileUrl.trim() || undefined,
                      updatedAt: todayIso(),
                    },
                    ...portalState.syllabus,
                  ]);
                  setSylForm({
                    department: ACADEMIC_DEPARTMENTS[0],
                    subject: '',
                    title: '',
                    chapters: '',
                    term: '১ম সাময়িক ২০২৫',
                    fileUrl: '',
                    publicVisible: true,
                  });
                  onNotify('সিলেবাস সংরক্ষণ করা হয়েছে।');
                }}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-sm"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={sylForm.department}
                    onChange={(e) => setSylForm({ ...sylForm, department: e.target.value })}
                    className="h-9.5 rounded-lg border border-slate-300 bg-white px-2.5"
                  >
                    {ACADEMIC_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="সিলেবাস শিরোনাম *"
                    value={sylForm.title}
                    onChange={(e) => setSylForm({ ...sylForm, title: e.target.value })}
                    className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                  />
                  <input
                    placeholder="টার্ম / সাময়িক"
                    value={sylForm.term}
                    onChange={(e) => setSylForm({ ...sylForm, term: e.target.value })}
                    className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    placeholder="অধ্যায় ও বিবরণ"
                    value={sylForm.chapters}
                    onChange={(e) => setSylForm({ ...sylForm, chapters: e.target.value })}
                    className="h-9.5 rounded-lg border border-slate-300 bg-white px-3 sm:col-span-2"
                  />
                  <input
                    placeholder="ফাইল লিংক (ঐচ্ছিক https://...)"
                    value={sylForm.fileUrl}
                    onChange={(e) => setSylForm({ ...sylForm, fileUrl: e.target.value })}
                    className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sylForm.publicVisible}
                      onChange={(e) => setSylForm({ ...sylForm, publicVisible: e.target.checked })}
                    />
                    <span>পাবলিক ওয়েবসাইটে অভিভাবকদের জন্য প্রকাশ করুন</span>
                  </label>
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>সিলেবাস যোগ</span>
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
              {portalState.syllabus.map((item) => (
                <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-emerald-900">
                      {item.department} · {item.term} ·{' '}
                      {item.publicVisible ? 'পাবলিকে প্রকাশিত' : 'অভ্যন্তরীণ'}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{item.title}</h3>
                    <p className="text-sm text-slate-600 mt-1">{item.chapters}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.fileUrl && isSafeWebLink(item.fileUrl) && (
                      <a
                        href={item.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded border border-slate-300 px-2.5 text-xs font-semibold"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>ফাইল</span>
                      </a>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSyllabus(portalState.syllabus.filter((x) => x.id !== item.id))
                        }
                        className="text-slate-400 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* LESSON PLANS */}
        {tab === 'lessons' && (
          <div className="p-4 sm:p-6 space-y-4">
            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!lpForm.topic.trim()) return;
                  onUpdateLessons([
                    { ...lpForm, id: `lp-${Date.now()}`, status: 'পরিকল্পিত' },
                    ...portalState.lessonPlans,
                  ]);
                  setLpForm((p) => ({ ...p, topic: '', objective: '' }));
                  onNotify('পাঠ পরিকল্পনা যুক্ত হয়েছে।');
                }}
                className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm"
              >
                <input
                  type="date"
                  value={lpForm.date}
                  onChange={(e) => setLpForm({ ...lpForm, date: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-2.5"
                />
                <input
                  placeholder="শিক্ষক"
                  value={lpForm.teacherName}
                  onChange={(e) => setLpForm({ ...lpForm, teacherName: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="পাঠের বিষয়বস্তু *"
                  value={lpForm.topic}
                  onChange={(e) => setLpForm({ ...lpForm, topic: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="শিখনফল / লক্ষ্য"
                  value={lpForm.objective}
                  onChange={(e) => setLpForm({ ...lpForm, objective: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <button
                  type="submit"
                  className="h-9.5 rounded-lg bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
                >
                  যোগ করুন
                </button>
              </form>
            )}
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
              {portalState.lessonPlans.map((lp) => (
                <div key={lp.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 tabular-nums">
                      {formatDateBn(lp.date)} · {lp.department} · {lp.teacherName}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">{lp.topic}</h3>
                    <p className="text-xs text-slate-600">{lp.objective}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-emerald-900">{lp.status}</span>
                    {canManage && lp.status !== 'সম্পন্ন' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateLessons(
                            portalState.lessonPlans.map((x) =>
                              x.id === lp.id ? { ...x, status: 'সম্পন্ন' } : x,
                            ),
                          )
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>সম্পন্ন</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ONLINE CLASSROOM */}
        {tab === 'classroom' && (
          <div className="p-4 sm:p-6 space-y-4">
            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!ocForm.title.trim() || !isSafeWebLink(ocForm.meetingUrl)) {
                    onNotify('শিরোনাম ও বৈধ https:// লিংক দিন।', 'error');
                    return;
                  }
                  onUpdateOnlineClasses([
                    { ...ocForm, id: `oc-${Date.now()}` },
                    ...portalState.onlineClasses,
                  ]);
                  setOcForm((p) => ({ ...p, title: '', scheduleText: '' }));
                  onNotify('অনলাইন ক্লাস লিংক যুক্ত হয়েছে।');
                }}
                className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm"
              >
                <input
                  placeholder="ক্লাসের শিরোনাম *"
                  value={ocForm.title}
                  onChange={(e) => setOcForm({ ...ocForm, title: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="শিক্ষক"
                  value={ocForm.teacherName}
                  onChange={(e) => setOcForm({ ...ocForm, teacherName: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="সময়সূচি"
                  value={ocForm.scheduleText}
                  onChange={(e) => setOcForm({ ...ocForm, scheduleText: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <input
                  placeholder="ক্লাস লিংক (https://...)"
                  value={ocForm.meetingUrl}
                  onChange={(e) => setOcForm({ ...ocForm, meetingUrl: e.target.value })}
                  className="h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <button
                  type="submit"
                  className="h-9.5 rounded-lg bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
                >
                  যুক্ত করুন
                </button>
              </form>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {portalState.onlineClasses.map((oc) => (
                <div key={oc.id} className="rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-emerald-800 font-semibold">
                      {oc.department} · {oc.scheduleText}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{oc.title}</h3>
                    <div className="text-xs text-slate-500 mt-0.5">শিক্ষক: {oc.teacherName}</div>
                  </div>
                  {isSafeWebLink(oc.meetingUrl) && (
                    <a
                      href={oc.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white shrink-0"
                    >
                      <Video className="h-3.5 w-3.5" />
                      <span>যোগ দিন</span>
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MCQ / MCA SELF-ASSESSMENT */}
        {tab === 'mcq' && (
          <div className="p-4 sm:p-6 space-y-5">
            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!mcqForm.question.trim() || !mcqForm.o0.trim() || !mcqForm.o1.trim()) return;
                  onUpdateMcq([
                    {
                      id: `mcq-${Date.now()}`,
                      department: mcqForm.department,
                      subject: mcqForm.subject || 'সাধারণ',
                      question: mcqForm.question.trim(),
                      options: [mcqForm.o0, mcqForm.o1, mcqForm.o2 || '—', mcqForm.o3 || '—'],
                      correctIndex: mcqForm.correctIndex,
                    },
                    ...portalState.mcqQuestions,
                  ]);
                  setMcqForm((p) => ({ ...p, question: '', o0: '', o1: '', o2: '', o3: '' }));
                  onNotify('নতুন প্রশ্ন যুক্ত হয়েছে।');
                }}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-sm"
              >
                <div className="font-bold text-xs text-slate-700">নতুন MCQ / MCA প্রশ্ন যোগ করুন</div>
                <input
                  placeholder="প্রশ্ন লিখুন *"
                  value={mcqForm.question}
                  onChange={(e) => setMcqForm({ ...mcqForm, question: e.target.value })}
                  className="w-full h-9.5 rounded-lg border border-slate-300 bg-white px-3"
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input placeholder="অপশন ১" value={mcqForm.o0} onChange={(e) => setMcqForm({ ...mcqForm, o0: e.target.value })} className="h-9 rounded border border-slate-300 bg-white px-2.5 text-xs" />
                  <input placeholder="অপশন ২" value={mcqForm.o1} onChange={(e) => setMcqForm({ ...mcqForm, o1: e.target.value })} className="h-9 rounded border border-slate-300 bg-white px-2.5 text-xs" />
                  <input placeholder="অপশন ৩" value={mcqForm.o2} onChange={(e) => setMcqForm({ ...mcqForm, o2: e.target.value })} className="h-9 rounded border border-slate-300 bg-white px-2.5 text-xs" />
                  <input placeholder="অপশন ৪" value={mcqForm.o3} onChange={(e) => setMcqForm({ ...mcqForm, o3: e.target.value })} className="h-9 rounded border border-slate-300 bg-white px-2.5 text-xs" />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={mcqForm.correctIndex}
                    onChange={(e) => setMcqForm({ ...mcqForm, correctIndex: Number(e.target.value) as 0 | 1 | 2 | 3 })}
                    className="h-9 rounded border border-slate-300 bg-white px-2.5 text-xs"
                  >
                    <option value={0}>সঠিক উত্তর: অপশন ১</option>
                    <option value={1}>সঠিক উত্তর: অপশন ২</option>
                    <option value={2}>সঠিক উত্তর: অপশন ৩</option>
                    <option value={3}>সঠিক উত্তর: অপশন ৪</option>
                  </select>
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white cursor-pointer"
                  >
                    প্রশ্ন সংরক্ষণ
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {portalState.mcqQuestions.map((q, qi) => (
                <div key={q.id} className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-slate-900">
                      {toBnDigits(qi + 1)}. {q.question}{' '}
                      <span className="text-xs font-normal text-slate-500">({q.subject})</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oi) => {
                      const picked = answers[q.id] === oi;
                      const isRight = q.correctIndex === oi;
                      let cls = 'border-slate-200 bg-white hover:bg-slate-50';
                      if (submittedQuiz) {
                        if (isRight) cls = 'border-emerald-700 bg-emerald-50 text-emerald-950 font-semibold';
                        else if (picked) cls = 'border-rose-400 bg-rose-50 text-rose-800';
                      } else if (picked) {
                        cls = 'border-emerald-800 bg-emerald-50 text-emerald-950 font-semibold';
                      }
                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => setAnswers((p) => ({ ...p, [q.id]: oi }))}
                          className={`text-left rounded-lg border px-3 py-2 text-xs cursor-pointer ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setSubmittedQuiz(true)}
                className="h-10 rounded-lg bg-emerald-800 px-5 text-sm font-semibold text-white cursor-pointer"
              >
                ফলাফল যাচাই করুন
              </button>
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setSubmittedQuiz(false);
                }}
                className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold cursor-pointer"
              >
                পুনরায় শুরু
              </button>
              {submittedQuiz && (
                <div className="text-sm font-bold text-emerald-900 tabular-nums">
                  প্রাপ্ত নম্বর: {toBnDigits(quizScore)} / {toBnDigits(portalState.mcqQuestions.length)}
                </div>
              )}
            </div>
          </div>
        )}

        {/* EVENTS CALENDAR */}
        {tab === 'events' && (
          <div className="p-4 sm:p-6 space-y-4">
            {canManage && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!evForm.title.trim()) return;
                  onUpdateEvents([{ ...evForm, id: `ev-${Date.now()}` }, ...portalState.events]);
                  setEvForm({ date: todayIso(), title: '', category: 'পরীক্ষা', description: '', publicVisible: true });
                  onNotify('নতুন ইভেন্ট যুক্ত হয়েছে।');
                }}
                className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm"
              >
                <input type="date" value={evForm.date} onChange={(e) => setEvForm({ ...evForm, date: e.target.value })} className="h-9.5 rounded-lg border border-slate-300 bg-white px-2.5" />
                <select value={evForm.category} onChange={(e) => setEvForm({ ...evForm, category: e.target.value as CampusEventItem['category'] })} className="h-9.5 rounded-lg border border-slate-300 bg-white px-2.5">
                  <option value="পরীক্ষা">পরীক্ষা</option>
                  <option value="ছুটি">ছুটি</option>
                  <option value="অভিভাবক সভা">অভিভাবক সভা</option>
                  <option value="মাহফিল">মাহফিল</option>
                  <option value="ভর্তি">ভর্তি</option>
                </select>
                <input placeholder="ইভেন্টের শিরোনাম *" value={evForm.title} onChange={(e) => setEvForm({ ...evForm, title: e.target.value })} className="h-9.5 rounded-lg border border-slate-300 bg-white px-3" />
                <input placeholder="বিবরণ" value={evForm.description} onChange={(e) => setEvForm({ ...evForm, description: e.target.value })} className="h-9.5 rounded-lg border border-slate-300 bg-white px-3" />
                <button type="submit" className="h-9.5 rounded-lg bg-emerald-800 text-xs font-semibold text-white cursor-pointer">
                  যোগ করুন
                </button>
              </form>
            )}
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
              {portalState.events.map((ev) => (
                <div key={ev.id} className="p-4 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-amber-800 tabular-nums">
                      {ev.category} · {formatDateBn(ev.date)} · {ev.publicVisible ? 'পাবলিকে দৃশ্যমান' : 'অভ্যন্তরীণ'}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{ev.title}</h3>
                    <p className="text-sm text-slate-600">{ev.description}</p>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onUpdateEvents(portalState.events.filter((x) => x.id !== ev.id))}
                      className="text-slate-400 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
