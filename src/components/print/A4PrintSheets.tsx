import { INSTITUTION } from '../../constants/institution';
import type { InstitutionSettings, PrintOptions, PrintSpec } from '../../types/accounting';
import {
  formatDateBn,
  formatTaka,
  formatTimeBn,
  numberToBengaliWords,
  toBnDigits,
} from '../../utils/bengali';

function chunkArray<T>(items: T[], size: number): T[][] {
  if (!items.length) return [[]];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function WatermarkLayer({ show, logoUrl }: { show: boolean; logoUrl?: string }) {
  if (!show) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden">
      <img
        src={logoUrl || INSTITUTION.logo}
        alt=""
        referrerPolicy="no-referrer"
        className="h-56 w-56 object-contain opacity-[0.04]"
      />
    </div>
  );
}

type SheetAccent = 'emerald' | 'amber' | 'rose' | 'blue';

function SheetHeader({
  title,
  subtitle,
  pageLabel,
  accent = 'emerald',
  showBismillah,
  settings,
}: {
  title: string;
  subtitle: string;
  pageLabel?: string;
  accent?: SheetAccent;
  showBismillah: boolean;
  settings?: InstitutionSettings;
}) {
  const borderColor =
    accent === 'amber'
      ? 'border-amber-800'
      : accent === 'rose'
        ? 'border-rose-800'
        : accent === 'blue'
          ? 'border-blue-800'
          : 'border-emerald-800';
  const titleColor =
    accent === 'amber'
      ? 'text-amber-950'
      : accent === 'rose'
        ? 'text-rose-950'
        : accent === 'blue'
          ? 'text-blue-950'
          : 'text-emerald-950';
  const badgeStyle =
    accent === 'amber'
      ? 'border-amber-300 bg-amber-50 text-amber-900'
      : accent === 'rose'
        ? 'border-rose-300 bg-rose-50 text-rose-900'
        : accent === 'blue'
          ? 'border-blue-300 bg-blue-50 text-blue-900'
          : 'border-emerald-300 bg-emerald-50 text-emerald-900';

  const instName = settings?.institutionName || INSTITUTION.name;
  const instAddr = settings?.address || INSTITUTION.address;
  const instMob = settings?.mobile || INSTITUTION.mobile;
  const instOff = settings?.office || INSTITUTION.office;

  return (
    <header className="relative z-10 mb-4">
      {showBismillah && (
        <div className="bismillah-line text-center text-[13pt] font-semibold text-emerald-900 mb-1">
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </div>
      )}
      <div className={`border-b-4 border-double ${borderColor} pb-2.5`}>
        <div className="flex items-center justify-center gap-3.5">
          <img
            src={settings?.logoUrl || INSTITUTION.logo}
            alt="মাদ্রাসার লোগো"
            referrerPolicy="no-referrer"
            className="h-14 w-14 shrink-0 object-contain"
          />
          <div className="text-center">
            <h1 className={`text-[16pt] font-bold leading-snug ${titleColor}`}>{instName}</h1>
            <p className="mt-0.5 text-[11pt] text-slate-700 leading-snug">{instAddr}</p>
            <p className="text-[11pt] text-slate-600 tabular-nums leading-snug">
              মোবাইল: {instMob} | অফিস: {instOff}
            </p>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-4 border-b border-slate-300 pb-2.5">
        <div className="min-w-0">
          <div
            className={`inline-block rounded border px-3 py-1 text-[12pt] font-bold leading-tight ${badgeStyle}`}
          >
            {title}
          </div>
          <div className="mt-1.5 text-[11pt] text-slate-700 leading-snug">{subtitle}</div>
        </div>
        <div className="text-right text-[11pt] text-slate-700 tabular-nums leading-snug shrink-0">
          <div>তারিখ: {formatDateBn(new Date().toISOString().slice(0, 10))}</div>
          <div>সময়: {formatTimeBn(new Date())}</div>
          {pageLabel && <div className="font-bold text-slate-900">{pageLabel}</div>}
        </div>
      </div>
    </header>
  );
}

function SignaturesBlock({ count }: { count: 2 | 3 }) {
  const labels =
    count === 3
      ? ['হিসাব রক্ষক', 'কোষাধ্যক্ষ / সম্পাদক', 'মুহতামিম / কর্তৃপক্ষ']
      : ['হিসাব রক্ষক', 'মুহতামিম / কর্তৃপক্ষ'];
  return (
    <div
      className={`relative z-10 mt-auto pt-12 grid gap-10 text-center text-[11pt] text-slate-800 ${
        count === 3 ? 'grid-cols-3' : 'grid-cols-2'
      }`}
    >
      {labels.map((label) => (
        <div key={label} className="border-t border-slate-700 pt-2 font-semibold">
          {label}
        </div>
      ))}
    </div>
  );
}

function SheetFooter({
  pageNo,
  totalPages,
  label,
}: {
  pageNo: number;
  totalPages: number;
  label: string;
}) {
  return (
    <footer className="relative z-10 mt-3 flex items-center justify-between border-t border-slate-300 pt-2 text-[11pt] text-slate-600">
      <span>{label}</span>
      <span className="tabular-nums font-medium">
        পৃষ্ঠা {toBnDigits(pageNo)} / {toBnDigits(totalPages)}
      </span>
    </footer>
  );
}

interface A4PrintSheetsProps {
  spec: PrintSpec;
  options: PrintOptions;
  settings?: InstitutionSettings;
}

export function A4PrintSheets({ spec, options, settings }: A4PrintSheetsProps) {
  if (spec.kind === 'general-detailed') {
    const rowsPerPage = 12;
    const pages = chunkArray(spec.rows, rowsPerPage);
    const balance = spec.totalIncome - spec.totalExpense;
    return (
      <>
        {pages.map((pageRows, pageIdx) => {
          const pageIncome = pageRows
            .filter((r) => r.type === 'income')
            .reduce((s, r) => s + r.amount, 0);
          const pageExpense = pageRows
            .filter((r) => r.type === 'expense')
            .reduce((s, r) => s + r.amount, 0);
          const isLast = pageIdx === pages.length - 1;
          const baseIdx = pageIdx * rowsPerPage;

          return (
            <section key={pageIdx} className="a4-sheet">
              <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
              <SheetHeader
                title={spec.title}
                subtitle={`${spec.subtitle} · মোট রেকর্ড: ${toBnDigits(spec.rows.length)} টি`}
                pageLabel={`পৃষ্ঠা ${toBnDigits(pageIdx + 1)} / ${toBnDigits(pages.length)}`}
                accent={spec.category === 'expense' ? 'rose' : 'emerald'}
                showBismillah={options.showBismillah}
                settings={settings}
              />

              <div className="relative z-10 flex-1">
                {spec.category === 'both' && (
                  <table className="a4-table">
                    <thead>
                      <tr>
                        <th className="w-[88px] text-center">তারিখ</th>
                        <th className="w-[46px] text-center">ধরন</th>
                        <th className="w-[58px] text-center">বই/রশিদ</th>
                        <th className="w-[112px] text-left">খাত</th>
                        <th className="text-left">বিবরণ / দাতা / গ্রহীতা</th>
                        <th className="w-[88px] text-right">আয়</th>
                        <th className="w-[88px] text-right">ব্যয়</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-600">
                            এই ফিল্টারে কোনো লেনদেন পাওয়া যায়নি।
                          </td>
                        </tr>
                      ) : (
                        pageRows.map((row, rIdx) => (
                          <tr key={baseIdx + rIdx}>
                            <td className="text-center tabular-nums whitespace-nowrap">
                              {formatDateBn(row.date)}
                            </td>
                            <td
                              className={`text-center font-bold whitespace-nowrap ${
                                row.type === 'income' ? 'text-emerald-800' : 'text-rose-700'
                              }`}
                            >
                              {row.type === 'income' ? 'আয়' : 'ব্যয়'}
                            </td>
                            <td className="text-center tabular-nums text-slate-700">
                              {row.bookNo || row.receiptRange
                                ? `${toBnDigits(row.bookNo || '—')}/${toBnDigits(row.receiptRange || '—')}`
                                : '—'}
                            </td>
                            <td className="font-semibold text-slate-900">{row.sector}</td>
                            <td className="text-slate-700">{row.details}</td>
                            <td className="text-right font-semibold text-emerald-800 tabular-nums whitespace-nowrap">
                              {row.type === 'income' ? formatTaka(row.amount) : '—'}
                            </td>
                            <td className="text-right font-semibold text-rose-700 tabular-nums whitespace-nowrap">
                              {row.type === 'expense' ? formatTaka(row.amount) : '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {pageRows.length > 0 && (
                      <tfoot>
                        {pages.length > 1 && (
                          <tr>
                            <td colSpan={5} className="text-right">
                              পৃষ্ঠার যোগফল
                            </td>
                            <td className="text-right text-emerald-900 tabular-nums whitespace-nowrap">
                              {formatTaka(pageIncome)}
                            </td>
                            <td className="text-right text-rose-800 tabular-nums whitespace-nowrap">
                              {formatTaka(pageExpense)}
                            </td>
                          </tr>
                        )}
                        {isLast && (
                          <tr>
                            <td colSpan={5} className="text-right">
                              সর্বমোট যোগফল
                            </td>
                            <td className="text-right text-emerald-900 tabular-nums whitespace-nowrap">
                              {formatTaka(spec.totalIncome)}
                            </td>
                            <td className="text-right text-rose-800 tabular-nums whitespace-nowrap">
                              {formatTaka(spec.totalExpense)}
                            </td>
                          </tr>
                        )}
                      </tfoot>
                    )}
                  </table>
                )}

                {spec.category === 'income' && (
                  <table className="a4-table">
                    <thead>
                      <tr>
                        <th className="w-[92px] text-center">তারিখ</th>
                        <th className="w-[62px] text-center">বই নং</th>
                        <th className="w-[82px] text-center">রশিদ নং</th>
                        <th className="w-[125px] text-left">আয়ের খাত</th>
                        <th className="text-left">দাতা / উৎস</th>
                        <th className="w-[105px] text-right">পরিমাণ (৳)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-600">
                            কোনো আয়ের রেকর্ড পাওয়া যায়নি।
                          </td>
                        </tr>
                      ) : (
                        pageRows.map((row, rIdx) => (
                          <tr key={baseIdx + rIdx}>
                            <td className="text-center tabular-nums whitespace-nowrap">
                              {formatDateBn(row.date)}
                            </td>
                            <td className="text-center tabular-nums">
                              {toBnDigits(row.bookNo || '—')}
                            </td>
                            <td className="text-center tabular-nums">
                              {toBnDigits(row.receiptRange || '—')}
                            </td>
                            <td className="font-semibold text-slate-900">{row.sector}</td>
                            <td className="text-slate-700">{row.details}</td>
                            <td className="text-right font-bold text-emerald-800 tabular-nums whitespace-nowrap">
                              {formatTaka(row.amount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {pageRows.length > 0 && isLast && (
                      <tfoot>
                        <tr>
                          <td colSpan={5} className="text-right">
                            সর্বমোট আয়
                          </td>
                          <td className="text-right text-emerald-900 tabular-nums whitespace-nowrap">
                            {formatTaka(spec.totalIncome)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                )}

                {spec.category === 'expense' && (
                  <table className="a4-table a4-table-rose">
                    <thead>
                      <tr>
                        <th className="w-[92px] text-center">তারিখ</th>
                        <th className="w-[130px] text-left">ব্যয়ের খাত</th>
                        <th className="w-[125px] text-left">গ্রহীতা</th>
                        <th className="text-left">বিবরণ / নোট</th>
                        <th className="w-[105px] text-right">পরিমাণ (৳)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-600">
                            কোনো ব্যয়ের রেকর্ড পাওয়া যায়নি।
                          </td>
                        </tr>
                      ) : (
                        pageRows.map((row, rIdx) => (
                          <tr key={baseIdx + rIdx}>
                            <td className="text-center tabular-nums whitespace-nowrap">
                              {formatDateBn(row.date)}
                            </td>
                            <td className="font-semibold text-slate-900">{row.sector}</td>
                            <td className="text-slate-800">{row.receiver || row.details}</td>
                            <td className="text-slate-700">{row.note || '—'}</td>
                            <td className="text-right font-bold text-rose-700 tabular-nums whitespace-nowrap">
                              {formatTaka(row.amount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {pageRows.length > 0 && isLast && (
                      <tfoot>
                        <tr>
                          <td colSpan={4} className="text-right">
                            সর্বমোট ব্যয়
                          </td>
                          <td className="text-right text-rose-800 tabular-nums whitespace-nowrap">
                            {formatTaka(spec.totalExpense)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                )}

                {isLast && (
                  <div className="mt-4 rounded-lg border border-slate-300 bg-slate-50 p-3.5">
                    <div
                      className={`grid gap-3 text-center ${
                        spec.category === 'both' ? 'grid-cols-3' : 'grid-cols-2'
                      }`}
                    >
                      {spec.category !== 'expense' && (
                        <div className="rounded border border-emerald-300 bg-white px-3 py-2.5">
                          <div className="text-[11pt] text-slate-600">সর্বমোট আয়</div>
                          <div className="mt-0.5 text-[13.5pt] font-bold text-emerald-800 tabular-nums">
                            {formatTaka(spec.totalIncome)}
                          </div>
                        </div>
                      )}
                      {spec.category !== 'income' && (
                        <div className="rounded border border-rose-300 bg-white px-3 py-2.5">
                          <div className="text-[11pt] text-slate-600">সর্বমোট ব্যয়</div>
                          <div className="mt-0.5 text-[13.5pt] font-bold text-rose-700 tabular-nums">
                            {formatTaka(spec.totalExpense)}
                          </div>
                        </div>
                      )}
                      {spec.category === 'both' && (
                        <div className="rounded border border-slate-400 bg-white px-3 py-2.5">
                          <div className="text-[11pt] text-slate-600">অবশিষ্ট তহবিল</div>
                          <div className="mt-0.5 text-[13.5pt] font-bold text-slate-950 tabular-nums">
                            {formatTaka(balance)}
                          </div>
                        </div>
                      )}
                      {spec.category !== 'both' && (
                        <div className="rounded border border-slate-400 bg-white px-3 py-2.5">
                          <div className="text-[11pt] text-slate-600">মোট রেকর্ড</div>
                          <div className="mt-0.5 text-[13.5pt] font-bold text-slate-950 tabular-nums">
                            {toBnDigits(spec.rows.length)} টি
                          </div>
                        </div>
                      )}
                    </div>
                    {options.showWords && (
                      <div className="mt-2.5 text-[11pt] text-slate-800 leading-relaxed">
                        <span className="font-bold text-slate-950">কথায়:</span>{' '}
                        {numberToBengaliWords(
                          spec.category === 'income'
                            ? spec.totalIncome
                            : spec.category === 'expense'
                              ? spec.totalExpense
                              : balance,
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {isLast && <SignaturesBlock count={options.signatureCount} />}
              <SheetFooter
                pageNo={pageIdx + 1}
                totalPages={pages.length}
                label={
                  spec.category === 'expense'
                    ? 'মাদ্রাসা ব্যয়ের হিসাব বিবরণী'
                    : spec.category === 'income'
                      ? 'মাদ্রাসা আয়ের হিসাব বিবরণী'
                      : 'মাদ্রাসা হিসাব বিবরণী'
                }
              />
            </section>
          );
        })}
      </>
    );
  }

  if (spec.kind === 'general-annual') {
    const annCat = spec.category || 'both';
    const net = spec.totalIncome - spec.totalExpense;
    const annualSubtitle =
      spec.subtitle ||
      `শিক্ষাবর্ষ / সন: ${toBnDigits(spec.year)} · ${
        annCat === 'expense'
          ? '১২ মাসের ব্যয়ের বিবরণী'
          : annCat === 'income'
            ? '১২ মাসের আয়ের বিবরণী'
            : '১২ মাসের সমন্বিত আয়-ব্যয় বিবরণী'
      }`;
    return (
      <section className="a4-sheet">
        <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
        <SheetHeader
          title={spec.title}
          subtitle={annualSubtitle}
          pageLabel="পৃষ্ঠা ১ / ১"
          accent={annCat === 'expense' ? 'rose' : 'emerald'}
          showBismillah={options.showBismillah}
          settings={settings}
        />
        <div className="relative z-10 flex-1">
          <table className={`a4-table ${annCat === 'expense' ? 'a4-table-rose' : ''}`}>
            <thead>
              <tr>
                <th className="w-[52px] text-center">ক্রম</th>
                <th className="text-left">মাসের নাম</th>
                {annCat !== 'expense' && (
                  <th className="w-[140px] text-right">মোট আয় (৳)</th>
                )}
                {annCat !== 'income' && (
                  <th className="w-[140px] text-right">মোট ব্যয় (৳)</th>
                )}
                {annCat === 'both' && (
                  <th className="w-[135px] text-right">অবশিষ্ট / স্থিতি (৳)</th>
                )}
              </tr>
            </thead>
            <tbody>
              {spec.months.map((m, idx) => {
                const diff = m.income - m.expense;
                return (
                  <tr key={m.monthIndex}>
                    <td className="text-center tabular-nums">{toBnDigits(idx + 1)}</td>
                    <td className="font-semibold text-slate-900">
                      {m.monthName} {toBnDigits(spec.year)}
                    </td>
                    {annCat !== 'expense' && (
                      <td className="text-right font-semibold text-emerald-800 tabular-nums whitespace-nowrap">
                        {formatTaka(m.income)}
                      </td>
                    )}
                    {annCat !== 'income' && (
                      <td className="text-right font-semibold text-rose-700 tabular-nums whitespace-nowrap">
                        {formatTaka(m.expense)}
                      </td>
                    )}
                    {annCat === 'both' && (
                      <td className="text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatTaka(diff)}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className="text-right">
                  {annCat === 'expense'
                    ? 'বার্ষিক সর্বমোট ব্যয়'
                    : annCat === 'income'
                      ? 'বার্ষিক সর্বমোট আয়'
                      : 'বার্ষিক সর্বমোট'}
                </td>
                {annCat !== 'expense' && (
                  <td className="text-right text-emerald-900 tabular-nums whitespace-nowrap">
                    {formatTaka(spec.totalIncome)}
                  </td>
                )}
                {annCat !== 'income' && (
                  <td className="text-right text-rose-800 tabular-nums whitespace-nowrap">
                    {formatTaka(spec.totalExpense)}
                  </td>
                )}
                {annCat === 'both' && (
                  <td className="text-right text-slate-950 tabular-nums whitespace-nowrap">
                    {formatTaka(net)}
                  </td>
                )}
              </tr>
            </tfoot>
          </table>

          {options.showWords && (
            <div className="mt-4 rounded-lg border border-slate-300 bg-slate-50 px-4 py-3 text-[11pt] text-slate-800 leading-relaxed">
              <span className="font-bold text-slate-950">
                {annCat === 'expense'
                  ? 'বার্ষিক মোট ব্যয় (কথায়):'
                  : annCat === 'income'
                    ? 'বার্ষিক মোট আয় (কথায়):'
                    : 'বার্ষিক নিট স্থিতি (কথায়):'}
              </span>{' '}
              {numberToBengaliWords(
                annCat === 'expense'
                  ? spec.totalExpense
                  : annCat === 'income'
                    ? spec.totalIncome
                    : net,
              )}
            </div>
          )}
        </div>
        <SignaturesBlock count={options.signatureCount} />
        <SheetFooter
          pageNo={1}
          totalPages={1}
          label={
            annCat === 'expense'
              ? 'বার্ষিক ব্যয়ের সারসংক্ষেপ'
              : annCat === 'income'
                ? 'বার্ষিক আয়ের সারসংক্ষেপ'
                : 'বার্ষিক সমন্বিত আয়-ব্যয় সারসংক্ষেপ'
          }
        />
      </section>
    );
  }

  if (spec.kind === 'general-sector-single') {
    const isIncome = spec.direction === 'income';
    return (
      <section className="a4-sheet">
        <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
        <SheetHeader
          title={spec.title}
          subtitle={`${spec.subtitle} · সক্রিয় খাত: ${toBnDigits(spec.rows.length)} টি`}
          pageLabel="পৃষ্ঠা ১ / ১"
          accent={isIncome ? 'emerald' : 'rose'}
          showBismillah={options.showBismillah}
          settings={settings}
        />
        <div className="relative z-10 flex-1">
          <table className={`a4-table ${isIncome ? '' : 'a4-table-rose'}`}>
            <thead>
              <tr>
                <th className="w-[52px] text-center">ক্রম</th>
                <th className="text-left">খাতের নাম</th>
                <th className="w-[84px] text-center">এন্ট্রি</th>
                <th className="w-[84px] text-center">অংশ (%)</th>
                <th className="w-[140px] text-right">
                  {isIncome ? 'মোট আয় (৳)' : 'মোট ব্যয় (৳)'}
                </th>
              </tr>
            </thead>
            <tbody>
              {spec.rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-600">
                    কোনো খাতের হিসাব পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                spec.rows.map((r, idx) => (
                  <tr key={r.sector}>
                    <td className="text-center tabular-nums">{toBnDigits(idx + 1)}</td>
                    <td className="font-semibold text-slate-900">{r.sector}</td>
                    <td className="text-center tabular-nums">{toBnDigits(r.count)} টি</td>
                    <td className="text-center tabular-nums">{toBnDigits(r.share.toFixed(1))}%</td>
                    <td
                      className={`text-right font-bold tabular-nums whitespace-nowrap ${
                        isIncome ? 'text-emerald-800' : 'text-rose-700'
                      }`}
                    >
                      {formatTaka(r.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4} className="text-right">
                  {isIncome ? 'খাতভিত্তিক সর্বমোট আয়' : 'খাতভিত্তিক সর্বমোট ব্যয়'}
                </td>
                <td
                  className={`text-right tabular-nums whitespace-nowrap ${
                    isIncome ? 'text-emerald-900' : 'text-rose-800'
                  }`}
                >
                  {formatTaka(spec.total)}
                </td>
              </tr>
            </tfoot>
          </table>

          {options.showWords && (
            <div className="mt-4 rounded-lg border border-slate-300 bg-slate-50 px-4 py-3 text-[11pt] text-slate-800 leading-relaxed">
              <span className="font-bold text-slate-950">মোট (কথায়):</span>{' '}
              {numberToBengaliWords(spec.total)}
            </div>
          )}
        </div>
        <SignaturesBlock count={options.signatureCount} />
        <SheetFooter
          pageNo={1}
          totalPages={1}
          label={isIncome ? 'খাতভিত্তিক আয় সারসংক্ষেপ' : 'খাতভিত্তিক ব্যয় সারসংক্ষেপ'}
        />
      </section>
    );
  }

  if (spec.kind === 'general-sector-combined' || spec.kind === 'construction-sector-combined') {
    const isConstruction = spec.kind === 'construction-sector-combined';
    const combCat = isConstruction ? spec.category || 'both' : 'both';
    const net = spec.totalIncome - spec.totalExpense;
    return (
      <section className="a4-sheet">
        <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
        <SheetHeader
          title={spec.title}
          subtitle={`${spec.subtitle} · মোট খাত: ${toBnDigits(spec.rows.length)} টি`}
          pageLabel="পৃষ্ঠা ১ / ১"
          accent={
            combCat === 'expense'
              ? 'rose'
              : combCat === 'income'
                ? 'emerald'
                : isConstruction
                  ? 'amber'
                  : 'emerald'
          }
          showBismillah={options.showBismillah}
          settings={settings}
        />
        <div className="relative z-10 flex-1">
          <table
            className={`a4-table ${
              combCat === 'expense'
                ? 'a4-table-rose'
                : combCat === 'income'
                  ? ''
                  : isConstruction
                    ? 'a4-table-amber'
                    : ''
            }`}
          >
            <thead>
              <tr>
                <th className="w-[50px] text-center">ক্রম</th>
                <th className="text-left">খাতের নাম</th>
                <th className="w-[74px] text-center">এন্ট্রি</th>
                {combCat !== 'expense' && (
                  <th className="w-[125px] text-right">মোট আয় (৳)</th>
                )}
                {combCat !== 'income' && (
                  <th className="w-[125px] text-right">মোট ব্যয় (৳)</th>
                )}
                {combCat === 'both' && (
                  <th className="w-[120px] text-right">অবশিষ্ট (৳)</th>
                )}
              </tr>
            </thead>
            <tbody>
              {spec.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={combCat === 'both' ? 6 : 4}
                    className="py-8 text-center text-slate-600"
                  >
                    কোনো খাতের হিসাব পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                spec.rows.map((r, idx) => (
                  <tr key={r.sector}>
                    <td className="text-center tabular-nums">{toBnDigits(idx + 1)}</td>
                    <td className="font-semibold text-slate-900">{r.sector}</td>
                    <td className="text-center tabular-nums">{toBnDigits(r.count)} টি</td>
                    {combCat !== 'expense' && (
                      <td className="text-right font-semibold text-emerald-800 tabular-nums whitespace-nowrap">
                        {formatTaka(r.income)}
                      </td>
                    )}
                    {combCat !== 'income' && (
                      <td className="text-right font-semibold text-rose-700 tabular-nums whitespace-nowrap">
                        {formatTaka(r.expense)}
                      </td>
                    )}
                    {combCat === 'both' && (
                      <td className="text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatTaka(r.income - r.expense)}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} className="text-right">
                  {combCat === 'expense'
                    ? 'সর্বমোট ব্যয়'
                    : combCat === 'income'
                      ? 'সর্বমোট আয়'
                      : 'সর্বমোট'}
                </td>
                {combCat !== 'expense' && (
                  <td className="text-right text-emerald-900 tabular-nums whitespace-nowrap">
                    {formatTaka(spec.totalIncome)}
                  </td>
                )}
                {combCat !== 'income' && (
                  <td className="text-right text-rose-800 tabular-nums whitespace-nowrap">
                    {formatTaka(spec.totalExpense)}
                  </td>
                )}
                {combCat === 'both' && (
                  <td className="text-right text-slate-950 tabular-nums whitespace-nowrap">
                    {formatTaka(net)}
                  </td>
                )}
              </tr>
            </tfoot>
          </table>

          {options.showWords && (
            <div className="mt-4 rounded-lg border border-slate-300 bg-slate-50 px-4 py-3 text-[11pt] text-slate-800 leading-relaxed">
              <span className="font-bold text-slate-950">
                {combCat === 'expense'
                  ? 'সর্বমোট ব্যয় (কথায়):'
                  : combCat === 'income'
                    ? 'সর্বমোট আয় (কথায়):'
                    : 'সর্বমোট অবশিষ্ট (কথায়):'}
              </span>{' '}
              {numberToBengaliWords(
                combCat === 'expense'
                  ? spec.totalExpense
                  : combCat === 'income'
                    ? spec.totalIncome
                    : net,
              )}
            </div>
          )}
        </div>
        <SignaturesBlock count={options.signatureCount} />
        <SheetFooter
          pageNo={1}
          totalPages={1}
          label={
            isConstruction
              ? combCat === 'expense'
                ? 'নির্মাণ খাতভিত্তিক ব্যয়ের বিবরণী'
                : combCat === 'income'
                  ? 'নির্মাণ খাতভিত্তিক আয়ের বিবরণী'
                  : 'নির্মাণ খাতভিত্তিক সমন্বিত বিবরণী'
              : 'খাতভিত্তিক সমন্বিত আয়-ব্যয় বিবরণী'
          }
        />
      </section>
    );
  }

  if (spec.kind === 'construction-detailed') {
    const rowsPerPage = 12;
    const pages = chunkArray(spec.rows, rowsPerPage);
    const conCategory = spec.category || 'both';
    const balance = spec.totalIncome - spec.totalExpense;
    return (
      <>
        {pages.map((pageRows, pageIdx) => {
          const isLast = pageIdx === pages.length - 1;
          const baseIdx = pageIdx * rowsPerPage;
          return (
            <section key={pageIdx} className="a4-sheet">
              <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
              <SheetHeader
                title={spec.title}
                subtitle={`${spec.subtitle} · নির্মাণ তহবিল (পৃথক হিসাব) · মোট রেকর্ড: ${toBnDigits(spec.rows.length)} টি`}
                pageLabel={`পৃষ্ঠা ${toBnDigits(pageIdx + 1)} / ${toBnDigits(pages.length)}`}
                accent={conCategory === 'expense' ? 'rose' : conCategory === 'income' ? 'emerald' : 'amber'}
                showBismillah={options.showBismillah}
                settings={settings}
              />
              <div className="relative z-10 flex-1">
                <table
                  className={`a4-table ${
                    conCategory === 'expense'
                      ? 'a4-table-rose'
                      : conCategory === 'income'
                        ? ''
                        : 'a4-table-amber'
                  }`}
                >
                  <thead>
                    <tr>
                      <th className="w-[90px] text-center">তারিখ</th>
                      {conCategory === 'both' && (
                        <th className="w-[48px] text-center">ধরন</th>
                      )}
                      <th className="w-[115px] text-left">নির্মাণ খাত</th>
                      <th className="w-[120px] text-left">
                        {conCategory === 'income' ? 'দাতা / উৎস' : 'ব্যক্তি / ঠিকাদার'}
                      </th>
                      <th className="text-left">বিবরণ</th>
                      <th className="w-[100px] text-right">
                        {conCategory === 'expense'
                          ? 'ব্যয় (৳)'
                          : conCategory === 'income'
                            ? 'আয় (৳)'
                            : 'পরিমাণ (৳)'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={conCategory === 'both' ? 6 : 5}
                          className="py-8 text-center text-slate-600"
                        >
                          {conCategory === 'expense'
                            ? 'নির্মাণ তহবিলের কোনো ব্যয়ের এন্ট্রি পাওয়া যায়নি।'
                            : conCategory === 'income'
                              ? 'নির্মাণ তহবিলের কোনো আয়ের এন্ট্রি পাওয়া যায়নি।'
                              : 'নির্মাণ তহবিলের কোনো এন্ট্রি পাওয়া যায়নি।'}
                        </td>
                      </tr>
                    ) : (
                      pageRows.map((row, idx) => (
                        <tr key={baseIdx + idx}>
                          <td className="text-center tabular-nums whitespace-nowrap">
                            {formatDateBn(row.date)}
                          </td>
                          {conCategory === 'both' && (
                            <td
                              className={`text-center font-bold whitespace-nowrap ${
                                row.type === 'income' ? 'text-emerald-800' : 'text-rose-700'
                              }`}
                            >
                              {row.type === 'income' ? 'আয়' : 'ব্যয়'}
                            </td>
                          )}
                          <td className="font-semibold text-slate-900">{row.sector}</td>
                          <td className="text-slate-800">{row.person}</td>
                          <td className="text-slate-700">{row.note}</td>
                          <td
                            className={`text-right font-bold tabular-nums whitespace-nowrap ${
                              row.type === 'income' ? 'text-emerald-800' : 'text-rose-700'
                            }`}
                          >
                            {formatTaka(row.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {pageRows.length > 0 && isLast && conCategory !== 'both' && (
                    <tfoot>
                      <tr>
                        <td colSpan={4} className="text-right">
                          {conCategory === 'expense' ? 'সর্বমোট নির্মাণ ব্যয়' : 'সর্বমোট নির্মাণ আয়'}
                        </td>
                        <td
                          className={`text-right tabular-nums whitespace-nowrap ${
                            conCategory === 'expense' ? 'text-rose-800' : 'text-emerald-900'
                          }`}
                        >
                          {formatTaka(
                            conCategory === 'expense' ? spec.totalExpense : spec.totalIncome,
                          )}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>

                {isLast && (
                  <div
                    className={`mt-4 rounded-lg border p-3.5 ${
                      conCategory === 'expense'
                        ? 'border-rose-300 bg-rose-50/40'
                        : conCategory === 'income'
                          ? 'border-emerald-300 bg-emerald-50/40'
                          : 'border-amber-300 bg-amber-50/40'
                    }`}
                  >
                    <div
                      className={`grid gap-3 text-center ${
                        conCategory === 'both' ? 'grid-cols-3' : 'grid-cols-2'
                      }`}
                    >
                      {conCategory !== 'expense' && (
                        <div className="rounded border border-emerald-300 bg-white px-3 py-2.5">
                          <div className="text-[11pt] text-slate-600">মোট নির্মাণ আয়</div>
                          <div className="mt-0.5 text-[13.5pt] font-bold text-emerald-800 tabular-nums">
                            {formatTaka(spec.totalIncome)}
                          </div>
                        </div>
                      )}
                      {conCategory !== 'income' && (
                        <div className="rounded border border-rose-300 bg-white px-3 py-2.5">
                          <div className="text-[11pt] text-slate-600">মোট নির্মাণ ব্যয়</div>
                          <div className="mt-0.5 text-[13.5pt] font-bold text-rose-700 tabular-nums">
                            {formatTaka(spec.totalExpense)}
                          </div>
                        </div>
                      )}
                      {conCategory === 'both' ? (
                        <div className="rounded border border-amber-400 bg-white px-3 py-2.5">
                          <div className="text-[11pt] text-slate-600">নির্মাণ অবশিষ্ট</div>
                          <div className="mt-0.5 text-[13.5pt] font-bold text-slate-950 tabular-nums">
                            {formatTaka(balance)}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded border border-slate-400 bg-white px-3 py-2.5">
                          <div className="text-[11pt] text-slate-600">মোট রেকর্ড</div>
                          <div className="mt-0.5 text-[13.5pt] font-bold text-slate-950 tabular-nums">
                            {toBnDigits(spec.rows.length)} টি
                          </div>
                        </div>
                      )}
                    </div>
                    {options.showWords && (
                      <div className="mt-2.5 text-[11pt] text-slate-800 leading-relaxed">
                        <span className="font-bold text-slate-950">
                          {conCategory === 'both' ? 'অবশিষ্ট (কথায়):' : 'কথায়:'}
                        </span>{' '}
                        {numberToBengaliWords(
                          conCategory === 'expense'
                            ? spec.totalExpense
                            : conCategory === 'income'
                              ? spec.totalIncome
                              : balance,
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {isLast && <SignaturesBlock count={options.signatureCount} />}
              <SheetFooter
                pageNo={pageIdx + 1}
                totalPages={pages.length}
                label={
                  conCategory === 'expense'
                    ? 'নির্মাণ তহবিল ব্যয়ের বিবরণী'
                    : conCategory === 'income'
                      ? 'নির্মাণ তহবিল আয়ের বিবরণী'
                      : 'নির্মাণ তহবিল হিসাব বিবরণী'
                }
              />
            </section>
          );
        })}
      </>
    );
  }

  if (spec.kind === 'general-voucher') {
    const isIncome = spec.voucherType === 'income';
    const frameBorder = isIncome ? 'border-emerald-800/40' : 'border-rose-800/40';
    return (
      <section className="a4-sheet">
        <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
        <SheetHeader
          title={isIncome ? 'সাধারণ তহবিল আয় রশিদ' : 'সাধারণ তহবিল ব্যয় ভাউচার'}
          subtitle={`রশিদ/ভাউচার নং: ${toBnDigits(spec.voucherNo)} · ধরন: ${
            isIncome ? 'আয় রশিদ' : 'ব্যয় ভাউচার'
          }`}
          accent={isIncome ? 'emerald' : 'rose'}
          showBismillah={options.showBismillah}
          settings={settings}
        />

        <div className={`relative z-10 mt-4 rounded-xl border-2 ${frameBorder} bg-white p-7`}>
          <div className="flex items-start justify-between gap-4 border-b border-slate-300 pb-4">
            <div>
              <div className="text-[11pt] font-semibold text-slate-600">দলিলাদি / ভাউচারের ধরন</div>
              <div
                className={`mt-1 text-[16pt] font-bold leading-snug ${
                  isIncome ? 'text-emerald-900' : 'text-rose-800'
                }`}
              >
                {isIncome
                  ? 'আয় গ্রহণ রশিদ (ক্যাশ রিসিপ্ট)'
                  : 'ব্যয় পরিশোধ ভাউচার (পেমেন্ট ভাউচার)'}
              </div>
            </div>
            <div className="text-right tabular-nums shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2">
              <div className="text-[11pt] text-slate-600">রেফারেন্স নং</div>
              <div className="text-[14pt] font-bold text-slate-950">
                #{toBnDigits(spec.voucherNo)}
              </div>
            </div>
          </div>

          {/* Crisp Structured Voucher Table (zero cramped boxes) */}
          <table className="mt-5 w-full border-collapse text-[11.5pt]">
            <tbody>
              <tr>
                <td className="w-[34%] border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-semibold text-slate-700">
                  তারিখ
                </td>
                <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-950 tabular-nums">
                  {formatDateBn(spec.date)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-semibold text-slate-700">
                  হিসাবের খাত
                </td>
                <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-950">
                  {spec.sector}
                </td>
              </tr>
              {isIncome && (spec.bookNo || spec.receiptRange) && (
                <tr>
                  <td className="border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-semibold text-slate-700">
                    রশিদ বই ও নম্বর রেঞ্জ
                  </td>
                  <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-950 tabular-nums">
                    বই নং: {toBnDigits(spec.bookNo || '—')} &nbsp;|&nbsp; রশিদ নং:{' '}
                    {toBnDigits(spec.receiptRange || '—')}
                  </td>
                </tr>
              )}
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-semibold text-slate-700">
                  {isIncome ? 'দাতা / উৎস' : 'গ্রহীতা / প্রাপকের নাম'}
                </td>
                <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-950">
                  {spec.person || '—'}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 bg-slate-50 px-3.5 py-3 font-semibold text-slate-700 align-top">
                  বিস্তারিত বিবরণ / মন্তব্য
                </td>
                <td className="border border-slate-300 px-3.5 py-3 text-slate-900 leading-relaxed min-h-[70px]">
                  {spec.note || '—'}
                </td>
              </tr>
            </tbody>
          </table>

          <div
            className={`mt-6 rounded-lg border-2 ${
              isIncome ? 'border-emerald-300 bg-emerald-50/50' : 'border-rose-300 bg-rose-50/50'
            } px-5 py-4 flex flex-wrap items-center justify-between gap-4`}
          >
            {options.showWords ? (
              <div className="min-w-0 flex-1">
                <div className="text-[11pt] font-semibold text-slate-600">কথায়</div>
                <div className="mt-0.5 text-[12pt] font-bold text-slate-950 leading-snug">
                  {numberToBengaliWords(spec.amount)}
                </div>
              </div>
            ) : (
              <div />
            )}
            <div className="text-right shrink-0">
              <div className="text-[11pt] font-semibold text-slate-600">মোট টাকার পরিমাণ</div>
              <div
                className={`mt-0.5 text-[20pt] font-bold tabular-nums leading-tight ${
                  isIncome ? 'text-emerald-900' : 'text-rose-800'
                }`}
              >
                {formatTaka(spec.amount)}
              </div>
            </div>
          </div>

          <div className="mt-20 grid grid-cols-3 gap-10 text-center text-[11pt] text-slate-800">
            <div className="border-t border-slate-700 pt-2 font-semibold">
              {isIncome ? 'দাতা / জমাদানকারী' : 'গ্রহণকারীর স্বাক্ষর'}
            </div>
            <div className="border-t border-slate-700 pt-2 font-semibold">হিসাব রক্ষক</div>
            <div className="border-t border-slate-700 pt-2 font-semibold">মুহতামিম / কর্তৃপক্ষ</div>
          </div>
        </div>

        <div className="mt-auto">
          <SheetFooter pageNo={1} totalPages={1} label="মাদ্রাসা সাধারণ তহবিল অফিসিয়াল রশিদ ও ভাউচার" />
        </div>
      </section>
    );
  }

  // construction-voucher
  const { record, voucherNo } = spec;
  const isIncome = record.type === 'income';
  return (
    <section className="a4-sheet">
      <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
      <SheetHeader
        title="নির্মাণ তহবিল হিসাব ভাউচার"
        subtitle={`ভাউচার নং: ${toBnDigits(voucherNo)} · ধরন: ${
          isIncome ? 'নির্মাণ আয় ভাউচার' : 'নির্মাণ ব্যয় ভাউচার'
        }`}
        accent="amber"
        showBismillah={options.showBismillah}
        settings={settings}
      />

      <div className="relative z-10 mt-4 rounded-xl border-2 border-amber-700/40 bg-white p-7">
        <div className="flex items-start justify-between gap-4 border-b border-slate-300 pb-4">
          <div>
            <div className="text-[11pt] font-semibold text-slate-600">ভাউচারের ধরন</div>
            <div
              className={`mt-1 text-[16pt] font-bold leading-snug ${
                isIncome ? 'text-emerald-900' : 'text-rose-800'
              }`}
            >
              {isIncome ? 'নির্মাণ আয় রশিদ / ভাউচার' : 'নির্মাণ ব্যয় ভাউচার'}
            </div>
          </div>
          <div className="text-right tabular-nums shrink-0 rounded-lg border border-amber-300 bg-amber-50/70 px-4 py-2">
            <div className="text-[11pt] text-amber-900/80">ভাউচার নং</div>
            <div className="text-[14pt] font-bold text-amber-950">#{toBnDigits(voucherNo)}</div>
          </div>
        </div>

        <table className="mt-5 w-full border-collapse text-[11.5pt]">
          <tbody>
            <tr>
              <td className="w-[34%] border border-slate-300 bg-amber-50/40 px-3.5 py-2.5 font-semibold text-slate-700">
                তারিখ
              </td>
              <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-950 tabular-nums">
                {formatDateBn(record.date)}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-amber-50/40 px-3.5 py-2.5 font-semibold text-slate-700">
                নির্মাণের খাত
              </td>
              <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-950">
                {record.sector}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-amber-50/40 px-3.5 py-2.5 font-semibold text-slate-700">
                ব্যক্তি / দাতা / ঠিকাদার
              </td>
              <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-950">
                {record.person || '—'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-300 bg-amber-50/40 px-3.5 py-3 font-semibold text-slate-700 align-top">
                বিস্তারিত বিবরণ
              </td>
              <td className="border border-slate-300 px-3.5 py-3 text-slate-900 leading-relaxed min-h-[70px]">
                {record.note || '—'}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="mt-6 rounded-lg border-2 border-amber-300 bg-amber-50/50 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          {options.showWords ? (
            <div className="min-w-0 flex-1">
              <div className="text-[11pt] font-semibold text-slate-600">কথায়</div>
              <div className="mt-0.5 text-[12pt] font-bold text-slate-950 leading-snug">
                {numberToBengaliWords(record.amount)}
              </div>
            </div>
          ) : (
            <div />
          )}
          <div className="text-right shrink-0">
            <div className="text-[11pt] font-semibold text-slate-600">মোট টাকার পরিমাণ</div>
            <div
              className={`mt-0.5 text-[20pt] font-bold tabular-nums leading-tight ${
                isIncome ? 'text-emerald-900' : 'text-rose-800'
              }`}
            >
              {formatTaka(record.amount)}
            </div>
          </div>
        </div>

        <div className="mt-20 grid grid-cols-3 gap-10 text-center text-[11pt] text-slate-800">
          <div className="border-t border-slate-700 pt-2 font-semibold">গ্রহণকারী / প্রদানকারী</div>
          <div className="border-t border-slate-700 pt-2 font-semibold">হিসাব রক্ষক</div>
          <div className="border-t border-slate-700 pt-2 font-semibold">মুহতামিম / কর্তৃপক্ষ</div>
        </div>
      </div>

      <div className="mt-auto">
        <SheetFooter pageNo={1} totalPages={1} label="নির্মাণ হিসাব অফিসিয়াল ভাউচার" />
      </div>
    </section>
  );
}
