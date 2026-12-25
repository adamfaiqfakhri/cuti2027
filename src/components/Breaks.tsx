import type { ReactNode } from 'react';
import type { Break, ISODate, Lang, Plan, StateInfo } from '../engine';
import { dayClass } from './day';
import { fmt, holidayNames, type T } from './i18n';

interface Props {
  plan: Plan;
  primary: StateInfo;
  partner?: StateInfo;
  lang: Lang;
  t: T;
}

function ApplyDates({ dates, who, t }: { dates: ISODate[]; who?: string; t: T }) {
  return (
    <div>
      {who && <p className="text-sm text-mute">{who}</p>}
      {dates.length ? (
        <ul className="flex flex-wrap gap-x-4 text-xl leading-8 font-bold text-leave tabular-nums">
          {dates.map((d) => (
            <li key={d} className="whitespace-nowrap">
              {fmt(d, t)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="leading-8">{t.none}</p>
      )}
    </div>
  );
}

function BreakRow({ b, primary, partner, lang, t }: { b: Break } & Omit<Props, 'plan'>) {
  const same = b.leaveDates.join() === b.partnerLeaveDates.join();
  return (
    <li className="grid gap-x-8 gap-y-3 border-t border-line py-5 grid-cols-[1fr_auto] md:grid-cols-[14rem_1fr_auto]">
      <div className="space-y-2">
        {partner && !same ? (
          <>
            <ApplyDates dates={b.leaveDates} who={primary[lang]} t={t} />
            <ApplyDates dates={b.partnerLeaveDates} who={partner[lang]} t={t} />
          </>
        ) : (
          <ApplyDates dates={b.leaveDates} t={t} />
        )}
      </div>

      <p className="text-xl leading-8 font-bold tabular-nums md:order-last">{t.off(b.totalDays)}</p>

      <div className="min-w-0 max-md:col-span-2">
        <ol className="flex flex-wrap gap-1">
          {b.days.map((d) => (
            <li key={d.date} className="rounded-[4px] bg-raised">
              <div className={`${dayClass(d)} h-16 w-12 sm:h-[4.5rem] sm:w-14`}>
                <span className="text-sm leading-5 font-medium" aria-hidden>
                  {t.wd[d.weekday]}
                </span>
                <span className="text-xl leading-7 font-bold sm:text-2xl" aria-hidden>
                  {+d.date.slice(8)}
                </span>
                <span className="sr-only">
                  {fmt(d.date, t)}: {d.leave || d.partnerLeave ? t.lgLeave : d.holidays.length || d.partnerHolidays.length ? t.lgHoliday : t.weekend}
                </span>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-pretty text-mute">{holidayNames(b.holidays, lang) || t.noHolidays}
          {b.tentative && ` (${t.tentative.toLowerCase()})`}
        </p>
      </div>

    </li>
  );
}

export function Breaks({ plan, children, ...rest }: Props & { children: ReactNode }) {
  const { t } = rest;
  const breaks = [...plan.breaks].sort((a, b) => a.start.localeCompare(b.start));
  return (
    <section aria-labelledby="breaks-h">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h2 id="breaks-h" className="text-2xl font-bold">
          {t.recommended}
        </h2>
        {children}
      </div>
      {breaks.length ? (
        <ol>
          {breaks.map((b) => (
            <BreakRow key={b.start} b={b} {...rest} />
          ))}
        </ol>
      ) : (
        <p className="border-t border-line py-6 text-pretty">{t.empty}</p>
      )}
    </section>
  );
}
