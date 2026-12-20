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
        className="h-56 w-56 object-contain opacity-[0.045]"
      />
    </div>
  );
}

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
  accent?: 'emerald' | 'amber' | 'blue';
  showBismillah: boolean;
  settings?: InstitutionSettings;
}) {
  const borderColor =
    accent === 'amber'
      ? 'border-amber-800'
      : accent === 'blue'
        ? 'border-blue-800'
        : 'border-emerald-800';
  const titleColor =
    accent === 'amber'
      ? 'text-amber-950'
      : accent === 'blue'
        ? 'text-blue-950'
        : 'text-emerald-950';
  const badgeStyle =
    accent === 'amber'
      ? 'border-amber-300 bg-amber-50 text-amber-900'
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
        <div className="bismillah-line text-center text-[13px] font-semibold text-emerald-900 mb-1">
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </div>
      )}
      <div className={`border-b-4 border-double ${borderColor} pb-2.5`}>
        <div className="flex items-center justify-center gap-3.5">
          <img
            src={settings?.logoUrl || INSTITUTION.logo}
            alt="মাদ্রাসার লোগো"
            referrerPolicy="no-referrer"
            className="h-13 w-13 shrink-0 object-contain"
          />
          <div className="text-center">
            <h1 className={`text-[19px] font-bold leading-tight ${titleColor}`}>{instName}</h1>
            <p className="mt-0.5 text-[12px] text-slate-700">{instAddr}</p>
            <p className="text-[11px] text-slate-600 tabular-nums">
              মোবাইল: {instMob} | অফিস: {instOff}
            </p>
          </div>
        </div>
      </div>
      <div className="mt-2.5 flex items-end justify-between gap-4 border-b border-slate-300 pb-2">
        <div>
          <div
            className={`inline-block rounded border px-2.5 py-0.5 text-[12px] font-bold ${badgeStyle}`}
          >
            {title}
          </div>
          <div className="mt-1 text-[11.5px] text-slate-600">{subtitle}</div>
        </div>
        <div className="text-right text-[11px] text-slate-600 tabular-nums">
          <div>প্রিন্ট তারিখ: {formatDateBn(new Date().toISOString().slice(0, 10))}</div>
          <div>সময়: {formatTimeBn(new Date())}</div>
          {pageLabel && <div className="font-bold text-slate-800">{pageLabel}</div>}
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
      className={`relative z-10 mt-auto pt-12 grid gap-12 text-center text-[11.5px] text-slate-700 ${
        count === 3 ? 'grid-cols-3' : 'grid-cols-2'
      }`}
    >
      {labels.map((label) => (
        <div key={label} className="border-t border-slate-700 pt-1.5 font-semibold">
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
    <footer className="relative z-10 mt-3 flex items-center justify-between border-t border-slate-200 pt-1.5 text-[10px] text-slate-500">
      <span>{label}</span>
      <span className="tabular-nums">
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
    const pages = chunkArray(spec.rows, 16);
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
          const baseIdx = pageIdx * 16;

          return (
            <section key={pageIdx} className="a4-sheet">
              <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
              <SheetHeader
                title={spec.title}
                subtitle={`${spec.subtitle} · মোট রেকর্ড: ${toBnDigits(spec.rows.length)} টি`}
                pageLabel={`পৃষ্ঠা ${toBnDigits(pageIdx + 1)} / ${toBnDigits(pages.length)}`}
                showBismillah={options.showBismillah}
                settings={settings}
              />

              <div className="relative z-10 flex-1">
                {spec.category === 'both' && (
                  <table className="a4-table">
                    <thead>
                      <tr>
                        <th className="w-[78px] text-center">তারিখ</th>
                        <th className="w-[46px] text-center">ধরন</th>
                        <th className="w-[52px] text-center">বই</th>
                        <th className="w-[64px] text-center">রশিদ</th>
                        <th className="w-[105px] text-left">খাত</th>
                        <th className="text-left">বিবরণ / দাতা / গ্রহীতা</th>
                        <th className="w-[80px] text-right">আয়</th>
                        <th className="w-[80px] text-right">ব্যয়</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-slate-500">
                            এই ফিল্টারে কোনো লেনদেন পাওয়া যায়নি।
                          </td>
                        </tr>
                      ) : (
                        pageRows.map((row, rIdx) => (
                          <tr key={baseIdx + rIdx}>
                            <td className="text-center tabular-nums">{formatDateBn(row.date)}</td>
                            <td
                              className={`text-center font-bold ${
                                row.type === 'income' ? 'text-emerald-800' : 'text-rose-700'
                              }`}
                            >
                              {row.type === 'income' ? 'আয়' : 'ব্যয়'}
                            </td>
                            <td className="text-center tabular-nums">
                              {toBnDigits(row.bookNo || '—')}
                            </td>
                            <td className="text-center tabular-nums">
                              {toBnDigits(row.receiptRange || '—')}
                            </td>
                            <td className="font-semibold text-slate-800">{row.sector}</td>
                            <td className="text-slate-700">{row.details}</td>
                            <td className="text-right font-semibold text-emerald-800 tabular-nums">
                              {row.type === 'income' ? formatTaka(row.amount) : '—'}
                            </td>
                            <td className="text-right font-semibold text-rose-700 tabular-nums">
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
                            <td colSpan={6} className="text-right">
                              পৃষ্ঠার যোগফল
                            </td>
                            <td className="text-right text-emerald-900 tabular-nums">
                              {formatTaka(pageIncome)}
                            </td>
                            <td className="text-right text-rose-800 tabular-nums">
                              {formatTaka(pageExpense)}
                            </td>
                          </tr>
                        )}
                        {isLast && (
                          <tr>
                            <td colSpan={6} className="text-right">
                              সর্বমোট যোগফল
                            </td>
                            <td className="text-right text-emerald-900 tabular-nums">
                              {formatTaka(spec.totalIncome)}
                            </td>
                            <td className="text-right text-rose-800 tabular-nums">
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
                        <th className="w-[82px] text-center">তারিখ</th>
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
                          <td colSpan={6} className="py-8 text-center text-slate-500">
                            কোনো আয়ের রেকর্ড পাওয়া যায়নি।
                          </td>
                        </tr>
                      ) : (
                        pageRows.map((row, rIdx) => (
                          <tr key={baseIdx + rIdx}>
                            <td className="text-center tabular-nums">{formatDateBn(row.date)}</td>
                            <td className="text-center tabular-nums">
                              {toBnDigits(row.bookNo || '—')}
                            </td>
                            <td className="text-center tabular-nums">
                              {toBnDigits(row.receiptRange || '—')}
                            </td>
                            <td className="font-semibold text-slate-800">{row.sector}</td>
                            <td className="text-slate-700">{row.details}</td>
                            <td className="text-right font-bold text-emerald-800 tabular-nums">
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
                          <td className="text-right text-emerald-900 tabular-nums">
                            {formatTaka(spec.totalIncome)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                )}

                {spec.category === 'expense' && (
                  <table className="a4-table">
                    <thead>
                      <tr>
                        <th className="w-[82px] text-center">তারিখ</th>
                        <th className="w-[130px] text-left">ব্যয়ের খাত</th>
                        <th className="w-[125px] text-left">গ্রহীতা</th>
                        <th className="text-left">বিবরণ / নোট</th>
                        <th className="w-[105px] text-right">পরিমাণ (৳)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            কোনো ব্যয়ের রেকর্ড পাওয়া যায়নি।
                          </td>
                        </tr>
                      ) : (
                        pageRows.map((row, rIdx) => (
                          <tr key={baseIdx + rIdx}>
                            <td className="text-center tabular-nums">{formatDateBn(row.date)}</td>
                            <td className="font-semibold text-slate-800">{row.sector}</td>
                            <td className="text-slate-800">{row.receiver || row.details}</td>
                            <td className="text-slate-700">{row.note || '—'}</td>
                            <td className="text-right font-bold text-rose-700 tabular-nums">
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
                          <td className="text-right text-rose-800 tabular-nums">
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
                        <div className="rounded border border-emerald-200 bg-white px-3 py-2">
                          <div className="text-[11px] text-slate-600">সর্বমোট আয়</div>
                          <div className="mt-0.5 text-[15px] font-bold text-emerald-800 tabular-nums">
                            {formatTaka(spec.totalIncome)}
                          </div>
                        </div>
                      )}
                      {spec.category !== 'income' && (
                        <div className="rounded border border-rose-200 bg-white px-3 py-2">
                          <div className="text-[11px] text-slate-600">সর্বমোট ব্যয়</div>
                          <div className="mt-0.5 text-[15px] font-bold text-rose-700 tabular-nums">
                            {formatTaka(spec.totalExpense)}
                          </div>
                        </div>
                      )}
                      {spec.category === 'both' && (
                        <div className="rounded border border-slate-300 bg-white px-3 py-2">
                          <div className="text-[11px] text-slate-600">অবশিষ্ট তহবিল</div>
                          <div className="mt-0.5 text-[15px] font-bold text-slate-900 tabular-nums">
                            {formatTaka(balance)}
                          </div>
                        </div>
                      )}
                      {spec.category !== 'both' && (
                        <div className="rounded border border-slate-300 bg-white px-3 py-2 text-left">
                          <div className="text-[11px] text-slate-600">মোট রেকর্ড</div>
                          <div className="mt-0.5 text-[15px] font-bold text-slate-900 tabular-nums">
                            {toBnDigits(spec.rows.length)} টি
                          </div>
                        </div>
                      )}
                    </div>
                    {options.showWords && (
                      <div className="mt-2.5 text-[11.5px] text-slate-700">
                        <span className="font-bold text-slate-900">কথায়:</span>{' '}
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
                label="মাদ্রাসা হিসাব বিবরণী"
              />
            </section>
          );
        })}
      </>
    );
  }

  if (spec.kind === 'general-annual') {
    const net = spec.totalIncome - spec.totalExpense;
    return (
      <section className="a4-sheet">
        <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
        <SheetHeader
          title={spec.title}
          subtitle={`শিক্ষাবর্ষ / সন: ${toBnDigits(spec.year)} · ১২ মাসের সমন্বিত আয়-ব্যয় বিবরণী`}
          pageLabel="পৃষ্ঠা ১ / ১"
          showBismillah={options.showBismillah}
          settings={settings}
        />
        <div className="relative z-10 flex-1">
          <table className="a4-table">
            <thead>
              <tr>
                <th className="w-[48px] text-center">ক্রম</th>
                <th className="text-left">মাসের নাম</th>
                <th className="w-[130px] text-right">মোট আয় (৳)</th>
                <th className="w-[130px] text-right">মোট ব্যয় (৳)</th>
                <th className="w-[130px] text-right">অবশিষ্ট / স্থিতি (৳)</th>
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
                    <td className="text-right font-semibold text-emerald-800 tabular-nums">
                      {formatTaka(m.income)}
                    </td>
                    <td className="text-right font-semibold text-rose-700 tabular-nums">
                      {formatTaka(m.expense)}
                    </td>
                    <td className="text-right font-bold text-slate-900 tabular-nums">
                      {formatTaka(diff)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className="text-right">
                  বার্ষিক সর্বমোট
                </td>
                <td className="text-right text-emerald-900 tabular-nums">
                  {formatTaka(spec.totalIncome)}
                </td>
                <td className="text-right text-rose-800 tabular-nums">
                  {formatTaka(spec.totalExpense)}
                </td>
                <td className="text-right text-slate-950 tabular-nums">{formatTaka(net)}</td>
              </tr>
            </tfoot>
          </table>

          {options.showWords && (
            <div className="mt-4 rounded-lg border border-slate-300 bg-slate-50 px-4 py-3 text-[12px] text-slate-800">
              <span className="font-bold text-slate-950">বার্ষিক নিট স্থিতি (কথায়):</span>{' '}
              {numberToBengaliWords(net)}
            </div>
          )}
        </div>
        <SignaturesBlock count={options.signatureCount} />
        <SheetFooter pageNo={1} totalPages={1} label="বার্ষিক সমন্বিত আয়-ব্যয় সারসংক্ষেপ" />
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
          showBismillah={options.showBismillah}
          settings={settings}
        />
        <div className="relative z-10 flex-1">
          <table className="a4-table">
            <thead>
              <tr>
                <th className="w-[50px] text-center">ক্রম</th>
                <th className="text-left">খাতের নাম</th>
                <th className="w-[80px] text-center">এন্ট্রি</th>
                <th className="w-[80px] text-center">অংশ (%)</th>
                <th className="w-[135px] text-right">
                  {isIncome ? 'মোট আয় (৳)' : 'মোট ব্যয় (৳)'}
                </th>
              </tr>
            </thead>
            <tbody>
              {spec.rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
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
                      className={`text-right font-bold tabular-nums ${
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
                  className={`text-right tabular-nums ${
                    isIncome ? 'text-emerald-900' : 'text-rose-800'
                  }`}
                >
                  {formatTaka(spec.total)}
                </td>
              </tr>
            </tfoot>
          </table>

          {options.showWords && (
            <div className="mt-4 rounded-lg border border-slate-300 bg-slate-50 px-4 py-3 text-[12px] text-slate-800">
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
    const net = spec.totalIncome - spec.totalExpense;
    return (
      <section className="a4-sheet">
        <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
        <SheetHeader
          title={spec.title}
          subtitle={`${spec.subtitle} · মোট খাত: ${toBnDigits(spec.rows.length)} টি`}
          pageLabel="পৃষ্ঠা ১ / ১"
          accent={isConstruction ? 'amber' : 'emerald'}
          showBismillah={options.showBismillah}
          settings={settings}
        />
        <div className="relative z-10 flex-1">
          <table className={`a4-table ${isConstruction ? 'a4-table-amber' : ''}`}>
            <thead>
              <tr>
                <th className="w-[48px] text-center">ক্রম</th>
                <th className="text-left">খাতের নাম</th>
                <th className="w-[68px] text-center">এন্ট্রি</th>
                <th className="w-[120px] text-right">মোট আয় (৳)</th>
                <th className="w-[120px] text-right">মোট ব্যয় (৳)</th>
                <th className="w-[120px] text-right">অবশিষ্ট (৳)</th>
              </tr>
            </thead>
            <tbody>
              {spec.rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    কোনো খাতের হিসাব পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                spec.rows.map((r, idx) => (
                  <tr key={r.sector}>
                    <td className="text-center tabular-nums">{toBnDigits(idx + 1)}</td>
                    <td className="font-semibold text-slate-900">{r.sector}</td>
                    <td className="text-center tabular-nums">{toBnDigits(r.count)} টি</td>
                    <td className="text-right font-semibold text-emerald-800 tabular-nums">
                      {formatTaka(r.income)}
                    </td>
                    <td className="text-right font-semibold text-rose-700 tabular-nums">
                      {formatTaka(r.expense)}
                    </td>
                    <td className="text-right font-bold text-slate-900 tabular-nums">
                      {formatTaka(r.income - r.expense)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} className="text-right">
                  সর্বমোট
                </td>
                <td className="text-right text-emerald-900 tabular-nums">
                  {formatTaka(spec.totalIncome)}
                </td>
                <td className="text-right text-rose-800 tabular-nums">
                  {formatTaka(spec.totalExpense)}
                </td>
                <td className="text-right text-slate-950 tabular-nums">{formatTaka(net)}</td>
              </tr>
            </tfoot>
          </table>

          {options.showWords && (
            <div className="mt-4 rounded-lg border border-slate-300 bg-slate-50 px-4 py-3 text-[12px] text-slate-800">
              <span className="font-bold text-slate-950">সর্বমোট অবশিষ্ট (কথায়):</span>{' '}
              {numberToBengaliWords(net)}
            </div>
          )}
        </div>
        <SignaturesBlock count={options.signatureCount} />
        <SheetFooter
          pageNo={1}
          totalPages={1}
          label={
            isConstruction
              ? 'নির্মাণ খাতভিত্তিক সমন্বিত বিবরণী'
              : 'খাতভিত্তিক সমন্বিত আয়-ব্যয় বিবরণী'
          }
        />
      </section>
    );
  }

  if (spec.kind === 'construction-detailed') {
    const pages = chunkArray(spec.rows, 16);
    const balance = spec.totalIncome - spec.totalExpense;
    return (
      <>
        {pages.map((pageRows, pageIdx) => {
          const isLast = pageIdx === pages.length - 1;
          const baseIdx = pageIdx * 16;
          return (
            <section key={pageIdx} className="a4-sheet">
              <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
              <SheetHeader
                title={spec.title}
                subtitle={`${spec.subtitle} · নির্মাণ তহবিল (পৃথক হিসাব) · মোট রেকর্ড: ${toBnDigits(spec.rows.length)} টি`}
                pageLabel={`পৃষ্ঠা ${toBnDigits(pageIdx + 1)} / ${toBnDigits(pages.length)}`}
                accent="amber"
                showBismillah={options.showBismillah}
                settings={settings}
              />
              <div className="relative z-10 flex-1">
                <table className="a4-table a4-table-amber">
                  <thead>
                    <tr>
                      <th className="w-[82px] text-center">তারিখ</th>
                      <th className="w-[52px] text-center">ধরন</th>
                      <th className="w-[115px] text-left">নির্মাণ খাত</th>
                      <th className="w-[120px] text-left">ব্যক্তি / ঠিকাদার</th>
                      <th className="text-left">বিবরণ</th>
                      <th className="w-[95px] text-right">পরিমাণ (৳)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500">
                          নির্মাণ তহবিলের কোনো এন্ট্রি পাওয়া যায়নি।
                        </td>
                      </tr>
                    ) : (
                      pageRows.map((row, idx) => (
                        <tr key={baseIdx + idx}>
                          <td className="text-center tabular-nums">{formatDateBn(row.date)}</td>
                          <td
                            className={`text-center font-bold ${
                              row.type === 'income' ? 'text-emerald-800' : 'text-rose-700'
                            }`}
                          >
                            {row.type === 'income' ? 'আয়' : 'ব্যয়'}
                          </td>
                          <td className="font-semibold text-slate-800">{row.sector}</td>
                          <td className="text-slate-800">{row.person}</td>
                          <td className="text-slate-700">{row.note}</td>
                          <td
                            className={`text-right font-bold tabular-nums ${
                              row.type === 'income' ? 'text-emerald-800' : 'text-rose-700'
                            }`}
                          >
                            {formatTaka(row.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {isLast && (
                  <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50/40 p-3.5">
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="rounded border border-emerald-200 bg-white px-3 py-2">
                        <div className="text-[11px] text-slate-600">মোট নির্মাণ আয়</div>
                        <div className="mt-0.5 text-[15px] font-bold text-emerald-800 tabular-nums">
                          {formatTaka(spec.totalIncome)}
                        </div>
                      </div>
                      <div className="rounded border border-rose-200 bg-white px-3 py-2">
                        <div className="text-[11px] text-slate-600">মোট নির্মাণ ব্যয়</div>
                        <div className="mt-0.5 text-[15px] font-bold text-rose-700 tabular-nums">
                          {formatTaka(spec.totalExpense)}
                        </div>
                      </div>
                      <div className="rounded border border-amber-300 bg-white px-3 py-2">
                        <div className="text-[11px] text-slate-600">নির্মাণ তহবিল অবশিষ্ট</div>
                        <div className="mt-0.5 text-[15px] font-bold text-slate-950 tabular-nums">
                          {formatTaka(balance)}
                        </div>
                      </div>
                    </div>
                    {options.showWords && (
                      <div className="mt-2.5 text-[11.5px] text-slate-700">
                        <span className="font-bold text-slate-900">অবশিষ্ট (কথায়):</span>{' '}
                        {numberToBengaliWords(balance)}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {isLast && <SignaturesBlock count={options.signatureCount} />}
              <SheetFooter
                pageNo={pageIdx + 1}
                totalPages={pages.length}
                label="নির্মাণ তহবিল হিসাব বিবরণী"
              />
            </section>
          );
        })}
      </>
    );
  }

  if (spec.kind === 'general-voucher') {
    const isIncome = spec.voucherType === 'income';
    return (
      <section className="a4-sheet">
        <WatermarkLayer show={options.showWatermark} logoUrl={settings?.logoUrl} />
        <SheetHeader
          title={isIncome ? 'সাধারণ তহবিল আয় রশিদ' : 'সাধারণ তহবিল ব্যয় ভাউচার'}
          subtitle={`রশিদ/ভাউচার নং: ${toBnDigits(spec.voucherNo)} · ধরন: ${
            isIncome ? 'আয় রশিদ' : 'ব্যয় ভাউচার'
          }`}
          accent={isIncome ? 'emerald' : 'blue'}
          showBismillah={options.showBismillah}
          settings={settings}
        />
        <div className="relative z-10 mt-4 rounded-xl border-2 border-slate-300 bg-white p-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs font-semibold text-slate-500">দলিলাদি / ভাউচারের ধরন</div>
              <div
                className={`mt-1 text-xl font-bold ${
                  isIncome ? 'text-emerald-800' : 'text-rose-700'
                }`}
              >
                {isIncome ? 'আয় গ্রহণ রশিদ (ক্যাশ রিসিপ্ট)' : 'ব্যয় পরিশোধ ভাউচার (পেমেন্ট ভাউচার)'}
              </div>
            </div>
            <div className="text-right tabular-nums">
              <div className="text-xs text-slate-500">রেফারেন্স নং</div>
              <div className="text-base font-bold text-slate-900">
                #{toBnDigits(spec.voucherNo)}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-xs text-slate-500">তারিখ</div>
              <div className="mt-1 font-bold text-slate-900 tabular-nums">
                {formatDateBn(spec.date)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-xs text-slate-500">হিসাবের খাত</div>
              <div className="mt-1 font-bold text-slate-900">{spec.sector}</div>
            </div>
            {isIncome && (spec.bookNo || spec.receiptRange) && (
              <>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <div className="text-xs text-slate-500">রশিদ বই নং</div>
                  <div className="mt-1 font-bold text-slate-900 tabular-nums">
                    {toBnDigits(spec.bookNo || '—')}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                  <div className="text-xs text-slate-500">রশিদ নম্বর রেঞ্জ</div>
                  <div className="mt-1 font-bold text-slate-900 tabular-nums">
                    {toBnDigits(spec.receiptRange || '—')}
                  </div>
                </div>
              </>
            )}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 col-span-2">
              <div className="text-xs text-slate-500">
                {isIncome ? 'দাতা / উৎস' : 'গ্রহীতা / প্রাপকের নাম'}
              </div>
              <div className="mt-1 font-bold text-slate-900">{spec.person || '—'}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 col-span-2">
              <div className="text-xs text-slate-500">বিস্তারিত বিবরণ / মন্তব্য</div>
              <div className="mt-1 text-slate-800 leading-relaxed">{spec.note || '—'}</div>
            </div>
          </div>

          <div className="mt-6 rounded-lg border border-slate-300 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
            {options.showWords ? (
              <div>
                <div className="text-xs text-slate-500">কথায়</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">
                  {numberToBengaliWords(spec.amount)}
                </div>
              </div>
            ) : (
              <div />
            )}
            <div className="text-right">
              <div className="text-xs text-slate-500">মোট টাকার পরিমাণ</div>
              <div
                className={`mt-0.5 text-2xl font-bold tabular-nums ${
                  isIncome ? 'text-emerald-800' : 'text-rose-700'
                }`}
              >
                {formatTaka(spec.amount)}
              </div>
            </div>
          </div>

          <div className="mt-16 grid grid-cols-3 gap-8 text-center text-xs text-slate-700">
            <div className="border-t border-slate-700 pt-2 font-semibold">
              {isIncome ? 'দাতা / জমাদানকারী' : 'গ্রহণকারীর স্বাক্ষর'}
            </div>
            <div className="border-t border-slate-700 pt-2 font-semibold">হিসাব রক্ষক</div>
            <div className="border-t border-slate-700 pt-2 font-semibold">মুহতামিম / কর্তৃপক্ষ</div>
          </div>
        </div>
        <SheetFooter pageNo={1} totalPages={1} label="মাদ্রাসা সাধারণ তহবিল অফিসিয়াল রশিদ ও ভাউচার" />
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
      <div className="relative z-10 mt-4 rounded-xl border-2 border-slate-300 bg-white p-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <div className="text-xs font-semibold text-slate-500">ভাউচারের ধরন</div>
            <div
              className={`mt-1 text-xl font-bold ${
                isIncome ? 'text-emerald-800' : 'text-rose-700'
              }`}
            >
              {isIncome ? 'নির্মাণ আয় রশিদ / ভাউচার' : 'নির্মাণ ব্যয় ভাউচার'}
            </div>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-xs text-slate-500">ভাউচার নং</div>
            <div className="text-base font-bold text-slate-900">#{toBnDigits(voucherNo)}</div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-xs text-slate-500">তারিখ</div>
            <div className="mt-1 font-bold text-slate-900 tabular-nums">
              {formatDateBn(record.date)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-xs text-slate-500">নির্মাণের খাত</div>
            <div className="mt-1 font-bold text-slate-900">{record.sector}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 col-span-2">
            <div className="text-xs text-slate-500">ব্যক্তি / দাতা / ঠিকাদার</div>
            <div className="mt-1 font-bold text-slate-900">{record.person || '—'}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 col-span-2">
            <div className="text-xs text-slate-500">বিস্তারিত বিবরণ</div>
            <div className="mt-1 text-slate-800 leading-relaxed">{record.note || '—'}</div>
          </div>
        </div>

        <div className="mt-6 rounded-lg border border-slate-300 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
          {options.showWords ? (
            <div>
              <div className="text-xs text-slate-500">কথায়</div>
              <div className="mt-0.5 text-sm font-bold text-slate-900">
                {numberToBengaliWords(record.amount)}
              </div>
            </div>
          ) : (
            <div />
          )}
          <div className="text-right">
            <div className="text-xs text-slate-500">মোট টাকার পরিমাণ</div>
            <div
              className={`mt-0.5 text-2xl font-bold tabular-nums ${
                isIncome ? 'text-emerald-800' : 'text-rose-700'
              }`}
            >
              {formatTaka(record.amount)}
            </div>
          </div>
        </div>

        <div className="mt-16 grid grid-cols-3 gap-8 text-center text-xs text-slate-700">
          <div className="border-t border-slate-700 pt-2 font-semibold">গ্রহণকারী / প্রদানকারী</div>
          <div className="border-t border-slate-700 pt-2 font-semibold">হিসাব রক্ষক</div>
          <div className="border-t border-slate-700 pt-2 font-semibold">মুহতামিম / কর্তৃপক্ষ</div>
        </div>
      </div>
      <SheetFooter pageNo={1} totalPages={1} label="নির্মাণ হিসাব অফিসিয়াল ভাউচার" />
    </section>
  );
}
