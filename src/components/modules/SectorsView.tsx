import { useState } from 'react';
import { PenLine, Plus, Trash2 } from 'lucide-react';
import { toBnDigits } from '../../utils/bengali';
import { PageHeader } from '../ui/PageHeader';

interface SectorsViewProps {
  incomeSectors: string[];
  expenseSectors: string[];
  constructionSectors: string[];
  canManage?: boolean;
  onAddGeneralSector: (dir: 'income' | 'expense', name: string) => void;
  onRenameGeneralSector: (dir: 'income' | 'expense', idx: number) => void;
  onDeleteGeneralSector: (dir: 'income' | 'expense', idx: number) => void;
  onAddConstructionSector: (name: string) => void;
  onRenameConstructionSector: (idx: number) => void;
  onDeleteConstructionSector: (idx: number) => void;
}

export function SectorsView({
  incomeSectors,
  expenseSectors,
  constructionSectors,
  canManage = true,
  onAddGeneralSector,
  onRenameGeneralSector,
  onDeleteGeneralSector,
  onAddConstructionSector,
  onRenameConstructionSector,
  onDeleteConstructionSector,
}: SectorsViewProps) {
  const [activeTab, setActiveTab] = useState<'income' | 'expense' | 'construction'>('income');
  const [newName, setNewName] = useState('');

  const list =
    activeTab === 'income'
      ? incomeSectors
      : activeTab === 'expense'
        ? expenseSectors
        : constructionSectors;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (activeTab === 'construction') {
      onAddConstructionSector(trimmed);
    } else {
      onAddGeneralSector(activeTab, trimmed);
    }
    setNewName('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={['হোম', 'তহবিল ও খাত', 'আয়-ব্যয়ের খাত']}
        title="আয় ও ব্যয়ের খাত ব্যবস্থাপনা"
        subtitle="নতুন খাত যুক্ত, নাম পরিবর্তন বা মুছে ফেলুন (নাম পরিবর্তন করলে পূর্বের সকল এন্ট্রিতেও স্বয়ংক্রিয়ভাবে আপডেট হবে)"
      />

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200 w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('income')}
          className={`h-9 rounded-lg px-4 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'income'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-700 hover:text-slate-950'
          }`}
        >
          আয়ের খাত ({toBnDigits(incomeSectors.length)})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('expense')}
          className={`h-9 rounded-lg px-4 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'expense'
              ? 'bg-blue-700 text-white shadow-xs'
              : 'text-slate-700 hover:text-slate-950'
          }`}
        >
          ব্যয়ের খাত ({toBnDigits(expenseSectors.length)})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('construction')}
          className={`h-9 rounded-lg px-4 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'construction'
              ? 'bg-amber-700 text-white shadow-xs'
              : 'text-slate-700 hover:text-slate-950'
          }`}
        >
          নির্মাণ খাত ({toBnDigits(constructionSectors.length)})
        </button>
      </div>

      {/* Add Form */}
      {canManage ? (
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={
              activeTab === 'income'
                ? 'নতুন আয়ের খাতের নাম লিখুন...'
                : activeTab === 'expense'
                  ? 'নতুন ব্যয়ের খাতের নাম লিখুন...'
                  : 'নতুন নির্মাণ খাতের নাম লিখুন...'
            }
            className="flex-1 h-10 rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>খাত যুক্ত করুন</span>
          </button>
        </form>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:text-sm text-slate-600">
          আপনার শুধুমাত্র খাত দেখার অনুমতি রয়েছে। খাত যুক্ত বা পরিবর্তনের জন্য অ্যাডমিনের সাথে যোগাযোগ করুন।
        </div>
      )}

      {/* Sectors List */}
      <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
        {list.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">কোনো খাত পাওয়া যায়নি।</div>
        ) : (
          list.map((name, idx) => (
            <div
              key={`${activeTab}-${name}`}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xs font-semibold text-slate-400 tabular-nums w-6">
                  {toBnDigits(idx + 1)}.
                </span>
                <span className="text-sm font-semibold text-slate-900 truncate">{name}</span>
              </div>
              {canManage && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      activeTab === 'construction'
                        ? onRenameConstructionSector(idx)
                        : onRenameGeneralSector(activeTab, idx)
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <PenLine className="h-3.5 w-3.5" />
                    <span>নাম পরিবর্তন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      activeTab === 'construction'
                        ? onDeleteConstructionSector(idx)
                        : onDeleteGeneralSector(activeTab, idx)
                    }
                    title="মুছে ফেলুন"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
